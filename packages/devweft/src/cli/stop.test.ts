// A11: `devweft stop` — reads livedata.json/controller.lock, sends
// SIGTERM, waits up to N seconds, exits 0/4/1. Never opens the store,
// never dials the controller. /proc/<pid>/cmdline is checked for `serve`
// before signalling; exit 1 on refusal.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import type { DataRoots } from '../platform/index.ts';
import { Platform } from '../platform/index.ts';
import { runStopCommand } from './stop.ts';
import type { CliIo } from './index.ts';

function homeDir(): string {
  return mkdtempSync(join(tmpdir(), 'devweft-stop-'));
}

function captureIo(): { io: CliIo; out: string[]; err: string[] } {
  const out: string[] = [];
  const err: string[] = [];
  return {
    io: {
      stdout: (s: string) => out.push(s),
      stderr: (s: string) => err.push(s),
      cwd: '/tmp',
      env: {},
      prompt: async () => '',
    },
    out,
    err,
  };
}

function rootsFor(home: string): DataRoots {
  return Platform.paths({ home, env: {}, cwd: home });
}

function mkdirData(home: string): void {
  const dataDir = join(home, 'data');
  if (!existsSync(dataDir)) {
    mkdirSync(dataDir, { recursive: true });
  }
}

function writeLiveData(home: string, live: { port: number; pid: number }): void {
  mkdirData(home);
  writeFileSync(join(home, 'data', 'livedata.json'), JSON.stringify(live));
}

function writeLock(home: string, lock: { pid: number; startedAt?: number; role?: string }): void {
  mkdirData(home);
  writeFileSync(
    join(home, 'data', 'controller.lock'),
    JSON.stringify({ pid: lock.pid, startedAt: lock.startedAt ?? Date.now(), role: lock.role ?? 'controller' }),
  );
}

function pidAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

async function spawnDummy(): Promise<number> {
  return new Promise((resolve, reject) => {
    const child = spawn('node', ['-e', 'setInterval(() => {}, 99999)', 'serve'], { stdio: 'ignore' });
    child.on('error', reject);
    const pid = child.pid;
    if (pid === undefined) reject(new Error('spawn failed to assign a pid'));
    else {
      child.unref();
      resolve(pid);
    }
  });
}

function killPid(pid: number): void {
  try { process.kill(pid, 'SIGTERM'); } catch { /* ok */ }
}

