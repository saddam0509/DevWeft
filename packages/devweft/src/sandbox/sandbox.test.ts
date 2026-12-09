import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createSandboxBackend } from './index.ts';

const linuxOnly = process.platform !== 'linux';

async function collect(stream: NodeJS.ReadableStream | null): Promise<string> {
  assert.ok(stream, 'expected a piped stream');
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(chunk as Buffer);
  return Buffer.concat(chunks).toString('utf8');
}

function firstLineWhen(stream: NodeJS.ReadableStream | null, pattern: RegExp, timeoutMs = 15000): Promise<string> {
  assert.ok(stream, 'expected a piped stream');
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timed out waiting for output')), timeoutMs);
    let buffer = '';
    stream.on('data', (chunk: Buffer) => {
      buffer += chunk.toString('utf8');
      const m = pattern.exec(buffer);
      if (m) {
        clearTimeout(timer);
        resolve(m[1] ?? '');
      }
    });
    stream.once('end', () => {
      clearTimeout(timer);
      reject(new Error(`stream ended before match: ${buffer}`));
    });
    stream.once('error', reject);
  });
}

function alive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

async function waitGone(pid: number, ms = 5000): Promise<boolean> {
  const deadline = Date.now() + ms;
  while (Date.now() < deadline) {
    if (!alive(pid)) return true;
    await new Promise((r) => setTimeout(r, 100));
  }
  return !alive(pid);
}

// ---------- level detection with injected probes ----------

test('levels: missing bwrap is unavailable with reason, L0 labelled reduced isolation', async () => {
  const backend = createSandboxBackend({ which: () => null });
  const levels = await backend.levels();
  const l0 = levels.find((l) => l.level === 'L0');
  const l1 = levels.find((l) => l.level === 'L1');
  assert.ok(l0?.available, 'L0 must be available');
  assert.match(l0?.label ?? '', /reduced isolation/);
  assert.equal(l1?.available, false);
  assert.match(l1?.reason ?? '', /bwrap/);
});

test('levels: failed bwrap trial is unavailable with the trial reason', async () => {
  const backend = createSandboxBackend({
    which: () => '/usr/bin/bwrap',
    bwrapTrial: () => ({ ok: false, detail: 'bwrap: setting up uid map: Permission denied' }),
  });
  const l1 = (await backend.levels()).find((l) => l.level === 'L1');
  assert.equal(l1?.available, false);
  assert.match(l1?.reason ?? '', /Permission denied/);
});

test('run at unavailable level exits sandbox-unavailable and starts no process', async () => {
  const backend = createSandboxBackend({ which: () => null });
  const handle = await backend.run({ command: '/bin/true', env: {} }, 'L1');
  assert.equal(handle.pid, undefined);
  const exit = await handle.exit;
  assert.equal(exit.reason, 'sandbox-unavailable');
  assert.match(handle.detail, /bwrap/);
});

test('win32 and darwin report every level unavailable with a platform reason', async () => {
  for (const platform of ['win32', 'darwin'] as const) {
    const backend = createSandboxBackend({
      platform,
      which: () => '/usr/bin/bwrap',
      bwrapTrial: () => ({ ok: true }),
    });
    const levels = await backend.levels();
    for (const info of levels) {
      assert.equal(info.available, false, `${platform} ${info.level} must be unavailable`);
      assert.match(info.reason ?? '', new RegExp(platform));
    }
    const handle = await backend.run({ command: '/bin/true', env: {} }, 'L0');
    assert.equal((await handle.exit).reason, 'sandbox-unavailable');
  }
});

test('L2 is reported unavailable in this task (sealed runs are a later task)', async () => {
  const backend = createSandboxBackend({ which: () => '/usr/bin/bwrap', bwrapTrial: () => ({ ok: true }) });
  const l2 = (await backend.levels()).find((l) => l.level === 'L2');
  assert.equal(l2?.available, false);
  assert.match(l2?.reason ?? '', /later task/);
});

// ---------- L0 on Linux (real) ----------

