import { test } from 'node:test';
import assert from 'node:assert/strict';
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
