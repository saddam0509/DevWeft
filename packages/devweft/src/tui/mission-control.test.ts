// TUI Mission Control tests (R-I01, MASTER-PROGRAMME MM-15; DESIGN.md §08;
// ADR-020/ADR-041 decision 7; living `tui` spec): size-aware layouts per §08
// (wide ≥120 / standard 80–119 / narrow <80), focus mode (`f`), archived
// separation, ASCII fallback, and help/keymap consistency. Deterministic —
// no network, no terminal; the real PTY runs live under
// docs/research/evidence/tui-mission-control-2026-12-13/.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  TUI_HELP_LINE,
  TUI_KEYS,
  boardSummaryLine,
  createTuiModel,
  displayWidth,
  frameLines,
  helpLine,
  helpText,
  isArchivedTask,
  layoutForCols,
  setConnection,
  setDashboard,
  setProject,
  setTasks,
  statusAscii,
  statusWord,
  toggleFocusMode,
  treeRows,
  tuiActionForKey,
  viewText,
} from './model.ts';

const NOW = Date.parse('2026-12-13T10:00:00Z');

function mcState() {
  let state = createTuiModel();
  state = setProject(state, 'p1', 'demo');
  state = setTasks(state, [
    { id: 'run1', status: 'running', projectId: 'p1', branch: 'feat/run', attempt: 2, title: 'Run the widget' },
    { id: 'rev1', status: 'awaiting-review', projectId: 'p1', branch: 'feat/rev', attempt: 1, title: 'Review the gadget' },
    { id: 'fin1', status: 'integrated', projectId: 'p1', branch: 'feat/fin', attempt: 1, title: 'Finished widget' },
  ]);
  state = setDashboard(state, [
    { taskId: 'run1', title: 'Run the widget', model: 'omniroute/free', role: 'coder', state: 'running', startedAt: '2026-12-13T09:58:00Z', attempt: 2, quotaUsedPct: 42 },
  ], [
    { id: 'omniroute', healthy: true, quotaUsedPct: 30 },
    { id: 'local', healthy: null, quotaUsedPct: null },
  ]);
  state = setConnection(state, 'connected');
  return state;
}

test('layout selection at each width (scenario: §08 widths)', () => {
  // Wide (§08: ≥120) — tree + inspector + machine/runs.
  assert.equal(layoutForCols(160).mode, 'wide');
  assert.equal(layoutForCols(140).mode, 'wide');
  assert.equal(layoutForCols(120).mode, 'wide');
  assert.deepEqual([...layoutForCols(120).visiblePanes], ['tasks', 'detail', 'log', 'events']);
  // Standard (80–119) — inspector hidden by default.
  assert.equal(layoutForCols(119).mode, 'medium');
  assert.equal(layoutForCols(100).mode, 'medium');
  assert.equal(layoutForCols(80).mode, 'medium');
  // Narrow (<80) — single pane with a tab switcher.
  assert.equal(layoutForCols(79).mode, 'narrow');
  assert.equal(layoutForCols(70).mode, 'narrow');
  assert.equal(layoutForCols(40).mode, 'narrow');
  // Exact fit at every PTY size the task brief names.
  const state = mcState();
  for (const [cols, rows] of [[140, 40], [100, 30], [70, 24]] as const) {
    const frame = frameLines(state, cols, rows, NOW);
    assert.equal(frame.length, rows, `${cols}x${rows}: exact height`);
    for (const line of frame) assert.ok(displayWidth(line) <= cols, `${cols}x${rows}: within width`);
    assert.match(frame[0] ?? '', /^D E V W E F T/);
    assert.match(frame[frame.length - 1] ?? '', /received/, `${cols}x${rows}: counter protected`);
  }
  assert.match(viewText(state, 140, NOW, 40), /machine/);
  assert.match(viewText(state, 140, NOW, 40), /runs/);
  assert.ok(!viewText(state, 100, NOW, 30).includes('machine'), 'standard hides the inspector/bottom band');
  assert.match(viewText(state, 100, NOW, 30), /tabs:/);
  assert.ok(!viewText(state, 70, NOW, 24).includes('machine'), 'narrow hides the machine box');
  assert.match(viewText(state, 70, NOW, 24), /tabs:.*\[tasks\]/);
});