test('L0 clears the environment to the spec map', { skip: linuxOnly }, async () => {
  process.env.DW_SENTINEL = 'must-not-leak';
  try {
    const backend = createSandboxBackend();
    const handle = await backend.run(
      { command: '/bin/sh', args: ['-c', 'env'], env: { PATH: '/usr/bin:/bin', DW_TEST: 'yes' } },
      'L0',
    );
    const out = await collect(handle.stdout);
    await handle.exit;
    assert.ok(!out.includes('DW_SENTINEL'), 'foreign variable leaked into L0 worker');
    assert.ok(out.includes('DW_TEST=yes'), 'listed variable missing');
  } finally {
    delete process.env.DW_SENTINEL;
  }
});

test('L0 stop kills the whole process group and is idempotent', { skip: linuxOnly, timeout: 20000 }, async () => {
  const backend = createSandboxBackend();
  const handle = await backend.run(
    { command: '/bin/sh', args: ['-c', 'sleep 30 & echo CHILD=$!; wait'], env: { PATH: '/usr/bin:/bin' } },
    'L0',
  );
  const childPid = Number(await firstLineWhen(handle.stdout, /CHILD=(\d+)/));
  assert.ok(Number.isInteger(childPid) && childPid > 0, 'child pid not reported');
  assert.ok(alive(childPid));
  await handle.stop();
  const exit = await handle.exit;
  assert.equal(exit.reason, 'killed');
  assert.equal(await waitGone(childPid), true, 'grandchild survived stop');
  await handle.stop(); // idempotent: no throw, no new process
});

test('L0 cpu limit kills a busy loop with reason limit', { skip: linuxOnly, timeout: 20000 }, async () => {
  const backend = createSandboxBackend();
  const handle = await backend.run(
    { command: '/bin/sh', args: ['-c', 'while :; do :; done'], env: { PATH: '/usr/bin:/bin' }, limits: { cpuSeconds: 1 } },
    'L0',
  );
  const exit = await handle.exit;
  assert.equal(exit.reason, 'limit');
  assert.match(handle.detail, /limits/);
});

test('unenforced limits are reported in detail, never silent', { skip: linuxOnly }, async () => {
  const backend = createSandboxBackend({ systemdScope: () => false, prlimitAvailable: () => false });
  const handle = await backend.run(
    { command: '/bin/true', env: {}, limits: { cpuSeconds: 2, tasksMax: 16 } },
    'L0',
  );
  assert.equal((await handle.exit).reason, 'completed');
  assert.match(handle.detail, /unenforced/);
});

// ---------- L1 on Linux (real bubblewrap) ----------

test('levels: real probe agrees with an independent bwrap trial', { skip: linuxOnly }, async () => {
  const backend = createSandboxBackend();
  const l1 = (await backend.levels()).find((l) => l.level === 'L1');
  const trial = spawnSync('/usr/bin/bwrap', ['--ro-bind', '/', '/', '--proc', '/proc', '--dev', '/dev', '/bin/true']);
  const expected = existsSync('/usr/bin/bwrap') && trial.status === 0;
  assert.equal(l1?.available, expected);
});

