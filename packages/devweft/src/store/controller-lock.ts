// Single-controller lock: one running controller per data root. A second
// `serve` on the same home is the most likely way live data is damaged, so it
// is refused with a clear message instead of racing the first writer.
// Local only: a lock file in the data root, no network.
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

export interface ControllerLockInfo {
  pid: number;
  startedAt: number;
  /** Free-form label, e.g. `serve` or `tui`. */
  role: string;
}

export interface ControllerLock {
  file: string;
  info: ControllerLockInfo;
  release: () => void;
}

export class ControllerLockError extends Error {
  readonly file: string;
  readonly holder: ControllerLockInfo | null;
  constructor(message: string, file: string, holder: ControllerLockInfo | null) {
    super(message);
    this.name = 'ControllerLockError';
    this.file = file;
    this.holder = holder;
  }
}

/** Path of the controller lock for a data root. */
export function controllerLockPath(dataRoot: string): string {
  return join(dataRoot, 'controller.lock');
}

function readLock(file: string): ControllerLockInfo | null {
  try {
    const parsed = JSON.parse(readFileSync(file, 'utf8')) as Partial<ControllerLockInfo>;
    if (typeof parsed.pid !== 'number' || typeof parsed.startedAt !== 'number') return null;
    return { pid: parsed.pid, startedAt: parsed.startedAt, role: typeof parsed.role === 'string' ? parsed.role : 'controller' };
  } catch {
    return null;
  }
}

function processAlive(pid: number): boolean {
  if (pid === process.pid) return true;
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    // EPERM means the process exists but belongs to someone else.
    return (err as NodeJS.ErrnoException).code === 'EPERM';
  }
}

/**
 * Take the controller lock for `dataRoot`. A lock held by a live process is
 * refused; a lock left by a dead process is replaced. Returns a handle whose
 * `release()` removes the lock only if this process still owns it.
 */
export function acquireControllerLock(
  dataRoot: string,
  options: { role?: string; now?: () => number; isAlive?: (pid: number) => boolean } = {},
): ControllerLock {
  const file = controllerLockPath(dataRoot);
  const parent = dirname(file);
  if (parent && parent !== '.') mkdirSync(parent, { recursive: true, mode: 0o700 });
  const alive = options.isAlive ?? processAlive;
  if (existsSync(file)) {
    const holder = readLock(file);
    if (holder && alive(holder.pid)) {
      const since = new Date(holder.startedAt).toISOString();
      throw new ControllerLockError(
        `another DevWeft ${holder.role} is already running for this home (pid ${holder.pid}, started ${since}); ` +
          `stop it first, then try again. If it is not running, delete ${file}`,
        file,
        holder,
      );
    }
    rmSync(file, { force: true });
  }
  const info: ControllerLockInfo = {
    pid: process.pid,
    startedAt: (options.now ?? Date.now)(),
    role: options.role ?? 'controller',
  };
  writeFileSync(file, `${JSON.stringify(info, null, 2)}\n`, { mode: 0o600 });
  return {
    file,
    info,
    release: () => {
      const current = readLock(file);
      if (current && current.pid === info.pid) rmSync(file, { force: true });
    },
  };
}

/** Read the current lock holder without taking the lock. */
export function readControllerLock(dataRoot: string): ControllerLockInfo | null {
  return readLock(controllerLockPath(dataRoot));
}
