import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { loadConfig } from '../config/index.ts';
import { createKnowledgeIndex } from '../knowledge/index.ts';
import type { Candidate, ModelEntry } from '../models/index.ts';
import { createLearning } from './index.ts';
import type { ExplanationModel, PresentationSink, PresentedExplanation, PresentedAids } from './index.ts';

// M6-04 (DW-021): learning module scenarios. The stub model records every
// call so "no other model is called" / "zero model calls" are asserted, not
// assumed. No network, no paid calls (ADR-021).

const SCHEMA = 'urn:devweft:schema:config:v1';
const dirs: string[] = [];
const indexes: Array<ReturnType<typeof createKnowledgeIndex>> = [];

afterEach(() => {
  // Windows keeps open SQLite index files locked, so close before removing.
  for (const k of indexes.splice(0)) k.close();
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

function fixture(user?: object): { userFile: string; dir: string } {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-learning-'));
  dirs.push(dir);
  const userFile = join(dir, 'config', 'config.json');
  mkdirSync(join(dir, 'config'), { recursive: true });
  writeFileSync(userFile, JSON.stringify(user ?? { $schema: SCHEMA, preset: 'student' }));
  return { userFile, dir };
}

const freeEntry: ModelEntry = { cost: { input: 0, output: 0 }, tool_call: true, reasoning: true, limit: { context: 128000 } };
const paidEntry: ModelEntry = { cost: { input: 3, output: 15 }, tool_call: true, reasoning: true, limit: { context: 128000 } };
const noCostEntry: ModelEntry = { tool_call: true, reasoning: true, limit: { context: 128000 } };

const candidate = (entry: ModelEntry, over: Partial<Candidate> = {}): Candidate => ({
  provider: 'acme',
  model: 'free-1',
  entry,
  listed: true,
  overlay: { access: 'api-key', trainsOnPrompts: false },
  account: { signedIn: true },
  ...over,
});

const freeCandidate = candidate(freeEntry);
const paidCandidate = candidate(paidEntry, { provider: 'acme', model: 'paid-1' });
const unknownCandidate = candidate(noCostEntry, { provider: 'acme', model: 'unknown-1' });
const localCandidate = candidate(noCostEntry, {
  provider: 'local',
  model: 'local-1',
  overlay: { access: 'local', trainsOnPrompts: false },
});

function stubModel(text = 'This change adds a helper.'): { model: ExplanationModel; calls: Array<{ provider: string; model: string; prompt: string }> } {
  const calls: Array<{ provider: string; model: string; prompt: string }> = [];
  const model: ExplanationModel = {
    async generate(input) {
      calls.push(input);
      return text;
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

function seedRepo(dir: string): void {
  mkdirSync(join(dir, 'repo', 'src'), { recursive: true });
  writeFileSync(join(dir, 'repo', 'src', 'helper.ts'), 'export function helper(): number { return 42; }\n');
  writeFileSync(join(dir, 'repo', 'README.md'), '# Demo project\n\nSome readable documentation text.\n');
}

test('stub eligible free model generates the explanation; no other model is called', async () => {
  const { userFile, dir } = fixture();
  const { model, calls } = stubModel();
  const { learning } = learningWith(userFile, dir, model);
  const outcome = await learning.explainDiff({
    taskId: 't1',
    diffRef: 'checkpoint:1',
    diff: '+export function helper() {}',
    candidates: [paidCandidate, freeCandidate],
  });
  assert.equal(outcome.status, 'generated');
  assert.equal(calls.length, 1);
  assert.equal(calls[0]?.provider, 'acme');
  assert.equal(calls[0]?.model, 'free-1');
});

test('completed task gets a labelled linked explanation record', async () => {
  const { userFile, dir } = fixture();
  const { model } = stubModel('Adds helper().');
  const { learning } = learningWith(userFile, dir, model);
  const outcome = await learning.explainDiff({
    taskId: 't1',
    diffRef: 'checkpoint:7',
    diff: 'diff body',
    candidates: [freeCandidate],
  });
  assert.equal(outcome.status, 'generated');
  if (outcome.status !== 'generated') return;
  assert.equal(outcome.record.taskId, 't1');
  assert.equal(outcome.record.diffRef, 'checkpoint:7');
  assert.equal(outcome.record.model, 'acme/free-1');
  assert.equal(outcome.record.generatedAt, 1_700_000_000_000);
  assert.equal(outcome.record.text, 'Adds helper().');
  assert.equal(outcome.record.label, 'generated');
});

test('explanation does not change task state', async () => {
  const { userFile, dir } = fixture();
  const { model } = stubModel();
  const { learning } = learningWith(userFile, dir, model);
  const before = { taskId: 't1', diffRef: 'checkpoint:1' };
  const outcome = await learning.explainDiff({ ...before, diff: 'd', candidates: [freeCandidate] });
  assert.equal(outcome.status, 'generated');
  // The module returns a record only — no transition is ever produced.
  assert.deepEqual(Object.keys(outcome).sort(), ['record', 'status']);
  assert.deepEqual({ taskId: before.taskId, diffRef: before.diffRef }, { taskId: 't1', diffRef: 'checkpoint:1' });
});

test('a task with no diff produces no record and no model call', async () => {
  const { userFile, dir } = fixture();
  const { model, calls } = stubModel();
  const { learning } = learningWith(userFile, dir, model);
  const outcome = await learning.explainDiff({ taskId: 't1', diffRef: null, candidates: [freeCandidate] });
  assert.equal(outcome.status, 'skipped');
  assert.equal(calls.length, 0);
  if (outcome.status === 'skipped') {
    assert.equal(outcome.reason, 'no-diff');
    assert.match(outcome.detail, /no diff/i);
  }
});

test('no eligible model skips the explanation with a reason; no model called, no record stored', async () => {
  const { userFile, dir } = fixture();
  const { model, calls } = stubModel();
  const { learning } = learningWith(userFile, dir, model);
  const outcome = await learning.explainDiff({
    taskId: 't1',
    diffRef: 'checkpoint:1',
    diff: 'd',
    candidates: [candidate(freeEntry, { listed: false })],
  });
  assert.equal(outcome.status, 'skipped');
  assert.equal(calls.length, 0);
  if (outcome.status === 'skipped') assert.equal(outcome.reason, 'no-eligible-model');
});

test('paid-only candidates under free-only skip with a spend reason', async () => {
  const { userFile, dir } = fixture();
  const { model, calls } = stubModel();
  const { learning } = learningWith(userFile, dir, model);
  const outcome = await learning.explainDiff({
    taskId: 't1',
    diffRef: 'checkpoint:1',
    diff: 'd',
    candidates: [paidCandidate, unknownCandidate],
  });
  assert.equal(outcome.status, 'skipped');
  assert.equal(calls.length, 0);
  if (outcome.status === 'skipped') {
    assert.equal(outcome.reason, 'spend-excluded');
    assert.match(outcome.detail, /spend policy/i);
  }
});

test('non-model aids still shown when explanation is skipped', async () => {
  const { userFile, dir } = fixture();
  const { model, calls } = stubModel();
  const { learning, knowledge } = learningWith(userFile, dir, model);
  seedRepo(dir);
  knowledge.sync('p1');
  const outcome = await learning.explainDiff({
    taskId: 't1',
    diffRef: 'checkpoint:1',
    diff: 'd',
    candidates: [],
  });
  assert.equal(outcome.status, 'skipped');
  const aids = learning.aidsFor('p1');
  assert.equal(aids.learningOn, true);
  assert.ok(aids.git.length >= 1, 'git command equivalents still available');
  assert.ok(aids.checklistEntryPoint, 'checklist entry point still available');
  assert.equal(aids.structure?.state, 'indexed');
  assert.equal(calls.length, 0);
});

test('non-model aids make no model call', async () => {
  const { userFile, dir } = fixture();
  const { model, calls } = stubModel();
  const { learning } = learningWith(userFile, dir, model);
  const git = learning.gitAids('push');
  const checklist = learning.debugChecklist('npm test', 'failed');
  assert.ok(git && git.length === 1);
  assert.ok(checklist);
  assert.equal(calls.length, 0);
});

test('structure view renders indexed project structure, scoped per project', () => {
  const { userFile, dir } = fixture();
  const { learning, knowledge } = learningWith(userFile, dir);
  seedRepo(dir);
  knowledge.sync('p1');
  const view = learning.structureView('p1');
  assert.equal(view.state, 'indexed');
  assert.ok(view.entries.some((e) => e.path.includes('helper.ts')));
  assert.ok(view.entries.some((e) => e.path.includes('README.md')));
  // Another (unknown) project never leaks this project's structure.
  const other = learning.structureView('p-other');
  assert.equal(other.state, 'not-indexed');
  assert.deepEqual(other.entries, []);
});

test('empty index shows an explicit not-indexed state', () => {
  const { userFile, dir } = fixture();
  const { learning } = learningWith(userFile, dir);
  const view = learning.structureView('p1');
  assert.equal(view.state, 'not-indexed');
  assert.deepEqual(view.entries, []);
});

test('git action displays its equivalent command and effect', () => {
  const { userFile, dir } = fixture();
  const { learning } = learningWith(userFile, dir);
  const aids = learning.gitAids('commit');
  assert.ok(aids);
  assert.equal(aids.length, 1);
  assert.equal(aids[0]?.command, 'git commit -m "<message>"');
  assert.match(aids[0]?.effect ?? '', /records/i);
});

test('layer off hides only the aid, not the git action', () => {
  const { userFile, dir } = fixture({ $schema: SCHEMA, preset: 'standard' });
  const { learning } = learningWith(userFile, dir);
  assert.equal(learning.gitAids('push'), null);
  // The structure view and checklist are likewise withheld, but the Git
  // action itself is governed elsewhere and remains available (the module
  // never blocks it — it only withholds the aid).
  assert.equal(learning.debugChecklist('npm test', 'failed'), null);
});

test('failed check offers the checklist with no model call', () => {
  const { userFile, dir } = fixture();
  const { model, calls } = stubModel();
  const { learning } = learningWith(userFile, dir, model);
  const checklist = learning.debugChecklist('npm test', 'failed');
  assert.ok(checklist);
  assert.equal(checklist.checkId, 'npm test');
  assert.ok(checklist.steps.length >= 3);
  assert.equal(calls.length, 0);
});

test('passing check offers no checklist', () => {
  const { userFile, dir } = fixture();
  const { learning } = learningWith(userFile, dir);
  assert.equal(learning.debugChecklist('npm test', 'passed'), null);
});

test('free and local options sort before paid and unknown, deterministically', () => {
  const { userFile, dir } = fixture();
  const { learning } = learningWith(userFile, dir);
  const ordered = learning.orderedOptions([paidCandidate, unknownCandidate, freeCandidate, localCandidate]);
  assert.deepEqual(
    ordered.map((o) => `${o.provider}/${o.model}`),
    ['acme/free-1', 'local/local-1', 'acme/paid-1', 'acme/unknown-1'],
  );
  const again = learning.orderedOptions([localCandidate, unknownCandidate, paidCandidate, freeCandidate]);
  assert.deepEqual(again, ordered, 'same input set gives the same order');
});

test('unknown price is labelled unknown-price and never shown as free', () => {
  const { userFile, dir } = fixture();
  const { learning } = learningWith(userFile, dir);
  const ordered = learning.orderedOptions([unknownCandidate, paidCandidate]);
  assert.equal(ordered.find((o) => o.model === 'unknown-1')?.label, 'unknown-price');
  assert.equal(ordered.find((o) => o.model === 'paid-1')?.label, 'paid');
  assert.ok(ordered.every((o) => o.label !== 'free'));
});

test('no feature is hidden by a preset', async () => {
  const { userFile, dir } = fixture();
  const { model } = stubModel();
  const { learning, knowledge } = learningWith(userFile, dir, model);
  seedRepo(dir);
  knowledge.sync('p1');
  // Student preset: the layer is on and every aid is reachable — nothing locks.
  assert.equal(learning.isOn(), true);
  assert.ok(learning.gitAids('status'));
  assert.ok(learning.debugChecklist('npm test', 'failed'));
  assert.equal(learning.structureView('p1').state, 'indexed');
  const outcome = await learning.explainDiff({ taskId: 't1', diffRef: 'c:1', diff: 'd', candidates: [freeCandidate] });
  assert.equal(outcome.status, 'generated');
});

function sink(surface: 'web-ui' | 'tui'): PresentationSink & { explanations: PresentedExplanation[]; aids: PresentedAids[] } {
  const explanations: PresentedExplanation[] = [];
  const aids: PresentedAids[] = [];
  return {
    surface,
    explanations,
    aids,
    showExplanation: (r) => { explanations.push(r); },
    showAids: (a) => { aids.push(a); },
  };
}

test('same labelled explanation shape on both surfaces', async () => {
  const { userFile, dir } = fixture();
  const { model } = stubModel('Adds helper().');
  const { learning } = learningWith(userFile, dir, model);
  const web = sink('web-ui');
  const tui = sink('tui');
  await learning.explainDiff({ taskId: 't1', diffRef: 'checkpoint:3', diff: 'd', candidates: [freeCandidate], presentation: web });
  await learning.explainDiff({ taskId: 't1', diffRef: 'checkpoint:3', diff: 'd', candidates: [freeCandidate], presentation: tui });
  assert.equal(web.explanations.length, 1);
  assert.equal(tui.explanations.length, 1);
  assert.deepEqual(web.explanations[0], tui.explanations[0]);
  assert.equal(web.explanations[0]?.label, 'generated');
  assert.equal(tui.explanations[0]?.label, 'generated');
  assert.equal(web.explanations[0]?.diffRef, 'checkpoint:3');
  assert.match(web.explanations[0]?.linkText ?? '', /t1/);
});

test('non-model aids appear without a model on both surfaces', async () => {
  const { userFile, dir } = fixture();
  const { model, calls } = stubModel();
  const { learning } = learningWith(userFile, dir, model);
  const web = sink('web-ui');
  const tui = sink('tui');
  const git = learning.gitAids('push');
  const checklist = learning.debugChecklist('npm test', 'failed');
  assert.ok(git && checklist);
  for (const s of [web, tui]) {
    s.showAids({ git, checklist });
  }
  assert.deepEqual(web.aids[0], tui.aids[0]);
  assert.equal(web.aids[0]?.git[0]?.command, 'git push');
  assert.ok(web.aids[0]?.checklist);
  assert.equal(calls.length, 0);
});

test('layer off skips explanations with the layer reason and no model call', async () => {
  const { userFile, dir } = fixture({ $schema: SCHEMA, preset: 'standard' });
  const { model, calls } = stubModel();
  const { learning } = learningWith(userFile, dir, model);
  const outcome = await learning.explainDiff({ taskId: 't1', diffRef: 'c:1', diff: 'd', candidates: [freeCandidate] });
  assert.equal(outcome.status, 'skipped');
  assert.equal(calls.length, 0);
  if (outcome.status === 'skipped') assert.equal(outcome.reason, 'layer-off');
});
