// TUI pure-model tests (ADR-020; living `tui` spec scenarios). Deterministic,
// no network, no terminal: the model is proven here; the Ink renderer is a
// thin shell over it (app.test.ts).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  providerStatusText,
  nextActionLine,
  taskNextAction,
  detailColumnRows,
  architectHeaderText,
  lastUpdateLabel,
  runsRows,
  rowText,
  headerRow,
  TUI_WINDOW,
  TUI_KEYS,
  AGENTS_EMPTY_LINE,
  attemptOwnerFor,
  appendEvents,
  beginApproval,
  beginConfirmation,
  boardSummaryLine,
  canApproveInTui,
  canConfirmLocalInTui,
  cancelApproval,
  createTuiModel,
  cycleTheme,
  displayWidth,
  integrateCommandForStatus,
  eventRowsFor,
  filteredAgents,
  filteredTasks,
  focusPane,
  formatEventLine,
  formatPlainLine,
  frameLines,
  frameRows,
  groupedTasks,
  headerLine,
  helpLine,
  helpText,
  humanEventText,
  insertPaste,
  layoutForCols,
  logPaneLines,
  logTaskTitle,
  needsYouTasks,
  nextTheme,
  noteDisconnected,
  openDetail,
  closeDetail,
  paletteActionToIntent,
  paletteCandidates,
  paletteSelection,
  paneMarker,
  providerLabel,
  providerStripLine,
  recordApprovalOutcome,
  reviewCommandForStatus,
  setConfirmationVerdict,
  moveTaskSelection,
  scrollBy,
  selectTask,
  setConnection,
  setDashboard,
  setDashboardUnavailable,
  setFilterText,
  setFiltering,
  setSearchOpen,
  setSearchText,
  setSearchGroups,
  moveSearchSelection,
  searchFlatRows,
  searchSelection,
  setTasksTotal,
  turnTasksPage,
  tasksPageLabel,
  setHelpOpen,
  setPaletteOpen,
  setPaletteText,
  setProject,
  setTaskLog,
  setTasks,
  setTasksForProject,
  sparkline,
  statusDot,
  statusAscii,
  taskGroupLabel,
  quotaLabel,
  isArchivedTask,
  toggleFocusMode,
  streamOpened,
  tasksEqual,
  statusWord,
  pctText,
  sizeText,
  durationText,
  statusLine,
  taskAgeLabel,
  taskBoardRow,
  tickerLine,
  treeRows,
  truncateToWidth,
  tuiActionForKey,
  viewText,
  visibleLines,
  TUI_VIEW_ORDER,
  layoutColumnsFor,
  setActiveView,
  setTreeOpen,
  toggleTreeOverlay,
  toggleTreeGroup,
  treeGroupRows,
  inspectorRows,
  TUI_TREE_OVERLAY_KEY,
  TUI_ASCII,
  shouldRepaint,
  frameSpinnerText,
  setPending,
  setSetupReport,
  setSettings,
  setReviewDiff,
  reviewDiffNav,
  parseReviewDiff,
  headerCountSegsShort,
  footerRows,
  mainViewRows,
  setProjectChoices,
  setProjectPickerOpen,
  moveProjectPicker,
  projectPickerSelection,
  chooseProjectPicker,
  cancelProjectPicker,
  TREE_OVERLAY_WIDE_HINT,
  type TuiViewId,
} from './model.ts';
import type { TuiTaskRow } from './model.ts';
import { overviewKpiRowsFromDashboard } from './dashboard.ts';

test('delivered events flip connecting to connected (scenario: Stream resume and connection state)', () => {
  let state = createTuiModel();
  assert.equal(state.connection, 'connecting');
  state = appendEvents(state, [{ id: 1, kind: 'log', payload: { line: 'first' } }]);
  assert.equal(state.connection, 'connected', 'first delivered event proves the stream is live');
  assert.match(statusLine(state), /connected/);
  // An empty batch does not flip.
  const empty = appendEvents(createTuiModel(), []);
  assert.equal(empty.connection, 'connecting');
  // An explicit unreachable state from the client is left alone by events.
  const down = setConnection(createTuiModel(), 'unreachable');
  const delivered = appendEvents(down, [{ id: 1, kind: 'log', payload: { line: 'x' } }]);
  assert.equal(delivered.connection, 'unreachable');
});

test('flood of lines stays bounded (scenario: Flood of lines stays bounded)', () => {
  let state = createTuiModel();
  const burst: Array<Record<string, unknown>> = [];
  for (let i = 1; i <= 10_000; i += 1) burst.push({ id: i, kind: 'log', payload: { line: `event ${i}` } });
  state = appendEvents(state, burst);
  assert.equal(state.lines.length, TUI_WINDOW);
  assert.equal(state.totalReceived, 10_000);
  assert.equal(state.lines[0]?.id, 10_000 - TUI_WINDOW + 1);
  assert.match(state.lines[state.lines.length - 1]?.text ?? '', /event 10000/);
  // Incremental bursts stay bounded too.
  for (let i = 10_001; i <= 10_010; i += 1) {
    state = appendEvents(state, [{ id: i, kind: 'log', payload: { line: `event ${i}` } }]);
  }
  assert.equal(state.lines.length, TUI_WINDOW);
  assert.equal(state.totalReceived, 10_010);
  assert.match(statusLine(state), /received 10010/);
});

test('full history stays out of the pane (scenario: Full history remains in the store)', () => {
  let state = createTuiModel();
  state = appendEvents(state, [{ id: 1, kind: 'log', payload: { line: 'first' } }]);
  for (let i = 2; i <= 200; i += 1) {
    state = appendEvents(state, [{ id: i, kind: 'log', payload: { line: `line ${i}` } }]);
  }
  // The scrolled-out first line is not in the pane; plain `logs -f` output
  // (formatPlainLine per event) still carries every line in order.
  assert.ok(!state.lines.some((l) => l.text.includes('first')));
  assert.equal(formatPlainLine({ id: 1, kind: 'log', payload: { line: 'first' } }), 'log 1 {"line":"first"}');
});

test('keybindings cover quit, pane switch, scroll and approve (scenario: Quit and navigate by keyboard)', () => {
  const events = createTuiModel();
  assert.deepEqual(tuiActionForKey('q', {}, events.focus, false), { type: 'quit' });
  assert.deepEqual(tuiActionForKey('c', { ctrl: true }, events.focus, false), { type: 'quit' });
  assert.deepEqual(tuiActionForKey('2', {}, events.focus, false), { type: 'focus', pane: 'tasks' });
  assert.deepEqual(tuiActionForKey('', { tab: true }, 'events', false), { type: 'focus', pane: 'tasks' });
  assert.deepEqual(tuiActionForKey('', { tab: true }, 'tasks', false), { type: 'focus', pane: 'events' });
  // Arrows in the legacy events pane scroll; on the tasks board they move
  // the selection (tui-board-selection-keys; full matrix below).
  assert.deepEqual(tuiActionForKey('', { upArrow: true }, 'events', false), { type: 'scroll', delta: -1 });
  assert.deepEqual(tuiActionForKey('', { downArrow: true }, 'events', false), { type: 'scroll', delta: 1 });
  assert.deepEqual(tuiActionForKey('', { pageUp: true }, events.focus, false), { type: 'page-turn', delta: -1 }, 'tasks-focused PageUp turns the server page (web-ui-consistency 5.1)');
  assert.deepEqual(tuiActionForKey('', { pageUp: true }, 'events', false), { type: 'scroll', delta: -10 }, 'events-focused PageUp still scrolls');
  assert.deepEqual(tuiActionForKey('a', {}, events.focus, false), { type: 'approve-request' });
  assert.deepEqual(tuiActionForKey('i', {}, events.focus, false), { type: 'integrate-request' });
  // Addendum: r reviews, R retries, p pauses (r no longer refreshes).
  assert.deepEqual(tuiActionForKey('r', {}, events.focus, false, { view: 'review' }), { type: 'review-request' });
  assert.deepEqual(tuiActionForKey('R', {}, events.focus, false), { type: 'retry-request' });
  assert.deepEqual(tuiActionForKey('p', {}, events.focus, false), { type: 'pause-request' });
  assert.deepEqual(tuiActionForKey('x', {}, events.focus, false), { type: 'none' });
  // While confirming, only y/Enter confirm and Esc cancels; q does not quit mid-confirm.
  assert.deepEqual(tuiActionForKey('y', {}, 'events', true), { type: 'approve-confirm' });
  assert.deepEqual(tuiActionForKey('', { return: true }, 'events', true), { type: 'approve-confirm' });
  assert.deepEqual(tuiActionForKey('', { escape: true }, 'events', true), { type: 'approve-cancel' });
  // R-N11 (D-3): any other key mid-confirmation asks for one visible
  // "finish or cancel" hint instead of vanishing silently.
  assert.deepEqual(tuiActionForKey('q', {}, 'events', true), { type: 'confirm-hint' });
  // M9-06 vim keys: j/k scroll in a scrollable pane (legacy events here),
  // t cycles the theme (no collision with the legacy bindings above;
  // '2' pane-switch and Tab cycling are unchanged).
  assert.deepEqual(tuiActionForKey('j', {}, 'events', false), { type: 'scroll', delta: 1 });
  assert.deepEqual(tuiActionForKey('k', {}, 'events', false), { type: 'scroll', delta: -1 });
  assert.deepEqual(tuiActionForKey('t', {}, events.focus, false), { type: 'theme-cycle' });
  // The help line documents every binding (no mouse-only path).
  const help = helpLine();
  for (const token of ['Enter detail', 'a approve', 'i integrate', 'r review', 'R retry', 'p pause', 'palette', 'Tab', 'q quit', 'search', 'theme']) {
    assert.ok(help.includes(token), `help missing ${token}: ${help}`);
  }
  // CORRECTION 1 item 7: with a layout, 1–4 jump to tabs Tasks/Detail/Log/Events.
  // §08 wide starts at 120 cols (R-I01); 119 and below are standard/narrow.
  const layout = layoutForCols(120);
  assert.equal(layoutForCols(119).mode, 'medium');
  assert.equal(layoutForCols(79).mode, 'narrow');
  assert.deepEqual(tuiActionForKey('1', {}, 'events', false, { layout }), { type: 'view-switch', view: 'overview' });
  assert.deepEqual(tuiActionForKey('2', {}, 'events', false, { layout }), { type: 'view-switch', view: 'tasks' });
  assert.deepEqual(tuiActionForKey('3', {}, 'events', false, { layout }), { type: 'view-switch', view: 'agents' });
  assert.deepEqual(tuiActionForKey('4', {}, 'events', false, { layout }), { type: 'view-switch', view: 'providers' });
  assert.deepEqual(tuiActionForKey('8', {}, 'events', false, { layout, paletteOpen: true }), { type: 'palette-query', text: '8' });
  assert.deepEqual(tuiActionForKey('', { tab: true }, 'tasks', false, { layout }), { type: 'tab-jump', pane: 'detail' });
});

