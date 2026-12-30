// SandboxBackend port (ADR-022, ADR-023, ADR-038). This module is the only place in
// M1-05 that spawns processes. Levels: L0 (reduced isolation, all OSes), L1 (bubblewrap
// on Linux, Seatbelt on macOS), L2 (sealed: offline and read-only). Level detection
// is probed honestly; an unavailable level never falls back silently — the handle
// exits `sandbox-unavailable`.
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { existsSync, lstatSync, realpathSync } from 'node:fs';
import { arch as hostArch, homedir, release as hostRelease } from 'node:os';
import { isAbsolute, join, resolve } from 'node:path';

export type SandboxLevel = 'L0' | 'L1' | 'L2';

/** One cross-path read-only file bind (R-M02, #113): existing host file
 * `source`, bind-mounted read-only onto the sandbox path `target`. */
export interface ReadOnlyFileBind {
  source: string;
  target: string;
}

export interface SandboxLimits {
  tasksMax?: number;
  memoryMaxBytes?: number;
  cpuSeconds?: number;
}

export interface SandboxSpec {
  command: string;
  args?: string[];
  cwd?: string | undefined;
  writablePaths?: string[] | undefined;
  readOnlyPaths?: string[] | undefined;
  /**
   * Agent-CLI paths L1 (only) exposes read-only (M8-06, #80): the
   * resolved agent executable's directory, the MCP launch runtime
   * directory, the DevWeft program tree, and the definition's declared
   * read-only home folders. Never applied at L2 (sealed: no home) or
   * L0 (advisory mounts). Under home only — the sandbox binds them
   * after the home mask so they stay visible above the hidden home.
   */
  agentReadOnlyPaths?: string[] | undefined;
  /**
   * Writable declared home folders (sign-in/data/state/cache) L1
   * exposes writable (M8-06, ADR-022). Never applied at L2 or L0.
   */
  agentWritablePaths?: string[] | undefined;
  /**
   * Protected executable subpaths inside writable folders (M10-06,
   * #92; ADR-042): host-executed code a sandboxed worker must never
   * write. Applies at L1 and sealed L2 (never the L1-only agent
   * fields), after every writable bind/rule, so no later rule can
   * re-expose them. F1/F2 corrections: at L1/L2 every listed path must
   * already exist as a real, non-symlink directory owned by the current
   * uid (the execution adapter creates absent ones before launch) —
   * otherwise the run refuses fail-closed (`sandbox-unavailable`)
   * instead of launching leaving the path unprotected or following a
   * swappable link. On win32 L0 the list stays advisory.
   */
  protectedPaths?: string[] | undefined;
  /**
   * Cross-path read-only file binds (R-M02, #113; ADR-022, ADR-042):
   * `source` (a host file) bound read-only onto `target` (a different
   * path inside the sandbox) — how the host `auth.json` stays readable
   * inside the private per-attempt data dir without ever being writable.
   * Every mount list above is same-path (source == target); this is the
   * one cross-path bind. Applies at L1 and sealed L2 (never the L1-only
   * agent fields), after every writable bind/rule, so no later rule can
   * re-expose the target writable. Fail-closed like
   * `protectedPaths`: source and target must each exist as a real
   * regular file — never a symlink — and differ, or the run refuses.
   * On win32 L0 the list stays advisory.
   */
  readOnlyFileBinds?: ReadOnlyFileBind[] | undefined;
  network?: boolean | undefined;
  env?: Record<string, string> | undefined;
  limits?: SandboxLimits | undefined;
}

export type SandboxExitReason = 'completed' | 'crashed' | 'killed' | 'limit' | 'sandbox-unavailable';

export interface SandboxExit {
  code: number | null;
  signal: NodeJS.Signals | null;
  reason: SandboxExitReason;
}

export interface LevelInfo {
  level: SandboxLevel;
  available: boolean;
  reason?: string;
  label: string;
}

export interface SandboxHandle {
  /** Spawned process id; undefined when no process started (`sandbox-unavailable`). */
  pid?: number | undefined;
  level: SandboxLevel;
  label: string;
  stdout: NodeJS.ReadableStream | null;
  stderr: NodeJS.ReadableStream | null;
  stdin: NodeJS.WritableStream | null;
  exit: Promise<SandboxExit>;
  /** Kills the whole process tree; idempotent, resolves when the tree is gone. */
  stop(): Promise<void>;
  detail: string;
}

export interface SandboxBackend {
  levels(): Promise<LevelInfo[]>;
  run(spec: SandboxSpec, level: SandboxLevel): Promise<SandboxHandle>;
}

export interface SandboxProbeResult {
  ok: boolean;
  detail?: string;
}

export interface SandboxFactoryOptions {
  platform?: NodeJS.Platform;
  /** OS release string (os.release()); default: host release. */
  release?: string;
  /** Host arch string (os.arch()); default: host arch. */
  arch?: string;
  /** Resolve an absolute path for `name`; default: fixed system paths. */
  which?: (name: string) => string | null;
  /** Run the bwrap liveness trial; default: real `bwrap … true` spawn. */
  bwrapTrial?: (bwrapPath: string) => SandboxProbeResult;
  /** Run the Seatbelt liveness trial; default: real `sandbox-exec … true` spawn. */
  seatbeltTrial?: (sandboxExecPath: string) => SandboxProbeResult;
  /**
   * Whole-tree kill on Windows (M6-05): runs `taskkill /PID <pid> /T /F` via
   * node:child_process. Default: real taskkill spawn. Return true when the
   * tree was signalled.
   */
  treeKill?: (file: string, args: string[]) => boolean;
  /** Whether `systemd-run --user --scope` is usable without root; default: probed. */
  systemdScope?: () => boolean;
  /** Whether `prlimit` exists on this host; default: probed. */
  prlimitAvailable?: () => boolean;
}

export const REDUCED_ISOLATION_LABEL = 'reduced isolation';

/** Absolute Seatbelt launcher path; never resolved via PATH (mirrors the bwrap rule). */
export const SANDBOX_EXEC_PATH = '/usr/bin/sandbox-exec';

/**
 * Fail-closed validation for one protected executable subpath
 * (M10-06 correction F1/F2, #92; ADR-042). Returns a refusal reason, or
 * null when the path is usable: it must exist (F1 — the execution
 * adapter creates absent dirs before launch; a missing path here means
 * the caller skipped that step, so the run must refuse rather than
 * launch with the path unprotected) and be a real directory — never a
 * symlink (F2: the link sits in the writable parent where the agent can
 * unlink and replace it; Seatbelt deny rules keyed on the resolved
 * target are bypassed the same way) — owned by the current uid.
 * `lstatSync` only: `existsSync`/`realpathSync` follow links.
 */
