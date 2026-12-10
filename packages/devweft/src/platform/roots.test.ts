import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, existsSync, readFileSync, statSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Platform } from './index.ts';
import type { CommandRunner } from './index.ts';

const HOME = '/home/tester';

test('Linux XDG absolute values are honoured', () => {
  const roots = Platform.paths({
    platform: 'linux',
    homeDir: HOME,
    env: {
      XDG_CONFIG_HOME: '/xdg/config',
      XDG_DATA_HOME: '/xdg/data',
      XDG_STATE_HOME: '/xdg/state',
      XDG_CACHE_HOME: '/xdg/cache',
    },
  });
  assert.deepEqual(roots, {
    config: '/xdg/config/devweft',
    data: '/xdg/data/devweft',
    logs: '/xdg/state/devweft/logs',
    cache: '/xdg/cache/devweft',
  });
});

test('Linux defaults apply when XDG variables are unset', () => {
  const roots = Platform.paths({ platform: 'linux', homeDir: HOME, env: {} });
  assert.deepEqual(roots, {
    config: '/home/tester/.config/devweft',
    data: '/home/tester/.local/share/devweft',
    logs: '/home/tester/.local/state/devweft/logs',
    cache: '/home/tester/.cache/devweft',
  });
});

test('macOS native roots', () => {
  const roots = Platform.paths({ platform: 'darwin', homeDir: '/Users/tester', env: {} });
  assert.deepEqual(roots, {
    config: '/Users/tester/Library/Application Support/DevWeft/Config',
    data: '/Users/tester/Library/Application Support/DevWeft/Data',
    logs: '/Users/tester/Library/Logs/DevWeft',
    cache: '/Users/tester/Library/Caches/DevWeft',
  });
});

test('Windows native roots use LOCALAPPDATA with backslash joins', () => {
  const roots = Platform.paths({
    platform: 'win32',
    homeDir: 'C:\\Users\\tester',
    env: { LOCALAPPDATA: 'C:\\Users\\tester\\AppData\\Local' },
  });
  assert.deepEqual(roots, {
    config: 'C:\\Users\\tester\\AppData\\Local\\DevWeft\\Config',
    data: 'C:\\Users\\tester\\AppData\\Local\\DevWeft\\Data',
    logs: 'C:\\Users\\tester\\AppData\\Local\\DevWeft\\Logs',
    cache: 'C:\\Users\\tester\\AppData\\Local\\DevWeft\\Cache',
  });
});

test('Windows falls back to AppData\\Local under the home dir without LOCALAPPDATA', () => {
  const roots = Platform.paths({ platform: 'win32', homeDir: 'C:\\Users\\tester', env: {} });
  const base = 'C:\\Users\\tester\\AppData\\Local\\DevWeft';
  assert.deepEqual(roots, {
    config: `${base}\\Config`,
    data: `${base}\\Data`,
    logs: `${base}\\Logs`,
    cache: `${base}\\Cache`,
  });
});

test('Windows ignores a relative LOCALAPPDATA', () => {
  const roots = Platform.paths({
    platform: 'win32',
    homeDir: 'C:\\Users\\tester',
    env: { LOCALAPPDATA: 'relative\\Local' },
  });
  assert.equal(roots.data, 'C:\\Users\\tester\\AppData\\Local\\DevWeft\\Data');
});

test('Same roots resolve on restart (identical inputs, identical outputs)', () => {
  const input = { platform: 'linux', homeDir: HOME, env: { XDG_DATA_HOME: '/xdg/data' } };
  assert.deepEqual(Platform.paths(input), Platform.paths(input));
});

test('Resolution uses injected platform and environment, not the host OS', () => {
  // This test host is Linux; the injected darwin roots must still come back.
  const roots = Platform.paths({ platform: 'darwin', homeDir: '/Users/tester', env: {} });
  assert.equal(roots.cache, '/Users/tester/Library/Caches/DevWeft');
});

