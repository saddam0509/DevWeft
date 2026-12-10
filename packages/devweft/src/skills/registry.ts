// Skill registry (ADR-024, ADR-017; DW-012/DW-013/DW-022/DW-023; M3-05):
// the approved-skill registry over the M3-03 intake (quarantine copy,
// `treeDigest`) and the M3-04 decision rows (`skill_approvals`). Promotion
// copies an approved digest from quarantine into pinned storage under the
// controller data root — only after a recorded approval/override for that
// exact digest, never following symlinks for content, owner-only
// permissions — and re-verification runs before every sync and activation.
// Activation copies only the selected approved skills into one task's
// checkout at the agent-specific path. All writes require a local human
// principal (ADR-017 single writer); the running controller is the only
// caller. Other modules import only `index.ts`; Node built-ins only; no
// network calls; nothing from a skill is ever executed.
import { chmodSync, existsSync, lstatSync, mkdirSync, readFileSync, readlinkSync, readdirSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs';
import type { Stats } from 'node:fs';
import { join, resolve, sep } from 'node:path';
import type { Store, StoredSkillRegistryEntry } from '../store/index.ts';
import { requireHumanPrincipal } from '../accounts/index.ts';
import type { Principal } from '../api/index.ts';
import { treeDigest } from './inspect.ts';
import { approveSkill as approveSkillFor, requireSkillIntakeKind } from './decisions.ts';
import { SkillsError } from './types.ts';

// ---------------------------------------------------------------------------
// Agent skill paths (DW-012/DW-013): from runner adapters, unverified until
// tested per platform.
// ---------------------------------------------------------------------------

/** Platforms the registry reports agent paths for. */
export type SkillPathPlatform = 'linux' | 'darwin' | 'win32';

/** One agent-specific skill path + its verification label. */
export interface AgentSkillPath {
  agentId: string;
  platform: SkillPathPlatform;
  /** Path relative to a task checkout; `\` separated on Windows. */
  path: string;
  /** `false` until that agent+platform path has passed its platform test. */
  verified: boolean;
}

function defaultAgentSkillPath(agentId: string, platform: SkillPathPlatform): string {
  const sepChar = platform === 'win32' ? '\\' : '/';
  // Only `opencode` has a runner adapter today; unknown agents fall back to
  // the same layout, still unverified (DW-013).
  void agentId;
  return `.opencode${sepChar}skills`;
}

/**
 * Agent-specific skill paths for one agent + platform (DW-013): from the
 * runner-adapter default table, overridden by any recorded/tested row.
 * Always unverified until a platform test marks the row verified.
 */
export function skillPathsFor(
  agentId: string,
  platform: SkillPathPlatform,
  store?: Store,
): AgentSkillPath[] {
  const recorded = store?.getSkillAgentPath(agentId, platform) ?? null;
  return [
    {
      agentId,
      platform,
      path: recorded?.path ?? defaultAgentSkillPath(agentId, platform),
      verified: recorded?.verified ?? false,
    },
  ];
}

/** Input for `markSkillPathVerified`. */
export interface MarkSkillPathVerifiedInput {
  agentId: string;
  platform: SkillPathPlatform;
  principal: Principal;
  /** Override path recorded with the verification (defaults to the table path). */
  path?: string;
}

/**
 * Mark one agent skill path tested/verified for a platform (local human
 * only). This is the ONLY way a path becomes verified — the default table
 * is unverified until a platform test runs this.
 */
export function markSkillPathVerified(store: Store, input: MarkSkillPathVerifiedInput): AgentSkillPath {
  requireHumanPrincipal(input.principal);
  const path = input.path ?? defaultAgentSkillPath(input.agentId, input.platform);
  const row = store.setSkillAgentPath({
    agentId: input.agentId,
    platform: input.platform,
    path,
    verified: true,
  });
  return { agentId: row.agentId, platform: row.platform as SkillPathPlatform, path: row.path, verified: row.verified };
}

function currentPlatform(): SkillPathPlatform {
  if (process.platform === 'win32') return 'win32';
  if (process.platform === 'darwin') return 'darwin';
  return 'linux';
}

// ---------------------------------------------------------------------------
// Copy machinery: materialise a source tree as regular files/dirs.
// Symlinks are never followed for content; an internal symlink is copied as
// its target's content, an escaping symlink is refused. Owner-only modes.
// ---------------------------------------------------------------------------

function mkdir0700(dir: string): void {
  mkdirSync(dir, { recursive: true, ...(process.platform === 'win32' ? {} : { mode: 0o700 }) });
}

function isInside(parent: string, child: string): boolean {
  return child === parent || (child + sep).startsWith(parent + sep);
}

/**
 * Copy `sourceDir` to `destDir` as regular files/directories only.
 * Symlinks: internal → materialised as content; escaping → `SkillsError`
 * and the partial destination is removed.
 */
function copyTreeAsFiles(sourceDir: string, destDir: string): void {
  const realSource = realpathSync(sourceDir);
  try {
    const copyDir = (relDir: string): void => {
      const srcDir = relDir === '' ? sourceDir : join(sourceDir, relDir);
      const dstDir = relDir === '' ? destDir : join(destDir, relDir);
      for (const name of readdirSync(srcDir)) {
        const rel = relDir === '' ? name : `${relDir}/${name}`;
        const srcPath = join(sourceDir, rel);
        const dstPath = join(destDir, rel);
        const st = lstatSync(srcPath);
        if (st.isSymbolicLink()) {
          const targetText = readlinkSync(srcPath);
          const resolved = resolve(join(sourceDir, relDir), targetText);
          if (!isInside(realSource, resolved)) {
            throw new SkillsError(`copyTreeAsFiles: symlink escapes the skill tree at ${rel}`);
          }
          copyEntry(resolved, dstPath);
        } else if (st.isDirectory()) {
          mkdir0700(dstPath);
          copyDir(rel);
        } else if (st.isFile()) {
          copyFile(srcPath, dstPath, st);
        } else {
          throw new SkillsError(`copyTreeAsFiles: unsupported entry type at ${rel}`);
        }
      }
    };
    const copyEntry = (srcPath: string, dstPath: string): void => {
      const st = statSync(srcPath);
      if (st.isDirectory()) {
        mkdir0700(dstPath);
        for (const name of readdirSync(srcPath)) {
          copyEntry(join(srcPath, name), join(dstPath, name));
        }
      } else if (st.isFile()) {
        copyFile(srcPath, dstPath, st);
      } else {
        throw new SkillsError(`copyTreeAsFiles: unsupported symlink target at ${srcPath}`);
      }
    };
    const copyFile = (srcPath: string, dstPath: string, st: Stats): void => {
      writeFileSync(dstPath, readFileSync(srcPath), process.platform === 'win32' ? {} : { mode: 0o600 });
      if (process.platform !== 'win32' && (Number(st.mode) & 0o111) !== 0) {
        try { chmodSync(dstPath, 0o700); } catch { /* best effort: exec bit */ }
      }
    };
    copyDir('');
  } catch (err) {
    rmSync(destDir, { recursive: true, force: true });
    throw err;
  }
}

/**
 * Walk two trees comparing entry types and file bytes (materialised-copy
 * verification). Returns `null` when equal, else a human refusal reason.
 */
function compareTrees(aRoot: string, bRoot: string): string | null {
  const walk = (relDir: string): string | null => {
    const aDir = relDir === '' ? aRoot : join(aRoot, relDir);
    const bDir = relDir === '' ? bRoot : join(bRoot, relDir);
    let aNames: string[];
    let bNames: string[];
    try {
      aNames = readdirSync(aDir);
    } catch {
      return `cannot read ${aDir}`;
    }
    try {
      bNames = readdirSync(bDir);
    } catch {
      return `missing copy entry ${relDir || '.'}`;
    }
    const sorted = (xs: string[]): string[] => [...xs].sort();
    const aSorted = sorted(aNames);
    const bSorted = sorted(bNames);
    if (aSorted.length !== bSorted.length || aSorted.some((n, i) => n !== bSorted[i])) {
      return `entry mismatch under ${relDir || '.'}`;
    }
    for (const name of aSorted) {
      const rel = relDir === '' ? name : `${relDir}/${name}`;
      const aPath = join(aRoot, rel);
      const bPath = join(bRoot, rel);
      const aSt = lstatSync(aPath);
      const bSt = lstatSync(bPath);
      const aIsLink = aSt.isSymbolicLink();
      const bIsLink = bSt.isSymbolicLink();
      if (aIsLink || bIsLink) {
        // Materialised copies have no links: compare content through them
        // only when the *source* side is a link (its bytes were copied).
        if (bIsLink) return `symlink in copy at ${rel}`;
        if (!aIsLink) return `entry type mismatch at ${rel}`;
        const target = resolve(join(aRoot, relDir), readlinkSync(aPath));
        const tSt = statSync(target);
        if (tSt.isDirectory() !== bSt.isDirectory()) return `entry type mismatch at ${rel}`;
        if (tSt.isFile()) {
          if (!readFileSync(target).equals(readFileSync(bPath))) return `file mismatch through symlink at ${rel}`;
        }
        continue;
      }
      if (aSt.isDirectory() || bSt.isDirectory()) {
        if (!(aSt.isDirectory() && bSt.isDirectory())) return `entry type mismatch at ${rel}`;
        const nested = walk(rel);
        if (nested !== null) return nested;
        continue;
      }
      if (aSt.isFile() && bSt.isFile()) {
        if (!readFileSync(aPath).equals(readFileSync(bPath))) return `file mismatch at ${rel}`;
        continue;
      }
      return `unsupported entry at ${rel}`;
    }
    return null;
  };
  return walk('');
}

/**
 * Re-verify a copied tree against its approved source: `null` when the
 * copy's content equals the source's content, else a refusal reason.
 * Fast path: identical `treeDigest` (link-free copies). General path:
 * materialised-content walk.
 */
function verifyCopy(sourceDir: string, copyDir: string): string | null {
  if (!existsSync(copyDir)) return 'missing approved copy';
  try {
    if (treeDigest(sourceDir) === treeDigest(copyDir)) return null;
  } catch { /* fall through to the content walk */ }
  return compareTrees(sourceDir, copyDir);
}

/**
 * Verify a pinned/activated copy against the registry digest. A
 * link-free copy's `treeDigest` equals the approved digest; a materialised
 * copy (internal symlinks copied as content) has a different tree digest,
 * so its content is walk-compared against the quarantine source tree.
 * Returns `null` when verified, else a refusal reason.
 */
function verifyAgainstApproved(
  store: Store,
  dataRoot: string,
  entry: StoredSkillRegistryEntry,
  copyDir: string,
): string | null {
  if (!existsSync(copyDir)) return 'missing approved copy';
  let actual: string;
  try {
    actual = treeDigest(copyDir);
  } catch (err) {
    return `approved copy unreadable: ${err instanceof Error ? err.message : String(err)}`;
  }
  if (actual === entry.digest) return null;
  // Materialised-copy path: compare content against the quarantine tree.
  const intake = store.getSkillIntake(entry.intakeId);
  if (intake !== null && existsSync(intake.quarantinePath)) {
    const mismatch = verifyCopy(intake.quarantinePath, copyDir);
    if (mismatch === null) return null;
    return `digest mismatch: pinned copy differs from the approved tree (${mismatch})`;
  }
  return `digest mismatch: pinned copy digest is ${actual}, approved is ${entry.digest}`;
}

/** `<data>/skills/<name>@<digest>` pinned path. */
export function pinnedSkillPath(dataRoot: string, name: string, digest: string): string {
  return join(dataRoot, 'skills', `${name}@${digest}`);
}

const SKILL_NAME_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;

function requireSkillName(name: string, op: string): string {
  if (!SKILL_NAME_RE.test(name) || name.includes('--')) {
    throw new SkillsError(`${op}: invalid skill name "${name}"`);
  }
  return name;
}

/**
 * Read the declared skill name from a quarantined tree's SKILL.md
 * frontmatter (the same minimal parse as the M3-03 inspector). The
 * inspector already validated it against the source folder name; the
 * registry prefers the declared name over the intake's `sourceName`.
 */
function declaredSkillName(quarantinePath: string): string | null {
  let text: string;
  try {
    text = readFileSync(join(quarantinePath, 'SKILL.md'), 'utf8');
  } catch {
    return null;
  }
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/);
  if (lines[0]?.trim() !== '---') return null;
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i] as string;
    if (line.trim() === '---') break;
    const match = /^name\s*:\s*(.*)$/i.exec(line);
    if (match) {
      let value = (match[1] as string).trim();
      if (value.length >= 2 && ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'")))) {
        value = value.slice(1, -1);
      }
      return value === '' ? null : value;
    }
  }
  return null;
}

