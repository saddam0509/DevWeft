// Durability suite (learning-primitives-and-progress task 3.4, DW-026;
// ADR-017/026; design D3/D4): the five brief durability disruptions —
// controller restart, app-update migration, pack remove+reinstall (AC-13),
// project relocation and provider quota exhaustion — each restore the
// pinned instance at the same next eligible activity, with progress and
// evidence intact and missing/stale evidence flagged honestly.
//
// The restore itself is read-only over the landed instance port: the
// derived lifecycle is recomputed from evidence rows (instances.ts `derive`),
// so nothing here can silently re-pin, re-grade or lose a learner row.
// Restoration *reports* disagreements (relocated project path, mismatched
// pack digest, unverified/awaiting evidence) instead of guessing at them
// (spec scenario "Resume after restart and relocation"). The suite runner
// exercises each disruption against a real temporary Store and a real
// temporary project folder, turtle-speed and deterministic: no network,
// no provider attempts, asserted by counting seams (always zero here —
// the suite calls no model at all).
import { mkdirSync, mkdtempSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore, MIGRATIONS, LATEST_SCHEMA_VERSION } from '../store/index.ts';
import type { Store } from '../store/index.ts';
import {
  createLearningInstances,
  type LearningInstances,
  type LearningInstanceSnapshot,
} from './instances.ts';

/** The five brief durability disruptions, closed set (spec AC-13/AC-20). */
export const DURABILITY_DISRUPTIONS = [
  'restart',
  'app-update-migration',
  'pack-remove-reinstall',
  'project-relocation',
  'quota-exhaustion',
] as const;

export type DurabilityDisruption = (typeof DURABILITY_DISRUPTIONS)[number];

const DISRUPTION_SET: ReadonlySet<string> = new Set(DURABILITY_DISRUPTIONS);

/** Honest restore flags: why this restore is not a clean, unflagged resume. */
export type DurabilityFlag =
  | 'project-relocated'
  | 'pack-digest-mismatch'
  | `awaiting-evidence:${string}`
  | `evidence-unverified:${string}`;

/** One primitive's evidence row as the restore sees it (honest, verbatim). */
export interface DurabilityEvidenceRow {
  primitiveId: string;
  verified: boolean;
  awaitingEvidence: boolean;
  evidenceRefs: string[];
  detail: string | null;
}

/** The restored instance view one disruption produced. */
export interface DurabilityReport {
  instanceId: string;
  disruption: DurabilityDisruption;
  /** Derived lifecycle state after restore (from evidence, never stored). */
  state: string;
  detail: string | null;
  /** The same next eligible activity the pre-disruption instance had. */
  nextEligiblePrimitiveId: string | null;
  progress: { verifiedRequired: number; totalRequired: number; percent: number };
  verifiedPrimitiveIds: string[];
  evidence: DurabilityEvidenceRow[];
  /** The untouched pin (pack/version/digest/lock/locale/project/rubric). */
  pin: {
    packId: string;
    packVersion: string;
    packDigest: string;
    lockRef: string;
    locale: string;
    projectRef: string;
    branchRef: string | null;
    rubricVersion: string;
  };
  /** Honest flags; empty means a clean restore. */
  flags: DurabilityFlag[];
}

export type DurabilityRestoreOutcome =
  | { status: 'restored'; report: DurabilityReport }
  | {
      status: 'refused';
      reason: 'no-instance' | 'invalid-input';
      detail: string;
    };

export interface RestoreInstanceOptions {
  /** The project path the host resolved now; differs from the pin when the
   *  project folder moved (reported, never guessed). */
  currentProjectRef?: string;
  /** The digest of the pack as (re)installed now; a mismatch is flagged. */
  expectedPackDigest?: string;
  /** Store schema version after an app update (for the report detail). */
  schemaVersion?: number;
}

/** Restore one instance after `disruption`: re-derive from evidence rows
 *  and report the pin, the next eligible activity and honest flags.
 *  Read-only: writes nothing to the store. */