function protectedPathRefusal(absPath: string): string | null {
  let st: ReturnType<typeof lstatSync>;
  try {
    st = lstatSync(absPath);
  } catch {
    return `protected executable path ${absPath} does not exist; refusing to launch unprotected (fail closed)`;
  }
  if (st.isSymbolicLink()) {
    return `protected executable path ${absPath} is a symlink; refusing to launch (fail closed)`;
  }
  if (!st.isDirectory()) {
    return `protected executable path ${absPath} is not a directory; refusing to launch (fail closed)`;
  }
  const uid = typeof process.getuid === 'function' ? process.getuid() : undefined;
  if (uid !== undefined && st.uid !== uid) {
    return `protected executable path ${absPath} is not owned by the current user; refusing to launch (fail closed)`;
  }
  return null;
}

/** First refusal reason among `paths` (made absolute against `base`), or null. */
function firstProtectedRefusal(paths: readonly string[] | undefined, base: string): string | null {
  for (const p of paths ?? []) {
    const abs = isAbsolute(p) ? p : resolve(base, p);
    const reason = protectedPathRefusal(abs);
    if (reason !== null) return reason;
  }
  return null;
}

/** Fail-closed validation for one cross-path read-only file bind (R-M02,
 * #113): source and target must each exist (lstat) as a real regular
 * file — never a symlink (the link would let the agent swap the target
 * path) — and differ. Returns a refusal reason, or null when usable. */
function readOnlyFileBindRefusal(bind: ReadOnlyFileBind, base: string): string | null {
  const source = isAbsolute(bind.source) ? bind.source : resolve(base, bind.source);
  const target = isAbsolute(bind.target) ? bind.target : resolve(base, bind.target);
  if (source === target) return `read-only file bind ${source} -> ${target} has identical source and target; refusing to launch (fail closed)`;
  for (const [role, p] of [['source', source], ['target', target]] as const) {
    let st: ReturnType<typeof lstatSync>;
    try {
      st = lstatSync(p);
    } catch {
      return `read-only file bind ${role} ${p} does not exist; refusing to launch (fail closed)`;
    }
    if (st.isSymbolicLink()) return `read-only file bind ${role} ${p} is a symlink; refusing to launch (fail closed)`;
    if (!st.isFile()) return `read-only file bind ${role} ${p} is not a regular file; refusing to launch (fail closed)`;
  }
  return null;
}

/** First refusal reason among `binds` (made absolute against `base`), or null. */
function firstReadOnlyFileBindRefusal(binds: readonly ReadOnlyFileBind[] | undefined, base: string): string | null {
  for (const b of binds ?? []) {
    const reason = readOnlyFileBindRefusal(b, base);
    if (reason !== null) return reason;
  }
  return null;
}

