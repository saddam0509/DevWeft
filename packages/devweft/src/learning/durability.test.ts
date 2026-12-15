// R-Q04g task 3.4 (learning-primitives-and-progress; DW-026; ADR-017/026):
// the durability suite — restart, app-update migration, pack remove+reinstall
// (AC-13), project relocation and quota exhaustion each restore the instance
// at the same next eligible activity, progress/evidence intact and
// missing/stale evidence flagged honestly. Real temporary Store/project
// fixtures, deterministic only: zero network, zero provider attempts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore, MIGRATIONS, LATEST_SCHEMA_VERSION } from '../store/index.ts';
import type { Store } from '../store/index.ts';
import { createLearningInstances } from './instances.ts';
import {
  DURABILITY_DISRUPTIONS,
  restoreInstance,
  runDurabilitySuite,
  type DurabilityRestoreOutcome,
} from './durability.ts';

const PROJECT_ORIGINAL = 'proj-original';

function pin(projectRef: string = PROJECT_ORIGINAL) {
  return {
    instanceId: 'inst-1',
    packId: 'git-basics',
    packVersion: '1.2.0',
    packDigest: 'sha256:abc123',
    lockRef: 'lock-7',
    locale: 'en',
    goals: ['learn-git'],
    assistanceMode: 'practice-with-hints' as const,
    projectRef,
    branchRef: 'main',
    rubricVersion: 'rubric-3',
    requiredPrimitives: [
      { id: 'git-basics.intro', kind: 'content-block' },
      { id: 'git-basics.commit', kind: 'checkpoint' },
      { id: 'git-basics.lab', kind: 'lab' },
    ],
    checkpointPrimitiveIds: ['git-basics.commit'],
  };
}

/** Seed one instance mid-flight: intro verified, an attempt + hint on commit.
 *  Next eligible activity is therefore `git-basics.commit`. */
function seedInstance(store: Store, projectRef: string = PROJECT_ORIGINAL) {
  const instances = createLearningInstances(store);
  const created = instances.createInstance(pin(projectRef));
  assert.equal(created.status, 'ok');
  assert.equal(instances.recordPrimitiveVerification({
    instanceId: 'inst-1', primitiveId: 'git-basics.intro',
    evidenceRefs: ['ev-intro-1'], verified: true,
  }).status, 'ok');
  assert.equal(instances.recordAttempt({
    instanceId: 'inst-1', primitiveId: 'git-basics.commit',
    assistanceMode: 'practice-with-hints', outcome: 'attempted',
  }).status, 'ok');
  assert.equal(instances.recordHintEvent({
    instanceId: 'inst-1', primitiveId: 'git-basics.commit',
    hintLevel: 'concept', kind: 'mentor-hint',
  }).status, 'ok');
  return instances;
}

function restored(outcome: DurabilityRestoreOutcome) {
  if (outcome.status !== 'restored') assert.fail(`expected restored, got refused/${outcome.reason}: ${outcome.detail}`);
  return outcome.report;
}

function tmpDir(): string {
  return mkdtempSync(join(tmpdir(), 'devweft-durability-'));
}

function cleanup(dir: string): void {
  rmSync(dir, { recursive: true, force: true });
}

test('closed disruption set names the five brief durability cases', () => {
  assert.deepEqual([...DURABILITY_DISRUPTIONS], [
    'restart',
    'app-update-migration',
    'pack-remove-reinstall',
    'project-relocation',
    'quota-exhaustion',
  ]);
});

