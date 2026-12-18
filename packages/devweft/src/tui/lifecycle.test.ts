// R-N08 TUI lifecycle keys (tui-lifecycle-keys, DW-010/DW-022; ADR-020,
// ADR-041): the pure lifecycle matrix mirrors the Web UI `taskActions`
// (packages/web/src/tasks-model.ts) status-for-status; key mapping is
// status-contextual so existing bindings are never rebound; every
// lifecycle action arms a y/N confirmation (Esc cancels out) and
// request-changes requires a non-empty note.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  TUI_HELP_LINE,
  TUI_KEYS,
  beginLifecycle,
  beginLifecycleNote,
  cancelLifecycle,
  cancelLifecycleNote,
  createTuiModel,
  footerRows,
  frameRows,
  helpText,
  lifecycleActionsFor,
  lifecyclePromptText,
  recordLifecycleOutcome,
  rowText,
  selectedTask,
  setLifecycleNoteText,
  setTasks,
  submitLifecycleNote,
  tuiActionForKey,
  type TuiModelState,
  type TuiTaskRow,
} from './model.ts';

const LOCAL = ['local'];

function task(id: string, status: string, attempt = 0): TuiTaskRow {
  return { id, status, projectId: 'p1', branch: `task/${id}`, attempt };
}

function stateWith(tasks: readonly TuiTaskRow[], _selectedId?: string): TuiModelState {
  return setTasks(createTuiModel(), tasks);
}

test('lifecycleActionsFor matrix matches the Web UI taskActions for every status', () => {
  const acts = (status: string, opts?: { attempt?: number }) =>
    lifecycleActionsFor(status, LOCAL, opts).map((a) => a.action);
  assert.deepEqual(acts('draft'), ['edit', 'cancel', 'delete']);
  assert.deepEqual(acts('ready'), ['hold', 'edit', 'cancel']);
  assert.deepEqual(acts('blocked'), ['release-hold', 'edit', 'cancel']);
  assert.deepEqual(acts('checkpointed'), ['cancel', 'resume']);
  assert.deepEqual(acts('retryable'), ['retry', 'cancel']);
  assert.deepEqual(acts('leased'), ['pause', 'cancel']);
  assert.deepEqual(acts('running'), ['pause', 'cancel']);
  assert.deepEqual(acts('awaiting-review'), ['request-changes']);
  assert.deepEqual(acts('failed'), ['retry']);
  assert.deepEqual(acts('rejected'), ['retry']);
  assert.deepEqual(acts('cancelled'), ['retry', 'delete']);
  assert.deepEqual(acts('approved-merge'), []);
  assert.deepEqual(acts('reviewed'), []);
  assert.deepEqual(acts('integrated'), []);
  assert.deepEqual(acts('done'), []);
  // Attempt gate mirrors the web matrix.
  assert.ok(!acts('draft', { attempt: 1 }).includes('delete'));
  assert.ok(!acts('cancelled', { attempt: 2 }).includes('delete'));
});

test('lifecycleActionsFor without local scope disables every action with the reason', () => {
  for (const status of ['draft', 'ready', 'blocked', 'running', 'failed']) {
    const actions = lifecycleActionsFor(status, ['read']);
    assert.ok(actions.length > 0, `${status} has actions`);
    for (const a of actions) {
      assert.equal(a.disabled, true, `${status}/${a.action} disabled`);
      assert.equal(a.disabledReason, 'Needs local access');
    }
  }
  for (const a of lifecycleActionsFor('draft', LOCAL)) assert.equal(a.disabled, undefined);
});

test('c arms cancel only on statuses that offer it, and Esc cancels out', () => {
  const running = stateWith([task('t1', 'running')]);
  const action = tuiActionForKey('c', {}, running.focus, false, { mcFocus: 'tasks', view: 'tasks', layout: undefined, selectedStatus: 'running' });
  assert.equal(action.type, 'lifecycle-request');
  if (action.type === 'lifecycle-request') assert.equal(action.action, 'cancel');

  const armed = beginLifecycle(running, 't1', 'cancel', LOCAL);
  assert.equal(armed.lifecycleConfirm?.action, 'cancel');
  assert.equal(armed.lifecycleConfirm?.taskId, 't1');
  assert.match(armed.lifecycleConfirm?.confirmText ?? '', /worker is stopped/);
  assert.equal(armed.lifecycleConfirm?.label, 'Cancel task');
  const cancelled = cancelLifecycle(armed);
  assert.equal(cancelled.lifecycleConfirm, null);

  // Integrated offers no lifecycle action: c is inert, nothing armed.
  const done = stateWith([task('t9', 'integrated')]);
  assert.equal(tuiActionForKey('c', {}, done.focus, false, { mcFocus: 'tasks' }).type, 'none');
  const refused = beginLifecycle(done, 't9', 'cancel', LOCAL);
  assert.equal(refused.lifecycleConfirm, null);
  assert.match(refused.approvalMessage ?? '', /no lifecycle action/i);
});