test('board-focused move keys move the selection, scrollable panes scroll (tui-board-selection-keys)', () => {
  // Board focus: legacy `tasks` pane and explicit mcFocus `tasks` both move.
  for (const mc of [undefined, { mcFocus: 'tasks' as const }]) {
    const focus = mc === undefined ? 'tasks' : 'tasks';
    assert.deepEqual(tuiActionForKey('', { downArrow: true }, focus, false, mc), { type: 'select-move', delta: 1 });
    assert.deepEqual(tuiActionForKey('j', {}, focus, false, mc), { type: 'select-move', delta: 1 });
    assert.deepEqual(tuiActionForKey('', { upArrow: true }, focus, false, mc), { type: 'select-move', delta: -1 });
    assert.deepEqual(tuiActionForKey('k', {}, focus, false, mc), { type: 'select-move', delta: -1 });
  }
  // Applying select-move moves selectedTaskId over the filtered board and
  // clamps at both ends; the event scroll offset is untouched.
  let board = createTuiModel();
  board = setTasks(board, [
    { id: 'T1', status: 'running', projectId: 'p', branch: null, attempt: 1 },
    { id: 'T2', status: 'running', projectId: 'p', branch: null, attempt: 1 },
    { id: 'T3', status: 'running', projectId: 'p', branch: null, attempt: 1 },
  ]);
  assert.equal(board.selectedTaskId, 'T1', 'setTasks selects the first task');
  assert.deepEqual(tuiActionForKey('j', {}, board.focus, false, { mcFocus: board.mcFocus }), { type: 'select-move', delta: 1 });
  board = moveTaskSelection(board, 1);
  assert.equal(board.selectedTaskId, 'T2');
  assert.equal(board.scrollOffset, 0, 'selection movement never scrolls');
  board = moveTaskSelection(board, 1);
  assert.equal(board.selectedTaskId, 'T3');
  assert.equal(moveTaskSelection(board, 1).selectedTaskId, 'T3', 'down clamps at the last task');
  assert.equal(moveTaskSelection(board, -1).selectedTaskId, 'T2');
  const first = moveTaskSelection(board, -10);
  assert.equal(first.selectedTaskId, 'T1');
  assert.equal(moveTaskSelection(first, -1).selectedTaskId, 'T1', 'up clamps at the first task');

  // Scrollable panes keep scrolling: log/events mcFocus and legacy events.
  for (const mc of [{ mcFocus: 'events' as const }, { mcFocus: 'log' as const }]) {
    assert.deepEqual(tuiActionForKey('', { upArrow: true }, 'events', false, mc), { type: 'scroll', delta: -1 });
    assert.deepEqual(tuiActionForKey('k', {}, 'events', false, mc), { type: 'scroll', delta: -1 });
    assert.deepEqual(tuiActionForKey('', { downArrow: true }, 'events', false, mc), { type: 'scroll', delta: 1 });
    assert.deepEqual(tuiActionForKey('j', {}, 'events', false, mc), { type: 'scroll', delta: 1 });
  }
  assert.deepEqual(tuiActionForKey('j', {}, 'events', false), { type: 'scroll', delta: 1 }, 'legacy events scrolls without mcFocus');
  assert.deepEqual(tuiActionForKey('k', {}, 'events', false), { type: 'scroll', delta: -1 });

  // Modals keep their keys: help/detail overlays swallow move keys; the
  // palette and confirming paths are untouched; on the board Page keys
  // turn the server page (5.1), elsewhere they still scroll.
  assert.deepEqual(tuiActionForKey('j', {}, 'tasks', false, { mcFocus: 'tasks', helpOpen: true }), { type: 'none' });
  assert.deepEqual(tuiActionForKey('', { downArrow: true }, 'tasks', false, { mcFocus: 'tasks', detailOpen: true }), { type: 'none' });
  assert.deepEqual(tuiActionForKey('j', {}, 'tasks', false, { paletteOpen: true }), { type: 'palette-query', text: 'j' });
  assert.deepEqual(tuiActionForKey(':', {}, 'tasks', false, { paletteOpen: false }), { type: 'palette', open: true });
  assert.deepEqual(tuiActionForKey('j', {}, 'tasks', true), { type: 'confirm-hint' }, 'confirming answers j with a hint instead of a silent swallow');
  // R-N11 (D-2): Esc inside Help is an explicit close, not a silent swallow.
  assert.deepEqual(tuiActionForKey('', { escape: true }, 'tasks', false, { mcFocus: 'tasks', helpOpen: true }), { type: 'help-close' });
  assert.deepEqual(tuiActionForKey('', { pageDown: true }, 'tasks', false, { mcFocus: 'tasks' }), { type: 'page-turn', delta: 1 }, 'tasks-focused PageDown turns the server page');
  assert.deepEqual(tuiActionForKey('', { pageUp: true }, 'tasks', false, { mcFocus: 'tasks' }), { type: 'page-turn', delta: -1 });
  assert.deepEqual(tuiActionForKey('', { pageDown: true }, 'events', false, { mcFocus: 'events' }), { type: 'scroll', delta: 10 }, 'PageDown still scrolls in scrollable panes');
  assert.deepEqual(tuiActionForKey('', { pageUp: true }, 'events', false, { mcFocus: 'events' }), { type: 'scroll', delta: -10 });
  // Tab and pane jumps are preserved alongside the new branch.
  const layout = layoutForCols(160);
  assert.deepEqual(tuiActionForKey('', { tab: true }, 'tasks', false, { layout, mcFocus: 'tasks' }), { type: 'tab-jump', pane: 'detail' });
  assert.deepEqual(tuiActionForKey('4', {}, 'tasks', false, { layout, mcFocus: 'tasks' }), { type: 'view-switch', view: 'providers' });
});

test('pane focus is visible without colour alone (scenario: Pane switching by keyboard)', () => {
  // The model boots on the tasks tab (mcFocus and legacy focus agree);
  // switching to the legacy events pane moves the marker there.
  const bootsOnTasks = createTuiModel();
  assert.equal(paneMarker(bootsOnTasks, 'tasks'), '▸');
  assert.equal(paneMarker(bootsOnTasks, 'events'), ' ');
  const eventsFocused = focusPane(bootsOnTasks, 'events');
  assert.equal(paneMarker(eventsFocused, 'events'), '▸');
  assert.equal(paneMarker(eventsFocused, 'tasks'), ' ');
  const tasksFocused = focusPane(eventsFocused, 'tasks');
  assert.equal(paneMarker(tasksFocused, 'tasks'), '▸');
  assert.equal(paneMarker(tasksFocused, 'events'), ' ');
  assert.match(statusLine(tasksFocused), /pane tasks/);
});

test('resize preserves focus, scroll and connection (scenario: Resize preserves state)', () => {
  let state = createTuiModel();
  state = appendEvents(state, Array.from({ length: 100 }, (_, i) => ({ id: i + 1, kind: 'log', payload: { line: `l${i + 1}` } })));
  state = focusPane(state, 'tasks');
  state = scrollBy(state, -5);
  state = setConnection(state, 'connected');
  // A resize only changes the visible height; model state is untouched.
  const narrow = visibleLines(state, 5);
  const wide = visibleLines(state, 20);
  assert.equal(narrow.length, 5);
  assert.equal(wide.length, 20);
  assert.equal(state.focus, 'tasks');
  assert.equal(state.scrollOffset, 5);
  assert.equal(state.connection, 'connected');
  // The latest window is the same tail in both sizes; nothing lost/duplicated:
  // widening reveals earlier lines, never a different tail.
  const tailNarrow = narrow[narrow.length - 1]?.id;
  const tailWide = wide[wide.length - 1]?.id;
  assert.equal(tailNarrow, tailWide);
});

test('scroll clamps at both ends of the held window', () => {
  let state = createTuiModel();
  state = appendEvents(state, Array.from({ length: 10 }, (_, i) => ({ id: i + 1, kind: 'log' })));
  // Down past the tail clamps at offset 0 (following); up past the oldest
  // held line clamps at the window top (offset = lines - 1).
  state = scrollBy(state, 100);
  assert.equal(state.scrollOffset, 0);
  state = scrollBy(state, -100);
  assert.equal(state.scrollOffset, 9);
  // Scrolled to the very top of the held window: only the first line shows.
  assert.deepEqual(visibleLines(state, 3).map((l) => l.id), [1]);
});

test('paste is literal, never executed (scenario: Paste is literal, not executed)', () => {
  const state = createTuiModel();
  const pasted = 'line one\nline two\u001b[31mevil\u001b]8;;http://evil\u0007end';
  const after = insertPaste(state, pasted);
  // Stored verbatim as data (sanitised), as one logical input: the embedded
  // newline did not become a submission and control sequences are inert.
  assert.ok(after.pasted !== null && after.pasted.includes('line one\nline two'));
  assert.ok(!after.pasted.includes('\u001b'));
  assert.match(after.pasted, /evil/);
  // Paste never routes through the keybinding layer: 'q'/'a' inside pasted
  // text produce no action (the paste path bypasses tuiActionForKey).
  assert.equal(tuiActionForKey('q', {}, after.focus, false).type, 'quit'); // typed q still quits…
  assert.equal(after.pasted?.includes('q'), false); // …but pasted text carries none
});

test('malicious line content stays inert (scenario: Malicious line content stays inert)', () => {
  const evil = { id: 7, kind: 'log', payload: { line: '\u001b[2J\u001b]0;pwned\u0007\u001b[31mred\u001b[0m' } };
  const line = formatEventLine(evil);
  assert.ok(!line.text.includes('\u001b'), line.text);
  assert.ok(!line.text.includes('pwned'), line.text);
  assert.match(line.text, /red/);
  let state = createTuiModel();
  state = appendEvents(state, [evil]);
  // Status bar chrome is model-derived text; a malicious line cannot reach it.
  // (M8-04: the delivered event flips connecting -> connected. The model
  // boots on the tasks pane, so the status line names `pane tasks`.)
  assert.match(statusLine(state), /^connected · pane tasks · received 1 · last-event-id 7$/);
  assert.ok(!statusLine(state).includes('pwned'));
});

test('review and integrate confirmations show the item first and require local scope', () => {
  let state = createTuiModel();
  state = setTasks(state, [
    { id: 't1', status: 'awaiting-review', projectId: 'p1', branch: 'task/t1-x', attempt: 1 },
    { id: 't2', status: 'reviewed', projectId: 'p1', branch: 'task/t2-y', attempt: 1 },
  ]);
  // Review is supported only from awaiting-review -> reviewed (pass).
  assert.deepEqual(reviewCommandForStatus('awaiting-review'), { command: 'review', verdict: 'pass' });
  assert.equal(reviewCommandForStatus('reviewed'), null);
  assert.equal(reviewCommandForStatus('running'), null);
  assert.equal(reviewCommandForStatus('rejected'), null);
  // Local integration is supported only from reviewed -> integrated.
  assert.deepEqual(integrateCommandForStatus('reviewed'), { command: 'integrate' });
  assert.equal(integrateCommandForStatus('awaiting-review'), null);
  assert.equal(integrateCommandForStatus('integrated'), null);
  assert.equal(integrateCommandForStatus('approved-merge'), null);
  // Unscoped: nothing confirming, a message explains the scope requirement.
  const refused = beginConfirmation(state, 't1', ['read'], { command: 'review', verdict: 'pass' });
  assert.equal(refused.confirming, null);
  assert.match(refused.approvalMessage ?? '', /local scope/);
  // Scoped review: item shown with the exact command that will be sent.
  const review = beginConfirmation(state, 't1', ['local'], { command: 'review', verdict: 'pass' });
  assert.deepEqual(review.confirming, {
    taskId: 't1', status: 'awaiting-review', branch: 'task/t1-x', actor: 'cli',
    command: 'review', verdict: 'pass',
  });
  // Approve-only scope must never arm a local review (local scope required).
  const approveOnly = beginConfirmation(state, 't1', ['approve'], { command: 'review', verdict: 'pass' });
  assert.equal(approveOnly.confirming, null);
  assert.match(approveOnly.approvalMessage ?? '', /local scope/);
  assert.equal(canConfirmLocalInTui(['approve']), false);
  // Fail verdict is selectable inside the same confirmation: f/p switch the
  // armed verdict before y sends; pass/integrate confirmations ignore f/p.
  const failArmed = setConfirmationVerdict(review, 'fail');
  assert.equal(failArmed.confirming?.verdict, 'fail');
  assert.match(viewText(failArmed, 160, NOW), /Review t1: fail/);
  assert.equal(setConfirmationVerdict(failArmed, 'pass').confirming?.verdict, 'pass');
  const integrate = beginConfirmation(state, 't2', ['local'], { command: 'integrate' });
  assert.equal(setConfirmationVerdict(integrate, 'fail'), integrate, 'f/p only apply to review confirmations');
  assert.deepEqual(tuiActionForKey('f', {}, 'events', true), { type: 'verdict-fail' });
  assert.deepEqual(tuiActionForKey('p', {}, 'events', true), { type: 'verdict-pass' });
  assert.deepEqual(tuiActionForKey('f', {}, 'events', false), { type: 'filter-open', open: true }, 'f filters the current list outside confirmation (web-ui-consistency 5.2)');
  assert.match(viewText(review, 160, NOW), /p pass · f fail/);
  const reviewText = viewText(review, 160, NOW);
  assert.match(reviewText, /Review t1: pass/);
  assert.match(reviewText, /Press y to confirm/);
  assert.doesNotMatch(reviewText, /approve-merge/);
  // Scoped integrate: item shown with the local-integrate command
  // (reuses the `integrate` confirmation armed above).
  assert.deepEqual(integrate.confirming, {
    taskId: 't2', status: 'reviewed', branch: 'task/t2-y', actor: 'cli',
    command: 'integrate', verdict: undefined,
  });
  const integrateText = viewText(integrate, 160, NOW);
  assert.match(integrateText, /Integrate t2 into ai\/integration/);
  assert.doesNotMatch(integrateText, /approve-merge/);
  // Unsupported status: no confirmation is armed, so no invalid command can be sent.
  const unsupported = beginConfirmation(state, 't2', ['local'], { command: 'review', verdict: 'pass' });
  assert.equal(unsupported.confirming, null);
  assert.match(unsupported.approvalMessage ?? '', /not supported/);
  // Cancel sends nothing and clears the confirmation (shared cancel path).
  assert.equal(cancelApproval(review).confirming, null);
  assert.equal(cancelApproval(integrate).confirming, null);
});

test('approval shows the item first and requires scope (scenarios: Approval shows the item first)', () => {
  let state = createTuiModel();
  state = setTasks(state, [
    { id: 't1', status: 'awaiting-review', projectId: 'p1', branch: 'task/t1-x', attempt: 1 },
  ]);
  assert.equal(canApproveInTui(['local']), true);
  // m12-review-workflow: the confirmed approval sends the local
  // review-pass command, so approve-only scope must not arm it.
  assert.equal(canApproveInTui(['approve']), false);
  assert.equal(canApproveInTui(['read']), false);
  // Unscoped: control refused with a message, nothing confirming, nothing sent.
  const refused = beginApproval(state, 't1', ['read']);
  assert.equal(refused.confirming, null);
  assert.match(refused.approvalMessage ?? '', /local scope/);
  // Approve-only: also refused — no confirmation arms, so y can send nothing.
  const approveOnly = beginApproval(state, 't1', ['approve']);
  assert.equal(approveOnly.confirming, null);
  assert.match(approveOnly.approvalMessage ?? '', /local scope/);
  // Scoped: item shown (id/status/branch/actor), request not yet sent.
  const confirming = beginApproval(state, 't1', ['local']);
  assert.deepEqual(confirming.confirming, {
    taskId: 't1', status: 'awaiting-review', branch: 'task/t1-x', actor: 'cli',
    command: 'pass', verdict: undefined,
  });
  // Cancel sends nothing and clears the confirmation.
  const cancelled = cancelApproval(confirming);
  assert.equal(cancelled.confirming, null);
  // Outcome (e.g. admission refusal envelope) is recorded as data text.
  const outcome = recordApprovalOutcome(confirming, 'insufficient-scope: approval refused');
  assert.equal(outcome.confirming, null);
  assert.match(outcome.approvalMessage ?? '', /insufficient-scope/);
});