test('suite: all five disruptions restore the same next eligible activity, evidence intact, zero provider attempts', () => {
  const dir = tmpDir();
  try {
    const results = runDurabilitySuite(dir);
    assert.equal(results.length, 5);
    assert.deepEqual(results.map((r) => r.disruption), [...DURABILITY_DISRUPTIONS]);
    for (const r of results) {
      assert.equal(r.ok, true, `${r.disruption} failed: ${r.failures.join('; ')}`);
      assert.equal(r.providerAttempts, 0, `${r.disruption} made a provider attempt`);
      assert.ok(r.report, `${r.disruption} produced no report`);
      assert.equal(r.report.nextEligiblePrimitiveId, 'git-basics.commit', `${r.disruption} next activity`);
      assert.deepEqual(r.report.progress, { verifiedRequired: 1, totalRequired: 3, percent: 33 });
      assert.deepEqual(r.report.verifiedPrimitiveIds, ['git-basics.intro']);
      const intro = r.report.evidence.find((e) => e.primitiveId === 'git-basics.intro');
      assert.equal(intro?.verified, true);
      assert.deepEqual(intro?.evidenceRefs, ['ev-intro-1']);
      assert.equal(r.report.pin.packDigest, 'sha256:abc123');
      assert.equal(r.report.pin.packVersion, '1.2.0');
    }
    // Only relocation is flagged; the other four restore cleanly.
    const byDisruption = new Map(results.map((r) => [r.disruption, r]));
    assert.deepEqual(byDisruption.get('project-relocation')?.report?.flags, ['project-relocated']);
    for (const d of ['restart', 'app-update-migration', 'pack-remove-reinstall', 'quota-exhaustion'] as const) {
      assert.deepEqual(byDisruption.get(d)?.report?.flags, [], `${d} should restore unflagged`);
    }
  } finally {
    cleanup(dir);
  }
});

test('restart: close and reopen the real Store; same next activity, state and learner history', () => {
  const dir = tmpDir();
  const file = join(dir, 'devweft.db');
  let beforeState = '';
  {
    const store = openStore(file);
    const instances = seedInstance(store);
    const snap = instances.getInstance('inst-1');
    assert.equal(snap.status, 'ok');
    if (snap.status === 'ok') beforeState = snap.value.derived.state;
    store.close();
  }
  const store = openStore(file);
  try {
    const instances = createLearningInstances(store);
    const report = restored(restoreInstance(instances, 'inst-1', 'restart'));
    assert.equal(report.state, beforeState);
    assert.equal(report.nextEligiblePrimitiveId, 'git-basics.commit');
    const snap = instances.getInstance('inst-1');
    assert.equal(snap.status, 'ok');
    if (snap.status === 'ok') {
      assert.equal(snap.value.attempts.length, 1, 'attempt history survives restart');
      assert.equal(snap.value.hintEvents.length, 1, 'hint history survives restart');
    }
  } finally {
    store.close();
    cleanup(dir);
  }
});

test('app-update migration: a v21 database migrates forward to v22 and the instance then survives reopen', () => {
  const dir = tmpDir();
  const file = join(dir, 'devweft.db');
  const v21 = openStore(file, { migrations: MIGRATIONS.slice(0, 21) });
  assert.equal(v21.schemaVersion(), 21);
  v21.insertMissionEnrolment({
    projectId: 'proj-1', missionId: 'm-1', missionVersion: '1.0.0',
    chapters: [{ id: 'c1', position: 0 }],
  });
  v21.close();

  const store = openStore(file);
  try {
    assert.equal(store.schemaVersion(), LATEST_SCHEMA_VERSION);
    assert.ok(store.getMissionEnrolment('proj-1', 'm-1'), 'pre-update rows survive migration');
    const instances = seedInstance(store);
    const report = restored(restoreInstance(instances, 'inst-1', 'app-update-migration', {
      schemaVersion: store.schemaVersion(),
    }));
    assert.equal(report.nextEligiblePrimitiveId, 'git-basics.commit');
    assert.deepEqual(report.flags, []);
  } finally {
    store.close();
  }
  // Idempotent reopen after the update: still latest, instance intact.
  const again = openStore(file);
  try {
    assert.equal(again.schemaVersion(), LATEST_SCHEMA_VERSION);
    const instances = createLearningInstances(again);
    assert.equal(restored(restoreInstance(instances, 'inst-1', 'restart')).nextEligiblePrimitiveId, 'git-basics.commit');
  } finally {
    again.close();
    cleanup(dir);
  }
});

