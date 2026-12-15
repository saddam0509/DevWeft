import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { PackManifest } from './manifest.ts';
import {
  exportPackLock,
  importPackLock,
  resolvePacks,
  validatePackLock,
} from './resolve.ts';

// R-Q01d pack-manifest slice (tasks 2.1+2.2; DW-026; ADR-013/017/021):
// the bounded resolver (missing/cycle/conflict/depth, one pinned version per
// id, optional-skip reporting) and the canonical lock record export/import.
// Scenarios named after openspec/changes/pack-manifest-and-compatibility/specs/pack-manifest.

function pack(
  id: string,
  version: string,
  dependencies: PackManifest['dependencies'] = [],
  extra: Partial<PackManifest> = {},
): PackManifest {
  return {
    schemaVersion: 1,
    id,
    version,
    name: id,
    type: 'course',
    publisher: 'official',
    license: 'Apache-2.0',
    compatibility: { core: '>=0.1.0 <1.0.0' },
    locales: ['en'],
    entrypoint: 'README.md',
    dependencies,
    conflicts: [],
    requiresCapabilities: [],
    permissionsRequested: { network: false, shell: false, externalWrite: false, modelUse: 'none' },
    resources: [],
    offline: { reading: true, deterministicExercises: true, remoteAI: false },
    ...extra,
  };
}

function dep(id: string, version: string, optional = false): PackManifest['dependencies'][number] {
  return { id, version, optional };
}

function codes(result: ReturnType<typeof resolvePacks>): string[] {
  return result.ok ? [] : result.issues.map((i) => i.code);
}

function reasons(result: ReturnType<typeof resolvePacks>, code: string): string[] {
  return result.ok ? [] : result.issues.filter((i) => i.code === code).map((i) => i.reason);
}

test('Shared dependency pinned once (scenario: Shared dependency pinned once)', () => {
  const catalog = [
    pack('official.git-fundamentals', '1.0.0'),
    pack('official.git-fundamentals', '1.2.0'),
    pack('official.git-fundamentals', '2.0.0'),
    pack('official.mission-a', '1.0.0', [dep('official.git-fundamentals', '>=1.0.0 <2.0.0')]),
    pack('official.mission-b', '1.0.0', [dep('official.git-fundamentals', '^1.0.0')]),
  ];
  const result = resolvePacks(['official.mission-a', 'official.mission-b'], catalog);
  assert.equal(result.ok, true, JSON.stringify(result));
  if (!result.ok) return;
  const course = result.lock.packs.filter((p) => p.id === 'official.git-fundamentals');
  assert.equal(course.length, 1, 'exactly one pinned version per id');
  assert.equal(course[0]?.version, '1.2.0', 'highest version satisfying both ranges');
  assert.deepEqual(result.lock.packs.map((p) => p.id), [
    'official.git-fundamentals',
    'official.mission-a',
    'official.mission-b',
  ]);
  assert.deepEqual(result.lock.dependencies['official.mission-a'], ['official.git-fundamentals']);
  assert.deepEqual(result.lock.dependencies['official.mission-b'], ['official.git-fundamentals']);
  assert.deepEqual(result.lock.dependencies['official.git-fundamentals'], []);
  assert.equal(result.lock.core, '0.1.0');
  assert.deepEqual(result.skippedOptional, []);
});

test('Cycle reported, nothing pinned (scenario: Cycle reported, nothing pinned)', () => {
  const catalog = [
    pack('official.a', '1.0.0', [dep('official.b', '>=1.0.0')]),
    pack('official.b', '1.0.0', [dep('official.a', '>=1.0.0')]),
  ];
  const result = resolvePacks(['official.a'], catalog);
  assert.equal(result.ok, false, JSON.stringify(result));
  assert.ok(codes(result).includes('cycle'), JSON.stringify(result));
  const cycleReasons = reasons(result, 'cycle');
  assert.ok(
    cycleReasons.some((r) => r.includes('official.a') && r.includes('official.b')),
    cycleReasons.join(';'),
  );
});

