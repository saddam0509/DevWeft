// Learning labels in TUI panes (M11-01, DW-021/DW-003; ADR-020/041):
// the pure model carries bounded learning aids/explanations for the
// selected task's detail column only when learning is on; learning off
// (or no seam ever setting them) shows no learning lines.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  LEARNING_EXPLANATIONS_CAP,
  createTuiModel,
  detailColumnRows,
  humanEventText,
  rowText,
  setLearningAids,
  setLearningExplanations,
  setTasks,
} from './model.ts';
import type { TuiLearningAids, TuiLearningExplanation } from './model.ts';

const NOW = Date.parse('2026-12-11T12:00:00Z');

const task = { id: 't1', status: 'done', projectId: 'p1', branch: 'main', attempt: 1, createdAt: NOW - 60_000 };

const aidsOn: TuiLearningAids = {
  projectId: 'p1',
  learningOn: true,
  state: 'indexed',
  entries: [{ path: 'src/helper.ts', kind: 'code' }],
  git: [{ action: 'push', command: 'git push', effect: 'Uploads local commits to the remote branch.' }],
  checklistEntryPoint: { id: 'debug-checklist', label: 'Guided debugging checklist' },
};

const explanation: TuiLearningExplanation = {
  taskId: 't1', diffRef: 'checkpoint:1', model: 'acme/free-1', generatedAt: 1, text: 'Adds helper.', label: 'generated',
};

function detailText(state: ReturnType<typeof createTuiModel>): string {
  return detailColumnRows(state, 100, 40, NOW).map(rowText).join('\n');
}

test('detail pane shows the generated label, task/diff reference and Git aid when learning is on (scenario: Explanation line in task detail)', () => {
  let state = setTasks(createTuiModel(), [task]);
  state = setLearningAids(state, aidsOn);
  state = setLearningExplanations(state, 't1', [explanation]);
  const text = detailText(state);
  assert.match(text, /generated/);
  assert.match(text, /t1/);
  assert.match(text, /checkpoint:1/);
  assert.match(text, /Adds helper\./);
  assert.match(text, /git push/);
  assert.match(text, /Guided debugging checklist/);
});

test('learning off hides every learning line (scenario: Learning off omits TUI learning lines)', () => {
  let state = setTasks(createTuiModel(), [task]);
  state = setLearningAids(state, { ...aidsOn, learningOn: false });
  state = setLearningExplanations(state, 't1', [explanation]);
  const text = detailText(state);
  assert.doesNotMatch(text, /generated/);
  assert.doesNotMatch(text, /git push/);
  assert.doesNotMatch(text, /Guided debugging/);
  assert.equal(state.learningAids, null);
  assert.deepEqual(state.learningExplanations, []);
});

test('no learning data set (seam absent / 501) shows no learning lines', () => {
  const state = setTasks(createTuiModel(), [task]);
  const text = detailText(state);
  assert.doesNotMatch(text, /generated/);
  assert.doesNotMatch(text, /Guided debugging/);
});

test('stored explanations stay bounded (ADR-020 bounded view memory)', () => {
  let state = setTasks(createTuiModel(), [task]);
  state = setLearningAids(state, aidsOn);
  const many = Array.from({ length: 50 }, (_, i) => ({ ...explanation, text: `note ${i}` }));
  state = setLearningExplanations(state, 't1', many);
  assert.equal(state.learningExplanations.length, LEARNING_EXPLANATIONS_CAP);
  const learningLines = detailColumnRows(state, 100, 40, NOW).map(rowText).filter((l) => l.includes('generated'));
  assert.ok(learningLines.length <= LEARNING_EXPLANATIONS_CAP);
});

test('explanations for another task are not shown in this detail pane', () => {
  let state = setTasks(createTuiModel(), [task]);
  state = setLearningAids(state, aidsOn);
  state = setLearningExplanations(state, 'other', [explanation]);
  assert.deepEqual(state.learningExplanations, []);
});

test('a learning.explanation event reads as a labelled sentence (scenario: Same labelled explanation on both surfaces)', () => {
  const text = humanEventText({ id: 7, kind: 'learning.explanation', taskId: 't1', payload: explanation });
  assert.match(text, /generated/);
  assert.match(text, /t1/);
  assert.match(text, /checkpoint:1/);
  assert.match(text, /Adds helper\./);
});
