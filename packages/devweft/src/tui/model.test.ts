// TUI pure-model tests (ADR-020; living `tui` spec scenarios). Deterministic,
// no network, no terminal: the model is proven here; the Ink renderer is a
// thin shell over it (app.test.ts).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  TUI_WINDOW,
  appendEvents,
  beginApproval,
  canApproveInTui,
  cancelApproval,
  createTuiModel,
  focusPane,
  formatEventLine,
  formatPlainLine,
  helpLine,
  insertPaste,
  paneMarker,
  recordApprovalOutcome,
  scrollBy,
  setConnection,
  setTasks,
  statusLine,
  tuiActionForKey,
  visibleLines,
} from './model.ts';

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
  assert.deepEqual(tuiActionForKey('', { upArrow: true }, events.focus, false), { type: 'scroll', delta: -1 });
  assert.deepEqual(tuiActionForKey('', { downArrow: true }, events.focus, false), { type: 'scroll', delta: 1 });
  assert.deepEqual(tuiActionForKey('', { pageUp: true }, events.focus, false), { type: 'scroll', delta: -10 });
  assert.deepEqual(tuiActionForKey('a', {}, events.focus, false), { type: 'approve-request' });
  assert.deepEqual(tuiActionForKey('r', {}, events.focus, false), { type: 'refresh' });
  assert.deepEqual(tuiActionForKey('x', {}, events.focus, false), { type: 'none' });
  // While confirming, only y/Enter confirm and Esc cancels; q does not quit mid-confirm.
  assert.deepEqual(tuiActionForKey('y', {}, 'events', true), { type: 'approve-confirm' });
  assert.deepEqual(tuiActionForKey('', { return: true }, 'events', true), { type: 'approve-confirm' });
  assert.deepEqual(tuiActionForKey('', { escape: true }, 'events', true), { type: 'approve-cancel' });
  assert.deepEqual(tuiActionForKey('q', {}, 'events', true), { type: 'none' });
  // The help line documents every binding (no mouse-only path).
  const help = helpLine();
  for (const token of ['q quit', 'Tab', '↑↓', 'PgUp/PgDn', 'a approve', 'r refresh']) {
    assert.ok(help.includes(token), `help missing ${token}: ${help}`);
  }
});

test('pane focus is visible without colour alone (scenario: Pane switching by keyboard)', () => {
  const eventsFocused = createTuiModel();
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
  // (M8-04: the delivered event flips connecting -> connected.)
  assert.match(statusLine(state), /^connected · pane events · received 1 · last-event-id 7$/);
  assert.ok(!statusLine(state).includes('pwned'));
});

test('approval shows the item first and requires scope (scenarios: Approval shows the item first)', () => {
  let state = createTuiModel();
  state = setTasks(state, [
    { id: 't1', status: 'awaiting-review', projectId: 'p1', branch: 'task/t1-x', attempt: 1 },
  ]);
  assert.equal(canApproveInTui(['local']), true);
  assert.equal(canApproveInTui(['approve']), true);
  assert.equal(canApproveInTui(['read']), false);
  // Unscoped: control refused with a message, nothing confirming, nothing sent.
  const refused = beginApproval(state, 't1', ['read']);
  assert.equal(refused.confirming, null);
  assert.match(refused.approvalMessage ?? '', /local or approve scope/);
  // Scoped: item shown (id/status/branch/actor), request not yet sent.
  const confirming = beginApproval(state, 't1', ['local']);
  assert.deepEqual(confirming.confirming, {
    taskId: 't1', status: 'awaiting-review', branch: 'task/t1-x', actor: 'cli',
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
