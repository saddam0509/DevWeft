import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildLearningPathsView, packAvailabilityLabel, parseLearningGoal, pathAvailabilityLabel } from '../src/learning-paths-view.ts';

const payload = {
  paths: [
    {
      pathId: 'web-foundations',
      title: 'Web application foundations',
      focus: 'Build a small local web application.',
      skills: ['html-css', 'javascript'],
      availability: 'partial',
      installedCount: 1,
      totalPacks: 2,
      packs: [
        { packId: 'pack.web-foundations', version: '1.0.0', title: 'Web', skills: ['html-css'], availability: 'bundled', note: 'ships with DevWeft', sharedWith: [] },
        { packId: 'pack.local-projects', version: '1.0.0', title: 'Local project starter', skills: ['git-basics'], skillId: 'project-setup', availability: 'installed', note: 'installed locally', sharedWith: ['data-and-sql'] },
      ],
    },
  ],
  sharedPacks: [{ packId: 'pack.local-projects', version: '1.0.0', title: 'Local project starter', paths: ['web-foundations', 'data-and-sql'] }],
  totals: { paths: 1, packs: 2, sharedPacks: 1, installedPacks: 1, bundledPacks: 1 },
  note: 'Selecting a path sets a goal only.',
};

test('buildLearningPathsView projects paths, packs, shared packs and labels', () => {
  const view = buildLearningPathsView(payload);
  assert.equal(view.paths.length, 1);
  assert.equal(view.paths[0]?.pathId, 'web-foundations');
  assert.equal(view.paths[0]?.packs[1]?.skillId, 'project-setup');
  assert.deepEqual(view.paths[0]?.packs[1]?.sharedWith, ['data-and-sql']);
  assert.equal(view.totals.installedPacks, 1);
  assert.equal(view.sharedPacks[0]?.paths.length, 2);
  assert.equal(packAvailabilityLabel('bundled'), 'Not installed');
  assert.equal(pathAvailabilityLabel('partial'), 'Partly installed');
  assert.equal(pathAvailabilityLabel('installed'), 'Installed');
});

test('parseLearningGoal reads the goal record answer and never invents a selection', () => {
  assert.equal(parseLearningGoal({ goal: { pathId: 'data-and-sql' } }), 'data-and-sql');
  assert.equal(parseLearningGoal({ goal: null }), null);
  assert.equal(parseLearningGoal({ goal: { pathId: '' } }), null);
  assert.equal(parseLearningGoal({}), null);
  assert.equal(parseLearningGoal(null), null);
  assert.equal(parseLearningGoal({ goal: 'data-and-sql' }), null);
});

test('buildLearningPathsView tolerates missing fields and keeps unknowns honest', () => {
  const view = buildLearningPathsView({});
  assert.deepEqual(view.paths, []);
  assert.equal(view.totals.packs, 0);
  assert.match(view.note, /nothing is downloaded/);
  const odd = buildLearningPathsView({ paths: [{ pathId: 'x', packs: [{ packId: 'p', availability: 'weird' }] }], totals: { paths: 'bad' } });
  assert.equal(odd.paths[0]?.availability, 'bundled');
  assert.equal(odd.paths[0]?.packs[0]?.availability, 'bundled');
  assert.equal(odd.totals.paths, 1);
});

test('an installed pack carries its mission outline; a malformed one is dropped', () => {
  const view = buildLearningPathsView({ paths: [{ pathId: 'x', packs: [
    { packId: 'a', availability: 'installed', mission: { id: 'a-001', title: 'A', objectives: ['o'], chapters: [{ id: 'c', title: 'C', checks: ['file-exists'] }] } },
    { packId: 'b', availability: 'installed', mission: { id: 1 } },
  ] }] });
  assert.deepEqual(view.paths[0]?.packs[0]?.mission?.chapters, [{ id: 'c', title: 'C', checks: ['file-exists'] }]);
  assert.equal(view.paths[0]?.packs[1]?.mission, undefined);
});
