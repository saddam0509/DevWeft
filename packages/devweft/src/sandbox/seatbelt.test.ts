import { test } from 'node:test';
import assert from 'node:assert/strict';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { seatbeltProfile, seatbeltEscape } from './index.ts';

test('seatbelt profile: deny default is the first policy line', () => {
  const profile = seatbeltProfile({
    command: '/bin/true',
    writablePaths: ['/tmp/ws'],
    readOnlyPaths: ['/tmp/ro'],
    network: false,
    env: {},
  });
  const lines = profile.split('\n').filter((l) => l.trim() !== '');
  assert.equal(lines[0], '(version 1)');
  assert.equal(lines[1], '(deny default)');
});

test('seatbelt profile: writes allowed only under listed writable paths', () => {
  const profile = seatbeltProfile({
    command: '/bin/true',
    writablePaths: ['/tmp/ws-a', '/tmp/ws-b'],
    readOnlyPaths: ['/tmp/ro'],
    network: false,
    env: {},
  });
  assert.match(profile, /\(allow file-write\* \(subpath "\/tmp\/ws-a"\)\)/);
  assert.match(profile, /\(allow file-write\* \(subpath "\/tmp\/ws-b"\)\)/);
  // No write allowance for the read-only path, the root, or home.
  assert.doesNotMatch(profile, /file-write\* \(subpath "\/tmp\/ro"\)/);
  assert.doesNotMatch(profile, /\(allow file-write\*\)/);
  assert.doesNotMatch(profile, /file-write\* \(subpath "\/"\)/);
  const writeLines = profile.split('\n').filter((l) => l.includes('file-write'));
  assert.equal(writeLines.length, 2, `unexpected write allowances: ${writeLines.join(' | ')}`);
});

test('seatbelt profile: read-only paths are readable, home is not granted', () => {
  const profile = seatbeltProfile({
    command: '/bin/true',
    writablePaths: ['/tmp/ws'],
    readOnlyPaths: ['/tmp/ro'],
    network: false,
    env: {},
  });
  assert.match(profile, /\(allow file-read\* \(subpath "\/tmp\/ro"\)\)/);
  // Writable paths are readable too (worker reads its own worktree).
  assert.match(profile, /\(allow file-read\* \(subpath "\/tmp\/ws"\)\)/);
  assert.doesNotMatch(profile, /allow file-(read|write)\* \(subpath "\/Users\/someone"\)/);
  // No blanket read grant: home / other projects stay hidden (deny default).
  assert.doesNotMatch(profile, /^\(allow file-read\*\)$/m);
  assert.doesNotMatch(profile, /\(subpath "\/"\)/);
});

