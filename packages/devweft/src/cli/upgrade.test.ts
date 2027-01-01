import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, readlinkSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runUpgradeCommand } from './upgrade.ts';
import type { CliIo } from './index.ts';
import { EXIT_FAILURE, EXIT_OK } from './upgrade.ts';

// ORC-21: side-by-side install + relink with verification and rollback.
function makeIo(): { io: CliIo; out: string[]; err: string[] } {
  const out: string[] = []; const err: string[] = [];
  return { io: { stdout: (t: string) => { out.push(t); }, stderr: (t: string) => { err.push(t); }, cwd: '/', env: {}, prompt: async () => '' } as CliIo, out, err };
}

// Test: existing ORC-21 flow still works
test('ORC-21: upgrade installs, relinks, verifies, rolls back on a broken build, and --rollback restores', { skip: process.platform === 'win32' }, async () => {
  const root = mkdtempSync(join(tmpdir(), 'devweft-upgrade-'));
  try {
    const prefix = join(root, 'opt');
    mkdirSync(join(prefix, 'releases'), { recursive: true });
    mkdirSync(join(prefix, 'bin'));
    writeFileSync(join(prefix, 'releases', 'devweft-0.1.0-aaaaaaa'), 'old');
    symlinkSync(join('..', 'releases', 'devweft-0.1.0-aaaaaaa'), join(prefix, 'bin', 'devweft'));
    const good = join(root, 'new'); writeFileSync(good, 'new');
    let launcherOk = true;
    const deps = {
      platform: 'linux' as NodeJS.Platform,
      run: (file: string, args: string[]) => {
        if (args[0] === 'version' && args[1] === '--json') return { status: 0, stdout: JSON.stringify({ devweft: '0.1.0', commit: 'bbbbbbb' }) };
        return { status: launcherOk ? 0 : 1, stdout: file };
      },
    };
    const a = makeIo();
    assert.equal(await runUpgradeCommand([good, '--prefix', prefix], a.io, deps), 0, a.err.join(''));
    assert.equal(readlinkSync(join(prefix, 'bin', 'devweft')), join('..', 'releases', 'devweft-0.1.0-bbbbbbb'));
    const b = makeIo();
    assert.equal(await runUpgradeCommand(['--rollback', '--prefix', prefix], b.io, deps), 0, b.err.join(''));
    assert.equal(readlinkSync(join(prefix, 'bin', 'devweft')), join('..', 'releases', 'devweft-0.1.0-aaaaaaa'));
    // A build that fails through the launcher is rolled back automatically.
    launcherOk = false;
    const c = makeIo();
    assert.equal(await runUpgradeCommand([good, '--prefix', prefix], c.io, deps), 1);
    assert.match(c.err.join(''), /rolled back/);
    assert.equal(readlinkSync(join(prefix, 'bin', 'devweft')), join('..', 'releases', 'devweft-0.1.0-aaaaaaa'));
    // A file that is not a devweft build changes nothing.
    const d = makeIo();
    assert.equal(await runUpgradeCommand([good, '--prefix', prefix], d.io, { ...deps, run: () => ({ status: 0, stdout: 'hello' }) }), 1);
    assert.match(d.err.join(''), /nothing changed/);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

// One-step update (update-notifications 3.x): no network, every dep injected.
const ASSET = Buffer.from('new-devweft-binary');
const SUM = createHash('sha256').update(ASSET).digest('hex');

/** Fake GitHub: serves the asset and SHA256SUMS; `redirectTo` answers the asset URL with a 302 first. */
function fakeFetch(opts: { sums?: string; redirectTo?: string; calls?: string[] } = {}): typeof fetch {
  return (async (url: string | URL) => {
    const u = String(url);
    opts.calls?.push(u);
    if (opts.redirectTo !== undefined && u.endsWith('/devweft-linux-x64')) return new Response(null, { status: 302, headers: { location: opts.redirectTo } });
    if (u.endsWith('/SHA256SUMS')) return new Response(opts.sums ?? `${SUM}  devweft-linux-x64\n${SUM}  devweft-windows-x64.exe\n`);
    return new Response(ASSET);
  }) as unknown as typeof fetch;
}

function layout(): { root: string; prefix: string } {
  const root = mkdtempSync(join(tmpdir(), 'devweft-upgrade-dl-'));
  const prefix = join(root, 'opt');
  mkdirSync(join(prefix, 'releases'), { recursive: true });
  mkdirSync(join(prefix, 'bin'));
  return { root, prefix };
}

const installRun = (_file: string, args: string[]): { status: number; stdout: string } =>
  args[1] === '--json' ? { status: 0, stdout: JSON.stringify({ devweft: '9.9.9', commit: 'ccccccc' }) } : { status: 0, stdout: 'ok' };

test('upgrade with no path: verified download installs through the side-by-side flow', { skip: process.platform === 'win32' }, async () => {
  const { root, prefix } = layout();
  try {
    const a = makeIo();
    const code = await runUpgradeCommand(['--prefix', prefix], a.io, { platform: 'linux', run: installRun, isSea: () => true, latest: async () => '9.9.9', fetch: fakeFetch() });
    assert.equal(code, EXIT_OK, a.err.join(''));
    assert.equal(readlinkSync(join(prefix, 'bin', 'devweft')), join('..', 'releases', 'devweft-9.9.9-ccccccc'));
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('upgrade with no path: checksum mismatch installs nothing', async () => {
  const { root, prefix } = layout();
  try {
    const a = makeIo();
    const code = await runUpgradeCommand(['--prefix', prefix], a.io, { platform: 'linux', run: installRun, isSea: () => true, latest: async () => '9.9.9', fetch: fakeFetch({ sums: `${'0'.repeat(64)}  devweft-linux-x64\n` }) });
    assert.equal(code, EXIT_FAILURE);
    assert.match(a.err.join(''), /download refused: checksum does not match SHA256SUMS/);
    assert.deepEqual(readdirSync(join(prefix, 'releases')), []);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('upgrade with no path: a missing SHA256SUMS line is refused', async () => {
  const { root, prefix } = layout();
  try {
    const a = makeIo();
    const code = await runUpgradeCommand(['--prefix', prefix], a.io, { platform: 'linux', run: installRun, isSea: () => true, latest: async () => '9.9.9', fetch: fakeFetch({ sums: `${SUM}  other-file\n` }) });
    assert.equal(code, EXIT_FAILURE);
    assert.match(a.err.join(''), /no SHA256SUMS line/);
    assert.deepEqual(readdirSync(join(prefix, 'releases')), []);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('upgrade with no path: a redirect to a host outside GitHub is refused', async () => {
  const { root, prefix } = layout();
  try {
    const a = makeIo();
    const code = await runUpgradeCommand(['--prefix', prefix], a.io, { platform: 'linux', run: installRun, isSea: () => true, latest: async () => '9.9.9', fetch: fakeFetch({ redirectTo: 'https://evil.example/devweft' }) });
    assert.equal(code, EXIT_FAILURE);
    assert.match(a.err.join(''), /host not allowed/);
    assert.deepEqual(readdirSync(join(prefix, 'releases')), []);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('upgrade with no path: npm and source installs get the npm command and no download', async () => {
  const calls: string[] = [];
  const a = makeIo();
  const code = await runUpgradeCommand([], a.io, { platform: 'linux', run: installRun, isSea: () => false, latest: async () => '9.9.9', fetch: fakeFetch({ calls }) });
  assert.equal(code, EXIT_OK);
  assert.match(a.out.join(''), /npm install -g devweft@latest/);
  assert.deepEqual(calls, []);
});

test('upgrade with no path: already up to date downloads nothing', async () => {
  const calls: string[] = [];
  const a = makeIo();
  const code = await runUpgradeCommand([], a.io, { platform: 'linux', run: installRun, isSea: () => true, latest: async () => '0.0.1', fetch: fakeFetch({ calls }) });
  assert.equal(code, EXIT_OK);
  assert.match(a.out.join(''), /is up to date/);
  assert.deepEqual(calls, []);
});

test('upgrade --check reports newer, current and unreachable without downloading', async () => {
  const calls: string[] = [];
  const base = { platform: 'linux' as NodeJS.Platform, run: installRun, isSea: () => true, fetch: fakeFetch({ calls }) };
  const a = makeIo();
  assert.equal(await runUpgradeCommand(['--check'], a.io, { ...base, latest: async () => '9.9.9' }), EXIT_OK);
  assert.match(a.out.join(''), /DevWeft 9\.9\.9 is available/);
  const b = makeIo();
  assert.equal(await runUpgradeCommand(['--check'], b.io, { ...base, latest: async () => '0.0.1' }), EXIT_OK);
  assert.match(b.out.join(''), /is up to date/);
  const c = makeIo();
  assert.equal(await runUpgradeCommand(['--check'], c.io, { ...base, latest: async () => null }), EXIT_OK);
  assert.match(c.out.join(''), /could not reach GitHub/);
  assert.deepEqual(calls, []);
});

test('upgrade on Windows: the verified file is staged as devweft-new.exe and the running exe is untouched', async () => {
  const root = mkdtempSync(join(tmpdir(), 'devweft-upgrade-win-'));
  try {
    const exe = join(root, 'devweft.exe');
    writeFileSync(exe, 'running');
    const a = makeIo();
    const code = await runUpgradeCommand([], a.io, { platform: 'win32', run: installRun, isSea: () => true, latest: async () => '9.9.9', fetch: fakeFetch(), execPath: exe });
    assert.equal(code, EXIT_OK, a.err.join(''));
    assert.deepEqual(readFileSync(join(root, 'devweft-new.exe')), ASSET);
    assert.equal(readFileSync(exe, 'utf8'), 'running');
    assert.match(a.out.join(''), /replace devweft\.exe with devweft-new\.exe/);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('upgrade --rollback with no path never downloads', async () => {
  const { root, prefix } = layout();
  try {
    const calls: string[] = [];
    const a = makeIo();
    const code = await runUpgradeCommand(['--rollback', '--prefix', prefix], a.io, { platform: 'linux', run: installRun, isSea: () => true, latest: async () => '9.9.9', fetch: fakeFetch({ calls }) });
    assert.equal(code, EXIT_FAILURE);
    assert.match(a.err.join(''), /no previous release recorded/);
    assert.deepEqual(calls, []);
    assert.equal(existsSync(join(prefix, 'bin', 'devweft')), false);
  } finally { rmSync(root, { recursive: true, force: true }); }
});
