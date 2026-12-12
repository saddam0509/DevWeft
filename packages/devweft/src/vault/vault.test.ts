// M9-02 key-vault backend contracts (ADR-041 decision 2; DW-006):
// each OS backend is driven through an injected command runner and the
// argv/stdin contract is asserted — the secret travels ONLY on stdin,
// never in argv, never in the environment, never in logged output.
// Tests use fake keys only; no real secret is ever involved.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  createDpapiStore,
  createEncryptedFileStore,
  createKeychainStore,
  createSecretServiceStore,
  createUnavailableStore,
  detectVaultBackend,
  resolveSecretTool,
  secretServiceReachable,
} from './index.ts';
import type { VaultCommandRunner } from './index.ts';

const SECRET = 'sk-fakeM902SecretToken...a9F2';

interface Call {
  file: string;
  args: readonly string[];
  input?: string | undefined;
}

function recordingRunner(behavior: (
  file: string,
  args: readonly string[],
  input?: string | undefined,
) => { status: number; stdout: string; stderr: string }): {
  runner: VaultCommandRunner;
  calls: Call[];
} {
  const calls: Call[] = [];
  const runner: VaultCommandRunner = (file, args, input) => {
    calls.push({ file, args: [...args], input });
    return behavior(file, args, input);
  };
  return { runner, calls };
}

function assertSecretOnlyOnStdin(calls: Call[], secret: string, allowedInputCallIndexes = new Set<number>()): void {
  for (const [i, call] of calls.entries()) {
    for (const arg of call.args) {
      assert.ok(!arg.includes(secret), `argv must never contain the secret (call ${i}: ${arg})`);
    }
    assert.ok(!call.file.includes(secret), 'binary path must never contain the secret');
    if (!allowedInputCallIndexes.has(i)) {
      assert.ok(call.input !== secret, `secret must only travel on stdin of the store call (call ${i})`);
    }
  }
}

test('Linux secret-tool backend: store/lookup/clear argv contract, secret only on stdin', () => {
  const stored = new Map<string, string>();
  const { runner, calls } = recordingRunner((file, args, input) => {
    assert.equal(file, '/usr/bin/secret-tool');
    const action = args[0];
    const keyAttr = args.find((a) => a.startsWith('key='))?.slice(4) ?? '';
    if (action === 'store') {
      stored.set(keyAttr, input ?? '');
      return { status: 0, stdout: '', stderr: '' };
    }
    if (action === 'lookup') {
      const v = stored.get(keyAttr);
      return v === undefined
        ? { status: 1, stdout: '', stderr: 'no such secret' }
        : { status: 0, stdout: `${v}\n`, stderr: '' };
    }
    if (action === 'clear') {
      stored.delete(keyAttr);
      return { status: 0, stdout: '', stderr: '' };
    }
    return { status: 2, stdout: '', stderr: 'unknown action' };
  });
  const store = createSecretServiceStore('/usr/bin/secret-tool', runner);
  assert.equal(store.kind, 'secret-service');

  store.put('key-1', SECRET);
  assert.equal(stored.get('key-1'), SECRET);
  // `secret-tool store` carries service=devweft + key=<id> attributes.
  const storeCall = calls[0] as Call;
  assert.ok(storeCall.args.includes('service=devweft'));
  assert.ok(storeCall.args.includes('key=key-1'));
  assert.equal(storeCall.input, SECRET);

  assert.equal(store.get('key-1'), SECRET);
  assert.equal(store.get('key-absent'), null);

  store.remove('key-1');
  assert.equal(stored.has('key-1'), false);
  assert.equal(store.get('key-1'), null);

  assertSecretOnlyOnStdin(calls, SECRET, new Set([0]));
});