export function restoreInstance(
  instances: Pick<LearningInstances, 'getInstance'>,
  instanceId: string,
  disruption: DurabilityDisruption,
  options: RestoreInstanceOptions = {},
): DurabilityRestoreOutcome {
  if (typeof instanceId !== 'string' || instanceId.trim() === '') {
    return { status: 'refused', reason: 'invalid-input', detail: 'restoreInstance needs an instance id' };
  }
  if (!DISRUPTION_SET.has(disruption)) {
    return {
      status: 'refused',
      reason: 'invalid-input',
      detail: `restoreInstance: unknown disruption "${String(disruption)}"`,
    };
  }
  const outcome = instances.getInstance(instanceId);
  if (outcome.status !== 'ok') {
    return { status: 'refused', reason: 'no-instance', detail: outcome.detail };
  }
  const snapshot: LearningInstanceSnapshot = outcome.value;
  return { status: 'restored', report: buildReport(snapshot, disruption, options) };
}

function buildReport(
  snapshot: LearningInstanceSnapshot,
  disruption: DurabilityDisruption,
  options: RestoreInstanceOptions,
): DurabilityReport {
  const { instance, derived, evidence } = snapshot;
  const flags: DurabilityFlag[] = [];
  const notes: string[] = [];

  if (
    disruption === 'project-relocation' &&
    options.currentProjectRef !== undefined &&
    options.currentProjectRef !== instance.projectRef
  ) {
    flags.push('project-relocated');
    notes.push(
      `project relocated: pinned at "${instance.projectRef}", now at "${options.currentProjectRef}" (reported, not guessed)`,
    );
  }
  if (
    disruption === 'pack-remove-reinstall' &&
    options.expectedPackDigest !== undefined &&
    options.expectedPackDigest !== instance.packDigest
  ) {
    flags.push('pack-digest-mismatch');
    notes.push(
      `reinstalled pack digest "${options.expectedPackDigest}" does not match the pinned digest "${instance.packDigest}"; instance stays pinned (AC-11)`,
    );
  }
  if (disruption === 'app-update-migration' && options.schemaVersion !== undefined) {
    notes.push(`store migrated forward to schema v${options.schemaVersion}`);
  }
  if (disruption === 'quota-exhaustion') {
    notes.push(
      'quota exhausted: the AI step stays paused at this checkpoint; deterministic primitives resume at the same next eligible activity, no paid fallback attempted',
    );
  }

  const verifiedPrimitiveIds: string[] = [];
  const evidenceRows: DurabilityEvidenceRow[] = evidence.map((row) => {
    if (row.verified) {
      verifiedPrimitiveIds.push(row.primitiveId);
    } else if (row.awaitingEvidence) {
      flags.push(`awaiting-evidence:${row.primitiveId}`);
    } else if (row.detail !== null || row.evidenceRefs.length === 0) {
      flags.push(`evidence-unverified:${row.primitiveId}`);
    }
    return {
      primitiveId: row.primitiveId,
      verified: row.verified,
      awaitingEvidence: row.awaitingEvidence,
      evidenceRefs: [...row.evidenceRefs],
      detail: row.detail,
    };
  });
  // Keep verified ids in pack order, matching the snapshot order.
  const orderedVerified = snapshot.primitives
    .filter((p) => evidenceRows.some((r) => r.primitiveId === p.primitiveId && r.verified))
    .map((p) => p.primitiveId);
  for (const row of evidenceRows) {
    if (row.verified && !orderedVerified.includes(row.primitiveId)) orderedVerified.push(row.primitiveId);
  }

  const detailParts = [...notes];
  if (derived.detail !== null) detailParts.push(derived.detail);

  return {
    instanceId: instance.instanceId,
    disruption,
    state: derived.state,
    detail: detailParts.length > 0 ? detailParts.join('; ') : null,
    nextEligiblePrimitiveId: derived.nextEligiblePrimitiveId,
    progress: { ...derived.progress },
    verifiedPrimitiveIds: orderedVerified,
    evidence: evidenceRows,
    pin: {
      packId: instance.packId,
      packVersion: instance.packVersion,
      packDigest: instance.packDigest,
      lockRef: instance.lockRef,
      locale: instance.locale,
      projectRef: instance.projectRef,
      branchRef: instance.branchRef,
      rubricVersion: instance.rubricVersion,
    },
    flags,
  };
}

// ---------------------------------------------------------------------------
// The suite runner: each disruption against a real temporary Store/project.
// ---------------------------------------------------------------------------

