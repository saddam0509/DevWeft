// `devweft stop` (A11): stop a running controller discovered via
// livedata.json/controller.lock only — never opens the store, never dials
// the controller. Sends SIGTERM to the pid, waits up to N seconds, prints
// status, exits 4 when nothing is running.
import { join } from 'node:path';
import { existsSync, readFileSync } from 'node:fs';
import { controllerLockPath } from '../store/index.ts';
import { readLiveData } from './client.ts';
import type { DataRoots } from '../platform/index.ts';
import type { CliIo } from './index.ts';

export const STOP_EXIT_NOTHING_RUNNING = 4;
export const STOP_EXIT_FAILURE = 1;

/** Resolve the controller pid from livedata.json (preferred) and/or
 * controller.lock, cross-checking that both name the same pid when both
 * exist. Returns null when neither source yields a live pid. */
function resolveControllerPid(roots: DataRoots): { pid: number; source: string } | null {
  const live = readLiveData(roots);
  const lockPid = readControllerLockValue(roots);
  const livePid = live?.pid ?? null;
  if (livePid !== null && lockPid !== null && livePid !== lockPid) {
    return null;
  }
  if (livePid !== null && processAlive(livePid)) return { pid: livePid, source: 'livedata.json' };
  if (lockPid !== null && processAlive(lockPid)) return { pid: lockPid, source: 'controller.lock' };
  return null;
}

function readControllerLockValue(roots: DataRoots): number | null {
  try {
    const path = controllerLockPath(roots.data);
    if (!existsSync(path)) return null;
    const parsed = JSON.parse(readFileSync(path, 'utf8')) as { pid?: unknown };
    return typeof parsed.pid === 'number' ? parsed.pid : null;
  } catch {
    return null;
  }
}

/** Whether `pid` is alive. Reads `/proc/<pid>/cmdline` on Linux to confirm
 * the process is a devweft serve process before signalling it; on other
 * platforms uses process.kill(pid, 0). Returns true only when alive. */
function processAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    // EPERM means the process exists but belongs to someone else (still alive).
    return (err as NodeJS.ErrnoException).code === 'EPERM';
  }
}

/** On Linux, read `/proc/<pid>/cmdline` and return true when it names a
 * devweft serve process (i.e. the cmdline contains `serve`). On non-Linux
 * platforms this is not applicable and returns true (the pid itself is the
 * identification signal). */
function isDevweftServeProcess(pid: number): boolean {
  const cmdlinePath = `/proc/${pid}/cmdline`;
  try {
    if (!existsSync(cmdlinePath)) return true;
    const cmdline = readFileSync(cmdlinePath, 'utf8');
    // cmdline is NUL-separated; check whether any argument mentions `serve`.
    return cmdline.split('\0').some((arg) => arg.includes('serve'));
  } catch {
    return true;
  }
}

/** Wait up to `waitSec` seconds for `pid` to die. Returns true when gone. */
function waitForExit(pid: number, waitSec: number): Promise<boolean> {
  const deadline = Date.now() + waitSec * 1000;
  return new Promise((resolve) => {
    const tick = (): void => {
      if (!processAlive(pid)) { resolve(true); return; }
      if (Date.now() >= deadline) { resolve(false); return; }
      // Stays ref'd: this timer is all that keeps the CLI alive while it waits.
      setTimeout(tick, 250);
    };
    tick();
  });
}

/** Run `devweft stop`. `--wait <seconds>` defaults to 5. Live data
 * identifies the controller instance; `id` is no longer a positional.
 * Returns an exit code: 0 stopped, 4 nothing running, 1 failure. */
export async function runStopCommand(
  io: CliIo,
  roots: DataRoots,
  waitSec: number,
): Promise<number> {
  const resolved = resolveControllerPid(roots);
  if (resolved === null) {
    io.stdout('devweft stop: nothing running\n');
    return STOP_EXIT_NOTHING_RUNNING;
  }
  if (!isDevweftServeProcess(resolved.pid)) {
    io.stderr(`devweft stop: pid ${resolved.pid} is not a devweft serve process\n`);
    return STOP_EXIT_FAILURE;
  }
  try {
    process.kill(resolved.pid, 'SIGTERM');
  } catch (err) {
    io.stderr(`devweft stop: cannot signal pid ${resolved.pid}: ${(err as Error).message}\n`);
    return STOP_EXIT_FAILURE;
  }
  const gone = await waitForExit(resolved.pid, waitSec);
  if (gone) {
    io.stdout(`devweft stop: stopped pid ${resolved.pid} (${resolved.source})\n`);
    return 0;
  }
  io.stderr(`devweft stop: pid ${resolved.pid} still running after ${waitSec}s\n`);
  return STOP_EXIT_FAILURE;
}