test('invalid lifecycle keys send nothing for the status', () => {
  const suspended = stateWith([task('t1', 'checkpointed')]);
  // x (request changes) is not offered on checkpointed; c is.
  assert.equal(tuiActionForKey('x', {}, suspended.focus, false, { mcFocus: 'tasks', selectedStatus: 'checkpointed' }).type, 'none');
  assert.equal(tuiActionForKey('c', {}, suspended.focus, false, { mcFocus: 'tasks', selectedStatus: 'checkpointed' }).type, 'lifecycle-request');
});

test('r is review only; retry is R only (one key, one meaning)', () => {
  const failed = stateWith([task('t1', 'failed')]);
  // `r` never retries — review is its only meaning (navigation fallback here).
  const rAction = tuiActionForKey('r', {}, failed.focus, false, { mcFocus: 'tasks', view: 'tasks', reviewEligible: false, selectedStatus: 'failed' });
  assert.equal(rAction.type, 'review-open');

  const awaiting = stateWith([task('t2', 'awaiting-review')]);
  const reviewAction = tuiActionForKey('r', {}, awaiting.focus, false, { mcFocus: 'tasks', view: 'review', reviewEligible: true });
  assert.equal(reviewAction.type, 'review-request');

  // The tasks keymap that drives this needs the selected task status.
  const viaHelper = tuiActionForKey('R', {}, failed.focus, false, { mcFocus: 'tasks', selectedStatus: 'failed' });
  assert.equal(viaHelper.type, 'lifecycle-request');
  if (viaHelper.type === 'lifecycle-request') assert.equal(viaHelper.action, 'retry');
});

test('p pauses leased/running and resumes checkpointed, confirming first', () => {
  const running = stateWith([task('t1', 'running')]);
  const pause = tuiActionForKey('p', {}, running.focus, false, { mcFocus: 'tasks', selectedStatus: 'running' });
  assert.equal(pause.type, 'lifecycle-request');
  if (pause.type === 'lifecycle-request') assert.equal(pause.action, 'pause');

  const checkpointed = stateWith([task('t2', 'checkpointed')]);
  const resume = tuiActionForKey('p', {}, checkpointed.focus, false, { mcFocus: 'tasks', selectedStatus: 'checkpointed' });
  assert.equal(resume.type, 'lifecycle-request');
  if (resume.type === 'lifecycle-request') assert.equal(resume.action, 'resume');

  const armed = beginLifecycle(running, 't1', 'pause', LOCAL);
  assert.equal(armed.lifecycleConfirm?.action, 'pause');
});

test('h arms hold/release-hold on the tasks board; l still expands', () => {
  const ready = stateWith([task('t1', 'ready')]);
  const hold = tuiActionForKey('h', {}, ready.focus, false, { mcFocus: 'tasks', selectedStatus: 'ready' });
  assert.equal(hold.type, 'lifecycle-request');
  if (hold.type === 'lifecycle-request') assert.equal(hold.action, 'hold');

  const blocked = stateWith([task('t2', 'blocked')]);
  const release = tuiActionForKey('h', {}, blocked.focus, false, { mcFocus: 'tasks', selectedStatus: 'blocked' });
  assert.equal(release.type, 'lifecycle-request');
  if (release.type === 'lifecycle-request') assert.equal(release.action, 'release-hold');

  // Agents view keeps the tree-group meaning of h/l.
  assert.equal(tuiActionForKey('h', {}, ready.focus, false, { mcFocus: 'tasks', view: 'agents', selectedStatus: 'ready' }).type, 'tree-group');
  assert.equal(tuiActionForKey('l', {}, ready.focus, false, { mcFocus: 'tasks', selectedStatus: 'ready' }).type, 'tree-group');
});

test('x opens the required-note prompt; empty submit refuses locally; Esc cancels out', () => {
  const awaiting = stateWith([task('t1', 'awaiting-review')]);
  const action = tuiActionForKey('x', {}, awaiting.focus, false, { mcFocus: 'tasks', selectedStatus: 'awaiting-review' });
  assert.equal(action.type, 'lifecycle-note-request');

  const opened = beginLifecycleNote(awaiting, 't1', LOCAL);
  assert.deepEqual(opened.lifecycleNote, { taskId: 't1', action: 'request-changes', text: '' });
  assert.match(lifecyclePromptText(opened), /request changes/i);

  // Empty / whitespace note: refused locally, nothing armed.
  const empty = submitLifecycleNote(opened);
  assert.equal(empty.send, null);
  assert.equal(empty.state.lifecycleConfirm, null);
  assert.match(empty.state.approvalMessage ?? '', /note/i);

  const spaced = submitLifecycleNote(setLifecycleNoteText(opened, '   '));
  assert.equal(spaced.send, null);

  const filled = submitLifecycleNote(setLifecycleNoteText(opened, 'please fix the tests'));
  assert.deepEqual(filled.send, { taskId: 't1', action: 'request-changes', note: 'please fix the tests' });
  assert.equal(filled.state.lifecycleConfirm?.action, 'request-changes');
  assert.equal(filled.state.lifecycleNote, null);

  const cancelled = cancelLifecycleNote(setLifecycleNoteText(opened, 'draft'));
  assert.equal(cancelled.lifecycleNote, null);
  assert.equal(cancelled.lifecycleConfirm, null);
});

