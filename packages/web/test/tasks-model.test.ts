// Tasks table model (M9-01 correction 1): state filter chips with
// counts, search over id/title/objective, and honest display fields.
// The task API carries no model/role yet — those read as unknown.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  STANDALONE_WARNING,
  filterTasks,
  loadTasks,
  modelFromEvents,
  normalizeStateFilter,
  resumeBody,
  stateFacets,
  taskActions,
  taskAgeSource,
  taskAttemptLabel,
  taskChangeLabel,
  taskIsStandalone,
  taskModel,
  taskRole,
  taskTimeline,
  taskTitle,
  tasksEmptyCopy,
} from '../src/tasks-model.ts';
import type { StoredEventView, TaskSummary } from '../src/api.ts';

const NOW = Date.parse('2026-12-11T12:00:00Z');

test('taskActions: a task blocked by checks offers Resume task in place of Release hold', () => {
  const actions = taskActions('blocked', ['local'], { blockedReason: 'checks-failed' });
  assert.deepEqual(actions[0], {
    action: 'resume',
    label: 'Resume task',
    optionalNote: true,
    confirmText: 'Resume this task? The same task runs again on its existing work, with a fresh count of check failures.',
  });
  assert.deepEqual(actions.map((a) => a.action), ['resume', 'edit', 'cancel']);
});

test('taskActions: without local scope a task blocked by checks offers no resume', () => {
  const actions = taskActions('blocked', ['read'], { blockedReason: 'checks-failed' });
  assert.deepEqual(actions.map((a) => a.action), ['edit', 'cancel']);
  assert.ok(actions.every((a) => a.disabled === true));
});

test('taskActions: other block reasons and other states are unchanged', () => {
  for (const blockedReason of [undefined, null, 'owner-hold', 'dependency']) {
    assert.equal(taskActions('blocked', ['local'], { blockedReason })[0]?.action, 'release-hold');
  }
  assert.deepEqual(taskActions('checkpointed', ['local'], { blockedReason: 'checks-failed' }), taskActions('checkpointed', ['local']));
});

test('resumeBody: sends a trimmed note only when it has text', () => {
  assert.deepEqual(resumeBody('  use the fixture \n'), { command: 'resume', note: 'use the fixture' });
  assert.deepEqual(resumeBody('   '), { command: 'resume' });
  assert.deepEqual(resumeBody(), { command: 'resume' });
});

const tasks: TaskSummary[] = [
  { id: 't-1', projectId: 'p', status: 'running', title: 'Wire the CLI', objective: 'add commands', attempt: 2, updatedAt: NOW - 12 * 60_000 },
  { id: 't-2', projectId: 'p', status: 'awaiting-review', title: 'Key vault', attempt: 1, createdAt: NOW - 3600_000 },
  { id: 't-3', projectId: 'p', status: 'running', objective: 'Objective-only task', attempt: 0 },
  { id: 't-4', projectId: 'p', status: 'done', title: 'Ship it', attempt: 3 },
];

test('state facets carry counts, most populous first, with human labels', () => {
  const facets = stateFacets(tasks);
  assert.deepEqual(facets.map((f) => [f.state, f.label, f.count]), [
    ['running', 'Running', 2],
    ['awaiting-review', 'Awaiting review', 1],
    ['done', 'Done', 1],
  ]);
});

test('the all filter keeps every task', () => {
  assert.equal(filterTasks(tasks, 'all', '').length, 4);
});

test('a state filter keeps only that state', () => {
  assert.deepEqual(filterTasks(tasks, 'running', '').map((t) => t.id), ['t-1', 't-3']);
});

test('search matches id, title, objective, status, case-insensitively', () => {
  assert.deepEqual(filterTasks(tasks, 'all', 'VAULT').map((t) => t.id), ['t-2']);
  assert.deepEqual(filterTasks(tasks, 'all', 'objective-only').map((t) => t.id), ['t-3']);
  assert.deepEqual(filterTasks(tasks, 'all', 't-4').map((t) => t.id), ['t-4']);
  assert.deepEqual(filterTasks(tasks, 'all', 'running').map((t) => t.id), ['t-1', 't-3']);
});