function isSkillRegistryEntry(store: Store, entry: StoredSkillRegistryEntry | null): StoredSkillRegistryEntry | null {
  if (entry === null) return null;
  const intake = store.getSkillIntake(entry.intakeId);
  return intake !== null && intake.kind === 'skill' ? entry : null;
}

function resolveEntry(
  store: Store,
  name: string,
  digest: string | undefined,
): StoredSkillRegistryEntry | null {
  // Kind isolation (M7-02): plugin registry rows are invisible to the
  // skill registry surface (verify/revoke/rollback/activation).
  const entry = digest !== undefined
    ? store.getSkillRegistryEntry(name, digest)
    : store.getActiveSkillRegistryEntry(name);
  return isSkillRegistryEntry(store, entry);
}

// ---------------------------------------------------------------------------
// Promotion (spec: Registry promotes only after approval)
// ---------------------------------------------------------------------------

/** Input for `promoteSkill`. */
export interface PromoteSkillInput {
  dataRoot: string;
  intakeId: string;
  /** Admitted principal; must be a local human. */
  principal: Principal;
  /** Approval/promotion time (epoch ms); defaults to now (tests pin it). */
  at?: number;
}

/**
 * Promote one approved intake into pinned storage (local human only):
 * requires a recorded approval/override for the intake's exact digest,
 * re-verifies the quarantine tree against that digest, copies it to
 * `<data>/skills/<name>@<digest>/`, re-verifies the copy, and only then
 * records the registry row + `skill.promoted` event (one transaction).
 * Idempotent for the same (name, digest).
 */