test('Missing required dependency fails naming the id and requirer', () => {
  const catalog = [pack('official.a', '1.0.0', [dep('official.absent', '>=1.0.0')])];
  const result = resolvePacks(['official.a'], catalog);
  assert.equal(result.ok, false);
  assert.ok(codes(result).includes('missing'), JSON.stringify(result));
  const missing = reasons(result, 'missing');
  assert.ok(missing.some((r) => r.includes('official.absent') && r.includes('official.a')), missing.join(';'));

  const rootMissing = resolvePacks(['official.nope'], catalog);
  assert.equal(rootMissing.ok, false);
  assert.ok(codes(rootMissing).includes('missing'), JSON.stringify(rootMissing));
});

test('Missing optional dependency is skipped, not fatal (scenario: Missing optional dependency is skipped, not fatal)', () => {
  const catalog = [
    pack('official.a', '1.0.0', [
      dep('official.absent', '>=1.0.0', true),
      dep('official.b', '>=1.0.0'),
    ]),
    pack('official.b', '1.0.0'),
  ];
  const result = resolvePacks(['official.a'], catalog);
  assert.equal(result.ok, true, JSON.stringify(result));
  if (!result.ok) return;
  assert.deepEqual(result.lock.packs.map((p) => p.id), ['official.a', 'official.b']);
  assert.equal(result.skippedOptional.length, 1);
  assert.equal(result.skippedOptional[0]?.id, 'official.absent');
  assert.deepEqual(result.skippedOptional[0]?.requiredBy, ['official.a']);
});

test('Conflicting ranges are a conflict, not a downgrade (scenario: Conflicting ranges are a conflict, not a downgrade)', () => {
  const catalog = [
    pack('official.c', '1.5.0'),
    pack('official.c', '2.1.0'),
    pack('official.a', '1.0.0', [dep('official.c', '^1.0.0')]),
    pack('official.b', '1.0.0', [dep('official.c', '^2.0.0')]),
  ];
  const result = resolvePacks(['official.a', 'official.b'], catalog);
  assert.equal(result.ok, false, JSON.stringify(result));
  assert.ok(codes(result).includes('range'), JSON.stringify(result));
  const rangeReasons = reasons(result, 'range');
  assert.ok(
    rangeReasons.some(
      (r) =>
        r.includes('official.c') &&
        r.includes('^1.0.0') &&
        r.includes('^2.0.0') &&
        r.includes('official.a') &&
        r.includes('official.b'),
    ),
    rangeReasons.join(';'),
  );
});

test('Graph beyond the depth cap fails at the dependency chain (scenario: Graph beyond the depth bound)', () => {
  const chain: PackManifest[] = [];
  for (let i = 0; i <= 17; i += 1) {
    const next = i < 17 ? [dep(`official.p${i + 1}`, '>=1.0.0')] : [];
    chain.push(pack(`official.p${i}`, '1.0.0', next));
  }
  const result = resolvePacks(['official.p0'], chain);
  assert.equal(result.ok, false, JSON.stringify(result));
  assert.ok(codes(result).includes('depth'), JSON.stringify(result));
  assert.ok(reasons(result, 'depth').some((r) => r.includes('official.p16')), reasons(result, 'depth').join(';'));

  // The cap is injectable: a 3-chain resolves by default and fails under a tighter cap.
  const small = [
    pack('official.x0', '1.0.0', [dep('official.x1', '>=1.0.0')]),
    pack('official.x1', '1.0.0', [dep('official.x2', '>=1.0.0')]),
    pack('official.x2', '1.0.0'),
  ];
  assert.equal(resolvePacks(['official.x0'], small).ok, true);
  const capped = resolvePacks(['official.x0'], small, { maxDepth: 1 });
  assert.equal(capped.ok, false);
  assert.ok(codes(capped).includes('depth'), JSON.stringify(capped));
});