test('AC-13: pack removed and reinstalled at same version/digest relinks notes, attempts, progress and evidence', () => {
  const dir = tmpDir();
  const packDir = join(dir, 'pack');
  mkdirSync(packDir, { recursive: true });
  writeFileSync(join(packDir, 'pack.json'), '{"id":"git-basics","version":"1.2.0"}\n');
  const store = openStore(join(dir, 'devweft.db'));
  try {
    const instances = seedInstance(store);
    const before = instances.getInstance('inst-1');
    assert.equal(before.status, 'ok');
    // Remove the pack directory entirely, then reinstall the identical pack.
    rmSync(packDir, { recursive: true, force: true });
    assert.equal(existsSync(packDir), false);
    mkdirSync(packDir, { recursive: true });
    writeFileSync(join(packDir, 'pack.json'), '{"id":"git-basics","version":"1.2.0"}\n');

    const report = restored(restoreInstance(instances, 'inst-1', 'pack-remove-reinstall', {
      expectedPackDigest: 'sha256:abc123',
    }));
    assert.equal(report.nextEligiblePrimitiveId, 'git-basics.commit');
    assert.deepEqual(report.flags, []);
    const after = instances.getInstance('inst-1');
    assert.equal(after.status, 'ok');
    if (before.status === 'ok' && after.status === 'ok') {
      assert.deepEqual(after.value.attempts, before.value.attempts, 'no learner row lost (attempts)');
      assert.deepEqual(after.value.hintEvents, before.value.hintEvents, 'no learner row lost (hints)');
      assert.deepEqual(after.value.evidence, before.value.evidence, 'no learner row lost (evidence)');
      assert.deepEqual(after.value.instance, before.value.instance, 'pin untouched by reinstall');
    }
  } finally {
    store.close();
    cleanup(dir);
  }
});

test('pack reinstall at a different digest is flagged honestly and never mutates the pin (AC-11)', () => {
  const dir = tmpDir();
  const store = openStore(join(dir, 'devweft.db'));
  try {
    const instances = seedInstance(store);
    const beforeRow = JSON.stringify(store.getLearningInstance('inst-1'));
    const report = restored(restoreInstance(instances, 'inst-1', 'pack-remove-reinstall', {
      expectedPackDigest: 'sha256:different',
    }));
    assert.deepEqual(report.flags, ['pack-digest-mismatch']);
    assert.ok(report.detail !== null);
    assert.match(report.detail, /sha256:different/);
    assert.match(report.detail, /sha256:abc123/);
    assert.equal(report.pin.packDigest, 'sha256:abc123', 'instance stays pinned to its digest');
    assert.equal(JSON.stringify(store.getLearningInstance('inst-1')), beforeRow, 'pin row byte-identical');
  } finally {
    store.close();
    cleanup(dir);
  }
});

test('project relocation: real directory move restores at the same activity and reports both paths, pin unchanged', () => {
  const dir = tmpDir();
  const original = join(dir, 'project-original');
  const moved = join(dir, 'project-moved');
  mkdirSync(original, { recursive: true });
  writeFileSync(join(original, 'work.txt'), 'learner work\n');
  const store = openStore(join(dir, 'devweft.db'));
  try {
    const instances = seedInstance(store, original);
    const beforeRow = JSON.stringify(store.getLearningInstance('inst-1'));
    renameSync(original, moved);
    assert.equal(existsSync(join(moved, 'work.txt')), true);

    const report = restored(restoreInstance(instances, 'inst-1', 'project-relocation', {
      currentProjectRef: moved,
    }));
    assert.equal(report.nextEligiblePrimitiveId, 'git-basics.commit');
    assert.deepEqual(report.flags, ['project-relocated']);
    assert.ok(report.detail !== null);
    assert.ok(report.detail.includes(original), 'detail names the pinned path');
    assert.ok(report.detail.includes(moved), 'detail names the current path');
    assert.equal(report.pin.projectRef, original, 'pin still names the original path (reported, not guessed)');
    assert.equal(JSON.stringify(store.getLearningInstance('inst-1')), beforeRow, 'restore wrote nothing');
    // Same path again: no flag.
    const steady = restored(restoreInstance(instances, 'inst-1', 'project-relocation', {
      currentProjectRef: original,
    }));
    assert.deepEqual(steady.flags, []);
  } finally {
    store.close();
    cleanup(dir);
  }
});

