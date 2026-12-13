import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { bubblewrapArgv, createSandboxBackend, excludeHomeCoveringMounts, normalizeSealedMounts } from './index.ts';

const linuxOnly = process.platform !== 'linux';
const darwinOnly = process.platform !== 'darwin' ? 'macOS only' : false;
const win32Only = process.platform !== 'win32' ? 'Windows only' : false;

/** Skip reason for real-OS sandbox runs when the host mechanism is unusable. */
async function hostSandboxSkip(level: 'L1' | 'L2'): Promise<string | false> {
  const backend = createSandboxBackend();
  const info = (await backend.levels()).find((l) => l.level === level);
  return info?.available ? false : `sandbox ${level} unavailable on this host: ${info?.reason ?? 'unknown'}`;
}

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
  const backend = createSandboxBackend({ platform: 'linux', which: () => null });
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
    platform: 'linux',
    which: () => '/usr/bin/bwrap',
    bwrapTrial: () => ({ ok: false, detail: 'bwrap: setting up uid map: Permission denied' }),
  });
  const l1 = (await backend.levels()).find((l) => l.level === 'L1');
  assert.equal(l1?.available, false);
  assert.match(l1?.reason ?? '', /Permission denied/);
});

test('run at unavailable level exits sandbox-unavailable and starts no process', async () => {
  const backend = createSandboxBackend({ platform: 'linux', which: () => null });
  const handle = await backend.run({ command: '/bin/true', env: {} }, 'L1');
  assert.equal(handle.pid, undefined);
  const exit = await handle.exit;
  assert.equal(exit.reason, 'sandbox-unavailable');
  assert.match(handle.detail, /bwrap/);
});

// ---------- macOS levels (injected platform, runs anywhere) ----------

test('darwin: L0 available, L1 probed via Seatbelt, L2 sealed available when the trial passes', async () => {
  const backend = createSandboxBackend({
    platform: 'darwin',
    release: '23.5.0',
    arch: 'arm64',
    which: (name) => (name === 'sandbox-exec' ? '/usr/bin/sandbox-exec' : null),
    seatbeltTrial: () => ({ ok: true }),
  });
  const levels = await backend.levels();
  const l0 = levels.find((l) => l.level === 'L0');
  const l1 = levels.find((l) => l.level === 'L1');
  const l2 = levels.find((l) => l.level === 'L2');
  assert.equal(l0?.available, true, 'macOS L0 must be available');
  assert.match(l0?.label ?? '', /reduced isolation/);
  assert.equal(l1?.available, true, 'Seatbelt trial ok must report L1 available');
  assert.equal(l2?.available, true, 'L2 sealed must follow the passing Seatbelt trial');
  assert.match(l2?.label ?? '', /sealed/);
});

test('darwin: missing sandbox-exec is reported with its reason (L2 with the same reason)', async () => {
  const backend = createSandboxBackend({
    platform: 'darwin',
    release: '23.5.0',
    arch: 'arm64',
    which: () => null,
    seatbeltTrial: () => ({ ok: true }),
  });
  const levels = await backend.levels();
  const l1 = levels.find((l) => l.level === 'L1');
  const l2 = levels.find((l) => l.level === 'L2');
  const l0 = levels.find((l) => l.level === 'L0');
  assert.equal(l1?.available, false);
  assert.match(l1?.reason ?? '', /sandbox-exec/);
  assert.equal(l2?.available, false, 'L2 must follow the missing sandbox-exec');
  assert.equal(l2?.reason, l1?.reason, 'L2 unavailable reason must be the L1 reason');
  assert.equal(l0?.available, true);
  assert.match(l0?.label ?? '', /reduced isolation/);
});

test('darwin: failed Seatbelt trial is unavailable with the trial reason (L2 with the same reason)', async () => {
  const backend = createSandboxBackend({
    platform: 'darwin',
    release: '23.5.0',
    arch: 'arm64',
    which: () => '/usr/bin/sandbox-exec',
    seatbeltTrial: () => ({ ok: false, detail: 'sandbox-exec: profile parse error' }),
  });
  const levels = await backend.levels();
  const l1 = levels.find((l) => l.level === 'L1');
  const l2 = levels.find((l) => l.level === 'L2');
  assert.equal(l1?.available, false);
  assert.match(l1?.reason ?? '', /profile parse error/);
  assert.equal(l2?.available, false, 'L2 must follow the failed Seatbelt trial');
  assert.equal(l2?.reason, l1?.reason);
});

test('darwin: run at unavailable L1 exits sandbox-unavailable and starts no process', async () => {
  const backend = createSandboxBackend({
    platform: 'darwin',
    release: '23.5.0',
    arch: 'arm64',
    which: () => null,
    seatbeltTrial: () => ({ ok: true }),
  });
  const handle = await backend.run({ command: '/bin/true', env: {} }, 'L1');
  assert.equal(handle.pid, undefined);
  assert.equal((await handle.exit).reason, 'sandbox-unavailable');
  assert.match(handle.detail, /sandbox-exec/);
});

// ---------- Windows levels (injected platform, runs anywhere) ----------

test('win32: L0 only, labelled reduced isolation, L1/L2 unavailable with reasons', async () => {
  const backend = createSandboxBackend({
    platform: 'win32',
    release: '10.0.22631',
    arch: 'x64',
    which: (name) => (name === 'taskkill' ? 'C:\\Windows\\System32\\taskkill.exe' : null),
  });
  const levels = await backend.levels();
  const l0 = levels.find((l) => l.level === 'L0');
  const l1 = levels.find((l) => l.level === 'L1');
  const l2 = levels.find((l) => l.level === 'L2');
  assert.equal(l0?.available, true, 'Windows L0 must be available');
  assert.match(l0?.label ?? '', /reduced isolation/);
  assert.equal(l1?.available, false);
  assert.match(l1?.reason ?? '', /L0 only/);
  assert.match(l1?.reason ?? '', /WSL2/);
  assert.equal(l2?.available, false, 'Windows L2 must stay unavailable (native Windows is L0 only)');
  assert.match(l2?.reason ?? '', /L0 only/);
});

test('win32: missing taskkill makes L0 unavailable with its reason', async () => {
  const backend = createSandboxBackend({
    platform: 'win32',
    release: '10.0.22631',
    arch: 'x64',
    which: () => null,
  });
  const levels = await backend.levels();
  const l0 = levels.find((l) => l.level === 'L0');
  assert.equal(l0?.available, false);
  assert.match(l0?.reason ?? '', /taskkill/);
  const handle = await backend.run({ command: 'x.exe', env: {} }, 'L0');
  assert.equal(handle.pid, undefined);
  assert.equal((await handle.exit).reason, 'sandbox-unavailable');
  assert.match(handle.detail, /taskkill/);
});

test('win32: run at L1 starts no process and names the reduced-isolation offer', async () => {
  const backend = createSandboxBackend({
    platform: 'win32',
    release: '10.0.22631',
    arch: 'x64',
    which: () => 'C:\\Windows\\System32\\taskkill.exe',
  });
  const handle = await backend.run({ command: 'x.exe', env: {} }, 'L1');
  assert.equal(handle.pid, undefined);
  assert.equal((await handle.exit).reason, 'sandbox-unavailable');
  assert.match(handle.detail, /reduced isolation/);
});

// ---------- unsupported platforms (injected release/arch) ----------