test('lifecycle actions require local scope', () => {
  const running = stateWith([task('t1', 'running')]);
  const refused = beginLifecycle(running, 't1', 'cancel', ['read']);
  assert.equal(refused.lifecycleConfirm, null);
  assert.match(refused.approvalMessage ?? '', /local/i);
  const keyed = tuiActionForKey('c', {}, running.focus, false, { mcFocus: 'tasks', selectedStatus: 'running' });
  assert.equal(keyed.type, 'lifecycle-request');
});

test('recordLifecycleOutcome renders refusals verbatim and clears confirmation', () => {
  const armed = beginLifecycle(stateWith([task('t1', 'running')]), 't1', 'cancel', LOCAL);
  const refused = recordLifecycleOutcome(armed, '409: task t1 changed state; reload');
  assert.equal(refused.lifecycleConfirm, null);
  assert.equal(refused.approvalMessage, '409: task t1 changed state; reload');
  const ok = recordLifecycleOutcome(armed, null);
  assert.equal(ok.lifecycleConfirm, null);
  assert.equal(ok.approvalMessage, null);
});

test('footer strip shows only valid lifecycle actions for the selected task', () => {
  // Review J: at 120 cols the single core hint row wins the space; the
  // lifecycle hints are drop-eligible and at 120 they give way (they stay
  // reachable through the `?` help overlay and the `:` palette).
  const ready = stateWith([task('t1', 'ready')]);
  const readyLine = footerRows(ready, 'wide', 120).map(rowText).join(' ');
  assert.match(readyLine, /q quit/, 'core row survives at 120 (review J)');
  assert.doesNotMatch(readyLine, /x request/, 'no request-changes when not awaiting review');
  assert.doesNotMatch(readyLine, /r retry/);

  // At section-candidate width the lifecycle hints ride when they fit.
  const lifecycleAt = (st: TuiModelState): string => footerRows(st, 'wide', 160).map(rowText).join(' ');
  assert.match(lifecycleAt(ready), /c cancel/, 'ready task offers cancel at 160');
  assert.match(lifecycleAt(ready), /h hold/, 'ready task offers hold at 160');

  const awaiting = stateWith([task('t2', 'awaiting-review')]);
  const awaitingLine = lifecycleAt(awaiting);
  assert.match(awaitingLine, /x request changes/, 'awaiting-review offers request-changes at 160');
  assert.doesNotMatch(awaitingLine, /c cancel/);

  const failed = stateWith([task('t3', 'failed')]);
  const failedLine = lifecycleAt(failed);
  assert.match(failedLine, /R retry/);
  assert.doesNotMatch(failedLine, /r retry/);
  assert.doesNotMatch(failedLine, /x request/);
});

test('strip lists no key letter twice, for every status', () => {
  const seen = (line: string, token: string) => line.split(token).length - 1;
  for (const status of ['draft', 'ready', 'blocked', 'checkpointed', 'retryable', 'leased', 'running', 'awaiting-review', 'failed', 'rejected', 'cancelled', 'integrated']) {
    const line = footerRows(stateWith([task('t1', status)]), 'wide', 120).map(rowText).join(' ');
    for (const token of ['r review', 'R retry', 'p pause', 'p resume', 'c cancel', 'h hold', 'x request changes']) {
      assert.ok(seen(line, token) <= 1, `${status}: '${token}' appears ${seen(line, token)}x in: ${line}`);
    }
    // One key, one meaning: `r` is review only, retry is `R` only.
    assert.doesNotMatch(line, /r retry/, `${status} must not offer r-retry`);
    assert.doesNotMatch(line, /R review/, `${status} must not offer R-review`);
  }
});

test('frame shows the lifecycle confirm prompt and stays inside 120x30', () => {
  const armed = beginLifecycle(stateWith([task('t1', 'running')]), 't1', 'cancel', LOCAL);
  const rows = frameRows(armed, 120, 30, Date.now());
  assert.equal(rows.length <= 30, true);
  const text = rows.map(rowText).join('\n');
  assert.match(text, /Cancel/);
  assert.match(text, /y confirm/);
  for (const row of rows) assert.ok(rowText(row).length <= 120);
});

test('help and keymap document the lifecycle bindings', () => {
  assert.deepEqual(TUI_KEYS.cancel, ['c']);
  assert.deepEqual(TUI_KEYS.hold, ['h']);
  assert.deepEqual(TUI_KEYS.requestChanges, ['x']);
  assert.match(TUI_HELP_LINE, /c cancel/);
  assert.match(TUI_HELP_LINE, /x request changes/);
  const help = helpText(stateWith([task('t1', 'ready')]));
  assert.match(help, /c\s+cancel/i);
  assert.match(help, /x\s+request changes/i);
  // Existing bindings are not rebound: R retry and p pause stay documented.
  assert.match(help, /R\s+retry/);
});

test('selectedTask resolves the board selection', () => {
  const s = stateWith([task('t1', 'ready'), task('t2', 'failed')]);
  assert.equal(selectedTask(s)?.id, 't1');
});