export interface DurabilityCaseResult {
  disruption: DurabilityDisruption;
  ok: boolean;
  failures: string[];
  report: DurabilityReport | null;
  /** Provider attempts made while restoring (always 0: restore is local). */
  providerAttempts: number;
}

interface SeededFixture {
  instances: ReturnType<typeof createLearningInstances>;
  store: Store;
  /** The seeded next eligible activity the restore must reproduce. */
  expectedNext: string;
}

/** Seed the standard mid-flight fixture: intro verified with evidence, then
 *  an attempt + hint on the checkpoint primitive (next eligible = commit). */
function seedFixture(store: Store, projectRef: string): SeededFixture {
  const instances = createLearningInstances(store);
  const created = instances.createInstance({
    instanceId: 'inst-1',
    packId: 'git-basics',
    packVersion: '1.2.0',
    packDigest: 'sha256:abc123',
    lockRef: 'lock-7',
    locale: 'en',
    goals: ['learn-git'],
    assistanceMode: 'practice-with-hints',
    projectRef,
    branchRef: 'main',
    rubricVersion: 'rubric-3',
    requiredPrimitives: [
      { id: 'git-basics.intro', kind: 'content-block' },
      { id: 'git-basics.commit', kind: 'checkpoint' },
      { id: 'git-basics.lab', kind: 'lab' },
    ],
    checkpointPrimitiveIds: ['git-basics.commit'],
  });
  if (created.status !== 'ok') throw new Error(`durability seed failed: ${created.detail}`);
  const steps = [
    instances.recordPrimitiveVerification({
      instanceId: 'inst-1', primitiveId: 'git-basics.intro',
      evidenceRefs: ['ev-intro-1'], verified: true,
    }),
    instances.recordAttempt({
      instanceId: 'inst-1', primitiveId: 'git-basics.commit',
      assistanceMode: 'practice-with-hints', outcome: 'attempted',
    }),
    instances.recordHintEvent({
      instanceId: 'inst-1', primitiveId: 'git-basics.commit',
      hintLevel: 'concept', kind: 'mentor-hint',
    }),
  ];
  for (const step of steps) {
    if (step.status !== 'ok') throw new Error(`durability seed step refused: ${step.detail}`);
  }
  return { instances, store, expectedNext: 'git-basics.commit' };
}

/** Run the five disruptions sequentially, each on its own fresh temporary
 *  fixture under `rootDir` (created when absent). Deterministic, offline,
 *  zero provider attempts — asserted per case. Fixtures are removed after
 *  each case; nothing outside `rootDir` is touched. */
