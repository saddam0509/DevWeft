// SandboxBackend port (ADR-022, ADR-023, ADR-038). This module is the only place in
// M1-05 that spawns processes. Levels: L0 (reduced isolation), L1 (bubblewrap on Linux,
// Seatbelt later), L2 (sealed, later task). Level detection is probed honestly; an
// unavailable level never falls back silently — the handle exits `sandbox-unavailable`.
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { existsSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';

export type SandboxLevel = 'L0' | 'L1' | 'L2';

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
  /** Resolve an absolute path for `name`; default: fixed system paths. */
  which?: (name: string) => string | null;
  /** Run the bwrap liveness trial; default: real `bwrap … true` spawn. */
  bwrapTrial?: (bwrapPath: string) => SandboxProbeResult;
  /** Whether `systemd-run --user --scope` is usable without root; default: probed. */
  systemdScope?: () => boolean;
  /** Whether `prlimit` exists on this host; default: probed. */
  prlimitAvailable?: () => boolean;
}

export const REDUCED_ISOLATION_LABEL = 'reduced isolation';

const SYSTEM_PATHS = ['/usr/local/bin', '/usr/bin', '/bin', '/usr/sbin', '/sbin'];

function defaultWhich(name: string): string | null {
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
    await exit;
    if (graceTimer) clearTimeout(graceTimer);
  };

  child.once('error', (err) => {
    if (graceTimer) clearTimeout(graceTimer);
    resolveExit({ code: null, signal: null, reason: 'crashed' });
    handle.detail = `${detailBase}; spawn error: ${err instanceof Error ? err.message : String(err)}`;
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

export function createSandboxBackend(options: SandboxFactoryOptions = {}): SandboxBackend {
  const platform = options.platform ?? process.platform;
  const which = options.which ?? defaultWhich;
  const bwrapTrial = options.bwrapTrial ?? defaultBwrapTrial;
  const systemdScope = options.systemdScope ?? (() => probeSystemdScope().ok);
  const prlimitAvailable = options.prlimitAvailable ?? (() => which('prlimit') !== null);
  let levelsCache: LevelInfo[] | undefined;

  async function levels(): Promise<LevelInfo[]> {
    if (levelsCache) return levelsCache;
    if (platform !== 'linux') {
      levelsCache = (['L0', 'L1', 'L2'] as SandboxLevel[]).map((level) => ({
        level,
        available: false,
        reason: `${platform} is not supported by this task (Linux only); L0/L1 arrive in later tasks`,
        label: level === 'L0' ? 'L0' : level,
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
      {
        level: 'L2',
        available: false,
        reason: 'L2 sealed runs land in a later task',
        label: 'L2',
      },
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

  function bwrapArgv(spec: SandboxSpec, bwrapPath: string): string[] {
    const argv: string[] = ['--ro-bind', '/', '/', '--dev', '/dev', '--proc', '/proc'];
    // /run/user holds the session D-Bus and systemd user-manager sockets; reachable sockets
    // would let the worker run commands outside the sandbox, so hide them.
    argv.push('--tmpfs', homedir(), '--tmpfs', '/tmp', '--tmpfs', '/run/user');
    // Bind only the command file itself: binding its folder could re-expose the hidden home
    // (e.g. a command directly in ~). Anything else the command needs goes in readOnlyPaths.
    if (spec.command.includes('/')) argv.push('--ro-bind', spec.command, spec.command);
    for (const r of spec.readOnlyPaths ?? []) argv.push('--ro-bind', r, r);
    for (const w of spec.writablePaths ?? []) argv.push('--bind', w, w);
    argv.push('--clearenv');
    for (const [k, v] of Object.entries(spec.env ?? {})) argv.push('--setenv', k, v);
    argv.push('--unshare-pid', '--unshare-ipc', '--unshare-uts', '--unshare-cgroup-try', '--new-session');
    argv.push('--die-with-parent');
    if (spec.network === false) argv.push('--unshare-net');
    if (spec.cwd) argv.push('--chdir', spec.cwd);
    argv.push(spec.command, ...(spec.args ?? []));
    void bwrapPath;
    return argv;
  }

  async function run(spec: SandboxSpec, level: SandboxLevel): Promise<SandboxHandle> {
    const infos = await levels();
    const info = infos.find((l) => l.level === level);
    if (!info?.available) {
      return unavailableHandle(level, info?.label ?? level, info?.reason ?? 'level unavailable');
    }
    const env = spec.env ?? {};
    if (platform !== 'linux') {
      return unavailableHandle(level, info.label, `${platform} is not supported by this task`);
    }
    if (level === 'L2') {
      return unavailableHandle(level, info.label, info.reason ?? 'L2 sealed runs land in a later task');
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
        'L0 reduced isolation: environment cleared to the spec map, own process group, whole-group kill; writable/read-only paths are advisory at L0 (no mount confinement)',
        wrapped.applied,
        wrapped.unenforced,
        cpuLimit,
      );
    }
    // L1 on Linux.
    const bwrapPath = which('bwrap');
    if (!bwrapPath) return unavailableHandle('L1', info.label, 'bwrap not found at an absolute system path');
    const wrapped = wrapWithLimits(bwrapPath, bwrapArgv(spec, bwrapPath), spec.limits, true);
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
      'L1',
      'L1',
      'L1 bubblewrap: read-only root, home hidden, only listed paths writable, die-with-parent',
      wrapped.applied,
      wrapped.unenforced,
      spec.limits?.cpuSeconds !== undefined ? ('SIGXCPU' as NodeJS.Signals) : null,
    );
  }

  return { levels, run };
}
