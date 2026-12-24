// `devweft doctor` (ADR-032, ADR-023, ADR-035; deferred M1-03a/M1-05
// rendering). Runs with no server: renders the platform report (paths,
// warnings, registered checks, outbound destinations), the sandbox levels
// with honest reasons, and — only with `--bundle` — lists contents first
// then writes redacted local copies. Never modifies settings unless the
// user asked for a bundle; never uploads anything.

import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Platform } from '../platform/index.ts';
import { checkStore } from '../store/index.ts';
import type { DataRoots, OwnerOnlyDirCheck } from '../platform/index.ts';
import { createSandboxBackend, platformTier } from '../sandbox/index.ts';
import { agentManagerDefinition, opencodeDefinition, resolveAgentHomeFolders, resolveAgentLaunchPaths, resolveAgentProtectedPaths, resolveTokenEconomizerBinds, suggestToolchainPaths } from '../execution/index.ts';
import type { AgentCliDefinition } from '../execution/index.ts';
import { homedir } from 'node:os';
import { createRedactor } from '../log/index.ts';
import { loadConfig } from '../config/index.ts';
import { checkOwnerOnlyFile, loadReviewedOverlay } from '../models/index.ts';
import { registerSessionsDoctorCheck } from '../sessions/index.ts';
import { sanitize, jsonLine } from './render.ts';
import { LoopbackClient, EXIT_OK, EXIT_FAILURE } from './client.ts';
import type { CliIo } from './index.ts';

export interface DoctorOptions {
  roots: DataRoots;
  home?: string | undefined;
  bundle: boolean;
  json: boolean;
  cwd: string;
  /**
   * M7-03 (ADR-027): the serve-time remote allowlist as seen by this
   * invocation (`--remote-host` / `DEVWEFT_REMOTE_HOSTS`), used only when
   * the controller API is unreachable. Absent ⇒ remote mode off.
   */
  remoteHosts?: readonly string[];
}

interface RemoteDoctorInfo {
  enabled: boolean;
  allowedHosts: string[];
  sessions: Array<{ idHash: string; createdAt: number; expiresAt: number }>;
  /** 'controller' = authoritative API state; 'configured' = this invocation's flag/env. */
  source: 'controller' | 'configured';
}

/**
 * Remote-access status for doctor (M7-03, ADR-027): the controller API is
 * authoritative when reachable (mode, hosts, active hashed sessions);
 * otherwise doctor honestly reports this invocation's own flag/env
 * allowlist with no sessions (never opens the store — ADR-017). A failure
 * here never changes doctor's exit code.
 */
async function remoteDoctorInfo(roots: DataRoots, configuredHosts: readonly string[]): Promise<RemoteDoctorInfo> {
  try {
    const connected = await LoopbackClient.connect({ roots });
    if (connected.ok) {
      const res = await connected.value.request<{
        enabled?: unknown;
        allowedHosts?: unknown;
        sessions?: unknown;
      }>('GET', '/v1/remote/access');
      if (res.ok) {
        const sessionsRaw = Array.isArray(res.value.sessions) ? res.value.sessions : [];
        return {
          enabled: res.value.enabled === true,
          allowedHosts: Array.isArray(res.value.allowedHosts)
            ? res.value.allowedHosts.filter((h): h is string => typeof h === 'string')
            : [],
          sessions: sessionsRaw
            .filter((s): s is { idHash: string; createdAt: number; expiresAt: number } =>
              typeof s === 'object' && s !== null &&
              typeof (s as { idHash?: unknown }).idHash === 'string' &&
              typeof (s as { createdAt?: unknown }).createdAt === 'number' &&
              typeof (s as { expiresAt?: unknown }).expiresAt === 'number')
            .map((s) => ({ idHash: s.idHash, createdAt: s.createdAt, expiresAt: s.expiresAt })),
          source: 'controller',
        };
      }
    }
  } catch {
    // Fall through to the configured view below.
  }
  return {
    enabled: configuredHosts.length > 0,
    allowedHosts: [...configuredHosts],
    sessions: [],
    source: 'configured',
  };
}

