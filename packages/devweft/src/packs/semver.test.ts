import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  VERSION,
  checkCoreCompatibility,
  comparePackVersions,
  isPackRange,
  isPackVersion,
  packVersionInRange,
  parsePackRange,
  parsePackVersion,
  validatePackManifest,
} from './index.ts';
import { VERSION as HOST_VERSION } from '../index.ts';

// R-Q01c pack-manifest slice (task 1.3; DW-026; ADR-028/034 precedent):
// strict x.y.z versions, the bounded range grammar (design D4) with caret
// semantics, and the core-range check against the host VERSION. Scenarios
// named after openspec/changes/pack-manifest-and-compatibility/specs/pack-manifest.

test('parsePackVersion accepts strict x.y.z and rejects everything else', () => {
  assert.deepEqual(parsePackVersion('0.0.0'), { major: 0, minor: 0, patch: 0 });
  assert.deepEqual(parsePackVersion('1.2.3'), { major: 1, minor: 2, patch: 3 });
  assert.deepEqual(parsePackVersion('10.20.30'), { major: 10, minor: 20, patch: 30 });
  assert.deepEqual(parsePackVersion(' 1.2.3 '), { major: 1, minor: 2, patch: 3 });

  for (const bad of [
    '1.2',
    'v1.2.3',
    '1.2.3-beta',
    '1.2.3+build',
    '1.2.x',
    '1.2.3.4',
    '1',
    '',
    '   ',
    '01.2.3',
    '1.02.3',
    '1.2.03',
    'a.b.c',
    '1..2',
    '.1.2',
    '1.2.',
    '-1.2.3',
    '1.-2.3',
    '*',
    'latest',
    '>=1.2.3',
    '^1.2.3',
  ]) {
    assert.equal(parsePackVersion(bad), null, bad);
    assert.equal(isPackVersion(bad), false, bad);
  }
  for (const bad of [null, undefined, 123, 1.23, {}, [], true]) {
    assert.equal(parsePackVersion(bad as unknown), null, String(bad));
  }
  assert.equal(isPackVersion('1.2.3'), true);
  assert.equal(isPackVersion('0.1.0'), true);
});

function mustParseVersion(input: string): { major: number; minor: number; patch: number } {
  const parsed = parsePackVersion(input);
  assert.notEqual(parsed, null, input);
  return parsed as { major: number; minor: number; patch: number };
}

test('comparePackVersions orders numerically by major, minor, patch', () => {
  assert.equal(comparePackVersions('0.1.0', '0.1.0'), 0);
  assert.equal(comparePackVersions('1.2.3', '1.2.3'), 0);
  assert.ok((comparePackVersions('1.0.0', '0.9.9') ?? -1) > 0);
  assert.ok((comparePackVersions('0.9.9', '1.0.0') ?? 1) < 0);
  assert.ok((comparePackVersions('1.3.0', '1.2.9') ?? -1) > 0);
  assert.ok((comparePackVersions('1.2.9', '1.3.0') ?? 1) < 0);
  assert.ok(
    (comparePackVersions('1.2.10', '1.2.3') ?? -1) > 0,
    'patch compares numerically, not lexicographically',
  );
  assert.ok((comparePackVersions('2.0.0', '10.0.0') ?? 1) < 0, 'major compares numerically');
  // Parsed tuples compare identically to their canonical strings.
  assert.equal(comparePackVersions(mustParseVersion('1.2.3'), mustParseVersion('1.2.3')), 0);
  assert.ok((comparePackVersions(mustParseVersion('0.2.0'), '0.1.9') ?? -1) > 0);
});

test('comparePackVersions fails closed (null) on malformed input', () => {
  assert.equal(comparePackVersions('1.2', '1.2.3'), null);
  assert.equal(comparePackVersions('1.2.3', 'v1.2.3'), null);
  assert.equal(comparePackVersions('', ''), null);
  assert.equal(comparePackVersions(null as unknown as string, '1.0.0'), null);
});

test('parsePackRange accepts the bounded grammar (design D4)', () => {
  const valid = [
    '>=0.1.0 <1.0.0',
    '>=2.0.0',
    '>1.0.0',
    '<=1.0.0',
    '<2.0.0',
    '=1.2.3',
    '==1.2.3',
    '1.2.3',
    '^1.2.3',
    '^0.1.0',
    '^0.0.3',
    '>=1.0.0 <=2.0.0 >1.0.1 <1.9.9 =1.5.0 ==1.5.0 ^1.0.0 1.0.0',
    '  >=1.0.0   <2.0.0  ',
    '>=1.0.0\t<2.0.0',
  ];
  for (const range of valid) {
    assert.notEqual(parsePackRange(range), null, range);
    assert.equal(isPackRange(range), true, range);
  }
  const parsed = parsePackRange('>=0.1.0 <1.0.0');
  assert.deepEqual(parsed, [
    { op: '>=', version: { major: 0, minor: 1, patch: 0 } },
    { op: '<', version: { major: 1, minor: 0, patch: 0 } },
  ]);
  // Bare exact is an exact comparator.
  assert.deepEqual(parsePackRange('1.2.3'), [{ op: '=', version: { major: 1, minor: 2, patch: 3 } }]);
  assert.deepEqual(parsePackRange('^1.2.3'), [{ op: '^', version: { major: 1, minor: 2, patch: 3 } }]);
});

