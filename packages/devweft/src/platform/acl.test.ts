import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { Platform } from './index.ts';
import type { CommandResult, CommandRunner } from './index.ts';

// M8-02 (#74): Windows owner-only ACL via absolute-path icacls. All tests
// inject the runner so the exact argv is asserted on any host; the real
// icacls round-trip is win32-guarded at the bottom.

const ENV = { SystemRoot: 'C:\\Windows', USERDOMAIN: 'PC', USERNAME: 'tester' } as const;
const ROOT = 'C:\\Users\\tester\\AppData\\Local\\DevWeft\\Config';
const FILE = 'C:\\Users\\tester\\AppData\\Local\\DevWeft\\Config\\gateway-token';

function recorder(impl: (file: string, args: readonly string[]) => CommandResult): {
  runner: CommandRunner;
  calls: Array<{ file: string; args: string[] }>;
} {
  const calls: Array<{ file: string; args: string[] }> = [];
  const runner: CommandRunner = (file, args) => {
    calls.push({ file, args: [...args] });
    return impl(file, args);
  };
  return { runner, calls };
}

const OK: CommandResult = { status: 0, stdout: '', stderr: '' };

function whoamiOk(user = 'PC\\tester'): (file: string) => CommandResult {
  return (file) =>
    file.endsWith('whoami.exe') ? { status: 0, stdout: `${user}\r\n`, stderr: '' } : OK;
}

test('apply runs absolute-path icacls with inheritance removed and current user granted full control', () => {
  const { runner, calls } = recorder((file, args) => {
    if (file.endsWith('whoami.exe')) return { status: 0, stdout: 'PC\\tester\r\n', stderr: '' };
    if (args.length === 1) {
      return { status: 0, stdout: `${ROOT} PC\\tester:(OI)(CI)(F)\r\nSuccessfully processed 1 files; Failed processing 0 files`, stderr: '' };
    }
    return OK;
  });
  const result = Platform.applyOwnerOnlyAcl(ROOT, { runner, env: ENV });
  assert.equal(result.ok, true);
  assert.equal(calls.length, 4, 'whoami, apply, verify whoami, verify read-back');
  assert.deepEqual(calls[0], { file: 'C:\\Windows\\System32\\whoami.exe', args: [] });
  assert.deepEqual(calls[1], {
    file: 'C:\\Windows\\System32\\icacls.exe',
    args: [ROOT, '/inheritance:r', '/grant:r', 'PC\\tester:(OI)(CI)F'],
  });
  assert.deepEqual(calls[2], { file: 'C:\\Windows\\System32\\whoami.exe', args: [] });
  assert.deepEqual(calls[3], { file: 'C:\\Windows\\System32\\icacls.exe', args: [ROOT] });
});

test('apply refuses success when an unrelated explicit ACE survives on a pre-existing root', () => {
  const { runner, calls } = recorder((file, args) => {
    if (file.endsWith('whoami.exe')) return { status: 0, stdout: 'PC\\tester\r\n', stderr: '' };
    if (args.length === 1) {
      return {
        status: 0,
        stdout: `${ROOT} PC\\tester:(OI)(CI)(F)\r\nBUILTIN\\Users:(RX)\r\nSuccessfully processed 1 files; Failed processing 0 files`,
        stderr: '',
      };
    }
    return OK;
  });
  const result = Platform.applyOwnerOnlyAcl(ROOT, { runner, env: ENV });
  assert.equal(result.ok, false);
  assert.match(result.ok === false ? result.detail : '', /BUILTIN\\Users/);
  assert.ok(calls.some((c) => c.file.endsWith('icacls.exe') && c.args.length === 1), 'read-back ran before success');
  assert.ok(!calls.some((c) => c.args.some((a) => a.startsWith('/remove'))), 'unrelated ACEs are not rewritten');
});

test('apply falls back to USERDOMAIN/USERNAME when whoami fails', () => {
  const { runner, calls } = recorder(() => ({ status: 1, stdout: '', stderr: 'nope' }));
  // whoami failed AND icacls would fail too: env user is chosen, icacls argv proves it.
  const result = Platform.applyOwnerOnlyAcl(ROOT, { runner, env: ENV });
  assert.equal(result.ok, false, 'icacls failure is reported');
  assert.equal(calls[1]?.args[3], 'PC\\tester:(OI)(CI)F');
});

test('apply falls back to C:\\Windows when SystemRoot is unset or relative', () => {
  const { runner, calls } = recorder(whoamiOk());
  Platform.applyOwnerOnlyAcl(ROOT, { runner, env: { USERDOMAIN: '', USERNAME: '' } });
  assert.equal(calls[0]?.file, 'C:\\Windows\\System32\\whoami.exe');
  const second = recorder(whoamiOk());
  Platform.applyOwnerOnlyAcl(ROOT, { runner: second.runner, env: { SystemRoot: 'relative', USERDOMAIN: 'PC', USERNAME: 'a' } });
  assert.equal(second.calls[0]?.file, 'C:\\Windows\\System32\\whoami.exe');
});

