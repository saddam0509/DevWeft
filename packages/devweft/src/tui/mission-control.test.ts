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
  setTreeOpen,
  statusAscii,
  statusWord,
  toggleFocusMode,
  toggleTreeOverlay,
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
  // tui-mission-control-v2 (D2): full mockup ≥160; 120–159 right pane behind
  // the `T` toggle; 100–119 one pane + switcher; <100 degrades gracefully.
  assert.equal(layoutForCols(160).mode, 'wide');
  assert.equal(layoutForCols(140).mode, 'medium');
  assert.equal(layoutForCols(120).mode, 'medium');
  assert.deepEqual([...layoutForCols(160).visiblePanes], ['tasks', 'detail', 'log', 'events']);
  assert.deepEqual([...layoutForCols(120).visiblePanes], ['tasks', 'detail', 'log']);
  assert.equal(layoutForCols(119).mode, 'standard');
  assert.equal(layoutForCols(100).mode, 'standard');
  assert.equal(layoutForCols(80).mode, 'narrow');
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
    assert.match(frame[0] ?? '', /^◆ DevWeft/, 'review C wordmark leads');
    assert.match(frame[frame.length - 1] ?? '', /received/, `${cols}x${rows}: counter protected`);
  }
  assert.match(viewText(state, 160, NOW, 44), /RESOURCES/);
  assert.match(viewText(state, 160, NOW, 44), /RUNS/);
  assert.ok(!viewText(state, 100, NOW, 30).includes('RESOURCES'), 'standard hides the inspector behind the switcher');
  assert.match(viewText(state, 100, NOW, 30), /1 Overview/);
  assert.ok(!viewText(state, 70, NOW, 24).includes('RESOURCES'), 'narrow hides the inspector');
  assert.match(viewText(state, 70, NOW, 24), /1 Overview/);
});

test('focus layout helper retained; f now filters the current list (web-ui-consistency 5.2)', () => {
  const base = createTuiModel();
  // tui-mission-control-v2 (D6): `f` filters the list now — pane focus is
  // Enter (first press focuses, second steers). `f` inside a review
  // confirmation keeps its verdict-fail meaning.
  assert.deepEqual(tuiActionForKey('f', {}, base.focus, false, {}), { type: 'filter-open', open: true });
  assert.deepEqual(tuiActionForKey('f', {}, base.focus, true), { type: 'verdict-fail' }, 'f inside confirmation stays verdict-fail');
  assert.deepEqual(tuiActionForKey('f', {}, base.focus, false, { helpOpen: true }), { type: 'none' });
  assert.deepEqual(tuiActionForKey('f', {}, base.focus, false, { detailOpen: true }), { type: 'none' });
  assert.deepEqual(tuiActionForKey('f', {}, base.focus, false, { filtering: true }), { type: 'filter-set', text: 'f' });
  let state = mcState();
  state = toggleFocusMode(state);
  assert.equal(state.focusMode, true);
  const wideFocus = viewText(state, 140, NOW, 40);
  assert.match(wideFocus, /1 Overview/, 'wide focus still exposes the pane jumps (tab row)');
  assert.ok(!wideFocus.includes('tabs:'), 'wide keeps no tab-bar row (matches the wide layout)');
  assert.ok(!wideFocus.includes('RESOURCES'), 'wide focus hides the inspector');
  assert.ok(!wideFocus.includes('RUNS'), 'wide focus hides the runs section');
  assert.equal(frameLines(state, 140, 40, NOW).length, 40);
  for (const line of frameLines(state, 140, 40, NOW)) assert.ok(displayWidth(line) <= 140);
  const standardFocus = viewText(state, 100, NOW, 30);
  assert.match(standardFocus, /1 Overview/);
  assert.ok(!standardFocus.includes('timeline'), 'standard focus shows the single selected pane only');
  assert.equal(frameLines(state, 100, 30, NOW).length, 30);
  assert.equal(toggleFocusMode(state).focusMode, false);
  assert.match(viewText(toggleFocusMode(state), 160, NOW, 44), /RESOURCES/, 'toggling back restores the inspector');
});

