import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gatewayTokenDoctorInfo, overlayDoctorInfo } from './doctor.ts';
import { Platform } from '../platform/index.ts';

// M8-02 (#74): doctor reports the real Windows ACL verdict for the overlay
// and gateway-token lines instead of the M6 deferral warnings. The ACL
// seam is injected so both verdicts are asserted on any host; a real
// win32 round-trip is guarded at the bottom.

const okAcl = { ok: true, problems: [] as string[] };
const badAcl = { ok: false, problems: ['extra principal: BUILTIN\\Users'] };

function tempConfig(overlay = true): string {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-doctor-'));
  if (overlay) {
    writeFileSync(
      join(dir, 'reviewed-overlay.json'),
      JSON.stringify({
        schema: 'urn:devweft:schema:reviewed-overlay:v1',
        entries: [{
          provider: 'local', model: 'fake-runner', access: 'local', toolCall: true,
          reviewedBy: 'owner', reviewedAt: '2026-12-10', evidence: 'checked locally',
        }],
      }),
      { mode: 0o600 },
    );
  }
  return dir;
}

test('overlay loaded under an owner-only root reports ok (no deferred warning)', () => {
  const dir = tempConfig();
  try {
    const checked: string[] = [];
    const info = overlayDoctorInfo(dir, {
      aclCheck: (target) => {
        checked.push(target);
        return okAcl;
      },
      platform: 'win32',
    });
    assert.equal(info.status, 'ok');
    assert.deepEqual(checked, [join(dir, 'reviewed-overlay.json'), dir]);
    assert.ok(!/deferred/i.test(info.detail), info.detail);
    assert.equal(info.entries?.length, 1);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('overlay file with its own extra principal warns even when its directory is owner-only', () => {
  const dir = tempConfig();
  try {
    const info = overlayDoctorInfo(dir, {
      aclCheck: (target) => target.endsWith('.json')
        ? { ok: false, problems: [`extra principal on ${target}: BUILTIN\\Users`] }
        : okAcl,
      platform: 'win32',
    });
    assert.equal(info.status, 'warn');
    assert.match(info.detail, /BUILTIN\\Users/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('overlay under a non-owner-only root warns naming the precise problem', () => {
  const dir = tempConfig();
  try {
    const info = overlayDoctorInfo(dir, { aclCheck: () => badAcl, platform: 'win32' });
    assert.equal(info.status, 'warn');
    assert.match(info.detail, /BUILTIN\\Users/);
    assert.ok(!/deferred/i.test(info.detail), info.detail);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('gateway token under an owner-only root reports ok with the fallback warning', () => {
  const dir = tempConfig(false);
  try {
    writeFileSync(join(dir, 'gateway-token'), 'tok-doctor-test\n', { mode: 0o600 });
    const info = gatewayTokenDoctorInfo(dir, { aclCheck: () => okAcl, platform: 'win32' });
    assert.equal(info.status, 'ok');
    assert.ok(info.fallbackWarning?.includes('file fallback'));
    assert.ok(!/skipped on Windows/i.test(info.detail), info.detail);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('gateway token file with its own extra principal warns even when its directory is owner-only', () => {
  const dir = tempConfig(false);
  try {
    writeFileSync(join(dir, 'gateway-token'), 'tok-doctor-test\n', { mode: 0o600 });
    const info = gatewayTokenDoctorInfo(dir, {
      aclCheck: (target) => target.endsWith('gateway-token')
        ? { ok: false, problems: [`extra principal on ${target}: BUILTIN\\Users`] }
        : okAcl,
      platform: 'win32',
    });
    assert.equal(info.status, 'warn');
    assert.equal(info.refusedReason, 'owner-only-file-not-owner-only');
    assert.match(info.detail, /BUILTIN\\Users/);
    assert.ok(info.fallbackWarning?.includes('file fallback'));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('gateway token under a non-owner-only root warns naming the precise problem', () => {
  const dir = tempConfig(false);
  try {
    writeFileSync(join(dir, 'gateway-token'), 'tok-doctor-test\n', { mode: 0o600 });
    const info = gatewayTokenDoctorInfo(dir, { aclCheck: () => badAcl, platform: 'win32' });
    assert.equal(info.status, 'warn');
    assert.match(info.detail, /BUILTIN\\Users/);
    assert.ok(info.fallbackWarning?.includes('file fallback'));
    assert.ok(!JSON.stringify(info).includes('tok-doctor-test'), 'token never leaks into doctor info');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// M8-06 (#80): doctor names the agent paths L1 will expose, in the
// Sandbox levels section (text and --json), by definition and folder name.

test('doctor sandbox levels name the agent paths L1 will expose (text)', { skip: process.platform === 'win32' ? 'POSIX home paths; L1 is not offered on Windows' : false }, async () => {
  const { runDoctor } = await import('./doctor.ts');
  const { Platform } = await import('../platform/index.ts');
  const dir = mkdtempSync(join(tmpdir(), 'devweft-doctor-agent-'));
  try {
    const roots = Platform.paths({ env: { DEVWEFT_HOME: dir } });
    Platform.ensureRoots(roots);
    // Scratch home with the OpenCode folders: never depends on (or reads) the host's home.
    const home = join(dir, 'home');
    for (const f of ['.config/opencode', '.local/share/opencode', '.local/state/opencode', '.cache/opencode']) mkdirSync(join(home, f), { recursive: true });
    let out = '';
    const io = { stdout: (s: string) => { out += s; }, stderr: (_s: string) => {} } as never;
    // Hosts such as GitHub's Ubuntu runners set XDG_*; clear them so only the scratch home counts.
    const xdg = ['XDG_CONFIG_HOME', 'XDG_DATA_HOME', 'XDG_STATE_HOME', 'XDG_CACHE_HOME'];
    const saved = xdg.map((k) => [k, process.env[k]] as const);
    for (const k of xdg) delete process.env[k];
    let code: number;
    try {
      code = await runDoctor({ roots, home, bundle: false, json: false, cwd: dir }, io);
    } finally {
      for (const [k, v] of saved) if (v === undefined) delete process.env[k]; else process.env[k] = v;
    }
    assert.equal(code, 0, out);
    assert.match(out, /agent paths \(L1\)/, out);
    assert.match(out, /opencode/, out);
    assert.match(out, /\.config\/opencode/, out);
    assert.match(out, /\.local\/share\/opencode/, out);
    assert.match(out, /\.local\/state\/opencode/, out);
    assert.match(out, /\.cache\/opencode/, out);
    assert.match(out, /agent-manager/, out);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('doctor JSON reports the L1 agent paths', { skip: process.platform === 'win32' ? 'POSIX home paths; L1 is not offered on Windows' : false }, async () => {
  const { runDoctor } = await import('./doctor.ts');
  const { Platform } = await import('../platform/index.ts');
  const dir = mkdtempSync(join(tmpdir(), 'devweft-doctor-agent-json-'));
  try {
    const roots = Platform.paths({ env: { DEVWEFT_HOME: dir } });
    Platform.ensureRoots(roots);
    // Scratch home with the OpenCode folders: never depends on (or reads) the host's home.
    const home = join(dir, 'home');
    for (const f of ['.config/opencode', '.local/share/opencode', '.local/state/opencode', '.cache/opencode']) mkdirSync(join(home, f), { recursive: true });
    let out = '';
    const io = { stdout: (s: string) => { out += s; }, stderr: (_s: string) => {} } as never;
    // Hosts such as GitHub's Ubuntu runners set XDG_*; clear them so only the scratch home counts.
    const xdg = ['XDG_CONFIG_HOME', 'XDG_DATA_HOME', 'XDG_STATE_HOME', 'XDG_CACHE_HOME'];
    const saved = xdg.map((k) => [k, process.env[k]] as const);
    for (const k of xdg) delete process.env[k];
    let code: number;
    try {
      code = await runDoctor({ roots, home, bundle: false, json: true, cwd: dir }, io);
    } finally {
      for (const [k, v] of saved) if (v === undefined) delete process.env[k]; else process.env[k] = v;
    }
    assert.equal(code, 0, out);
    const parsed = JSON.parse(out.trim().split('\n').pop() ?? '{}') as {
      agentPathsL1?: Array<{ definitionId: string; readOnly: string[]; writable: string[]; protected?: string[] }>;
    };
    assert.ok(Array.isArray(parsed.agentPathsL1), out);
    const oc = parsed.agentPathsL1?.find((a) => a.definitionId === 'opencode');
    assert.ok(oc, JSON.stringify(parsed));
    assert.ok(oc.readOnly.some((p) => p.includes('.config/opencode')), JSON.stringify(oc));
    assert.ok(oc.writable.some((p) => p.includes('.local/share/opencode')), JSON.stringify(oc));
    assert.ok(oc.writable.some((p) => p.includes('.local/state/opencode')), JSON.stringify(oc));
    assert.ok(oc.writable.some((p) => p.includes('.cache/opencode')), JSON.stringify(oc));
    assert.deepEqual(oc.protected, [], 'no protected folder exists in this fixture yet');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('doctor lists protected executable paths (text + JSON) when the cache bin exists', { skip: process.platform === 'win32' ? 'POSIX home paths; L1 is not offered on Windows' : false }, async () => {
  const { runDoctor } = await import('./doctor.ts');
  const { Platform } = await import('../platform/index.ts');
  const dir = mkdtempSync(join(tmpdir(), 'devweft-doctor-prot-'));
  try {
    const roots = Platform.paths({ env: { DEVWEFT_HOME: dir } });
    Platform.ensureRoots(roots);
    const home = join(dir, 'home');
    for (const f of ['.config/opencode', '.local/share/opencode', '.local/state/opencode', '.cache/opencode/bin']) mkdirSync(join(home, f), { recursive: true });
    writeFileSync(join(home, '.cache', 'opencode', 'bin', 'rg'), 'rg');
    const xdg = ['XDG_CONFIG_HOME', 'XDG_DATA_HOME', 'XDG_STATE_HOME', 'XDG_CACHE_HOME'];
    const saved = xdg.map((k) => [k, process.env[k]] as const);
    for (const k of xdg) delete process.env[k];
    try {
      let out = '';
      const textIo = { stdout: (s: string) => { out += s; }, stderr: (_s: string) => {} } as never;
      const code = await runDoctor({ roots, home, bundle: false, json: false, cwd: dir }, textIo);
      assert.equal(code, 0, out);
      assert.match(out, /protected:/, out);
      assert.match(out, /\.cache\/opencode\/bin/, out);
      out = '';
      const jsonIo = { stdout: (s: string) => { out += s; }, stderr: (_s: string) => {} } as never;
      const code2 = await runDoctor({ roots, home, bundle: false, json: true, cwd: dir }, jsonIo);
      assert.equal(code2, 0, out);
      const parsed = JSON.parse(out.trim().split('\n').pop() ?? '{}') as {
        agentPathsL1?: Array<{ definitionId: string; protected?: string[] }>;
      };
      const oc = parsed.agentPathsL1?.find((a) => a.definitionId === 'opencode');
      assert.ok(oc, JSON.stringify(parsed));
      assert.ok((oc.protected ?? []).some((p) => p.includes('.cache/opencode/bin')), JSON.stringify(oc));
    } finally {
      for (const [k, v] of saved) if (v === undefined) delete process.env[k]; else process.env[k] = v;
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

const skipWin = { skip: process.platform !== 'win32' ? 'Windows only' : false };

test('real: doctor passes the owner-only check for a token under a fresh root', skipWin, () => {
  const base = mkdtempSync(join(tmpdir(), 'devweft-doctor-win-'));
  try {
    const roots = Platform.paths({ env: { DEVWEFT_HOME: base } });
    Platform.ensureRoots(roots);
    mkdirSync(roots.config, { recursive: true });
    writeFileSync(join(roots.config, 'gateway-token'), 'tok-real-win\n');
    const info = gatewayTokenDoctorInfo(roots.config);
    assert.equal(info.status, 'ok', info.detail);
    assert.equal(Platform.checkOwnerOnlyDir(roots.config).ok, true);
    assert.deepEqual(Platform.checkOwnerOnlyFile(join(roots.config, 'gateway-token')), { ok: true, problems: [] });
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});

// R-L03: doctor lists configured toolchain folders and suggests home-installed ones.
test('doctor suggests sandboxToolchainPaths for a home-installed node (text)', { skip: process.platform === 'win32' ? 'POSIX home paths; L1 is not offered on Windows' : false }, async () => {
  const { runDoctor } = await import('./doctor.ts');
  const { Platform } = await import('../platform/index.ts');
  const { chmodSync, writeFileSync, realpathSync } = await import('node:fs');
  const dir = mkdtempSync(join(tmpdir(), 'devweft-doctor-toolchain-'));
  const savedPath = process.env.PATH;
  try {
    const roots = Platform.paths({ env: { DEVWEFT_HOME: dir } });
    Platform.ensureRoots(roots);
    const home = join(dir, 'home');
    const root = join(home, '.nvm', 'versions', 'node', 'v1');
    mkdirSync(join(root, 'bin'), { recursive: true });
    writeFileSync(join(root, 'bin', 'node'), '');
    chmodSync(join(root, 'bin', 'node'), 0o755);
    process.env.PATH = `${join(root, 'bin')}:/usr/bin:/bin`;
    let out = '';
    const io = { stdout: (s: string) => { out += s; }, stderr: (_s: string) => {} } as never;
    const code = await runDoctor({ roots, home, bundle: false, json: false, cwd: dir }, io);
    assert.equal(code, 0, out);
    assert.match(out, /toolchain \(L1\/L2\):/, out);
    assert.ok(out.includes(`suggest:   ${realpathSync(root)}`), out);
    assert.match(out, /devweft config set sandboxToolchainPaths/, out);
  } finally {
    process.env.PATH = savedPath;
    rmSync(dir, { recursive: true, force: true });
  }
});

test('ORC-11: doctor warns when no runner is configured and names the fix', async () => {
  const { runnerDoctorInfo } = await import('./doctor.ts');
  const dir = mkdtempSync(join(tmpdir(), 'devweft-doctor-runner-'));
  try {
    const none = runnerDoctorInfo(dir);
    assert.equal(none.status, 'warn');
    assert.match(none.detail, /recipe apply omniroute-gateway --confirm-overlay/);
    writeFileSync(join(dir, 'config.json'), JSON.stringify({ $schema: 'urn:devweft:schema:config:v1', allowedRunners: ['omniroute/coding-free-fallback'] }));
    assert.equal(runnerDoctorInfo(dir).status, 'ok');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