test('focus mode (scenario: f toggles focus mode without breaking bindings)', () => {
  const base = createTuiModel();
  assert.deepEqual(tuiActionForKey('f', {}, base.focus, false, {}), { type: 'focus-toggle' });
  assert.deepEqual(tuiActionForKey('f', {}, base.focus, true), { type: 'verdict-fail' }, 'f inside confirmation stays verdict-fail');
  assert.deepEqual(tuiActionForKey('f', {}, base.focus, false, { helpOpen: true }), { type: 'none' });
  assert.deepEqual(tuiActionForKey('f', {}, base.focus, false, { detailOpen: true }), { type: 'none' });
  assert.deepEqual(tuiActionForKey('f', {}, base.focus, false, { filtering: true }), { type: 'none' });
  let state = mcState();
  state = toggleFocusMode(state);
  assert.equal(state.focusMode, true);
  const wideFocus = viewText(state, 140, NOW, 40);
  assert.match(wideFocus, /1\/2\/3\/4 panes/, 'wide focus still exposes the pane jumps');
  assert.ok(!wideFocus.includes('tabs:'), 'wide keeps no tab-bar row (matches the wide layout)');
  assert.ok(!wideFocus.includes('machine'), 'wide focus hides the machine box');
  assert.ok(!wideFocus.includes('runs'), 'wide focus hides the runs box');
  assert.equal(frameLines(state, 140, 40, NOW).length, 40);
  for (const line of frameLines(state, 140, 40, NOW)) assert.ok(displayWidth(line) <= 140);
  const standardFocus = viewText(state, 100, NOW, 30);
  assert.match(standardFocus, /tabs:/);
  assert.ok(!standardFocus.includes('timeline'), 'standard focus shows the single selected pane only');
  assert.equal(frameLines(state, 100, 30, NOW).length, 30);
  assert.equal(toggleFocusMode(state).focusMode, false);
  assert.match(viewText(toggleFocusMode(state), 140, NOW, 40), /machine/, 'toggling back restores the inspector');
});

test('archived separation (scenario: Archived group renders last, separately)', () => {
  const state = mcState();
  assert.equal(isArchivedTask({ id: 'fin1', status: 'integrated', projectId: 'p1', branch: null, attempt: 1 }), true);
  assert.equal(isArchivedTask({ id: 'run1', status: 'running', projectId: 'p1', branch: null, attempt: 1 }), false);
  const summary = boardSummaryLine(state);
  assert.match(summary, /Archived 1/);
  assert.ok(summary.indexOf('Running') < summary.indexOf('Archived'), 'Archived renders last in the summary');
  const tree = viewText(state, 140, NOW, 40);
  assert.match(tree, /^Archived/m);
  const archIdx = tree.indexOf('Archived');
  assert.ok(tree.indexOf('run1') > 0 && tree.indexOf('run1') < archIdx, 'active above Archived');
  assert.ok(tree.indexOf('rev1') > 0 && tree.indexOf('rev1') < archIdx, 'awaiting-review above Archived');
  assert.ok(tree.indexOf('fin1') > archIdx, 'integrated sits below the Archived heading');
});

test('ASCII fallback + verified states (scenario: Narrow ASCII fallback keeps glyph plus word)', () => {
  assert.equal(statusAscii('running'), '>');
  assert.equal(statusAscii('ready'), '+');
  assert.equal(statusAscii('reviewed'), 'v');
  assert.equal(statusAscii('approved-merge'), 'v');
  assert.equal(statusAscii('awaiting-review'), '?');
  assert.equal(statusAscii('blocked'), '!');
  assert.equal(statusAscii('failed'), 'x');
  assert.equal(statusAscii('unknown'), '?');
  assert.equal(statusWord('unknown'), 'unknown');
  assert.equal(statusWord('no-such-state'), 'unknown', 'unrecognised states never read as healthy/idle');
  const state = mcState();
  const narrow = viewText(state, 70, NOW, 24);
  // At 70 cols the tree truncates the meta tail: the ASCII glyph+word still
  // leads the row (`> run1 running`, `? rev1 review`, `v fin1 done`).
  assert.match(narrow, /> run1 running/);
  assert.match(narrow, /\? rev1 review/);
  assert.match(narrow, /v fin1 done/);
  // The header counts keep their Unicode glyphs at every width; the tree rows
  // (the status-glyph surface §03 governs) use ASCII at narrow widths.
  assert.doesNotMatch(narrow, /◐ run1/, 'tree rows use the ASCII running symbol at narrow width');
  const wide = viewText(state, 140, NOW, 40);
  assert.match(wide, /◐/);
  assert.doesNotMatch(wide, /> running/, 'no ASCII fallback at wide width');
  // Tree rows carry the narrow fallback too (width < 80 selects ASCII).
  const rows = treeRows(state, 70, NOW).map((r) => r.segs.map((s) => s.text).join(''));
  const joined = rows.join('\n');
  assert.match(joined, /> run1/);
  assert.match(joined, /\? rev1/);
});