export function promoteSkill(store: Store, input: PromoteSkillInput): StoredSkillRegistryEntry {
  requireHumanPrincipal(input.principal);
  if (!input.dataRoot) throw new SkillsError('promoteSkill: dataRoot is required');
  const intake = store.getSkillIntake(input.intakeId);
  if (intake === null) throw new SkillsError(`promoteSkill: unknown intake ${input.intakeId}`);
  requireSkillIntakeKind(intake, 'promoteSkill');
  if (intake.treeDigest === null) {
    throw new SkillsError(`promoteSkill: intake ${input.intakeId} has not been inspected`);
  }
  const declared = declaredSkillName(intake.quarantinePath);
  const name = requireSkillName(declared ?? intake.sourceName, 'promoteSkill');
  const digest = intake.treeDigest;
  const approvals = store
    .listSkillApprovals(input.intakeId)
    .filter((a) => a.treeDigest === digest);
  if (approvals.length === 0) {
    throw new SkillsError(
      `promoteSkill: no approval for ${name}@${digest}; an approval or override for that exact digest is required`,
    );
  }
  if (store.isSkillDigestRevoked(name, digest)) {
    throw new SkillsError(`promoteSkill: ${name}@${digest} was revoked and cannot be promoted`);
  }
  // Re-verify the quarantine tree before anything is pinned: a post-approval
  // edit means the approved digest no longer describes the tree.
  const quarantinePath = intake.quarantinePath;
  let currentDigest: string;
  try {
    currentDigest = treeDigest(quarantinePath);
  } catch (err) {
    throw new SkillsError(`promoteSkill: cannot re-verify quarantine tree for ${name}: ${err instanceof Error ? err.message : String(err)}`);
  }
  if (currentDigest !== digest) {
    store.appendEvent({
      kind: 'skill.requarantined',
      actor: input.principal.id,
      payload: { name, digest, intakeId: input.intakeId, reason: 'digest mismatch at promotion' },
    });
    throw new SkillsError(
      `promoteSkill: digest mismatch for ${name}: quarantine tree is ${currentDigest}, approved is ${digest}; re-quarantine applies instead of promotion`,
    );
  }

  const pinnedPath = pinnedSkillPath(input.dataRoot, name, digest);
  if (!existsSync(pinnedPath)) {
    mkdir0700(join(input.dataRoot, 'skills'));
    mkdir0700(pinnedPath);
    copyTreeAsFiles(quarantinePath, pinnedPath);
  }
  const mismatch = verifyCopy(quarantinePath, pinnedPath);
  if (mismatch !== null) {
    rmSync(pinnedPath, { recursive: true, force: true });
    throw new SkillsError(`promoteSkill: pinned copy failed verification for ${name}@${digest}: ${mismatch}`);
  }

  // Snapshot: latest scanner version per scanner + all findings of the intake.
  const latestScan = new Map<string, string | null>();
  for (const run of store.listSkillScanRuns(input.intakeId)) latestScan.set(run.scanner, run.scannerVersion);
  const scannerVersions = [
    { scanner: 'builtin', version: null },
    ...[...latestScan.entries()].map(([scanner, version]) => ({ scanner, version })),
  ];
  const findings = store.listSkillFindings(input.intakeId).map((f) => ({
    scanner: f.scanner,
    scannerVersion: f.scannerVersion,
    severity: f.severity,
    code: f.code,
    filePath: f.filePath,
    line: f.line,
    message: f.message,
  }));
  const approver = approvals[approvals.length - 1]?.approver ?? input.principal.id;
  const approvedAt = approvals[approvals.length - 1]?.createdAt ?? (input.at ?? Date.now());
  const at = input.at ?? Date.now();

  let entry: StoredSkillRegistryEntry | undefined;
  store.withTransaction(() => {
    entry = store.upsertSkillRegistryEntry({
      name,
      digest,
      origin: intake.origin,
      licence: intake.licence,
      scannerVersions,
      findings,
      approver,
      approvedAt,
      pinnedPath,
      intakeId: input.intakeId,
    });
    store.appendEvent({
      kind: 'skill.promoted',
      actor: input.principal.id,
      payload: { name, digest, intakeId: input.intakeId, pinnedPath, at },
    });
  });
  return entry as StoredSkillRegistryEntry;
}

