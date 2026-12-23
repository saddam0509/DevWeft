import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildLearningPathCatalogue } from '../learning/index.ts';
import { learningPathLines, learningPathOverlayLines } from './learning-paths.ts';
import {
  cancelLearnMission,
  createTuiModel,
  frameRows,
  learnMissionPlainLines,
  learnPathSelection,
  moveLearnPathsSelection,
  rowText,
  setLearnMissionOpen,
  setLearnPaths,
  setLearnPathsFailure,
  setLearnPathsGoal,
  toggleLearnMissionFocus,
} from './model.ts';

test('TUI learning-path lines list all five paths with honest availability and shared packs', () => {
  const cat = buildLearningPathCatalogue();
  const lines = learningPathLines(cat, { width: 100, selectedPathId: 'data-and-sql' });
  const text = lines.join('\n');
  for (const id of ['web-foundations', 'data-and-sql', 'testing-and-release', 'security-foundations', 'ai-engineering']) {
    assert.ok(text.includes(id), `lists ${id}`);
  }
  assert.ok(text.includes('* data-and-sql'));
  assert.ok(text.includes('pack.local-projects@1.0.0 — bundled, not installed (shared with'));
  assert.ok(text.includes('bundled 6'));
  assert.ok(text.includes('No pack is downloaded'));
  assert.ok(!text.includes('— installed'));
});

test('TUI learning-path lines show installed state and narrow layout', () => {
  const cat = buildLearningPathCatalogue([{ id: 'pack.local-projects', version: '1.0.0' }]);
  const wide = learningPathLines(cat, { width: 100 }).join('\n');
  assert.ok(wide.includes('pack.local-projects@1.0.0 — installed'));
  assert.ok(wide.includes('[partly installed]'));
  const narrow = learningPathLines(cat, { width: 50 }).join('\n');
  assert.ok(narrow.includes('pack.local-projects@1.0.0 installed'));
  assert.ok(narrow.includes('skills: html-css'));
  assert.equal(narrow.split('\n').length < wide.split('\n').length, true);
});

test('TUI Learn overlay renders the learning-path catalogue and saved goal marker', () => {
  const cat = buildLearningPathCatalogue();
  const lines = learningPathOverlayLines(cat, { selectedPathId: 'data-and-sql', focused: false }).join('\n');
  assert.ok(lines.includes('* data-and-sql — Data and SQL'));
  assert.ok(lines.includes('web-foundations — Web application foundations [bundled, not installed]'));
  assert.ok(lines.includes('paths: 5  packs: 6'));
  const focused = learningPathOverlayLines(cat, { selectedPathId: 'data-and-sql', focused: true, cursorIndex: 1 }).join('\n');
  assert.ok(focused.includes('▸ data-and-sql — Data and SQL'));
  assert.ok(focused.includes('packs: pack.data-sql@1.0.0 bundled, not installed; pack.local-projects@1.0.0 bundled, not installed'));
});

test('TUI Learn model: paths seed, Tab focus, clamped movement and goal-only update', () => {
  const cat = buildLearningPathCatalogue();
  let state = setLearnMissionOpen(createTuiModel(), true);
  state = setLearnPaths(state, cat, 'testing-and-release');
  assert.equal(state.learnPathsIndex, 2, 'cursor starts on the saved goal');
  assert.equal(learnPathSelection(state), null, 'chapter focus first');
  assert.equal(toggleLearnMissionFocus(state).learnMissionFocus, 'paths');
  state = toggleLearnMissionFocus(state);
  assert.equal(learnPathSelection(state)?.pathId, 'testing-and-release');
  state = moveLearnPathsSelection(state, -10);
  assert.equal(learnPathSelection(state)?.pathId, 'web-foundations');
  state = moveLearnPathsSelection(state, 99);
  assert.equal(learnPathSelection(state)?.pathId, 'ai-engineering');
  state = setLearnPathsGoal(state, 'security-foundations');
  assert.equal(state.learnPathsGoal, 'security-foundations');
  assert.equal(state.learnPathsIndex, 3);
  // Tab returns to chapters; a second Tab comes back to paths.
  state = toggleLearnMissionFocus(state);
  assert.equal(state.learnMissionFocus, 'chapters');
  state = setLearnPathsFailure(state, 'no-path: refused');
  assert.match(state.learnPathsFailure ?? '', /no-path/);
  assert.equal(setLearnPathsFailure(state, null).learnPathsFailure, null);
  // Closing resets the focus.
  state = toggleLearnMissionFocus(state);
  assert.equal(cancelLearnMission(state).learnMissionFocus, 'chapters');
  // A null catalogue keeps the honest failure line.
  const unavailable = setLearnPaths(createTuiModel(), null, null, 'learning paths unavailable — request failed');
  assert.equal(unavailable.learnPaths, null);
  assert.match(unavailable.learnPathsFailure ?? '', /unavailable/);
  assert.equal(moveLearnPathsSelection(unavailable, 1), unavailable);
});

test('TUI Learn overlay frame shows the paths section and non-TTY lines include paths', () => {
  const cat = buildLearningPathCatalogue();
  let state = setLearnMissionOpen(createTuiModel(), true);
  state = setLearnPaths(state, cat, 'data-and-sql');
  state = toggleLearnMissionFocus(state);
  const text = frameRows(state, 160, 70, 0).map(rowText).join('\n');
  assert.match(text, /learning paths \(goal only; progress and evidence stay unchanged\):/);
  assert.match(text, /▸ data-and-sql — Data and SQL \[bundled, not installed\]/);
  assert.match(text, /Enter sets the goal/);
  const plain = learnMissionPlainLines(null, null, { catalogue: cat, goal: 'data-and-sql' }).join('\n');
  assert.match(plain, /Learning paths \(goal only; progress is never changed\):/);
  assert.match(plain, /\* data-and-sql — Data and SQL \[bundled, not installed\]/);
  const missing = learnMissionPlainLines(null, null, { catalogue: null, goal: null, message: 'learning paths unavailable (501)' }).join('\n');
  assert.match(missing, /learning paths unavailable — learning paths unavailable \(501\)/);
});