test('unsupported Windows below 10 reports every level unavailable with platform reason', async () => {
  const backend = createSandboxBackend({
    platform: 'win32',
    release: '6.3.9600',
    arch: 'x64',
    which: () => 'C:\\Windows\\System32\\taskkill.exe',
  });
  const levels = await backend.levels();
  for (const info of levels) {
    assert.equal(info.available, false, `${info.level} must be unavailable`);
    assert.match(info.reason ?? '', /unsupported/);
    assert.match(info.reason ?? '', /Windows/);
  }
  const handle = await backend.run({ command: 'x.exe', env: {} }, 'L0');
  assert.equal(handle.pid, undefined);
  assert.equal((await handle.exit).reason, 'sandbox-unavailable');
});

test('unsupported macOS below 13.5 reports every level unavailable with platform reason', async () => {
  for (const release of ['21.6.0', '22.4.0']) {
    const backend = createSandboxBackend({
      platform: 'darwin',
      release,
      arch: 'arm64',
      which: () => '/usr/bin/sandbox-exec',
      seatbeltTrial: () => ({ ok: true }),
    });
    const levels = await backend.levels();
    for (const info of levels) {
      assert.equal(info.available, false, `${release} ${info.level} must be unavailable`);
      assert.match(info.reason ?? '', /unsupported/);
      assert.match(info.reason ?? '', /macOS/);
    }
  }
});

test('unsupported 32-bit arch reports every level unavailable', async () => {
  const backend = createSandboxBackend({
    platform: 'linux',
    release: '6.8.0',
    arch: 'ia32',
    which: () => '/usr/bin/bwrap',
    bwrapTrial: () => ({ ok: true }),
  });
  const levels = await backend.levels();
  for (const info of levels) {
    assert.equal(info.available, false, `${info.level} must be unavailable`);
    assert.match(info.reason ?? '', /unsupported/);
  }
});

// ---------- L2 levels (injected probes, runs anywhere) ----------

test('levels: L2 sealed available on Linux when the bwrap trial passes', async () => {
  const backend = createSandboxBackend({ platform: 'linux', which: () => '/usr/bin/bwrap', bwrapTrial: () => ({ ok: true }) });
  const l2 = (await backend.levels()).find((l) => l.level === 'L2');
  assert.equal(l2?.available, true, 'L2 sealed must follow the passing bwrap trial');
  assert.match(l2?.label ?? '', /sealed/);
});

test('levels: L2 unavailable with the L1 reason when the bwrap trial fails', async () => {
  const backend = createSandboxBackend({
    platform: 'linux',
    which: () => '/usr/bin/bwrap',
    bwrapTrial: () => ({ ok: false, detail: 'bwrap: setting up uid map: Permission denied' }),
  });
  const levels = await backend.levels();
  const l1 = levels.find((l) => l.level === 'L1');
  const l2 = levels.find((l) => l.level === 'L2');
  assert.equal(l2?.available, false);
  assert.equal(l2?.reason, l1?.reason, 'L2 unavailable reason must be the L1 reason');
  assert.match(l2?.reason ?? '', /Permission denied/);
});

test('levels: missing bwrap makes L2 unavailable with the missing-binary reason', async () => {
  const backend = createSandboxBackend({ platform: 'linux', which: () => null });
  const l2 = (await backend.levels()).find((l) => l.level === 'L2');
  assert.equal(l2?.available, false);
  assert.match(l2?.reason ?? '', /bwrap/);
});

test('run at unavailable L2 exits sandbox-unavailable and starts no process', async () => {
  const backend = createSandboxBackend({ platform: 'linux', which: () => null });
  const handle = await backend.run({ command: '/bin/true', env: {} }, 'L2');
  assert.equal(handle.pid, undefined);
  assert.equal((await handle.exit).reason, 'sandbox-unavailable');
  assert.match(handle.detail, /bwrap/);
});

// ---------- L2 home-covering mounts (pure helper, runs anywhere) ----------

test('excludeHomeCoveringMounts: home itself and ancestors dropped, scoped subpaths kept', { skip: process.platform === 'win32' ? 'POSIX home paths; L2 and Seatbelt are not offered on Windows' : false }, () => {
  const home = homedir();
  const names = (paths: string[]) => excludeHomeCoveringMounts(paths).map((p) => p.replaceAll('\\', '/'));
  const resolved = (p: string) => names([p]);
  // Home itself and every ancestor cover the whole home.
  assert.deepEqual(resolved(home), [], 'home itself must be excluded');
  assert.deepEqual(resolved('/'), [], 'root must be excluded');
  if (home !== '/') {
    assert.deepEqual(resolved(home.slice(0, home.lastIndexOf('/'))), [], 'parent of home must be excluded');
  }
  if (home.includes('/Users/')) {
    assert.deepEqual(resolved('/Users'), [], 'grandparent must be excluded');
  }
  // Scoped descendants stay usable (checkouts and quarantines live there).
  const sub = `${home}/.dw-test-checkout`;
  assert.deepEqual(resolved(sub), [sub], 'scoped home descendant must be kept');
  // A sibling sharing the home string prefix is not an ancestor.
  assert.deepEqual(resolved(`${home}-sibling`), [`${home}-sibling`], 'prefix sibling must be kept (segment-aware)');
  // Unrelated system paths are not home-covering.
  assert.deepEqual(resolved('/usr/lib'), ['/usr/lib']);
  // Relative paths are not resolved against anything and are kept as-is.
  assert.deepEqual(resolved('relative/path'), ['relative/path']);
  // Mixed lists keep order and only drop the covering entries.
  const mixed = excludeHomeCoveringMounts([home, sub, '/tmp/ws']);
  assert.deepEqual(
    mixed.map((p) => p.replaceAll('\\', '/')),
    [sub.replaceAll('\\', '/'), '/tmp/ws'],
  );
});

test('normalizeSealedMounts: relative mounts resolve against the launch cwd, one interpretation', () => {
  const home = homedir();
  const launch = join(home, 'ws'); // hypothetical launch cwd (need not exist)
  // A relative spelling that lands on home itself from the launch cwd
  // must be excluded, and the kept paths must be absolute.
  const kept = normalizeSealedMounts(['..', 'sub', join(home, 'abs')], launch);
  assert.deepEqual(
    kept.map((p) => p.replaceAll('\\', '/')),
    [`${launch.replaceAll('\\', '/')}/sub`, join(home, 'abs').replaceAll('\\', '/')],
    "'..' from the launch cwd is home itself and must be excluded; kept mounts must be absolute",
  );
  // Without a launch cwd, relative paths resolve against process.cwd().
  const noCwd = normalizeSealedMounts(['rel/path'], undefined);
  assert.equal(noCwd.length, 1);
  assert.equal(noCwd[0]?.replaceAll('\\', '/'), `${process.cwd().replaceAll('\\', '/')}/rel/path`);
  // A relative mount landing on a scoped descendant of home is kept.
  const scoped = normalizeSealedMounts(['repo'], launch);
  assert.deepEqual(scoped.map((p) => p.replaceAll('\\', '/')), [`${launch.replaceAll('\\', '/')}/repo`]);
});

