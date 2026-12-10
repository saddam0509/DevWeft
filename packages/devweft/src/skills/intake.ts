// Skill intake: quarantine landing and intake persistence (ADR-024, DW-012).
// `landSkill` copies a received skill tree into `<data>/quarantine/<intake-id>/`
// — outside every agent skill path — recreating symlinks without following
// them, under entry/total caps; nothing is executed, installed, or synced from
// quarantine. `inspectIntake` re-reads the quarantined tree (verifying the
// stored path against the quarantine root, never trusting it for reading) and
// persists findings, licence, digest, and provisional risk in one store
// transaction. The single writer is the running controller (ADR-017); no CLI
// or API surface exists yet. Other modules import only `index.ts`; Node
// built-ins only; no network calls.
import { randomUUID } from 'node:crypto';
import { chmodSync, existsSync, lstatSync, mkdirSync, readFileSync, readlinkSync, readdirSync, realpathSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import type { Store } from '../store/index.ts';
import { inspectSkill, isPathInside } from './inspect.ts';
import type { InspectSkillOptions } from './inspect.ts';
import { SkillsError } from './types.ts';
import type { InspectionResult, SkillFinding } from './types.ts';

/** Intake id shape: path-safe, no separators or traversal. */
const INTAKE_ID_RE = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

/** Default landing caps: bound what one skill copy may write to quarantine. */
export const DEFAULT_LANDING_LIMITS = { maxEntries: 10_000, maxTotalBytes: 100 << 20 } as const;

/** Input for `landSkill`. */
export interface LandSkillInput {
  /** DevWeft data root; the skill lands in `<dataRoot>/quarantine/<intake-id>/`. */
  dataRoot: string;
  /** Source skill folder to copy (read only; never executed). */
  sourceDir: string;
  /** Intake id; generated (`randomUUID`) when omitted. */
  intakeId?: string;
  /** Recorded provenance label; `null` when unstated. */
  origin?: string | null;
  /** Intake kind recorded on the row (`'skill'` default; plugins pass `'plugin'`, M7-02). */
  kind?: string;
  /** Event actor for the `skill.quarantined` row. */
  actor: string;
  /** Landing caps override (tests). */
  limits?: { maxEntries: number; maxTotalBytes: number };
}

/** Result of `landSkill`. */
export interface LandedSkill {
  intakeId: string;
  quarantinePath: string;
}

/** Input for `inspectIntake`. */
export interface InspectIntakeInput {
  dataRoot: string;
  intakeId: string;
  /** Inspection caps / folder-name override (tests). */
  inspectOptions?: InspectSkillOptions;
  /**
   * Findings override (M7-02): when supplied, the built-in inspection still
   * computes the tree digest/licence/provisional risk, but these findings
   * are stored instead (plugin inspection owns its own checks).
   */
  findings?: readonly SkillFinding[];
}

function quarantineRoot(dataRoot: string): string {
  return join(dataRoot, 'quarantine');
}

function requireIntakeId(id: string): string {
  if (!INTAKE_ID_RE.test(id) || id === '.' || id === '..') {
    throw new SkillsError(`invalid intake id "${id}"`);
  }
  return id;
}

function mkdir0700(dir: string): void {
  mkdirSync(dir, { recursive: true, ...(process.platform === 'win32' ? {} : { mode: 0o700 }) });
}

/**
 * Copy one skill tree into quarantine without following symlinks. Regular
 * files are copied byte for byte; directories are created; symlinks are
 * recreated with their original target text (the target is neither read nor
 * written). Any other entry type, a cap breach, or a source that contains the
 * destination aborts the copy and removes the partial tree.
 */
function copyIntoQuarantine(sourceDir: string, destDir: string, limits: { maxEntries: number; maxTotalBytes: number }): void {
  const realSource = realpathSync(sourceDir);
  const realDestParent = realpathSync(join(destDir, '..'));
  const realDest = join(realDestParent, basename(destDir));
  if (isPathInside(realSource, realDest)) {
    throw new SkillsError('landSkill: quarantine destination lies inside the source folder');
  }
  let entries = 0;
  let totalBytes = 0;
  const copyDir = (relDir: string): void => {
    const srcDir = relDir === '' ? sourceDir : join(sourceDir, relDir);
    const dstDir = relDir === '' ? destDir : join(destDir, relDir);
    for (const name of readdirSync(srcDir)) {
      entries += 1;
      if (entries > limits.maxEntries) throw new SkillsError(`landSkill: source exceeds the entry cap (${limits.maxEntries})`);
      const rel = relDir === '' ? name : `${relDir}/${name}`;
      const srcPath = join(sourceDir, rel);
      const dstPath = join(destDir, rel);
      const st = lstatSync(srcPath);
      if (st.isSymbolicLink()) {
        symlinkSync(readlinkSync(srcPath), dstPath);
      } else if (st.isDirectory()) {
        mkdirSync(dstPath, { recursive: true, ...(process.platform === 'win32' ? {} : { mode: 0o700 }) });
        copyDir(rel);
      } else if (st.isFile()) {
        totalBytes += st.size;
        if (totalBytes > limits.maxTotalBytes) throw new SkillsError(`landSkill: source exceeds the total size cap (${limits.maxTotalBytes} bytes)`);
        writeFileSync(dstPath, readFileSync(srcPath), process.platform === 'win32' ? {} : { mode: 0o600 });
        if (process.platform !== 'win32' && (st.mode & 0o111) !== 0) chmodSync(dstPath, 0o700);
      } else {
        throw new SkillsError(`landSkill: unsupported entry type at ${rel}`);
      }
    }
  };
  try {
    copyDir('');
  } catch (err) {
    rmSync(destDir, { recursive: true, force: true });
    throw err;
  }
}

/**
 * Land a newly received or upgraded skill in quarantine (DW-012): copies the
 * source tree to `<data>/quarantine/<intake-id>/`, inserts the intake row, and
 * appends the `skill.quarantined` event — all inside the store's single-writer
 * transaction. Nothing is written to any agent skill path and nothing from the
 * skill is executed.
 */
export function landSkill(store: Store, input: LandSkillInput): LandedSkill {
  if (!input.dataRoot) throw new SkillsError('landSkill: dataRoot is required');
  if (!input.sourceDir) throw new SkillsError('landSkill: sourceDir is required');
  if (!input.actor || !input.actor.trim()) throw new SkillsError('landSkill: actor is required');
  if (!existsSync(input.sourceDir) || !statSync(input.sourceDir).isDirectory()) {
    throw new SkillsError(`landSkill: source folder not found: ${input.sourceDir}`);
  }
  const intakeId = requireIntakeId(input.intakeId ?? randomUUID());
  const quarantinePath = join(quarantineRoot(input.dataRoot), intakeId);
  if (existsSync(quarantinePath)) throw new SkillsError(`landSkill: quarantine folder already exists for intake ${intakeId}`);
  mkdir0700(quarantineRoot(input.dataRoot));
  mkdir0700(quarantinePath);
  copyIntoQuarantine(input.sourceDir, quarantinePath, input.limits ?? DEFAULT_LANDING_LIMITS);
  const sourceName = basename(resolve(input.sourceDir));
  try {
    store.withTransaction(() => {
      store.insertSkillIntake({
        id: intakeId,
        quarantinePath,
        sourceName,
        kind: input.kind ?? 'skill',
        origin: input.origin ?? null,
      });
      store.appendEvent({
        kind: 'skill.quarantined',
        actor: input.actor,
        payload: { intakeId, sourceName, quarantinePath },
      });
    });
  } catch (err) {
    rmSync(quarantinePath, { recursive: true, force: true });
    throw err;
  }
  return { intakeId, quarantinePath };
}

/**
 * Inspect one quarantined intake and persist the result (ADR-024): the tree is
 * read from `<data>/quarantine/<intake-id>/` only (the stored path is verified
 * against that root and must match exactly), findings/license/digest are
 * replaced atomically, and the intake status advances to `inspected`. The
 * `SKILL.md` name is checked against the recorded source folder name. No
 * approval or registration happens here (M3-04/M3-05).
 */
export function inspectIntake(store: Store, input: InspectIntakeInput): InspectionResult {
  const intakeId = requireIntakeId(input.intakeId);
  const intake = store.getSkillIntake(intakeId);
  if (intake === null) throw new SkillsError(`inspectIntake: unknown intake ${intakeId}`);
  // Kind isolation (M7-02): the default skill inspector leg refuses plugin
  // rows; plugin landing passes `findings` (the plugin leg) instead.
  if (input.findings === undefined && intake.kind !== 'skill') {
    const err = new SkillsError(`inspectIntake: intake ${intakeId} is a ${intake.kind} intake, not a skill (WRONG_INTAKE_KIND)`);
    (err as SkillsError & { code?: string }).code = 'WRONG_INTAKE_KIND';
    throw err;
  }
  const expectedPath = join(quarantineRoot(input.dataRoot), intakeId);
  if (resolve(intake.quarantinePath) !== resolve(expectedPath)) {
    throw new SkillsError(`inspectIntake: stored quarantine path for ${intakeId} does not match the quarantine root`);
  }
  if (!existsSync(expectedPath)) throw new SkillsError(`inspectIntake: quarantine folder missing for intake ${intakeId}`);
  const realRoot = realpathSync(quarantineRoot(input.dataRoot));
  const realExpected = realpathSync(expectedPath);
  if (!isPathInside(realRoot, realExpected) || realExpected === realRoot) {
    throw new SkillsError(`inspectIntake: quarantine folder for ${intakeId} escapes the quarantine root`);
  }
  const result = inspectSkill(expectedPath, {
    ...input.inspectOptions,
    expectedFolderName: input.inspectOptions?.expectedFolderName ?? intake.sourceName,
  });
  store.withTransaction(() => {
    store.replaceSkillFindings(intakeId, [...(input.findings ?? result.findings)]);
    store.updateSkillInspection(intakeId, {
      licence: result.licence,
      treeDigest: result.treeDigest,
      provisionalRisk: result.provisionalRisk,
      status: 'inspected',
    });
  });
  return result;
}