test('quota exhaustion: AI step pauses at the checkpoint with zero provider attempts; deterministic restore resumes at the same activity', () => {
  const dir = tmpDir();
  const store = openStore(join(dir, 'devweft.db'));
  try {
    const instances = seedInstance(store);
    const beforeRow = JSON.stringify(store.getLearningInstance('inst-1'));
    const report = restored(restoreInstance(instances, 'inst-1', 'quota-exhaustion'));
    assert.equal(report.nextEligiblePrimitiveId, 'git-basics.commit');
    assert.deepEqual(report.flags, []);
    assert.ok(report.detail !== null);
    assert.match(report.detail, /quota/i);
    assert.equal(JSON.stringify(store.getLearningInstance('inst-1')), beforeRow, 'quota restore wrote nothing');
  } finally {
    store.close();
    cleanup(dir);
  }
});

test('stale/undermined evidence is flagged honestly on restore, never hidden', () => {
  const dir = tmpDir();
  const store = openStore(join(dir, 'devweft.db'));
  try {
    const instances = seedInstance(store);
    // The checkpoint evidence that once verified is withdrawn.
    assert.equal(instances.recordPrimitiveVerification({
      instanceId: 'inst-1', primitiveId: 'git-basics.commit',
      evidenceRefs: ['ev-commit-1'], verified: true,
    }).status, 'ok');
    assert.equal(instances.recordPrimitiveVerification({
      instanceId: 'inst-1', primitiveId: 'git-basics.commit',
      evidenceRefs: [], verified: false, detail: 'evidence revised: ev-commit-1 withdrawn',
    }).status, 'ok');
    const report = restored(restoreInstance(instances, 'inst-1', 'restart'));
    assert.equal(report.state, 'needs-reassessment');
    assert.ok(
      report.flags.includes('evidence-unverified:git-basics.commit'),
      `expected undermined-evidence flag, got ${JSON.stringify(report.flags)}`,
    );
    const commit = report.evidence.find((e) => e.primitiveId === 'git-basics.commit');
    assert.equal(commit?.verified, false);
    assert.match(commit?.detail ?? '', /withdrawn/);
  } finally {
    store.close();
    cleanup(dir);
  }
});

test('awaiting-evidence rows are flagged, not silently treated as verified', () => {
  const dir = tmpDir();
  const store = openStore(join(dir, 'devweft.db'));
  try {
    const instances = createLearningInstances(store);
    assert.equal(instances.createInstance(pin()).status, 'ok');
    assert.equal(instances.recordPrimitiveVerification({
      instanceId: 'inst-1', primitiveId: 'git-basics.intro',
      evidenceRefs: [], verified: false, awaitingEvidence: true, detail: 'awaiting learner artefact',
    }).status, 'ok');
    const report = restored(restoreInstance(instances, 'inst-1', 'restart'));
    assert.equal(report.state, 'awaiting-evidence');
    assert.deepEqual(report.flags, ['awaiting-evidence:git-basics.intro']);
    assert.equal(report.progress.verifiedRequired, 0);
  } finally {
    store.close();
    cleanup(dir);
  }
});

test('restore refuses unknown instances and unknown disruptions instead of guessing', () => {
  const dir = tmpDir();
  const store = openStore(join(dir, 'devweft.db'));
  try {
    const instances = seedInstance(store);
    const missing = restoreInstance(instances, 'nope', 'restart');
    assert.equal(missing.status, 'refused');
    if (missing.status === 'refused') assert.equal(missing.reason, 'no-instance');
    const bogus = restoreInstance(instances, 'inst-1', 'bogus' as never);
    assert.equal(bogus.status, 'refused');
    if (bogus.status === 'refused') assert.equal(bogus.reason, 'invalid-input');
    const blank = restoreInstance(instances, '', 'restart');
    assert.equal(blank.status, 'refused');
  } finally {
    store.close();
    cleanup(dir);
  }
});