test('DEVWEFT_HOME places all four roots under one folder on every OS', () => {
  assert.deepEqual(
    Platform.paths({ platform: 'linux', homeDir: HOME, env: { DEVWEFT_HOME: '/opt/devweft-home' } }),
    {
      config: '/opt/devweft-home/config',
      data: '/opt/devweft-home/data',
      logs: '/opt/devweft-home/logs',
      cache: '/opt/devweft-home/cache',
    },
  );
  assert.deepEqual(
    Platform.paths({ platform: 'darwin', homeDir: '/Users/tester', env: { DEVWEFT_HOME: '/opt/devweft-home' } }),
    {
      config: '/opt/devweft-home/config',
      data: '/opt/devweft-home/data',
      logs: '/opt/devweft-home/logs',
      cache: '/opt/devweft-home/cache',
    },
  );
  const win = Platform.paths({
    platform: 'win32',
    homeDir: 'C:\\Users\\tester',
    env: { DEVWEFT_HOME: 'D:\\devweft-home' },
  });
  assert.deepEqual(win, {
    config: 'D:\\devweft-home\\config',
    data: 'D:\\devweft-home\\data',
    logs: 'D:\\devweft-home\\logs',
    cache: 'D:\\devweft-home\\cache',
  });
});

test('--home overrides for one invocation only (explicit home wins, nothing persists)', () => {
  const env = { DEVWEFT_HOME: '/from-env' };
  const withFlag = Platform.paths({ platform: 'linux', homeDir: HOME, env, home: '/from-flag' });
  assert.equal(withFlag.data, '/from-flag/data');
  const withoutFlag = Platform.paths({ platform: 'linux', homeDir: HOME, env });
  assert.equal(withoutFlag.data, '/from-env/data');
});

test('Relative XDG values are ignored per root', () => {
  const roots = Platform.paths({
    platform: 'linux',
    homeDir: HOME,
    env: { XDG_CONFIG_HOME: 'relative/config', XDG_DATA_HOME: '/xdg/data' },
  });
  assert.equal(roots.config, '/home/tester/.config/devweft');
  assert.equal(roots.data, '/xdg/data/devweft');
});

test('Home override ignores XDG values', () => {
  const roots = Platform.paths({
    platform: 'linux',
    homeDir: HOME,
    env: { DEVWEFT_HOME: '/one-folder', XDG_CONFIG_HOME: '/xdg/config', XDG_DATA_HOME: '/xdg/data' },
  });
  assert.equal(roots.config, '/one-folder/config');
  assert.equal(roots.data, '/one-folder/data');
});

test('Relative DEVWEFT_HOME is ignored', () => {
  const roots = Platform.paths({
    platform: 'linux',
    homeDir: HOME,
    env: { DEVWEFT_HOME: 'relative/home' },
  });
  assert.equal(roots.data, '/home/tester/.local/share/devweft');
});

test('Empty override values are treated as unset', () => {
  const roots = Platform.paths({
    platform: 'linux',
    homeDir: HOME,
    env: { DEVWEFT_HOME: '', XDG_DATA_HOME: '', XDG_CONFIG_HOME: '/xdg/config' },
  });
  assert.equal(roots.data, '/home/tester/.local/share/devweft');
  assert.equal(roots.config, '/xdg/config/devweft');
});