interface DoctorProfileInfo {
  appliedProfileId: string;
  packs: number;
  installedBytes: number;
  downloads: number;
  baseline: string;
  source: 'controller' | 'unavailable';
}

/** R-Q05 doctor view: applied profile and measured data from the controller; read-only, no network. */
async function profileDoctorInfo(roots: DataRoots): Promise<DoctorProfileInfo> {
  try {
    const connected = await LoopbackClient.connect({ roots });
    if (connected.ok) {
      const res = await connected.value.request<{
        totals?: { packs?: unknown; installedBytes?: unknown };
        profileStorage?: { appliedProfileId?: unknown };
      }>('GET', '/v1/packs');
      if (res.ok && typeof res.value === 'object' && res.value !== null) {
        const totals = res.value.totals ?? {};
        const storage = res.value.profileStorage ?? {};
        const applied = typeof storage.appliedProfileId === 'string' ? storage.appliedProfileId : 'essential';
        return {
          appliedProfileId: applied,
          packs: typeof totals.packs === 'number' ? totals.packs : 0,
          installedBytes: typeof totals.installedBytes === 'number' ? totals.installedBytes : 0,
          downloads: 0,
          baseline: 'unverified',
          source: 'controller',
        };
      }
    }
  } catch {
    // Fall through to the unavailable view below.
  }
  return { appliedProfileId: 'unknown', packs: 0, installedBytes: 0, downloads: 0, baseline: 'unverified', source: 'unavailable' };
}

interface DoctorRecoveryInfo {
  status: 'ok' | 'warn' | 'fail';
  detail: string;
  snapshots: number;
  newestVerified: string | null;
}

/**
 * Store recovery view for doctor: read-only health and the pre-migration
 * snapshots beside the store. A missing store is not a failure (doctor runs
 * on a fresh install); a damaged store is. Never writes.
 */
function recoveryDoctorInfo(roots: DataRoots): DoctorRecoveryInfo {
  const storeFile = join(roots.data, 'devweft.db');
  if (!existsSync(storeFile)) {
    return { status: 'warn', detail: 'no store yet (created on first run)', snapshots: 0, newestVerified: null };
  }
  try {
    const report = checkStore(storeFile, { evidenceDir: join(roots.data, 'evidence') });
    const newest = report.snapshots.find((s) => s.verified) ?? null;
    const detail =
      report.problems.length > 0
        ? report.problems.join('; ')
        : `schema v${report.schemaVersion}, ${report.snapshots.length} snapshot(s)`;
    return {
      status: report.ok ? 'ok' : 'fail',
      detail,
      snapshots: report.snapshots.length,
      newestVerified: newest ? newest.file : null,
    };
  } catch (err) {
    return { status: 'fail', detail: err instanceof Error ? err.message : String(err), snapshots: 0, newestVerified: null };
  }
}

interface OverlayDoctorInfo {
  status: 'ok' | 'warn' | 'fail';
  detail: string;
  entries?: string[];
  unmatched?: string[];
  refusedReason?: string;
}

/** Injectable seams for the doctor owner-only verdicts (Windows ACL, M8-02). */
export interface DoctorAclOptions {
  /** Containing-directory ACL check; defaults to the platform check. */
  aclCheck?: OwnerOnlyDirCheck | undefined;
  /** Node platform string; defaults to process.platform. */
  platform?: string | undefined;
}