test('Declared conflicts fail resolution in either direction; version-scoped non-match passes', () => {
  const withConflict = [
    pack('official.a', '1.0.0', [], { conflicts: [{ id: 'official.b' }] }),
    pack('official.b', '1.0.0'),
  ];
  const refused = resolvePacks(['official.a', 'official.b'], withConflict);
  assert.equal(refused.ok, false, JSON.stringify(refused));
  assert.ok(codes(refused).includes('conflict'), JSON.stringify(refused));
  assert.ok(
    reasons(refused, 'conflict').some((r) => r.includes('official.a') && r.includes('official.b')),
    reasons(refused, 'conflict').join(';'),
  );

  // The reverse direction is reported too (pack B declares the conflict).
  const reverse = resolvePacks(
    ['official.a', 'official.b'],
    [
      pack('official.a', '1.0.0'),
      pack('official.b', '1.0.0', [], { conflicts: [{ id: 'official.a', version: '<2.0.0' }] }),
    ],
  );
  assert.equal(reverse.ok, false);
  assert.ok(codes(reverse).includes('conflict'));

  // A version-scoped conflict that does not match the pinned version passes.
  const scoped = resolvePacks(
    ['official.a', 'official.b'],
    [
      pack('official.a', '1.0.0', [], { conflicts: [{ id: 'official.b', version: '<1.0.0' }] }),
      pack('official.b', '1.0.0'),
    ],
  );
  assert.equal(scoped.ok, true, JSON.stringify(scoped));
});

test('Core range excluding the host refuses the pack (scenario: Core range excludes the host)', () => {
  const catalog = [pack('official.a', '1.0.0', [], { compatibility: { core: '>=2.0.0' } })];
  const refused = resolvePacks(['official.a'], catalog);
  assert.equal(refused.ok, false, JSON.stringify(refused));
  assert.ok(codes(refused).includes('core'), JSON.stringify(refused));
  assert.ok(
    reasons(refused, 'core').some((r) => r.includes('>=2.0.0') && r.includes('0.1.0')),
    reasons(refused, 'core').join(';'),
  );
  assert.equal(resolvePacks(['official.a'], catalog, { hostVersion: '2.0.0' }).ok, true);
});

test('Duplicate catalog entries and malformed catalog rows fail closed', () => {
  const dupes = [pack('official.a', '1.0.0'), pack('official.a', '1.0.0')];
  const dupResult = resolvePacks(['official.a'], dupes);
  assert.equal(dupResult.ok, false);
  assert.ok(codes(dupResult).includes('duplicate'), JSON.stringify(dupResult));

  const malformed = resolvePacks(['official.a'], [pack('official.a', 'not-semver')]);
  assert.equal(malformed.ok, false);
  assert.ok(codes(malformed).includes('invalid'), JSON.stringify(malformed));
});

test('Optional dependency absent from the catalog is skipped whole subtree and never fails resolution', () => {
  // The optional pack itself is absent: its whole subtree is one skipped entry.
  const catalog = [pack('official.a', '1.0.0', [dep('official.opt', '>=1.0.0', true)])];
  const result = resolvePacks(['official.a'], catalog);
  assert.equal(result.ok, true, JSON.stringify(result));
  if (!result.ok) return;
  assert.deepEqual(result.lock.packs.map((p) => p.id), ['official.a']);
  assert.deepEqual(result.skippedOptional, [{ id: 'official.opt', requiredBy: ['official.a'] }]);

  // But if the optional pack IS present and its own *required* dependency is
  // missing, that failure is reported loudly — the resolver never silently
  // drops a required edge (design D4: report every problem found).
  const brokenSubtree = resolvePacks(
    ['official.a'],
    [
      pack('official.a', '1.0.0', [dep('official.opt', '>=1.0.0', true)]),
      pack('official.opt', '1.0.0', [dep('official.absent', '>=1.0.0')]),
    ],
  );
  assert.equal(brokenSubtree.ok, false, JSON.stringify(brokenSubtree));
  assert.ok(codes(brokenSubtree).includes('missing'));
});