test('apply reports a non-zero icacls exit with the precise problem, never silently', () => {
  const { runner } = recorder((file) =>
    file.endsWith('whoami.exe')
      ? { status: 0, stdout: 'PC\\tester\r\n', stderr: '' }
      : { status: 5, stdout: '', stderr: 'Access is denied.' },
  );
  const result = Platform.applyOwnerOnlyAcl(ROOT, { runner, env: ENV });
  assert.equal(result.ok, false);
  assert.match(result.ok === false ? result.detail : '', /Access is denied/);
  assert.match(result.ok === false ? result.detail : '', /Config/);
});

test('apply reports an undeterminable user instead of guessing a grant', () => {
  const { runner, calls } = recorder(() => ({ status: 1, stdout: '', stderr: '' }));
  const result = Platform.applyOwnerOnlyAcl(ROOT, { runner, env: { SystemRoot: 'C:\\Windows' } });
  assert.equal(result.ok, false);
  assert.equal(calls.length, 1, 'icacls is never run without a known user');
});

test('apply reports a runner spawn failure with its message', () => {
  const runner: CommandRunner = (file) =>
    file.endsWith('whoami.exe')
      ? { status: 0, stdout: 'PC\\tester\n', stderr: '' }
      : { status: -1, stdout: '', stderr: 'spawnSync icacls.exe ENOENT' };
  const result = Platform.applyOwnerOnlyAcl(ROOT, { runner, env: ENV });
  assert.equal(result.ok, false);
  assert.match(result.ok === false ? result.detail : '', /ENOENT/);
});

const OWNER_ONLY = [
  'C:\\Users\\tester\\AppData\\Local\\DevWeft\\Config PC\\tester:(OI)(CI)(F)',
  'Successfully processed 1 files; Failed processing 0 files',
].join('\r\n');

function checkWith(output: string, user = 'PC\\tester'): ReturnType<typeof Platform.checkOwnerOnlyDir> {
  const runner: CommandRunner = (file) =>
    file.endsWith('whoami.exe')
      ? { status: 0, stdout: `${user}\r\n`, stderr: '' }
      : { status: 0, stdout: output, stderr: '' };
  return Platform.checkOwnerOnlyDir(ROOT, { runner, env: ENV });
}

test('check passes when only the current user has access', () => {
  const result = checkWith(OWNER_ONLY);
  assert.deepEqual(result, { ok: true, problems: [] });
});

test('check warns naming an extra principal (BUILTIN\\Users)', () => {
  const out = `${OWNER_ONLY.split('\r\n')[0]}\r\nBUILTIN\\Users:(RX)\r\nSuccessfully processed 1 files; Failed processing 0 files`;
  const result = checkWith(out);
  assert.equal(result.ok, false);
  assert.ok(result.problems.some((p) => p.includes('BUILTIN\\Users')), result.problems.join('; '));
});

test('check fails on an inherited ACE even for the current user', () => {
  const out = 'C:\\dir PC\\tester:(OI)(CI)(I)(F)\r\nSuccessfully processed 1 files; Failed processing 0 files';
  const result = checkWith(out);
  assert.equal(result.ok, false);
  assert.ok(result.problems.some((p) => /inherit/i.test(p)), result.problems.join('; '));
});

test('check tolerates SYSTEM and Administrators (icacls cannot always remove them)', () => {
  const out = [
    'C:\\dir NT AUTHORITY\\SYSTEM:(OI)(CI)(F)',
    'C:\\dir BUILTIN\\Administrators:(OI)(CI)(F)',
    'C:\\dir PC\\tester:(OI)(CI)(F)',
    'Successfully processed 1 files; Failed processing 0 files',
  ].join('\r\n');
  assert.deepEqual(checkWith(out), { ok: true, problems: [] });
});

test('check ignores deny entries (a deny grants nobody access)', () => {
  const out = [
    'C:\\dir PC\\tester:(OI)(CI)(F)',
    'C:\\dir BUILTIN\\Users:(D)(RX)',
    'Successfully processed 1 files; Failed processing 0 files',
  ].join('\r\n');
  assert.deepEqual(checkWith(out), { ok: true, problems: [] });
});

test('check fails when the current user is missing from the ACL', () => {
  const out = 'C:\\dir NT AUTHORITY\\SYSTEM:(OI)(CI)(F)\r\nSuccessfully processed 1 files; Failed processing 0 files';
  const result = checkWith(out);
  assert.equal(result.ok, false);
  assert.ok(result.problems.some((p) => /PC\\tester/.test(p)), result.problems.join('; '));
});