test('archived separation (scenario: Archived group renders last, separately)', () => {
  const state = mcState();
  assert.equal(isArchivedTask({ id: 'fin1', status: 'integrated', projectId: 'p1', branch: null, attempt: 1 }), true);
  assert.equal(isArchivedTask({ id: 'run1', status: 'running', projectId: 'p1', branch: null, attempt: 1 }), false);
  const summary = boardSummaryLine(state);
  assert.match(summary, /Archived 1/);
  assert.ok(summary.indexOf('Running') < summary.indexOf('Archived'), 'Archived renders last in the summary');
  // Round 2 item 4: default-collapsed; expand for the positional check.
  const tree = viewText(setTreeOpen(state, 'archived', true), 140, NOW, 40);
  assert.match(tree, /Archived \(1\)/);
  const archIdx = tree.indexOf('Archived');
  assert.ok(tree.indexOf('run1') > 0 && tree.indexOf('run1') < archIdx, 'active above Archived');
  assert.ok(tree.indexOf('rev1') > 0 && tree.indexOf('rev1') < archIdx, 'awaiting-review above Archived');
  assert.ok(tree.indexOf('fin1') > archIdx, 'integrated sits below the Archived heading');
  assert.match(viewText(state, 140, NOW, 40), /▸ v Archived \(1\)/, 'default collapsed summary line');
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
  const overlay = viewText(toggleTreeOverlay(state), 70, NOW, 24);
  const narrow = overlay;
  // At 70 cols the tree truncates the meta tail: the ASCII glyph+word still
  // leads the row (`> run1 running`, `? rev1 review`, `v fin1 done`).
  // Framed panes (review B/E): the ASCII glyph+word leads the row inside
  // the `│` frame; the selected row keeps its `▸ ` marker before the glyph.
  // Round 2 item 4: Archived starts collapsed (`▸ v Archived (1)`); expand
  // it to read the `v fin1 done` row.
  assert.match(overlay, /> run1\s+running/);
  assert.match(overlay, /\? rev1\s+review/);
  assert.match(overlay, /▸ v Archived \(1\)/, 'Archived collapsed by default at narrow widths');
  const expanded = viewText(toggleTreeOverlay(setTreeOpen(state, 'archived', true)), 70, NOW, 24);
  assert.match(expanded, /v fin1\s+done/);
  assert.match(overlay, /▸ > run1/, 'selected row keeps its marker before the ASCII glyph');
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
  assert.deepEqual([...TUI_KEYS.filter], ['f']);
  assert.deepEqual([...TUI_KEYS.views], ['1', '2', '3', '4', '5', '6', '7']);
  assert.deepEqual([...TUI_KEYS.ctrlQuit], ['ctrl-c']);
  assert.deepEqual([...TUI_KEYS.ctrlPalette], ['ctrl-k']);
  assert.deepEqual([...TUI_KEYS.shiftTab], ['shift-tab']);
  assert.deepEqual([...TUI_KEYS.tabCycle], ['tab']);
  assert.deepEqual([...TUI_KEYS.pageUp], ['pageup']);
  assert.deepEqual([...TUI_KEYS.pageDown], ['pagedown']);
  // Footer help line names every TUI_KEYS entry (no drift).
  const footer = helpLine();
  assert.equal(footer, TUI_HELP_LINE);
  for (const token of ['f filter', 'Ctrl-K', 'Ctrl-C', 'Shift-Tab', 'PageUp/PageDown', '1–7', 'Tab pane', 'q quit']) {
    assert.ok(footer.includes(token), `footer help missing ${token}: ${footer}`);
  }
  // Help overlay lists the actual bindings; h/l are documented tree actions (R-I06).
  const help = helpText(createTuiModel());
  for (const token of ['Ctrl-C', 'Shift-Tab', 'PageUp', 'PageDown', 'focus', 'move-or-scroll', 'steer composer', 'Log', 'setup', 'history']) {
    assert.ok(help.includes(token), `help missing ${token}`);
  }
  assert.match(help, /collapse \/ expand/);
  // R-N08: the footer documents the lifecycle bindings; `h` is hold on the
  // tasks board (tree collapse elsewhere), `l` still expands.
  assert.match(footer, /h hold/);
  assert.match(footer, /l expand/);
  assert.match(footer, /c cancel/);
  assert.match(footer, /x request changes/);
  // Every documented key maps to a real action; h/l are inert.
  const base = createTuiModel();
  const layout = layoutForCols(120);
  assert.equal(tuiActionForKey('q', {}, base.focus, false).type, 'quit');
  assert.equal(tuiActionForKey('c', { ctrl: true }, base.focus, false).type, 'quit');
  assert.equal(tuiActionForKey('f', {}, base.focus, false).type, 'filter-open');
  assert.equal(tuiActionForKey('', { tab: true }, 'tasks', false, { layout, mcFocus: 'tasks' }).type, 'tab-jump');
  assert.equal(tuiActionForKey('', { tab: true, shift: true }, 'tasks', false, { layout, mcFocus: 'tasks' }).type, 'tab-jump');
  assert.deepEqual(tuiActionForKey('1', {}, base.focus, false, { layout }), { type: 'view-switch', view: 'overview' });
  assert.deepEqual(tuiActionForKey('2', {}, base.focus, false, { layout }), { type: 'view-switch', view: 'tasks' });
  assert.deepEqual(tuiActionForKey('3', {}, base.focus, false, { layout }), { type: 'view-switch', view: 'agents' });
  assert.deepEqual(tuiActionForKey('4', {}, base.focus, false, { layout }), { type: 'view-switch', view: 'providers' });
  assert.equal(tuiActionForKey('', { pageUp: true }, base.focus, false).type, 'page-turn', 'tasks-focused PageUp turns the server page (5.1)');
  assert.equal(tuiActionForKey('', { pageDown: true }, base.focus, false).type, 'page-turn');
  assert.equal(tuiActionForKey('', { pageUp: true }, 'events', false, { mcFocus: 'events' }).type, 'scroll', 'events-focused PageUp still scrolls');
  assert.equal(tuiActionForKey('', { pageDown: true }, 'events', false, { mcFocus: 'events' }).type, 'scroll');
  assert.equal(tuiActionForKey('h', {}, base.focus, false).type, 'tree-group');
  assert.equal(tuiActionForKey('l', {}, base.focus, false).type, 'tree-group');
  // web-ui-consistency 5.2: `f` filters the current list and `/` opens
  // global search; the other documented bindings remain acted-on.
  assert.equal(tuiActionForKey('a', {}, base.focus, false).type, 'approve-request');
  assert.equal(tuiActionForKey('i', {}, base.focus, false).type, 'integrate-request');
  assert.equal(tuiActionForKey('r', {}, base.focus, false, { view: 'review' }).type, 'review-request');
  assert.equal(tuiActionForKey('R', {}, base.focus, false).type, 'retry-request');
  assert.equal(tuiActionForKey('p', {}, base.focus, false).type, 'pause-request');
  assert.equal(tuiActionForKey('t', {}, base.focus, false).type, 'theme-cycle');
  assert.equal(tuiActionForKey('/', {}, base.focus, false).type, 'search-open');
  assert.equal(tuiActionForKey(':', {}, base.focus, false).type, 'palette');
  assert.equal(tuiActionForKey('k', { ctrl: true }, base.focus, false).type, 'palette');
  assert.equal(tuiActionForKey('?', {}, base.focus, false).type, 'help-open');
});