// ---------------------------------------------------------------------------
// Re-verification before every sync (spec: Re-verification before every sync)
// ---------------------------------------------------------------------------

/** Input for `verifySkill` / `syncSkill`. */
export interface VerifySkillInput {
  dataRoot: string;
  name: string;
  /** Exact digest (defaults to the active pinned version). */
  digest?: string;
  /** Event actor for refusal events (default `controller`). */
  actor?: string;
}

/** Outcome of `verifySkill` / `syncSkill`. */
export type VerifySkillResult =
  | { ok: true; digest: string }
  | { ok: false; name: string; digest: string | null; reason: string };

/**
 * Recompute the pinned tree digest and compare with the approved digest.
 * Matching → sync may proceed. Mismatch → refuse, record
 * `skill.requarantined`. Missing copy → refuse, record `skill.reintake`
 * (flagged for re-intake; never synced from another source).
 */
export function verifySkill(store: Store, input: VerifySkillInput): VerifySkillResult {
  const name = requireSkillName(input.name, 'verifySkill');
  const entry = resolveEntry(store, name, input.digest);
  if (entry === null) {
    return { ok: false, name, digest: input.digest ?? null, reason: `no approved registry entry for ${name}` };
  }
  const pinnedPath = pinnedSkillPath(input.dataRoot, name, entry.digest);
  if (!existsSync(pinnedPath)) {
    store.appendEvent({
      kind: 'skill.reintake',
      actor: input.actor ?? 'controller',
      payload: { name, digest: entry.digest, reason: 'missing approved copy' },
    });
    return { ok: false, name, digest: entry.digest, reason: `missing approved copy for ${name}@${entry.digest}; flagged for re-intake` };
  }
  const mismatch = verifyAgainstApproved(store, input.dataRoot, entry, pinnedPath);
  if (mismatch !== null) {
    if (mismatch.startsWith('digest mismatch')) {
      store.appendEvent({
        kind: 'skill.requarantined',
        actor: input.actor ?? 'controller',
        payload: { name, digest: entry.digest, reason: 'digest mismatch at re-verification' },
      });
    } else {
      store.appendEvent({
        kind: 'skill.reintake',
        actor: input.actor ?? 'controller',
        payload: { name, digest: entry.digest, reason: 'approved copy unreadable' },
      });
    }
    return { ok: false, name, digest: entry.digest, reason: `digest mismatch for ${name}@${entry.digest}: ${mismatch}` };
  }
  return { ok: true, digest: entry.digest };
}