test('Diamond: transitive dependency pinned once at the highest shared version', () => {
  const catalog = [
    pack('official.d', '1.0.0'),
    pack('official.d', '1.3.0'),
    pack('official.d', '1.9.0'),
    pack('official.b', '1.0.0', [dep('official.d', '>=1.0.0 <1.5.0')]),
    pack('official.c', '1.0.0', [dep('official.d', '^1.0.0')]),
    pack('official.a', '1.0.0', [dep('official.b', '>=1.0.0'), dep('official.c', '>=1.0.0')]),
  ];
  const result = resolvePacks(['official.a'], catalog);
  assert.equal(result.ok, true, JSON.stringify(result));
  if (!result.ok) return;
  const d = result.lock.packs.filter((p) => p.id === 'official.d');
  assert.equal(d.length, 1);
  assert.equal(d[0]?.version, '1.3.0');
});

test('Same graph, byte-identical record (scenario: Same graph, byte-identical record)', () => {
  const catalog = [
    pack('official.b', '1.0.0', [dep('official.c', '^1.0.0')]),
    pack('official.c', '1.1.0'),
    pack('official.c', '1.2.0'),
    pack('official.a', '1.0.0', [dep('official.b', '>=1.0.0'), dep('official.c', '>=1.0.0 <1.5.0')]),
  ];
  const first = resolvePacks(['official.a'], catalog);
  const second = resolvePacks(['official.a'], [...catalog].reverse());
  assert.equal(first.ok, true);
  assert.equal(second.ok, true);
  if (!first.ok || !second.ok) return;
  const firstText = exportPackLock(first.lock);
  const secondText = exportPackLock(second.lock);
  assert.equal(firstText, secondText);
  assert.ok(!firstText.includes('timestamp'), firstText);
  assert.ok(!firstText.includes('/home/'), firstText);
  // Keys are sorted: "core" precedes "dependencies" precedes "packs".
  assert.ok(firstText.indexOf('"core"') < firstText.indexOf('"dependencies"'));
  assert.ok(firstText.indexOf('"dependencies"') < firstText.indexOf('"packs"'));
  assert.ok(firstText.indexOf('"packs"') < firstText.indexOf('"schemaVersion"'));
});

test('Reproducible offline install: export/import roundtrip is byte-identical (scenario: Reproducible offline install)', () => {
  const catalog = [
    pack('official.b', '1.0.0', [dep('official.c', '^1.0.0')]),
    pack('official.c', '1.2.0'),
    pack('official.a', '1.0.0', [dep('official.b', '>=1.0.0')]),
  ];
  const resolved = resolvePacks(['official.a'], catalog, {
    digests: { 'official.a': 'a'.repeat(64), 'official.b': 'b'.repeat(64), 'official.c': 'c'.repeat(64) },
  });
  assert.equal(resolved.ok, true, JSON.stringify(resolved));
  if (!resolved.ok) return;
  const text = exportPackLock(resolved.lock);
  const imported = importPackLock(text);
  assert.equal(imported.ok, true, JSON.stringify(imported));
  if (!imported.ok) return;
  assert.deepEqual(imported.lock, resolved.lock);
  assert.equal(exportPackLock(imported.lock), text);
  // Packs without a supplied digest omit the field entirely.
  const noDigests = resolvePacks(['official.a'], catalog);
  assert.equal(noDigests.ok, true);
  if (noDigests.ok) {
    assert.ok(noDigests.lock.packs.every((p) => p.digest === undefined));
    assert.ok(!exportPackLock(noDigests.lock).includes('"digest"'));
  }
});

test('Pinned instance survives a new release (scenario: Pinned instance survives a new release)', () => {
  const v1 = resolvePacks(
    ['official.a'],
    [
      pack('official.a', '1.0.0', [dep('official.c', '>=1.0.0')]),
      pack('official.c', '1.0.0'),
    ],
    { digests: { 'official.c': 'd'.repeat(64) } },
  );
  assert.equal(v1.ok, true, JSON.stringify(v1));
  if (!v1.ok) return;
  const pinnedLock = importPackLock(exportPackLock(v1.lock));
  assert.equal(pinnedLock.ok, true);
  if (!pinnedLock.ok) return;

  const catalogV2 = [
    pack('official.a', '1.0.0', [dep('official.c', '>=1.0.0')]),
    pack('official.c', '1.0.0'),
    pack('official.c', '2.0.0'),
  ];
  const unpinned = resolvePacks(['official.a'], catalogV2);
  assert.equal(unpinned.ok, true);
  if (unpinned.ok) {
    assert.equal(unpinned.lock.packs.find((p) => p.id === 'official.c')?.version, '2.0.0');
  }
  const repinned = resolvePacks(['official.a'], catalogV2, { pinned: pinnedLock.lock });
  assert.equal(repinned.ok, true, JSON.stringify(repinned));
  if (!repinned.ok) return;
  const c = repinned.lock.packs.find((p) => p.id === 'official.c');
  assert.equal(c?.version, '1.0.0');
  assert.equal(c?.digest, 'd'.repeat(64), 'pinned digest is carried forward');
});

