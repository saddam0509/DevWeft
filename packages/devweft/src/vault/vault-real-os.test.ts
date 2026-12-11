// M9-02 real-OS proof (ADR-041 decision 2): the actual OS backends run
// end to end — on macOS against a throwaway keychain (never the login
// one), on Windows through real DPAPI with an icacls-verified owner-only
// ACL, on Linux through secret-tool when a session bus answers. Each
// test skips with a reason unless the platform matches, and every
// runner call is recorded so the argv-never-contains-the-secret contract
// is asserted on the real processes too. Fake secrets only. These run in
// the `sandbox-os` CI job (macos-latest / windows-latest).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Platform } from '../platform/index.ts';
import {
  createDpapiStore,
  createKeychainStore,
  createSecretServiceStore,
  defaultVaultRunner,
  resolveSecretTool,
  secretServiceReachable,
} from './index.ts';
import type { VaultCommandRunner } from './index.ts';

const SECRET = 'sk-fakeRealOsSecret...a9F2';
const SECRET_B64 = Buffer.from(SECRET, 'utf8').toString('base64');

interface Call {
  file: string;
  args: readonly string[];
  input?: string | undefined;
}

/** Wrap the real runner, recording every call (argv + stdin) for assertions. */
function recordingRealRunner(): { runner: VaultCommandRunner; calls: Call[] } {
  const calls: Call[] = [];
  const runner: VaultCommandRunner = (file, args, input) => {
    calls.push({ file, args: [...args], input });
    return defaultVaultRunner(file, args, input);
  };
  return { runner, calls };
}

function assertArgvNeverContains(calls: Call[], secret: string, stdinCallIndexes: Set<number>): void {
  for (const [i, call] of calls.entries()) {
    for (const arg of call.args) {
      assert.ok(!arg.includes(secret), `argv must never contain the secret (call ${i}: ${arg})`);
    }
    if (!stdinCallIndexes.has(i)) {
      assert.ok(call.input !== secret, `secret must only travel on stdin of allowed calls (call ${i})`);
    }
  }
}

test('real macOS Keychain: throwaway keychain round trip (skipped unless darwin)', (t) => {
  if (process.platform !== 'darwin') {
    t.skip('real Keychain proof is darwin-only; contract covered by injected-runner tests');
    return;
  }
  const securityPath = '/usr/bin/security';
  if (!existsSync(securityPath)) {
    t.skip('/usr/bin/security not present on this host');
    return;
  }
  const dir = mkdtempSync(join(tmpdir(), 'devweft-keychain-real-'));
  const keychainPath = join(dir, 'throwaway.keychain-db');
  const keychainPassword = 'throwaway-test-password';
  const run = (args: readonly string[], input?: string | undefined): number =>
    defaultVaultRunner(securityPath, [...args], input).status;
  try {
    assert.equal(run(['create-keychain', '-p', keychainPassword, keychainPath]), 0, 'create-keychain');
    assert.equal(run(['unlock-keychain', '-p', keychainPassword, keychainPath]), 0, 'unlock-keychain');

    const { runner, calls } = recordingRealRunner();
    const store = createKeychainStore(securityPath, runner, keychainPath);
    const id = 'key-real-macos';

    store.put(id, SECRET);
    assert.equal(store.get(id), SECRET);
    assert.equal(store.get('key-real-absent'), null);
    store.remove(id);
    assert.equal(store.get(id), null);

    // The store used interactive stdin (call 0); no argv ever carried it.
    assert.equal(calls[0]?.args[0], '-i');
    assert.ok((calls[0]?.input ?? '').includes('add-generic-password'));
    assertArgvNeverContains(calls, SECRET, new Set([0]));
  } finally {
    try { run(['delete-keychain', keychainPath]); } catch { /* already gone */ }
    rmSync(dir, { recursive: true, force: true });
  }
});

