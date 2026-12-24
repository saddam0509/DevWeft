// Regressions found by driving the workspace in a real PTY (change task 4.2).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { recipePlanLines } from './tables.ts';
import { createWsState, sessionForTask } from './store.ts';
import type { WsSession } from './store.ts';
import { bindingById, canRun } from './keymap.ts';
import { newTaskForm, providerForm, taskBody, validate } from './forms.ts';
import { draftSourceText } from './client.ts';

test('new-task body omits branch so the controller derives a valid one', () => {
  const form = newTaskForm(createWsState({ projects: [{ id: 'demo', path: '/d', branch: 'main' }], clis: [] }));
  const body = taskBody({ ...form, fields: form.fields.map((f) => (f.key === 'title' ? { ...f, value: 'Add a hello file' } : f)) }, 'ab12');
  assert.equal(body.id, 'add-a-hello-file-ab12');
  assert.equal(body.projectId, 'demo');
  assert.equal(body.branch, undefined);
});

test('a waiting session (CLI asking for approval) can still be attached, answered and killed', () => {
  const session: WsSession = { id: 's1', projectId: 'demo', taskId: 't1', agentId: 'opencode', model: null, name: 'opencode', cwd: '/d', branch: null, worktree: null, status: 'waiting', exitCode: null, createdAt: 1 };
  const s = createWsState({ projects: [{ id: 'demo', path: '/d', branch: 'main' }], tasks: [], sessions: [{ ...session, id: 's0', status: 'killed' }, session], paneKey: 'session:s1', agentFocus: 'pane' });
  for (const id of ['agents.attach', 'agents.send', 'agents.kill']) assert.equal(canRun(s, bindingById(id)), null, id);
  assert.equal(sessionForTask(s, 't1')?.id, 's1');
});

test('an incomplete draft is never reported as started (the scheduler would not promote it)', () => {
  const form = newTaskForm(createWsState({ projects: [{ id: 'demo', path: '/d', branch: 'main' }], clis: [] }));
  const titled = { ...form, fields: form.fields.map((f) => (f.key === 'title' ? { ...f, value: 'X' } : f)) };
  assert.match(validate(titled) ?? '', /Objective and Acceptance/);
  const draft = { id: 't1', projectId: 'demo', status: 'draft', attempt: 0, objective: 'o' };
  const s = createWsState({ projects: [{ id: 'demo', path: '/d', branch: 'main' }], tasks: [draft], screen: 'center' });
  assert.match(canRun(s, bindingById('center.start')) ?? '', /acceptance/);
  assert.equal(canRun({ ...s, tasks: [{ ...draft, acceptance: 'a' }] }, bindingById('center.start')), null);
});

test('editing a non-custom provider offers no models field (the controller refuses even an empty list)', () => {
  const keys = (kind: string) => providerForm({ id: 'p', kind }).fields.map((f) => f.key);
  assert.ok(!keys('local').includes('models'));
  assert.ok(!keys('known').includes('models'));
  assert.ok(keys('custom').includes('models'));
});

test('recipe plan lines name the runner with its source, and anything still missing', () => {
  const runner = { kind: 'overlay', key: 'opencode/x', to: { cost: { input: 0, output: 0 } }, runner: { source: 'https://opencode.ai/docs/zen/' } };
  assert.deepEqual(recipePlanLines({ changes: [{ kind: 'config', key: 'preset' }, runner], missing: [] }), {
    changes: ['config preset', 'Runner: opencode/x (free — https://opencode.ai/docs/zen/)'], count: 2,
  });
  assert.deepEqual(recipePlanLines({ changes: [], missing: [{ kind: 'runner', fix: 'add one' }] }), { changes: ['missing runner: add one'], count: 0 });
});

test('the chat draft result says whether the change was drafted from the conversation or the template (draft-from-conversation)', () => {
  assert.equal(draftSourceText({ drafted: 'model' }), 'drafted from the conversation');
  assert.equal(draftSourceText({ drafted: 'template', draftReason: 'policy: refused' }), 'template draft — policy: refused');
  assert.equal(draftSourceText({ change: 'x' }), '');
});

test('F2 the cursor follows its task when a refreshed list re-sorts (approve, then i integrates the same task)', async () => {
  const { reduce, selectedTask } = await import('./store.ts');
  const t = (id: string, status: string, updatedAt: number) => ({ id, projectId: 'p', title: id, status, updatedAt } as unknown as import('./store.ts').WsTask);
  let s = createWsState({ cols: 120, rows: 40, theme: 'dark', depth: 'truecolor', ascii: false, scope: 'p', clock: '' });
  s = { ...s, screen: 'center', tasks: [t('a', 'awaiting-review', 3), t('b', 'awaiting-review', 2)], centerSel: 0 };
  assert.equal(selectedTask(s)?.id, 'a');
  s = reduce(s, { type: 'patch', patch: { tasks: [t('a', 'reviewed', 4), t('b', 'awaiting-review', 2)] } });
  assert.equal(selectedTask(s)?.id, 'a');
});

test('SCR-04 a code-mode DevWeft call reads as its tool, not raw JSON', async () => {
  const { toolLine } = await import('./client.ts');
  assert.equal(toolLine({ tool: 'execute', args: { code: 'await tools.devweft.task_complete({})' } }).arg, 'devweft task complete');
  assert.equal(toolLine({ tool: 'bash', args: { command: 'ls' } }).arg, 'ls');
});

test('Models price never prints a cost object as JSON', async () => {
  const { modelRows } = await import('./tables.ts');
  const rows = modelRows({ rows: [{ provider: 'p', model: 'm', entry: { cost: { input: 3, output: 15 } } }, { provider: 'p', model: 'f', entry: { cost: { input: 0, output: 0 } } }] });
  assert.equal(String(rows[0]!.cells[2]), '$3/$15');
  assert.equal(String(rows[1]!.cells[2]), 'free');
});

test('ACT-26 account pause reads a duration or a future local time', async () => {
  const { pauseUntil } = await import('./forms.ts');
  const now = Date.UTC(2026, 11, 24, 12, 0);
  assert.equal(pauseUntil('2h', now), now + 2 * 3_600_000);
  assert.equal(pauseUntil('30m', now), now + 30 * 60_000);
  assert.equal(pauseUntil('1D', now), now + 86_400_000);
  assert.equal(pauseUntil('2020-01-01 09:00', now), null);
  assert.equal(pauseUntil('soon', now), null);
  assert.equal(pauseUntil('', now), null);
  assert.ok((pauseUntil('2027-01-01 09:00', now) ?? 0) > now);
});

test('R retry is offered exactly where the server retries: failed, rejected, cancelled — not a held (blocked) task', () => {
  const at = (status: string) => createWsState({ projects: [{ id: 'demo', path: '/d', branch: 'main' }], tasks: [{ id: 't1', projectId: 'demo', status, attempt: 1 }], screen: 'center' });
  for (const ok of ['failed', 'rejected', 'cancelled']) assert.equal(canRun(at(ok), bindingById('center.retry')), null, ok);
  for (const no of ['blocked', 'retryable', 'running']) assert.notEqual(canRun(at(no), bindingById('center.retry')), null, no);
});