test('L1 confines writes to listed paths and hides the real home', { skip: linuxOnly, timeout: 30000 }, async () => {
  const root = mkdtempSync(join(tmpdir(), 'dw-sbx-test-'));
  const ws = join(root, 'ws');
  const ro = join(root, 'ro');
  try {
    const { mkdirSync } = await import('node:fs');
    mkdirSync(ws, { recursive: true });
    mkdirSync(ro, { recursive: true });
    writeFileSync(join(ro, 'kept.txt'), 'kept');
    const escape = join(homedir(), 'dw-sbx-escape-test.txt');
    const script = [
      `echo ok > ${ws}/f.txt && echo wrote`,
      `echo x > ${ro}/new.txt 2>/dev/null || echo ro-refused`,
      `echo x > ${escape} 2>/dev/null; echo done`,
    ].join('; ');
    const backend = createSandboxBackend();
    const handle = await backend.run(
      {
        command: '/bin/sh',
        args: ['-c', script],
        cwd: ws,
        writablePaths: [ws],
        readOnlyPaths: [ro],
        network: true,
        env: { PATH: '/usr/bin:/bin', LANG: 'C.UTF-8' },
      },
      'L1',
    );
    const out = await collect(handle.stdout);
    const exit = await handle.exit;
    assert.equal(exit.reason, 'completed', `unexpected exit ${JSON.stringify(exit)} detail=${handle.detail}`);
    assert.ok(out.includes('wrote'), out);
    assert.ok(out.includes('ro-refused'), out);
    assert.equal(readFileSync(join(ws, 'f.txt'), 'utf8').trim(), 'ok');
    assert.equal(existsSync(join(ro, 'new.txt')), false);
    assert.equal(existsSync(escape), false, 'real home was visible/writable inside L1');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('L1 sandbox dies with its parent', { skip: linuxOnly, timeout: 30000 }, async () => {
  const root = mkdtempSync(join(tmpdir(), 'dw-sbx-die-'));
  const launcherPath = join(root, 'launcher.mjs');
  const indexUrl = pathToFileURL(join(process.cwd(), 'packages/devweft/src/sandbox/index.ts')).href;
  writeFileSync(
    launcherPath,
    [
      `import { createSandboxBackend } from ${JSON.stringify(indexUrl)};`,
      `const backend = createSandboxBackend();`,
      `const handle = await backend.run({ command: '/bin/sleep', args: ['30'], env: { PATH: '/usr/bin:/bin' } }, 'L1');`,
      `console.log('HANDLE_PID=' + handle.pid);`,
      `setInterval(() => {}, 1000);`,
    ].join('\n'),
  );
  const launcher = spawn(process.execPath, [launcherPath], { stdio: ['ignore', 'pipe', 'pipe'] });
  let sandboxPid = 0;
  try {
    const line = await new Promise<string>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('launcher never reported a pid')), 15000);
      launcher.stdout?.on('data', (d: Buffer) => {
        const m = /HANDLE_PID=(\d+)/.exec(d.toString());
        if (m) {
          clearTimeout(timer);
          resolve(m[1] ?? '');
        }
      });
      launcher.once('exit', () => {
        clearTimeout(timer);
        reject(new Error('launcher exited early'));
      });
    });
    sandboxPid = Number(line);
    assert.ok(sandboxPid > 0 && alive(sandboxPid), 'sandbox not running before parent kill');
    launcher.kill('SIGKILL');
    assert.equal(await waitGone(sandboxPid, 8000), true, 'sandbox survived its parent');
  } finally {
    try {
      launcher.kill('SIGKILL');
    } catch { /* already gone */ }
    if (sandboxPid > 0 && alive(sandboxPid)) {
      try {
        process.kill(sandboxPid, 'SIGKILL');
      } catch { /* already gone */ }
    }
    rmSync(root, { recursive: true, force: true });
  }
});

test('L1 applies resource limits instead of leaving them unenforced', { skip: linuxOnly }, async () => {
  const backend = createSandboxBackend();
  const l1 = (await backend.levels()).find((l) => l.level === 'L1');
  if (!l1?.available) return;
  const handle = await backend.run({ command: '/bin/true', env: {}, limits: { tasksMax: 64 } }, 'L1');
  const exit = await handle.exit;
  assert.equal(exit.reason, 'completed');
  assert.match(handle.detail, /limits applied/);
  assert.doesNotMatch(handle.detail, /limits unenforced/);
});

test('L1 hides the session D-Bus and user-manager sockets', { skip: linuxOnly }, async () => {
  const backend = createSandboxBackend();
  const l1 = (await backend.levels()).find((l) => l.level === 'L1');
  if (!l1?.available) return;
  const uid = process.getuid?.() ?? 0;
  const handle = await backend.run({ command: '/bin/sh', args: ['-c', `test -e /run/user/${uid}/bus && exit 3; exit 0`], env: {} }, 'L1');
  assert.equal((await handle.exit).code, 0);
});

test('L1 worker environment stays the given map even when limits use a systemd scope', { skip: linuxOnly }, async () => {
  const backend = createSandboxBackend();
  const l1 = (await backend.levels()).find((l) => l.level === 'L1');
  if (!l1?.available) return;
  const handle = await backend.run({ command: '/usr/bin/env', env: { ONLY: '1' }, limits: { tasksMax: 64 } }, 'L1');
  let out = '';
  handle.stdout?.on('data', (c: Buffer) => { out += c.toString(); });
  await handle.exit;
  // bwrap itself sets PWD; nothing else from the parent may appear.
  assert.deepEqual(out.trim().split('\n').filter((l) => !l.startsWith('PWD=')), ['ONLY=1']);
});