test('connection state is derivable at all times (scenario: Unreachable controller is visible)', () => {
  let state = createTuiModel();
  assert.match(statusLine(state), /^connecting/);
  state = setConnection(state, 'connected');
  assert.match(statusLine(state), /^connected/);
  state = setConnection(state, 'reconnecting');
  assert.match(statusLine(state), /^reconnecting/);
  state = setConnection(state, 'unreachable');
  assert.match(statusLine(state), /^unreachable/);
});

const NOW = Date.parse('2026-12-11T10:00:00Z');

function mcState() {
  let state = createTuiModel();
  state = setProject(state, 'p1', 'demo');
  state = setTasks(state, [
    { id: 't1', status: 'running', projectId: 'p1', branch: 'feat/a', attempt: 2, title: 'Build widget' },
    { id: 't2', status: 'awaiting-review', projectId: 'p1', branch: 'feat/b', attempt: 1 },
    { id: 't3', status: 'ready', projectId: 'p1', branch: null, attempt: 0 },
    { id: 't4', status: 'failed', projectId: 'p1', branch: null, attempt: 3 },
  ]);
  state = setDashboard(state, [
    { taskId: 't1', title: 'Build widget', model: 'omniroute/free', role: 'coder', state: 'running', startedAt: '2026-12-11T09:58:00Z', attempt: 2, quotaUsedPct: 42 },
  ], [
    { id: 'omniroute', healthy: true, quotaUsedPct: 30 },
    { id: 'local', healthy: null, quotaUsedPct: null },
  ]);
  state = setConnection(state, 'connected');
  return state;
}

test('layout breakpoints: wide shows all panes, narrow one pane (scenario: Wide terminal shows all panes)', () => {
  assert.deepEqual([...layoutForCols(160).visiblePanes], ['tasks', 'detail', 'log', 'events']);
  assert.deepEqual([...layoutForCols(140).visiblePanes], ['tasks', 'detail', 'log', 'events']);
  assert.equal(layoutForCols(160).mode, 'wide');
  assert.equal(layoutForCols(110).mode, 'medium');
  assert.equal(layoutForCols(72).mode, 'narrow');
  // CORRECTION 1 item 1: every size fits exactly — header first, footer last,
  // exactly `rows` lines (not merely at most: a short frame leaves the footer
  // floating mid-terminal), none wider than `cols`.
  for (const [cols, rows] of [[160, 45], [110, 35], [80, 24], [72, 30]] as const) {
    const frame = frameLines(mcState(), cols, rows, NOW);
    assert.equal(frame.length, rows, `${cols}x${rows}: ${frame.length} lines != ${rows}`);
    for (const line of frame) assert.ok(displayWidth(line) <= cols, `${cols}x${rows}: wide line ${JSON.stringify(line)}`);
    assert.match(frame[0] ?? '', /^DevWeft/);
    assert.match(frame[frame.length - 1] ?? '', /quit/);
  }
  const narrow = viewText(mcState(), 72, NOW, 30);
  assert.match(narrow, /1 Ovw/);
  assert.match(narrow, /1 Ovw/);
  // Narrow shows only the main view (no inspector block).
  assert.ok(!narrow.includes('RESOURCES'), 'narrow hides the inspector');
  assert.ok(!narrow.includes('RUNS'), 'narrow hides the runs section');
  const wide = viewText(mcState(), 160, NOW);
  assert.match(wide, /DevWeft \/ Mission Control/);
  assert.match(wide, /needs you/);
  assert.match(wide, /RESOURCES/);
  assert.match(wide, /RUNS/);
  // Addendum: the tree keeps the objective + latest-event lines.
  assert.match(wide, /↳/);
  // Runs box shows provider chips with quota bars (— while unwired).
  assert.match(wide, /omniroute/);
});

test('header separates the counters from the project name (R-N18)', () => {
  const state = mcState();
  for (const [w, want] of [[140, /✖ 1 failed · demo/], [120, /failed · demo/], [100, /✖ 1 fail · demo/]] as const) {
    const text = rowText(headerRow(state, w, NOW));
    assert.match(text, want, `${w} cols: counters separated from project`);
    assert.ok(displayWidth(text) <= w, `${w} cols: within width`);
  }
  // Narrow (<80): compact counters keep the separator and fit whole.
  const narrow = rowText(headerRow(state, 80, NOW));
  assert.match(narrow, /✖1 · demo/, '80 cols: compact counters keep the separator');
  assert.ok(displayWidth(narrow) <= 80, '80 cols: within width');
  // 70 cols truncates the project segment but keeps the separator visible.
  const tiny = rowText(headerRow(state, 70, NOW));
  assert.match(tiny, /✖1 · demo/, '70 cols: truncated project keeps the separator');
  assert.ok(displayWidth(tiny) <= 70, '70 cols: within width');
});

test('status glyphs and words: green done, amber running, violet review (scenario: Status is glyph plus word)', () => {
  assert.equal(statusDot('running'), '◐');
  assert.equal(statusDot('awaiting-review'), '◆');
  assert.equal(statusDot('approved-merge'), '●');
  assert.equal(statusDot('failed'), '✖');
  assert.equal(statusDot('ready'), '○');
  assert.equal(statusDot('unknown'), '○');
  assert.equal(statusWord('unknown'), 'unknown');
  assert.equal(statusWord('definitely-not-a-status'), 'unknown', 'unrecognised states are unknown, never idle/healthy (R-I01)');
  assert.equal(statusWord('running'), 'running');
  assert.equal(statusWord('awaiting-review'), 'review');
  assert.equal(statusWord('approved-merge'), 'done');
  // Header counts carry glyphs + words (addendum line 1).
  const header = headerLine(mcState(), NOW);
  assert.match(header, /DevWeft \/ Mission Control/);
  assert.match(header, /◐ 1 running/);
  assert.match(header, /◆ 1 review/);
});

test('agents panel fields and neutral quota (scenario: Agents render their fields)', () => {
  const text = viewText(setActiveView(mcState(), 'agents'), 200, NOW);
  assert.match(text, /Build widget/);
  assert.match(text, /◐ t1 Build widget/);
  assert.match(text, /omniroute\/free · coder · 2m 0s/);
  assert.match(text, /attempt 2 · quota ███░░░░░ 42%/);
  // CORRECTION 1 item 5: empty agents panel is exactly one instructional line.
  assert.equal(AGENTS_EMPTY_LINE, 'No agents running · press : to plan a task');
});

test('task board groups by state and filter narrows (scenario: Filter narrows the board)', () => {
  const state = mcState();
  const groups = groupedTasks(state).map((g) => g.label);
  assert.ok(groups.includes('Running'));
  assert.ok(groups.includes('Awaiting review'));
  assert.ok(groups.includes('Queued'));
  assert.ok(groups.includes('Failed'));
  // CORRECTION 1 item 4: header counts per group, rows keep id + title + age.
  assert.match(boardSummaryLine(state), /Running 1 · Awaiting review 1 · Reviewed 0 · Queued 1 .*Archived 0/);
  const row = taskBoardRow({ id: 'contrib', status: 'ready', projectId: 'p1', branch: null, attempt: 1, title: 'Contribute a change', createdAt: NOW - 120_000 }, false, NOW);
  assert.ok(row.includes('contrib'));
  assert.ok(row.includes('Contribute a change'));
  assert.ok(row.includes('2m'));
  assert.equal(taskAgeLabel({ id: 'x', status: 'ready', projectId: 'p1', branch: null, attempt: 0 }, NOW), '?');
  const filtered = setFilterText(setFiltering(state, true), 't2');
  assert.deepEqual(filteredTasks(filtered).map((t) => t.id), ['t2']);
  const cleared = setFiltering(setFilterText(filtered, ''), false);
  assert.equal(filteredTasks(cleared).length, 4);
  assert.equal(filteredAgents(cleared).length, 1);
});

test('needs-you lane floats to the top of the tree (scenario: Needs-you lane)', () => {
  const text = viewText(mcState(), 160, NOW);
  assert.match(text, /◆ needs you \(1\)/);
  assert.match(text, /t2/);
  // R-I02: one line per task; the `↳` reason line only for the selected and failed rows.
  assert.doesNotMatch(text, /❯/);
  assert.match(text, /↳/);
  const rows = treeRows(mcState(), 80, NOW).map((r) => r.segs.map((x) => x.text).join(''));
  assert.equal(rows.filter((r) => /^\s*[▸ ] ?\S* t\d /.test(r)).length, 4, rows.join('\n'));
  assert.equal(rows.filter((r) => r.includes('↳')).length, 2, rows.join('\n'));
});

test('away summary composes from the disconnect snapshot (scenario: While you were away)', () => {
  let state = mcState();
  state = noteDisconnected(state);
  const after = setTasks(state, [
    { id: 't1', status: 'reviewed', projectId: 'p1', branch: 'feat/a', attempt: 2, title: 'Build widget' },
    { id: 't2', status: 'awaiting-review', projectId: 'p1', branch: 'feat/b', attempt: 1 },
    { id: 't5', status: 'ready', projectId: 'p1', branch: null, attempt: 0 },
  ]);
  assert.match(after.awayLine ?? '', /while you were away/);
  assert.match(after.awayLine ?? '', /1 task finished/);
  assert.match(after.awayLine ?? '', /1 new/);
  assert.match(viewText(after, 160, NOW), /while you were away/);
});

test('inspector resources and runs: gauges, cap line, providers (scenario: Inspector RESOURCES and RUNS)', () => {
  const state = { ...mcState(), machine: { cpuPct: 42, load1: 3.4, memUsedPct: 55, memUsedMb: 8000, memTotalMb: 16384, swapPct: null, diskUsedPct: 71, diskFreeMb: 51200, diskTotalMb: 204800 } };
  const text = viewText(state, 160, NOW);
  assert.match(text, /RESOURCES/);
  assert.match(text, /cpu/);
  assert.match(text, /42%/);
  assert.match(text, /load 3\.40/);
  assert.match(text, /RUNS/);
  assert.match(text, /free/);
  assert.match(text, /paid/);
  assert.match(text, /agent time/);
  const frame = frameLines(state, 160, 45, NOW);
  for (const line of frame) assert.ok(displayWidth(line) <= 160, `wide line: ${JSON.stringify(line)}`);
});

test('palette actions map to API intents and are scopeless-checked (scenario: Palette approve calls the approve route)', () => {
  assert.deepEqual(paletteActionToIntent('approve'), { kind: 'mutating', route: 'commands', label: 'Approve task' });
  assert.deepEqual(paletteActionToIntent('integrate'), { kind: 'mutating', route: 'commands', label: 'Integrate into ai/integration' });
  assert.equal((paletteActionToIntent('retry') as { route: string }).route, 'commands');
  assert.equal((paletteActionToIntent('filter') as { kind: string }).kind, 'local');
  let state = setPaletteOpen(mcState(), true);
  state = setPaletteText(state, 'app');
  assert.deepEqual(paletteCandidates(state), ['approve']);
  assert.equal(paletteSelection(state), 'approve');
  const keyed = tuiActionForKey(':', { ctrl: false }, 'tasks', false, { paletteOpen: false });
  assert.deepEqual(keyed, { type: 'palette', open: true });
  const mid = tuiActionForKey('k', { ctrl: true }, 'tasks', false, { paletteOpen: false });
  assert.deepEqual(mid, { type: 'palette', open: true });
});