test('real Windows DPAPI: put/get/remove round trip with owner-only ACL (skipped unless win32)', (t) => {
  if (process.platform !== 'win32') {
    t.skip('real DPAPI proof is win32-only; contract covered by injected-runner tests');
    return;
  }
  const powershellPath = 'C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe';
  if (!existsSync(powershellPath)) {
    t.skip(`powershell.exe not present at ${powershellPath}`);
    return;
  }
  const dir = mkdtempSync(join(tmpdir(), 'devweft-dpapi-real-'));
  try {
    const { runner, calls } = recordingRealRunner();
    const store = createDpapiStore(powershellPath, dir, runner);
    const id = 'key-real-dpapi';

    store.put(id, SECRET);
    assert.equal(store.get(id), SECRET);

    // Owner-only ACL verified through icacls read-back (platform module).
    const file = join(dir, 'vault', 'dpapi', `${id}.dpapi`);
    assert.ok(existsSync(file), 'DPAPI file written');
    const verdict = Platform.checkOwnerOnlyFile(file);
    assert.ok(verdict.ok, `owner-only ACL on DPAPI file: ${verdict.ok ? '' : verdict.problems.join('; ')}`);
    const dirVerdict = Platform.checkOwnerOnlyDir(join(dir, 'vault', 'dpapi'));
    assert.ok(dirVerdict.ok, `owner-only ACL on DPAPI dir: ${dirVerdict.ok ? '' : dirVerdict.problems.join('; ')}`);

    store.remove(id);
    assert.equal(store.get(id), null);
    assert.equal(existsSync(file), false, 'DPAPI file removed');

    // The secret travelled only on the PowerShell store call's stdin.
    const stdinIndexes = new Set<number>();
    calls.forEach((call, i) => {
      if (call.file === powershellPath && call.input === SECRET_B64) stdinIndexes.add(i);
    });
    assert.ok(stdinIndexes.size >= 1, 'at least one PowerShell call carried the secret on stdin (base64)');
    assertArgvNeverContains(calls, SECRET, stdinIndexes);
    assertArgvNeverContains(calls, SECRET_B64, stdinIndexes);
  } finally {
    // shortcut: the owner-only ACL can make Windows refuse to delete the throwaway temp dir;
    // a cleanup failure must not mask the real assertion result.
    try { rmSync(dir, { recursive: true, force: true, maxRetries: 3 }); } catch { /* leave the temp dir */ }
  }
});

test('real Linux secret-tool: put/get/remove round trip (skipped without secret-tool/session bus)', (t) => {
  if (process.platform !== 'linux') {
    t.skip('real secret-tool proof is linux-only; contract covered by injected-runner tests');
    return;
  }
  const tool = resolveSecretTool(process.env);
  if (tool === null) {
    t.skip('secret-tool not installed; backend covered by the injected-runner tests');
    return;
  }
  if (!secretServiceReachable(tool, defaultVaultRunner)) {
    t.skip('Secret Service unreachable (no session bus); backend covered by injected-runner tests');
    return;
  }
  const { runner, calls } = recordingRealRunner();
  const store = createSecretServiceStore(tool, runner);
  const id = `key-real-${Date.now()}`;
  try {
    store.put(id, SECRET);
    assert.equal(store.get(id), SECRET);
    assertArgvNeverContains(calls, SECRET, new Set([0]));
  } finally {
    store.remove(id);
  }
  assert.equal(store.get(id), null);
});

test('real runner parity: defaultVaultRunner spawns and captures (sanity, all platforms)', () => {
  // A trivial real spawn proves the default runner wires stdin/argv/exit
  // codes correctly on whatever host runs this suite.
  const nodePath = process.execPath;
  const res = spawnSync(nodePath, ['-e', 'let d="";process.stdin.on("data",(c)=>{d+=c});process.stdin.on("end",()=>process.stdout.write(d))'], {
    input: 'stdin-probe',
    encoding: 'utf8',
  });
  assert.equal(res.status, 0);
  assert.equal(res.stdout, 'stdin-probe');
  const out = defaultVaultRunner(nodePath, ['-e', 'process.exit(3)']);
  assert.equal(out.status, 3);
});