/** M1-14: user-level reviewed overlay file status for doctor. Read-only. */
export function overlayDoctorInfo(configRoot: string, options?: DoctorAclOptions): OverlayDoctorInfo {
  const path = join(configRoot, 'reviewed-overlay.json');
  if (!existsSync(path)) {
    return { status: 'ok', detail: 'no overlay file (no reviewed candidates)' };
  }
  const result = loadReviewedOverlay(path);
  if (result.refused) {
    return {
      status: 'fail',
      detail: `overlay refused: ${result.refused.reason} (${result.refused.detail ?? 'no detail'})`,
      refusedReason: result.refused.reason,
    };
  }
  let allowed: string[] = [];
  try {
    allowed = loadConfig({ userFile: join(configRoot, 'config.json') }).get('allowedRunners') as string[];
  } catch {
    // Doctor still lists the loaded entries; unmatched computation is best effort.
  }
  const allowedSet = new Set(allowed);
  const entries: string[] = [];
  const unmatched: string[] = [];
  for (const entry of result.entries) {
    const key = `${entry.provider}/${entry.model}`;
    entries.push(`${key} (${entry.reviewedBy}, ${entry.reviewedAt})`);
    if (!allowedSet.has(key)) unmatched.push(key);
  }
  if ((options?.platform ?? process.platform) === 'win32') {
    const check = options?.aclCheck;
    const fileAcl = (check ?? Platform.ownerOnlyPathCheck)(path);
    if (!fileAcl.ok) {
      return {
        status: 'warn',
        detail: `overlay file ${path} is not owner-only: ${fileAcl.problems.join('; ')}`,
        entries,
        unmatched,
      };
    }
    const acl = (options?.aclCheck ?? Platform.ownerOnlyDirCheck)(configRoot);
    if (!acl.ok) {
      return {
        status: 'warn',
        detail: `overlay loaded but ${configRoot} is not owner-only: ${acl.problems.join('; ')}`,
        entries,
        unmatched,
      };
    }
  }
  return { status: 'ok', detail: `loaded ${result.entries.length} reviewed overlay entr${result.entries.length === 1 ? 'y' : 'ies'}`, entries, unmatched };
}

interface GatewayTokenDoctorInfo {
  status: 'ok' | 'warn' | 'fail';
  detail: string;
  configured: boolean;
  present: boolean;
  refusedReason?: string;
  fallbackWarning?: string;
}

/**
 * Gateway token status for doctor (M2-08a task 1.4, ADR-021 §4): reports
 * whether a `gateway-token` file exists, whether it was refused, and the
 * fallback warning. The token value itself is never read here and never
 * printed; on Windows the verdict comes from the file's own ACL and its
 * containing root's ACL (both owner-only ⇒ protected, otherwise doctor
 * warns precisely).
 */
export function gatewayTokenDoctorInfo(configRoot: string, options?: DoctorAclOptions): GatewayTokenDoctorInfo {
  const path = join(configRoot, 'gateway-token');
  if (!existsSync(path)) {
    return { status: 'ok', detail: 'no gateway token file (no gateway configured)', configured: false, present: false };
  }
  const check = checkOwnerOnlyFile(path, undefined, { aclCheck: options?.aclCheck, platform: options?.platform });
  if ('absent' in check) {
    return { status: 'ok', detail: 'no gateway token file (no gateway configured)', configured: false, present: false };
  }
  const fallbackWarning = 'gateway token is a file fallback; OS keychain storage is future work';
  if (!check.ok) {
    return {
      status: 'warn',
      detail: `gateway token refused: ${check.reason} (${check.detail})`,
      configured: true,
      present: true,
      refusedReason: check.reason,
      ...(fallbackWarning ? { fallbackWarning } : {}),
    };
  }
  if ((options?.platform ?? process.platform) === 'win32') {
    return {
      status: 'ok',
      detail: 'gateway token present (owner-only file and directory)',
      configured: true,
      present: true,
      fallbackWarning,
    };
  }
  return {
    status: 'ok',
    detail: 'gateway token present (owner-only file)',
    configured: true,
    present: true,
    fallbackWarning,
  };
}

/**
 * Agent paths L1 will expose, by name (M8-06, #80; ADR-022). Read-only
 * home folders and read-only launch binds (agent executable directory,
 * MCP runtime directory, program tree) plus the writable declared
 * sign-in/data folders. Resolved for this host; missing folders are
 * omitted by the resolver. Names only — doctor never reads contents.
 */