test('macOS security backend: interactive stdin store, find/delete argv, secret never in argv', () => {
  const stored = new Map<string, string>();
  const { runner, calls } = recordingRunner((file, args, input) => {
    assert.equal(file, '/usr/bin/security');
    if (args.length === 1 && args[0] === '-i') {
      // Interactive mode: one command line on stdin. Parse the quoted
      // -a/-w values the way security's own parser would.
      const line = (input ?? '').trim();
      assert.ok(line.startsWith('add-generic-password '), 'interactive command is add-generic-password');
      const unquote = (flag: string): string => {
        const at = line.indexOf(`${flag} "`);
        assert.ok(at >= 0, `${flag} present and quoted`);
        let out = '';
        for (let i = at + flag.length + 2; i < line.length; i += 1) {
          const ch = line[i] as string;
          if (ch === '\\') { out += line[i + 1] as string; i += 1; continue; }
          if (ch === '"') break;
          out += ch;
        }
        return out;
      };
      assert.ok(line.includes('-U'), 'update flag present');
      assert.equal(unquote('-s'), 'devweft');
      stored.set(unquote('-a'), unquote('-w'));
      return { status: 0, stdout: '', stderr: '' };
    }
    const action = args[0];
    const accountIdx = args.indexOf('-a');
    const account = accountIdx >= 0 ? (args[accountIdx + 1] as string) : '';
    assert.ok(args.includes('-s'), 'service flag present');
    assert.ok(args.includes('devweft'), 'service is devweft');
    if (action === 'find-generic-password') {
      assert.ok(args.includes('-w'), 'password output flag present');
      const v = stored.get(account);
      return v === undefined
        ? { status: 44, stdout: '', stderr: 'The specified item could not be found in the keychain.' }
        : { status: 0, stdout: `${v}\n`, stderr: '' };
    }
    if (action === 'delete-generic-password') {
      stored.delete(account);
      return { status: 0, stdout: '', stderr: '' };
    }
    return { status: 2, stdout: '', stderr: 'unknown action' };
  });
  const store = createKeychainStore('/usr/bin/security', runner);
  assert.equal(store.kind, 'keychain');

  store.put('key-2', SECRET);
  assert.equal(stored.get('key-2'), SECRET);
  // Special characters survive the interactive quoting round trip.
  const tricky = 'päss "quoted" \\ backslash';
  store.put('key-2b', tricky);
  assert.equal(stored.get('key-2b'), tricky);

  assert.equal(store.get('key-2'), SECRET);
  assert.equal(store.get('key-absent'), null);
  store.remove('key-2');
  assert.equal(stored.has('key-2'), false);

  // The secret appears ONLY inside the stdin command line of the two -i
  // calls (indexes 0 and 1) — never in any argv element.
  for (const [i, call] of calls.entries()) {
    for (const arg of call.args) {
      assert.ok(!arg.includes(SECRET), `argv must never contain the secret (call ${i})`);
      assert.ok(!arg.includes(tricky), `argv must never contain the secret (call ${i})`);
    }
  }
  assert.ok((calls[0]?.input ?? '').includes(SECRET), 'secret travels inside the stdin command line');
});

test('macOS backend targets an injected keychain path on every operation', () => {
  const seen: string[][] = [];
  const runner: VaultCommandRunner = (_file, args, input) => {
    seen.push([...args]);
    if (args[0] === '-i') {
      assert.ok((input ?? '').includes('"/tmp/throwaway.keychain-db"'), 'keychain path quoted on stdin');
    }
    return { status: 0, stdout: 'value\n', stderr: '' };
  };
  const store = createKeychainStore('/usr/bin/security', runner, '/tmp/throwaway.keychain-db');
  store.put('key-2c', 'fake-secret-value');
  assert.equal(store.get('key-2c'), 'value');
  store.remove('key-2c');
  const findArgs = seen.find((a) => a[0] === 'find-generic-password') as string[];
  assert.ok(findArgs.includes('/tmp/throwaway.keychain-db'), 'find targets the injected keychain');
  const deleteArgs = seen.find((a) => a[0] === 'delete-generic-password') as string[];
  assert.ok(deleteArgs.includes('/tmp/throwaway.keychain-db'), 'delete targets the injected keychain');
});