test('seatbelt profile: exec allowed for system and listed subpaths only', () => {
  const profile = seatbeltProfile({
    command: '/bin/true',
    writablePaths: ['/tmp/ws'],
    readOnlyPaths: ['/tmp/ro'],
    network: false,
    env: {},
  });
  for (const sys of ['/usr', '/bin', '/sbin', '/System', '/Library']) {
    assert.match(profile, new RegExp(`\\(allow process-exec\\* \\(subpath "${sys}"\\)\\)`), `missing exec for ${sys}`);
  }
  assert.match(profile, /\(allow process-exec\* \(subpath "\/tmp\/ro"\)\)/);
  assert.match(profile, /\(allow process-exec\* \(subpath "\/tmp\/ws"\)\)/);
  // No unrestricted exec, and no exec for unlisted paths (home).
  assert.doesNotMatch(profile, /^\(allow process-exec\*\)$/m);
  assert.doesNotMatch(profile, /process-exec\* \(subpath "\/Users\//);
  const execLines = profile.split('\n').filter((l) => l.includes('process-exec'));
  assert.equal(execLines.length, 7, `unexpected exec allowances: ${execLines.join(' | ')}`);
});

test('seatbelt profile: signal restricted to same-sandbox targets', () => {
  const profile = seatbeltProfile({
    command: '/bin/true',
    writablePaths: ['/tmp/ws'],
    network: false,
    env: {},
  });
  assert.match(profile, /\(allow signal \(target same-sandbox\)\)/);
  assert.doesNotMatch(profile, /^\(allow signal\)$/m);
});

test('seatbelt profile: network denied unless the spec allows it', () => {
  const base = { command: '/bin/true', writablePaths: ['/tmp/ws'], env: {} };
  const denied = seatbeltProfile({ ...base, network: false });
  assert.doesNotMatch(denied, /\(allow network/);
  const allowed = seatbeltProfile({ ...base, network: true });
  assert.match(allowed, /\(allow network\*\)/);
  const unset = seatbeltProfile({ ...base });
  assert.match(unset, /\(allow network\*\)/, 'network defaults to allowed at L1 (ADR-022)');
});

test('seatbelt profile: paths with quotes and backslashes cannot break out', () => {
  const nasty = '/tmp/ws"evil\\path';
  const profile = seatbeltProfile({
    command: '/bin/true',
    writablePaths: [nasty],
    network: false,
    env: {},
  });
  assert.ok(profile.includes(seatbeltEscape(nasty)), 'escaped path must appear verbatim');
  assert.doesNotMatch(profile, new RegExp(`\\(allow file-write\\* \\(subpath "${nasty.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"\\)\\)`));
});

test('seatbeltEscape escapes backslash then quote', () => {
  assert.equal(seatbeltEscape('a"b\\c'), 'a\\"b\\\\c');
});

// ---------- L2 sealed profile (M8-01) ----------

test('seatbelt L2 profile: no file-write* to listed paths, only /dev/null writable', () => {
  const profile = seatbeltProfile(
    {
      command: '/bin/true',
      writablePaths: ['/tmp/ws-a', '/tmp/ws-b'],
      readOnlyPaths: ['/tmp/ro'],
      network: false,
      env: {},
    },
    true,
  );
  const lines = profile.split('\n').filter((l) => l.trim() !== '');
  assert.equal(lines[0], '(version 1)');
  assert.equal(lines[1], '(deny default)');
  // Listed paths stay readable (sealed runs inspect, they cannot write).
  assert.match(profile, /\(allow file-read\* \(subpath "\/tmp\/ro"\)\)/);
  assert.match(profile, /\(allow file-read\* \(subpath "\/tmp\/ws-a"\)\)/);
  assert.match(profile, /\(allow file-read\* \(subpath "\/tmp\/ws-b"\)\)/);
  // No write allowance for any listed path.
  assert.doesNotMatch(profile, /file-write\* \(subpath "\/tmp\/ws-a"\)/);
  assert.doesNotMatch(profile, /file-write\* \(subpath "\/tmp\/ws-b"\)/);
  assert.doesNotMatch(profile, /file-write\* \(subpath "\/tmp\/ro"\)/);
  assert.doesNotMatch(profile, /\(allow file-write\*\)/);
  // The only writable target is /dev/null (process start-up writes).
  const writeLines = profile.split('\n').filter((l) => l.includes('file-write'));
  assert.deepEqual(writeLines, ['(allow file-write* (literal "/dev/null"))']);
});

test('seatbelt L2 profile: network never allowed, even when the spec allows it', () => {
  for (const network of [true, false, undefined]) {
    const profile = seatbeltProfile({ command: '/bin/true', writablePaths: ['/tmp/ws'], network, env: {} }, true);
    assert.doesNotMatch(profile, /\(allow network/, `network must never be allowed at L2 (spec.network=${String(network)})`);
  }
  // The L1 profile still honours the spec (alias back-compat).
  const l1 = seatbeltProfile({ command: '/bin/true', writablePaths: ['/tmp/ws'], network: true, env: {} });
  assert.match(l1, /\(allow network\*\)/);
});

test('seatbelt L2 profile: home is never readable', () => {
  const profile = seatbeltProfile(
    { command: '/bin/true', writablePaths: ['/tmp/ws'], readOnlyPaths: ['/tmp/ro'], network: true, env: {} },
    true,
  );
  const home = seatbeltEscape(homedir());
  assert.doesNotMatch(profile, new RegExp(`\\(allow file-(read|write)\\* \\(subpath "${home.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"\\)\\)`));
  assert.doesNotMatch(profile, /\(allow file-read\*\)/);
  assert.doesNotMatch(profile, /\(allow file-write\* \(subpath "\/Users\//);
});

test('seatbelt L2 profile keeps the L1 start-up rules (proven on macos-latest CI)', () => {
  const profile = seatbeltProfile({ command: '/bin/true', writablePaths: ['/tmp/ws'], readOnlyPaths: ['/tmp/ro'], env: {} }, true);
  for (const sys of ['/usr', '/bin', '/sbin', '/System', '/Library']) {
    assert.match(profile, new RegExp(`\\(allow file-read\\* \\(subpath "${sys}"\\)\\)`), `missing read for ${sys}`);
    assert.match(profile, new RegExp(`\\(allow process-exec\\* \\(subpath "${sys}"\\)\\)`), `missing exec for ${sys}`);
  }
  assert.match(profile, /\(allow file-read\* \(literal "\/"\)\)/);
  assert.match(profile, /\(allow file-read\* \(subpath "\/private\/etc"\)\)/);
  assert.match(profile, /\(allow file-read\* \(subpath "\/private\/var\/db"\)\)/);
  assert.match(profile, /\(allow file-read\* \(subpath "\/dev"\)\)/);
  assert.match(profile, /\(allow process-exec\* \(subpath "\/tmp\/ro"\)\)/, 'command under a listed path must still exec');
  assert.match(profile, /\(allow process-fork\)/);
  assert.match(profile, /\(allow file-read-metadata\)/);
  assert.match(profile, /\(allow sysctl-read\)/);
  assert.match(profile, /\(allow mach-lookup\)/);
  assert.match(profile, /\(allow iokit-open\)/);
  assert.match(profile, /\(allow ipc-posix-shm-read\*\)/);
  assert.match(profile, /\(allow signal \(target same-sandbox\)\)/);
  assert.match(profile, /\(allow file-map-executable \(subpath "\/usr"\)\)/);
});

test('seatbelt L2 profile: home-covering listed mounts are excluded after resolution', { skip: process.platform === 'win32' ? 'POSIX home paths; L2 and Seatbelt are not offered on Windows' : false }, () => {
  const home = seatbeltEscape(homedir());
  const sub = `${homedir()}/.dw-scoped`;
  const profile = seatbeltProfile(
    {
      command: '/bin/true',
      writablePaths: [homedir()],
      readOnlyPaths: [homedir(), sub],
      network: true,
      env: {},
    },
    true,
  );
  // No read/write/exec grant covers the home directory itself at L2.
  assert.doesNotMatch(profile, new RegExp(`\\(allow file-read\\* \\(subpath "${home}"\\)\\)`));
  assert.doesNotMatch(profile, new RegExp(`\\(allow process-exec\\* \\(subpath "${home}"\\)\\)`));
  assert.doesNotMatch(profile, new RegExp(`\\(allow file-map-executable \\(subpath "${home}"\\)\\)`));
  // The scoped descendant stays granted.
  assert.match(profile, new RegExp(`\\(allow file-read\\* \\(subpath "${seatbeltEscape(sub)}"\\)\\)`));
  assert.match(profile, new RegExp(`\\(allow process-exec\\* \\(subpath "${seatbeltEscape(sub)}"\\)\\)`));
});

test('seatbelt L1 profile: listed home mount is still granted (L1 unchanged)', { skip: process.platform === 'win32' ? 'POSIX home paths; L2 and Seatbelt are not offered on Windows' : false }, () => {
  const home = seatbeltEscape(homedir());
  const profile = seatbeltProfile({ command: '/bin/true', writablePaths: [homedir()], network: false, env: {} });
  assert.match(profile, new RegExp(`\\(allow file-read\\* \\(subpath "${home}"\\)\\)`));
  assert.match(profile, new RegExp(`\\(allow file-write\\* \\(subpath "${home}"\\)\\)`));
});

test('seatbelt L2 profile: relative mounts resolve against the launch cwd and cannot cover home', { skip: process.platform === 'win32' ? 'POSIX home paths; L2 and Seatbelt are not offered on Windows' : false }, () => {
  // Launch cwd is a scoped dir under home; a relative '..' mount would
  // land on home itself. The profile must normalise it away entirely,
  // and a kept relative mount must appear as its launch-cwd absolute.
  const launch = join(homedir(), 'ws');
  const profile = seatbeltProfile(
    { command: '/bin/true', readOnlyPaths: ['..', 'repo'], network: true, env: {} },
    true,
    launch,
  );
  const home = seatbeltEscape(homedir());
  const repoAbs = seatbeltEscape(join(launch, 'repo'));
  assert.doesNotMatch(profile, new RegExp(`\\(allow file-read\\* \\(subpath "${home}"\\)\\)`));
  assert.match(profile, new RegExp(`\\(allow file-read\\* \\(subpath "${repoAbs}"\\)\\)`), 'kept mount must be the launch-cwd absolute path');
  assert.doesNotMatch(profile, /\(subpath "\.\.\)\)/, 'relative spelling must not reach the policy');
});

test('seatbelt L2 profile: without a launch cwd, relative mounts resolve against process.cwd()', { skip: process.platform === 'win32' ? 'POSIX home paths; L2 and Seatbelt are not offered on Windows' : false }, () => {
  const profile = seatbeltProfile({ command: '/bin/true', readOnlyPaths: ['repo'], env: {} }, true);
  const expected = seatbeltEscape(join(process.cwd(), 'repo'));
  assert.match(profile, new RegExp(`\\(allow file-read\\* \\(subpath "${expected}"\\)\\)`));
});

// ---------- L1 agent paths (M8-06, #80) ----------

test('seatbelt L1 profile: declared agent folders are granted exactly, home itself is not', () => {
  const profile = seatbeltProfile({
    command: '/home/user/.opencode/bin/opencode',
    readOnlyPaths: [
      '/home/user/.config/opencode',
      '/home/user/.opencode/bin',
      '/home/user/.nvm/versions/node/v24/bin',
      '/home/user/repo/packages/devweft/src',
    ],
    writablePaths: ['/home/user/.local/share/opencode', '/home/user/.local/state/opencode', '/home/user/.cache/opencode'],
    network: true,
    env: {},
  });
  // Read granted on declared config and the read-only launch paths.
  for (const ro of ['/home/user/.config/opencode', '/home/user/.nvm/versions/node/v24/bin', '/home/user/repo/packages/devweft/src']) {
    assert.match(profile, new RegExp(`\\(allow file-read\\* \\(subpath "${ro.replaceAll('/', '\\/')}"\\)\\)`), `${ro} must be readable at L1`);
  }
  // Write granted only on the writable declared folders.
  for (const w of ['/home/user/.local/share/opencode', '/home/user/.local/state/opencode']) {
    assert.match(profile, new RegExp(`\\(allow file-write\\* \\(subpath "${w.replaceAll('/', '\\/')}"\\)\\)`), `${w} must be writable at L1`);
  }
  // Nothing else under home: no home grant, no .ssh grant, no write on config.
  assert.doesNotMatch(profile, /\(allow file-(read|write)\* \(subpath "\/home\/user"\)\)/);
  assert.doesNotMatch(profile, /subpath "\/home\/user\/\.ssh"/);
  assert.doesNotMatch(profile, /file-write\* \(subpath "\/home\/user\/\.config\/opencode"\)/);
  assert.doesNotMatch(profile, /file-write\* \(subpath "\/home\/user\/repo"/);
  // Exec and map-executable granted for the agent binary's folder.
  assert.match(profile, /\(allow process-exec\* \(subpath "\/home\/user\/\.opencode\/bin"\)\)/);
  assert.match(profile, /\(allow file-map-executable \(subpath "\/home\/user\/\.opencode\/bin"\)\)/);
});

test('seatbelt L2 profile: agent path fields never grant home folders (sealed unchanged)', () => {
  const profile = seatbeltProfile(
    {
      command: '/home/user/.opencode/bin/opencode',
      readOnlyPaths: ['/home/user/.config/opencode'],
      writablePaths: ['/home/user/.local/share/opencode'],
      network: true,
      env: {},
    },
    true,
  );
  // L2 sealed: the only write allowance is /dev/null, exactly as before.
  const writeLines = profile.split('\n').filter((l) => l.includes('file-write'));
  assert.deepEqual(writeLines, ['(allow file-write* (literal "/dev/null"))']);
  assert.doesNotMatch(profile, /\(allow file-write\* \(subpath "\/home\/user/);
  assert.doesNotMatch(profile, /\(allow network\*\)/);
});

// ---------- protected executable paths (M10-06, #92) ----------

test('seatbelt L1 profile: protected subfolder of a writable folder is deny-write after the allows', () => {
  const profile = seatbeltProfile({
    command: '/bin/true',
    writablePaths: ['/home/user/ws'],
    agentWritablePaths: ['/home/user/.cache/opencode'],
    protectedPaths: ['/home/user/.cache/opencode/bin'],
    network: false,
    env: {},
  });
  // Usable inside the sandbox: read, exec and map-executable granted.
  assert.match(profile, /\(allow file-read\* \(subpath "\/home\/user\/\.cache\/opencode\/bin"\)\)/);
  assert.match(profile, /\(allow process-exec\* \(subpath "\/home\/user\/\.cache\/opencode\/bin"\)\)/);
  assert.match(profile, /\(allow file-map-executable \(subpath "\/home\/user\/\.cache\/opencode\/bin"\)\)/);
  // The parent folder stays writable...
  assert.match(profile, /\(allow file-write\* \(subpath "\/home\/user\/\.cache\/opencode"\)\)/);
  // ...but the protected subfolder gets a trailing deny-write (last rule wins).
  const deny = '(deny file-write* (subpath "/home/user/.cache/opencode/bin"))';
  assert.ok(profile.includes(deny), `missing deny-write:\n${profile}`);
  const denyIdx = profile.indexOf(deny);
  const allowIdx = profile.indexOf('(allow file-write* (subpath "/home/user/.cache/opencode"))');
  assert.ok(denyIdx > allowIdx, 'deny-write must come after the parent write allowance');
  assert.doesNotMatch(profile, /\(allow file-write\* \(subpath "\/home\/user\/\.cache\/opencode\/bin"\)\)/);
});

test('seatbelt L1 profile: ordinary writable parent is denied too (not only agent fields)', () => {
  const profile = seatbeltProfile({
    command: '/bin/true',
    writablePaths: ['/home/user/.tokeneconomizer'],
    protectedPaths: ['/home/user/.tokeneconomizer/bin'],
    network: false,
    env: {},
  });
  assert.ok(profile.includes('(deny file-write* (subpath "/home/user/.tokeneconomizer/bin"))'));
});

test('seatbelt L2 sealed profile: protected paths stay read-only, no write allowance', () => {
  const profile = seatbeltProfile(
    {
      command: '/bin/true',
      writablePaths: ['/home/user/.cache/opencode'],
      protectedPaths: ['/home/user/.cache/opencode/bin'],
      network: true,
      env: {},
    },
    true,
  );
  const writeLines = profile.split('\n').filter((l) => l.includes('file-write'));
  assert.deepEqual(writeLines, [
    '(allow file-write* (literal "/dev/null"))',
    '(deny file-write* (subpath "/home/user/.cache/opencode/bin"))',
  ]);
});

test('seatbelt profile: absent protected path emits nothing', () => {
  const base = { command: '/bin/true', writablePaths: ['/tmp/ws'], network: false, env: {} };
  const withEmpty = seatbeltProfile({ ...base, protectedPaths: [] });
  const without = seatbeltProfile({ ...base });
  assert.equal(withEmpty, without);
  assert.doesNotMatch(without, /deny file-write\* \(subpath "\/home\/user\/\.cache\/opencode\/bin"\)/);
});

test('Seatbelt profile uses only operation names sandbox-exec accepts (CI on macos-latest rejected posix-shm-read*)', () => {
  const profile = seatbeltProfile({ command: '/bin/echo', writablePaths: ['/tmp/wt'] });
  assert.match(profile, /\(allow ipc-posix-shm-read\*\)/);
  assert.doesNotMatch(profile, /\(allow posix-shm/);
  assert.match(profile, /\(allow file-read-metadata\)/);
  // Start-up needs proven on macos-latest: root entry, system config, map-executable.
  assert.match(profile, /\(allow file-read\* \(literal "\/"\)\)/);
  assert.match(profile, /\(allow file-map-executable \(subpath "\/tmp\/wt"\)\)/);
  assert.doesNotMatch(profile, /\(allow file-map-executable\)/, 'map-executable is never unrestricted');
});