test('help overlay and theme cycle (scenarios: Help overlay lists every binding; Theme cycles on t)', () => {
  let state = mcState();
  assert.equal(nextTheme('dark'), 'light');
  assert.equal(nextTheme('light'), 'high-contrast');
  assert.equal(nextTheme('high-contrast'), 'dark');
  state = cycleTheme(state);
  assert.equal(state.theme, 'light');
  const keyed = tuiActionForKey('t', {}, 'tasks', false, {});
  assert.deepEqual(keyed, { type: 'theme-cycle' });
  state = setHelpOpen(state, true);
  assert.match(helpText(state), /theme: light/);
  for (const token of ['command palette', 'global search', 'filter the current list', 'high-contrast', 'task detail', '1 / 2 / 3 / 4 / 5 / 6 / 7 / 8', 'Ctrl-C', 'Shift-Tab', 'PageUp', 'PageDown', 'move-or-scroll']) {
    assert.match(helpText(state), new RegExp(token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  }
  assert.match(helpText(state), /h \/ l  collapse \/ expand/, 'h/l are documented tree actions (R-I06)');
  assert.match(viewText(state, 160, NOW), /Help — DevWeft mission control/);
});

test('NO_COLOR shape: focus stays textual, no ANSI (scenario: NO_COLOR renders without colour)', () => {
  const state = selectTask({ ...mcState(), noColor: true }, 't1');
  const text = viewText(state, 160, NOW);
  assert.ok(!/\x1b\[/.test(text), 'no ANSI escapes with noColor');
  assert.match(text, /▸/);
  assert.match(text, /needs you/);
});

test('provider strip and ticker (scenarios: Provider strip shows health and quota; Ticker tracks events per minute)', () => {
  const state = mcState();
  assert.equal(providerLabel({ id: 'omniroute', healthy: true, quotaUsedPct: 30 }), 'omniroute:ok ██░░░░░░ 30%');
  assert.equal(providerLabel({ id: 'local', healthy: null, quotaUsedPct: null }), 'local:? ?');
  assert.match(providerStripLine(state), /omniroute:ok/);
  assert.match(providerStripLine(state), /local:\? \?/);
  const times = [NOW - 10_000, NOW - 70_000, NOW - 130_000];
  assert.equal(sparkline(times, NOW).length, 30, 'CORRECTION 1 item 8: 30 buckets, one per minute');
  // Real createdAt timestamps bucket by event time, not arrival (item 8).
  const byTime = sparkline([NOW - 29 * 60_000, NOW - 60_000], NOW);
  assert.equal(byTime.length, 30);
  assert.match(tickerLine({ ...state, eventTimes: times }, NOW), /events\/min 1 /);
  assert.equal(statusDot('running'), '◐');
  assert.equal(statusDot('failed'), '✖');
  assert.equal(statusDot('approved-merge'), '●');
});

test('MISSION CONTROL §08 widths (R-I01): 120 wide / 80–119 standard / <80 narrow, exact fit at each PTY size', () => {
  const state = mcState();
  assert.equal(layoutForCols(140).mode, 'wide');
  assert.equal(layoutForCols(120).mode, 'wide');
  assert.equal(layoutForCols(119).mode, 'medium');
  assert.equal(layoutForCols(100).mode, 'medium');
  assert.equal(layoutForCols(80).mode, 'medium');
  assert.equal(layoutForCols(79).mode, 'narrow');
  assert.equal(layoutForCols(70).mode, 'narrow');
  for (const [cols, rows] of [[140, 40], [120, 30], [100, 30], [80, 24], [70, 24]] as const) {
    const frame = frameLines(state, cols, rows, NOW);
    assert.equal(frame.length, rows, `${cols}x${rows}: exact height`);
    for (const line of frame) assert.ok(displayWidth(line) <= cols, `${cols}x${rows}: wide line`);
    assert.match(frame[0] ?? '', /^DevWeft/);
    assert.match(frame[frame.length - 1] ?? '', /received/);
  }
  const wide = viewText(state, 140, NOW, 40);
  assert.match(wide, /RESOURCES/);
  assert.match(wide, /RUNS/);
  const standard = viewText(state, 100, NOW, 30);
  assert.match(standard, /1 Ovw/);
  assert.ok(!standard.includes('RESOURCES'), 'standard hides the inspector/bottom band');
  const narrow = viewText(state, 70, NOW, 24);
  assert.match(narrow, /1 Ovw/);
  assert.ok(!narrow.includes('RESOURCES'), 'narrow hides the inspector');
  assert.ok(!narrow.includes('RUNS'), 'narrow hides the runs section');
});

test('MISSION CONTROL focus layout (R-I01): helper remains available; f is now the current-list filter (web-ui-consistency 5.2)', () => {
  let state = mcState();
  assert.deepEqual(tuiActionForKey('f', {}, state.focus, false, {}), { type: 'filter-open', open: true });
  assert.deepEqual(tuiActionForKey('f', {}, state.focus, true), { type: 'verdict-fail' }, 'f inside confirmation stays verdict-fail');
  assert.deepEqual(tuiActionForKey('f', {}, state.focus, false, { helpOpen: true }), { type: 'none' }, 'f inert inside help overlay');
  assert.deepEqual(tuiActionForKey('f', {}, state.focus, false, { detailOpen: true }), { type: 'none' }, 'f inert inside detail overlay');
  assert.deepEqual(tuiActionForKey('f', {}, state.focus, false, { filtering: true }), { type: 'none' }, 'f is filter text while filtering');
  state = toggleFocusMode(state);
  assert.equal(state.focusMode, true);
  const wideFocus = viewText(state, 140, NOW, 40);
  assert.match(wideFocus, /1–8 views/, 'focus mode at wide still exposes the pane jumps');
  assert.ok(!wideFocus.includes('RESOURCES'), 'wide focus hides the inspector');
  assert.ok(!wideFocus.includes('RUNS'), 'wide focus hides the runs section');
  assert.equal(frameLines(state, 140, 40, NOW).length, 40, 'exact height in focus mode');
  for (const line of frameLines(state, 140, 40, NOW)) assert.ok(displayWidth(line) <= 140, 'focus frame fits width');
  const standardFocus = viewText(state, 100, NOW, 30);
  assert.match(standardFocus, /1 Ovw/);
  // Standard focus shows exactly one pane body (no stacked tree-over-detail):
  // the tasks body has no `timeline` detail block below it.
  assert.ok(!standardFocus.includes('timeline'), 'standard focus shows the single selected pane only');
  assert.equal(frameLines(state, 100, 30, NOW).length, 30);
  assert.equal(toggleFocusMode(state).focusMode, false);
  assert.match(viewText(toggleFocusMode(state), 140, NOW, 40), /RESOURCES/, 'toggling back restores the inspector');
});

test('MISSION CONTROL archived separation + ASCII fallback (R-I01 §08)', () => {
  let state = createTuiModel();
  state = setTasks(state, [
    { id: 'run1', status: 'running', projectId: 'p1', branch: null, attempt: 1, title: 'Run one' },
    { id: 'rev1', status: 'awaiting-review', projectId: 'p1', branch: null, attempt: 1, title: 'Review one' },
    { id: 'fin1', status: 'integrated', projectId: 'p1', branch: null, attempt: 1, title: 'Finished one' },
  ]);
  assert.equal(taskGroupLabel('integrated'), 'Archived');
  assert.equal(taskGroupLabel('approved-merge'), 'Archived');
  assert.equal(isArchivedTask({ id: 'fin1', status: 'integrated', projectId: 'p1', branch: null, attempt: 1 }), true);
  assert.equal(isArchivedTask({ id: 'run1', status: 'running', projectId: 'p1', branch: null, attempt: 1 }), false);
  const summary = boardSummaryLine(state);
  assert.match(summary, /Archived 1/);
  assert.ok(summary.indexOf('Running') < summary.indexOf('Archived'), 'Archived renders last');
  const tree = viewText(state, 140, NOW, 40);
  assert.match(tree, /Archived/);
  const archIdx = tree.indexOf('Archived');
  const runIdx = tree.indexOf('run1');
  const revIdx = tree.indexOf('rev1');
  const finIdx = tree.indexOf('fin1');
  assert.ok(runIdx > 0 && runIdx < archIdx, 'active running task above Archived heading');
  assert.ok(revIdx > 0 && revIdx < archIdx, 'awaiting-review task above Archived heading');
  assert.ok(finIdx > archIdx, 'integrated task sits below the Archived heading, never interleaved as active');
  assert.ok(!tree.includes('opensource'), 'no invented project data');
  // ASCII fallback (§03): narrow uses `>`/`?`/`v`; wide keeps Unicode dots.
  assert.equal(statusAscii('running'), '>');
  assert.equal(statusAscii('ready'), '+');
  assert.equal(statusAscii('reviewed'), 'v');
  assert.equal(statusAscii('awaiting-review'), '?');
  assert.equal(statusAscii('blocked'), '!');
  assert.equal(statusAscii('failed'), 'x');
  assert.equal(statusAscii('unknown'), '?');
  const narrow = viewText(toggleTreeOverlay(state), 70, NOW, 24);
  // At 70 cols the tree truncates the meta tail: the ASCII glyph+word still
  // leads the row (`> run1 running`, `? rev1 review`, `v fin1 done`).
  assert.match(narrow, /> run1 running/);
  assert.match(narrow, /\? rev1 review/);
  assert.match(narrow, /v fin1 done/);
  assert.doesNotMatch(narrow, /◐ run1/, 'tree rows use the ASCII running symbol at narrow width');
  const wide = viewText(state, 140, NOW, 40);
  assert.match(wide, /◐/);
  assert.doesNotMatch(wide, /> running/, 'no ASCII fallback at wide width');
});

test('MISSION CONTROL help/keymap consistency (R-I01): documented == acted-on, checked against TUI_KEYS', () => {
  // TUI_KEYS is the single documented surface: its shapes must match the
  // footer help line so a new binding cannot land without Help coverage.
  assert.deepEqual([...TUI_KEYS.filterList], ['f']);
  assert.deepEqual([...TUI_KEYS.search], ['/']);
  assert.deepEqual([...TUI_KEYS.views], ['1', '2', '3', '4', '5', '6', '7', '8']);
  assert.deepEqual([...TUI_KEYS.ctrlQuit], ['ctrl-c']);
  assert.deepEqual([...TUI_KEYS.ctrlPalette], ['ctrl-k']);
  assert.deepEqual([...TUI_KEYS.shiftTab], ['shift-tab']);
  assert.deepEqual([...TUI_KEYS.tabCycle], ['tab']);
  assert.deepEqual([...TUI_KEYS.pageUp], ['pageup']);
  assert.deepEqual([...TUI_KEYS.pageDown], ['pagedown']);
  // Every TUI_KEYS entry must be named in TUI_HELP_LINE (footer) — no drift.
  const helpLineText = helpLine();
  assert.match(helpLineText, /f filter list/);
  assert.match(helpLineText, /\/ global search/);
  assert.match(helpLineText, /Ctrl-K/);
  assert.match(helpLineText, /Ctrl-C/);
  assert.match(helpLineText, /Shift-Tab/);
  assert.match(helpLineText, /PageUp\/PageDown/);
  assert.match(helpLineText, /1–8/);
  // Every documented key is acted on by tuiActionForKey.
  const base = createTuiModel();
  assert.equal(tuiActionForKey('q', {}, base.focus, false).type, 'quit');
  assert.equal(tuiActionForKey('c', { ctrl: true }, base.focus, false).type, 'quit');
  assert.equal(tuiActionForKey('f', {}, base.focus, false).type, 'filter-open');
  assert.equal(tuiActionForKey('', { tab: true }, 'tasks', false, { layout: layoutForCols(120) }).type, 'tab-jump');
  assert.equal(tuiActionForKey('', { tab: true, shift: true }, 'tasks', false, { layout: layoutForCols(120), mcFocus: 'tasks' }).type, 'tab-jump', 'Shift-Tab cycles back');
  assert.equal(tuiActionForKey('k', { ctrl: true }, base.focus, false).type, 'palette');
  // h/l are inert and undocumented as scroll keys.
  assert.equal(tuiActionForKey('h', {}, base.focus, false).type, 'tree-group');
  assert.equal(tuiActionForKey('l', {}, base.focus, false).type, 'tree-group');
  assert.doesNotMatch(helpLineText, /hjkl/);
  assert.doesNotMatch(helpText(base), /hjkl/);
  // Existing bindings are unchanged (no removal/rebind by R-I01).
  assert.equal(tuiActionForKey('a', {}, base.focus, false).type, 'approve-request');
  assert.equal(tuiActionForKey('i', {}, base.focus, false).type, 'integrate-request');
  assert.equal(tuiActionForKey('r', {}, base.focus, false, { view: 'review' }).type, 'review-request');
  assert.equal(tuiActionForKey('R', {}, base.focus, false).type, 'retry-request');
  assert.equal(tuiActionForKey('p', {}, base.focus, false).type, 'pause-request');
  assert.equal(tuiActionForKey('t', {}, base.focus, false).type, 'theme-cycle');
  assert.equal(tuiActionForKey('/', {}, base.focus, false).type, 'search-open');
  assert.equal(tuiActionForKey(':', {}, base.focus, false).type, 'palette');
  assert.equal(tuiActionForKey('?', {}, base.focus, false).type, 'help-open');
});

test('MISSION CONTROL verified states only (R-I01): unknown quota/machine never fabricated', () => {
  const state = mcState();
  assert.equal(quotaLabel(null), '?');
  assert.equal(providerLabel({ id: 'local', healthy: null, quotaUsedPct: null }), 'local:? ?');
  assert.match(providerStripLine(state), /local:\? \?/);
  assert.equal(pctText(null), '—');
  assert.equal(sizeText(null), '—');
  assert.equal(durationText(null), '—');
  assert.equal(statusWord('mystery-state'), 'unknown');
  assert.equal(statusAscii('mystery-state'), '?');
});

test('human-readable event sentences and folded scheduler noise (scenarios: Event sentences, not JSON; Scheduler noise folds)', () => {
  // Item 2: short sentences with icons, never JSON in the panes.
  assert.equal(
    humanEventText({ id: 1, kind: 'transition', taskId: 'contrib', actor: 'scheduler', payload: { from: 'ready', to: 'leased', attempt: 1, owner: 'local/fake-runner' } }),
    '◐ contrib ready → leased, attempt 1 (scheduler)',
  );
  assert.equal(
    humanEventText({ id: 2, kind: 'review-queue', taskId: 'greet', payload: { verdict: 'pass' } }),
    '✓ greet reviewed (pass)',
  );
  assert.equal(
    humanEventText({ id: 3, kind: 'attempt-launched', taskId: 'greet', payload: { attempt: 1, pid: 121145 } }),
    '⟳ greet attempt 1 launched · pid 121145',
  );
  assert.equal(
    humanEventText({ id: 4, kind: 'attempt-exited', taskId: 'greet', payload: { attempt: 1, reason: 'completed' } }),
    '■ greet attempt 1 exited · completed',
  );
  // R-B07: a `transition-refused` carrying from/to keeps the pair; one
  // without them (protected-approval gate) renders only the reason — never
  // a fabricated `? → ?`.
  assert.equal(
    humanEventText({ id: 5, kind: 'transition-refused', taskId: 'run1', payload: { from: 'ready', to: 'ready', reason: 'cli-resume' } }),
    '✖ run1 transition refused · ready → ready (cli-resume)',
  );
  assert.equal(
    humanEventText({ id: 6, kind: 'transition-refused', taskId: 'fin1', payload: { reason: 'protected-approval-unavailable' } }),
    '✖ fin1 transition refused (protected-approval-unavailable)',
  );
  // R-N15: integration events show the short merge SHA and branches.
  assert.equal(
    humanEventText({ id: 7, kind: 'integration-recorded', taskId: 't1', payload: { mergeSha: 'abcdef1234567890', targetBranch: 'ai/integration', taskBranch: 'task/t1-x' } }),
    '✓ t1 integrated into ai/integration · abcdef1 · task/t1-x',
  );
  // Item 3: repeated capacity changes fold into one dimmed counter line;
  // the received total still counts every event.
  let state = createTuiModel();
  for (let i = 0; i < 5; i += 1) {
    state = appendEvents(state, [{
      id: i + 1, kind: 'concurrency-changed', actor: 'scheduler', createdAt: NOW - 300_000 + i * 1000,
      payload: { from: i % 2 === 0 ? 2 : 0, to: i % 2 === 0 ? 0 : 2, reasons: ['CPU load 8.21 on 8 CPUs (1.03 per CPU) is at or above 0.9; capped at 0 running attempt(s)'] },
    }], TUI_WINDOW, NOW);
  }
  assert.equal(state.lines.filter((l) => l.tone === 'muted').length, 1);
  assert.match(state.lines.find((l) => l.tone === 'muted')?.text ?? '', /scheduler: capacity [02]↔[02] · 5 changes · CPU load 8\.21 on 8 CPUs/);
  assert.equal(state.totalReceived, 5);
  // Task events keep their own sentences alongside the folded line.
  state = appendEvents(state, [{ id: 6, kind: 'transition', taskId: 'contrib', createdAt: NOW, payload: { from: 'draft', to: 'ready' } }], TUI_WINDOW, NOW);
  assert.match(state.lines[state.lines.length - 1]?.text ?? '', /contrib draft → ready/);
});

test('log pane prefers the selected task worker log (scenario: Log pane shows the selected task log)', () => {
  let state = selectTask(mcState(), 't1');
  state = appendEvents(state, [{ id: 1, kind: 'log', taskId: 't1', createdAt: NOW, payload: { line: 'stream line' } }], TUI_WINDOW, NOW);
  // Fallback only: with no worker log the events stream shows through.
  assert.match(logPaneLines(state, 10).map((l) => l.text).join('\n'), /stream line/);
  assert.equal(logTaskTitle(state), 'live log — t1');
  // The task's own worker log wins when present (item 6).
  state = setTaskLog(state, 't1', ['worker: compiling', 'worker: done']);
  assert.deepEqual(logPaneLines(state, 10).map((l) => l.text), ['worker: compiling', 'worker: done']);
  assert.match(viewText(state, 160, NOW), /worker: compiling/);
});

test('detail opens and closes (scenario: Task detail opens and closes)', () => {
  let state = selectTask(mcState(), 't2');
  state = openDetail(state, 't2');
  assert.equal(state.detailOpen, true);
  const text = viewText(state, 160, NOW);
  assert.match(text, /detail:/);
  assert.match(text, /task: t2/);
  assert.match(text, /status: awaiting-review/);
  state = closeDetail(state);
  assert.equal(state.detailOpen, false);
  assert.ok(!viewText(state, 160, NOW).includes('detail:'));
});
test('dashboard 404 marks fixtures (scenario: Dashboard 404 falls back to fixtures)', () => {
  let state = mcState();
  state = setDashboardUnavailable(state);
  assert.equal(state.dashboardUnavailable, true);
  assert.match(headerLine(state, NOW), /\(fixtures\)/);
  assert.match(viewText(state, 160, NOW), /\(fixtures\)/);
  assert.match(providerStripLine(setDashboardUnavailable({ ...state, providers: [] })), /dashboard-unavailable/);
});

test('appended events feed the ticker and stay bounded (scenario: Ticker tracks events per minute)', () => {
  let state = createTuiModel();
  state = appendEvents(state, [{ id: 1, kind: 'log', payload: { line: 'a' } }], TUI_WINDOW, NOW);
  assert.equal(state.eventTimes.length, 1);
  for (let i = 2; i <= 10_000; i += 1) {
    state = appendEvents(state, [{ id: i, kind: 'log', payload: { line: `l${i}` } }], TUI_WINDOW, NOW);
  }
  assert.equal(state.lines.length, TUI_WINDOW);
  assert.ok(state.eventTimes.length <= 10_000);
  assert.equal(state.totalReceived, 10_000);
});

// ---------------------------------------------------------------------------
// CORRECTION 2 (architect review of the real TUI at 160x45 against demo)
// ---------------------------------------------------------------------------

function twoProjectState() {
  let state = createTuiModel();
  state = setTasks(state, [
    { id: 'a1', status: 'awaiting-review', projectId: 'alpha', branch: 'feat/a1', attempt: 1, title: 'Alpha review' },
    { id: 'a2', status: 'ready', projectId: 'alpha', branch: null, attempt: 0, title: 'Alpha queued' },
    { id: 'b1', status: 'awaiting-review', projectId: 'beta', branch: 'feat/b1', attempt: 2, title: 'Beta review' },
    { id: 'b2', status: 'running', projectId: 'beta', branch: 'feat/b2', attempt: 1, title: 'Beta running' },
  ]);
  state = setConnection(state, 'connected');
  return state;
}

test('all-projects tree groups by project and the needs-you lane spans both (CORRECTION 2 item 1)', () => {
  const state = twoProjectState();
  const text = viewText(state, 160, NOW);
  // Both project headers appear (the bare `devweft tui` case); the tree
  // column carries them at line start (the frame joins columns with `│`).
  assert.match(text, /^alpha/m);
  assert.match(text, /^beta/m);
  // The needs-you lane holds the review tasks from BOTH projects.
  assert.match(text, /◆ needs you \(2\)/);
  const needIdx = text.indexOf('needs you');
  // The header carries the selected task's branch (feat/a1), so search the
  // lane from its heading onwards, not from the frame start.
  const a1Idx = text.indexOf('a1', needIdx);
  const b1Idx = text.indexOf('b1', needIdx);
  assert.ok(a1Idx > needIdx && b1Idx > needIdx, 'both review tasks appear after the lane heading');
  // Each needs-you row names its project.
  const laneLines = text.split('\n').slice(0, 12).join('\n');
  assert.match(laneLines, /alpha/);
  assert.match(laneLines, /beta/);
  // Both tasks appear; no "(no tasks)" dead end.
  assert.ok(!text.includes('(no tasks)'));
  assert.match(text, /a2/);
  assert.match(text, /b2/);
  // Header reads all projects (projectId null) rather than one project.
  assert.match(text, /all projects/);
});

test('setTasksForProject replaces only that project slice (CORRECTION 2 item 1)', () => {
  let state = twoProjectState();
  state = setTasksForProject(state, 'beta', [
    { id: 'b1', status: 'reviewed', projectId: 'beta', branch: 'feat/b1', attempt: 2 },
    { id: 'b3', status: 'ready', projectId: 'beta', branch: null, attempt: 0 },
  ]);
  assert.deepEqual(new Set(state.tasks.map((t) => t.id)), new Set(['a1', 'a2', 'b1', 'b3']));
  assert.equal(state.tasks.find((t) => t.id === 'b1')?.status, 'reviewed');
  assert.equal(state.tasks.find((t) => t.id === 'a1')?.projectId, 'alpha');
  // The lane now holds only alpha's review task.
  assert.deepEqual(needsYouTasks(state.tasks).map((t) => t.id), ['a1']);
});

test('unknown model and role are omitted from tree rows, never "? · ?" (CORRECTION 2 item 3)', () => {
  let state = createTuiModel();
  state = setTasks(state, [
    { id: 't1', status: 'ready', projectId: 'p1', branch: null, attempt: 0 },
  ]);
  const rows = treeRows(state, 80, NOW).map((r) => r.segs.map((s) => s.text).join(''));
  const joined = rows.join('\n');
  assert.ok(!joined.includes('? · ?'), joined);
  assert.match(joined, /attempt 0/);
  // With a launched attempt, the owner (model) shows in the row.
  state = appendEvents(state, [{
    id: 1, kind: 'attempt-launched', taskId: 't1', createdAt: NOW,
    payload: { attempt: 1, owner: 'omniroute/coding-free-fallback' },
  }], TUI_WINDOW, NOW);
  assert.equal(attemptOwnerFor(state, 't1'), 'omniroute/coding-free-fallback');
  const withOwner = treeRows(state, 80, NOW).map((r) => r.segs.map((s) => s.text).join('')).join('\n');
  assert.match(withOwner, /omniroute\/coding-free-fallback/);
});

test('truncation ends with an ellipsis measured by display width (CORRECTION 2 item 4)', () => {
  assert.equal(truncateToWidth('hello world', 20), 'hello world');
  assert.equal(truncateToWidth('hello world', 8), 'hello w…');
  assert.equal(displayWidth(truncateToWidth('hello world', 8)), 8);
  // CJK counts 2 per character (an odd budget leaves one column unused).
  const cjk = '你好世界你好世界'; // 8 chars, 16 columns
  const cut = truncateToWidth(cjk, 10);
  assert.equal(displayWidth(cut), 9);
  assert.ok(cut.endsWith('…'), cut);
  // Emoji counts 2 (an odd budget leaves one column unused).
  const emoji = '🚀🚀🚀🚀🚀🚀';
  const ecut = truncateToWidth(emoji, 8);
  assert.equal(displayWidth(ecut), 7); // 3 rockets (6) + ellipsis (1)
  assert.ok(ecut.endsWith('…'), ecut);
  // A long checkout path in the detail column is cut with the marker…
  let state = createTuiModel();
  state = setTasks(state, [{
    id: 't1', status: 'ready', projectId: 'demo', branch: 'task/t1-x', attempt: 0,
    checkoutPath: '/home/someone/very/deep/path/to/the/checkout/directory/for-this-task',
  }]);
  const frame = frameLines(state, 160, 45, NOW);
  const checkoutLine = frame.find((l) => l.includes('checkout')) ?? '';
  assert.ok(checkoutLine.includes('…') || displayWidth(checkoutLine) <= 160, checkoutLine);
  // …and no pane line ever exceeds its width (the exact-fit budget holds).
  for (const line of frame) assert.ok(displayWidth(line) <= 160, line);
  // Events/log panes truncate the same way.
  state = appendEvents(state, [{ id: 2, kind: 'log', createdAt: NOW, payload: { line: 'x'.repeat(300) } }], TUI_WINDOW, NOW);
  const events = eventRowsFor(state, 10, 40);
  for (const r of events) {
    const text = r.segs.map((s) => s.text).join('');
    assert.ok(displayWidth(text) <= 40, text);
  }
  const longEvent = events.map((r) => r.segs.map((s) => s.text).join('')).find((t) => t.includes('x')) ?? '';
  assert.ok(longEvent.endsWith('…'), longEvent.slice(-20));
});

test('wide and medium frames carry a pane divider (CORRECTION 2 item 5)', () => {
  const wide = frameLines(twoProjectState(), 160, 45, NOW);
  const wideDividers = wide.filter((l) => l.includes('│'));
  assert.ok(wideDividers.length > 0, 'wide frame draws the divider');
  // The divider column is consistent: every divider sits at the same column.
  const at = (l: string): number => l.indexOf('│');
  const cols = new Set(wideDividers.map(at));
  assert.ok(cols.size <= 2, `divider columns: ${[...cols].join(',')}`);
  // Medium (stacked) keeps the divider between tree and detail is not drawn
  // side-by-side, so assert wide only; medium still fits exactly.
  const medium = frameLines(twoProjectState(), 110, 35, NOW);
  for (const line of medium) assert.ok(displayWidth(line) <= 110, line);
  // The divider is a dim segment (tone lightens, never the only signal).
  const row = frameRows(twoProjectState(), 160, 45, NOW).find((r) => r.segs.some((s) => s.text.includes('│')));
  assert.ok(row !== undefined);
  const seg = row.segs.find((s) => s.text.includes('│'));
  assert.equal(seg?.tone, 'dim');
});

test('stream-open marks connected without any event (CORRECTION 3 item 1)', () => {
  let state = createTuiModel();
  assert.equal(state.connection, 'connecting');
  state = streamOpened(state);
  assert.equal(state.connection, 'connected', 'an open stream proves liveness before the first event');
  assert.equal(state.totalReceived, 0, 'received counting is unchanged by stream-open');
  assert.match(statusLine(state), /^connected · pane tasks · received 0 · last-event-id 0$/);
  // Idempotent, and never overwrites an explicit failure state.
  assert.equal(streamOpened(state), state);
  const dead = setConnection(state, 'unreachable');
  assert.equal(streamOpened(dead).connection, 'unreachable');
  assert.equal(streamOpened(setConnection(state, 'reconnecting')).connection, 'reconnecting');
});

test('unchanged task polls return the same state object (CORRECTION 3 item 2)', () => {
  const rows: TuiTaskRow[] = [
    { id: 't1', status: 'ready', projectId: 'p1', branch: 'b1', attempt: 0, title: 'One' },
    { id: 't2', status: 'running', projectId: 'p1', branch: 'b2', attempt: 1 },
  ];
  let state = streamOpened(setTasks(createTuiModel(), rows));
  // A poll returning row-equal rows (fresh objects) is a no-change tick:
  // same object back, selection kept.
  const again = setTasks(state, rows.map((r) => ({ ...r })));
  assert.equal(again, state, 'no-change setTasks must not repaint');
  assert.equal(again.selectedTaskId, 't1');
  // A changed poll lands the new row and keeps the selection by id.
  const grown = setTasks(state, [...rows, { id: 't3', status: 'ready', projectId: 'p1', branch: 'b3', attempt: 0 }]);
  assert.notEqual(grown, state);
  assert.equal(grown.selectedTaskId, 't1', 'selection stays on the same task id');
  assert.deepEqual(grown.tasks.map((t) => t.id), ['t1', 't2', 't3']);
  // tasksEqual is field-wise over the whole row shape.
  assert.equal(tasksEqual(rows, rows.map((r) => ({ ...r }))), true);
  assert.equal(tasksEqual(rows, [...rows].reverse()), false);
  assert.equal(tasksEqual(rows, [{ ...rows[0] as TuiTaskRow, status: 'failed' }, rows[1] as TuiTaskRow]), false);
  // Per-project no-change has the same identity guarantee.
  state = setTasksForProject(state, 'p1', rows);
  assert.equal(setTasksForProject(state, 'p1', rows.map((r) => ({ ...r }))), state);
  const sliced = setTasksForProject(state, 'p1', [rows[0] as TuiTaskRow]);
  assert.deepEqual(sliced.tasks.map((t) => t.id), ['t1']);
  assert.equal(sliced.selectedTaskId, 't1');
});

test('live log renders OpenCode JSON events as readable tagged lines (R-I02)', () => {
  const j = (o: object): string => JSON.stringify({ timestamp: 1, sessionID: 'ses_x', ...o });
  const state = setTaskLog(mcState(), 't1', [
    j({ type: 'step_start', part: {} }),
    j({ type: 'tool_use', part: { tool: 'read', state: { input: { filePath: 'src/a.ts' } } } }),
    j({ type: 'text', part: { text: 'All done' } }),
    'plain worker line',
  ]);
  assert.deepEqual(logPaneLines(state, 10).map((l) => l.text), ['[tool] read src/a.ts', '[agent] All done', 'plain worker line']);
  assert.ok(!viewText(state, 160, NOW).includes('"type"'));
});

test('task row is one line and admits the title only whole (R-I06 review correction 1)', () => {
  const state = setTasks(createTuiModel(), [{ id: 'par-div', status: 'awaiting-review', projectId: 'p1', branch: null, attempt: 1, title: 'x'.repeat(200), createdAt: NOW - 3_600_000 }]);
  const rows = treeRows(state, 60, NOW).map((r) => r.segs.map((s) => s.text).join(''));
  const row = rows.find((r) => r.includes('par-div')) ?? '';
  assert.ok(displayWidth(row) <= 60 && !row.includes('…') && row.includes('par-div') && row.includes('review') && row.includes('1h 0m'), row);
});

test('live log shows tool paths relative to the task checkout (R-H07)', () => {
  let state = createTuiModel();
  state = setProject(state, 'p1', 'demo');
  state = setTasks(state, [{ id: 't1', status: 'running', projectId: 'p1', branch: 'b', attempt: 1, checkoutPath: '/home/u/.devweft/checkouts/t1' }]);
  const tool = (name: string, path: string) => JSON.stringify({ type: 'tool_use', part: { tool: name, state: { input: { path } } } });
  state = setTaskLog(state, 't1', [tool('read', '/home/u/.devweft/checkouts/t1'), tool('write', '/home/u/.devweft/checkouts/t1/src/divide.js'), tool('read', '/home/u/.devweft/checkouts/t10/x.js')]);
  assert.deepEqual(logPaneLines(state, 10).map((l) => l.text), ['[tool] read .', '[tool] write src/divide.js', '[tool] read /home/u/.devweft/checkouts/t10/x.js']);
});

// R-I03: live dashboard data, next action, architect epoch.
const t = (id: string, status: string) => ({ id, status, projectId: 'p1', branch: null, attempt: 1 }) as unknown as Parameters<typeof setTasks>[1][number];

test('provider status copy is honest (R-I03)', () => {
  assert.equal(providerStatusText(true), 'signed in');
  assert.equal(providerStatusText(false), 'paused');
  assert.equal(providerStatusText(null), 'unknown');
});

test('next action derives from real counts in priority order (R-I03)', () => {
  const at = (...rows: Array<[string, string]>) => setTasks(createTuiModel(), rows.map(([i, st]) => t(i, st)));
  assert.equal(nextActionLine(at(['a', 'awaiting-review'], ['b', 'awaiting-review'], ['c', 'failed'])), 'Open 2 ready reviews');
  assert.equal(nextActionLine(at(['a', 'awaiting-review'])), 'Open 1 ready review');
  assert.equal(nextActionLine(at(['a', 'blocked'], ['b', 'running'])), 'Inspect 1 blocked/failed task');
  assert.equal(nextActionLine(at(['a', 'running'], ['b', 'leased'])), '2 workers running');
  assert.equal(nextActionLine(at(['a', 'ready'])), '1 task ready to start');
  assert.equal(nextActionLine(at(['a', 'integrated'])), 'Nothing needs you');
});

test('setDashboard records runs, architects and last update (R-I03)', () => {
  let s = createTuiModel();
  assert.equal(lastUpdateLabel(s, 10_000), '—');
  s = setDashboard(s, [], [{ id: 'omniroute', healthy: true, quotaUsedPct: null }, { id: 'x', healthy: null, quotaUsedPct: null }], {
    runs: { freeRuns: 4, paidRuns: 0, agentTimeMs: null, lastMs: null, avgMs: null },
    architects: [{ projectId: 'p1', holder: 'claude', epoch: 7, live: true }],
    nowMs: 8_000,
  });
  assert.equal(lastUpdateLabel(s, 10_000), '2s ago');
  const text = runsRows(s, 10_000).map(rowText).join('\n');
  assert.match(text, /free 4/);
  assert.match(text, /paid 0/);
  assert.doesNotMatch(text, /omniroute|x \? unknown|last update/, 'runsRows owns only free/paid/agent time after correction 2');
  const insp = inspectorRows(s, 34, 10_000).map(rowText).join('\n');
  assert.match(insp, /omniroute signed in · Reset --/);
  assert.match(insp, /x unknown · Reset --/);
  assert.match(insp, /LAST UPDATE\n2s ago/);
  assert.doesNotMatch(insp, /healthy|active/);
});

test('header shows epoch only for a live lease of the selected project (R-I03)', () => {
  let s = setDashboard(createTuiModel(), [], [], { architects: [{ projectId: 'p1', holder: 'claude', epoch: 7, live: true }, { projectId: 'p2', holder: 'codex', epoch: 3, live: false }] });
  s = { ...s, projectId: 'p1', projectName: 'alpha' };
  assert.equal(architectHeaderText(s, false), 'epoch 7');
  assert.match(rowText(headerRow(s, 140, 0)), /alpha Architect · epoch 7 · claude/);
  assert.equal(architectHeaderText({ ...s, projectId: 'p2' }, false), '');
  assert.equal(architectHeaderText({ ...s, projectId: 'p9' }, false), '');
  assert.doesNotMatch(rowText(headerRow({ ...s, projectId: 'p2' }, 140, 0)), /epoch/);
});

// project-files-and-overview task 4.1: the TUI consumes the shared server
// overview verbatim — KPI rows render the server values; without a
// payload (older controllers) no KPI line appears at all (honest absence).
test('overview KPIs render verbatim from the server payload (task 4.1)', () => {
  const payload = {
    projectId: null,
    reviewQueue: { count: 2, oldestAgeMs: 3_600_000 },
    firstPassRate: { passed: 3, decided: 4 },
    workerUtilisation: { active: 2, capacity: null },
    freeQuotaHeadroom: [{ accountId: 'acct-free', remaining: 40, unit: 'requests' }],
    integrations: { today: 1, trend: [{ day: '2026-12-15', count: 1 }] },
  };
  const { overview } = overviewKpiRowsFromDashboard({ agents: [], providers: [], taskCounts: {}, freeRuns: 0, paidRuns: 0, overview: payload });
  // Verbatim: every member passes through; the server's `projectId` is the
  // only field the TUI reading drops (it never renders it).
  assert.deepEqual(overview, {
    reviewQueue: payload.reviewQueue,
    firstPassRate: payload.firstPassRate,
    workerUtilisation: payload.workerUtilisation,
    freeQuotaHeadroom: payload.freeQuotaHeadroom,
    integrations: payload.integrations,
  });

  let s = setDashboard(createTuiModel(), [], [], { overview });
  s = setTasks(s, [{ id: 't1', status: 'awaiting-review', attempt: 1 } as never]);
  const line = frameLines(s, 200, 40, 0).join('\n');
  assert.match(line, /oldest review 1h 0m \(2 waiting\) · first-pass 3\/4 · workers 2 \(cap —\)/);
  assert.match(line, /free quota acct-free 40 requests/);
  assert.match(line, /integrated today 1/);

  // Unsourced KPIs read `—`, never a fabricated value.
  const { overview: sparse } = overviewKpiRowsFromDashboard({
    agents: [], providers: [], freeRuns: 0, paidRuns: 0,
    overview: {
      projectId: null, reviewQueue: null, firstPassRate: null,
      workerUtilisation: { active: 0, capacity: null },
      freeQuotaHeadroom: null, integrations: null,
    },
  });
  const line2 = frameLines(setDashboard(createTuiModel(), [], [], { overview: sparse }), 200, 40, 0).join('\n');
  assert.match(line2, /oldest review — · first-pass — · workers 0 \(cap —\)/);
  assert.match(line2, /free quota —/);
  assert.match(line2, /integrated today —/);
});

test('absent overview (older controller) renders no KPI line (task 4.1)', () => {
  assert.equal(overviewKpiRowsFromDashboard({ agents: [], providers: [] }).overview, null);
  assert.equal(overviewKpiRowsFromDashboard(null).overview, null);
  assert.equal(overviewKpiRowsFromDashboard('junk').overview, null);

  const s = setDashboardUnavailable(createTuiModel());
  const line = frameLines(s, 120, 28, 0).join('\n');
  assert.doesNotMatch(line, /oldest review|first-pass|integrated today/);
});

test('live log paths are relative even when the checkout path was not probed (R-H09)', () => {
  let state = createTuiModel();
  state = setProject(state, 'p1', 'demo');
  state = setTasks(state, [{ id: 't2', status: 'awaiting-review', projectId: 'p1', branch: 'b', attempt: 1 }]);
  const tool = (path: string) => JSON.stringify({ type: 'tool_use', part: { tool: 'read', state: { input: { path } } } });
  state = setTaskLog(state, 't2', [tool('/data/checkouts/p1/t2'), tool('/data/checkouts/p1/t2/a/b.js'), tool('/data/checkouts/p1/t20/c.js')]);
  assert.deepEqual(logPaneLines(state, 10).map((l) => l.text), ['[tool] read .', '[tool] read a/b.js', '[tool] read /data/checkouts/p1/t20/c.js']);
});

test('task next action is per-state (R-K12 F5)', () => {
  assert.equal(taskNextAction('ready'), 'waiting for an eligible runner');
  assert.equal(taskNextAction('awaiting-review'), 'review the diff, then approve or reject');
  assert.equal(taskNextAction('failed'), 'retry or inspect the log');
  assert.equal(taskNextAction('running'), 'worker running — follow the log');
  assert.equal(taskNextAction('integrated'), 'nothing to do');
  const s = setTasks(createTuiModel(), [t('a', 'failed'), t('b', 'ready'), t('c', 'ready')]);
  const text = detailColumnRows(s, 80, 20, 0).map(rowText).join('\n');
  assert.match(text, /next action .*retry or inspect the log/);
  assert.match(text, /queue .*Inspect 1 blocked\/failed task|queue .*2 tasks ready to start/);
});

test('header keeps the failed count at 100 columns (R-K12 F7)', () => {
  const rows: Array<[string, string]> = [['a', 'running'], ['b', 'awaiting-review'], ['c', 'integrated'], ['d', 'failed']];
  const s = { ...setTasks(createTuiModel(), rows.map(([i, st]) => t(i, st))), projectId: 'p1', projectName: 'a-fairly-long-project-name', architects: [{ projectId: 'p1', holder: 'claude', epoch: 7, live: true }] };
  for (const w of [100, 90, 80]) assert.match(rowText(headerRow(s, w, 0)), /✖1/, `width ${w}: compact failed counter survives`);
});

test('taskNextAction: checkpointed is stopped, not running (R-I04 review)', () => {
  assert.equal(taskNextAction('checkpointed'), 'stopped at a checkpoint — resume it');
  assert.equal(taskNextAction('draft'), 'waiting to be scheduled');
});

// ---------------------------------------------------------------------------
// R-I06 (tui-mission-control-guide): pure layout functions per DESIGN §08.
// Column allocation is computed over (cols, view, focusMode); no PTY needed.
// ---------------------------------------------------------------------------

function tuiGuideState() {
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
  ], { architects: [{ projectId: 'p1', holder: 'claude', epoch: 7, live: true }], nowMs: NOW });
  state = setConnection(state, 'connected');
  return state;
}

test('guide layout columns at widths 80/100/120/160 (scenario: Column widths are bounded)', () => {
  // ≥120: tree 28–36 + inspector 28–34; 80–119: tree only; <80: main only.
  for (const cols of [120, 140, 160, 200]) {
    const layout = layoutColumnsFor(cols, 'overview', false);
    assert.ok(layout.treeW >= 28 && layout.treeW <= 36, `${cols}: tree ${layout.treeW} in 28–36`);
    assert.ok(layout.inspectorW >= 28 && layout.inspectorW <= 34, `${cols}: inspector ${layout.inspectorW} in 28–34`);
    assert.ok(layout.mainW >= 20, `${cols}: main ${layout.mainW}`);
    assert.equal(layout.mode, 'wide');
    assert.equal(layout.treeVisible, true);
    assert.equal(layout.inspectorVisible, true);
  }
  for (const cols of [80, 100, 119]) {
    const layout = layoutColumnsFor(cols, 'overview', false);
    assert.equal(layout.mode, 'medium', `${cols} is medium`);
    assert.equal(layout.inspectorVisible, false, `${cols}: inspector hidden`);
    assert.equal(layout.inspectorW, 0);
    assert.ok(layout.treeW >= 28 && layout.treeW <= 36, `${cols}: tree ${layout.treeW}`);
    assert.equal(layout.treeVisible, true);
    assert.equal(layout.mainW, cols - layout.treeW - 1, `${cols}: tree + 1-col divider + main`);
  }
  for (const cols of [40, 70, 79]) {
    const layout = layoutColumnsFor(cols, 'overview', false, false);
    assert.equal(layout.mode, 'narrow', `${cols} is narrow`);
    assert.equal(layout.treeVisible, false, `${cols}: tree is an overlay below 80`);
    assert.equal(layout.mainW, cols, `${cols}: single view fills the width`);
    // The overlay opens the tree beside the main area for choice; at very
    // narrow widths (40 cols) a split cannot keep both ≥24/20 cols, so the
    // overlay takes the full width instead of inverting the columns.
    const open = layoutColumnsFor(cols, 'overview', false, true);
    assert.equal(open.treeVisible, true);
    assert.ok(open.treeW >= 24 && open.mainW >= 20, `${cols}: overlay keeps both readable (treeW ${open.treeW}, mainW ${open.mainW})`);
  }
  // Focus mode: wide hides the inspector; tree fills the width (§08). The
  // tree column keeps its bounded width; focus hides the inspector only.
  const focused = layoutColumnsFor(160, 'overview', true);
  assert.equal(focused.inspectorVisible, false);
  assert.equal(focused.inspectorW, 0);
  assert.ok(focused.treeW >= 28 && focused.treeW <= 36, 'focus mode keeps the bounded tree column');
  assert.equal(focused.mainW, 160 - focused.treeW - 1);
  // Tiny widths never invert the columns or drop below a legible main area.
  const tiny = layoutColumnsFor(30, 'overview', false, true);
  assert.ok(tiny.mainW >= 1 && tiny.treeW >= 1, 'tiny widths stay positive');
});

test('guide frames fit exactly at 80/100/120/160 and truncate without breaking alignment', () => {
  const state = tuiGuideState();
  for (const [cols, rows] of [[80, 24], [100, 30], [120, 30], [160, 48]] as const) {
    const frame = frameLines(state, cols, rows, NOW);
    assert.equal(frame.length, rows, `${cols}x${rows}: exact height`);
    for (const line of frame) assert.ok(displayWidth(line) <= cols, `${cols}x${rows}: line within width`);
    assert.match(frame[0] ?? '', /^DevWeft/, `${cols}: wordmark leads the header`);
    assert.ok(!frame[0]?.includes('D E V W E F T'), `${cols}: letter-spaced title removed`);
    assert.match(frame[frame.length - 1] ?? '', /received/, `${cols}: counter protected`);
  }
  // Pane boundaries: divider columns appear only where the layout shows them.
  const wide = frameRows(state, 160, 48, NOW);
  assert.ok(wide.some((r) => /│/.test(rowText(r))), 'wide shows column dividers');
  const medium = frameRows(state, 100, 30, NOW);
  assert.ok(medium.some((r) => /│/.test(rowText(r))), 'standard shows the tree|main divider');
  const narrow = frameRows(state, 70, 24, NOW);
  assert.ok(!narrow.some((r) => /tabs:/.test(rowText(r))), 'narrow has no pane tab bar (views are keys 1–8)');
});

test('guide tree overlay below 80 cols toggles with the documented key and preserves selection', () => {
  let state = tuiGuideState();
  assert.equal(TUI_TREE_OVERLAY_KEY, 'T');
  assert.equal(tuiActionForKey('T', {}, state.focus, false, {}).type, 'tree-toggle');
  state = toggleTreeOverlay(state);
  assert.equal(state.treeOverlayOpen, true);
  const open = viewText(state, 70, NOW, 24);
  assert.match(open, /run1/, 'overlay shows the tree');
  state = toggleTreeOverlay(state);
  assert.equal(state.treeOverlayOpen, false);
  const closed = viewText(state, 70, NOW, 24);
  assert.doesNotMatch(closed, /run1/, 'closed overlay hides the tree (single view)');
  // Selection is preserved across overlay open/close and resize.
  state = selectTask(state, 'rev1');
  state = toggleTreeOverlay(state);
  state = toggleTreeOverlay(state);
  assert.equal(state.selectedTaskId, 'rev1');
  const resized = viewText(state, 160, NOW, 48);
  assert.match(resized, /rev1/, 'selection survives the 70→160 resize');
});

test('guide resize preserves selection, view and scroll (scenario: Resize preserves selection)', () => {
  let state = tuiGuideState();
  state = setActiveView(state, 'tasks');
  state = selectTask(state, 'rev1');
  const at160 = frameRows(state, 160, 48, NOW).map(rowText).join('\n');
  assert.match(at160, /▸/, 'selected row marked at 160');
  const at100 = frameRows(state, 100, 30, NOW).map(rowText).join('\n');
  assert.match(at100, /▸/, 'selected row marked at 100');
  assert.equal(state.selectedTaskId, 'rev1');
  assert.equal(state.view, 'tasks');
});

test('guide view tab bar sits above the body only outside wide layout', () => {
  const state = tuiGuideState();
  const medium = viewText(state, 100, NOW, 30);
  assert.match(medium, /1 Ovw/, 'standard keeps the view bar');
  assert.match(medium, /8 Cfg/);
  const wide = viewText(state, 160, NOW, 48);
  // Wide shows no view tab bar row; the tree carries the VIEWS list with
  // the active view marked by `▸` (the active entry therefore reads
  // `▸ 1 Overview`, which is not the bare tab-bar entry).
  assert.ok(!wide.includes('\n1 Overview'), 'wide tree carries the VIEWS list instead');
  assert.match(wide, /▸ 1 Overview/, 'wide VIEWS list marks the active view');
  const narrow = viewText(state, 70, NOW, 24);
  assert.match(narrow, /1 Ovw/, 'narrow keeps the view bar');
});

test('inspector shows one section per fact in guide order (R-I06 review correction 2)', () => {
  const state = { ...mcState(), machine: { cpuPct: 42, load1: 3.4, memUsedPct: 55, memUsedMb: 8000, memTotalMb: 16384, swapPct: null, diskUsedPct: 71, diskFreeMb: 51200, diskTotalMb: 204800 } };
  const lines = inspectorRows(state, 31, NOW).map(rowText);
  const text = lines.join('\n');
  // Guide order, exactly once each: NEXT ACTION, PROVIDERS, RESOURCES, RUNS, LAST UPDATE.
  const order = ['NEXT ACTION', 'PROVIDERS', 'RESOURCES', 'RUNS', 'LAST UPDATE'];
  const idx = order.map((s) => lines.findIndex((l) => l.includes(s)));
  assert.ok(idx.every((i) => i >= 0), `every section present: ${JSON.stringify(lines)}`);
  assert.deepEqual([...idx].sort((a, b) => a - b), idx, 'sections in guide order');
  for (const s of order) assert.equal(lines.filter((l) => l.includes(s)).length, 1, `${s} appears once`);
  // No stale duplicate blocks from the old layout.
  assert.ok(!text.includes('machine'));
  assert.ok(!text.includes('runs'));
  assert.ok(!/last update\s+\d/.test(text.toLowerCase()), 'no second lower-case last-update line');
  // Resource values fit the column whole; sizes shortened ('18.5G' style).
  assert.ok(!text.includes('……'), 'no double ellipsis anywhere in the inspector');
  assert.match(text, /cpu/);
  assert.match(text, /42%/);
  assert.match(text, /mem\s+█+░+ 55%/);
  assert.doesNotMatch(text, /\/\s*16/);
  assert.doesNotMatch(text, /GB/);
  assert.match(text, /Temp --/, 'unknown temperature reads -- (spec: Unknown temperature)');
  assert.match(text, /omniroute signed in · Reset --/);
});

test('80-col header keeps all four counters and the full connection label (R-I06 review correction 3)', () => {
  let s = createTuiModel();
  s = setProject(s, 'p1', 'a-fairly-long-project-name');
  s = setTasks(s, [
    { id: 'a', status: 'running', projectId: 'p1', branch: 'b', attempt: 1 },
    { id: 'b', status: 'awaiting-review', projectId: 'p1', branch: 'b', attempt: 1 },
    { id: 'c', status: 'integrated', projectId: 'p1', branch: 'b', attempt: 1 },
    { id: 'd', status: 'failed', projectId: 'p1', branch: 'b', attempt: 1 },
  ]);
  s = setConnection(s, 'connected');
  const head = rowText(headerRow(s, 80, 0));
  for (const token of ['◐1', '◆1', '●1', '✖1']) assert.ok(head.includes(token), `counter ${token} present at 80 cols: ${JSON.stringify(head)}`);
  assert.ok(head.includes('● connected'), `full connection label at 80 cols: ${JSON.stringify(head)}`);
  assert.ok(!head.includes('v0.1.0'), 'version drops first at 80 cols');
  // Architect fix: a truncated project segment keeps a space before the connection pill.
  const longHead = rowText(headerRow(setProject(s, 'p1', 'an-extremely-long-project-name-that-cannot-fit'), 80, 0));
  assert.match(longHead, /\S ● connected/, `space before the pill: ${JSON.stringify(longHead)}`);
});

test('view bar fits 80 cols whole and hides the tree VIEWS list (R-I06 review correction 3)', () => {
  const state = mcState();
  const frame = frameLines(state, 80, 24, NOW);
  const bar = frame[1] ?? '';
  assert.ok(displayWidth(bar) <= 80, `view bar fits: ${JSON.stringify(bar)}`);
  assert.ok(!bar.includes('……'), 'no double ellipsis in the view bar');
  assert.ok(bar.includes('8'), 'all eight view entries visible whole');
  // When the view bar is shown, the tree does not duplicate the VIEWS list.
  assert.ok(!frame.join('\n').includes('\nVIEWS'), 'tree VIEWS list hidden when the view bar shows');
});

// ---------------------------------------------------------------------------
// R-N11: TUI functional-audit defect fixes (D-1 to D-9, D-11 to D-14).
// Audit evidence: docs/research/evidence/tui-functional-audit-2026-12-14/.
// ---------------------------------------------------------------------------

test('D-1: review view n/p move hunks and ]/[ move files; never steer/pause (scenario: Review n/p never steer or pause)', () => {
  const base = mcState();
  const review = setActiveView(base, 'review');
  assert.deepEqual(tuiActionForKey('n', {}, review.focus, false, { view: 'review', mcFocus: 'detail' }), { type: 'review-diff-nav', nav: 'next-hunk' });
  assert.deepEqual(tuiActionForKey('p', {}, review.focus, false, { view: 'review', mcFocus: 'detail' }), { type: 'review-diff-nav', nav: 'prev-hunk' });
  assert.deepEqual(tuiActionForKey(']', {}, review.focus, false, { view: 'review', mcFocus: 'detail' }), { type: 'review-diff-nav', nav: 'next-file' });
  assert.deepEqual(tuiActionForKey('[', {}, review.focus, false, { view: 'review', mcFocus: 'detail' }), { type: 'review-diff-nav', nav: 'prev-file' });
  // Every other view keeps the legacy meanings (one meaning per key per view).
  for (const view of TUI_VIEW_ORDER) {
    if (view === 'review') continue;
    assert.equal(tuiActionForKey('n', {}, base.focus, false, { view, mcFocus: 'detail' }).type, 'steer-request', `n in ${view} stays steer`);
    assert.notEqual(tuiActionForKey('p', {}, base.focus, false, { view, mcFocus: 'detail' }).type, 'review-diff-nav', `p in ${view} is not review nav`);
    assert.notEqual(tuiActionForKey(']', {}, base.focus, false, { view, mcFocus: 'detail' }).type, 'review-diff-nav', `] in ${view} is not review nav`);
  }
  // The selector the audit found dead now moves the selection.
  const withDiff = setReviewDiff(review, { taskId: 't2', files: [{ path: 'a.ts', hunks: [['h1'], ['h2']] }, { path: 'b.ts', hunks: [['h3']] }] });
  const moved = reviewDiffNav(withDiff, 'next-hunk');
  assert.equal(moved.reviewHunkIndex, 1);
  const file = reviewDiffNav(moved, 'next-file');
  assert.deepEqual([file.reviewFileIndex, file.reviewHunkIndex], [1, 0]);
});

test('D-1: review nav is inert while helpOpen (scenario: ]/[ move files only in Review)', () => {
  const base = mcState();
  assert.notEqual(tuiActionForKey('n', {}, base.focus, false, { view: 'review', helpOpen: true }).type, 'review-diff-nav');
  assert.notEqual(tuiActionForKey(']', {}, base.focus, false, { view: 'review', filtering: true }).type, 'review-diff-nav');
});

test('D-2: q and Esc close Help, never quit (scenario: q inside Help closes Help, never the app)', () => {
  const base = mcState();
  assert.deepEqual(tuiActionForKey('q', {}, base.focus, false, { helpOpen: true }), { type: 'help-close' });
  assert.deepEqual(tuiActionForKey('', { escape: true }, base.focus, false, { helpOpen: true }), { type: 'help-close' });
  assert.deepEqual(tuiActionForKey('', { escape: true }, base.focus, false, { detailOpen: true }), { type: 'detail-close' });
  assert.deepEqual(tuiActionForKey('q', {}, base.focus, false, { detailOpen: true }), { type: 'detail-close' });
  // Palette/filter keep q as ordinary text.
  assert.deepEqual(tuiActionForKey('q', {}, base.focus, false, { paletteOpen: true }), { type: 'palette-query', text: 'q' });
  const footer = footerRows({ ...base, helpOpen: true }, 'wide', 160).map(rowText).join(' ');
  assert.match(footer, /q close help/);
  assert.doesNotMatch(footer, /q quit/, 'help footer must not advertise quit');
});

test('D-3: armed confirmation footer shows only confirmation keys; other keys ask a hint (scenario: Armed confirmation lists only its keys)', () => {
  let s = mcState();
  const review = beginConfirmation(s, 't2', ['local'], { command: 'review', verdict: 'pass' });
  assert.equal(review.confirming?.command, 'review');
  const footer = footerRows(review, 'wide', 120).map(rowText).join(' ');
  assert.match(footer, /y confirm/);
  assert.match(footer, /p pass/);
  assert.match(footer, /f fail/);
  assert.match(footer, /Esc cancel/);
  assert.doesNotMatch(footer, /q quit/);
  assert.doesNotMatch(footer, /1–8 views/);
  assert.deepEqual(tuiActionForKey('R', {}, s.focus, true), { type: 'confirm-hint' });
  assert.deepEqual(tuiActionForKey('n', {}, s.focus, true), { type: 'confirm-hint' });
  // Non-review arms (approval pass on the awaiting-review task) keep
  // the same restricted footer without the p/f verdicts.
  const life = beginApproval(s, 't2', ['local']);
  const lifeFooter = footerRows(life, 'wide', 120).map(rowText).join(' ');
  assert.doesNotMatch(lifeFooter, /p pass/);
  assert.match(lifeFooter, /y confirm/);
  void s;
});

test('global search helpers (web-ui-consistency 4.3/5.2): grouped rows flatten, 501 groups never selectable, closing clears query', () => {
  let state = setSearchOpen(createTuiModel(), true);
  assert.equal(state.searchOpen, true);
  state = setSearchText(state, 'alpha');
  assert.equal(state.searchText, 'alpha');
  assert.equal(state.searchIndex, 0);
  state = setSearchGroups(state, [
    { kind: 'tasks', rows: [{ id: 'alpha-1', label: 'Alpha task', detail: 'draft' }], total: 1, status: 200 },
    { kind: 'files', rows: [], total: 0, status: 501, detail: 'file search is unavailable' },
    { kind: 'providers', rows: [{ id: 'acme', label: 'acme', detail: '' }], total: 1, status: 200 },
  ]);
  const flat = searchFlatRows(state);
  assert.deepEqual(flat.map((f) => f.row.id), ['alpha-1', 'acme'], '501 groups contribute no activatable rows');
  assert.equal(searchSelection(state)?.row.id, 'alpha-1');
  assert.equal(moveSearchSelection(state, 1).searchIndex, 1);
  assert.equal(moveSearchSelection(moveSearchSelection(state, 1), 1).searchIndex, 1, 'selection clamps at the last row');
  const closed = setSearchOpen(state, false);
  assert.equal(closed.searchOpen, false);
  assert.equal(closed.searchText, '');
  assert.deepEqual(closed.searchGroups, []);
});

test('search overlay marks truncated groups with the true count (opus fix 5)', () => {
  let state = setSearchOpen(createTuiModel(), true);
  state = setSearchText(state, 'alpha');
  state = setSearchGroups(state, [
    {
      kind: 'specs',
      rows: [
        { id: 's1', label: 's1', detail: '' },
        { id: 's2', label: 's2', detail: '' },
      ],
      total: 5,
      status: 200,
      truncated: true,
    },
    { kind: 'tasks', rows: [{ id: 't1', label: 't1', detail: '' }], total: 1, status: 200 },
  ]);
  const text = frameLines(state, 160, 40, NOW).join('\n');
  assert.match(text, /specs \(5\) \(more matches not shown\)/, 'true total + truncation marker (fix 5)');
  assert.match(text, /tasks \(1\)\n/, 'untruncated groups carry no marker');
  assert.ok(!text.includes('tasks (1) (more matches not shown)'));
});

test('tasks page helpers (web-ui-consistency 5.1): total drives the indicator and clamps turns', () => {
  const base = mcState();
  assert.equal(tasksPageLabel(base), 'Page 1', 'unknown total shows only the page number');
  const totalled = setTasksTotal(base, 87);
  assert.equal(tasksPageLabel(totalled), 'Page 1 of 4 · 87 items');
  const last = turnTasksPage(turnTasksPage(turnTasksPage(totalled, 1), 1), 1);
  assert.equal(last.tasksPage, 3);
  assert.equal(tasksPageLabel(last), 'Page 4 of 4 · 87 items');
  assert.equal(turnTasksPage(last, 1), last, 'turning past the last page is a no-op');
  assert.equal(turnTasksPage(totalled, -1), totalled, 'turning before the first page is a no-op');
  assert.equal(turnTasksPage(totalled, 0), totalled);
  const unknown = turnTasksPage(base, 1);
  assert.equal(unknown.tasksPage, 1, 'unknown total still turns (clamp at 0 only)');
  assert.equal(turnTasksPage(unknown, -5).tasksPage, 0);
});

test('D-4: focus-mode layout at 80x24 visibly removes the tree column (helper retained; f no longer bound to it)', () => {
  const base = mcState();
  const normal = frameLines(base, 80, 24, NOW).join('\n');
  const focused = frameLines({ ...base, focusMode: true }, 80, 24, NOW).join('\n');
  assert.doesNotMatch(focused, /PROJECT TREE/);
  assert.doesNotMatch(focused, /RESOURCES/, 'inspector column leaves the frame');
  assert.doesNotMatch(focused, /RUNS/);
  assert.notEqual(focused, normal);
  // Focus mode returns to the size-aware layout on toggle off.
  assert.equal(frameLines(toggleFocusMode({ ...base, focusMode: true }), 80, 24, NOW).join('\n'), normal);
});

test('D-5: focused pane title reads chosen, unfocused does not (tone mark, text-level)', () => {
  const base = mcState();
  const treeFocused = treeGroupRows({ ...base, mcFocus: 'tasks' }, 40, NOW);
  const treeTitle = treeFocused.find((r) => rowText(r).includes('PROJECT TREE'));
  assert.equal(treeTitle?.segs[0]?.tone, 'accent', 'tree title accent when tree focused');
  const treeMain = treeGroupRows({ ...base, mcFocus: 'detail' }, 40, NOW);
  assert.equal(treeMain.find((r) => rowText(r).includes('PROJECT TREE'))?.segs[0]?.tone, 'label', 'tree title plain when main focused');
  const main = mainViewRows({ ...base, mcFocus: 'detail' }, 80, 20, NOW);
  assert.equal(main[0]?.segs[0]?.tone, 'accent', 'main title accent when main focused');
  const mainTree = mainViewRows({ ...base, mcFocus: 'tasks' }, 80, 20, NOW);
  assert.equal(mainTree[0]?.segs[0]?.tone, 'label', 'main title plain when tree focused');
  const insp = inspectorRows({ ...base, mcFocus: 'detail' }, 40, NOW);
  assert.equal(insp[0]?.segs[0]?.tone, 'accent', 'inspector title accent when inspector focused');
  const inspOther = inspectorRows({ ...base, mcFocus: 'tasks' }, 40, NOW);
  assert.equal(inspOther[0]?.segs[0]?.tone, 'label', 'inspector title plain when tree focused');
});

test('D-6: TREE_OVERLAY_WIDE_HINT is stated plainly (scenario: T at wide width explains itself)', () => {
  assert.match(TREE_OVERLAY_WIDE_HINT, /tree already visible/);
  assert.match(TREE_OVERLAY_WIDE_HINT, /below 80 cols/);
});

test('D-7: parseReviewDiff splits files/hunks; none/empty yields no files (scenario: No recorded diff says why)', () => {
  const files = parseReviewDiff('diff --git a/x.ts b/x.ts\n--- a/x.ts\n+++ b/x.ts\n@@ -1 +1 @@\n-old\n+new\ndiff --git a/y.ts b/y.ts\n@@ -1 +1 @@\n-a\n+b', 'git');
  assert.equal(files.length, 2);
  assert.equal(files[0]?.path, 'x.ts');
  assert.deepEqual(files[0]?.hunks[0], ['@@ -1 +1 @@', '-old', '+new']);
  assert.equal(files[1]?.path, 'y.ts');
  assert.deepEqual(parseReviewDiff('', 'none'), []);
  assert.deepEqual(parseReviewDiff('   ', 'git'), []);
  const unmarked = parseReviewDiff('line one\nline two', 'checkpoint');
  assert.equal(unmarked.length, 1);
  assert.equal(unmarked[0]?.path, 'diff');
  assert.ok((unmarked[0]?.hunks.length ?? 0) > 0);
  // The Review pane labels the empty case instead of a bare placeholder.
  const review = setActiveView(mcState(), 'review');
  const empty = mainViewRows(setReviewDiff(review, { taskId: 't2', files: [] }), 80, 20, NOW).map(rowText).join('\n');
  assert.match(empty, /no diff recorded for this task/);
});

test('D-9: palette switch-project listed only with >=2 projects; picker switches and cancels (scenarios: Switch project picks a project; One project hides switch-project)', () => {
  let s = mcState();
  assert.ok(!paletteCandidates(s).includes('switch-project'), 'unseeded: hidden');
  s = setProjectChoices(s, ['p1']);
  assert.ok(!paletteCandidates(s).includes('switch-project'), 'one project: hidden');
  s = setProjectChoices(s, ['p1', 'p2']);
  assert.ok(paletteCandidates(s).includes('switch-project'), 'two projects: listed');
  const opened = setProjectPickerOpen(s, true);
  assert.equal(opened.projectPickerOpen, true);
  assert.equal(projectPickerSelection(opened), 'p1', 'picker opens on the current project');
  const moved = moveProjectPicker(opened, 1);
  assert.equal(projectPickerSelection(moved), 'p2');
  const chosen = chooseProjectPicker(moved);
  assert.equal(chosen.projectId, 'p2');
  assert.equal(chosen.projectPickerOpen, false);
  const cancelled = cancelProjectPicker(moved);
  assert.equal(cancelled.projectId, 'p1');
  assert.equal(cancelled.projectPickerOpen, false);
  // Picker keys are explicit model actions.
  assert.deepEqual(tuiActionForKey('j', {}, s.focus, false, { projectPickerOpen: true }), { type: 'none' }, 'letters inert in picker');
  assert.deepEqual(tuiActionForKey('', { downArrow: true }, s.focus, false, { projectPickerOpen: true }), { type: 'project-pick-move', delta: 1 });
  assert.deepEqual(tuiActionForKey('', { escape: true }, s.focus, false, { projectPickerOpen: true }), { type: 'project-pick-cancel' });
});

test('D-11: long id stays whole; title truncates first (scenario: Long id stays whole)', () => {
  const longId = 't-7f3a9c2e1b4d6a8f0e2c5b7a9d3e6f01';
  const task = { id: longId, status: 'running', projectId: 'p1', branch: 'b', attempt: 1, title: 'A very long descriptive title that cannot fit in a narrow pane at all' };
  const row = taskBoardRow(task, true, NOW, 80);
  assert.ok(row.includes(longId), 'id whole');
  assert.ok(displayWidth(row) <= 80, `row fits: ${row.length}`);
  assert.ok(!row.includes('cannot fit in a narrow pane at all'), 'title truncated');
});

test('D-12: footer at 120 keeps whole hints and q quit (scenario: 120-col footer drops whole hints)', () => {
  const s = mcState();
  const rows = footerRows(s, 'wide', 120).map(rowText);
  for (const row of rows) {
    assert.ok(!row.endsWith('…'), `no clipped hint: ${row}`);
    assert.ok(displayWidth(row) <= 120, `row fits: ${row}`);
  }
  const joined = rows.join(' ');
  assert.match(joined, /q quit/);
  assert.match(joined, /received \d+/);
  // Any visible hint is a complete `key word` pair.
  assert.ok(!/· [^ ]…/.test(joined), 'no mid-word clip marker');
});

test('D-13/D-14: provider placeholder carries its reason; header keeps short labels at 120 (scenarios: No reading yet is labelled; 120 columns keep short labels)', () => {
  const s = mcState();
  const emptyProviders = { ...s, providers: [] };
  const provView = mainViewRows(setActiveView(emptyProviders, 'providers'), 80, 20, NOW).map(rowText).join('\n');
  assert.match(provView, /-- no reading yet/);
  const insp = inspectorRows({ ...s, providers: [] }, 40, NOW).map(rowText).join('\n');
  assert.match(insp, /-- no reading yet/);
  const short = headerCountSegsShort(s).map((seg) => seg.text).join('');
  assert.match(short, /run/);
  assert.match(short, /rev/);
  assert.match(short, /done/);
  assert.match(short, /fail/);
  const head = rowText(headerRow(s, 120, NOW));
  assert.match(head, /◐|run/);
});