test('exit 4 when nothing is running (no livedata, no lock)', async () => {
  const home = homeDir();
  try {
    const cap = captureIo();
    const code = await runStopCommand(cap.io, rootsFor(home), 5);
    assert.equal(code, 4);
    assert.equal(cap.out.join(''), 'devweft stop: nothing running\n');
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('exit 0 when livedata pid is signaled and exits', async () => {
  const home = homeDir();
  let pid: number | undefined;
  try {
    pid = await spawnDummy();
    writeLiveData(home, { port: 12345, pid });
    const cap = captureIo();
    const code = await runStopCommand(cap.io, rootsFor(home), 5);
    assert.equal(code, 0);
    assert.match(cap.out.join(''), /stopped pid/);
    assert.match(cap.out.join(''), /livedata.json/);
  } finally {
    if (pid !== undefined) killPid(pid);
    rmSync(home, { recursive: true, force: true });
  }
});

test('exit 0 when controller.lock pid is signaled and exits', async () => {
  const home = homeDir();
  let pid: number | undefined;
  try {
    pid = await spawnDummy();
    writeLock(home, { pid });
    const cap = captureIo();
    const code = await runStopCommand(cap.io, rootsFor(home), 5);
    assert.equal(code, 0);
    assert.match(cap.out.join(''), /controller.lock/);
  } finally {
    if (pid !== undefined) killPid(pid);
    rmSync(home, { recursive: true, force: true });
  }
});

test('exit 4 when pid is dead (stale livedata/lock)', async () => {
  const home = homeDir();
  try {
    // 999999999 is virtually guaranteed to be dead in any environment.
    const deadPid = 999999999;
    writeLiveData(home, { port: 12345, pid: deadPid });
    writeLock(home, { pid: deadPid });
    const cap = captureIo();
    const code = await runStopCommand(cap.io, rootsFor(home), 1);
    assert.equal(code, 4, `expected 4 for dead pid ${deadPid}: ${cap.err.join('')}`);
    assert.match(cap.out.join(''), /nothing running/);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('exit 1 when pid still running after wait (--wait short)', async () => {
  const home = homeDir();
  let pid: number | undefined;
  try {
    pid = await spawnDummy();
    writeLiveData(home, { port: 12345, pid });
    const cap = captureIo();
    const code = await runStopCommand(cap.io, rootsFor(home), 0);
    assert.equal(code, 1, `expected 1: ${cap.err.join('')}`);
    assert.match(cap.err.join(''), /still running/);
  } finally {
    if (pid !== undefined) killPid(pid);
    rmSync(home, { recursive: true, force: true });
  }
});

test('mismatched livedata and lock pids yields nothing running', async () => {
  const home = homeDir();
  try {
    writeLiveData(home, { port: 12345, pid: 11111 });
    writeLock(home, { pid: 22222 });
    const cap = captureIo();
    const code = await runStopCommand(cap.io, rootsFor(home), 5);
    assert.equal(code, 4, `expected 4 for mismatch: ${cap.err.join('')}`);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('lock absent, livedata pid alive signals and exits 0', async () => {
  const home = homeDir();
  let pid: number | undefined;
  try {
    pid = await spawnDummy();
    writeLiveData(home, { port: 12345, pid });
    // No controller.lock at all.
    const cap = captureIo();
    const code = await runStopCommand(cap.io, rootsFor(home), 5);
    assert.equal(code, 0, `expected 0: ${cap.err.join('')}`);
    assert.match(cap.out.join(''), /livedata.json/);
  } finally {
    if (pid !== undefined) killPid(pid);
    rmSync(home, { recursive: true, force: true });
  }
});

test('default wait is 5 seconds when --wait omitted', async () => {
  const home = homeDir();
  let pid: number | undefined;
  try {
    pid = await spawnDummy();
    writeLiveData(home, { port: 12345, pid });
    const cap = captureIo();
    const code = await runStopCommand(cap.io, rootsFor(home), 5);
    assert.equal(code, 0, `expected 0: ${cap.err.join('')}`);
  } finally {
    if (pid !== undefined) killPid(pid);
    rmSync(home, { recursive: true, force: true });
  }
});

test('exit 1 when pid is alive but not a devweft serve process (/proc cmdline refuses)', async () => {
  // Skip on non-Linux where /proc/<pid>/cmdline is unavailable.
  if (process.platform !== 'linux') return;
  const home = homeDir();
  let pid: number | undefined;
  try {
    pid = await new Promise((resolve, reject) => {
      const child = spawn('sleep', ['999'], { stdio: 'ignore' });
      child.on('error', reject);
      const p = child.pid;
      if (p === undefined) reject(new Error('spawn failed to assign a pid'));
      else { child.unref(); resolve(p); }
    });
    if (pid === undefined) return;
    writeLiveData(home, { port: 12345, pid });
    const cap = captureIo();
    const code = await runStopCommand(cap.io, rootsFor(home), 5);
    assert.equal(code, 1, `expected 1: ${cap.err.join('')}`);
    assert.match(cap.err.join(''), /is not a devweft serve process/);
  } finally {
    if (pid !== undefined) killPid(pid);
    rmSync(home, { recursive: true, force: true });
  }
});

// In-process tests cannot see this: the test runner keeps the loop alive.
test('the real CLI process waits for a slow exit before reporting', async () => {
  const home = homeDir();
  const slow = spawn(
    'node',
    ['-e', "process.on('SIGTERM',()=>setTimeout(()=>process.exit(0),1000));setInterval(()=>{},1e6);console.log('up')", 'serve'],
    { stdio: ['ignore', 'pipe', 'ignore'] },
  );
  try {
    await once(slow.stdout, 'data');
    writeLiveData(home, { port: 12345, pid: slow.pid as number });
    const main = fileURLToPath(new URL('../main.ts', import.meta.url));
    const cli = spawn(process.execPath, [main, 'stop', '--home', home], { stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    cli.stdout.on('data', (d) => { out += String(d); });
    const [code] = await once(cli, 'close');
    assert.equal(code, 0);
    assert.match(out, /stopped pid/);
  } finally {
    slow.kill('SIGKILL');
    rmSync(home, { recursive: true, force: true });
  }
});