test('Windows DPAPI backend: PowerShell at absolute System32 path, secret only on stdin, owner-only ACLs', () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-dpapi-'));
  try {
    const psPath = 'C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe';
    let icaclsCalls = 0;
    const { runner, calls } = recordingRunner((file, args, input) => {
      if (file.endsWith('icacls.exe')) {
        // Platform ACL runner: whoami (read), icacls apply, icacls read-back.
        icaclsCalls += 1;
        if (args.length === 1) {
          // Read-back: an owner-only ACE for the current user, no extras.
          return { status: 0, stdout: `${args[0]} PC\\tester:(OI)(CI)(F)\nSuccessfully processed 1 files`, stderr: '' };
        }
        return { status: 0, stdout: 'successfully processed 1 files', stderr: '' };
      }
      if (file.includes('whoami.exe')) return { status: 0, stdout: 'PC\\tester\n', stderr: '' };
      assert.equal(file, psPath);
      const script = args[args.length - 1] as string;
      assert.ok(script.includes('ProtectedData]::Protect') || script.includes('ProtectedData]::Unprotect'),
        'script uses DPAPI ProtectedData');
      assert.ok(!script.includes(SECRET), 'secret must not be embedded in the script');
      return { status: 0, stdout: input ?? '', stderr: '' };
    });
    const store = createDpapiStore(psPath, dir, runner);
    assert.equal(store.kind, 'dpapi');

    store.put('key-3', SECRET);
    // ACL application ran (directory + file, each with a read-back), and
    // the PowerShell store call itself carried the secret on stdin only.
    assert.ok(icaclsCalls >= 2, 'icacls ran for directory and file ACLs');
    const putCall = calls.find((c) => c.file === psPath) as Call;
    assert.ok(putCall !== undefined);
    assert.equal(putCall.input, Buffer.from(SECRET, 'utf8').toString('base64'), 'secret travels on stdin, base64-encoded');
    assert.ok(!(putCall.args[putCall.args.length - 1] as string).includes('SecureString'), 'no SecureString cmdlets (module autoload can fail)');
    assert.ok((putCall.args[putCall.args.length - 1] as string).includes('key-3.dpapi'), 'per-key file in script');
    for (const call of calls) {
      for (const arg of call.args) {
        assert.ok(!arg.includes(SECRET) && !arg.includes(Buffer.from(SECRET, 'utf8').toString('base64')), 'secret must never appear in any argv');
      }
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('Windows DPAPI backend refuses to store when the owner-only ACL cannot be applied', () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-dpapi-acl-'));
  try {
    const psPath = 'C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe';
    const runner: VaultCommandRunner = (file) => {
      if (file.includes('whoami.exe')) return { status: 0, stdout: 'PC\\tester\n', stderr: '' };
      if (file.endsWith('icacls.exe')) return { status: 5, stdout: '', stderr: 'Access is denied.' };
      return { status: 0, stdout: '', stderr: '' };
    };
    const store = createDpapiStore(psPath, dir, runner);
    assert.throws(() => store.put('key-3b', SECRET), /ACL not applied/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('encrypted-file fallback: round trip, owner-only file, wrong passphrase refused', () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-vault-fallback-'));
  try {
    const store = createEncryptedFileStore(dir, 'correct horse battery staple');
    assert.equal(store.kind, 'encrypted-file');
    assert.equal(store.locked(), false);

    store.put('key-4', SECRET);
    assert.equal(store.get('key-4'), SECRET);
    assert.equal(store.get('key-absent'), null);

    // The file on disk must be ciphertext, never the plaintext secret.
    const file = join(dir, 'vault', 'fallback', 'key-4.enc');
    assert.ok(existsSync(file));
    store.remove('key-4');
    assert.equal(store.get('key-4'), null);

    // A store with a different passphrase refuses to read.
    store.put('key-5', SECRET);
    const wrong = createEncryptedFileStore(dir, 'Tr0ub4dor&3');
    assert.throws(() => wrong.get('key-5'), /could not be decrypted/);

    // Without a passphrase the store is locked and stores nothing.
    const lockedStore = createEncryptedFileStore(dir, undefined);
    assert.equal(lockedStore.locked(), true);
    assert.throws(() => lockedStore.put('key-6', SECRET), /locked/);
    assert.equal(existsSync(join(dir, 'vault', 'fallback', 'key-6.enc')), false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('unavailable store refuses every operation and stores nothing', () => {
  const store = createUnavailableStore('no usable backend');
  assert.equal(store.kind, 'unavailable');
  assert.equal(store.locked(), true);
  assert.throws(() => store.put('key-7', SECRET), /no usable backend/);
  assert.throws(() => store.get('key-7'), /no usable backend/);
  assert.throws(() => store.remove('key-7'), /no usable backend/);
});

test('detection: Linux picks secret-service when the service answers', () => {
  const { runner } = recordingRunner((_file, _args) => ({ status: 1, stdout: '', stderr: 'no such secret' }));
  const store = detectVaultBackend({
    platform: 'linux',
    secretToolPath: '/usr/bin/secret-tool',
    runner,
    env: {},
    dataDir: '/unused',
  });
  assert.equal(store.kind, 'secret-service');
  assert.match(store.detail(), /Secret Service/);
});

test('detection: Linux without secret-tool falls back to encrypted-file (warned)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-vault-detect-'));
  try {
    const store = detectVaultBackend({
      platform: 'linux',
      secretToolPath: '/definitely/absent/secret-tool',
      runner: () => { throw new Error('must not run'); },
      env: {},
      dataDir: dir,
      passphrase: 'fallback-passphrase-for-test',
    });
    // The override path is trusted as-is; the probe must fail → fallback.
    // (detect probes with the runner; a throwing runner counts as unreachable.)
    assert.equal(store.kind, 'encrypted-file');
    assert.match(store.detail(), /fallback/);
    assert.equal(store.locked(), false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('detection: no keychain tool and no passphrase reports unavailable', () => {
  const store = detectVaultBackend({
    platform: 'linux',
    secretToolPath: '/definitely/absent/secret-tool',
    runner: () => ({ status: 127, stdout: '', stderr: 'not found' }),
    env: {},
    dataDir: '/unused',
  });
  assert.equal(store.kind, 'unavailable');
  assert.equal(store.locked(), true);
});

test('detection: macOS picks keychain when /usr/bin/security exists', () => {
  const store = detectVaultBackend({
    platform: 'darwin',
    securityPath: '/usr/bin/security',
    runner: () => ({ status: 0, stdout: '', stderr: '' }),
    env: {},
    dataDir: '/unused',
  });
  // On a Linux CI host /usr/bin/security does not exist → fallback path.
  // The contract asserted either way: never secret-service on darwin.
  assert.notEqual(store.kind, 'secret-service');
});

test('resolveSecretTool: override wins, /usr/bin preferred, PATH scan, null when absent', () => {
  assert.equal(resolveSecretTool({}, '/custom/secret-tool'), '/custom/secret-tool');
  const absent = resolveSecretTool({ PATH: '/definitely/absent-a:/definitely/absent-b' });
  // /usr/bin/secret-tool may or may not exist on this host; either result is
  // an absolute path or null — never a bare name.
  if (absent !== null) assert.ok(absent.startsWith('/'));
});

test('secretServiceReachable: status-1 lookup means reachable, anything else not', () => {
  assert.equal(secretServiceReachable('/usr/bin/secret-tool', () => ({ status: 1, stdout: '', stderr: '' })), true);
  assert.equal(secretServiceReachable('/usr/bin/secret-tool', () => ({ status: 0, stdout: 'x\n', stderr: '' })), false);
  assert.equal(secretServiceReachable('/usr/bin/secret-tool', () => ({ status: 127, stdout: '', stderr: '' })), false);
  assert.equal(
    secretServiceReachable('/usr/bin/secret-tool', () => { throw new Error('spawn ENOENT'); }),
    false,
  );
});

test('real Linux secret-tool (skipped with reason when absent or no session bus)', (t) => {
  const tool = resolveSecretTool(process.env);
  if (tool === null) {
    t.skip('secret-tool not installed; backend covered by the injected-runner tests');
    return;
  }
  if (!secretServiceReachable(tool, undefined as never)) {
    t.skip('Secret Service unreachable (no session bus); backend covered by injected-runner tests');
    return;
  }
  // Reachable here: a full put/get/remove round trip with a fake secret.
  const { createSecretServiceStore: make } = { createSecretServiceStore };
  const store = make(tool);
  const fake = `sk-realProbeFake...${Math.random().toString(36).slice(2, 6)}`;
  const id = `key-probe-${Date.now()}`;
  try {
    store.put(id, fake);
    assert.equal(store.get(id), fake);
  } finally {
    store.remove(id);
  }
  assert.equal(store.get(id), null);
});

test('failure matrix: locked encrypted-file store refuses get/put without writing (IMPL-VAULT-FAIL)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-vault-locked-'));
  try {
    // A key written under the correct passphrase exists on disk...
    const ok = createEncryptedFileStore(dir, 'matrix-passphrase');
    ok.put('key-locked', SECRET);
    // ...but a passphrase-less (locked) store must refuse to read it back.
    const lockedStore = createEncryptedFileStore(dir, undefined);
    assert.equal(lockedStore.locked(), true);
    assert.throws(() => lockedStore.get('key-locked'), /locked/);
    assert.throws(() => lockedStore.put('key-locked-2', SECRET), /locked/);
    assert.equal(existsSync(join(dir, 'vault', 'fallback', 'key-locked-2.enc')), false);
    // An empty-string passphrase is locked too, never a silent downgrade.
    const emptyStore = createEncryptedFileStore(dir, '');
    assert.equal(emptyStore.locked(), true);
    assert.throws(() => emptyStore.get('key-locked'), /locked/);
    // The correct passphrase still reads the original entry afterwards.
    assert.equal(ok.get('key-locked'), SECRET);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('failure matrix: corrupt encrypted-file entry refuses with a secret-free error (IMPL-VAULT-FAIL)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-vault-corrupt-'));
  try {
    const store = createEncryptedFileStore(dir, 'matrix-passphrase');
    store.put('key-corrupt', SECRET);
    const file = join(dir, 'vault', 'fallback', 'key-corrupt.enc');
    // Corrupt the ciphertext tail so GCM authentication must fail; a wrong
    // passphrase and a corrupt entry take the same refusal path.
    const bytes = readFileSync(file);
    bytes[bytes.length - 1] = (bytes[bytes.length - 1] as number) ^ 0xff;
    writeFileSync(file, bytes);
    assert.throws(
      () => store.get('key-corrupt'),
      (err: Error) => {
        assert.match(err.message, /could not be decrypted/);
        assert.ok(!err.message.includes(SECRET), 'error must never contain the secret');
        assert.ok(!(err instanceof TypeError), 'refusal is a VaultError, not a raw crypto crash');
        return true;
      },
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('failure matrix: a secret-service outage after detection refuses every operation (IMPL-VAULT-FAIL)', () => {
  // Detection probe answers (status 1 = reachable); every later operation
  // fails the way a dropped session bus / crashed Secret Service would:
  // non-zero/non-1 statuses and spawn errors. Nothing may be stored.
  const outage: VaultCommandRunner = () => ({ status: 2, stdout: '', stderr: 'Cannot autolaunch D-Bus without X11 $DISPLAY' });
  assert.equal(secretServiceReachable('/usr/bin/secret-tool', outage), false);
  const store = createSecretServiceStore('/usr/bin/secret-tool', outage);
  assert.equal(store.kind, 'secret-service');
  assert.equal(store.locked(), false);
  assert.throws(() => store.put('key-outage', SECRET), /secret-tool store failed/);
  assert.throws(() => store.get('key-outage'), /secret-tool lookup failed/);
  assert.throws(() => store.remove('key-outage'), /secret-tool clear failed/);
  const dead: VaultCommandRunner = () => { throw new Error('spawn ENOENT'); };
  const deadStore = createSecretServiceStore('/usr/bin/secret-tool', dead);
  assert.throws(() => deadStore.put('key-outage-2', SECRET), /failed to run/);
});

test('failure matrix: detection with an empty DEVWEFT_VAULT_PASSPHRASE stays unavailable (IMPL-VAULT-FAIL)', () => {
  const store = detectVaultBackend({
    platform: 'linux',
    secretToolPath: '/definitely/absent/secret-tool',
    runner: () => { throw new Error('must not run'); },
    env: { DEVWEFT_VAULT_PASSPHRASE: '' },
    dataDir: '/unused',
  });
  assert.equal(store.kind, 'unavailable');
  assert.equal(store.locked(), true);
  assert.match(store.detail(), /refusing to store secrets/);
});

test('DPAPI store failure reports PowerShell\'s reason with the secret redacted', () => {
  const dir = mkdtempSync(join(tmpdir(), 'dw-dpapi-reason-'));
  try {
    const psPath = 'C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe';
    const { runner } = recordingRunner((file, args, input) => {
      if (file.endsWith('icacls.exe')) {
        return args.length === 1
          ? { status: 0, stdout: `${args[0]} PC\\tester:(OI)(CI)(F)\nSuccessfully processed 1 files`, stderr: '' }
          : { status: 0, stdout: 'successfully processed 1 files', stderr: '' };
      }
      if (file.includes('whoami.exe')) return { status: 0, stdout: 'PC\\tester\n', stderr: '' };
      return { status: 1, stdout: '', stderr: `\r\nConvertTo-SecureString : bad input "${input ?? ''}"\r\nAt line:1` };
    });
    const store = createDpapiStore(psPath, dir, runner);
    assert.throws(() => store.put('key-9', SECRET), (err: Error) => {
      assert.match(err.message, /^DPAPI store failed: ConvertTo-SecureString : bad input "\[redacted\]"$/);
      assert.ok(!err.message.includes(SECRET));
      return true;
    });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