/** Sync = re-verify, then report ready. There is no other sync target here. */
export function syncSkill(store: Store, input: VerifySkillInput): VerifySkillResult {
  return verifySkill(store, input);
}

// ---------------------------------------------------------------------------
// Per-task activation (spec: Per-task activation, Activation refuses…)
// ---------------------------------------------------------------------------

/** Input for `SkillRegistry.activate`. */
export interface ActivateInput {
  /** Task checkout root; skills copy under `<checkoutPath>/<agentPath>/<name>/`. */
  checkoutPath: string;
  /** Runner adapter id (default `opencode`). */
  agentId?: string;
  /** Platform for the agent-path label (default: current platform). */
  platform?: SkillPathPlatform;
}

/** One activated skill. */
export interface ActivatedSkill {
  name: string;
  digest: string;
  /** Absolute path the copy was written to. */
  path: string;
}

/** One refused skill with its recorded reason. */
export interface RefusedSkill {
  name: string;
  digest: string | null;
  reason: string;
}

/** Result of one activation run: explicit per-skill outcomes, never silent. */
export interface ActivationResult {
  taskId: string;
  agentId: string;
  /** Agent-specific path (relative to the checkout) the copies went under. */
  agentPath: string;
  /** Whether that path is verified on this platform (unverified until tested). */
  pathVerified: boolean;
  activated: ActivatedSkill[];
  refused: RefusedSkill[];
}

