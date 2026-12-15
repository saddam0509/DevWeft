// Failure Academy fault families (learning-debug-and-failure-labs tasks
// 4.1–4.4, DW-026/DW-023; EDU-08; AC-26/AC-19; ADR-013/017/021/022/026/033/041;
// design D3/D5/D9): the closed, host-reviewed fault-family catalogue injected
// as seeded, labelled events into the disposable instance only, with
// *verified* recovery per family — a restored-hash check, redaction +
// synthetic rotation records via the shared redactor, or rollback
// verification — never recovery by assertion. The secret-leak fake is
// host-generated at injection time in one reserved non-vendor format
// (`dwfake_…`), recognised by the vault leak guard and the shared redactor;
// packs never ship secret-shaped fixtures, and a real-format secret in pack
// fixture text refuses admission naming file/line/kind. A risky family below
// its sandbox floor is refused unconditionally before any action (counting
// proof in the tests: no Store row, no workspace, no process).
//
// Composition over settled seams, extending none of them:
// - the instance store (`instances.ts`): attempt rows live there (ADR-017);
//   lab progress is derived only from recorded recovery/verification here.
// - the exercise-workspace copy seam (`exercise-workspace.ts`): fixtures are
//   copied into a disposable workspace; the learner's real project, the real
//   backup subsystem and the vault are never sources or targets.
// - the sandbox-floor probe (`primitives-exec.ts`'s `LabAdmissionLevels`
//   shape): admission consults the backend's `levels()` only; below the
//   floor nothing starts and there is no L0 fallback or override (ADR-022).
// - the shared redactor (`log/redactor.ts`, ADR-033) and the vault leak guard
//   patterns (`vault/leak-guard.ts`, ADR-041): the reserved fake format is
//   added to both, so both recognise it by kind and never echo its value.
// - routing/quota isolation (ADR-021): the provider-outage family is
//   lab-local simulated state only; an injected routing fingerprint is
//   re-read at verify time and must be unchanged, with zero provider
//   contacts — the drill never touches real routing, eligibility or quotas.
//
// Outcomes are values, never throws, mirroring instances.ts/debug-lab.ts.
import { createHash, randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { createRedactor } from '../log/index.ts';
import { SECRET_PATTERNS } from '../vault/index.ts';
import type { SandboxLevel, LevelInfo } from '../sandbox/index.ts';
import type { LabAdmissionLevels } from './primitives-exec.ts';
import {
  createExerciseWorkspaces,
  createMemoryWorkspaceStore,
} from './exercise-workspace.ts';
import type { ExerciseWorkspaces } from './exercise-workspace.ts';
import {
  type CreateInstancePin,
  type LearningAssistance,
  type LearningInstances,
} from './instances.ts';

/** Standing honest label for every fault event and evidence row (design D6). */
export const FAILURE_ACADEMY_LABEL = 'simulated fault (Failure Academy)' as const;

/**
 * The closed host-reviewed fault-family catalogue (design D3): packs may
 * *reference* a family by id; they can never define fault code or a new
 * family — unknown families refuse at load naming the family.
 */
export const FAULT_FAMILIES = [
  'db-corrupt-restore',
  'secret-leak',
  'provider-outage',
  'bad-release',
  'merge-conflict',
  'storage-limit',
] as const;

export type FaultFamily = (typeof FAULT_FAMILIES)[number];

/** Pattern kind of the reserved host fake secret, everywhere it is recognised. */
export const FAKE_SECRET_KIND = 'synthetic-fake-secret' as const;

/** One catalogue entry: the family, its label, its risk class and floor. */
export interface FaultFamilyDef {
  family: FaultFamily;
  label: typeof FAILURE_ACADEMY_LABEL;
  /** Risky families (design D5) are blocked unconditionally below their floor. */
  risky: boolean;
  /** Sandbox floor for this family: risky → L1, deterministic data work → L0. */
  requiredLevel: SandboxLevel;
  /** Stable one-line description of the inject → recover → verify shape. */
  shape: string;
}

const CATALOGUE: Readonly<Record<FaultFamily, FaultFamilyDef>> = {
  'db-corrupt-restore': {
    family: 'db-corrupt-restore',
    label: FAILURE_ACADEMY_LABEL,
    risky: false,
    requiredLevel: 'L0',
    shape: 'corrupt synthetic rows → restore from the authored backup fixture → restored-hash check',
  },
  'secret-leak': {
    family: 'secret-leak',
    label: FAILURE_ACADEMY_LABEL,
    risky: true,
    requiredLevel: 'L1',
    shape: 'host-generated reserved-format fake leaks into lab logs → redact (shared redactor) + synthetic rotation records → leak-clear check',
  },
  'provider-outage': {
    family: 'provider-outage',
    label: FAILURE_ACADEMY_LABEL,
    risky: false,
    requiredLevel: 'L0',
    shape: 'lab-local simulated outage pauses AI steps → deterministic work continues → routing/quota unchanged, no provider contact',
  },
  'bad-release': {
    family: 'bad-release',
    label: FAILURE_ACADEMY_LABEL,
    risky: false,
    requiredLevel: 'L0',
    shape: 'seeded regression ships into the lab copy → rollback to the pinned snapshot → rollback hash verification',
  },
  'merge-conflict': {
    family: 'merge-conflict',
    label: FAILURE_ACADEMY_LABEL,
    risky: false,
    requiredLevel: 'L0',
    shape: 'conflict markers injected into the disposable clone → learner resolution → marker-free check',
  },
  'storage-limit': {
    family: 'storage-limit',
    label: FAILURE_ACADEMY_LABEL,
    risky: false,
    requiredLevel: 'L0',
    shape: 'bounded lab quota filled → authored cleanup frees it → under-quota check',
  },
};

const FAMILY_SET: ReadonlySet<string> = new Set<string>(FAULT_FAMILIES);

/** True when `name` is a host-catalogued fault family. */
export function isFaultFamily(name: unknown): name is FaultFamily {
  return typeof name === 'string' && FAMILY_SET.has(name);
}

/** The catalogue entry for a family, or `null` for an unknown family. */
export function faultFamilyDef(family: unknown): FaultFamilyDef | null {
  if (!isFaultFamily(family)) return null;
  return CATALOGUE[family];
}

/**
 * Generate one host fake secret in the single reserved non-vendor format
 * (`dwfake_` + 32 alphanumeric chars). The prefix is reserved by DevWeft and
 * matches no real vendor shape (`sk-`, `AIza`, `ghp_`, `xox…`, `AKIA…`); the
 * value exists only inside the disposable lab workspace and is never shipped
 * by a pack, exported, or echoed in evidence (design D9).
 */
export function generateFakeSecret(): string {
  return `dwfake_${randomBytes(24).toString('base64url').replace(/[^A-Za-z0-9]/g, '').slice(0, 32).padEnd(32, 'x')}`;
}

const FAKE_RE = /\bdwfake_[A-Za-z0-9]{16,}\b/g;

/** Why a fault-admission or academy operation refused — closed set, stable. */
export type FailureAcademyRefusalReason =
  | 'invalid-input'
  | 'unknown-fault-family'
  | 'unknown-lab'
  | 'below-sandbox-floor'
  | 'target-outside-workspace'
  | 'secret-in-fixture'
  | 'out-of-order'
  | 'empty-step'
  | 'workspace-refused'
  | 'instance-refused';

/** Outcome of an academy operation: a value, or an honest refusal. */
export type FailureAcademyOutcome<T> =
  | { status: 'ok'; value: T }
  | { status: 'refused'; reason: FailureAcademyRefusalReason; detail: string };

export type FaultLabStatus = 'seeded' | 'injected' | 'recovered' | 'verified';

export type FaultRecoveryKind = 'restored-hash' | 'redaction+rotation' | 'rollback' | 'outage-isolation' | 'conflict-clear' | 'under-quota';

/** The recovery verification record: kind plus the check that produced it. */
export interface FaultRecoveryRecord {
  kind: FaultRecoveryKind;
  /** What was actually checked (hash, redaction scan, routing fingerprint…). */
  check: string;
  at: number;
}

/** Secret-leak evidence: where the fake is, by file/line/kind — never its value. */
export interface FaultLeakInfo {
  patternKind: typeof FAKE_SECRET_KIND;
  file: string;
  line: number;
  /** Synthetic rotation record id (the lab credential rotation, recorded only). */
  rotationRecordId: string | null;
}

/** The durable-ish fault-lab record over one disposable instance. */
export interface FaultRecord {
  instanceId: string;
  workspaceId: string;
  family: FaultFamily;
  label: typeof FAILURE_ACADEMY_LABEL;
  status: FaultLabStatus;
  /** SHA-256 of the pristine seeded snapshot the recovery restores toward. */
  snapshotSha256: string;
  /** True only on recorded verification evidence — never on a claim. */
  verified: boolean;
  recovery: FaultRecoveryRecord | null;
  leak: FaultLeakInfo | null;
  /** Named evidence still missing; empty exactly when verified. */
  missingEvidence: string[];
}

export interface SeedFaultLabInput {
  instanceId: string;
  workspaceId: string;
  /** Host-catalogued family id (pack data references it; never defines code). */
  family: FaultFamily;
  /**
   * Optional fault target the caller proposes. Anything that is not a
   * lab-relative path inside the disposable workspace refuses admission
   * naming the target — vault, real projects and absolute paths included.
   */
  targetPath?: string | undefined;
  /** Assistance level pinned for the instance; default `practice-with-hints`. */
  assistanceMode?: LearningAssistance | undefined;
}

export interface FaultFamilyAdmissionDeps {
  /** Sandbox level probe (`SandboxBackend.levels()`), the single source of truth. */
  levels: LabAdmissionLevels;
}

export type FaultFamilyAdmissionOutcome =
  | { ok: true; family: FaultFamily; level: SandboxLevel; label: string }
  | { ok: false; reason: 'below-sandbox-floor' | 'unknown-fault-family' | 'invalid-input'; detail: string; requiredLevel?: SandboxLevel };

export interface FailureAcademyOptions {
  /** Settled instance store port (attempt rows live there, ADR-017). */
  instances: LearningInstances;
  /** Authored fixture directory seeded into the disposable copy (read-only). */
  fixtureDir: string;
  /** Disposable workspace root; each lab lives at `<root>/<workspaceId>`. */
  workspaceRoot: string;
  /** Sandbox level probe consulted before any risky family starts (ADR-022). */
  levels: LabAdmissionLevels;
  /**
   * Host fake-secret generator seam (default: `generateFakeSecret`). The fake
   * is generated host-side at injection time — never pack-shipped.
   */
  generateFakeSecret?: (() => string) | undefined;
  /**
   * Routing/quota fingerprint seam (ADR-021): read at injection and re-read
   * at verification; the provider-outage drill verifies it is unchanged.
   */
  routingFingerprint?: (() => string) | undefined;
  /** Counting provider-contact seam: must stay at its injection value. */
  providerContactCount?: (() => number) | undefined;
  /** Injectable clock (epoch ms); default `Date.now`. Stamps stay monotonic. */
  now?: (() => number) | undefined;
}

/** The Failure Academy port the learning runtime consumes. Outcomes are values. */
export interface FailureAcademy {
  seedLab(input: SeedFaultLabInput): Promise<FailureAcademyOutcome<FaultRecord>>;
  injectFault(instanceId: string): Promise<FailureAcademyOutcome<FaultRecord>>;
  claimRecovery(instanceId: string, claim: string): FailureAcademyOutcome<FaultRecord>;
  recover(instanceId: string, input?: { content?: string | undefined }): FailureAcademyOutcome<FaultRecord>;
  verifyRecovery(instanceId: string): FailureAcademyOutcome<FaultRecord>;
  resetLab(instanceId: string): FailureAcademyOutcome<FaultRecord>;
  /** Redacted-only evidence export text; the raw fake never appears in it. */
  exportEvidence(instanceId: string): FailureAcademyOutcome<{ text: string }>;
  /** Pure derivation from recorded evidence; reading advances nothing. */
  assess(instanceId: string): FailureAcademyOutcome<FaultRecord>;
  snapshot(instanceId: string): FailureAcademyOutcome<FaultRecord>;
}

const DETAIL_MAX = 2000;
const LAB_PRIMITIVE_ID = 'failure-academy.exercise';
const WORKSPACE_ID_RE = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
const SANDBOX_LEVELS: readonly SandboxLevel[] = ['L0', 'L1', 'L2'];
const levelRank = (level: SandboxLevel): number => SANDBOX_LEVELS.indexOf(level);

/** Pinned fixture files per family (authored data, copied into the lab copy). */
const FAMILY_FILES: Readonly<Record<FaultFamily, readonly string[]>> = {
  'db-corrupt-restore': ['db.json', 'db.backup.json'],
  'secret-leak': ['app.log'],
  'provider-outage': ['app.log'],
  'bad-release': ['src/app.ts'],
  'merge-conflict': ['conflict.txt'],
  'storage-limit': ['app.log'],
};

const STORAGE_QUOTA_BYTES = 4096;
const FILL_FILE = 'fill.bin';

function ok<T>(value: T): FailureAcademyOutcome<T> {
  return { status: 'ok', value };
}

function refused<T>(reason: FailureAcademyRefusalReason, detail: string): FailureAcademyOutcome<T> {
  return { status: 'refused', reason, detail };
}

function truncate(text: string): string {
  return text.length > DETAIL_MAX ? `…${text.slice(-DETAIL_MAX)}` : text;
}

function nonEmpty(v: unknown): v is string {
  return typeof v === 'string' && v.trim() !== '';
}

function sha256Hex(text: string): string {
  return createHash('sha256').update(text, 'utf8').digest('hex');
}

function validWorkspaceId(v: unknown): v is string {
  return typeof v === 'string' && WORKSPACE_ID_RE.test(v) && !v.includes('..');
}

/** Lab-relative path grammar: no absolute paths, no `..`, no backslash tricks. */
function safeRelPath(v: unknown): string | null {
  if (typeof v !== 'string' || v.length === 0) return null;
  if (v.includes('\\') || v.includes('\0') || isAbsolute(v)) return null;
  const parts = v.split('/');
  for (const part of parts) {
    if (part === '' || part === '.' || part === '..') return null;
  }
  return parts.join('/');
}

/**
 * Targets the fence excludes by name even when written as relative paths
 * (design D5): the vault, real backups and ungranted host locations can
 * never be lab fault targets.
 */
function isExcludedTarget(target: string): boolean {
  const lower = target.toLowerCase().replace(/\\/g, '/');
  const segments = lower.split('/');
  return segments.some(
    (seg) =>
      seg === 'vault' ||
      seg.startsWith('vault-') ||
      seg === '.vault' ||
      seg === 'backups' ||
      seg === 'backup' ||
      seg === 'db.backup.json',
  );
}

function levelInfoText(infos: readonly LevelInfo[], level: SandboxLevel): string {
  const info = infos.find((l) => l.level === level);
  return info ? `${info.label} (${info.reason ?? 'reported by the sandbox backend'})` : 'not reported by the sandbox backend';
}

/**
 * Admit one fault family at its floor (fail-closed, server-side). Risky
 * families require L1; below the floor the refusal names the required level
 * and the reduced-isolation limit, unconditionally — there is no override
 * field, and any smuggled extra property is ignored. A missing or throwing
 * probe refuses fail-closed. Admission only decides; nothing starts here.
 */
export async function admitFaultFamily(
  family: unknown,
  deps: FaultFamilyAdmissionDeps,
): Promise<FaultFamilyAdmissionOutcome> {
  const def = faultFamilyDef(family);
  if (!def) {
    return {
      ok: false,
      reason: 'unknown-fault-family',
      detail: `fault family "${String(family)}" is not in the host-reviewed catalogue (${FAULT_FAMILIES.join(', ')}); refusing at load — packs reference host families by id and never define fault code`,
    };
  }
  if (typeof deps?.levels?.levels !== 'function') {
    return {
      ok: false,
      reason: 'below-sandbox-floor',
      requiredLevel: def.requiredLevel,
      detail: `fault family "${def.family}" requires sandbox level ${def.requiredLevel}, but no sandbox levels probe is configured — refusing fail-closed, never downgraded to L0 (reduced isolation)`,
    };
  }
  let infos: LevelInfo[];
  try {
    infos = await deps.levels.levels();
  } catch (err) {
    return {
      ok: false,
      reason: 'below-sandbox-floor',
      requiredLevel: def.requiredLevel,
      detail: `fault family "${def.family}" requires sandbox level ${def.requiredLevel}, which could not be probed (${err instanceof Error ? err.message : String(err)}) — refusing fail-closed, never downgraded to L0 (reduced isolation)`,
    };
  }
  if (!Array.isArray(infos)) {
    return {
      ok: false,
      reason: 'below-sandbox-floor',
      requiredLevel: def.requiredLevel,
      detail: `fault family "${def.family}" requires sandbox level ${def.requiredLevel}, but the levels probe returned no usable report — refusing fail-closed, never downgraded to L0 (reduced isolation)`,
    };
  }
  // The family's floor is the requirement; an available higher level also
  // satisfies it (admission at or above the floor, never below).
  const floorRank = levelRank(def.requiredLevel);
  const admitted = infos
    .filter((l) => l.available === true && levelRank(l.level) >= floorRank)
    .sort((a, b) => levelRank(a.level) - levelRank(b.level))[0];
  if (admitted) {
    return { ok: true, family: def.family, level: admitted.level, label: admitted.label };
  }
  const highest = infos
    .filter((l) => l.available === true)
    .sort((a, b) => levelRank(b.level) - levelRank(a.level))[0];
  const availableText = highest
    ? `${highest.label} is the highest isolation available`
    : 'no sandbox level is available';
  return {
    ok: false,
    reason: 'below-sandbox-floor',
    requiredLevel: def.requiredLevel,
    detail:
      `fault family "${def.family}" requires sandbox level ${def.requiredLevel} (${levelInfoText(infos, def.requiredLevel)}), which is unavailable; ` +
      `${availableText} — refused unconditionally naming the required level L1, with no L0 fallback and no override (reduced isolation cannot run a risky fault); ` +
      `data reading still works, but no instance, workspace or process starts`,
  };
}

interface LabInternal {
  record: FaultRecord;
  pin: CreateInstancePin;
  /** Pristine file contents at seed time, for hash-verified recovery. */
  pristine: Map<string, string>;
  claimed: string | null;
  /** Routing fingerprint + provider-contact count captured at injection. */
  routingAtInject: string | null;
  providerContactsAtInject: number | null;
  /** Host fake secret value — held only here + the lab log file, never echoed. */
  fakeSecret: string | null;
  recoveredAt: number | null;
}

/** Create the Failure Academy port over the settled seams (design D3/D5/D9). */
export function createFailureAcademy(options: FailureAcademyOptions): FailureAcademy {
  if (!options?.instances || !options?.levels || !nonEmpty(options.fixtureDir) || !nonEmpty(options.workspaceRoot)) {
    throw new Error('createFailureAcademy: instances, levels, fixtureDir and workspaceRoot are required');
  }
  const now = options.now ?? Date.now;
  let lastStamp = 0;
  const stamp = (): number => {
    const t = now();
    const base = typeof t === 'number' && Number.isFinite(t) ? t : 0;
    const issued = Math.max(base, lastStamp);
    lastStamp = issued + 1;
    return issued;
  };
  const generateFake = options.generateFakeSecret ?? generateFakeSecret;
  const workspaces: ExerciseWorkspaces = createExerciseWorkspaces({
    workspaceRoot: options.workspaceRoot,
    store: createMemoryWorkspaceStore(),
  });
  const redactor = createRedactor();

  const labs = new Map<string, LabInternal>();

  function workspaceDirOf(lab: LabInternal): string {
    const ws = workspaces.getWorkspace(lab.record.workspaceId);
    if (ws.status === 'ok' && ws.value) return ws.value.workspaceDir;
    return join(resolve(options.workspaceRoot), lab.record.workspaceId);
  }

  function snapshotHashOf(lab: LabInternal): string {
    const hash = createHash('sha256');
    for (const rel of [...lab.pristine.keys()].sort()) {
      hash.update(`file\0${rel}\0`);
      hash.update(lab.pristine.get(rel) ?? '');
      hash.update('\0');
    }
    return hash.digest('hex');
  }

  function readLabFile(lab: LabInternal, rel: string): string | null {
    const target = join(workspaceDirOf(lab), ...rel.split('/'));
    try {
      return readFileSync(target, 'utf8');
    } catch {
      return null;
    }
  }

  function writeLabFile(lab: LabInternal, rel: string, content: string): boolean {
    const safe = safeRelPath(rel);
    if (safe === null) return false;
    const dir = workspaceDirOf(lab);
    const target = resolve(join(dir, ...safe.split('/')));
    const relToBase = relative(resolve(dir), target);
    if (relToBase === '' || relToBase.startsWith(`..${sep}`) || relToBase === '..' || isAbsolute(relToBase)) return false;
    try {
      mkdirSync(dirname(target), { recursive: true, mode: 0o700 });
      writeFileSync(target, Buffer.from(content, 'utf8'), { mode: 0o600 });
      return true;
    } catch {
      return false;
    }
  }

  function refresh(lab: LabInternal): FaultRecord {
    lab.record.missingEvidence = missingEvidenceOf(lab);
    lab.record.verified = lab.record.status === 'verified';
    return structuredClone(lab.record);
  }

  function missingEvidenceOf(lab: LabInternal): string[] {
    if (lab.record.status === 'verified') return [];
    const missing: string[] = [];
    if (lab.record.status === 'seeded') missing.push('fault-injected');
    if (lab.record.status === 'injected') missing.push(recoveryStepOf(lab.record.family));
    if (lab.record.status === 'recovered') missing.push(verificationStepOf(lab.record.family));
    return missing;
  }

  function recoveryStepOf(family: FaultFamily): string {
    switch (family) {
      case 'db-corrupt-restore': return 'restored-from-backup-fixture (restored-hash check still to run)';
      case 'secret-leak': return 'redaction + synthetic rotation records (leak-clear check still to run)';
      case 'provider-outage': return 'outage cleared in lab-local state (isolation check still to run)';
      case 'bad-release': return 'rollback performed (rollback-verification hash check still to run)';
      case 'merge-conflict': return 'conflict resolved (marker-free check still to run)';
      case 'storage-limit': return 'authored cleanup performed (under-quota check still to run)';
    }
  }

  function verificationStepOf(family: FaultFamily): string {
    switch (family) {
      case 'db-corrupt-restore': return 'restored-hash verification (recovered bytes must hash to the pinned snapshot)';
      case 'secret-leak': return 'leak-clear verification (no fake value remains in lab logs; rotation records present)';
      case 'provider-outage': return 'outage-isolation verification (routing fingerprint unchanged, zero provider contacts)';
      case 'bad-release': return 'rollback-verification hash check (recovered bytes must hash to the pinned snapshot)';
      case 'merge-conflict': return 'conflict-clear verification (no conflict markers remain)';
      case 'storage-limit': return 'under-quota verification (lab copy back under its bounded quota)';
    }
  }

  function lookup(instanceId: string): LabInternal | null {
    return labs.get(instanceId) ?? null;
  }

  function recordAttempt(
    lab: LabInternal,
    outcome: 'attempted' | 'passed' | 'failed',
    detail: string,
  ): FailureAcademyOutcome<boolean> {
    const recorded = options.instances.recordAttempt({
      instanceId: lab.record.instanceId,
      primitiveId: LAB_PRIMITIVE_ID,
      assistanceMode: lab.pin.assistanceMode,
      outcome,
      evidenceRefs: [`failure-academy:${lab.record.family}:${lab.record.status}`],
      detail: truncate(detail),
    });
    if (recorded.status !== 'ok') {
      return refused('instance-refused', `recording the attempt refused (${recorded.reason}: ${recorded.detail})`);
    }
    return ok(true);
  }

  /**
   * Admission scan (design D9 / R-Q03): any real-format secret in the fixture
   * text refuses the whole lab naming file, line and true pattern kind —
   * never echoing the value. The reserved fake format itself is host-only:
   * a pack fixture carrying it is refused the same way (packs never ship
   * secret-shaped fixtures, of any format).
   */
  function scanFixturesForSecrets(files: readonly string[]): { file: string; line: number; kind: string } | null {
    const syntheticRe = /\bdwfake_[A-Za-z0-9]{16,}\b/g;
    for (const rel of files) {
      let text: string;
      try {
        text = readFileSync(join(resolve(options.fixtureDir), ...rel.split('/')), 'utf8');
      } catch {
        continue;
      }
      const lines = text.split('\n');
      for (let i = 0; i < lines.length; i += 1) {
        const line = lines[i] ?? '';
        for (const { kind, re } of SECRET_PATTERNS) {
          re.lastIndex = 0;
          if (re.test(line)) {
            re.lastIndex = 0;
            return { file: rel, line: i + 1, kind };
          }
          re.lastIndex = 0;
        }
        syntheticRe.lastIndex = 0;
        if (syntheticRe.test(line)) {
          return { file: rel, line: i + 1, kind: FAKE_SECRET_KIND };
        }
        syntheticRe.lastIndex = 0;
      }
    }
    return null;
  }

  async function seedLab(input: SeedFaultLabInput): Promise<FailureAcademyOutcome<FaultRecord>> {
    if (!input || typeof input !== 'object') return refused('invalid-input', 'seedLab needs a seed input');
    if (!nonEmpty(input.instanceId)) return refused('invalid-input', 'seedLab needs a non-empty instanceId');
    if (!validWorkspaceId(input.workspaceId)) {
      return refused('invalid-input', `seedLab: unsafe workspace id "${String(input.workspaceId)}"`);
    }
    // Closed catalogue first (design D3): an unknown family refuses at load
    // naming it — no instance starts, no workspace is created.
    const def = faultFamilyDef(input.family);
    if (!def) {
      return refused(
        'unknown-fault-family',
        `fault family "${String(input.family)}" is not in the host-reviewed catalogue (${FAULT_FAMILIES.join(', ')}); refusing at load — no instance starts`,
      );
    }
    // Fault targets are lab-relative paths inside the disposable workspace
    // only: vault paths, real projects and absolute paths refuse by name.
    if (input.targetPath !== undefined && (safeRelPath(input.targetPath) === null || isExcludedTarget(input.targetPath))) {
      return refused(
        'target-outside-workspace',
        `fault target "${String(input.targetPath)}" is outside the disposable lab workspace; faults name host families and target only the lab copy (vault, real backups, real projects and provider config are excluded) — nothing is injected`,
      );
    }
    // Sandbox floor before any action (design D5): a risky family below its
    // floor is refused unconditionally — no L0 fallback, no override, and
    // counting proof that nothing started (no Store row, no workspace).
    const admitted = await admitFaultFamily(def.family, options);
    if (!admitted.ok) {
      return refused('below-sandbox-floor', admitted.detail);
    }
    // Pack fixtures are data, never secret-shaped (design D9): a real-format
    // secret in fixture text refuses admission naming file/line/kind.
    const files = FAMILY_FILES[def.family];
    const hit = scanFixturesForSecrets(files);
    if (hit) {
      return refused(
        'secret-in-fixture',
        `pack fixture "${hit.file}" line ${hit.line} carries secret-shaped content (kind ${hit.kind}); refusing the whole lab at admission exactly as pack-trust requires — the value is never echoed, and pack-shipped secret fixtures are never admitted`,
      );
    }
    const assistanceMode: LearningAssistance = input.assistanceMode ?? 'practice-with-hints';
    const pin: CreateInstancePin = {
      instanceId: input.instanceId,
      packId: 'failure-academy',
      packVersion: '1.0.0',
      packDigest: 'sha256:failure-academy-host-catalogue',
      lockRef: 'failure-academy-lock-1',
      locale: 'en',
      goals: [def.family],
      assistanceMode,
      projectRef: input.workspaceId,
      branchRef: null,
      rubricVersion: 'rubric-1',
      requiredPrimitives: [{ id: LAB_PRIMITIVE_ID, kind: 'lab' }],
      checkpointPrimitiveIds: [LAB_PRIMITIVE_ID],
    };
    const created = options.instances.createInstance(pin);
    if (created.status !== 'ok') {
      return refused('instance-refused', `creating the lab instance refused (${created.reason}: ${created.detail})`);
    }
    const lab: LabInternal = {
      record: {
        instanceId: input.instanceId,
        workspaceId: input.workspaceId,
        family: def.family,
        label: FAILURE_ACADEMY_LABEL,
        status: 'seeded',
        snapshotSha256: '',
        verified: false,
        recovery: null,
        leak: null,
        missingEvidence: [],
      },
      pin,
      pristine: new Map(),
      claimed: null,
      routingAtInject: null,
      providerContactsAtInject: null,
      fakeSecret: null,
      recoveredAt: null,
    };
    const seeded = workspaces.createWorkspace({
      workspaceId: input.workspaceId,
      sourceDir: options.fixtureDir,
      paths: [...files],
    });
    if (seeded.status !== 'ok') {
      options.instances.resetInstance(input.instanceId);
      return refused('workspace-refused', `seeding the lab copy refused (${seeded.reason}: ${seeded.detail}); the real project was never touched`);
    }
    for (const rel of files) {
      const copied = workspaces.readWorkspaceFile(input.workspaceId, rel);
      lab.pristine.set(rel, copied.status === 'ok' ? (copied.value as { content: string }).content : '');
    }
    lab.record.snapshotSha256 = snapshotHashOf(lab);
    labs.set(lab.record.instanceId, lab);
    return ok(refresh(lab));
  }

  async function injectFault(instanceId: string): Promise<FailureAcademyOutcome<FaultRecord>> {
    const lab = lookup(instanceId);
    if (!lab) return refused('unknown-lab', `no Failure Academy lab is seeded for instance "${String(instanceId)}"`);
    if (lab.record.status !== 'seeded') {
      return refused('out-of-order', `injecting the fault cannot run at status "${lab.record.status}": it requires seeded first; the evidence order is seed → inject → recover → verify, and no action was recorded`);
    }
    const dir = workspaceDirOf(lab);
    switch (lab.record.family) {
      case 'db-corrupt-restore': {
        const pristine = lab.pristine.get('db.json') ?? '';
        const corrupted = pristine.replace(/"total":\s*42/, '"total": "CORRUPT"') + '\n{"_fault":"rows-deleted"}\n';
        if (!writeLabFile(lab, 'db.json', corrupted)) {
          return refused('workspace-refused', 'corrupting the synthetic rows in the lab copy refused; the real database was never touched');
        }
        break;
      }
      case 'secret-leak': {
        // Host-generated at injection time, planted only inside the lab
        // workspace. Registered with the shared redactor so exports redact
        // it by exact match as well as by the reserved pattern kind.
        let fake = generateFake();
        if (!/^dwfake_[A-Za-z0-9]{16,}$/.test(fake)) fake = generateFake();
        lab.fakeSecret = fake;
        // The reserved pattern kind redacts it (design D9); exact-match
        // registration would pre-empt the pattern and mislabel the kind.
        const logPath = join(dir, 'app.log');
        const before = existsSync(logPath) ? readFileSync(logPath, 'utf8') : '2026-12-15 INFO app started\n';
        const leaked = `${before}2026-12-15 ERROR credential=${fake}\n`;
        if (!writeLabFile(lab, 'app.log', leaked)) {
          return refused('workspace-refused', 'planting the synthetic leak in the lab copy refused; nothing outside the lab workspace was touched');
        }
        const lines = leaked.split('\n');
        const lineIdx = lines.findIndex((l) => l.includes(fake));
        lab.record.leak = {
          patternKind: FAKE_SECRET_KIND,
          file: 'app.log',
          line: lineIdx >= 0 ? lineIdx + 1 : 1,
          rotationRecordId: null,
        };
        break;
      }
      case 'provider-outage': {
        // Lab-local simulated state only: capture the routing fingerprint
        // and provider-contact count; the drill must prove both unchanged.
        lab.routingAtInject = options.routingFingerprint ? options.routingFingerprint() : null;
        lab.providerContactsAtInject = options.providerContactCount ? options.providerContactCount() : null;
        const log = lab.pristine.get('app.log') ?? '2026-12-15 INFO app started\n';
        writeLabFile(lab, 'app.log', `${log}2026-12-15 WARN simulated provider outage (lab-local state only)\n`);
        break;
      }
      case 'bad-release': {
        const bad = 'export const VERSION = "1.1.0-bad";\nexport function total() { return 0; }\n';
        if (!writeLabFile(lab, 'src/app.ts', bad)) {
          return refused('workspace-refused', 'shipping the seeded regression into the lab copy refused; the real project was never touched');
        }
        break;
      }
      case 'merge-conflict': {
        const base = lab.pristine.get('conflict.txt') ?? 'base line\n';
        const conflicted = `${base}<<<<<<< HEAD\nlearner change\n=======\nmain change\n>>>>>>> main\n`;
        if (!writeLabFile(lab, 'conflict.txt', conflicted)) {
          return refused('workspace-refused', 'injecting the conflict into the disposable clone refused');
        }
        break;
      }
      case 'storage-limit': {
        if (!writeLabFile(lab, FILL_FILE, 'x'.repeat(STORAGE_QUOTA_BYTES + 1024))) {
          return refused('workspace-refused', 'filling the bounded lab quota refused');
        }
        break;
      }
    }
    const recorded = recordAttempt(lab, 'attempted', `fault "${lab.record.family}" injected into the disposable lab copy (labelled simulated)`);
    if (recorded.status !== 'ok') return recorded as FailureAcademyOutcome<FaultRecord>;
    lab.record.status = 'injected';
    return ok(refresh(lab));
  }

  function claimRecovery(instanceId: string, claim: string): FailureAcademyOutcome<FaultRecord> {
    const lab = lookup(instanceId);
    if (!lab) return refused('unknown-lab', `no Failure Academy lab is seeded for instance "${String(instanceId)}"`);
    if (typeof claim !== 'string' || claim.trim() === '') {
      return refused('empty-step', 'an empty claim cannot recover a fault; describe the recovery you performed in the lab copy (a claim alone never verifies it)');
    }
    if (lab.record.status !== 'injected' && lab.record.status !== 'recovered') {
      return refused('out-of-order', `claiming recovery cannot run at status "${lab.record.status}": inject the fault first; the claim is recorded as a claim only and verification still decides`);
    }
    // A claim is recorded as a claim — it moves no state and verifies nothing.
    lab.claimed = truncate(claim);
    const recorded = recordAttempt(lab, 'attempted', `recovery claimed (unverified): ${truncate(claim)}`);
    if (recorded.status !== 'ok') return recorded as FailureAcademyOutcome<FaultRecord>;
    return ok(refresh(lab));
  }

  function recover(instanceId: string, input?: { content?: string | undefined }): FailureAcademyOutcome<FaultRecord> {
    const lab = lookup(instanceId);
    if (!lab) return refused('unknown-lab', `no Failure Academy lab is seeded for instance "${String(instanceId)}"`);
    if (lab.record.status !== 'injected') {
      return refused('out-of-order', `recovering cannot run at status "${lab.record.status}": it requires injected first; the evidence order is seed → inject → recover → verify`);
    }
    switch (lab.record.family) {
      case 'db-corrupt-restore': {
        // Restore from the authored backup fixture only — never the real
        // backup subsystem. The fixture stays read-only; the copy is restored.
        const backup = lab.pristine.get('db.backup.json') ?? lab.pristine.get('db.json') ?? '';
        if (!writeLabFile(lab, 'db.json', backup)) {
          return refused('workspace-refused', 'restoring from the authored backup fixture into the lab copy refused');
        }
        break;
      }
      case 'secret-leak': {
        const logPath = join(workspaceDirOf(lab), 'app.log');
        const leaked = existsSync(logPath) ? readFileSync(logPath, 'utf8') : '';
        const redacted = redactor.redact(leaked);
        if (!writeLabFile(lab, 'app.redacted.log', redacted)) {
          return refused('workspace-refused', 'writing the redacted output inside the lab copy refused');
        }
        // The learner's redaction scrubs the lab log itself: afterwards no
        // fake value remains in the lab workspace (verified by scan).
        writeLabFile(lab, 'app.log', redacted);
        if (lab.record.leak) {
          lab.record.leak.rotationRecordId = `synthetic-rotation:${lab.record.instanceId}`;
        }
        break;
      }
      case 'provider-outage': {
        const log = lab.pristine.get('app.log') ?? '2026-12-15 INFO app started\n';
        writeLabFile(lab, 'app.log', `${log}2026-12-15 INFO simulated outage cleared (lab-local state only; real routing untouched)\n`);
        break;
      }
      case 'bad-release': {
        const pinned = lab.pristine.get('src/app.ts') ?? '';
        if (!writeLabFile(lab, 'src/app.ts', pinned)) {
          return refused('workspace-refused', 'rolling back to the pinned snapshot in the lab copy refused');
        }
        break;
      }
      case 'merge-conflict': {
        if (typeof input?.content !== 'string' || input.content.trim() === '') {
          return refused('empty-step', 'resolving the conflict needs the resolved content written into the lab copy (conflict markers must be gone for verification)');
        }
        if (!writeLabFile(lab, 'conflict.txt', input.content)) {
          return refused('workspace-refused', 'writing the conflict resolution into the disposable clone refused');
        }
        break;
      }
      case 'storage-limit': {
        const fillPath = join(workspaceDirOf(lab), FILL_FILE);
        try {
          rmSync(fillPath, { force: true });
        } catch {
          return refused('workspace-refused', 'the authored cleanup could not clear the bounded lab quota');
        }
        break;
      }
    }
    const recorded = recordAttempt(lab, 'attempted', `recovery performed for "${lab.record.family}" in the lab copy (verification still to run)`);
    if (recorded.status !== 'ok') return recorded as FailureAcademyOutcome<FaultRecord>;
    lab.recoveredAt = stamp();
    lab.record.status = 'recovered';
    return ok(refresh(lab));
  }

  function verifyRecovery(instanceId: string): FailureAcademyOutcome<FaultRecord> {
    const lab = lookup(instanceId);
    if (!lab) return refused('unknown-lab', `no Failure Academy lab is seeded for instance "${String(instanceId)}"`);
    if (lab.record.status !== 'injected' && lab.record.status !== 'recovered') {
      return refused('out-of-order', `verifying recovery cannot run at status "${lab.record.status}": inject (and recover) first; a claim never substitutes for the verification check`);
    }
    const dir = workspaceDirOf(lab);
    let passed = false;
    let kind: FaultRecoveryKind | null = null;
    let check = '';
    switch (lab.record.family) {
      case 'db-corrupt-restore': {
        const current = readLabFile(lab, 'db.json') ?? '';
        const expected = lab.pristine.get('db.json') ?? '';
        passed = sha256Hex(current) === sha256Hex(expected);
        kind = 'restored-hash';
        check = passed
          ? `restored db.json hashes to the pinned snapshot (${sha256Hex(expected).slice(0, 12)}…)`
          : `restored db.json does not hash to the pinned snapshot (expected ${sha256Hex(expected).slice(0, 12)}…, got ${sha256Hex(current).slice(0, 12)}…) — rollback/restore verification failed by hash`;
        break;
      }
      case 'secret-leak': {
        const logPath = join(dir, 'app.log');
        const redactedPath = join(dir, 'app.redacted.log');
        const logText = existsSync(logPath) ? readFileSync(logPath, 'utf8') : '';
        const redactedText = existsSync(redactedPath) ? readFileSync(redactedPath, 'utf8') : '';
        const fakeGone = lab.fakeSecret === null || !logText.includes(lab.fakeSecret);
        const patternGone = !/\bdwfake_[A-Za-z0-9]{16,}\b/.test(logText);
        const rotated = lab.record.leak?.rotationRecordId != null;
        const redactedOk = redactedText.includes('[REDACTED:synthetic-fake-secret]') && !redactedText.includes(lab.fakeSecret ?? '\0');
        passed = fakeGone && patternGone && rotated && redactedOk;
        kind = 'redaction+rotation';
        check = passed
          ? 'fake absent from lab logs, redacted output present, synthetic rotation record recorded'
          : 'leak-clear check failed: ' +
            [!fakeGone && 'fake value still present in lab logs', !patternGone && 'reserved fake pattern still present', !rotated && 'synthetic rotation record missing', !redactedOk && 'redacted output missing or still carries the fake'].filter(Boolean).join('; ');
        break;
      }
      case 'provider-outage': {
        const nowFingerprint = options.routingFingerprint ? options.routingFingerprint() : null;
        const nowContacts = options.providerContactCount ? options.providerContactCount() : null;
        const routingSame = (lab.routingAtInject === null && nowFingerprint === null) || (lab.routingAtInject !== null && nowFingerprint === lab.routingAtInject);
        const contactsSame = lab.providerContactsAtInject === null || nowContacts === lab.providerContactsAtInject;
        passed = routingSame && contactsSame;
        kind = 'outage-isolation';
        check = passed
          ? 'routing/quota/config fingerprint unchanged and zero provider contacts across the drill'
          : `outage-isolation check failed: routing fingerprint ${routingSame ? 'unchanged' : 'CHANGED'}, provider contacts ${nowContacts ?? 'unknown'} vs ${lab.providerContactsAtInject ?? 'unknown'} at injection`;
        break;
      }
      case 'bad-release': {
        const current = readLabFile(lab, 'src/app.ts') ?? '';
        const expected = lab.pristine.get('src/app.ts') ?? '';
        passed = sha256Hex(current) === sha256Hex(expected);
        kind = 'rollback';
        check = passed
          ? `rollback verified: lab copy hashes to the pinned snapshot (${sha256Hex(expected).slice(0, 12)}…)`
          : `rollback-verification failed by hash: expected pinned snapshot ${sha256Hex(expected).slice(0, 12)}…, got ${sha256Hex(current).slice(0, 12)}… — the lab stays incomplete and the pinned snapshot is offered for reset`;
        break;
      }
      case 'merge-conflict': {
        const current = readLabFile(lab, 'conflict.txt') ?? '';
        passed = current.trim() !== '' && !current.includes('<<<<<<<') && !current.includes('>>>>>>>') && !current.includes('=======');
        kind = 'conflict-clear';
        check = passed ? 'no conflict markers remain in the disposable clone' : 'conflict markers still present (or the file is empty) — resolution not verified';
        break;
      }
      case 'storage-limit': {
        const fillPath = join(dir, FILL_FILE);
        const fillSize = existsSync(fillPath) ? readFileSync(fillPath).length : 0;
        passed = fillSize <= STORAGE_QUOTA_BYTES;
        kind = 'under-quota';
        check = passed
          ? `lab copy back under its bounded quota (${fillSize} filler bytes ≤ ${STORAGE_QUOTA_BYTES})`
          : `still over the lab quota (${fillSize} filler bytes > ${STORAGE_QUOTA_BYTES}) — authored cleanup has not verified`;
        break;
      }
    }
    const outcome = passed ? 'passed' : 'failed';
    const recorded = recordAttempt(lab, outcome, truncate(`recovery verification (${kind}): ${check}`));
    if (recorded.status !== 'ok') return recorded as FailureAcademyOutcome<FaultRecord>;
    if (passed && kind !== null) {
      lab.record.recovery = { kind, check, at: stamp() };
      lab.record.status = 'verified';
    }
    return ok(refresh(lab));
  }

  function resetLab(instanceId: string): FailureAcademyOutcome<FaultRecord> {
    const lab = lookup(instanceId);
    if (!lab) return refused('unknown-lab', `no Failure Academy lab is seeded for instance "${String(instanceId)}"`);
    // Lab scope only (design D2/AC-24): drop this instance's rows and its
    // disposable workspace, re-seed from the authored fixtures. The real
    // project, sibling instances and shared evidence are untouched.
    options.instances.resetInstance(lab.record.instanceId);
    const discarded = workspaces.resetWorkspace(lab.record.workspaceId);
    if (discarded.status !== 'ok') {
      return refused('workspace-refused', `resetting the lab copy refused (${discarded.reason}: ${discarded.detail})`);
    }
    const created = options.instances.createInstance(lab.pin);
    if (created.status !== 'ok') {
      return refused('instance-refused', `re-creating the lab instance on reset refused (${created.reason}: ${created.detail})`);
    }
    const fresh: LabInternal = {
      record: {
        ...lab.record,
        status: 'seeded',
        verified: false,
        recovery: null,
        leak: null,
        missingEvidence: [],
      },
      pin: lab.pin,
      pristine: lab.pristine,
      claimed: null,
      routingAtInject: null,
      providerContactsAtInject: null,
      fakeSecret: null,
      recoveredAt: null,
    };
    const files = FAMILY_FILES[lab.record.family];
    const seeded = workspaces.createWorkspace({
      workspaceId: lab.record.workspaceId,
      sourceDir: options.fixtureDir,
      paths: [...files],
    });
    if (seeded.status !== 'ok') {
      return refused('workspace-refused', `re-seeding the lab copy on reset refused (${seeded.reason}: ${seeded.detail})`);
    }
    for (const rel of files) {
      const copied = workspaces.readWorkspaceFile(lab.record.workspaceId, rel);
      fresh.pristine.set(rel, copied.status === 'ok' ? (copied.value as { content: string }).content : '');
    }
    fresh.record.snapshotSha256 = snapshotHashOf(fresh);
    labs.set(fresh.record.instanceId, fresh);
    return ok(refresh(fresh));
  }

  function exportEvidence(instanceId: string): FailureAcademyOutcome<{ text: string }> {
    const lab = lookup(instanceId);
    if (!lab) return refused('unknown-lab', `no Failure Academy lab is seeded for instance "${String(instanceId)}"`);
    const record = refresh(lab);
    const dir = workspaceDirOf(lab);
    const logPath = join(dir, 'app.log');
    const redactedPath = join(dir, 'app.redacted.log');
    const rawLog = existsSync(redactedPath)
      ? readFileSync(redactedPath, 'utf8')
      : existsSync(logPath)
        ? readFileSync(logPath, 'utf8')
        : '';
    // Exports and shared evidence carry redacted output only (design D9):
    // the shared redactor runs over everything that leaves the lab.
    const safeLog = redactor.redact(rawLog);
    const lines = [
      `# Failure Academy evidence — ${lab.record.family}`,
      `label: ${FAILURE_ACADEMY_LABEL}`,
      `status: ${record.status}`,
      `verified: ${record.verified}`,
      `snapshotSha256: ${record.snapshotSha256}`,
      ...(record.recovery ? [`recovery: ${record.recovery.kind} — ${record.recovery.check}`] : []),
      ...(record.leak
        ? [
            `leak: pattern ${record.leak.patternKind} at ${record.leak.file}:${record.leak.line} (value never exported)`,
            `rotationRecord: ${record.leak.rotationRecordId ?? 'none'}`,
          ]
        : []),
      '--- lab log (redacted) ---',
      safeLog,
    ];
    let text = lines.join('\n');
    // Belt-and-braces: the exact fake value must never leave the workspace.
    if (lab.fakeSecret !== null) text = text.split(lab.fakeSecret).join(`[REDACTED:${FAKE_SECRET_KIND}]`);
    FAKE_RE.lastIndex = 0;
    text = text.replace(FAKE_RE, `[REDACTED:${FAKE_SECRET_KIND}]`);
    return ok({ text });
  }

  function assess(instanceId: string): FailureAcademyOutcome<FaultRecord> {
    const lab = lookup(instanceId);
    if (!lab) return refused('unknown-lab', `no Failure Academy lab is seeded for instance "${String(instanceId)}"`);
    return ok(refresh(lab));
  }

  function snapshot(instanceId: string): FailureAcademyOutcome<FaultRecord> {
    const lab = lookup(instanceId);
    if (!lab) return refused('unknown-lab', `no Failure Academy lab is seeded for instance "${String(instanceId)}"`);
    return ok(refresh(lab));
  }

  return {
    seedLab,
    injectFault,
    claimRecovery,
    recover,
    verifyRecovery,
    resetLab,
    exportEvidence,
    assess,
    snapshot,
  };
}
