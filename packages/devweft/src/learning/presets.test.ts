import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore } from '../store/index.ts';
import {
  LEARNING_PRESETS,
  LEARNING_ASSISTANCE_LEVELS,
  createLearningPresets,
  createMemoryPresetPersistence,
  createJsonFilePresetPersistence,
  createMissionProgress,
  type LearningPreset,
  type LearningAssistanceLevel,
} from './index.ts';
import type { MissionProgressSnapshot } from './index.ts';
import type { Mission } from './index.ts';
import type { CheckRunContext } from './index.ts';

// Task 3.1 (DW-026; ADR-029; design D6): Learn/Build/Engineer presets and
// guided/collaborative/professional assistance levels as presentation only.
// QA-01: an existing professional project opens with no preset, no forced
// mission and an unchanged task flow. QA-15: switching Learn -> Engineer
// keeps state and artefacts; only presentation changes — no permission
// escalation. These tests pin exactly that contract: the preset mapping is
// a pure function over presentation data, storing a preset never touches
// progress, permissions, budgets, sandbox level, checks or model eligibility.

const dirs: string[] = [];

afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

function tmpDir(): string {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-learning-presets-'));
  dirs.push(dir);
  return dir;
}

function dbFile(): string {
  return join(tmpDir(), 'devweft.db');
}

function learnerMission(): Mission {
  return {
    schemaVersion: 1,
    id: 'preset-test-mission',
    version: '1.0.0',
    title: 'Preset Test Mission',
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
      { id: 'specification', title: 'Specification', content: 'chapters/specification.md', evidence: ['requirements'], prerequisites: ['planning'], checks: ['learner-confirms'] },
      { id: 'design', title: 'Design', content: 'chapters/design.md', evidence: ['design-doc'], prerequisites: ['specification'], checks: ['learner-confirms'] },
    ],
  };
}

const stubCtx: CheckRunContext = {
  projectDir: '/tmp',
  runCommand: () => {
    throw new Error('stub: no command expected');
  },
  exists: () => false,
  fetchUrl: () => Promise.reject(new Error('stub: no fetch expected')),
};

test('presentation registry names exactly the three presets and three assistance levels', () => {
  assert.deepEqual([...LEARNING_PRESETS], ['learn', 'build', 'engineer']);
  assert.deepEqual([...LEARNING_ASSISTANCE_LEVELS], ['guided', 'collaborative', 'professional']);
  // `autonomous` is deliberately not an assistance level in missions (D6).
  assert.equal((LEARNING_ASSISTANCE_LEVELS as readonly string[]).includes('autonomous'), false);
});

test('each preset pairs with its assistance level by default (D6)', () => {
  const map = createLearningPresets(createMemoryPresetPersistence());
  assert.deepEqual(map.setPreset('p1', 'build'), { preset: 'build', assistanceLevel: 'collaborative', forcedMission: false });
  assert.deepEqual(map.setPreset('p1', 'engineer'), { preset: 'engineer', assistanceLevel: 'professional', forcedMission: false });
  assert.deepEqual(map.setPreset('p1', 'learn'), { preset: 'learn', assistanceLevel: 'guided', forcedMission: false });
});

test('assistance level can be chosen independently of the preset', () => {
  const map = createLearningPresets(createMemoryPresetPersistence());
  assert.deepEqual(map.setPreset('p1', 'learn', 'professional'), { preset: 'learn', assistanceLevel: 'professional', forcedMission: false });
  assert.deepEqual(map.setPreset('p1', 'engineer', 'guided'), { preset: 'engineer', assistanceLevel: 'guided', forcedMission: false });
  // Changing only the assistance level keeps the preset.
  assert.deepEqual(map.setAssistanceLevel('p1', 'collaborative'), { preset: 'engineer', assistanceLevel: 'collaborative', forcedMission: false });
});

test('presentation differs per preset/level and is fully described by labels and visibility flags', () => {
  const map = createLearningPresets(createMemoryPresetPersistence());
  const learn = map.presentationOf(map.setPreset('p1', 'learn'));
  const build = map.presentationOf(map.setPreset('p1', 'build'));
  const engineer = map.presentationOf(map.setPreset('p1', 'engineer'));
  // Hints are most visible when learning, hidden for the professional view.
  assert.equal(learn.showHints, true);
  assert.equal(build.showHints, true);
  assert.equal(engineer.showHints, false);
  // Labels are user-facing text only — never permission language.
  assert.equal(learn.label, 'Learn');
  assert.equal(build.label, 'Build');
  assert.equal(engineer.label, 'Engineer');
  assert.equal(learn.assistanceLevel, 'guided');
  assert.equal(build.assistanceLevel, 'collaborative');
  assert.equal(engineer.assistanceLevel, 'professional');
  // Every presentation is a plain data shape with no executable or
  // authorisation fields.
  for (const p of [learn, build, engineer]) {
    assert.deepEqual(
      Object.keys(p).sort(),
      ['assistanceLevel', 'label', 'preset', 'showChecklist', 'showExplanations', 'showHints', 'showMissionGuidance', 'showStructureView'],
    );
  }
});

test('guided assistance shows everything; professional assistance hides aids but never gates work', () => {
  const map = createLearningPresets(createMemoryPresetPersistence());
  const guided = map.presentationOf(map.setPreset('p1', 'learn', 'guided'));
  assert.equal(guided.showHints, true);
  assert.equal(guided.showExplanations, true);
  assert.equal(guided.showChecklist, true);
  assert.equal(guided.showStructureView, true);
  assert.equal(guided.showMissionGuidance, true);

  const professional = map.presentationOf(map.setPreset('p1', 'engineer', 'professional'));
  assert.equal(professional.showHints, false);
  assert.equal(professional.showExplanations, true);
  assert.equal(professional.showChecklist, false);
  assert.equal(professional.showStructureView, false);
  assert.equal(professional.showMissionGuidance, false);

  const collaborative = map.presentationOf(map.setPreset('p1', 'build', 'collaborative'));
  assert.equal(collaborative.showHints, true);
  assert.equal(collaborative.showExplanations, true);
  assert.equal(collaborative.showChecklist, true);
  assert.equal(collaborative.showStructureView, true);
  assert.equal(collaborative.showMissionGuidance, true);
});