test('checkOwnerOnlyFile passes only when both the directory and file ACLs are owner-only', () => {
  const { runner, calls } = recorder((file, args) => {
    if (file.endsWith('whoami.exe')) return { status: 0, stdout: 'PC\\tester\r\n', stderr: '' };
    const target = args[0];
    const principal = target === FILE ? 'PC\\tester' : 'PC\\tester';
    return { status: 0, stdout: `${target} ${principal}:(F)\r\nSuccessfully processed 1 files; Failed processing 0 files`, stderr: '' };
  });
  const result = Platform.checkOwnerOnlyFile(FILE, { runner, env: ENV });
  assert.deepEqual(result, { ok: true, problems: [] });
  assert.deepEqual(calls.filter((c) => c.file.endsWith('icacls.exe')).map((c) => c.args), [[FILE], [ROOT]]);
});

test('checkOwnerOnlyFile fails when the directory is owner-only but the child file has an extra principal', () => {
  const runner: CommandRunner = (file, args) => {
    if (file.endsWith('whoami.exe')) return { status: 0, stdout: 'PC\\tester\r\n', stderr: '' };
    if (args[0] === FILE) {
      return {
        status: 0,
        stdout: `${FILE} PC\\tester:(F)\r\nBUILTIN\\Users:(R)\r\nSuccessfully processed 1 files; Failed processing 0 files`,
        stderr: '',
      };
    }
    return { status: 0, stdout: `${ROOT} PC\\tester:(OI)(CI)(F)\r\nSuccessfully processed 1 files; Failed processing 0 files`, stderr: '' };
  };
  const result = Platform.checkOwnerOnlyFile(FILE, { runner, env: ENV });
  assert.equal(result.ok, false);
  assert.ok(result.problems.some((p) => p.includes(FILE) && p.includes('BUILTIN\\Users')), result.problems.join('; '));
});

test('checkOwnerOnlyFile fails precisely when the file ACL cannot be read back', () => {
  const runner: CommandRunner = (file, args) => {
    if (file.endsWith('whoami.exe')) return { status: 0, stdout: 'PC\\tester\r\n', stderr: '' };
    if (args[0] === FILE) return { status: -1, stdout: '', stderr: 'gone' };
    return { status: 0, stdout: `${ROOT} PC\\tester:(OI)(CI)(F)\r\nSuccessfully processed 1 files; Failed processing 0 files`, stderr: '' };
  };
  const result = Platform.checkOwnerOnlyFile(FILE, { runner, env: ENV });
  assert.equal(result.ok, false);
  assert.ok(result.problems.some((p) => p.includes(FILE) && p.includes('gone')), result.problems.join('; '));
});

test('check fails precisely when icacls cannot be read back', () => {
  const runner: CommandRunner = (file) =>
    file.endsWith('whoami.exe')
      ? { status: 0, stdout: 'PC\\tester\n', stderr: '' }
      : { status: -1, stdout: '', stderr: 'gone' };
  const result = Platform.checkOwnerOnlyDir(ROOT, { runner, env: ENV });
  assert.equal(result.ok, false);
  assert.ok(result.problems.length > 0);
});

const skipWin = { skip: process.platform !== 'win32' ? 'Windows only' : false };

test('real: a fresh root has inheritance removed and only the current user granted', skipWin, () => {
  const base = mkdtempSync(join(tmpdir(), 'devweft-acl-'));
  try {
    const roots = Platform.paths({ homeDir: base, env: { DEVWEFT_HOME: base } });
    Platform.ensureRoots(roots);
    const token = join(roots.config, 'gateway-token');
    writeFileSync(token, 'tok-real-win\n');
    for (const dir of Object.values(roots)) {
      assert.deepEqual(Platform.checkOwnerOnlyDir(dir), { ok: true, problems: [] }, dir);
    }
    assert.deepEqual(Platform.checkOwnerOnlyFile(token), { ok: true, problems: [] });
    // Independently permissive child: grant Everyone (SID form, locale-free)
    // read on the file only; the root stays owner-only, the file must fail.
    const icacls = join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'icacls.exe');
    const granted = spawnSync(icacls, [token, '/grant:r', '*S-1-1-0:(R)'], { encoding: 'utf8' });
    assert.equal(granted.status, 0, granted.stderr ?? '');
    assert.equal(Platform.checkOwnerOnlyDir(roots.config).ok, true, 'root itself is still owner-only');
    const verdict = Platform.checkOwnerOnlyFile(token);
    assert.equal(verdict.ok, false);
    assert.ok(verdict.problems.some((p) => p.includes(token)), verdict.problems.join('; '));
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});