function agentPathsL1Info(env: Record<string, string | undefined>, home: string | undefined): Array<{ definitionId: string; readOnly: string[]; writable: string[]; protected: string[] }> {
  const definitions: AgentCliDefinition[] = [opencodeDefinition(), agentManagerDefinition()];
  return definitions.map((def) => {
    const folders = resolveAgentHomeFolders(def, home === undefined ? { env } : { env, home });
    const launch = resolveAgentLaunchPaths(def, home === undefined ? { pathEnv: env.PATH ?? '' } : { pathEnv: env.PATH ?? '', home });
    const readOnly = [...new Set([...folders.readOnlyPaths, ...launch.readOnlyPaths])];
    // M10-06 (#92, ADR-042): protected executable subpaths the sandbox
    // keeps read-only inside the writable folders (existing paths only).
    const protectedPaths = resolveAgentProtectedPaths(def, home === undefined ? { env } : { env, home });
    return { definitionId: def.id, readOnly, writable: folders.writablePaths, protected: protectedPaths };
  });
}

/**
 * TokenEconomizer binds doctor reports (M10-01, ADR-042): exactly what
 * `resolveTokenEconomizerBinds` will bind at L1/L2 — the state folder
 * read-only when present (it holds host-executed code), the OpenCode plugin folder read-only when
 * its symlink exists. Names only; nothing is created or read.
 */
function tokenEconomizerBindsInfo(env: Record<string, string | undefined>, home: string | undefined): { readOnly: string[]; writable: string[] } {
  const binds = resolveTokenEconomizerBinds(home === undefined ? { env } : { env, home });
  return { readOnly: binds.readOnlyPaths, writable: binds.writablePaths };
}

function repositoryPath(cwd: string): string | undefined {
  // The platform doctor warns about WSL2/network paths for repositories;
  // the CLI passes the invocation directory when it looks like a repo root.
  return existsSync(join(cwd, '.git')) ? cwd : undefined;
}

/** ORC-11: the one fix for a fresh install with no runner. */
export const RUNNER_FIX = `devweft config set allowedRunners '["devweft/auto","devweft/coding"]' (the built-in free router), or devweft recipe apply omniroute-gateway --confirm-overlay`;

/**
 * ORC-11: does any runner exist for the scheduler? A fresh install has an
 * empty `allowedRunners`, so every task waits silently; doctor says so and
 * names the fix. Never changes doctor's exit code (it is a warning).
 */
export function runnerDoctorInfo(configRoot: string): { status: 'ok' | 'warn'; detail: string; allowedRunners: string[] } {
  let allowed: string[] = [];
  try {
    const value = loadConfig({ userFile: join(configRoot, 'config.json') }).get('allowedRunners');
    if (Array.isArray(value)) allowed = value.filter((v): v is string => typeof v === 'string');
  } catch { /* unreadable config is reported elsewhere */ }
  if (allowed.length === 0) {
    return { status: 'warn', detail: `no runner configured: tasks will wait at ready and nothing runs. Fix: ${RUNNER_FIX}`, allowedRunners: [] };
  }
  return { status: 'ok', detail: `${allowed.length} runner(s) allowed: ${allowed.join(', ')}`, allowedRunners: allowed };
}