test('parsePackRange rejects malformed ranges fail-closed (scenario: Malformed range)', () => {
  const malformed = [
    '~latest',
    'latest',
    '~1.2.3',
    '*',
    '1.2',
    '>=',
    '>=1.2',
    '>=v1.2.3',
    'v1.2.3',
    '1.2.3-beta',
    '>=1.0.0 || <2.0.0',
    '>=1.0.0, <2.0.0',
    '1.0.0 - 2.0.0',
    '=>1.0.0',
    '=<1.0.0',
    '>>1.0.0',
    '^^1.0.0',
    '>= 1.0.0',
    '',
    '   ',
    '>=01.0.0',
    '1.x',
    'x',
    '>==1.0.0',
    '===1.0.0',
    '!=1.0.0',
    '~>1.0.0',
  ];
  for (const range of malformed) {
    assert.equal(parsePackRange(range), null, range);
    assert.equal(isPackRange(range), false, range);
  }
  for (const bad of [null, undefined, 42, {}, [], true]) {
    assert.equal(parsePackRange(bad as unknown), null, String(bad));
    assert.equal(isPackRange(bad as unknown), false, String(bad));
  }
  // Bounded: more than 8 comparators is refused even when each is well-formed.
  const nine = Array.from({ length: 9 }, () => '>=1.0.0').join(' ');
  assert.equal(parsePackRange(nine), null);
  assert.equal(isPackRange(nine), false);
  // Bounded length: an over-long range string is refused.
  const long = `>=${'1'.repeat(600)}.0.0`;
  assert.equal(parsePackRange(long), null);
});

test('range comparators: >=, >, <=, <, =, == and bare exact', () => {
  assert.equal(packVersionInRange('1.0.0', '>=1.0.0'), true);
  assert.equal(packVersionInRange('1.0.1', '>=1.0.0'), true);
  assert.equal(packVersionInRange('0.9.9', '>=1.0.0'), false);
  assert.equal(packVersionInRange('1.0.1', '>1.0.0'), true);
  assert.equal(packVersionInRange('1.0.0', '>1.0.0'), false);
  assert.equal(packVersionInRange('1.0.0', '<=1.0.0'), true);
  assert.equal(packVersionInRange('1.0.1', '<=1.0.0'), false);
  assert.equal(packVersionInRange('0.9.9', '<1.0.0'), true);
  assert.equal(packVersionInRange('1.0.0', '<1.0.0'), false);
  assert.equal(packVersionInRange('1.2.3', '=1.2.3'), true);
  assert.equal(packVersionInRange('1.2.4', '=1.2.3'), false);
  assert.equal(packVersionInRange('1.2.3', '==1.2.3'), true);
  assert.equal(packVersionInRange('1.2.4', '==1.2.3'), false);
  assert.equal(packVersionInRange('1.2.3', '1.2.3'), true);
  assert.equal(packVersionInRange('1.2.4', '1.2.3'), false);
  // Conjunction: every comparator must hold.
  assert.equal(packVersionInRange('0.5.0', '>=0.1.0 <1.0.0'), true);
  assert.equal(packVersionInRange('0.0.9', '>=0.1.0 <1.0.0'), false);
  assert.equal(packVersionInRange('1.0.0', '>=0.1.0 <1.0.0'), false);
  assert.equal(packVersionInRange('0.1.0', '>=0.1.0 <1.0.0'), true);
});

test('caret semantics: ^ allows changes that do not modify the leftmost non-zero component (AC-05)', () => {
  // ^1.2.3 := >=1.2.3 <2.0.0
  assert.equal(packVersionInRange('1.2.3', '^1.2.3'), true);
  assert.equal(packVersionInRange('1.9.9', '^1.2.3'), true);
  assert.equal(packVersionInRange('1.2.2', '^1.2.3'), false);
  assert.equal(packVersionInRange('2.0.0', '^1.2.3'), false);
  assert.equal(packVersionInRange('0.9.9', '^1.2.3'), false);
  // ^0.2.3 := >=0.2.3 <0.3.0
  assert.equal(packVersionInRange('0.2.3', '^0.2.3'), true);
  assert.equal(packVersionInRange('0.2.9', '^0.2.3'), true);
  assert.equal(packVersionInRange('0.3.0', '^0.2.3'), false);
  assert.equal(packVersionInRange('0.2.2', '^0.2.3'), false);
  assert.equal(packVersionInRange('1.0.0', '^0.2.3'), false);
  // ^0.0.3 := >=0.0.3 <0.0.4 (exact)
  assert.equal(packVersionInRange('0.0.3', '^0.0.3'), true);
  assert.equal(packVersionInRange('0.0.4', '^0.0.3'), false);
  assert.equal(packVersionInRange('0.0.2', '^0.0.3'), false);
  // ^0.0.0 := exactly 0.0.0
  assert.equal(packVersionInRange('0.0.0', '^0.0.0'), true);
  assert.equal(packVersionInRange('0.0.1', '^0.0.0'), false);
  // Host-shaped range: caret on the current 0.x line.
  assert.equal(packVersionInRange('0.1.0', '^0.1.0'), true);
  assert.equal(packVersionInRange('0.1.9', '^0.1.0'), true);
  assert.equal(packVersionInRange('0.2.0', '^0.1.0'), false);
});

