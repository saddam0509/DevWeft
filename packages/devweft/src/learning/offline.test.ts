import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { loadConfig } from '../config/index.ts';
import { createKnowledgeIndex } from '../knowledge/index.ts';
import { openStore } from '../store/index.ts';
import type { Candidate, ModelEntry } from '../models/index.ts';
import {
  createLearning,
  createMissionProgress,
  learningAvailability,
  type ExplanationModel,
  type Mission,
  type MissionProgressSnapshot,
} from './index.ts';

// Task 2.4 (DW-026; ADR-021/029; design D4): offline and quota-exhausted
// behaviour — QA-08 (all eligible capacity exhausted mid-mission: existing
// checkpoints/progress preserved, affected AI work paused, offline learning
// accessible) and QA-19 (no internet and no AI: bundled content and local
// progress load, network-dependent actions explicitly unavailable). Every
// model/config/knowledge input is a stubbed seam: no network, no inference,
// and nothing ever fails open to a (paid) model route.

const SCHEMA = 'urn:devweft:schema:config:v1';
const dirs: string[] = [];
const indexes: Array<ReturnType<typeof createKnowledgeIndex>> = [];

afterEach(() => {
  // Windows keeps open SQLite index files locked, so close before removing.
  for (const k of indexes.splice(0)) k.close();
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

function fixture(user?: object): { userFile: string; dir: string } {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-learning-offline-'));
  dirs.push(dir);
  const userFile = join(dir, 'config', 'config.json');
  mkdirSync(join(dir, 'config'), { recursive: true });
  writeFileSync(userFile, JSON.stringify(user ?? { $schema: SCHEMA, preset: 'student' }));
  return { userFile, dir };
}

const freeEntry: ModelEntry = { cost: { input: 0, output: 0 }, tool_call: true, reasoning: true, limit: { context: 128000 } };

function candidate(entry: ModelEntry, over: Partial<Candidate> = {}): Candidate {
  return {
    provider: 'acme',
    model: 'free-1',
    entry,
    listed: true,
    overlay: { access: 'api-key', trainsOnPrompts: false },
    account: { signedIn: true },
    ...over,
  };
}

const freeCandidate = candidate(freeEntry);

function stubModel(throwError?: unknown): { model: ExplanationModel; calls: Array<{ provider: string; model: string; prompt: string }> } {
  const calls: Array<{ provider: string; model: string; prompt: string }> = [];
  const model: ExplanationModel = {
    async generate(input) {
      calls.push(input);
      if (throwError !== undefined) throw throwError;
      return 'Generated text.';
    },
  };
  return { model, calls };
}

function learningWith(userFile: string, dir: string, model?: ExplanationModel, now = () => 1_700_000_000_000) {
  const config = loadConfig({ userFile });
  const knowledge = createKnowledgeIndex({
    dataRoot: join(dir, 'data'),
    projectRoot: (projectId) => (projectId === 'p1' ? join(dir, 'repo') : undefined),
  });
  indexes.push(knowledge);
  const learning = createLearning({ config, knowledge, ...(model ? { explanation: model } : {}), now });
  return { learning, knowledge, config };
}

function testMission(): Mission {
  return {
    schemaVersion: 1,
    id: 'test-mission-001',
    version: '1.0.0',
    title: 'Test Mission',
    level: 'beginner',
    objectives: ['Learn the ropes'],
    completionPaths: ['local', 'hosted-optional'],
    constraints: {
      synthetic_data_default: true,
      incremental_budget: 0,
      external_actions_require_approval: true,
    },
    chapters: [
      { id: 'discovery', title: 'Discovery', content: 'chapters/discovery.md', evidence: ['problem-statement'], prerequisites: [], checks: ['learner-confirms'] },
      { id: 'planning', title: 'Planning', content: 'chapters/planning.md', evidence: ['requirements'], prerequisites: ['discovery'], checks: ['learner-confirms'] },
    ],
  };
}

// --- QA-19: no internet and no AI -------------------------------------------

test('(QA-19) offline with no AI: bundled aids and local progress still load; no model is called', async () => {
  const { userFile, dir } = fixture();
  const { model, calls } = stubModel();
  const { learning, knowledge } = learningWith(userFile, dir, model);
  mkdirSync(join(dir, 'repo', 'src'), { recursive: true });
  writeFileSync(join(dir, 'repo', 'src', 'helper.ts'), 'export function helper(): number { return 42; }\n');
  knowledge.sync('p1');

  // Local progress loads offline (store read; no network, no AI).
  const store = openStore(join(dir, 'devweft.db'));
  let snapshot: MissionProgressSnapshot | null = null;
  try {
    const progress = createMissionProgress(store);
    const enrolled = progress.enrol('p1', testMission());
    assert.equal(enrolled.status, 'ok');
    snapshot = progress.getProgress('p1', 'test-mission-001');
  } finally {
    store.close();
  }
  assert.ok(snapshot, 'local progress snapshot loads with no network');
  assert.deepEqual(snapshot.chapters.map((c) => c.chapterId), ['discovery', 'planning']);

  // Explanation work is refused fail-closed with a labelled scripted fallback.
  const outcome = await learning.explainDiff({
    taskId: 't1',
    diffRef: 'checkpoint:1',
    diff: '+export function helper() {}',
    candidates: [],
  });
  assert.equal(outcome.status, 'skipped');
  assert.equal(calls.length, 0, 'no provider call is made');
  if (outcome.status === 'skipped') {
    assert.equal(outcome.reason, 'no-eligible-model');
    assert.match(outcome.detail, /scripted/i, 'the fallback is labelled scripted');
  }

  // Cached aids survive: structure, git equivalents and the checklist entry.
  const aids = learning.aidsFor('p1');
  assert.equal(aids.learningOn, true);
  assert.equal(aids.structure?.state, 'indexed');
  assert.ok(aids.git.length >= 1, 'git aids load offline');
  assert.ok(aids.checklistEntryPoint, 'checklist entry point loads offline');
  assert.ok(learning.debugChecklist('npm test', 'failed'));
  assert.equal(calls.length, 0);
});

test('(QA-19) offline availability labels network and model actions unavailable with reasons, and nothing fails open', async () => {
  const { userFile, dir } = fixture();
  const { model, calls } = stubModel();
  const { learning } = learningWith(userFile, dir, model);

  // Even with an otherwise-eligible candidate listed, "offline" providers are
  // never called: the action reports unavailable instead of trying.
  const view = learningAvailability({
    online: false,
    learning,
    eligibility: learning.eligibilityContext(),
    candidates: [freeCandidate],
    actions: [
      { id: 'interview', requires: 'model' },
      { id: 'deploy', requires: 'network' },
      { id: 'run-locally', requires: 'local' },
    ],
  });
  assert.equal(view.online, false);
  assert.deepEqual(view.actions, [
    { id: 'interview', available: false, label: 'unavailable: no network', reason: 'no network' },
    { id: 'deploy', available: false, label: 'unavailable: no network', reason: 'no network' },
    { id: 'run-locally', available: true, label: 'available', reason: null },
  ]);
  assert.equal(calls.length, 0, 'offline means zero egress, even to an eligible model');
});

// --- QA-08: capacity exhausted mid-mission -----------------------------------

test('(QA-08) quota exhausted (limit-paused): AI work pauses fail-closed, labelled scripted, no paid fail-open', async () => {
  const { userFile, dir } = fixture();
  const { model, calls } = stubModel();
  const { learning } = learningWith(userFile, dir, model);
  const paused = candidate(freeEntry, { account: { signedIn: true, pausedUntil: 1_700_000_060_000 } });
  const outcome = await learning.explainDiff({
    taskId: 't1',
    diffRef: 'checkpoint:1',
    diff: 'd',
    candidates: [paused],
  });
  assert.equal(outcome.status, 'skipped', 'paused work does not proceed');
  assert.equal(calls.length, 0, 'the paused model is never called');
  if (outcome.status === 'skipped') {
    assert.equal(outcome.reason, 'quota-exhausted');
    assert.match(outcome.detail, /quota/i);
    assert.match(outcome.detail, /scripted/i, 'the paused learner gets the labelled scripted fallback');
  }
});

test('(QA-08) quota exhausted mid-mission preserves progress and checkpoint state, and offline learning stays accessible', async () => {
  const { userFile, dir } = fixture();
  const { model, calls } = stubModel();
  const { learning, knowledge } = learningWith(userFile, dir, model);
  mkdirSync(join(dir, 'repo'), { recursive: true });
  writeFileSync(join(dir, 'repo', 'README.md'), '# Demo project\n\nSome readable documentation text.\n');
  knowledge.sync('p1');

  const store = openStore(join(dir, 'devweft.db'));
  try {
    const progress = createMissionProgress(store);
    const enrolled = progress.enrol('p1', testMission());
    assert.equal(enrolled.status, 'ok');
    assert.equal(progress.startChapter('p1', 'test-mission-001', 'discovery').status, 'ok');

    const before = progress.getProgress('p1', 'test-mission-001');
    assert.ok(before);

    // The learner's model capacity runs out; explain is attempted and pauses
    // at the checkpoint — progress is byte-identical afterwards.
    const paused = candidate(freeEntry, { account: { signedIn: true, pausedUntil: 1_700_000_060_000 } });
    const outcome = await learning.explainDiff({
      taskId: 't1',
      diffRef: 'checkpoint:1',
      diff: 'd',
      candidates: [paused],
    });
    assert.equal(outcome.status, 'skipped');
    assert.equal(calls.length, 0);
    assert.deepEqual(progress.getProgress('p1', 'test-mission-001'), before, 'existing checkpoints/progress preserved');
  } finally {
    store.close();
  }

  // The rest of the mission stays usable: aids still load.
  assert.ok(learning.aidsFor('p1').git.length >= 1);
  assert.ok(learning.debugChecklist('npm test', 'failed'));
});

test('(QA-08) a provider rejecting generation (quota) pauses fail-closed instead of propagating or failing open', async () => {
  const { userFile, dir } = fixture();
  const { model, calls } = stubModel(new Error('429 quota exhausted'));
  const { learning } = learningWith(userFile, dir, model);
  const outcome = await learning.explainDiff({
    taskId: 't1',
    diffRef: 'checkpoint:1',
    diff: 'd',
    candidates: [freeCandidate],
  });
  assert.equal(calls.length, 1, 'exactly the one eligible model was tried');
  assert.equal(outcome.status, 'skipped', 'the rejection resolves to a pause, never a throw');
  if (outcome.status === 'skipped') {
    assert.equal(outcome.reason, 'quota-exhausted');
    assert.match(outcome.detail, /429/);
    assert.match(outcome.detail, /scripted/i);
  }
});