test('Lock record carries no secrets and only ids, versions, digests, compatibility facts (scenario: Lock record carries no secrets)', () => {
  const resolved = resolvePacks(['official.a'], [pack('official.a', '1.0.0')], {
    learningRuntimeVersion: '0.4.0',
  });
  assert.equal(resolved.ok, true, JSON.stringify(resolved));
  if (!resolved.ok) return;
  assert.equal(resolved.lock.learningRuntime, '0.4.0');
  const parsed = JSON.parse(exportPackLock(resolved.lock)) as Record<string, unknown>;
  assert.deepEqual(Object.keys(parsed).sort(), ['core', 'dependencies', 'learningRuntime', 'packs', 'schemaVersion']);
  for (const entry of parsed['packs'] as Array<Record<string, unknown>>) {
    assert.deepEqual(Object.keys(entry).sort(), ['id', 'version']);
  }
});

test('Import validation is closed and fail-closed', () => {
  const notJson = importPackLock('{broken');
  assert.equal(notJson.ok, false);
  if (!notJson.ok) assert.ok(notJson.issues.some((i) => i.path === '$'));

  const future = importPackLock(
    JSON.stringify({ schemaVersion: 2, core: '0.1.0', packs: [], dependencies: {} }),
  );
  assert.equal(future.ok, false);
  if (!future.ok) {
    assert.ok(future.issues.some((i) => i.path === 'schemaVersion'), JSON.stringify(future));
    assert.match(future.issues[0]?.reason ?? '', /unsupported pack lock schema major 2/);
  }

  const unknown = validatePackLock({
    schemaVersion: 1,
    core: '0.1.0',
    packs: [],
    dependencies: {},
    createdAt: '2026-01-01T00:00:00Z',
  });
  assert.equal(unknown.ok, false);
  if (!unknown.ok) assert.ok(unknown.issues.some((i) => i.path === 'createdAt'), JSON.stringify(unknown));

  const dupAndBad = validatePackLock({
    schemaVersion: 1,
    core: '0.1',
    packs: [
      { id: 'official.a', version: '1.0.0' },
      { id: 'official.a', version: '2.0.0', digest: '' },
      { id: 'official.b', version: 'not-semver' },
    ],
    dependencies: { 'official.a': ['official.ghost'] },
  });
  assert.equal(dupAndBad.ok, false);
  if (!dupAndBad.ok) {
    const ps = dupAndBad.issues.map((i) => i.path);
    assert.ok(ps.includes('core'), ps.join(','));
    assert.ok(ps.includes('packs[1].id'), ps.join(','));
    assert.ok(ps.includes('packs[1].digest'), ps.join(','));
    assert.ok(ps.includes('packs[2].version'), ps.join(','));
    assert.ok(ps.some((p) => p.startsWith('dependencies')), ps.join(','));
  }
});

test('Empty request resolves to an empty, still-canonical lock', () => {
  const result = resolvePacks([], []);
  assert.equal(result.ok, true, JSON.stringify(result));
  if (!result.ok) return;
  assert.deepEqual(result.lock.packs, []);
  assert.deepEqual(result.lock.dependencies, {});
  const reimported = importPackLock(exportPackLock(result.lock));
  assert.equal(reimported.ok, true);
  if (reimported.ok) assert.deepEqual(reimported.lock, result.lock);
});