export async function runDoctor(options: DoctorOptions, io: CliIo): Promise<number> {
  const extraPaths = repositoryPath(options.cwd) ? [options.cwd] : [];
  registerSessionsDoctorCheck((check) => Platform.registerDoctorCheck(check));
  const report = Platform.doctor({ env: process.env, home: options.home, extraPaths });

  if (!report.supported) {
    const message = report.refusal ?? 'unsupported platform';
    if (options.json) {
      io.stderr(`${jsonLine({ error: { code: 'unsupported-platform', message } })}\n`);
    } else {
      io.stdout(`devweft doctor\n\nUnsupported platform\n  ${sanitize(message)}\n`);
      io.stdout(`\nResolved paths:\n  config: ${report.paths.config}\n  data:   ${report.paths.data}\n  logs:   ${report.paths.logs}\n  cache:  ${report.paths.cache}\n`);
    }
    return EXIT_FAILURE;
  }

  const backend = createSandboxBackend();
  const levels = await backend.levels().catch(() => [] as Awaited<ReturnType<typeof backend.levels>>);

  let exitCode = EXIT_OK;
  const overlay = overlayDoctorInfo(options.roots.config);
  const gatewayToken = gatewayTokenDoctorInfo(options.roots.config);
  const remoteAccess = await remoteDoctorInfo(options.roots, options.remoteHosts ?? []);
  const profileInfo = await profileDoctorInfo(options.roots);
  const recoveryInfo = recoveryDoctorInfo(options.roots);
  const runners = runnerDoctorInfo(options.roots.config);
  const hasFail =
    report.checks.some((c) => c.status === 'fail') || overlay.status === 'fail' || recoveryInfo.status === 'fail';
  if (hasFail) exitCode = EXIT_FAILURE;

  if (options.json) {
    io.stdout(jsonLine({
      supported: true,
      paths: report.paths,
      warnings: report.warnings,
      checks: report.checks,
      sandboxLevels: levels.map((l) => ({ level: l.level, available: l.available, label: l.label, ...(l.reason ? { reason: l.reason } : {}) })),
      agentPathsL1: agentPathsL1Info(process.env, options.home),
      tokenEconomizerBinds: tokenEconomizerBindsInfo(process.env, options.home),
      platformTier: platformTier(process.platform),
      outboundDestinations: report.outboundDestinations,
      reviewedOverlay: {
        status: overlay.status,
        detail: overlay.detail,
        ...(overlay.entries ? { entries: overlay.entries } : {}),
        ...(overlay.unmatched ? { unmatched: overlay.unmatched } : {}),
        ...(overlay.refusedReason ? { refused: { reason: overlay.refusedReason } } : {}),
      },
      gatewayToken: {
        status: gatewayToken.status,
        detail: gatewayToken.detail,
        configured: gatewayToken.configured,
        ...(gatewayToken.refusedReason ? { refused: { reason: gatewayToken.refusedReason } } : {}),
        ...(gatewayToken.fallbackWarning ? { fallbackWarning: gatewayToken.fallbackWarning } : {}),
      },
      remoteAccess: {
        enabled: remoteAccess.enabled,
        allowedHosts: remoteAccess.allowedHosts,
        sessions: remoteAccess.sessions,
        source: remoteAccess.source,
      },
      installProfile: profileInfo,
      recovery: recoveryInfo,
      runners,
    }) + '\n');
  } else {
    io.stdout('devweft doctor\n');
    io.stdout('\nPaths:\n');
    io.stdout(`  config: ${report.paths.config}\n`);
    io.stdout(`  data:   ${report.paths.data}\n`);
    io.stdout(`  logs:   ${report.paths.logs}\n`);
    io.stdout(`  cache:  ${report.paths.cache}\n`);
    if (report.warnings.length > 0) {
      io.stdout('\nWarnings:\n');
      for (const w of report.warnings) io.stdout(`  warning: ${sanitize(w)}\n`);
    }
    io.stdout('\nChecks:\n');
    if (report.checks.length === 0) io.stdout('  (none registered)\n');
    for (const check of report.checks) {
      io.stdout(`  ${check.id}: ${check.status} — ${sanitize(check.detail)}\n`);
    }
    io.stdout('\nRunners:\n');
    io.stdout(`  runners: ${runners.status} — ${sanitize(runners.detail)}\n`);
    io.stdout('\nRecovery:\n');
    io.stdout(`  store: ${recoveryInfo.status} — ${sanitize(recoveryInfo.detail)}\n`);
    if (recoveryInfo.newestVerified !== null) io.stdout(`  newest verified snapshot: ${sanitize(recoveryInfo.newestVerified)}\n`);
    io.stdout('\nReviewed overlay:\n');
    io.stdout(`  reviewed-overlay: ${overlay.status} — ${sanitize(overlay.detail)}\n`);
    for (const line of overlay.entries ?? []) io.stdout(`  entry: ${sanitize(line)}\n`);
    for (const key of overlay.unmatched ?? []) io.stdout(`  unmatched: ${sanitize(key)}\n`);
    io.stdout('\nGateway:\n');
    io.stdout(`  gateway-token: ${gatewayToken.status} — ${sanitize(gatewayToken.detail)}\n`);
    if (gatewayToken.fallbackWarning) io.stdout(`  warning: ${sanitize(gatewayToken.fallbackWarning)}\n`);
    io.stdout('\nRemote access:\n');
    if (!remoteAccess.enabled) {
      io.stdout('  remote-access: off\n');
    } else {
      io.stdout(`  remote-access: on (hosts: ${remoteAccess.allowedHosts.map((h) => sanitize(h)).join(', ') || '(none)'})\n`);
      if (remoteAccess.source === 'controller') {
        if (remoteAccess.sessions.length === 0) {
          io.stdout('  sessions: (none)\n');
        } else {
          io.stdout('  sessions:\n');
          for (const s of remoteAccess.sessions) {
            io.stdout(`    ${sanitize(s.idHash)} (created ${new Date(s.createdAt).toISOString()}, expires ${new Date(s.expiresAt).toISOString()})\n`);
          }
        }
      } else {
        io.stdout('  sessions: unknown (controller unreachable; showing this invocation\'s --remote-host / DEVWEFT_REMOTE_HOSTS)\n');
      }
    }
    io.stdout('\nInstall profile:\n');
    io.stdout(`  applied: ${sanitize(profileInfo.appliedProfileId)}  packs: ${profileInfo.packs}  installed pack bytes: ${profileInfo.installedBytes}  downloads: ${profileInfo.downloads}  baseline: ${sanitize(profileInfo.baseline)}\n`);
    io.stdout('  budget: no per-profile budget is set (OA-34 report-only)\n');
    io.stdout('\nSandbox levels:\n');
    io.stdout(`  tier: ${sanitize(platformTier(process.platform))} (${sanitize(process.platform)})\n`);
    for (const level of levels) {
      const state = level.available ? 'available' : `unavailable${level.reason ? `: ${level.reason}` : ''}`;
      io.stdout(`  ${level.label}: ${sanitize(state)}\n`);
    }
    // M8-06 (#80): name the home paths L1 will expose for each shipped
    // agent definition (ADR-022: the account's sign-in folder writable
    // at L1; the agent executable, MCP runtime and program tree
    // read-only). Nothing else under home is ever exposed.
    io.stdout('  agent paths (L1):\n');
    for (const agent of agentPathsL1Info(process.env, options.home)) {
      io.stdout(`    ${sanitize(agent.definitionId)}:\n`);
      for (const p of agent.readOnly) io.stdout(`      read-only: ${sanitize(p)}\n`);
      for (const p of agent.writable) io.stdout(`      writable:  ${sanitize(p)}\n`);
      // M10-06 (#92, ADR-042): protected executable subpaths stay read-only.
      for (const p of agent.protected) io.stdout(`      protected: ${sanitize(p)}\n`);
      if (agent.readOnly.length === 0 && agent.writable.length === 0 && agent.protected.length === 0) io.stdout('      (none on this host)\n');
    }
    // M10-01 (ADR-042): TokenEconomizer binds at L1/L2 — state folder
    // read-write when present, OpenCode plugin folder read-only when
    // its symlink exists. Absent paths change nothing.
    const teInfo = tokenEconomizerBindsInfo(process.env, options.home);
    io.stdout('    tokeneconomizer:\n');
    for (const p of teInfo.readOnly) io.stdout(`      read-only: ${sanitize(p)}\n`);
    for (const p of teInfo.writable) io.stdout(`      writable:  ${sanitize(p)}\n`);
    if (teInfo.readOnly.length === 0 && teInfo.writable.length === 0) io.stdout('      (none on this host)\n');
    // R-L03: project tools installed under home are hidden unless the owner lists them.
    let toolchain: string[] = [];
    try {
      toolchain = loadConfig({ userFile: join(options.roots.config, 'config.json') }).get('sandboxToolchainPaths') as string[];
    } catch {
      // An unreadable config is reported elsewhere; suggestions still help.
    }
    const suggested = suggestToolchainPaths({ home: options.home ?? homedir(), pathEnv: process.env.PATH ?? '', configured: toolchain });
    io.stdout('  toolchain (L1/L2):\n');
    for (const p of toolchain) io.stdout(`      read-only: ${sanitize(p)}\n`);
    for (const p of suggested) io.stdout(`      suggest:   ${sanitize(p)}\n`);
    if (suggested.length > 0) {
      io.stdout(`      agents cannot run these tools until you expose them: devweft config set sandboxToolchainPaths '${sanitize(JSON.stringify([...toolchain, ...suggested]))}'\n`);
    }
    if (toolchain.length === 0 && suggested.length === 0) io.stdout('      (none needed on this host)\n');
    io.stdout('  prerequisites:\n');
    if (process.platform === 'linux') {
      io.stdout('    bwrap (L1), systemd-run or prlimit (limits)\n');
    } else if (process.platform === 'darwin') {
      io.stdout('    sandbox-exec (L1 Seatbelt)\n');
    } else if (process.platform === 'win32') {
      io.stdout('    taskkill (L0 whole-tree kill)\n');
    } else {
      io.stdout(`    (none known for ${sanitize(process.platform)})\n`);
    }
    io.stdout('\nOutbound destinations:\n');
    if (report.outboundDestinations.length === 0) io.stdout('  (none configured)\n');
    for (const dest of report.outboundDestinations) io.stdout(`  ${sanitize(dest)}\n`);
  }

  if (options.bundle && !options.json) {
    const code = await writeBundle(options.roots, io);
    if (code !== EXIT_OK) return code;
  } else if (options.bundle && options.json) {
    const code = await writeBundle(options.roots, io, true);
    if (code !== EXIT_OK) return code;
  }

  return exitCode;
}