/** Parse `<name>` or `<name>@<digest>` selection ids. */
function parseSelection(id: string): { name: string; digest?: string } {
  const at = id.lastIndexOf('@');
  if (at > 0 && /^[0-9a-f]{64}$/.test(id.slice(at + 1))) {
    return { name: id.slice(0, at), digest: id.slice(at + 1) };
  }
  return { name: id };
}

/**
 * The skill registry over one controller store + data root (ADR-017 single
 * writer). Constructed by serve with the controller's store; also the
 * module-level functions' home for approve+promote composition.
 */
export class SkillRegistry {
  readonly store: Store;
  readonly dataRoot: string;

  constructor(store: Store, dataRoot: string) {
    this.store = store;
    this.dataRoot = dataRoot;
  }

  /** Approve (via M3-04 policy) without promoting. */
  approveOnly(intakeId: string, principal: Principal): void {
    approveSkillFor(this.store, { intakeId, principal });
  }

  /**
   * Approve (via M3-04 policy) the intake's current digest, then promote
   * it. The approval is per-digest: a changed tree re-enters quarantine as
   * a new intake (landSkill) and needs its own approval.
   */
  approveAndPromote(intakeId: string, principal: Principal): StoredSkillRegistryEntry {
    requireHumanPrincipal(principal);
    const intake = this.store.getSkillIntake(intakeId);
    if (intake === null) throw new SkillsError(`approveAndPromote: unknown intake ${intakeId}`);
    requireSkillIntakeKind(intake, 'approveAndPromote');
    if (intake.treeDigest === null) {
      throw new SkillsError(`approveAndPromote: intake ${intakeId} has not been inspected`);
    }
    const already = this.store
      .listSkillApprovals(intakeId)
      .some((a) => a.treeDigest === intake.treeDigest);
    if (!already) {
      approveSkillFor(this.store, { intakeId, principal });
    }
    return promoteSkill(this.store, { dataRoot: this.dataRoot, intakeId, principal });
  }

  /**
   * Copy the selected approved skills into one task's checkout
   * (never symlink, never global). Each requested skill is checked:
   * registry entry exists and is active, not revoked, pinned copy present,
   * pinned digest re-verifies. Refusals are reported per skill in the
   * result and recorded (`skill.activation-refused`); one bad skill does
   * not silently pass or block the valid ones.
   * Selection ids: `<name>` (active version) or `<name>@<digest>`.
   */
  activate(taskId: string, skillIds: readonly string[], input: ActivateInput): ActivationResult {
    if (!input.checkoutPath) throw new SkillsError('activate: checkoutPath is required');
    const agentId = input.agentId ?? 'opencode';
    const platform = input.platform ?? currentPlatform();
    const [agentPath] = skillPathsFor(agentId, platform, this.store) as AgentSkillPath[];
    const result: ActivationResult = {
      taskId,
      agentId,
      agentPath: (agentPath as AgentSkillPath).path,
      pathVerified: (agentPath as AgentSkillPath).verified,
      activated: [],
      refused: [],
    };
    for (const id of skillIds) {
      const { name, digest } = parseSelection(id);
      const refusal = this.activateOne(taskId, name, digest, agentId, platform, result.agentPath, input.checkoutPath, result);
      if (refusal !== null) result.refused.push(refusal);
    }
    if (result.refused.length > 0) {
      this.store.appendEvent({
        kind: 'skill.activation-refused',
        actor: 'controller',
        payload: {
          taskId,
          agentId,
          refused: result.refused.map((r) => ({ name: r.name, digest: r.digest, reason: r.reason })),
        },
      });
    }
    return result;
  }