/** Escape a path for an SBPL string literal: backslash first, then quote. */
export function seatbeltEscape(path: string): string {
  return path.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

/**
 * Resolve a path for the home-covering check: realpath when the path
 * exists (a symlink to home is home), otherwise the lexical path with
 * backslashes folded to `/` and a trailing slash removed.
 */
function resolveForHomeCheck(p: string): string {
  const resolved = existsSync(p) ? realpathSync(p) : p;
  const folded = resolved.replaceAll('\\', '/');
  return folded.length > 1 && folded.endsWith('/') ? folded.slice(0, -1) : folded;
}

/**
 * L2 sealed mounts with one unambiguous interpretation (M8-01
 * follow-up): every listed path is made absolute against the *launch*
 * cwd (`spec.cwd`, or the controller's cwd when unset) and passed
 * through `excludeHomeCoveringMounts`. Both the home check and the
 * policy (bwrap binds, Seatbelt grants) then use the same absolute
 * strings — a relative spelling can never mean one path to the check
 * and another to a child started with a different cwd. All production
 * callers already supply absolute paths, so this changes nothing for
 * them. Pure and exported for the different-cwd policy tests.
 */
export function normalizeSealedMounts(paths: readonly string[] | undefined, launchCwd?: string): string[] {
  if (!paths || paths.length === 0) return [];
  const base = launchCwd !== undefined && launchCwd !== '' ? resolve(launchCwd) : process.cwd();
  const absolute = paths.map((p) => (isAbsolute(p) ? p : resolve(base, p)));
  return excludeHomeCoveringMounts(absolute);
}

/** True when `resolved` is the home directory or one of its ancestors (segment-aware). */
function coversHome(resolved: string, home: string): boolean {
  if (resolved === home) return true;
  const prefix = resolved.endsWith('/') ? resolved : `${resolved}/`;
  return home.startsWith(prefix);
}

/**
 * L2 sealed mount filter (M8-01 follow-up): drop any listed path whose
 * resolved form is the configured host home or one of its ancestors.
 * Such a broad mount would otherwise be bound/granted *after* the
 * default home mask (bwrap `--tmpfs <home>`, Seatbelt deny-default) and
 * re-expose the whole home inside a sealed run. Scoped descendants
 * (checkouts, quarantine dirs under home) and unrelated paths are kept
 * verbatim, in order. Pure and exported so both policy constructors
 * (bwrap argv, Seatbelt profile) and tests share one rule. L1 never
 * calls this — a caller-supplied broad mount at L1 is honoured as before.
 */
export function excludeHomeCoveringMounts(paths: readonly string[] | undefined): string[] {
  if (!paths || paths.length === 0) return [];
  const home = resolveForHomeCheck(homedir());
  return paths.filter((p) => !coversHome(resolveForHomeCheck(p), home));
}

/**
 * Generated deny-default Seatbelt (SBPL) profile for a macOS run.
 * L1 (`sealed` false): writes are allowed only inside `spec.writablePaths`;
 * reads are allowed everywhere the system needs them plus each
 * `spec.readOnlyPaths`; network is allowed unless `spec.network === false`
 * (ADR-022: L1 network is allowed by default).
 * L2 sealed (`sealed` true, M8-01): listed paths (read-only and writable
 * alike) are readable only — the sole `file-write*` allowance is
 * `/dev/null` (process start-up writes); network is never allowed,
 * regardless of `spec.network`; home is never granted (deny-default
 * refuses it, as at L1), and a listed mount that is the home directory
 * or one of its ancestors is excluded after resolution
 * (`normalizeSealedMounts`, resolved against the launch cwd
 * `launchCwd` so a relative spelling has one interpretation) so a
 * broad caller-supplied path cannot re-expose home. The L1 start-up
 * rules are kept unchanged; L1 grants listed mounts as before.
 * Pure and exported so the profile is unit-testable as text on any host.
 */
export function seatbeltProfile(spec: SandboxSpec, sealed = false, launchCwd?: string): string {
  // L2 sealed: listed mounts are made absolute against the launch cwd
  // and home-covering ones excluded, so the check and the grants use
  // the same paths.
  const readOnlyPaths = sealed ? normalizeSealedMounts(spec.readOnlyPaths, launchCwd) : spec.readOnlyPaths;
  const writablePaths = sealed ? normalizeSealedMounts(spec.writablePaths, launchCwd) : spec.writablePaths;
  // M8-06 (#80): agent paths are L1-only. At L2 sealed they are never
  // granted — a sealed run keeps no home at all, declared folders
  // included. At L1 they merge into the ordinary read-only/writable
  // grants below, so exec/map-executable/read/write all cover exactly
  // the declared subpaths and nothing else under home.
  const agentReadOnlyPaths = sealed ? [] : (spec.agentReadOnlyPaths ?? []);
  const agentWritablePaths = sealed ? [] : (spec.agentWritablePaths ?? []);
  // M10-06 (#92, ADR-042): protected executable subpaths (ordinary spec
  // list, applied at L1 and sealed L2). At L2 they resolve against the
  // launch cwd like the other sealed mounts; at L1 they stay verbatim.
  // Home-covering spellings are dropped so the shield can never
  // re-expose home.
  const protectedPaths = sealed
    ? normalizeSealedMounts(spec.protectedPaths, launchCwd)
    : (spec.protectedPaths ?? []);
  // R-M02 (#113): cross-path read-only file binds (host auth.json onto
  // the private data dir). Same-path mount lists cannot express them,
  // so they ride their own list, at L1 and sealed L2 alike. At L2 the
  // target literal rules are inert (nothing is writable there).
  const readOnlyFileBinds = spec.readOnlyFileBinds ?? [];
  const allReadOnly = [...(readOnlyPaths ?? []), ...agentReadOnlyPaths, ...protectedPaths];
  const allWritable = [...(writablePaths ?? []), ...agentWritablePaths];
  const lines: string[] = ['(version 1)', '(deny default)'];
  // System subpaths every process needs to start and exec (architect
  // correction M6-05): reads and execs are granted here and only here,
  // plus the spec's own read-only/writable paths.
  const systemSubpaths = ['/usr', '/bin', '/sbin', '/System', '/Library'];
  // Reads needed for any process to start (system libraries, binaries,
  // devices). Home and other projects are NOT granted: with deny-default,
  // reads outside these system paths and the listed read-only/writable
  // paths are refused, matching the Linux L1 scenario (home hidden).
  for (const sys of systemSubpaths) {
    lines.push(`(allow file-read* (subpath "${sys}"))`);
  }
  // Process start-up on macOS (proven on macos-latest CI, M6-05b): dyld and
  // libc read the root directory entry, system configuration and devices.
  lines.push('(allow file-read* (literal "/"))');
  lines.push('(allow file-read* (subpath "/private/etc"))');
  lines.push('(allow file-read* (subpath "/private/var/db"))');
  lines.push('(allow file-read* (subpath "/dev"))');
  lines.push('(allow file-read* (literal "/dev/null"))');
  lines.push('(allow file-read* (literal "/dev/urandom"))');
  lines.push('(allow file-read* (literal "/dev/random"))');
  for (const r of allReadOnly) {
    lines.push(`(allow file-read* (subpath "${seatbeltEscape(r)}"))`);
  }
  // Writes. L2 sealed: listed paths are read-only and nothing is writable
  // except /dev/null (process start-up writes there). L1: ONLY inside
  // listed writable paths (which are also readable, so the worker can
  // read its own worktree). Either way read-only paths and home get no
  // write allowance — the deny default refuses them.
  if (sealed) {
    for (const w of writablePaths ?? []) {
      lines.push(`(allow file-read* (subpath "${seatbeltEscape(w)}"))`);
    }
    lines.push('(allow file-write* (literal "/dev/null"))');
  } else {
    for (const w of allWritable) {
      lines.push(`(allow file-read* (subpath "${seatbeltEscape(w)}"))`);
      lines.push(`(allow file-write* (subpath "${seatbeltEscape(w)}"))`);
    }
  }
  // M10-06 (#92, ADR-042): protected executable subpaths are shielded
  // AFTER every write allowance above. Seatbelt is last-match-wins, so
  // this deny-write overrides a writable parent grant for the
  // subfolder while leaving the parent writable. Emitted at L1 and
  // sealed L2 alike (one shape); at L2 the only other write is
  // /dev/null, so the deny is inert but harmless.
  for (const p of protectedPaths) {
    lines.push(`(deny file-write* (subpath "${seatbeltEscape(p)}"))`);
  }
  // R-M02 (#113): the read-only file-bind targets are readable and
  // never writable, shielded after every write allowance above (the
  // same last-match-wins shape as the protected shields). `literal`,
  // not `subpath`: a bind is one file, not a tree.
  for (const b of readOnlyFileBinds) {
    lines.push(`(allow file-read* (literal "${seatbeltEscape(b.target)}"))`);
    lines.push(`(deny file-write* (literal "${seatbeltEscape(b.target)}"))`);
  }
  // Exec: the sandboxed command itself (node, git, a shell) must be
  // allowed, otherwise deny-default refuses it. Granted for the system
  // subpaths and each listed path — nothing else.
  for (const sys of systemSubpaths) {
    lines.push(`(allow process-exec* (subpath "${sys}"))`);
  }
  for (const r of allReadOnly) {
    lines.push(`(allow process-exec* (subpath "${seatbeltEscape(r)}"))`);
  }
  for (const w of allWritable) {
    lines.push(`(allow process-exec* (subpath "${seatbeltEscape(w)}"))`);
  }
  // Mapping executables and libraries is checked separately from exec.
  for (const sys of systemSubpaths) {
    lines.push(`(allow file-map-executable (subpath "${sys}"))`);
  }
  for (const p of [...allReadOnly, ...allWritable]) {
    lines.push(`(allow file-map-executable (subpath "${seatbeltEscape(p)}"))`);
  }
  lines.push('(allow process-fork)');
  // Path resolution needs metadata (stat) of parent directories; contents
  // of non-listed paths stay denied.
  lines.push('(allow file-read-metadata)');
  lines.push('(allow sysctl-read)');
  lines.push('(allow mach-lookup)');
  lines.push('(allow iokit-open)');
  lines.push('(allow ipc-posix-shm-read*)');
  // Signals only inside the sandbox: an unrestricted (allow signal) would
  // let the worker signal any of the user's processes.
  lines.push('(allow signal (target same-sandbox))');
  // L2 sealed is always offline, whatever the spec requests.
  if (!sealed && spec.network !== false) lines.push('(allow network*)');
  return lines.join('\n');
}

/**
 * ADR-023 support gate, mirroring `platform/doctor.ts` (which is not
 * exported through the platform port). Returns a refusal reason naming the
 * platform, or undefined when supported. Kept in agreement with the
 * platform gate by the doctor tests.
 */
export function sandboxUnsupportedReason(platform: string, arch: string, release: string): string | undefined {
  if (['ia32', 'arm', 'ppc64', 's390', 's390x'].includes(arch)) {
    return `unsupported platform: ${platform}/${arch} (32-bit and legacy architectures are not supported, ADR-023)`;
  }
  if (platform === 'win32') {
    const major = Number.parseInt(release.split('.')[0] ?? '', 10);
    if (!Number.isNaN(major) && major < 10) {
      return `unsupported platform: Windows release ${release} is below Windows 10 (ADR-023)`;
    }
  }
  if (platform === 'darwin') {
    const [majorRaw, minorRaw] = release.split('.');
    const major = Number.parseInt(majorRaw ?? '', 10);
    const minor = Number.parseInt(minorRaw ?? '', 10);
    if ((!Number.isNaN(major) && major < 22) || (major === 22 && !Number.isNaN(minor) && minor < 6)) {
      return `unsupported platform: macOS (Darwin ${release}) is below macOS 13.5 (ADR-023)`;
    }
  }
  return undefined;
}

/** ADR-023 tier label for a platform (doctor). */
export function platformTier(platform: string): string {
  if (platform === 'linux' || platform === 'darwin') return 'Tier 1';
  if (platform === 'win32') return 'Tier 2';
  return 'Tier 3';
}

const SYSTEM_PATHS = ['/usr/local/bin', '/usr/bin', '/bin', '/usr/sbin', '/sbin'];

function defaultWhich(name: string): string | null {
  if (process.platform === 'win32') {
    // System tools live in %SystemRoot%\System32 as `<name>.exe`; never PATH.
    const root = process.env['SystemRoot'] ?? 'C:\\Windows';
    const candidate = join(root, 'System32', `${name}.exe`);
    return existsSync(candidate) ? candidate : null;
  }
  for (const dir of SYSTEM_PATHS) {
    const candidate = join(dir, name);
    if (existsSync(candidate)) return candidate;
  }
  return null;
}

function defaultBwrapTrial(bwrapPath: string): SandboxProbeResult {
  try {
    const r = spawnSync(bwrapPath, ['--ro-bind', '/', '/', '--proc', '/proc', '--dev', '/dev', '/bin/true'], {
      encoding: 'utf8',
      timeout: 10000,
    });
    if (r.status === 0) return { ok: true };
    return { ok: false, detail: (r.stderr ?? '').trim().split('\n')[0] ?? `bwrap exited ${String(r.status)}` };
  } catch (err) {
    return { ok: false, detail: err instanceof Error ? err.message : String(err) };
  }
}

function defaultSeatbeltTrial(sandboxExecPath: string): SandboxProbeResult {
  try {
    const r = spawnSync(sandboxExecPath, ['-p', '(version 1) (allow default)', '/usr/bin/true'], {
      encoding: 'utf8',
      timeout: 10000,
    });
    if (r.status === 0) return { ok: true };
    return { ok: false, detail: (r.stderr ?? '').trim().split('\n')[0] ?? `sandbox-exec exited ${String(r.status)}` };
  } catch (err) {
    return { ok: false, detail: err instanceof Error ? err.message : String(err) };
  }
}

function defaultTreeKill(file: string, args: string[]): boolean {
  try {
    const r = spawnSync(file, args, { encoding: 'utf8', timeout: 10000 });
    return r.status === 0;
  } catch {
    return false;
  }
}

interface ScopeProbe {
  ok: boolean;
  detail: string;
}

let scopeCache: ScopeProbe | undefined;

function probeSystemdScope(): ScopeProbe {
  if (scopeCache) return scopeCache;
  const systemdRun = defaultWhich('systemd-run');
  if (!systemdRun) {
    scopeCache = { ok: false, detail: 'systemd-run not found' };
    return scopeCache;
  }
  try {
    const r = spawnSync(systemdRun, ['--user', '--scope', '--quiet', '/bin/true'], { encoding: 'utf8', timeout: 10000 });
    scopeCache = r.status === 0
      ? { ok: true, detail: 'systemd-run --user --scope' }
      : { ok: false, detail: (r.stderr ?? '').trim().split('\n')[0] ?? `systemd-run exited ${String(r.status)}` };
  } catch (err) {
    scopeCache = { ok: false, detail: err instanceof Error ? err.message : String(err) };
  }
  return scopeCache;
}

function unavailableHandle(level: SandboxLevel, label: string, reason: string): SandboxHandle {
  return {
    pid: undefined,
    level,
    label,
    stdout: null,
    stderr: null,
    stdin: null,
    exit: Promise.resolve({ code: null, signal: null, reason: 'sandbox-unavailable' }),
    stop: async () => {},
    detail: `${level} unavailable: ${reason}`,
  };
}

function handleFor(
  child: ChildProcess,
  level: SandboxLevel,
  label: string,
  detailBase: string,
  limitsApplied: string[],
  limitsUnenforced: string[],
  limitSignal: NodeJS.Signals | null,
  killTree?: (pid: number) => boolean,
): SandboxHandle {
  let resolveExit: (exit: SandboxExit) => void = () => {};
  const exit = new Promise<SandboxExit>((resolve) => {
    resolveExit = resolve;
  });
  let stopRequested = false;
  let graceTimer: NodeJS.Timeout | undefined;
  const stderrChunks: Buffer[] = [];
  child.stderr?.on('data', (chunk: Buffer) => {
    stderrChunks.push(chunk);
    if (stderrChunks.length > 64) stderrChunks.splice(0, stderrChunks.length - 64);
  });

  const stop = async (): Promise<void> => {
    if (child.exitCode !== null || child.signalCode !== null) return;
    if (!stopRequested) {
      stopRequested = true;
      const pid = child.pid;
      // Windows has no process groups: whole-tree kill goes through
      // `taskkill /T` (injected runner); Node's kill is the fallback.
      if (pid !== undefined && killTree?.(pid)) {
        graceTimer = setTimeout(() => {
          try { child.kill('SIGKILL'); } catch { /* already gone */ }
        }, 3000);
      } else {
        const groupKill = (signal: NodeJS.Signals) => {
          if (pid !== undefined) {
            try {
              process.kill(-pid, signal);
              return;
            } catch { /* group already gone; fall through to the child */ }
          }
          try {
            child.kill(signal);
          } catch { /* already gone */ }
        };
        groupKill('SIGTERM');
        graceTimer = setTimeout(() => groupKill('SIGKILL'), 3000);
      }
    }
    await exit;
    if (graceTimer) clearTimeout(graceTimer);
  };

  child.once('error', (err) => {
    if (graceTimer) clearTimeout(graceTimer);
    resolveExit({ code: null, signal: null, reason: 'crashed' });
    const parts = [detailBase];
    if (limitsApplied.length > 0) parts.push(`limits applied: ${limitsApplied.join(', ')}`);
    if (limitsUnenforced.length > 0) parts.push(`limits unenforced: ${limitsUnenforced.join(', ')}`);
    parts.push(`spawn error: ${err instanceof Error ? err.message : String(err)}`);
    handle.detail = parts.join('; ');
  });
  child.once('close', (code, signal) => {
    if (graceTimer) clearTimeout(graceTimer);
    const tail = Buffer.concat(stderrChunks).toString('utf8').trim().split('\n').slice(-3).join(' | ');
    let reason: SandboxExitReason;
    if (stopRequested) reason = 'killed';
    else if (limitSignal !== null && (signal === limitSignal || signal === 'SIGKILL')) reason = 'limit';
    else if (code === 0) reason = 'completed';
    else reason = 'crashed';
    const parts = [detailBase];
    if (limitsApplied.length > 0) parts.push(`limits applied: ${limitsApplied.join(', ')}`);
    if (limitsUnenforced.length > 0) parts.push(`limits unenforced: ${limitsUnenforced.join(', ')}`);
    if (tail) parts.push(`stderr tail: ${tail}`);
    handle.detail = parts.join('; ');
    resolveExit({ code, signal, reason });
  });

  const handle: SandboxHandle = {
    pid: child.pid,
    level,
    label,
    stdout: child.stdout as NodeJS.ReadableStream | null,
    stderr: child.stderr as NodeJS.ReadableStream | null,
    stdin: child.stdin as NodeJS.WritableStream | null,
    exit,
    stop,
    detail: detailBase,
  };
  return handle;
}

function prlimitArgs(limits: SandboxLimits): string[] {
  const args: string[] = [];
  if (limits.cpuSeconds !== undefined) args.push(`--cpu=${limits.cpuSeconds}`);
  if (limits.tasksMax !== undefined) args.push(`--nproc=${limits.tasksMax}`);
  if (limits.memoryMaxBytes !== undefined) args.push(`--rss=${limits.memoryMaxBytes}`);
  return args;
}

function scopeProps(limits: SandboxLimits): string[] {
  const props: string[] = [];
  if (limits.tasksMax !== undefined) props.push(`TasksMax=${limits.tasksMax}`);
  if (limits.memoryMaxBytes !== undefined) {
    props.push(`MemoryMax=${limits.memoryMaxBytes}`);
    props.push('MemorySwapMax=0');
  }
  return props;
}

/**
 * Windows-only command resolution for the L0 sandbox: turn a possibly bare
 * command name into a spawnable file + argv. Bare names are resolved against
 * PATH using PATHEXT (so `opencode` finds `opencode.cmd`); script shims
 * (.cmd/.bat/.ps1) are wrapped in their interpreter because CreateProcess
 * cannot start them with shell:false. Returns the original command when no
 * candidate is found, letting spawn report ENOENT normally.
 */
export function resolveWindowsSpawn(
  command: string,
  args: readonly string[],
  env: Record<string, string>,
): { file: string; args: string[] } {
  const pathEnv = env.PATH ?? env.Path ?? process.env.PATH ?? '';
  const pathext = env.PATHEXT ?? env.Pathtext ?? process.env.PATHEXT ?? '.COM;.EXE;.BAT;.CMD;.VBS;.VBE;.JS;.JSE;.WSF;.WSH;.MSC';
  const exts = pathext.split(';').map((e) => e.trim()).filter(Boolean);
  let resolved: string | null = null;
  const hasSeparator = /[\\/]/.test(command);
  if (hasSeparator) {
    const lower = command.toLowerCase();
    const alreadyHasExt = exts.some((e) => lower.endsWith(e.toLowerCase()));
    if (!alreadyHasExt) {
      for (const ext of exts) {
        const cand = command + ext;
        if (existsSync(cand)) { resolved = cand; break; }
      }
    }
    if (!resolved && existsSync(command)) resolved = command;
  } else {
    for (const dir of pathEnv.split(';')) {
      if (!dir) continue;
      const lower = command.toLowerCase();
      const alreadyHasExt = exts.some((e) => lower.endsWith(e.toLowerCase()));
      if (!alreadyHasExt) {
        // Prefer a PATHEXT shim (.cmd/.exe/...) over a bare extensionless file,
        // matching Windows command resolution for npm-style shims.
        for (const ext of exts) {
          const cand = join(dir, command + ext);
          if (existsSync(cand)) { resolved = cand; break; }
        }
      }
      if (!resolved) {
        const direct = join(dir, command);
        if (existsSync(direct)) resolved = direct;
      }
      if (resolved) break;
    }
  }
  const target = resolved ?? command;
  const lower = target.toLowerCase();
  if (lower.endsWith('.cmd') || lower.endsWith('.bat')) {
    return { file: 'cmd.exe', args: ['/c', target, ...args] };
  }
  if (lower.endsWith('.ps1')) {
    return { file: 'powershell.exe', args: ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', target, ...args] };
  }
  return { file: target, args: [...args] };
}

export function createSandboxBackend(options: SandboxFactoryOptions = {}): SandboxBackend {
  const platform = options.platform ?? process.platform;
  const release = options.release ?? hostRelease();
  const arch = options.arch ?? hostArch();
  const which = options.which ?? defaultWhich;
  const bwrapTrial = options.bwrapTrial ?? defaultBwrapTrial;
  const seatbeltTrial = options.seatbeltTrial ?? defaultSeatbeltTrial;
  const treeKillRunner = options.treeKill ?? defaultTreeKill;
  const systemdScope = options.systemdScope ?? (() => probeSystemdScope().ok);
  const prlimitAvailable = options.prlimitAvailable ?? (() => which('prlimit') !== null);
  let levelsCache: LevelInfo[] | undefined;

  // L2 sealed (M8-01) is available exactly when the platform's L1 trial
  // passes; when it does not, L2 reports the same reason as L1 — one
  // probe, two levels, never a false L2.
  const l2For = (l1: LevelInfo): LevelInfo =>
    l1.available
      ? { level: 'L2', available: true, label: 'L2 (sealed)' }
      : { level: 'L2', available: false, reason: l1.reason ?? 'level unavailable', label: 'L2' };

  const l2Win32: LevelInfo = {
    level: 'L2',
    available: false,
    reason: 'native Windows offers L0 only (reduced isolation); L2 sealed runs require Linux or macOS',
    label: 'L2',
  };

  async function levels(): Promise<LevelInfo[]> {
    if (levelsCache) return levelsCache;
    const refusal = sandboxUnsupportedReason(platform, arch, release);
    if (refusal !== undefined) {
      levelsCache = (['L0', 'L1', 'L2'] as SandboxLevel[]).map((level) => ({
        level,
        available: false,
        reason: refusal,
        label: level,
      }));
      return levelsCache;
    }
    if (platform === 'win32') {
      const taskkillPath = which('taskkill');
      const l0: LevelInfo = taskkillPath
        ? { level: 'L0', available: true, label: `L0 (${REDUCED_ISOLATION_LABEL})` }
        : {
            level: 'L0',
            available: false,
            reason: 'taskkill not found at an absolute system path (needed for whole-tree kill on Windows)',
            label: `L0 (${REDUCED_ISOLATION_LABEL})`,
          };
      levelsCache = [
        l0,
        {
          level: 'L1',
          available: false,
          reason: 'native Windows offers L0 only (reduced isolation); L1 requires the opt-in disclosed WSL2 setup',
          label: 'L1',
        },
        l2Win32,
      ];
      return levelsCache;
    }
    if (platform === 'darwin') {
      const sandboxExecPath = which('sandbox-exec');
      let l1: LevelInfo;
      if (!sandboxExecPath) {
        l1 = { level: 'L1', available: false, reason: 'sandbox-exec not found at an absolute system path', label: 'L1' };
      } else {
        const trial = seatbeltTrial(sandboxExecPath);
        l1 = trial.ok
          ? { level: 'L1', available: true, label: 'L1' }
          : {
              level: 'L1',
              available: false,
              reason: `Seatbelt trial sandbox failed to start: ${trial.detail ?? 'unknown error'}`,
              label: 'L1',
            };
      }
      levelsCache = [
        { level: 'L0', available: true, label: `L0 (${REDUCED_ISOLATION_LABEL})` },
        l1,
        l2For(l1),
      ];
      return levelsCache;
    }
    if (platform !== 'linux') {
      levelsCache = (['L0', 'L1', 'L2'] as SandboxLevel[]).map((level) => ({
        level,
        available: false,
        reason: `unsupported platform: ${platform} is not a supported DevWeft platform (ADR-023)`,
        label: level,
      }));
      return levelsCache;
    }
    const bwrapPath = which('bwrap');
    let l1: LevelInfo;
    if (!bwrapPath) {
      l1 = { level: 'L1', available: false, reason: 'bwrap not found at an absolute system path', label: 'L1' };
    } else {
      const trial = bwrapTrial(bwrapPath);
      l1 = trial.ok
        ? { level: 'L1', available: true, label: 'L1' }
        : {
            level: 'L1',
            available: false,
            reason: `bwrap trial sandbox failed to start: ${trial.detail ?? 'unknown error'}`,
            label: 'L1',
          };
    }
    levelsCache = [
      { level: 'L0', available: true, label: `L0 (${REDUCED_ISOLATION_LABEL})` },
      l1,
      l2For(l1),
    ];
    return levelsCache;
  }

  function wrapWithLimits(
    command: string,
    args: string[],
    limits: SandboxLimits | undefined,
    allowScope: boolean,
  ): { file: string; argv: string[]; applied: string[]; unenforced: string[] } {
    const names = Object.keys(limits ?? {});
    if (!limits || names.length === 0) return { file: command, argv: args, applied: [], unenforced: [] };
    const props = scopeProps(limits);
    if (allowScope && props.length > 0 && systemdScope()) {
      const systemdRun = which('systemd-run') ?? 'systemd-run';
      return {
        file: systemdRun,
        argv: ['--user', '--scope', '--quiet', ...props.flatMap((p) => ['-p', p]), command, ...args],
        applied: props,
        unenforced: [],
      };
    }
    const prArgs = prlimitArgs(limits);
    if (prArgs.length > 0 && prlimitAvailable()) {
      const prlimit = which('prlimit') ?? 'prlimit';
      return { file: prlimit, argv: [...prArgs, '--', command, ...args], applied: prArgs, unenforced: [] };
    }
    return { file: command, argv: args, applied: [], unenforced: names };
  }

  async function run(spec: SandboxSpec, level: SandboxLevel): Promise<SandboxHandle> {
    const infos = await levels();
    const info = infos.find((l) => l.level === level);
    if (!info?.available) {
      return unavailableHandle(level, info?.label ?? level, info?.reason ?? 'level unavailable');
    }
    const env = spec.env ?? {};
    const limitNames = Object.keys(spec.limits ?? {});

    if (platform === 'win32') {
      // Windows L0 only (ADR-022): cleared env, whole-tree kill via
      // `taskkill /T`. Limits are reported unenforced — never silent.
      const taskkillPath = which('taskkill');
      if (!taskkillPath) {
        return unavailableHandle(level, info.label, 'taskkill not found at an absolute system path');
      }
      if (level !== 'L0') {
        return unavailableHandle(level, info.label, info.reason ?? 'native Windows offers L0 only (reduced isolation)');
      }
      // Windows L0 (ADR-022): resolve bare command names through PATH +
      // PATHEXT so extensionless shims (npm-installed .cmd CLIs) start,
      // and run script shims (.cmd/.bat/.ps1) through their interpreter
      // since CreateProcess cannot spawn them directly with shell:false.
      const resolved = resolveWindowsSpawn(spec.command, spec.args ?? [], env);
      const child = spawn(resolved.file, resolved.args, {
        cwd: spec.cwd,
        env,
        detached: false,
        stdio: ['pipe', 'pipe', 'pipe'],
        windowsHide: true,
      });
      return handleFor(
        child,
        'L0',
        info.label,
        `L0 reduced isolation: environment cleared to the spec map, whole-tree kill via taskkill /T; writable/read-only paths are advisory at L0 (no mount confinement)${(spec.protectedPaths?.length ?? 0) > 0 ? `; protected executable paths are advisory at L0: ${spec.protectedPaths?.join(', ')}` : ''}${(spec.readOnlyFileBinds?.length ?? 0) > 0 ? `; read-only file binds are advisory at L0: ${(spec.readOnlyFileBinds ?? []).map((b) => `${b.source} -> ${b.target}`).join(', ')}` : ''}`,
        [],
        limitNames,
        null,
        (pid) => treeKillRunner(taskkillPath, ['/PID', String(pid), '/T', '/F']),
      );
    }

    if (platform === 'darwin') {
      if (level === 'L0') {
        const child = spawn(spec.command, spec.args ?? [], {
          cwd: spec.cwd,
          env,
          detached: true,
          stdio: ['pipe', 'pipe', 'pipe'],
        });
        return handleFor(
          child,
          'L0',
          info.label,
          `L0 reduced isolation: environment cleared to the spec map, own process group, whole-group kill; writable/read-only paths are advisory at L0 (no mount confinement)${(spec.readOnlyFileBinds?.length ?? 0) > 0 ? `; read-only file binds are advisory at L0: ${(spec.readOnlyFileBinds ?? []).map((b) => `${b.source} -> ${b.target}`).join(', ')}` : ''}`,
          [],
          limitNames,
          null,
        );
      }
      // L1/L2 on macOS: Seatbelt whole-process confinement (sealed at L2).
      const sealed = level === 'L2';
      const sandboxExecPath = which('sandbox-exec');
      if (!sandboxExecPath) return unavailableHandle(level, info.label, 'sandbox-exec not found at an absolute system path');
      // M10-06 F1/F2 (#92): every protected path must already be a real,
      // non-symlink directory (validated with lstat on the spelled path
      // before any realpath resolution below) — otherwise refuse rather
      // than build a deny-write keyed on a swapped link's target.
      {
        const base = spec.cwd !== undefined && spec.cwd !== '' ? resolve(spec.cwd) : process.cwd();
        const refusal = firstProtectedRefusal(spec.protectedPaths, base);
        if (refusal !== null) return unavailableHandle(level, info.label, refusal);
        // R-M02 (#113): same fail-closed gate for the cross-path
        // read-only file binds — never launch with writable auth.
        const bindRefusal = firstReadOnlyFileBindRefusal(spec.readOnlyFileBinds, base);
        if (bindRefusal !== null) return unavailableHandle(level, info.label, bindRefusal);
      }
      // Seatbelt matches resolved paths (/var is /private/var on macOS).
      // Absolute against the LAUNCH cwd first, then resolved: Seatbelt only
      // matches absolute, resolved paths (a relative spelling resolved later
      // would keep the unresolved /var prefix and never match).
      const launchBase = spec.cwd !== undefined && spec.cwd !== '' ? resolve(spec.cwd) : process.cwd();
      const real = (paths: readonly string[] | undefined): string[] =>
        (paths ?? []).map((p) => {
          const abs = isAbsolute(p) ? p : resolve(launchBase, p);
          return existsSync(abs) ? realpathSync(abs) : abs;
        });
      const resolved = {
        ...spec,
        readOnlyPaths: real(spec.readOnlyPaths),
        writablePaths: real(spec.writablePaths),
        // M8-06: agent paths resolve the same way (Seatbelt matches
        // resolved paths); at L2 sealed the profile drops them anyway.
        agentReadOnlyPaths: real(spec.agentReadOnlyPaths),
        agentWritablePaths: real(spec.agentWritablePaths),
        // R-M02 (#113): file-bind targets resolve the same way
        // (Seatbelt matches resolved paths; /var is /private/var). The
        // fail-closed lstat validation above already refused symlinks
        // on the spelled paths. Sources are not granted (a direct read
        // of home needs home read anyway, which deny-default refuses).
        readOnlyFileBinds: (spec.readOnlyFileBinds ?? []).map((b) => ({
          source: existsSync(b.source) ? realpathSync(b.source) : b.source,
          target: existsSync(b.target) ? realpathSync(b.target) : b.target,
        })),
        // M10-06 (#92): protected paths resolve the same way; the
        // profile shields them at L1 and sealed L2 alike. F2: the
        // fail-closed lstat validation above already refused symlinks
        // on the spelled path, so this realpath cannot be keyed on a
        // swapped link's target.
        protectedPaths: real(spec.protectedPaths),
      };
      // L2 sealed: note any home-covering mounts the profile excluded
      // (compared after the same resolution the profile applies).
      const profilePaths = sealed
        ? [...normalizeSealedMounts(resolved.readOnlyPaths, spec.cwd), ...normalizeSealedMounts(resolved.writablePaths, spec.cwd)]
        : [];
      const excluded = sealed
        ? [...(resolved.readOnlyPaths ?? []), ...(resolved.writablePaths ?? [])].filter(
            (p) => !profilePaths.includes(p) && !profilePaths.includes(resolve(spec.cwd ?? process.cwd(), p)),
          )
        : [];
      const child = spawn(sandboxExecPath, ['-p', seatbeltProfile(resolved, sealed, spec.cwd), spec.command, ...(spec.args ?? [])], {
        cwd: spec.cwd,
        env,
        detached: true,
        stdio: ['pipe', 'pipe', 'pipe'],
      });
      return handleFor(
        child,
        sealed ? 'L2' : 'L1',
        info.label,
        sealed
          ? `L2 sealed Seatbelt: deny-default profile, no writes except /dev/null, no network, home hidden${excluded.length > 0 ? `; home-covering mounts excluded: ${excluded.join(', ')}` : ''}`
          : 'L1 Seatbelt: deny-default profile, writes only in listed writable paths, network per spec',
        [],
        limitNames,
        null,
      );
    }

    if (platform !== 'linux') {
      return unavailableHandle(level, info.label, `unsupported platform: ${platform} (ADR-023)`);
    }
    if (level === 'L0') {
      // prlimit only at L0: systemd-run needs XDG_RUNTIME_DIR and would pass it to the worker.
      const wrapped = wrapWithLimits(spec.command, spec.args ?? [], spec.limits, false);
      const child = spawn(wrapped.file, wrapped.argv, {
        cwd: spec.cwd,
        env,
        detached: true,
        stdio: ['pipe', 'pipe', 'pipe'],
      });
      const cpuLimit = spec.limits?.cpuSeconds !== undefined ? ('SIGXCPU' as NodeJS.Signals) : null;
      return handleFor(
        child,
        'L0',
        info.label,
        `L0 reduced isolation: environment cleared to the spec map, own process group, whole-group kill; writable/read-only paths are advisory at L0 (no mount confinement)${(spec.readOnlyFileBinds?.length ?? 0) > 0 ? `; read-only file binds are advisory at L0: ${(spec.readOnlyFileBinds ?? []).map((b) => `${b.source} -> ${b.target}`).join(', ')}` : ''}`,
        wrapped.applied,
        wrapped.unenforced,
        cpuLimit,
      );
    }
    // L1/L2 on Linux: bubblewrap confinement (sealed at L2).
    const sealed = level === 'L2';
    const bwrapPath = which('bwrap');
    if (!bwrapPath) return unavailableHandle(level, info.label, 'bwrap not found at an absolute system path');
    // M10-06 F1/F2 (#92): every protected path must already be a real,
    // non-symlink directory — otherwise refuse fail-closed instead of
    // launching with the path unprotected (F1) or binding through a
    // swap-able link (F2). The execution adapter creates absent dirs
    // (0700) before launch; this guard covers any other caller.
    {
      const base = spec.cwd !== undefined && spec.cwd !== '' ? resolve(spec.cwd) : process.cwd();
      const refusal = firstProtectedRefusal(spec.protectedPaths, base);
      if (refusal !== null) return unavailableHandle(level, info.label, refusal);
      // R-M02 (#113): same fail-closed gate for the cross-path
      // read-only file binds — never launch with writable auth.
      const bindRefusal = firstReadOnlyFileBindRefusal(spec.readOnlyFileBinds, base);
      if (bindRefusal !== null) return unavailableHandle(level, info.label, bindRefusal);
    }
    // L2 sealed: note any home-covering mounts the argv excluded
    // (compared after the same launch-cwd resolution the argv applies).
    const argvPaths = sealed
      ? [...normalizeSealedMounts(spec.readOnlyPaths, spec.cwd), ...normalizeSealedMounts(spec.writablePaths, spec.cwd)]
      : [];
    const excluded = sealed
      ? [...(spec.readOnlyPaths ?? []), ...(spec.writablePaths ?? [])].filter(
          (p) => !argvPaths.includes(p) && !argvPaths.includes(resolve(spec.cwd ?? process.cwd(), p)),
        )
      : [];
    const wrapped = wrapWithLimits(bwrapPath, bubblewrapArgv(spec, bwrapPath, sealed), spec.limits, true);
    // Only the wrapper sees XDG_RUNTIME_DIR (systemd-run needs it); bwrap --clearenv strips it for the worker.
    const runtimeDir = process.env['XDG_RUNTIME_DIR'];
    const wrapperEnv = wrapped.file !== bwrapPath && runtimeDir !== undefined ? { ...env, XDG_RUNTIME_DIR: runtimeDir } : env;
    const child = spawn(wrapped.file, wrapped.argv, {
      cwd: spec.cwd,
      env: wrapperEnv,
      detached: true,
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    return handleFor(
      child,
      sealed ? 'L2' : 'L1',
      info.label,
      sealed
        ? `L2 sealed bubblewrap: no network, every listed path read-only, home hidden, private /tmp, die-with-parent${excluded.length > 0 ? `; home-covering mounts excluded: ${excluded.join(', ')}` : ''}`
        : 'L1 bubblewrap: read-only root, home hidden, only listed paths writable, die-with-parent',
      wrapped.applied,
      wrapped.unenforced,
      spec.limits?.cpuSeconds !== undefined ? ('SIGXCPU' as NodeJS.Signals) : null,
    );
  }

  return { levels, run };
}

/**
 * Bubblewrap argv for a spec (M10-06, #92): pure and exported so the
 * protected-path bind ordering is unit-testable as text on any host,
 * mirroring `seatbeltProfile`. `bwrapPath` is accepted for call-site
 * symmetry with the runner (the argv itself is path-independent).
 * Sealed L2 passes `sealed = true`.
 */
export function bubblewrapArgv(spec: SandboxSpec, bwrapPath: string, sealed = false): string[] {
  void bwrapPath;
  const argv: string[] = ['--ro-bind', '/', '/', '--dev', '/dev', '--proc', '/proc'];
  // /run/user holds the session D-Bus and systemd user-manager sockets; reachable sockets
  // would let the worker run commands outside the sandbox, so hide them.
  // Home is an empty tmpfs at L1 and L2 alike (no home in a sealed run).
  argv.push('--tmpfs', homedir(), '--tmpfs', '/tmp', '--tmpfs', '/run/user');
  // M8-06 (#80): agent paths (L1 only, never sealed) bind AFTER the
  // `--tmpfs <home>` mask above so they are visible above the hidden
  // home — the declared config/data folders, the agent executable
  // directory, the MCP runtime directory and the program tree. A real
  // agent installed under home cannot start otherwise. L2 sealed
  // never receives them (the caller only sets them for L1), and home
  // itself/ancestors are excluded so a misdeclared folder cannot
  // re-expose the whole home.
  if (!sealed) {
    for (const r of excludeHomeCoveringMounts(spec.agentReadOnlyPaths)) argv.push('--ro-bind', r, r);
    for (const w of excludeHomeCoveringMounts(spec.agentWritablePaths)) argv.push('--bind', w, w);
  }
  // Bind only the command file itself: binding its folder could re-expose the hidden home
  // (e.g. a command directly in ~). Anything else the command needs goes in readOnlyPaths.
  if (spec.command.includes('/')) argv.push('--ro-bind', spec.command, spec.command);
  // L2 sealed: listed mounts are made absolute against the launch cwd
  // (`spec.cwd`) and home-covering ones excluded — binds run after the
  // `--tmpfs <home>` mask above, so a home/ancestor bind (or a relative
  // spelling resolved against the wrong cwd) would otherwise
  // re-expose the whole home.
  const readOnlyPaths = sealed ? normalizeSealedMounts(spec.readOnlyPaths, spec.cwd) : spec.readOnlyPaths;
  for (const r of readOnlyPaths ?? []) argv.push('--ro-bind', r, r);
  // L2 sealed: every (remaining) listed path is read-only, writablePaths
  // included — a sealed run inspects, it never writes.
  const writablePaths = sealed ? normalizeSealedMounts(spec.writablePaths, spec.cwd) : spec.writablePaths;
  for (const w of writablePaths ?? []) argv.push(sealed ? '--ro-bind' : '--bind', w, w);
  // M10-06 (#92, ADR-042): protected executable subpaths are shielded
  // LAST — after every writable bind above (ordinary and the L1-only
  // agent binds) — so no later rule can re-expose them. Applies at
  // L1 and sealed L2; only existing, non-symlink paths are bound (F2:
  // binding through a link in the writable parent would let the agent
  // swap it; the runner additionally refuses the launch fail-closed),
  // and home-covering spellings are dropped (a covering shield would
  // re-expose home read-only). At sealed L2 every listed mount is
  // already read-only; the explicit bind keeps one rule for both
  // levels and guards against a future writable rebind.
  const protectedPaths = sealed
    ? normalizeSealedMounts(spec.protectedPaths, spec.cwd)
    : (spec.protectedPaths ?? []);
  for (const p of excludeHomeCoveringMounts(protectedPaths)) {
    if (!existsSync(p)) continue;
    try {
      if (lstatSync(p).isSymbolicLink()) continue;
    } catch {
      continue;
    }
    argv.push('--ro-bind', p, p);
  }
  // R-M02 (#113, ADR-022/ADR-042): cross-path read-only file binds
  // (host auth.json onto the private data dir) shielded LAST — after
  // every writable bind above, protected shields included — so no
  // later rule can re-expose the target writable. Deliberately NOT
  // passed through excludeHomeCoveringMounts: the source lives under
  // home, but a single-file bind does not re-expose home (that filter
  // exists to stop broad mounts). Invalid binds are skipped here —
  // the runner refuses the launch fail-closed before spawning.
  for (const b of spec.readOnlyFileBinds ?? []) {
    const source = isAbsolute(b.source) ? b.source : resolve(spec.cwd ?? process.cwd(), b.source);
    const target = isAbsolute(b.target) ? b.target : resolve(spec.cwd ?? process.cwd(), b.target);
    if (source === target) continue;
    let usable = true;
    for (const p of [source, target]) {
      try {
        const st = lstatSync(p);
        if (st.isSymbolicLink() || !st.isFile()) usable = false;
      } catch {
        usable = false;
      }
    }
    if (usable) argv.push('--ro-bind', source, target);
  }
  argv.push('--clearenv');
  for (const [k, v] of Object.entries(spec.env ?? {})) argv.push('--setenv', k, v);
  argv.push('--unshare-pid', '--unshare-ipc', '--unshare-uts', '--unshare-cgroup-try', '--new-session');
  argv.push('--die-with-parent');
  // Sealed runs are always offline: `--unshare-net` drops even loopback,
  // whatever the spec requests.
  if (sealed || spec.network === false) argv.push('--unshare-net');
  if (spec.cwd) argv.push('--chdir', spec.cwd);
  argv.push(spec.command, ...(spec.args ?? []));
  return argv;
}