test('keymap/help consistency (scenario: Documented bindings are exactly the acted-on bindings)', () => {
  // TUI_KEYS shape: the single documented surface.
  assert.deepEqual([...TUI_KEYS.focus], ['f']);
  assert.deepEqual([...TUI_KEYS.paneDetail], ['2']);
  assert.deepEqual([...TUI_KEYS.ctrlQuit], ['ctrl-c']);
  assert.deepEqual([...TUI_KEYS.ctrlPalette], ['ctrl-k']);
  assert.deepEqual([...TUI_KEYS.shiftTab], ['shift-tab']);
  assert.deepEqual([...TUI_KEYS.tabCycle], ['tab']);
  assert.deepEqual([...TUI_KEYS.pageUp], ['pageup']);
  assert.deepEqual([...TUI_KEYS.pageDown], ['pagedown']);
  // Footer help line names every TUI_KEYS entry (no drift).
  const footer = helpLine();
  assert.equal(footer, TUI_HELP_LINE);
  for (const token of ['f focus', 'Ctrl-K', 'Ctrl-C', 'Shift-Tab', 'PageUp/PageDown', '1/2/3/4', 'Tab pane', 'q quit']) {
    assert.ok(footer.includes(token), `footer help missing ${token}: ${footer}`);
  }
  // Help overlay lists the actual bindings and drops the incorrect hjkl claim.
  const help = helpText(createTuiModel());
  for (const token of ['Ctrl-C', 'Shift-Tab', 'PageUp', 'PageDown', 'focus mode', 'move-or-scroll', 'Detail', 'Log', 'Events']) {
    assert.ok(help.includes(token), `help missing ${token}`);
  }
  assert.doesNotMatch(help, /hjkl/);
  assert.doesNotMatch(footer, /hjkl/);
  // Every documented key maps to a real action; h/l are inert.
  const base = createTuiModel();
  const layout = layoutForCols(120);
  assert.equal(tuiActionForKey('q', {}, base.focus, false).type, 'quit');
  assert.equal(tuiActionForKey('c', { ctrl: true }, base.focus, false).type, 'quit');
  assert.equal(tuiActionForKey('f', {}, base.focus, false).type, 'focus-toggle');
  assert.equal(tuiActionForKey('', { tab: true }, 'tasks', false, { layout, mcFocus: 'tasks' }).type, 'tab-jump');
  assert.equal(tuiActionForKey('', { tab: true, shift: true }, 'tasks', false, { layout, mcFocus: 'tasks' }).type, 'tab-jump');
  assert.equal(tuiActionForKey('1', {}, base.focus, false, { layout }).type, 'tab-jump');
  assert.equal(tuiActionForKey('2', {}, base.focus, false, { layout }).type, 'tab-jump');
  assert.equal(tuiActionForKey('3', {}, base.focus, false, { layout }).type, 'tab-jump');
  assert.equal(tuiActionForKey('4', {}, base.focus, false, { layout }).type, 'tab-jump');
  assert.equal(tuiActionForKey('', { pageUp: true }, base.focus, false).type, 'scroll');
  assert.equal(tuiActionForKey('', { pageDown: true }, base.focus, false).type, 'scroll');
  assert.equal(tuiActionForKey('h', {}, base.focus, false).type, 'none');
  assert.equal(tuiActionForKey('l', {}, base.focus, false).type, 'none');
  // Existing bindings unchanged (no removal/rebind by R-I01).
  assert.equal(tuiActionForKey('a', {}, base.focus, false).type, 'approve-request');
  assert.equal(tuiActionForKey('i', {}, base.focus, false).type, 'integrate-request');
  assert.equal(tuiActionForKey('r', {}, base.focus, false).type, 'review-request');
  assert.equal(tuiActionForKey('R', {}, base.focus, false).type, 'retry-request');
  assert.equal(tuiActionForKey('p', {}, base.focus, false).type, 'pause-request');
  assert.equal(tuiActionForKey('t', {}, base.focus, false).type, 'theme-cycle');
  assert.equal(tuiActionForKey('/', {}, base.focus, false).type, 'filter-open');
  assert.equal(tuiActionForKey(':', {}, base.focus, false).type, 'palette');
  assert.equal(tuiActionForKey('k', { ctrl: true }, base.focus, false).type, 'palette');
  assert.equal(tuiActionForKey('?', {}, base.focus, false).type, 'help-open');
});