test('state filter and search compose', () => {
  assert.deepEqual(filterTasks(tasks, 'running', 'cli').map((t) => t.id), ['t-1']);
  assert.deepEqual(filterTasks(tasks, 'done', 'cli'), []);
});

test('no match returns an empty list (the view shows its empty state)', () => {
  assert.deepEqual(filterTasks(tasks, 'all', 'zzz-nothing'), []);
});

test('normalizeStateFilter keeps a board state verbatim; blank means all (M10-05 correction: view in Tasks)', () => {
  assert.equal(normalizeStateFilter('draft'), 'draft');
  assert.equal(normalizeStateFilter('awaiting-review'), 'awaiting-review');
  assert.equal(normalizeStateFilter('all'), 'all');
  assert.equal(normalizeStateFilter(''), 'all');
  assert.equal(normalizeStateFilter(null), 'all');
  assert.equal(normalizeStateFilter(undefined), 'all');
});

test('display title falls back title → objective → id', () => {
  assert.equal(taskTitle(tasks[0]!), 'Wire the CLI');
  assert.equal(taskTitle(tasks[2]!), 'Objective-only task');
  assert.equal(taskTitle({ id: 't-x', projectId: 'p', status: 'queued' }), 't-x');
});

test('model and role are null (rendered as a muted dash) until the API carries them', () => {
  assert.equal(taskModel(tasks[0]!), null);
  assert.equal(taskRole(tasks[0]!), null);
  assert.equal(taskModel({ ...tasks[0]!, model: 'omniroute/x' }), 'omniroute/x');
});

const ev = (kind: string, payload: unknown): StoredEventView => ({
  id: 1, projectId: 'p', taskId: 't-1', kind, actor: 'scheduler', payload, createdAt: NOW,
});

test('modelFromEvents reads the latest attempt-launched owner, ignoring malformed payloads', () => {
  const events = [
    ev('attempt-launched', { owner: 'omniroute/old-model', attempt: 1 }),
    ev('attempt-completed', { owner: 'someone-else' }),
    ev('attempt-launched', { owner: 'omniroute/coding-free-fallback', attempt: 2 }),
  ];
  assert.equal(modelFromEvents(events), 'omniroute/coding-free-fallback');
  // A malformed or blank owner is skipped and the scan continues back.
  assert.equal(modelFromEvents([ev('attempt-launched', { owner: '  ' }), ev('attempt-launched', { owner: 'm/ok' })]), 'm/ok');
  assert.equal(modelFromEvents([ev('attempt-launched', 'not-an-object'), ev('task.created', {})]), null);
  assert.equal(modelFromEvents([]), null);
});

test('taskModel prefers the summary model, then the events owner, then null', () => {
  const launched = [ev('attempt-launched', { owner: 'acme/m1' })];
  assert.equal(taskModel(tasks[0]!, launched), 'acme/m1');
  assert.equal(taskModel({ ...tasks[0]!, model: 'summary/m' }, launched), 'summary/m');
  assert.equal(taskModel(tasks[0]!, []), null);
  assert.equal(taskModel(tasks[0]!), null);
});

test('age source prefers updatedAt, then createdAt', () => {
  assert.equal(taskAgeSource(tasks[0]!), NOW - 12 * 60_000);
  assert.equal(taskAgeSource(tasks[1]!), NOW - 3600_000);
  assert.equal(taskAgeSource(tasks[2]!), null);
});

test('contextual empty-state copy names the project and its CLI (correction 3)', () => {
  assert.deepEqual(tasksEmptyCopy('demo'), {
    message: 'No tasks in demo yet',
    hint: 'Use New task to describe one, or plan several from an idea in Chat & spec.',
  });
  assert.deepEqual(tasksEmptyCopy(''), {
    message: 'No projects yet',
    hint: 'Open Projects and use Open / register project to add one.',
  });
});

test('loadTasks with no project selected issues no fetch and returns the empty list (D1)', async () => {
  let calls = 0;
  const result = await loadTasks('', async () => {
    calls += 1;
    return { ok: true as const, value: { rows: [], total: 0 } };
  });
  assert.equal(calls, 0);
  assert.deepEqual(result, { ok: true, value: { rows: [], total: 0 } });
  // The empty list is what lets TasksView render the no-project
  // guidance (tasksEmptyCopy('')) instead of a raw API failure.
  assert.deepEqual(tasksEmptyCopy(''), {
    message: 'No projects yet',
    hint: 'Open Projects and use Open / register project to add one.',
  });
});