async function writeBundle(roots: DataRoots, io: CliIo, json = false): Promise<number> {
  const redactor = createRedactor();
  const tokenPath = join(roots.config, 'api-token');
  if (existsSync(tokenPath)) {
    try { redactor.registerSecret(readFileSync(tokenPath, 'utf8').trim()); } catch { /* best effort */ }
  }
  const bundleRoot = join(roots.data, 'support-bundle');
  const included: Array<{ source: string; dest: string }> = [];

  const logFiles: string[] = [];
  const ctrlLog = join(roots.logs, 'controller.jsonl');
  if (existsSync(ctrlLog)) logFiles.push(ctrlLog);
  const tasksRoot = join(roots.logs, 'tasks');
  if (existsSync(tasksRoot)) {
    for (const task of readdirSync(tasksRoot)) {
      const dir = join(tasksRoot, task);
      try {
        if (!statSync(dir).isDirectory()) continue;
        for (const f of readdirSync(dir)) {
          if (f.endsWith('.log')) logFiles.push(join(dir, f));
        }
      } catch { /* unreadable task dir: skip */ }
    }
  }
  for (const file of logFiles) {
    const rel = file.slice(roots.logs.length).replace(/^[/\\]/, '');
    included.push({ source: file, dest: join(bundleRoot, 'logs', rel) });
  }
  const configFile = join(roots.config, 'config.json');
  if (existsSync(configFile)) {
    included.push({ source: configFile, dest: join(bundleRoot, 'config', 'config.json') });
  }

  // List first (living scenario), then write.
  if (json) {
    io.stdout(jsonLine({ bundle: { files: included.map((i) => i.source) } }) + '\n');
  } else {
    io.stdout('\nSupport bundle contents:\n');
    for (const item of included) io.stdout(`  ${item.source}\n`);
    if (included.length === 0) io.stdout('  (no log or config files found)\n');
  }

  for (const item of included) {
    mkdirSync(join(item.dest, '..'), { recursive: true });
    const raw = readFileSync(item.source, 'utf8');
    writeFileSync(item.dest, redactor.redact(raw), { mode: 0o600 });
  }
  mkdirSync(bundleRoot, { recursive: true });
  if (!json) io.stdout(`wrote support bundle to ${bundleRoot} (${included.length} file(s))\n`);
  return EXIT_OK;
}