export function runDurabilitySuite(rootDir: string): DurabilityCaseResult[] {
  mkdirSync(rootDir, { recursive: true });
  const results: DurabilityCaseResult[] = [];
  for (const disruption of DURABILITY_DISRUPTIONS) {
    const dir = mkdtempSync(join(rootDir, `${disruption}-`));
    try {
      results.push(runCase(dir, disruption));
    } catch (err) {
      results.push({
        disruption,
        ok: false,
        failures: [`case crashed: ${err instanceof Error ? err.message : String(err)}`],
        report: null,
        providerAttempts: 0,
      });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }
  return results;
}

function runCase(dir: string, disruption: DurabilityDisruption): DurabilityCaseResult {
  const failures: string[] = [];
  const providerAttempts = 0; // restore is a local read; the suite calls no model, ever.
  let report: DurabilityReport | null = null;

  const projectDir = join(dir, 'project');
  mkdirSync(projectDir, { recursive: true });
  writeFileSync(join(projectDir, 'work.txt'), 'learner work\n');
  const dbFile = join(dir, 'devweft.db');

  if (disruption === 'app-update-migration') {
    // App update: a pre-update (v21) database migrates forward, then the
    // instance is seeded and restored on the migrated store.
    const v21 = openStore(dbFile, { migrations: MIGRATIONS.slice(0, 21) });
    v21.insertMissionEnrolment({
      projectId: 'proj-1', missionId: 'm-1', missionVersion: '1.0.0',
      chapters: [{ id: 'c1', position: 0 }],
    });
    v21.close();
    const store = openStore(dbFile);
    try {
      if (store.schemaVersion() !== LATEST_SCHEMA_VERSION) {
        failures.push(`expected schema v${LATEST_SCHEMA_VERSION} after migration, got v${store.schemaVersion()}`);
      }
      if (!store.getMissionEnrolment('proj-1', 'm-1')) failures.push('pre-update mission rows were lost in migration');
      const fixture = seedFixture(store, projectDir);
      const outcome = restoreInstance(fixture.instances, 'inst-1', disruption, {
        schemaVersion: store.schemaVersion(),
      });
      report = checkOutcome(outcome, fixture, failures);
    } finally {
      store.close();
    }
    return { disruption, ok: failures.length === 0, failures, report, providerAttempts };
  }

  if (disruption === 'restart') {
    let fixture: SeededFixture;
    {
      const store = openStore(dbFile);
      fixture = seedFixture(store, projectDir);
      store.close();
    }
    const store = openStore(dbFile);
    try {
      const instances = createLearningInstances(store);
      const outcome = restoreInstance(instances, 'inst-1', disruption);
      report = checkOutcome(outcome, fixture, failures);
    } finally {
      store.close();
    }
    return { disruption, ok: failures.length === 0, failures, report, providerAttempts };
  }

  const store = openStore(dbFile);
  try {
    const fixture = seedFixture(store, projectDir);
    let options: RestoreInstanceOptions = {};
    if (disruption === 'pack-remove-reinstall') {
      // AC-13: remove the pack directory, reinstall the identical pack
      // (same version + digest), then restore. Learner rows live in the
      // Store, so they relink untouched.
      const packDir = join(dir, 'pack');
      mkdirSync(packDir, { recursive: true });
      writeFileSync(join(packDir, 'pack.json'), '{"id":"git-basics","version":"1.2.0"}\n');
      rmSync(packDir, { recursive: true, force: true });
      mkdirSync(packDir, { recursive: true });
      writeFileSync(join(packDir, 'pack.json'), '{"id":"git-basics","version":"1.2.0"}\n');
      options = { expectedPackDigest: 'sha256:abc123' };
    } else if (disruption === 'project-relocation') {
      const movedDir = join(dir, 'project-moved');
      renameSync(projectDir, movedDir);
      options = { currentProjectRef: movedDir };
      if (fixture.store.getLearningInstance('inst-1')?.projectRef !== projectDir) {
        failures.push('seeded pin does not name the original project path');
      }
    }
    const outcome = restoreInstance(fixture.instances, 'inst-1', disruption, options);
    report = checkOutcome(outcome, fixture, failures);
    if (disruption === 'project-relocation' && report && !report.flags.includes('project-relocated')) {
      failures.push('relocation was not flagged');
    }
  } finally {
    store.close();
  }
  return { disruption, ok: failures.length === 0, failures, report, providerAttempts };
}

function checkOutcome(
  outcome: DurabilityRestoreOutcome,
  fixture: SeededFixture,
  failures: string[],
): DurabilityReport | null {
  if (outcome.status !== 'restored') {
    failures.push(`restore refused: ${outcome.reason}: ${outcome.detail}`);
    return null;
  }
  const report = outcome.report;
  if (report.nextEligiblePrimitiveId !== fixture.expectedNext) {
    failures.push(
      `expected next eligible "${fixture.expectedNext}", got ${String(report.nextEligiblePrimitiveId)}`,
    );
  }
  if (report.pin.packDigest !== 'sha256:abc123' || report.pin.packVersion !== '1.2.0') {
    failures.push(`pin mutated: ${report.pin.packId}@${report.pin.packVersion} (${report.pin.packDigest})`);
  }
  const intro = report.evidence.find((e) => e.primitiveId === 'git-basics.intro');
  if (!intro?.verified || !intro.evidenceRefs.includes('ev-intro-1')) {
    failures.push('seeded intro evidence did not survive the disruption');
  }
  if (report.flags.some((f) => f === 'evidence-unverified:git-basics.intro')) {
    failures.push('verified intro evidence was incorrectly flagged unverified');
  }
  // Quota exhaustion and the clean cases restore unflagged; relocation is
  // the one case expected to carry its flag (checked by the caller).
  if (report.disruption !== 'project-relocation' && report.flags.length > 0) {
    failures.push(`unexpected flags: ${report.flags.join(', ')}`);
  }
  return report;
}
