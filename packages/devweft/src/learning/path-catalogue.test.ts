import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore } from '../store/index.ts';
import {
  buildLearningPathCatalogue,
  createLearningPathService,
  LEARNING_PATHS,
  selectLearningPath,
} from './index.ts';
import type { CheckRunContext, Mission } from './index.ts';
import { createMissionProgress } from './progress.ts';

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

test('goal selection writes only the durable career-paths goal; mission progress survives a switch', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-path-goal-'));
  const dbFile = join(dir, 'devweft.db');
  const mission: Mission = {
    schemaVersion: 1,
    id: 'goal-switch-001',
    version: '1.0.0',
    title: 'Goal switch mission',
    level: 'beginner',
    objectives: ['Keep progress across goal switches'],
    completionPaths: ['local'],
    constraints: { synthetic_data_default: true, incremental_budget: 0, external_actions_require_approval: true },
    chapters: [
      { id: 'discovery', title: 'Discovery', content: 'chapters/discovery.md', evidence: ['problem-statement'], prerequisites: [], checks: ['learner-confirms'] },
      { id: 'planning', title: 'Planning', content: 'chapters/planning.md', evidence: ['requirements'], prerequisites: ['discovery'], checks: ['learner-confirms'] },
    ],
  };
  const stubCtx: CheckRunContext = {
    projectDir: dir,
    runCommand: () => {
      throw new Error('stub: no command expected');
    },
    exists: () => true,
    fetchUrl: () => Promise.reject(new Error('stub: no fetch expected')),
  };
  try {
    const store = openStore(dbFile);
    let before: unknown;
    try {
      const progress = createMissionProgress(store);
      const enrolled = progress.enrol('proj-1', mission);
      assert.equal(enrolled.status, 'ok');
      assert.equal(progress.startChapter('proj-1', mission.id, 'discovery').status, 'ok');
      const verified = await progress.verifyChapter('proj-1', mission, 'discovery', { confirmed: true }, stubCtx);
      assert.equal(verified.status, 'ok');
      assert.equal(progress.completeChapter('proj-1', mission.id, 'discovery').status, 'ok');
      before = progress.getProgress('proj-1', mission.id);
      assert.ok(before !== null);

      const service = createLearningPathService({
        installed: () => store.listPackInstallations(),
        goalRecord: {
          load: () => {
            const goal = store.getLearningPathGoal();
            return goal ? { pathId: goal.pathId } : null;
          },
          save: (goal) => {
            store.setLearningPathGoal(goal.pathId);
          },
        },
      });
      assert.equal(service.goal(), null, 'no goal is recorded before selection');
      const first = service.setGoal({ pathId: 'web-foundations' });
      assert.equal(first.ok, true);
      const eventCount = store.listEvents({ limit: 1000 }).length;
      const switched = service.setGoal({ pathId: 'data-and-sql' });
      assert.deepEqual(switched, { ok: true, goal: { pathId: 'data-and-sql' } });
      assert.deepEqual(service.goal(), { pathId: 'data-and-sql' });
      assert.equal(store.getLearningPathGoal()?.pathId, 'data-and-sql');
      const refused = service.setGoal({ pathId: 'not-a-path' });
      assert.equal(refused.ok, false);
      if (!refused.ok) assert.equal(refused.reason, 'no-path');
      assert.deepEqual(service.goal(), { pathId: 'data-and-sql' }, 'an unknown path never changes the goal');
      assert.equal(store.listEvents({ limit: 1000 }).length, eventCount, 'a goal switch appends no progress or pack events');

      // The switch changed only the goal: mission progress is identical.
      const after = progress.getProgress('proj-1', mission.id);
      assert.deepEqual(after, before);
      const snapshot = after as { chapters: Array<{ chapterId: string; state: string }> };
      assert.equal(snapshot.chapters.find((c) => c.chapterId === 'discovery')?.state, 'completed');
      assert.equal(snapshot.chapters.find((c) => c.chapterId === 'planning')?.state, 'not-started');
      assert.equal(store.listMissionEnrolments('proj-1').length, 1, 'no enrolment is deleted or duplicated');
    } finally {
      store.close();
    }

    // The goal record is durable: a reopened store and service read it back
    // while the mission progress still survives.
    const reopened = openStore(dbFile);
    try {
      const service = createLearningPathService({
        goalRecord: {
          load: () => {
            const goal = reopened.getLearningPathGoal();
            return goal ? { pathId: goal.pathId } : null;
          },
          save: (goal) => {
            reopened.setLearningPathGoal(goal.pathId);
          },
        },
      });
      assert.deepEqual(service.goal(), { pathId: 'data-and-sql' });
      const progress = createMissionProgress(reopened);
      assert.deepEqual(progress.getProgress('proj-1', mission.id), before);
    } finally {
      reopened.close();
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
