// Plugin intake core (ADR-034, ADR-024, DW-012; M7-02 part A). Every plugin
// enters through the shared skill-intake path — quarantine landing, tree
// digest, licence check, local-scope approval — storing its record in the
// skill intake tables with `kind = 'plugin'` (migration 12). Approval shows
// the manifest's declared capabilities first (with the mandatory
// full-network warning when origins are declared); the tree digest is
// pinned at approval and re-verified before each start; an upgrade is a
// full re-intake that never mutates an approved record; revocation stops
// the plugin through the host and is remembered permanently per digest.
// The loopback API/CLI surface is part B (M7-02b); this module is the
// controller-side core only. Other modules import only `index.ts`; Node
// built-ins only; no network calls; nothing from a plugin is ever executed
// during intake.
import { existsSync, lstatSync, readFileSync, rmSync, statSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import type { Store, StoredSkillIntake } from '../store/index.ts';
import { requireHumanPrincipal } from '../accounts/index.ts';
import type { Principal } from '../api/index.ts';
import { REDUCED_ISOLATION_LABEL } from '../sandbox/index.ts';
import {
  SkillsError,
  approveSkill,
  decideIntake,
  inspectIntake,
  inspectSkill,
  landSkill,
  treeDigest,
} from '../skills/index.ts';
import type { SkillFinding, SkillFindingSeverity } from '../skills/index.ts';
import { checkProtocol, validateManifest } from './manifest.ts';
import type { PluginCapabilities, PluginManifest, PluginPort } from './manifest.ts';
import type { PluginHost, RunningPlugin, StartOptions } from './host.ts';

export type PluginIntakeErrorCode =
  | 'MANIFEST_INVALID'
  | 'NOT_INSPECTED'
  | 'NOT_APPROVED'
  | 'REVOKED'
  | 'DIGEST_MISMATCH'
  | 'PORT_OCCUPIED'
  | 'FULL_NETWORK_NOT_ACKNOWLEDGED'
  | 'UNKNOWN_INTAKE'
  | 'WRONG_INTAKE_KIND';

export class PluginIntakeError extends Error {
  readonly code: PluginIntakeErrorCode;

  constructor(code: PluginIntakeErrorCode, message: string) {
    super(message);
    this.name = 'PluginIntakeError';
    this.code = code;
  }
}

const PLUGIN_KIND = 'plugin';
const PLUGIN_EVENT_PREFIX = 'plugin.';
const MANIFEST_FILE = 'devweft-plugin.json';
const APPROVAL_KIND = 'plugin';
const PLUGIN_STATUS_REVOKED = 'revoked';
const SPDX_LICENCE_RE = /^[A-Za-z0-9][A-Za-z0-9.+\-]*$/;

/** Input for `landPlugin`. */
export interface LandPluginInput {
  /** DevWeft data root; the plugin lands in `<dataRoot>/quarantine/<intake-id>/`. */
  dataRoot: string;
  /** Source plugin folder to copy (read only; never executed). */
  sourceDir: string;
  /** Intake id; generated (`randomUUID`) when omitted. */
  intakeId?: string;
  /** Recorded provenance label; `null` when unstated. */
  origin?: string | null;
  /** Event actor for the `skill.quarantined` row. */
  actor: string;
  /** Landing caps override (tests). */
  limits?: { maxEntries: number; maxTotalBytes: number };
}

/** Result of `landPlugin`. */
export interface LandedPlugin {
  intakeId: string;
  quarantinePath: string;
  manifest: PluginManifest;
  treeDigest: string;
  /** Known licence identifier, or `null` when unknown (never treated as known). */
  licence: string | null;
  /** Built-in-only classification of the landed inspection. */
  provisionalRisk: SkillFindingSeverity;
}

/** Input for `describeForApproval`. */
export interface DescribeForApprovalInput {
  platform?: NodeJS.Platform;
}

/**
 * The approval presentation for one plugin intake (ADR-034/DW-012): the
 * manifest's declared capabilities — port, read/write paths, origins,
 * `maxMemoryMb`, `maxTimeMs` — plus the pinned digest, risk, licence, and
 * warnings. When origins are declared, `fullNetwork` is true and the
 * warnings/text state that DevWeft cannot restrict network to those
 * origins and the plugin gets full network access.
 */
export interface PluginApprovalDescription {
  intakeId: string;
  name: string;
  version: string;
  port: PluginPort;
  protocol: string;
  kind: 'manifest' | 'process';
  entry: string[];
  readPaths: string[];
  writePaths: string[];
  origins: string[];
  maxMemoryMb: number;
  maxTimeMs: number;
  /** `true` when origins are declared: the plugin gets full network access. */
  fullNetwork: boolean;
  /** `true` on Windows: plugins run at L0 with reduced isolation (ADR-034). */
  windowsReducedIsolation: boolean;
  treeDigest: string | null;
  licence: string | null;
  risk: SkillFindingSeverity;
  status: string;
  warnings: string[];
  /** Human-readable presentation (the approval prompt body). */
  text: string;
}

/** Input for `approvePlugin`. */
export interface ApprovePluginInput {
  intakeId: string;
  /** Admitted principal; must be a local human (DW-022). */
  principal: Principal;
  /**
   * Mandatory explicit acknowledgement when the manifest declares origins:
   * the approver confirms the plugin gets full network access. Refused
   * (no state change) when origins are declared and this is not `true`.
   */
  acknowledgeFullNetwork?: boolean;
  /** Approval time (epoch ms); defaults to now (tests pin it). */
  at?: number;
}

/** Result of `approvePlugin`. */
export interface PluginApproval {
  intakeId: string;
  name: string;
  port: PluginPort;
  kind: 'manifest' | 'process';
  treeDigest: string;
  approver: string;
  status: string;
  /** The approved manifest with the approval digest pin attached (`{ ...manifest, digest }`). */
  manifest: PluginManifest;
}

/** Input for `verifyBeforeStart` / `startApprovedPlugin`. */
export interface VerifyBeforeStartInput {
  dataRoot: string;
  intakeId: string;
  /** Event actor for refusal events (default `controller`). */
  actor?: string;
}

/** Outcome of `verifyBeforeStart`. */
export type VerifyBeforeStartResult =
  | { ok: true; intakeId: string; name: string; digest: string }
  | {
      ok: false;
      intakeId: string;
      name: string | null;
      digest: string | null;
      code: PluginIntakeErrorCode;
      reason: string;
    };

/** Input for `revokePlugin`. */
export interface RevokePluginInput {
  intakeId: string;
  /** Admitted principal; must be a local human (DW-022). */
  principal: Principal;
  /** Revocation time (epoch ms); defaults to now (tests pin it). */
  at?: number;
}

/** Result of `revokePlugin`. */
export interface PluginRevocation {
  intakeId: string;
  name: string;
  digest: string;
  revoker: string;
  status: string;
  /** Whether a running instance was stopped through the host. */
  stopped: boolean;
}

function requirePluginIntake(store: Store, intakeId: string, op: string): StoredSkillIntake {
  const row = store.getSkillIntake(intakeId);
  if (row === null) {
    throw new PluginIntakeError('UNKNOWN_INTAKE', `${op}: unknown plugin intake ${intakeId}`);
  }
  // Kind isolation (M7-02 security correction): plugin operations refuse
  // skill rows with WRONG_INTAKE_KIND (no state change).
  if (row.kind !== PLUGIN_KIND) {
    throw new PluginIntakeError('WRONG_INTAKE_KIND', `${op}: intake ${intakeId} is a ${row.kind} intake, not a plugin (WRONG_INTAKE_KIND)`);
  }
  return row;
}

function failure(
  intakeId: string,
  name: string | null,
  digest: string | null,
  code: PluginIntakeErrorCode,
  reason: string,
): VerifyBeforeStartResult {
  return { ok: false, intakeId, name, digest, code, reason };
}

/** Read + parse the manifest JSON object from a folder; `null` when absent/unparsable. */
function readManifestJson(dir: string): Record<string, unknown> | null {
  let text: string;
  try {
    text = readFileSync(join(dir, MANIFEST_FILE), 'utf8');
  } catch {
    return null;
  }
  try {
    const parsed = JSON.parse(text) as unknown;
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    return parsed as Record<string, unknown>;
  } catch {
    return null;
  }
}

function validateOrThrow(input: unknown, op: string): PluginManifest {
  const validation = validateManifest(input);
  if (!validation.ok) {
    const detail = validation.issues.map((i) => `${i.path}: ${i.reason}`).join('; ');
    throw new PluginIntakeError('MANIFEST_INVALID', `${op}: plugin manifest rejected: ${detail}`);
  }
  const protocol = checkProtocol(validation.manifest);
  if (!protocol.ok) {
    throw new PluginIntakeError('MANIFEST_INVALID', `${op}: plugin ${validation.manifest.name} refused: ${protocol.reason}`);
  }
  return validation.manifest;
}

function readLandedManifest(quarantinePath: string, op: string): PluginManifest {
  const raw = readManifestJson(quarantinePath);
  if (raw === null) {
    throw new PluginIntakeError('MANIFEST_INVALID', `${op}: ${MANIFEST_FILE} is missing or is not a JSON object`);
  }
  return validateOrThrow(raw, op);
}

function manifestKindOf(manifest: PluginManifest): 'manifest' | 'process' {
  return manifest.kind === 'manifest' ? 'manifest' : 'process';
}

/** Effective licence: the manifest's SPDX-style id wins; else the tree-detected one. */
function effectiveLicence(manifest: PluginManifest, builtinLicence: string | null): string | null {
  if (SPDX_LICENCE_RE.test(manifest.licence.trim())) return manifest.licence.trim();
  return builtinLicence;
}

/**
 * Plugin structural inspection findings over the quarantined tree (ADR-034):
 * manifest presence/schema/protocol, licence determination, and entry /
 * declared-path cross-checks against the tree on disk. File-inventory
 * findings (binary, oversize, lifecycle hooks, escaping symlinks) are taken
 * from the built-in inspector's pass over the same tree, minus its
 * SKILL.md checks (plugins have no SKILL.md). An undeterminable licence is
 * a medium finding and stays quarantined pending human review (DW-012).
 */
function pluginFindings(root: string, manifest: PluginManifest | null): SkillFinding[] {
  const findings: SkillFinding[] = [];
  const push = (
    severity: SkillFindingSeverity,
    code: string,
    filePath: string | null,
    message: string,
  ): void => {
    findings.push({ scanner: 'builtin', scannerVersion: null, severity, code, filePath, line: null, message });
  };

  const builtin = inspectSkill(root, { expectedFolderName: basename(resolve(root)) });
  for (const f of builtin.findings) {
    if (
      f.code === 'no-skill-manifest' ||
      f.code === 'invalid-name' ||
      f.code === 'invalid-description' ||
      f.code === 'pre-approved-tools' ||
      f.code === 'unknown-licence'
    ) {
      continue;
    }
    findings.push(f);
  }

  if (manifest === null) {
    push('high', 'invalid-manifest', MANIFEST_FILE, 'devweft-plugin.json is missing or is not a JSON object');
    return findings;
  }

  const validation = validateManifest(manifest);
  if (!validation.ok) {
    for (const issue of validation.issues) {
      push('high', 'invalid-manifest', MANIFEST_FILE, `${issue.path}: ${issue.reason}`);
    }
    return findings;
  }
  const valid = validation.manifest;

  const protocol = checkProtocol(valid);
  if (!protocol.ok) {
    push('high', 'unsupported-protocol', MANIFEST_FILE, protocol.reason);
  }

  if (effectiveLicence(valid, builtin.licence) === null) {
    push('medium', 'unknown-licence', null, 'no licence detected; flagged for human review');
  }

  // Entry script must exist in the tree when the entry command is a path
  // (absolute paths resolve against themselves; relative ones against the
  // quarantine root). A bare command name is the host's PATH lookup.
  const entryCommand = valid.entry[0] as string;
  if (/[/\\]/.test(entryCommand) && !entryCommand.startsWith('-')) {
    const entryPath = resolve(root, entryCommand);
    let entryStat: ReturnType<typeof statSync> | null = null;
    try {
      entryStat = statSync(entryPath);
    } catch {
      entryStat = null;
    }
    if (entryStat === null || !entryStat.isFile()) {
      push('high', 'missing-entry', MANIFEST_FILE, `entry script not present in the plugin tree: ${entryCommand}`);
    }
  }

  // Declared read paths that name an existing file must be readable.
  for (const declared of valid.capabilities.paths.read) {
    if (!existsSync(declared)) continue;
    try {
      const st = lstatSync(declared);
      if (st.isFile()) readFileSync(declared);
    } catch {
      push('medium', 'unreadable-path', declared, `declared read path is not readable: ${declared}`);
    }
  }

  return findings;
}

/**
 * Land a newly received or upgraded plugin in quarantine (DW-012/ADR-034):
 * the source manifest is validated first (a refused landing leaves no
 * intake row and no quarantine copy), then the tree is copied through the
 * shared `landSkill` path with `kind: 'plugin'`, structural findings are
 * recorded, the tree digest is pinned by inspection, and the effective
 * licence is persisted. Nothing is executed, installed, or synced. An
 * upgrade always lands as a new intake — an approved record is never
 * mutated by landing.
 */
export function landPlugin(store: Store, input: LandPluginInput): LandedPlugin {
  const raw = readManifestJson(input.sourceDir);
  if (raw === null) {
    throw new PluginIntakeError(
      'MANIFEST_INVALID',
      `landPlugin: ${MANIFEST_FILE} is missing or is not a JSON object in the plugin tree`,
    );
  }
  const manifest = validateOrThrow(raw, 'landPlugin');
  const { intakeId, quarantinePath } = landSkill(store, {
    dataRoot: input.dataRoot,
    sourceDir: input.sourceDir,
    // exactOptionalPropertyTypes: only pass optional fields when set.
    ...(input.intakeId !== undefined ? { intakeId: input.intakeId } : {}),
    origin: input.origin ?? null,
    kind: PLUGIN_KIND,
    actor: input.actor,
    ...(input.limits !== undefined ? { limits: input.limits } : {}),
  });
  try {
    const findings = pluginFindings(quarantinePath, manifest);
    const result = inspectIntake(store, { dataRoot: input.dataRoot, intakeId, findings });
    const licence = effectiveLicence(manifest, result.licence);
    if (licence !== result.licence) {
      store.updateSkillInspection(intakeId, {
        licence,
        treeDigest: result.treeDigest,
        provisionalRisk: result.provisionalRisk,
        status: 'inspected',
      });
    }
    return {
      intakeId,
      quarantinePath,
      manifest,
      treeDigest: result.treeDigest,
      licence,
      provisionalRisk: result.provisionalRisk,
    };
  } catch (err) {
    rmSync(quarantinePath, { recursive: true, force: true });
    throw err;
  }
}

/**
 * Present a plugin intake for approval (ADR-034/DW-012): shows the
 * manifest's declared capabilities — port, read/write paths, origins,
 * `maxMemoryMb`, `maxTimeMs` — plus the pinned digest, risk and licence,
 * before the approver confirms. On Windows the text carries the
 * reduced-isolation label. When origins are declared the description
 * states that DevWeft cannot restrict network to those origins and the
 * plugin gets full network access.
 */
export function describeForApproval(
  store: Store,
  intakeId: string,
  options: DescribeForApprovalInput = {},
): PluginApprovalDescription {
  const row = requirePluginIntake(store, intakeId, 'describeForApproval');
  const manifest = readLandedManifest(row.quarantinePath, 'describeForApproval');
  const platform = options.platform ?? process.platform;
  const windowsReducedIsolation = platform === 'win32';
  const capabilities: PluginCapabilities = manifest.capabilities;
  const fullNetwork = capabilities.origins.length > 0;
  const findings = store.listSkillFindings(intakeId);
  const risk: SkillFindingSeverity = findings.some((f) => f.severity === 'high')
    ? 'high'
    : findings.some((f) => f.severity === 'medium')
      ? 'medium'
      : 'low';

  const warnings: string[] = [];
  if (fullNetwork) {
    warnings.push(
      `This plugin declares network origins (${capabilities.origins.join(', ')}), but DevWeft cannot restrict network to those origins: the plugin gets full network access. Approval requires explicitly acknowledging full network access.`,
    );
  }
  if (row.licence === null) {
    warnings.push('Licence is unknown; this plugin stays quarantined pending human review (DW-012).');
  }
  if (risk === 'high') {
    warnings.push('High-risk findings block this plugin; a blocked plugin cannot be approved.');
  }
  if (windowsReducedIsolation) {
    warnings.push(`On Windows this plugin runs at L0 (${REDUCED_ISOLATION_LABEL}); isolation is reduced.`);
  }

  const lines: string[] = [
    `Plugin: ${manifest.name} ${manifest.version}`,
    `Port: ${manifest.port} (protocol ${manifest.protocol})`,
    `Kind: ${manifestKindOf(manifest)}`,
    `Licence: ${row.licence ?? 'unknown'}`,
    `Entry: ${manifest.entry.join(' ')}`,
    `Declared read paths: ${capabilities.paths.read.length > 0 ? capabilities.paths.read.join(', ') : '(none)'}`,
    `Declared write paths: ${capabilities.paths.write.length > 0 ? capabilities.paths.write.join(', ') : '(none)'}`,
    `Declared origins: ${capabilities.origins.length > 0 ? capabilities.origins.join(', ') : '(none)'}`,
    `Limits: maxMemoryMb=${capabilities.maxMemoryMb}, maxTimeMs=${capabilities.maxTimeMs}`,
    `Tree digest: ${row.treeDigest ?? '(not inspected)'}`,
    `Risk: ${risk}`,
    `Status: ${row.status}`,
  ];
  if (fullNetwork) {
    lines.push(
      'WARNING: DevWeft cannot restrict network to the declared origins — this plugin gets full network access. Approval requires an explicit acknowledgement of full network access.',
    );
  }
  if (windowsReducedIsolation) {
    lines.push(`Windows isolation: L0 (${REDUCED_ISOLATION_LABEL}) — reduced isolation.`);
  }
  for (const warning of warnings) lines.push(`- ${warning}`);

  return {
    intakeId,
    name: manifest.name,
    version: manifest.version,
    port: manifest.port,
    protocol: manifest.protocol,
    kind: manifestKindOf(manifest),
    entry: [...manifest.entry],
    readPaths: [...capabilities.paths.read],
    writePaths: [...capabilities.paths.write],
    origins: [...capabilities.origins],
    maxMemoryMb: capabilities.maxMemoryMb,
    maxTimeMs: capabilities.maxTimeMs,
    fullNetwork,
    windowsReducedIsolation,
    treeDigest: row.treeDigest,
    licence: row.licence,
    risk,
    status: row.status,
    warnings,
    text: lines.join('\n'),
  };
}

/**
 * Approve a plugin intake (local human only, DW-022): requires a valid
 * inspected manifest, refuses high-risk (blocked) plugins, refuses a
 * second plugin on an occupied port (a same-name upgrade supersedes its
 * own prior digest), and — when the manifest declares origins — refuses
 * unless `acknowledgeFullNetwork: true` is passed (no state change). On
 * success the tree digest is pinned on the returned manifest, the
 * approval row + `plugin.approved` event are recorded through the shared
 * decision path, and the durable registry record (name + digest) is
 * written so the approval is revocable per digest.
 */
export function approvePlugin(store: Store, input: ApprovePluginInput): PluginApproval {
  requireHumanPrincipal(input.principal);
  const row = requirePluginIntake(store, input.intakeId, 'approvePlugin');
  if (row.treeDigest === null) {
    throw new PluginIntakeError('NOT_INSPECTED', `approvePlugin: intake ${input.intakeId} has not been inspected`);
  }
  const manifest = readLandedManifest(row.quarantinePath, 'approvePlugin');
  const digest = row.treeDigest;
  const kind = manifestKindOf(manifest);

  // One approved plugin per port (Kind 2): refuse while another plugin's
  // active registry row claims this port. A same-name upgrade on the same
  // port supersedes its own prior digest instead of colliding. Kind 1
  // manifests register data only and do not occupy a process port.
  if (kind === 'process') {
    const incumbent = store.listAllSkillRegistryEntries().find((e) => {
      if (e.status !== 'active' || !e.isActive || e.intakeId === input.intakeId) return false;
      if (e.name === manifest.name) return false;
      const other = store.getSkillIntake(e.intakeId);
      if (other === null || other.kind !== PLUGIN_KIND) return false;
      try {
        return readLandedManifest(other.quarantinePath, 'approvePlugin').port === manifest.port;
      } catch {
        return false;
      }
    });
    if (incumbent !== undefined) {
      throw new PluginIntakeError(
        'PORT_OCCUPIED',
        `approvePlugin: port ${manifest.port} is already claimed by approved plugin ${incumbent.name}; revoke it before approving another`,
      );
    }
  }

  if (manifest.capabilities.origins.length > 0 && input.acknowledgeFullNetwork !== true) {
    throw new PluginIntakeError(
      'FULL_NETWORK_NOT_ACKNOWLEDGED',
      'approvePlugin: this plugin declares network origins but DevWeft cannot restrict network to those origins — the plugin gets full network access; approval requires acknowledgeFullNetwork: true',
    );
  }

  // Internal plugin settlement: the plugin leg passes allowPluginIntake so
  // the kind isolation in decideIntake does not refuse its own row.
  const decision = decideIntake(store, input.intakeId, input.principal.id, {
    eventKind: `${PLUGIN_EVENT_PREFIX}blocked`,
    allowPluginIntake: true,
  });
  if (decision.risk === 'high') {
    throw new PluginIntakeError(
      'NOT_APPROVED',
      `approvePlugin: intake ${input.intakeId} is high risk and blocked; a blocked plugin cannot be approved`,
    );
  }

  const at = input.at ?? Date.now();
  // approvePlugin is the only plugin approval path: it records the
  // approval through the shared decision function with the plugin
  // event/kind override and the internal-leg flag. approveSkill itself
  // refuses plugin rows for ordinary (skill) callers.
  let result: ReturnType<typeof approveSkill>;
  try {
    result = approveSkill(store, {
      intakeId: input.intakeId,
      principal: input.principal,
      at,
      eventKind: `${PLUGIN_EVENT_PREFIX}approved`,
      approvalKind: APPROVAL_KIND,
      allowPluginIntake: true,
    });
  } catch (err) {
    if (err instanceof PluginIntakeError) throw err;
    if (err instanceof SkillsError) {
      throw new PluginIntakeError('NOT_APPROVED', err.message);
    }
    throw err;
  }

  // Durable approved record (name + digest) for revocation and the
  // one-port claim. Pinned path is the quarantine copy the host starts
  // from (plugins are not promoted into pinned storage in this task).
  store.withTransaction(() => {
    store.upsertSkillRegistryEntry({
      name: manifest.name,
      digest,
      origin: row.origin,
      licence: row.licence,
      scannerVersions: [{ scanner: 'builtin', version: null }],
      findings: store.listSkillFindings(input.intakeId).map((f) => ({
        scanner: f.scanner,
        scannerVersion: f.scannerVersion,
        severity: f.severity,
        code: f.code,
        filePath: f.filePath,
        line: f.line,
        message: f.message,
      })),
      approver: input.principal.id,
      approvedAt: at,
      pinnedPath: row.quarantinePath,
      intakeId: input.intakeId,
    });
  });

  return {
    intakeId: input.intakeId,
    name: manifest.name,
    port: manifest.port,
    kind,
    treeDigest: digest,
    approver: result.approver,
    status: result.status,
    manifest: { ...manifest, digest },
  };
}

/**
 * Re-verify a plugin before start (DW-012/ADR-034): the quarantine tree is
 * re-hashed and compared with the pinned approval digest. A mismatch
 * returns the intake to quarantine (`plugin.requarantined` event) and
 * refuses the start; a revoked digest refuses with `REVOKED`. Never
 * throws for a mismatch — the caller refuses the start.
 */
export function verifyBeforeStart(store: Store, input: VerifyBeforeStartInput): VerifyBeforeStartResult {
  const row = store.getSkillIntake(input.intakeId);
  if (row === null) {
    return failure(input.intakeId, null, null, 'UNKNOWN_INTAKE', `verifyBeforeStart: unknown plugin intake ${input.intakeId}`);
  }
  if (row.kind !== PLUGIN_KIND) {
    return failure(
      input.intakeId,
      null,
      row.treeDigest,
      'WRONG_INTAKE_KIND',
      `verifyBeforeStart: intake ${input.intakeId} is a ${row.kind} intake, not a plugin (WRONG_INTAKE_KIND)`,
    );
  }
  let manifest: PluginManifest;
  try {
    manifest = readLandedManifest(row.quarantinePath, 'verifyBeforeStart');
  } catch (err) {
    return failure(
      input.intakeId,
      null,
      row.treeDigest,
      'MANIFEST_INVALID',
      err instanceof Error ? err.message : String(err),
    );
  }
  const name = manifest.name;
  const pinned = row.treeDigest;
  if (pinned === null) {
    return failure(input.intakeId, name, null, 'NOT_INSPECTED', `verifyBeforeStart: intake ${input.intakeId} has not been inspected`);
  }
  if (store.isSkillDigestRevoked(name, pinned)) {
    return failure(input.intakeId, name, pinned, 'REVOKED', `plugin ${name}@${pinned} was revoked and will never be started again`);
  }
  const entry = store.getSkillRegistryEntry(name, pinned);
  if (entry === null || entry.status === 'revoked' || !entry.isActive) {
    return failure(input.intakeId, name, pinned, 'NOT_APPROVED', `plugin ${name}@${pinned} has no active approval`);
  }
  // Kind isolation (M7-02 security correction): only an approval recorded
  // by approvePlugin (approval kind 'plugin') authorises a start — never a
  // skill approval of the same digest.
  const pluginApproval = store
    .listSkillApprovals(input.intakeId)
    .some((a) => a.treeDigest === pinned && a.kind === APPROVAL_KIND);
  if (!pluginApproval) {
    return failure(
      input.intakeId,
      name,
      pinned,
      'NOT_APPROVED',
      `plugin ${name}@${pinned} has no plugin approval (approvePlugin) for this digest`,
    );
  }

  let actual: string;
  try {
    actual = treeDigest(row.quarantinePath);
  } catch (err) {
    return failure(
      input.intakeId,
      name,
      pinned,
      'DIGEST_MISMATCH',
      `plugin ${name}: quarantined tree unreadable (${err instanceof Error ? err.message : String(err)}); refusing start`,
    );
  }
  if (actual !== pinned) {
    store.withTransaction(() => {
      store.updateSkillStatus(input.intakeId, 'quarantined');
      store.appendEvent({
        kind: `${PLUGIN_EVENT_PREFIX}requarantined`,
        actor: input.actor ?? 'controller',
        payload: { name, digest: pinned, actualDigest: actual, intakeId: input.intakeId, reason: 'digest mismatch before start' },
      });
    });
    return failure(
      input.intakeId,
      name,
      pinned,
      'DIGEST_MISMATCH',
      `digest mismatch for ${name}: quarantined tree is ${actual}, approved (pinned) digest is ${pinned}; plugin returned to quarantine and will not start`,
    );
  }
  return { ok: true, intakeId: input.intakeId, name, digest: pinned };
}

/**
 * Start an approved plugin through the host: re-verifies the tree digest
 * first (refusing on mismatch/revocation so the host never sees an
 * unapproved tree) and starts the pinned manifest (digest attached) only
 * on a match.
 */
export async function startApprovedPlugin(
  store: Store,
  host: PluginHost,
  input: VerifyBeforeStartInput & { startOptions?: StartOptions },
): Promise<RunningPlugin> {
  const check = verifyBeforeStart(store, input);
  if (!check.ok) {
    throw new PluginIntakeError(check.code, `startApprovedPlugin: ${check.reason}`);
  }
  const row = requirePluginIntake(store, input.intakeId, 'startApprovedPlugin');
  const manifest = readLandedManifest(row.quarantinePath, 'startApprovedPlugin');
  const pinned: PluginManifest = { ...manifest, digest: check.digest };
  return host.start(pinned, input.startOptions);
}

/**
 * Revoke an approved plugin (local human only, DW-022): stops the running
 * instance through the host when one is registered, marks the registry
 * row revoked and remembers the digest revocation permanently, sets the
 * intake status `revoked`, and records `plugin.revoked` with name,
 * digest, revoker and time. The plugin is never started again.
 */
export async function revokePlugin(
  store: Store,
  host: PluginHost,
  input: RevokePluginInput,
): Promise<PluginRevocation> {
  requireHumanPrincipal(input.principal);
  const row = requirePluginIntake(store, input.intakeId, 'revokePlugin');
  const manifest = readLandedManifest(row.quarantinePath, 'revokePlugin');
  const digest = row.treeDigest;
  if (digest === null) {
    throw new PluginIntakeError('NOT_INSPECTED', `revokePlugin: intake ${input.intakeId} has not been inspected`);
  }
  const at = input.at ?? Date.now();
  const stopped = await host.stopPlugin(manifest.name);
  store.withTransaction(() => {
    const entry = store.getSkillRegistryEntry(manifest.name, digest);
    if (entry !== null) {
      store.revokeSkillRegistryEntry(manifest.name, digest);
    }
    store.updateSkillStatus(input.intakeId, PLUGIN_STATUS_REVOKED);
    store.appendEvent({
      kind: `${PLUGIN_EVENT_PREFIX}revoked`,
      actor: input.principal.id,
      payload: { name: manifest.name, digest, revoker: input.principal.id, at },
    });
  });
  return {
    intakeId: input.intakeId,
    name: manifest.name,
    digest,
    revoker: input.principal.id,
    status: PLUGIN_STATUS_REVOKED,
    stopped,
  };
}
