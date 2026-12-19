import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildLearningPathCatalogue, LEARNING_PATHS, selectLearningPath } from './path-catalogue.ts';

test('catalogue ships the five planned paths over shared packs and skills', () => {
  const cat = buildLearningPathCatalogue();
  assert.deepEqual(cat.paths.map((p) => p.pathId), [
    'web-foundations',
    'data-and-sql',
    'testing-and-release',
    'security-foundations',
    'ai-engineering',
  ]);
  assert.equal(cat.totals.paths, 5);
  assert.equal(cat.totals.packs, 6);
  assert.equal(cat.totals.sharedPacks, 1);
  assert.equal(cat.networkDownloads, 0);
  const shared = cat.sharedPacks[0];
  assert.equal(shared?.packId, 'pack.local-projects');
  assert.equal(shared?.paths.length, 5);
  for (const path of cat.paths) {
    assert.equal(path.networkDownloads, 0);
    assert.ok(path.skills.length >= 4);
    assert.equal(path.packs[0]?.sharedWith.includes(path.pathId), false);
  }
  // Two paths pinning the same exact version share the one record.
  assert.ok(cat.paths.every((p) => p.packs[1]?.packId === 'pack.local-projects' && p.packs[1]?.version === '1.0.0'));
});

test('availability is honest: planned and missing locally by default, installed overrides', () => {
  const bare = buildLearningPathCatalogue();
  for (const path of bare.paths) {
    assert.equal(path.availability, 'missing-local');
    assert.equal(path.installedCount, 0);
    assert.equal(path.packs.find((p) => p.packId === 'pack.local-projects')?.availability, 'missing-local');
    assert.equal(path.packs.find((p) => p.packId !== 'pack.local-projects')?.availability, 'planned');
    assert.match(path.packs[0]!.note, /planned|not installed locally/);
  }
  assert.equal(bare.totals.installedPacks, 0);
  assert.equal(bare.totals.plannedPacks, 5);
  assert.equal(bare.totals.missingPacks, 1);

  const withShared = buildLearningPathCatalogue([{ id: 'pack.local-projects', version: '1.0.0', digest: 'a'.repeat(64) }]);
  assert.equal(withShared.totals.installedPacks, 1);
  assert.ok(withShared.paths.every((p) => p.availability === 'partial'));
  assert.ok(withShared.paths.every((p) => p.packs[1]?.availability === 'installed'));

  const allWeb = buildLearningPathCatalogue([
    { id: 'pack.local-projects', version: '1.0.0' },
    { id: 'pack.web-foundations', version: '1.0.0' },
  ]);
  const web = allWeb.paths.find((p) => p.pathId === 'web-foundations');
  assert.equal(web?.availability, 'installed');
  assert.equal(web?.installedCount, 2);
  assert.equal(allWeb.paths.find((p) => p.pathId === 'data-and-sql')?.availability, 'partial');
});

test('a different local version is reported, never treated as the pinned version', () => {
  const cat = buildLearningPathCatalogue([{ id: 'pack.web-foundations', version: '2.0.0' }]);
  const web = cat.paths.find((p) => p.pathId === 'web-foundations');
  const pack = web?.packs.find((p) => p.packId === 'pack.web-foundations');
  assert.equal(pack?.availability, 'planned');
  assert.equal(pack?.installedVersion, '2.0.0');
  assert.equal(cat.totals.installedPacks, 0);
});

test('selecting a path is goal only and does not mutate the catalogue', () => {
  const cat = buildLearningPathCatalogue([{ id: 'pack.local-projects', version: '1.0.0' }]);
  const before = JSON.stringify(cat);
  const selected = selectLearningPath(cat, 'data-and-sql');
  assert.equal(selected.ok, true);
  if (selected.ok) assert.deepEqual(selected.goal, { pathId: 'data-and-sql' });
  assert.equal(JSON.stringify(cat), before);
  const missing = selectLearningPath(cat, 'unknown-path');
  assert.equal(missing.ok, false);
  if (!missing.ok) assert.equal(missing.reason, 'no-path');
  assert.equal(LEARNING_PATHS.length, 5);
});