  private activateOne(
    taskId: string,
    name: string,
    digest: string | undefined,
    agentId: string,
    platform: SkillPathPlatform,
    agentRelPath: string,
    checkoutPath: string,
    result: ActivationResult,
  ): RefusedSkill | null {
    void taskId;
    void agentId;
    void platform;
    let validName: string;
    try {
      validName = requireSkillName(name, 'activate');
    } catch (err) {
      return { name, digest: digest ?? null, reason: err instanceof Error ? err.message : String(err) };
    }
    const entry = resolveEntry(this.store, validName, digest);
    if (entry === null) {
      // Kind isolation (M7-02): a name that resolves only to a plugin entry
      // is refused as the wrong intake kind, never activated as a skill.
      const pluginEntry = digest !== undefined
        ? this.store.getSkillRegistryEntry(validName, digest)
        : this.store.getActiveSkillRegistryEntry(validName);
      if (pluginEntry !== null && !isSkillRegistryEntry(this.store, pluginEntry)) {
        return { name: validName, digest: pluginEntry.digest, reason: `skill ${validName}@${pluginEntry.digest} is not a skill (WRONG_INTAKE_KIND)` };
      }
      // A formerly-approved digest that was revoked reads as revoked, not
      // merely unapproved, so the recorded reason says why.
      const revokedDigest = digest ?? this.store.listSkillRegistryEntries(validName).find((e) => e.status === 'revoked' && isSkillRegistryEntry(this.store, e))?.digest;
      if (revokedDigest !== undefined && this.store.isSkillDigestRevoked(validName, revokedDigest)) {
        return { name: validName, digest: revokedDigest, reason: `skill ${validName}@${revokedDigest} was revoked` };
      }
      return {
        name: validName,
        digest: digest ?? null,
        reason: `skill ${validName} is not approved (no registry entry${digest ? ` for digest ${digest}` : ''})`,
      };
    }
    if (entry.status === 'revoked' || this.store.isSkillDigestRevoked(validName, entry.digest)) {
      return { name: validName, digest: entry.digest, reason: `skill ${validName}@${entry.digest} was revoked` };
    }
    const pinnedPath = pinnedSkillPath(this.dataRoot, validName, entry.digest);
    if (!existsSync(pinnedPath)) {
      this.store.appendEvent({
        kind: 'skill.reintake',
        actor: 'controller',
        payload: { name: validName, digest: entry.digest, reason: 'missing approved copy at activation' },
      });
      return { name: validName, digest: entry.digest, reason: `missing approved copy for ${validName}@${entry.digest}; flagged for re-intake` };
    }
    // Re-verification before activation (DW-022): refuse + re-quarantine on
    // mismatch rather than copying a tampered tree.
    const mismatch = verifyAgainstApproved(this.store, this.dataRoot, entry, pinnedPath);
    if (mismatch !== null) {
      this.store.appendEvent({
        kind: 'skill.requarantined',
        actor: 'controller',
        payload: { name: validName, digest: entry.digest, reason: 'digest mismatch at activation' },
      });
      return { name: validName, digest: entry.digest, reason: `digest mismatch for ${validName}@${entry.digest}: ${mismatch}` };
    }
    const destDir = join(checkoutPath, agentRelPath, validName);
    // The checkout is worker-controlled: a symlinked component (e.g.
    // `.claude -> ~/.claude`) must never let activation delete or write
    // outside it.
    const escape = (): RefusedSkill => ({ name: validName, digest: entry.digest, reason: `skill path for ${validName} leaves the task checkout; refused` });
    try {
      let cur = checkoutPath;
      for (const part of [...agentRelPath.split(/[\\/]/).filter((x) => x !== ''), validName]) {
        if (part === '..') return escape();
        cur = join(cur, part);
        if (lstatSync(cur, { throwIfNoEntry: false })?.isSymbolicLink()) return escape();
      }
      mkdir0700(join(checkoutPath, agentRelPath));
    } catch {
      return escape();
    }
    // A previous activation of a different version at this path: refresh.
    if (existsSync(destDir)) rmSync(destDir, { recursive: true, force: true });
    mkdir0700(destDir);
    copyTreeAsFiles(pinnedPath, destDir);
    const copyMismatch = verifyCopy(pinnedPath, destDir);
    if (copyMismatch !== null) {
      rmSync(destDir, { recursive: true, force: true });
      return { name: validName, digest: entry.digest, reason: `activation copy failed verification for ${validName}@${entry.digest}: ${copyMismatch}` };
    }
    result.activated.push({ name: validName, digest: entry.digest, path: resolve(destDir) });
    return null;
  }
}