test('loadTasks for a selected project fetches and passes the result through unchanged', async () => {
  const seen: string[] = [];
  const ok = await loadTasks('demo', async (projectId, page) => {
    seen.push(projectId);
    assert.deepEqual(page, { limit: 2, offset: 2, status: 'running', q: 'cli' });
    return { ok: true as const, value: { rows: tasks, total: tasks.length } };
  }, { limit: 2, offset: 2, status: 'running', q: 'cli' });
  assert.deepEqual(seen, ['demo']);
  assert.deepEqual(ok, { ok: true, value: { rows: tasks, total: tasks.length } });

  // A real request failure for a selected project still surfaces as a
  // failure (the view's failure branch), never as an empty list.
  const failed = await loadTasks('demo', async () => ({
    ok: false as const,
    failure: { kind: 'error' as const, message: 'boom', retryable: false as const },
  }));
  assert.deepEqual(failed, {
    ok: false,
    failure: { kind: 'error', message: 'boom', retryable: false },
  });
});

test('attempt label and timeline are honest about what is known', () => {
  assert.equal(taskAttemptLabel(tasks[0]!), '2');
  assert.equal(taskAttemptLabel({ id: 't-y', projectId: 'p', status: 'queued' }), '—');
  const timeline = taskTimeline(tasks[0]!);
  assert.equal(timeline[0]?.label, 'Planned');
  assert.equal(timeline[1]?.current, true);
  assert.equal(timeline[1]?.label, 'Running');
});

test('search matches the Owner column (R-H05)', () => {
  const tasks = [
    { id: 't-a', projectId: 'p', status: 'running', owner: 'omniroute/coding-free-fallback' },
    { id: 't-b', projectId: 'p', status: 'ready', owner: null },
  ];
  assert.deepEqual(filterTasks(tasks, 'all', 'coding-free').map((t) => t.id), ['t-a']);
});

import { contractSections, diffSourceLabel } from '../src/tasks-model.ts';

test('contractSections keeps only non-empty fields, split into trimmed lines (R-H10)', () => {
  const sections = contractSections({ objective: ' Do it ', acceptanceCriteria: 'a\n\n b \n', scopeIn: null, scopeOut: '', expectedTests: 'unit' });
  assert.deepEqual(sections.map((s) => s.key), ['objective', 'acceptance', 'tests']);
  assert.deepEqual(sections[1]?.lines, ['a', 'b']);
  assert.deepEqual(contractSections({}), []);
});

test('diffSourceLabel names the provenance honestly (R-H10)', () => {
  assert.equal(diffSourceLabel('git', 'task/x'), 'from the task branch task/x');
  assert.equal(diffSourceLabel('git'), 'from the task branch');
  assert.equal(diffSourceLabel('checkpoint'), 'from the last checkpoint');
  assert.equal(diffSourceLabel('none'), null);
});

// R-U03b: link label + standalone detection. Pre-migration rows read
// changeName null/undefined ⇒ standalone, no label; linked rows read
// `<change>#<line>`; a change without a line id reads the bare change.
test('taskChangeLabel and taskIsStandalone read the OpenSpec link (R-U03b)', () => {
  assert.equal(taskChangeLabel({ changeName: 'task-openspec-sync', specItemId: '1.2' }), 'task-openspec-sync · tasks.md#1.2');
  assert.equal(taskChangeLabel({ changeName: 'task-openspec-sync', specItemId: null }), 'task-openspec-sync');
  assert.equal(taskChangeLabel({ changeName: null, specItemId: null }), null);
  assert.equal(taskChangeLabel({}), null);
  assert.equal(taskChangeLabel({ changeName: '  ' }), null);
  assert.equal(taskIsStandalone({ changeName: 'x' }), false);
  assert.equal(taskIsStandalone({ changeName: null }), true);
  assert.equal(taskIsStandalone({}), true);
  assert.match(STANDALONE_WARNING, /devweft spec link/);
});