test('packVersionInRange fails closed on malformed version or range', () => {
  assert.equal(packVersionInRange('1.2', '>=1.0.0'), false);
  assert.equal(packVersionInRange('v1.2.3', '>=1.0.0'), false);
  assert.equal(packVersionInRange('', '>=1.0.0'), false);
  assert.equal(packVersionInRange('1.2.3', '~latest'), false);
  assert.equal(packVersionInRange('1.2.3', ''), false);
  assert.equal(packVersionInRange('1.2.3', '>=1.0.0 || <2.0.0'), false);
  assert.equal(packVersionInRange(null as unknown as string, '>=1.0.0'), false);
  assert.equal(packVersionInRange('1.2.3', null as unknown as string), false);
});

test('checkCoreCompatibility refuses a host-excluding range naming range and host (scenario: Core range excludes the host)', () => {
  const refused = checkCoreCompatibility('>=2.0.0');
  assert.equal(refused.ok, false);
  if (!refused.ok) {
    assert.equal(refused.hostVersion, HOST_VERSION);
    assert.equal(refused.declaredRange, '>=2.0.0');
    assert.match(refused.reason, />=2\.0\.0/);
    assert.ok(refused.reason.includes(HOST_VERSION), refused.reason);
  }

  const accepted = checkCoreCompatibility('>=0.1.0 <1.0.0');
  assert.equal(accepted.ok, true, JSON.stringify(accepted));
  if (accepted.ok) {
    assert.equal(accepted.hostVersion, HOST_VERSION);
    assert.equal(accepted.declaredRange, '>=0.1.0 <1.0.0');
  }
});

test('checkCoreCompatibility accepts an explicit host version and is fail-closed on malformed input', () => {
  assert.equal(checkCoreCompatibility('>=2.0.0', '0.1.0').ok, false);
  assert.equal(checkCoreCompatibility('>=2.0.0', '2.0.0').ok, true);
  assert.equal(checkCoreCompatibility('^0.1.0', '0.1.0').ok, true);
  assert.equal(checkCoreCompatibility('^0.1.0', '0.2.0').ok, false);
  assert.equal(checkCoreCompatibility('^1.2.3', '1.9.0').ok, true);
  assert.equal(checkCoreCompatibility('^1.2.3', '2.0.0').ok, false);

  for (const bad of ['~latest', '', '>=', '1.2', 42, null, undefined]) {
    const result = checkCoreCompatibility(bad as never);
    assert.equal(result.ok, false, String(bad));
  }
  for (const badHost of ['not-a-version', '', 'v0.1.0', 42, null]) {
    const result = checkCoreCompatibility('>=0.1.0', badHost as never);
    assert.equal(result.ok, false, String(badHost));
  }
});

test('default core check uses the shipped VERSION and mirrors it on the packs port', () => {
  assert.equal(VERSION, HOST_VERSION);
  assert.equal(isPackVersion(VERSION), true);
  // The shipped host (0.1.0) satisfies the minimal-pack example range.
  assert.equal(checkCoreCompatibility('>=0.1.0 <1.0.0').ok, true);
  assert.equal(checkCoreCompatibility('>=0.2.0').ok, false);
});

test('validatePackManifest keeps refusing malformed versions/ranges with the semver module as backstop', () => {
  const base = {
    schemaVersion: 1,
    id: 'official.apartment-management',
    version: '1.0.0',
    name: 'Apartment Management',
    type: 'mission',
    publisher: 'official',
    license: 'Apache-2.0',
    compatibility: { core: '>=0.1.0 <1.0.0' },
    locales: ['en'],
    entrypoint: 'README.md',
    dependencies: [],
    conflicts: [],
    requiresCapabilities: [],
    permissionsRequested: { network: false, shell: false, externalWrite: false, modelUse: 'none' },
    resources: [],
    offline: { reading: true, deterministicExercises: true, remoteAI: false },
  } as Record<string, unknown>;

  // A leading-zero version that the loose manifest regex would accept must
  // still be refused now that the strict semver module backs the validator.
  const leadingZero = validatePackManifest({ ...base, version: '01.2.3' });
  assert.equal(leadingZero.ok, false, JSON.stringify(leadingZero));
  if (!leadingZero.ok) assert.ok(leadingZero.issues.some((i) => i.path === 'version'));

  const leadingZeroRange = validatePackManifest({
    ...base,
    compatibility: { core: '>=01.0.0' },
  });
  assert.equal(leadingZeroRange.ok, false, JSON.stringify(leadingZeroRange));
  if (!leadingZeroRange.ok) {
    assert.ok(leadingZeroRange.issues.some((i) => i.path === 'compatibility.core'));
  }

  // The valid envelope still validates end to end.
  assert.equal(validatePackManifest(base).ok, true);
});