// ---------------------------------------------------------------------------
// Revocation and rollback (spec: Revocation, Rollback to previous digest)
// ---------------------------------------------------------------------------

/** Input for `revokeSkill`. */
export interface RevokeSkillInput {
  dataRoot: string;
  name: string;
  /** Exact digest (defaults to the active pinned version). */
  digest?: string;
  principal: Principal;
  at?: number;
}

/**
 * Revoke one approved digest (local human only): marks it revoked,
 * remembers the revocation permanently, and records `skill.revoked` with
 * skill, digest, time and actor. All further activation/promotion of that
 * digest is refused.
 */
/** Throw WRONG_INTAKE_KIND when a registry entry belongs to a plugin intake. */
function refusePluginEntry(store: Store, entry: StoredSkillRegistryEntry | null, op: string): void {
  if (entry === null) return;
  if (isSkillRegistryEntry(store, entry) !== null) return;
  const err = new SkillsError(`${op}: registry entry ${entry.name}@${entry.digest} is a plugin entry, not a skill (WRONG_INTAKE_KIND)`);
  (err as SkillsError & { code?: string }).code = 'WRONG_INTAKE_KIND';
  throw err;
}

export function revokeSkill(store: Store, input: RevokeSkillInput): StoredSkillRegistryEntry {
  requireHumanPrincipal(input.principal);
  const name = requireSkillName(input.name, 'revokeSkill');
  const entry = resolveEntry(store, name, input.digest);
  if (entry === null) {
    // Kind isolation (M7-02): a plugin entry refuses with WRONG_INTAKE_KIND
    // rather than reading as a missing skill.
    const raw = input.digest !== undefined
      ? store.getSkillRegistryEntry(name, input.digest)
      : store.getActiveSkillRegistryEntry(name);
    refusePluginEntry(store, raw, 'revokeSkill');
    throw new SkillsError(`revokeSkill: no registry entry for ${name}${input.digest ? `@${input.digest}` : ''}`);
  }
  const at = input.at ?? Date.now();
  let revoked: StoredSkillRegistryEntry | undefined;
  store.withTransaction(() => {
    revoked = store.revokeSkillRegistryEntry(name, entry.digest);
    store.appendEvent({
      kind: 'skill.revoked',
      actor: input.principal.id,
      payload: { name, digest: entry.digest, actor: input.principal.id, at },
    });
  });
  return revoked as StoredSkillRegistryEntry;
}

/** Input for `rollbackSkill`. */
export interface RollbackSkillInput {
  dataRoot: string;
  name: string;
  /** Previously approved digest to restore as the active pinned version. */
  toDigest: string;
  principal: Principal;
  at?: number;
}

/**
 * Rollback to a previous approved digest (local human only): refused when
 * the target has no recorded approval/override or was revoked (active
 * digest unchanged). Records `skill.rolled-back`; the restored digest is
 * re-verified before the next sync/activation.
 */
export function rollbackSkill(store: Store, input: RollbackSkillInput): StoredSkillRegistryEntry {
  requireHumanPrincipal(input.principal);
  const name = requireSkillName(input.name, 'rollbackSkill');
  if (!input.toDigest || !input.toDigest.trim()) {
    throw new SkillsError('rollbackSkill: toDigest is required');
  }
  // Kind isolation (M7-02): rolling back to a plugin entry refuses with
  // WRONG_INTAKE_KIND (no state change).
  refusePluginEntry(store, store.getSkillRegistryEntry(name, input.toDigest), 'rollbackSkill');
  const at = input.at ?? Date.now();
  let rolled: StoredSkillRegistryEntry | undefined;
  // Store guard refuses unknown/revoked/unapproved targets before any
  // event is written; the event lands in the same transaction.
  store.withTransaction(() => {
    rolled = store.rollbackSkillRegistryEntry(name, input.toDigest);
    store.appendEvent({
      kind: 'skill.rolled-back',
      actor: input.principal.id,
      payload: { name, digest: input.toDigest, actor: input.principal.id, at },
    });
  });
  return rolled as StoredSkillRegistryEntry;
}