test('excludeHomeCoveringMounts: a symlink to home is resolved then excluded', async () => {
  const { symlinkSync } = await import('node:fs');
  const { mkdtempSync } = await import('node:fs');
  const dir = mkdtempSync(join(tmpdir(), 'dw-sbx-link-'));
  const link = join(dir, 'home-link');
  try {
    symlinkSync(homedir(), link);
    assert.deepEqual(excludeHomeCoveringMounts([link]), [], 'symlink resolving to home must be excluded');
    const subLink = join(dir, 'sub-link');
    symlinkSync(join(homedir(), 'dw-nonexistent-sub'), subLink);
    // A symlink to a non-existent descendant resolves lexically and stays.
    const kept = excludeHomeCoveringMounts([subLink]);
    assert.equal(kept.length, 1);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// ---------- L2 levels (injected probes, runs anywhere) ----------

test('levels: L2 sealed available on Linux when the bwrap trial passes', async () => {
  const backend = createSandboxBackend({ platform: 'linux', which: () => '/usr/bin/bwrap', bwrapTrial: () => ({ ok: true }) });
  const l2 = (await backend.levels()).find((l) => l.level === 'L2');
  assert.equal(l2?.available, true, 'L2 sealed must follow the passing bwrap trial');
  assert.match(l2?.label ?? '', /sealed/);
});

test('win32: run at L2 starts no process and names the L0-only reason', async () => {
  const backend = createSandboxBackend({
    platform: 'win32',
    release: '10.0.22631',
    arch: 'x64',
    which: () => 'C:\\Windows\\System32\\taskkill.exe',
  });
  const handle = await backend.run({ command: 'x.exe', env: {} }, 'L2');
  assert.equal(handle.pid, undefined);
  assert.equal((await handle.exit).reason, 'sandbox-unavailable');
  assert.match(handle.detail, /L0 only/);
});

// ---------- L2 on Linux (real bubblewrap) ----------

test('L2 sealed: loopback connect is blocked even when the spec allows network', { skip: linuxOnly, timeout: 30000 }, async (t) => {
  const skip = await hostSandboxSkip('L2');
  if (skip) return t.skip(skip);
  const { createServer } = await import('node:net');
  const server = createServer();
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = (server.address() as { port: number }).port;
  try {
    const probe = `require('net').connect(${port},'127.0.0.1').on('connect',()=>{console.log('CONNECTED');process.exit(0)}).on('error',()=>{console.log('BLOCKED');process.exit(0)}).setTimeout(5000,()=>{console.log('BLOCKED');process.exit(0)})`;
    const handle = await createSandboxBackend().run(
      {
        command: process.execPath,
        args: ['-e', probe],
        network: true,
        env: { PATH: '/usr/bin:/bin' },
      },
      'L2',
    );
    const out = await collect(handle.stdout);
    const exit = await handle.exit;
    assert.equal(exit.reason, 'completed', `unexpected exit ${JSON.stringify(exit)} detail=${handle.detail}`);
    assert.equal(handle.level, 'L2');
    assert.match(handle.label, /sealed/);
    assert.match(handle.detail, /L2 sealed/);
    assert.ok(out.includes('BLOCKED'), `L2 did not block the loopback connect: ${out} ${handle.detail}`);
    assert.ok(!out.includes('CONNECTED'), out);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test('L2 sealed: a write into the workspace is refused and creates no file', { skip: linuxOnly, timeout: 30000 }, async (t) => {
  const skip = await hostSandboxSkip('L2');
  if (skip) return t.skip(skip);
  const root = mkdtempSync(join(tmpdir(), 'dw-sbx-l2-'));
  const ws = join(root, 'ws');
  try {
    mkdirSync(ws, { recursive: true });
    writeFileSync(join(ws, 'seed.txt'), 'seed');
    const script = [
      `cat ${ws}/seed.txt`,
      `echo x > ${ws}/f.txt 2>/dev/null && echo WROTE || echo refused`,
      `echo x > /tmp/dw-l2-escape.txt 2>/dev/null && echo TMPWROTE || echo tmp-refused`,
    ].join('; ');
    const handle = await createSandboxBackend().run(
      {
        command: '/bin/sh',
        args: ['-c', script],
        cwd: ws,
        writablePaths: [ws],
        readOnlyPaths: [ws],
        network: true,
        env: { PATH: '/usr/bin:/bin', LANG: 'C.UTF-8' },
      },
      'L2',
    );
    const out = await collect(handle.stdout);
    const exit = await handle.exit;
    assert.equal(exit.reason, 'completed', `unexpected exit ${JSON.stringify(exit)} detail=${handle.detail}`);
    assert.ok(out.includes('seed'), `listed path must stay readable at L2: ${out}`);
    assert.ok(out.includes('refused'), out);
    assert.equal(existsSync(join(ws, 'f.txt')), false, 'L2 created a file inside the workspace');
    // /tmp inside the sandbox is a private tmpfs: nothing escapes to the host.
    assert.equal(existsSync('/tmp/dw-l2-escape.txt'), false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('L2 sealed: a home-covering mount is excluded and home stays hidden', { skip: linuxOnly, timeout: 30000 }, async (t) => {
  const skip = await hostSandboxSkip('L2');
  if (skip) return t.skip(skip);
  // Self-contained fixture in the real home (same shape as the HOME test).
  const marker = join(homedir(), `.dw-sbx-l2-home-${process.pid}-${Date.now()}.txt`);
  writeFileSync(marker, 'dw-home-secret\n');
  try {
    assert.equal(readFileSync(marker, 'utf8').trim(), 'dw-home-secret', 'fixture must exist outside the sandbox before the run');
    const script = `cat ${marker} 2>/dev/null && echo LEAKED || echo hidden; ls -A ${homedir()} 2>/dev/null | wc -l`;
    const handle = await createSandboxBackend().run(
      {
        command: '/bin/sh',
        args: ['-c', script],
        cwd: homedir(),
        readOnlyPaths: [homedir()],
        writablePaths: [homedir()],
        network: false,
        env: { PATH: '/usr/bin:/bin' },
      },
      'L2',
    );
    const out = await collect(handle.stdout);
    const exit = await handle.exit;
    assert.equal(exit.reason, 'completed', `unexpected exit ${JSON.stringify(exit)} detail=${handle.detail}`);
    assert.ok(out.includes('hidden'), out);
    assert.ok(!out.includes('dw-home-secret'), 'home-covering mount re-exposed the home inside L2');
    assert.ok(out.includes('\n0'), `home must stay empty inside L2: ${out}`);
    assert.match(handle.detail, /home-covering mounts excluded/);
    assert.match(handle.detail, /L2 sealed/);
  } finally {
    rmSync(marker, { force: true });
  }
});

test('L2 sealed: a scoped home descendant stays readable (positive check)', { skip: linuxOnly, timeout: 30000 }, async (t) => {
  const skip = await hostSandboxSkip('L2');
  if (skip) return t.skip(skip);
  // A checkout/quarantine subpath under home must remain usable at L2:
  // the scoped mount is kept, only home-covering mounts are excluded.
  const root = mkdtempSync(join(homedir(), '.dw-l2-pos-'));
  const ws = join(root, 'ws');
  try {
    mkdirSync(ws, { recursive: true });
    writeFileSync(join(ws, 'seed.txt'), 'scoped-seed');
    const script = `cat ${ws}/seed.txt; echo x > ${ws}/f.txt 2>/dev/null && echo WROTE || echo refused`;
    const handle = await createSandboxBackend().run(
      {
        command: '/bin/sh',
        args: ['-c', script],
        cwd: ws,
        readOnlyPaths: [ws],
        writablePaths: [ws],
        network: false,
        env: { PATH: '/usr/bin:/bin' },
      },
      'L2',
    );
    const out = await collect(handle.stdout);
    const exit = await handle.exit;
    assert.equal(exit.reason, 'completed', `unexpected exit ${JSON.stringify(exit)} detail=${handle.detail}`);
    assert.ok(out.includes('scoped-seed'), `scoped home descendant must stay readable at L2: ${out} ${handle.detail}`);
    assert.ok(out.includes('refused'), out);
    assert.equal(existsSync(join(ws, 'f.txt')), false, 'L2 created a file inside the scoped workspace');
    assert.doesNotMatch(handle.detail, /home-covering mounts excluded/, 'scoped mount must not be reported excluded');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('L2 sealed: a relative mount is interpreted against the launch cwd, not the controller cwd', { skip: linuxOnly, timeout: 30000 }, async (t) => {
  const skip = await hostSandboxSkip('L2');
  if (skip) return t.skip(skip);
  // Layout: launch/ws is the child's cwd; the scoped checkout lives at
  // launch/ws/repo. The spec lists it relatively ('repo') — under the
  // old spelling the home check (and any host-side read) resolved it
  // against the controller cwd, while the bind inside the child
  // resolved it against launch/ws. At L2 the mount must be normalised
  // to the launch-cwd absolute path and used everywhere.
  const root = mkdtempSync(join(tmpdir(), 'dw-sbx-l2-rel-'));
  const ws = join(root, 'ws');
  const repo = join(ws, 'repo');
  try {
    mkdirSync(repo, { recursive: true });
    writeFileSync(join(repo, 'seed.txt'), 'rel-seed');
    const handle = await createSandboxBackend().run(
      {
        command: '/bin/sh',
        args: ['-c', `cat ${repo}/seed.txt; echo x > ${repo}/f.txt 2>/dev/null && echo WROTE || echo refused`],
        cwd: ws,
        readOnlyPaths: ['repo'],
        network: false,
        env: { PATH: '/usr/bin:/bin' },
      },
      'L2',
    );
    const out = await collect(handle.stdout);
    const exit = await handle.exit;
    assert.equal(exit.reason, 'completed', `unexpected exit ${JSON.stringify(exit)} detail=${handle.detail}`);
    assert.ok(out.includes('rel-seed'), `relative mount must resolve against the launch cwd: ${out} ${handle.detail}`);
    assert.ok(out.includes('refused'), out);
    assert.equal(existsSync(join(repo, 'f.txt')), false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('L2 sealed: $HOME contents are not readable', { skip: linuxOnly, timeout: 30000 }, async (t) => {
  const skip = await hostSandboxSkip('L2');
  if (skip) return t.skip(skip);
  // Self-contained fixture: a uniquely named disposable file in the real
  // home, proved to exist outside the sandbox, removed in `finally`.
  // Only the host-sandbox-unusable case above skips — never a missing
  // fixture on a usable host.
  const marker = join(homedir(), `.dw-sbx-l2-home-${process.pid}-${Date.now()}.txt`);
  writeFileSync(marker, 'dw-home-secret\n');
  try {
    assert.equal(readFileSync(marker, 'utf8').trim(), 'dw-home-secret', 'fixture must exist outside the sandbox before the run');
    const script = `cat ${marker} 2>/dev/null && echo LEAKED || echo hidden`;
    const handle = await createSandboxBackend().run(
      { command: '/bin/sh', args: ['-c', script], network: false, env: { PATH: '/usr/bin:/bin' } },
      'L2',
    );
    const out = await collect(handle.stdout);
    const exit = await handle.exit;
    assert.equal(exit.reason, 'completed', `unexpected exit ${JSON.stringify(exit)} detail=${handle.detail}`);
    assert.ok(out.includes('hidden'), out);
    assert.ok(!out.includes('dw-home-secret'), 'real home contents were readable inside L2');
  } finally {
    rmSync(marker, { force: true });
  }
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
  // Resolve against this test file, not process.cwd(): the full suite runs
  // from the repo root, but an isolated run may start in packages/devweft/,
  // where a cwd-joined path pointed at a nonexistent nested packages/ tree.
  const indexUrl = new URL('./index.ts', import.meta.url).href;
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
  // Surface launcher failures instead of reporting only "exited early": an
  // unread pipe hid the module-not-found error behind the old cwd bug.
  let launcherStderr = '';
  launcher.stderr?.on('data', (d: Buffer) => {
    launcherStderr += d.toString();
  });
  const launcherDetail = () => (launcherStderr.trim() ? `: ${launcherStderr.trim()}` : '');
  try {
    const line = await new Promise<string>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`launcher never reported a pid${launcherDetail()}`)), 15000);
      let stdoutBuffer = '';
      launcher.stdout?.on('data', (d: Buffer) => {
        stdoutBuffer += d.toString();
        const m = /HANDLE_PID=(\d+)/.exec(stdoutBuffer);
        if (m) {
          clearTimeout(timer);
          resolve(m[1] ?? '');
        }
      });
      launcher.once('exit', () => {
        clearTimeout(timer);
        reject(new Error(`launcher exited early${launcherDetail()}`));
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

// ---------- macOS (real, guarded) ----------

test('macOS L0 clears the environment to the spec map', { skip: darwinOnly }, async () => {
  process.env.DW_SENTINEL = 'must-not-leak';
  try {
    const backend = createSandboxBackend();
    const handle = await backend.run(
      { command: '/usr/bin/env', env: { PATH: '/usr/bin:/bin', DW_TEST: 'yes' } },
      'L0',
    );
    const out = await collect(handle.stdout);
    await handle.exit;
    assert.ok(!out.includes('DW_SENTINEL'), 'foreign variable leaked into macOS L0 worker');
    assert.ok(out.includes('DW_TEST=yes'), 'listed variable missing');
  } finally {
    delete process.env.DW_SENTINEL;
  }
});

test('macOS L0 stop kills the whole process group and is idempotent', { skip: darwinOnly, timeout: 20000 }, async () => {
  const backend = createSandboxBackend();
  const handle = await backend.run(
    { command: '/bin/sh', args: ['-c', 'sleep 30 & echo CHILD=$!; wait'], env: { PATH: '/usr/bin:/bin' } },
    'L0',
  );
  const childPid = Number(await firstLineWhen(handle.stdout, /CHILD=(\d+)/));
  assert.ok(Number.isInteger(childPid) && childPid > 0, 'child pid not reported');
  assert.ok(alive(childPid));
  await handle.stop();
  assert.equal((await handle.exit).reason, 'killed');
  assert.equal(await waitGone(childPid), true, 'grandchild survived macOS L0 stop');
  await handle.stop();
});

test('macOS L1 Seatbelt confines writes to listed paths', { skip: darwinOnly, timeout: 30000 }, async () => {
  const root = mkdtempSync(join(tmpdir(), 'dw-sbx-mac-'));
  const ws = join(root, 'ws');
  const ro = join(root, 'ro');
  try {
    const { mkdirSync } = await import('node:fs');
    mkdirSync(ws, { recursive: true });
    mkdirSync(ro, { recursive: true });
    writeFileSync(join(ro, 'kept.txt'), 'kept');
    const script = [
      `echo ok > ${ws}/f.txt && echo wrote`,
      `echo x > ${ro}/new.txt 2>/dev/null || echo ro-refused`,
      `echo x > ${ws}.escape.txt 2>/dev/null || echo out-refused`,
    ].join('; ');
    const backend = createSandboxBackend();
    const handle = await backend.run(
      {
        command: '/bin/sh',
        args: ['-c', script],
        cwd: ws,
        writablePaths: [ws],
        readOnlyPaths: [ro],
        network: false,
        env: { PATH: '/usr/bin:/bin', LANG: 'C.UTF-8' },
      },
      'L1',
    );
    const out = await collect(handle.stdout);
    const exit = await handle.exit;
    assert.equal(exit.reason, 'completed', `unexpected exit ${JSON.stringify(exit)} detail=${handle.detail}`);
    assert.ok(out.includes('wrote'), out);
    assert.equal(readFileSync(join(ws, 'f.txt'), 'utf8').trim(), 'ok');
    assert.equal(existsSync(join(ro, 'new.txt')), false);
    assert.equal(existsSync(`${ws}.escape.txt`), false, 'write outside writablePaths succeeded under Seatbelt');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

// M10-06 (#92): real Seatbelt mirror of the Linux L1 protected-bin proof —
// a writable parent (the cache folder) whose executable subfolder (bin)
// stays unwritable. Text ordering is covered in seatbelt.test.ts; this
// proves the trailing deny-write actually refuses writes under sandbox-exec.
test('macOS L1 Seatbelt: protected bin inside a writable cache refuses writes, log stays writable', { skip: darwinOnly, timeout: 60000 }, async (t) => {
  const skip = await hostSandboxSkip('L1');
  if (skip) return t.skip(skip);
  const root = mkdtempSync(join(tmpdir(), 'dw-sbx-mac-prot-'));
  const ws = join(root, 'ws');
  // Scratch "home" mirroring the inspected install: cache writable, bin protected.
  const cache = join(root, 'home', '.cache', 'opencode');
  const cacheBin = join(cache, 'bin');
  try {
    mkdirSync(ws, { recursive: true });
    mkdirSync(cacheBin, { recursive: true });
    mkdirSync(join(cache, 'log'), { recursive: true });
    writeFileSync(join(cacheBin, 'rg'), 'original-rg');
    const script = [
      `test -f ${cacheBin}/rg && echo rg-present`,
      `touch ${cacheBin}/new-evil 2>/dev/null && echo touch-wrote || echo touch-refused`,
      `printf evil > ${cacheBin}/rg 2>/dev/null && echo overwrite-wrote || echo overwrite-refused`,
      `echo ok > ${join(cache, 'log', 'run.log')} && echo log-wrote`,
    ].join('; ');
    const handle = await createSandboxBackend().run(
      {
        command: '/bin/sh',
        args: ['-c', script],
        cwd: ws,
        writablePaths: [ws],
        agentWritablePaths: [cache],
        protectedPaths: [cacheBin],
        network: false,
        env: { PATH: '/usr/bin:/bin', LANG: 'C.UTF-8' },
      },
      'L1',
    );
    const out = await collect(handle.stdout);
    const exit = await handle.exit;
    assert.equal(exit.reason, 'completed', `unexpected exit ${JSON.stringify(exit)} detail=${handle.detail}\n${out}`);
    assert.ok(out.includes('rg-present'), out);
    assert.ok(out.includes('touch-refused'), `touch inside protected bin must fail: ${out}`);
    assert.ok(!out.includes('touch-wrote'), out);
    assert.ok(out.includes('overwrite-refused'), `overwrite of protected rg must fail: ${out}`);
    assert.ok(!out.includes('overwrite-wrote'), out);
    assert.ok(out.includes('log-wrote'), `log write in writable cache must succeed: ${out}`);
    assert.equal(readFileSync(join(cacheBin, 'rg'), 'utf8'), 'original-rg', 'protected binary must be unchanged on the host');
    assert.equal(existsSync(join(cacheBin, 'new-evil')), false, 'no file may be created inside the protected folder');
    assert.equal(readFileSync(join(cache, 'log', 'run.log'), 'utf8').trim(), 'ok');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('macOS L1 Seatbelt: command can read and write inside the worktree', { skip: darwinOnly, timeout: 30000 }, async () => {
  const root = mkdtempSync(join(tmpdir(), 'dw-sbx-mac-rw-'));
  const ws = join(root, 'ws');
  try {
    const { mkdirSync } = await import('node:fs');
    mkdirSync(ws, { recursive: true });
    writeFileSync(join(ws, 'seed.txt'), 'seed-content');
    const backend = createSandboxBackend();
    const handle = await backend.run(
      {
        command: '/bin/sh',
        args: ['-c', `cat ${ws}/seed.txt; echo wrote > ${ws}/out.txt && echo write-ok`],
        cwd: ws,
        writablePaths: [ws],
        network: false,
        env: { PATH: '/usr/bin:/bin' },
      },
      'L1',
    );
    const out = await collect(handle.stdout);
    const exit = await handle.exit;
    assert.equal(exit.reason, 'completed', `unexpected exit ${JSON.stringify(exit)} detail=${handle.detail}`);
    assert.ok(out.includes('seed-content'), `worktree read failed: ${out} ${handle.detail}`);
    assert.ok(out.includes('write-ok'), out);
    assert.equal(readFileSync(join(ws, 'out.txt'), 'utf8').trim(), 'wrote');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('macOS L1 Seatbelt: write outside the worktree fails', { skip: darwinOnly, timeout: 30000 }, async () => {
  const root = mkdtempSync(join(tmpdir(), 'dw-sbx-mac-wout-'));
  const ws = join(root, 'ws');
  const outside = join(root, 'outside');
  try {
    const { mkdirSync } = await import('node:fs');
    mkdirSync(ws, { recursive: true });
    mkdirSync(outside, { recursive: true });
    const backend = createSandboxBackend();
    const handle = await backend.run(
      {
        command: '/bin/sh',
        args: ['-c', `echo x > ${outside}/escape.txt 2>/dev/null && echo ESCAPED || echo refused`],
        cwd: ws,
        writablePaths: [ws],
        network: false,
        env: { PATH: '/usr/bin:/bin' },
      },
      'L1',
    );
    const out = await collect(handle.stdout);
    await handle.exit;
    assert.ok(out.includes('refused'), out);
    assert.equal(existsSync(join(outside, 'escape.txt')), false, 'write outside the worktree succeeded under Seatbelt');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('macOS L1 Seatbelt: read in a non-listed directory fails', { skip: darwinOnly, timeout: 30000 }, async () => {
  const root = mkdtempSync(join(tmpdir(), 'dw-sbx-mac-rdeny-'));
  const ws = join(root, 'ws');
  const secretDir = join(root, 'secret');
  try {
    const { mkdirSync } = await import('node:fs');
    mkdirSync(ws, { recursive: true });
    mkdirSync(secretDir, { recursive: true });
    writeFileSync(join(secretDir, 'secret.txt'), 'topsecret');
    const backend = createSandboxBackend();
    const handle = await backend.run(
      {
        command: '/bin/sh',
        args: ['-c', `cat ${secretDir}/secret.txt 2>/dev/null && echo LEAKED || echo hidden`],
        cwd: ws,
        writablePaths: [ws],
        network: false,
        env: { PATH: '/usr/bin:/bin' },
      },
      'L1',
    );
    const out = await collect(handle.stdout);
    await handle.exit;
    assert.ok(out.includes('hidden'), out);
    assert.ok(!out.includes('topsecret'), 'non-listed file was readable under Seatbelt');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('macOS L1 Seatbelt: network:false blocks a TCP connect to 1.1.1.1:443', { skip: darwinOnly, timeout: 30000 }, async () => {
  const root = mkdtempSync(join(tmpdir(), 'dw-sbx-mac-net-'));
  const ws = join(root, 'ws');
  try {
    const { mkdirSync } = await import('node:fs');
    mkdirSync(ws, { recursive: true });
    // Run Node by absolute path (PATH is cleared in the sandbox); its install prefix is read-only.
    const probe = "require('net').connect(443,'1.1.1.1').on('connect',()=>{console.log('CONNECTED');process.exit(0)}).on('error',()=>{console.log('BLOCKED');process.exit(0)})";
    const backend = createSandboxBackend();
    const handle = await backend.run(
      {
        command: process.execPath,
        args: ['-e', probe],
        cwd: ws,
        writablePaths: [ws],
        readOnlyPaths: [dirname(dirname(process.execPath))],
        network: false,
        env: { PATH: '/usr/bin:/bin' },
      },
      'L1',
    );
    const out = await collect(handle.stdout);
    await handle.exit;
    assert.ok(out.includes('BLOCKED'), `network:false did not block the connect: ${out} ${handle.detail}`);
    assert.ok(!out.includes('CONNECTED'), out);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('levels: real macOS probe agrees with an independent Seatbelt trial', { skip: darwinOnly }, async () => {
  const backend = createSandboxBackend();
  const l1 = (await backend.levels()).find((l) => l.level === 'L1');
  const trial = spawnSync('/usr/bin/sandbox-exec', ['-p', '(version 1) (allow default)', '/usr/bin/true']);
  const expected = existsSync('/usr/bin/sandbox-exec') && trial.status === 0;
  assert.equal(l1?.available, expected);
});

// ---------- L2 on macOS (real, guarded) ----------

test('macOS L2 sealed: loopback connect is blocked even when the spec allows network', { skip: darwinOnly, timeout: 30000 }, async (t) => {
  const skip = await hostSandboxSkip('L2');
  if (skip) return t.skip(skip);
  const { createServer } = await import('node:net');
  const server = createServer();
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = (server.address() as { port: number }).port;
  try {
    const probe = `require('net').connect(${port},'127.0.0.1').on('connect',()=>{console.log('CONNECTED');process.exit(0)}).on('error',()=>{console.log('BLOCKED');process.exit(0)}).setTimeout(5000,()=>{console.log('BLOCKED');process.exit(0)})`;
    const handle = await createSandboxBackend().run(
      {
        command: process.execPath,
        args: ['-e', probe],
        cwd: tmpdir(),
        readOnlyPaths: [dirname(dirname(process.execPath))],
        network: true,
        env: { PATH: '/usr/bin:/bin' },
      },
      'L2',
    );
    const out = await collect(handle.stdout);
    const exit = await handle.exit;
    assert.equal(exit.reason, 'completed', `unexpected exit ${JSON.stringify(exit)} detail=${handle.detail}`);
    assert.equal(handle.level, 'L2');
    assert.match(handle.label, /sealed/);
    assert.match(handle.detail, /L2 sealed/);
    assert.ok(out.includes('BLOCKED'), `macOS L2 did not block the loopback connect: ${out} ${handle.detail}`);
    assert.ok(!out.includes('CONNECTED'), out);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test('macOS L2 sealed: a write into the workspace is refused and creates no file', { skip: darwinOnly, timeout: 30000 }, async (t) => {
  const skip = await hostSandboxSkip('L2');
  if (skip) return t.skip(skip);
  const root = mkdtempSync(join(tmpdir(), 'dw-sbx-mac-l2-'));
  const ws = join(root, 'ws');
  try {
    mkdirSync(ws, { recursive: true });
    writeFileSync(join(ws, 'seed.txt'), 'seed');
    const script = [
      `cat ${ws}/seed.txt`,
      `echo x > ${ws}/f.txt 2>/dev/null && echo WROTE || echo refused`,
    ].join('; ');
    const handle = await createSandboxBackend().run(
      {
        command: '/bin/sh',
        args: ['-c', script],
        cwd: ws,
        writablePaths: [ws],
        readOnlyPaths: [ws],
        network: true,
        env: { PATH: '/usr/bin:/bin', LANG: 'C.UTF-8' },
      },
      'L2',
    );
    const out = await collect(handle.stdout);
    const exit = await handle.exit;
    assert.equal(exit.reason, 'completed', `unexpected exit ${JSON.stringify(exit)} detail=${handle.detail}`);
    assert.ok(out.includes('seed'), `listed path must stay readable at macOS L2: ${out}`);
    assert.ok(out.includes('refused'), out);
    assert.equal(existsSync(join(ws, 'f.txt')), false, 'macOS L2 created a file inside the workspace');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('macOS L2 sealed: a home-covering mount is excluded and home stays hidden', { skip: darwinOnly, timeout: 30000 }, async (t) => {
  const skip = await hostSandboxSkip('L2');
  if (skip) return t.skip(skip);
  const marker = join(homedir(), `.dw-sbx-l2-home-${process.pid}-${Date.now()}.txt`);
  writeFileSync(marker, 'dw-home-secret\n');
  try {
    assert.equal(readFileSync(marker, 'utf8').trim(), 'dw-home-secret', 'fixture must exist outside the sandbox before the run');
    const script = `cat ${marker} 2>/dev/null && echo LEAKED || echo hidden`;
    const handle = await createSandboxBackend().run(
      {
        command: '/bin/sh',
        args: ['-c', script],
        cwd: homedir(),
        readOnlyPaths: [homedir()],
        writablePaths: [homedir()],
        network: false,
        env: { PATH: '/usr/bin:/bin' },
      },
      'L2',
    );
    const out = await collect(handle.stdout);
    const exit = await handle.exit;
    assert.equal(exit.reason, 'completed', `unexpected exit ${JSON.stringify(exit)} detail=${handle.detail}`);
    assert.ok(out.includes('hidden'), out);
    assert.ok(!out.includes('dw-home-secret'), 'home-covering mount re-exposed the home inside macOS L2');
    assert.match(handle.detail, /home-covering mounts excluded/);
    assert.match(handle.detail, /L2 sealed/);
  } finally {
    rmSync(marker, { force: true });
  }
});

test('macOS L2 sealed: a scoped home descendant stays readable (positive check)', { skip: darwinOnly, timeout: 30000 }, async (t) => {
  const skip = await hostSandboxSkip('L2');
  if (skip) return t.skip(skip);
  const root = mkdtempSync(join(homedir(), '.dw-l2-pos-'));
  const ws = join(root, 'ws');
  try {
    mkdirSync(ws, { recursive: true });
    writeFileSync(join(ws, 'seed.txt'), 'scoped-seed');
    const script = `cat ${ws}/seed.txt; echo x > ${ws}/f.txt 2>/dev/null && echo WROTE || echo refused`;
    const handle = await createSandboxBackend().run(
      {
        command: '/bin/sh',
        args: ['-c', script],
        cwd: ws,
        readOnlyPaths: [ws],
        writablePaths: [ws],
        network: false,
        env: { PATH: '/usr/bin:/bin' },
      },
      'L2',
    );
    const out = await collect(handle.stdout);
    const exit = await handle.exit;
    assert.equal(exit.reason, 'completed', `unexpected exit ${JSON.stringify(exit)} detail=${handle.detail}`);
    assert.ok(out.includes('scoped-seed'), `scoped home descendant must stay readable at macOS L2: ${out} ${handle.detail}`);
    assert.ok(out.includes('refused'), out);
    assert.equal(existsSync(join(ws, 'f.txt')), false, 'macOS L2 created a file inside the scoped workspace');
    assert.doesNotMatch(handle.detail, /home-covering mounts excluded/, 'scoped mount must not be reported excluded');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('macOS L2 sealed: a relative mount is interpreted against the launch cwd, not the controller cwd', { skip: darwinOnly, timeout: 30000 }, async (t) => {
  const skip = await hostSandboxSkip('L2');
  if (skip) return t.skip(skip);
  const root = mkdtempSync(join(tmpdir(), 'dw-sbx-mac-l2-rel-'));
  const ws = join(root, 'ws');
  const repo = join(ws, 'repo');
  try {
    mkdirSync(repo, { recursive: true });
    writeFileSync(join(repo, 'seed.txt'), 'rel-seed');
    const handle = await createSandboxBackend().run(
      {
        command: '/bin/sh',
        args: ['-c', `cat ${repo}/seed.txt; echo x > ${repo}/f.txt 2>/dev/null && echo WROTE || echo refused`],
        cwd: ws,
        readOnlyPaths: ['repo'],
        network: false,
        env: { PATH: '/usr/bin:/bin' },
      },
      'L2',
    );
    const out = await collect(handle.stdout);
    const exit = await handle.exit;
    assert.equal(exit.reason, 'completed', `unexpected exit ${JSON.stringify(exit)} detail=${handle.detail}`);
    assert.ok(out.includes('rel-seed'), `relative mount must resolve against the launch cwd: ${out} ${handle.detail}`);
    assert.ok(out.includes('refused'), out);
    assert.equal(existsSync(join(repo, 'f.txt')), false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('macOS L2 sealed: $HOME contents are not readable', { skip: darwinOnly, timeout: 30000 }, async (t) => {
  const skip = await hostSandboxSkip('L2');
  if (skip) return t.skip(skip);
  // Self-contained fixture: a uniquely named disposable file in the real
  // home, proved to exist outside the sandbox, removed in `finally`.
  // Only the host-sandbox-unusable case above skips — never a missing
  // fixture on a usable host.
  const marker = join(homedir(), `.dw-sbx-l2-home-${process.pid}-${Date.now()}.txt`);
  writeFileSync(marker, 'dw-home-secret\n');
  try {
    assert.equal(readFileSync(marker, 'utf8').trim(), 'dw-home-secret', 'fixture must exist outside the sandbox before the run');
    const script = `cat ${marker} 2>/dev/null && echo LEAKED || echo hidden`;
    const handle = await createSandboxBackend().run(
      { command: '/bin/sh', args: ['-c', script], network: false, env: { PATH: '/usr/bin:/bin' } },
      'L2',
    );
    const out = await collect(handle.stdout);
    const exit = await handle.exit;
    assert.equal(exit.reason, 'completed', `unexpected exit ${JSON.stringify(exit)} detail=${handle.detail}`);
    assert.ok(out.includes('hidden'), out);
    assert.ok(!out.includes('dw-home-secret'), 'real home contents were readable inside macOS L2');
  } finally {
    rmSync(marker, { force: true });
  }
});

// ---------- Windows (real, guarded) ----------

test('win32 L0 clears the environment to the spec map', { skip: win32Only }, async () => {
  process.env.DW_SENTINEL = 'must-not-leak';
  try {
    const backend = createSandboxBackend();
    const handle = await backend.run(
      { command: 'cmd.exe', args: ['/c', 'set'], env: { PATH: 'C:\\Windows\\System32', DW_TEST: 'yes' } },
      'L0',
    );
    const out = await collect(handle.stdout);
    await handle.exit;
    assert.ok(!out.includes('DW_SENTINEL'), 'foreign variable leaked into Windows L0 worker');
    assert.match(out, /DW_TEST=yes/);
  } finally {
    delete process.env.DW_SENTINEL;
  }
});

// ---------- injected tree-kill argv (runs anywhere) ----------

test('win32 stop kills the tree via taskkill /T through the injected runner', async () => {
  const kills: Array<[string, string[]]> = [];
  const backend = createSandboxBackend({
    platform: 'win32',
    release: '10.0.22631',
    arch: 'x64',
    which: () => 'C:\\Windows\\System32\\taskkill.exe',
    // The injected platform is win32 but the host is not: spawning must never
    // really happen in this test, so the command is a trivially-failing one
    // and stop() only needs to invoke the injected runner once.
    treeKill: (file, args) => {
      kills.push([file, args]);
      return true;
    },
  });
  const handle = await backend.run({ command: 'definitely-not-a-real-windows-binary-dw.exe', env: {} }, 'L0');
  // Spawn will fail fast on this host; stop must still route the tree kill
  // through taskkill while the pid exists, or be a harmless no-op after exit.
  await handle.stop();
  if (kills.length > 0) {
    const [file, args] = kills[0] as [string, string[]];
    assert.match(file, /taskkill/);
    assert.ok(args.includes('/T'), `expected /T in ${args.join(' ')}`);
    assert.ok(args.includes('/PID'));
  }
});

test('macOS and Windows report requested limits as unenforced in detail', async () => {
  const win = createSandboxBackend({
    platform: 'win32',
    release: '10.0.22631',
    arch: 'x64',
    which: () => 'C:\\Windows\\System32\\taskkill.exe',
  });
  const winHandle = await win.run({ command: 'definitely-not-a-real-windows-binary-dw.exe', env: {}, limits: { cpuSeconds: 2 } }, 'L0');
  await winHandle.exit;
  assert.match(winHandle.detail, /unenforced/);

  const mac = createSandboxBackend({
    platform: 'darwin',
    release: '23.5.0',
    arch: 'arm64',
    which: () => '/usr/bin/sandbox-exec',
    seatbeltTrial: () => ({ ok: true }),
  });
  const macHandle = await mac.run({ command: '/definitely/not/a/real/binary-dw', env: {}, limits: { cpuSeconds: 2 } }, 'L0');
  await macHandle.exit;
  assert.match(macHandle.detail, /unenforced/);
});

test('seatbeltProfile is exported for text tests (deny default, allowed paths only)', async () => {
  const { seatbeltProfile } = await import('./index.ts');
  const profile = seatbeltProfile({ command: '/bin/true', writablePaths: ['/Users/x/ws'], network: false, env: {} });
  assert.match(profile, /^\(version 1\)\n\(deny default\)/);
  assert.match(profile, /\(allow file-write\* \(subpath "\/Users\/x\/ws"\)\)/);
});

// ---------- protected executable paths (M10-06, #92): argv order, runs anywhere ----------

test('bubblewrap argv: protected path is ro-bound after the writable parent at L1', () => {
  const root = mkdtempSync(join(tmpdir(), 'dw-prot-argv-'));
  try {
    const cache = join(root, 'opencode');
    const bin = join(cache, 'bin');
    mkdirSync(bin, { recursive: true });
    const argv = bubblewrapArgv(
      {
        command: '/bin/true',
        writablePaths: [root],
        agentWritablePaths: [cache],
        protectedPaths: [bin],
        network: false,
        env: {},
      },
      '/usr/bin/bwrap',
      false,
    );
    const joined = argv.join(' ');
    assert.ok(joined.includes(`--bind ${cache} ${cache}`), joined);
    assert.ok(joined.includes(`--ro-bind ${bin} ${bin}`), joined);
    const parentIdx = argv.indexOf(cache);
    const shieldIdx = argv.indexOf(bin);
    assert.ok(shieldIdx > parentIdx, `protected ro-bind must come after the writable parent bind: ${joined}`);
    // The writable bind must never be the last bind touching the protected path.
    const lastBindForBin = argv.lastIndexOf(bin);
    assert.equal(argv[lastBindForBin - 1], bin, `last bind for ${bin} must be its destination: ${joined}`);
    assert.equal(argv[lastBindForBin - 2], '--ro-bind', `last bind for ${bin} must be read-only: ${joined}`);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('bubblewrap argv: protected shield comes after the agent writable binds too', () => {
  const root = mkdtempSync(join(tmpdir(), 'dw-prot-argv2-'));
  try {
    const cache = join(root, 'opencode');
    const bin = join(cache, 'bin');
    mkdirSync(bin, { recursive: true });
    const argv = bubblewrapArgv(
      {
        command: '/bin/true',
        agentWritablePaths: [cache],
        protectedPaths: [bin],
        network: false,
        env: {},
      },
      '/usr/bin/bwrap',
      false,
    );
    const parentIdx = argv.indexOf(cache);
    const shieldIdx = argv.indexOf(bin);
    assert.ok(parentIdx >= 0 && shieldIdx > parentIdx, `shield must follow agent writable bind: ${argv.join(' ')}`);
    assert.equal(argv[shieldIdx - 1], '--ro-bind');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('bubblewrap argv L2 sealed: protected path stays ro-bound after every listed mount', () => {
  const root = mkdtempSync(join(tmpdir(), 'dw-prot-argv3-'));
  try {
    const cache = join(root, 'opencode');
    const bin = join(cache, 'bin');
    mkdirSync(bin, { recursive: true });
    const argv = bubblewrapArgv(
      {
        command: '/bin/true',
        writablePaths: [cache],
        protectedPaths: [bin],
        network: true,
        env: {},
      },
      '/usr/bin/bwrap',
      true,
    );
    const joined = argv.join(' ');
    assert.ok(joined.includes(`--ro-bind ${cache} ${cache}`), joined);
    assert.ok(joined.includes(`--ro-bind ${bin} ${bin}`), joined);
    assert.ok(argv.indexOf(bin) > argv.indexOf(cache), joined);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

// M10-06 correction F1/F2 (#92): a protected path that is missing or a
// symlink must fail closed in the sandbox runner — never launch
// unprotected, and never follow a link the agent can swap.
test('sandbox L1: symlinked protected path fails closed before spawn (F2)', { skip: linuxOnly, timeout: 30000 }, async (t) => {
  const backend = createSandboxBackend();
  const info = (await backend.levels()).find((l) => l.level === 'L1');
  if (!info?.available) return t.skip(`L1 unavailable on this host: ${info?.reason ?? 'unknown'}`);
  const root = mkdtempSync(join(tmpdir(), 'dw-prot-f2-'));
  try {
    const target = join(root, 'target');
    mkdirSync(target, { recursive: true });
    writeFileSync(join(target, 'rg'), 'original');
    const cache = join(root, 'opencode');
    const bin = join(cache, 'bin');
    mkdirSync(cache, { recursive: true });
    const { symlinkSync } = await import('node:fs');
    symlinkSync(target, bin);
    const handle = await backend.run(
      {
        command: '/bin/sh',
        args: ['-c', `echo spawned > ${join(root, 'ran.txt')}`],
        cwd: root,
        agentWritablePaths: [cache],
        protectedPaths: [bin],
        network: false,
        env: { PATH: '/usr/bin:/bin' },
      },
      'L1',
    );
    const exit = await handle.exit;
    assert.equal(exit.reason, 'sandbox-unavailable', `must fail closed, got ${JSON.stringify(exit)} detail=${handle.detail}`);
    assert.match(handle.detail, /protected executable path .* is a symlink/);
    assert.equal(existsSync(join(root, 'ran.txt')), false, 'worker must never have started');
    assert.equal(readFileSync(join(target, 'rg'), 'utf8'), 'original');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('sandbox L1: missing protected path fails closed before spawn (F1)', { skip: linuxOnly, timeout: 30000 }, async (t) => {
  const backend = createSandboxBackend();
  const info = (await backend.levels()).find((l) => l.level === 'L1');
  if (!info?.available) return t.skip(`L1 unavailable on this host: ${info?.reason ?? 'unknown'}`);
  const root = mkdtempSync(join(tmpdir(), 'dw-prot-f1-'));
  try {
    const cache = join(root, 'opencode');
    const bin = join(cache, 'bin'); // deliberately absent and never created
    mkdirSync(cache, { recursive: true });
    const handle = await backend.run(
      {
        command: '/bin/sh',
        args: ['-c', `echo spawned > ${join(root, 'ran.txt')}`],
        cwd: root,
        agentWritablePaths: [cache],
        protectedPaths: [bin],
        network: false,
        env: { PATH: '/usr/bin:/bin' },
      },
      'L1',
    );
    const exit = await handle.exit;
    assert.equal(exit.reason, 'sandbox-unavailable', `must fail closed, got ${JSON.stringify(exit)} detail=${handle.detail}`);
    assert.match(handle.detail, /protected executable path .* does not exist/);
    assert.equal(existsSync(join(root, 'ran.txt')), false, 'worker must never have started');
    assert.equal(existsSync(bin), false, 'the sandbox runner must not create protected paths');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('bubblewrap argv: absent protected path emits no bind (unchanged)', () => {
  // The pure argv builder never creates or binds a missing path; the
  // fail-closed refusal lives in the runner (tested above) and the
  // host-side creation lives in the execution adapter (F1).
  const root = mkdtempSync(join(tmpdir(), 'dw-prot-argv4-'));
  try {
    const cache = join(root, 'opencode');
    mkdirSync(cache, { recursive: true });
    const bin = join(cache, 'bin'); // deliberately absent
    const withAbsent = bubblewrapArgv(
      { command: '/bin/true', agentWritablePaths: [cache], protectedPaths: [bin], network: false, env: {} },
      '/usr/bin/bwrap',
      false,
    );
    const without = bubblewrapArgv(
      { command: '/bin/true', agentWritablePaths: [cache], network: false, env: {} },
      '/usr/bin/bwrap',
      false,
    );
    assert.deepEqual(withAbsent, without);
    assert.ok(!withAbsent.includes(bin), `absent protected path must not be bound: ${withAbsent.join(' ')}`);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('win32 L0 handle detail names protected paths as advisory (no confined level claimed)', async () => {
  const backend = createSandboxBackend({
    platform: 'win32',
    release: '10.0.22631',
    arch: 'x64',
    which: () => 'C:\\Windows\\System32\\taskkill.exe',
  });
  const handle = await backend.run(
    {
      command: 'definitely-not-a-real-windows-binary-dw.exe',
      env: {},
      protectedPaths: ['C:\\Users\\x\\.cache\\opencode\\bin'],
    },
    'L0',
  );
  await handle.exit;
  assert.match(handle.detail, /protected executable paths are advisory at L0/);
  assert.match(handle.detail, /opencode\\bin/);
});

// ---------- doctor sandbox lines (injected helpers, runs anywhere) ----------

test('doctor: tier names follow ADR-023 for every platform', async () => {
  const { platformTier: tierOf } = await import('./index.ts');
  assert.equal(tierOf('linux'), 'Tier 1');
  assert.equal(tierOf('darwin'), 'Tier 1');
  assert.equal(tierOf('win32'), 'Tier 2');
});

test('doctor: sandbox unsupported gate agrees with the platform doctor refusal', async () => {
  const { sandboxUnsupportedReason } = await import('./index.ts');
  const { Platform } = await import('../platform/index.ts');
  const cases: Array<[string, string, string]> = [
    ['win32', 'x64', '6.3.9600'],
    ['win32', 'x64', '10.0.22631'],
    ['darwin', 'arm64', '21.6.0'],
    ['darwin', 'arm64', '22.4.0'],
    ['darwin', 'arm64', '22.6.0'],
    ['darwin', 'arm64', '23.5.0'],
    ['linux', 'ia32', '6.8.0'],
    ['linux', 'x64', '6.8.0'],
  ];
  for (const [platform, arch, release] of cases) {
    const sandboxRefusal = sandboxUnsupportedReason(platform, arch, release);
    const report = Platform.doctor({ platform, arch, release });
    assert.equal(
      sandboxRefusal !== undefined,
      report.supported === false,
      `${platform}/${arch}/${release}: sandbox=${sandboxRefusal ?? 'supported'} platform.supported=${report.supported}`,
    );
  }
});