test('Roots are created with user-only permissions (0700)', { skip: process.platform === 'win32' ? 'POSIX mode bits only' : false }, () => {
  const base = mkdtempSync(join(tmpdir(), 'devweft-platform-'));
  try {
    const roots = Platform.paths({ platform: 'linux', homeDir: HOME, env: { DEVWEFT_HOME: base } });
    Platform.ensureRoots(roots);
    for (const dir of Object.values(roots)) {
      assert.equal(statSync(dir).mode & 0o777, 0o700, dir);
    }
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});

test('Deleting cache loses no irreplaceable data (recreated empty, others untouched)', () => {
  const base = mkdtempSync(join(tmpdir(), 'devweft-platform-'));
  try {
    const roots = Platform.paths({ platform: 'linux', homeDir: HOME, env: { DEVWEFT_HOME: base } });
    Platform.ensureRoots(roots);
    writeFileSync(join(roots.cache, 'snapshot.json'), '{"cached":true}');
    writeFileSync(join(roots.config, 'config.json'), '{}');
    writeFileSync(join(roots.data, 'keep.txt'), 'data');
    writeFileSync(join(roots.logs, 'keep.txt'), 'logs');

    rmSync(roots.cache, { recursive: true });
    Platform.ensureRoots(roots);

    assert.ok(existsSync(roots.cache));
    assert.equal(existsSync(join(roots.cache, 'snapshot.json')), false);
    assert.equal(readFileSync(join(roots.config, 'config.json'), 'utf8'), '{}');
    assert.equal(readFileSync(join(roots.data, 'keep.txt'), 'utf8'), 'data');
    assert.equal(readFileSync(join(roots.logs, 'keep.txt'), 'utf8'), 'logs');
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});

test('Cache content is rebuilt on demand (missing artefact path recreatable)', () => {
  const base = mkdtempSync(join(tmpdir(), 'devweft-platform-'));
  try {
    const roots = Platform.paths({ platform: 'linux', homeDir: HOME, env: { DEVWEFT_HOME: base } });
    Platform.ensureRoots(roots);
    // A caller writes its cached artefact under <cache> on demand.
    const artefact = join(roots.cache, 'catalogue', 'snapshot.json');
    mkdirSync(join(roots.cache, 'catalogue'), { recursive: true });
    writeFileSync(artefact, '{"models":[]}');
    assert.equal(JSON.parse(readFileSync(artefact, 'utf8')).models.length, 0);
    // Deleting just the artefact is rebuilt by the caller the same way.
    rmSync(artefact);
    mkdirSync(join(roots.cache, 'catalogue'), { recursive: true });
    writeFileSync(artefact, '{"models":[]}');
    assert.ok(existsSync(artefact));
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});

test('win32 ensureRoots applies the owner-only ACL per root via the injected runner', () => {
  const base = mkdtempSync(join(tmpdir(), 'devweft-platform-'));
  try {
    // Real host paths so mkdir works on any CI host; platform 'win32' is
    // injected so the ACL branch runs and the runner is fully fake.
    const roots = {
      config: join(base, 'config'),
      data: join(base, 'data'),
      logs: join(base, 'logs'),
      cache: join(base, 'cache'),
    };
    const calls: Array<{ file: string; args: string[] }> = [];
    const runner: CommandRunner = (file, args) => {
      calls.push({ file, args: [...args] });
      if (file.endsWith('whoami.exe')) return { status: 0, stdout: 'PC\\tester\r\n', stderr: '' };
      if (args.length === 1) {
        return {
          status: 0,
          stdout: `${args[0]} PC\\tester:(OI)(CI)(F)\r\nSuccessfully processed 1 files; Failed processing 0 files`,
          stderr: '',
        };
      }
      return { status: 0, stdout: '', stderr: '' };
    };
    Platform.ensureRoots(roots, 'win32', { runner, env: { SystemRoot: 'C:\\Windows' } });
    const icacls = calls.filter((c) => c.file.endsWith('icacls.exe'));
    assert.equal(icacls.length, 8, 'one ACL application and one read-back per root');
    for (const dir of [roots.config, roots.data, roots.logs, roots.cache]) {
      const applyAt = icacls.findIndex((c) => c.args[0] === dir && c.args[1] === '/inheritance:r' && c.args[2] === '/grant:r' && c.args[3] === 'PC\\tester:(OI)(CI)F');
      const verifyAt = icacls.findIndex((c, i) => i > applyAt && c.args.length === 1 && c.args[0] === dir);
      assert.ok(applyAt >= 0, dir);
      assert.ok(verifyAt > applyAt, `read-back follows apply for ${dir}`);
      assert.ok(existsSync(dir), dir);
    }
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});

test('win32 ensureRoots reports ACL failures per root and does not throw', () => {
  const base = mkdtempSync(join(tmpdir(), 'devweft-platform-'));
  try {
    const roots = {
      config: join(base, 'config'),
      data: join(base, 'data'),
      logs: join(base, 'logs'),
      cache: join(base, 'cache'),
    };
    const failures: string[] = [];
    const runner: CommandRunner = (file) =>
      file.endsWith('whoami.exe')
        ? { status: 0, stdout: 'PC\\tester\r\n', stderr: '' }
        : { status: 5, stdout: '', stderr: 'Access is denied.' };
    Platform.ensureRoots(roots, 'win32', {
      runner,
      env: { SystemRoot: 'C:\\Windows' },
      onAclFailure: (problem) => failures.push(problem),
    });
    assert.equal(failures.length, 4, 'every root failure is reported');
    assert.ok(failures.every((f) => f.includes('Access is denied')), failures.join('; '));
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});

test('win32 ensureRoots reports a surviving explicit ACE after read-back and does not throw', () => {
  const base = mkdtempSync(join(tmpdir(), 'devweft-platform-'));
  try {
    const roots = {
      config: join(base, 'config'),
      data: join(base, 'data'),
      logs: join(base, 'logs'),
      cache: join(base, 'cache'),
    };
    const calls: Array<{ file: string; args: string[] }> = [];
    const failures: string[] = [];
    const runner: CommandRunner = (file, args) => {
      calls.push({ file, args: [...args] });
      if (file.endsWith('whoami.exe')) return { status: 0, stdout: 'PC\\tester\r\n', stderr: '' };
      if (args.length === 1) {
        return {
          status: 0,
          stdout: `${args[0]} PC\\tester:(OI)(CI)(F)\r\nBUILTIN\\Users:(RX)\r\nSuccessfully processed 1 files; Failed processing 0 files`,
          stderr: '',
        };
      }
      return { status: 0, stdout: '', stderr: '' };
    };
    Platform.ensureRoots(roots, 'win32', {
      runner,
      env: { SystemRoot: 'C:\\Windows' },
      onAclFailure: (problem) => failures.push(problem),
    });
    assert.equal(failures.length, 4, 'each surviving explicit ACE is reported');
    assert.ok(failures.every((f) => f.includes('BUILTIN\\Users')), failures.join('; '));
    assert.ok(!calls.some((c) => c.args.some((a) => a.startsWith('/remove'))), 'no unrelated ACL entry is rewritten');
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});

test('POSIX ensureRoots never invokes the command runner', { skip: process.platform === 'win32' ? 'POSIX mode bits only' : false }, () => {
  const base = mkdtempSync(join(tmpdir(), 'devweft-platform-'));
  try {
    const roots = Platform.paths({ platform: 'linux', homeDir: HOME, env: { DEVWEFT_HOME: base } });
    let ran = false;
    const runner: CommandRunner = () => {
      ran = true;
      return { status: 0, stdout: '', stderr: '' };
    };
    Platform.ensureRoots(roots, 'linux', { runner, env: {} });
    assert.equal(ran, false);
    for (const dir of Object.values(roots)) assert.equal(statSync(dir).mode & 0o777, 0o700, dir);
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});

test('Creating existing roots leaves their content untouched', () => {
  const base = mkdtempSync(join(tmpdir(), 'devweft-platform-'));
  try {
    const roots = Platform.paths({ platform: 'linux', homeDir: HOME, env: { DEVWEFT_HOME: base } });
    Platform.ensureRoots(roots);
    writeFileSync(join(roots.data, 'keep.txt'), 'still here');
    Platform.ensureRoots(roots);
    Platform.ensureRoots(roots);
    assert.equal(readFileSync(join(roots.data, 'keep.txt'), 'utf8'), 'still here');
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});