test('QA-15: switching Learn to Engineer keeps mission progress byte-identical', async () => {
  const store = openStore(dbFile());
  const map = createLearningPresets(createMemoryPresetPersistence());
  const mission = learnerMission();
  const progress = createMissionProgress(store);
  const enrolled = progress.enrol('p1', mission);
  assert.equal(enrolled.status, 'ok');
  assert.equal(progress.startChapter('p1', mission.id, 'discovery').status, 'ok');
  const verified = await progress.verifyChapter('p1', mission, 'discovery', { confirmed: true }, stubCtx);
  assert.equal(verified.status, 'ok');
  if (verified.status === 'ok') assert.equal(verified.value.passed, true);
  assert.equal(progress.startChapter('p1', mission.id, 'planning').status, 'ok');
  const verified2 = await progress.verifyChapter('p1', mission, 'planning', { confirmed: true }, stubCtx);
  assert.equal(verified2.status, 'ok');
  if (verified2.status === 'ok') assert.equal(verified2.value.passed, true);
  assert.equal(progress.startChapter('p1', mission.id, 'specification').status, 'ok');
  const verified3 = await progress.verifyChapter('p1', mission, 'specification', { confirmed: true }, stubCtx);
  assert.equal(verified3.status, 'ok');
  if (verified3.status === 'ok') assert.equal(verified3.value.passed, true);
  assert.equal(progress.startChapter('p1', mission.id, 'design').status, 'ok');

  const before = progress.getProgress('p1', mission.id);
  assert.ok(before);
  assert.equal(before.chapters.filter((c) => c.state === 'verified').length, 3);
  const beforeJson = JSON.stringify(before);

  // The learner switches presets mid-mission: Learn -> Engineer.
  map.setPreset('p1', 'learn');
  const switched = map.setPreset('p1', 'engineer');
  assert.equal(switched.preset, 'engineer');
  assert.equal(switched.assistanceLevel, 'professional');
  assert.equal(map.presentationOf(switched).showHints, false);

  const after = progress.getProgress('p1', mission.id);
  assert.ok(after);
  assert.equal(JSON.stringify(after), beforeJson, 'progress is unchanged by a preset switch');
  // The same next chapter, the same evidence, the same verified chapters.
  assert.deepEqual(after, before as MissionProgressSnapshot);
  store.close();
});

test('QA-01: a project with no preset configured gets null — no forced mission, task flow untouched', () => {
  const map = createLearningPresets(createMemoryPresetPersistence());
  // Never configured: the presentation lookup is null and no mission is forced.
  assert.equal(map.get('never-configured-project'), null);
  // Configuring a preset is explicit: the learner chooses it.
  const configured = map.setPreset('never-configured-project', 'build');
  assert.equal(configured.forcedMission, false);
  assert.deepEqual(map.get('never-configured-project'), configured);
});

test('preset choice is per-project and persists across port reopens', () => {
  const file = join(tmpDir(), 'presets.json');
  const first = createLearningPresets(createJsonFilePresetPersistence(file));
  first.setPreset('p1', 'engineer', 'guided');
  first.setPreset('p2', 'learn');
  const reopened = createLearningPresets(createJsonFilePresetPersistence(file));
  assert.deepEqual(reopened.get('p1'), { preset: 'engineer', assistanceLevel: 'guided', forcedMission: false });
  assert.deepEqual(reopened.get('p2'), { preset: 'learn', assistanceLevel: 'guided', forcedMission: false });
});

test('unknown preset or assistance level values are refused, never coerced', () => {
  const map = createLearningPresets(createMemoryPresetPersistence());
  const bad = (v: unknown): LearningPreset => v as LearningPreset;
  const badLevel = (v: unknown): LearningAssistanceLevel => v as LearningAssistanceLevel;
  assert.throws(() => map.setPreset('p1', bad('Autonomous')), /unknown preset/);
  assert.throws(() => map.setPreset('p1', bad('autonomous')), /unknown preset/);
  assert.throws(() => map.setPreset('p1', bad('')), /unknown preset/);
  assert.throws(() => map.setPreset('p1', bad(undefined)), /unknown preset/);
  assert.throws(() => map.setPreset('p1', bad(null)), /unknown preset/);
  assert.throws(() => map.setPreset('p1', 'learn', badLevel('autonomous')), /unknown assistance level/);
  assert.throws(() => map.setPreset('p1', 'learn', badLevel(42)), /unknown assistance level/);
  assert.throws(() => map.setAssistanceLevel('p1', badLevel('hands-off')), /unknown assistance level/);
  assert.equal(map.get('p1'), null, 'a refused set never writes a value');
});

test('presentation lookups are deterministic and pure: same input, same output, no width dependence', () => {
  const map = createLearningPresets(createMemoryPresetPersistence());
  const learn = map.setPreset('p1', 'learn');
  const a = map.presentationOf(learn);
  const b = map.presentationOf(learn);
  assert.deepEqual(a, b);
  // Presentation never carries viewport, permission or eligibility fields.
  for (const key of Object.keys(a)) {
    assert.equal(key.includes('permission'), false);
    assert.equal(key.includes('eligible'), false);
    assert.equal(key.includes('budget'), false);
    assert.equal(key.includes('sandbox'), false);
  }
});
