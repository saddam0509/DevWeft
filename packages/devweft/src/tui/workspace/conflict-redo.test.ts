// integration-conflict-redo: a reviewed task whose integration conflicted is a
// "Needs you" conflict item with key r, the r binding targets it, and the
// client reads the conflict and sends redo-on-latest.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canRun, conflictTarget, resolveKey } from './keymap.ts';
import { needsYou, reduce } from './store.ts';
import { busyState } from './fixture.test-helper.ts';
import { createWorkspaceClient, toTask } from './client.ts';

const conflicted = { id: 'T-8', projectId: 'devweft', title: 'Streaks', status: 'reviewed', attempt: 1, lastIntegrationConflict: { at: 1, paths: ['README.md', 'habit/cli.py'] } };

test('client parses lastIntegrationConflict; absent or malformed is null', () => {
  assert.deepEqual(toTask(conflicted)?.lastIntegrationConflict, { at: 1, paths: ['README.md', 'habit/cli.py'] });
  assert.equal(toTask({ id: 'a', projectId: 'p' })?.lastIntegrationConflict, null);
  assert.equal(toTask({ id: 'a', projectId: 'p', lastIntegrationConflict: { paths: 'x' } })?.lastIntegrationConflict, null);
});

test('a conflicted reviewed task needs a redo, not integrate; r targets it in the command center', () => {
  const base = busyState({ screen: 'center' });
  const s = reduce(base, { type: 'patch', patch: { tasks: [...base.tasks!, conflicted] } });
  const items = needsYou(s);
  const item = items.find((n) => n.taskId === 'T-8');
  assert.deepEqual(item, { id: 'conflict', glyph: '⚠', text: 'Conflict “Streaks”', key: 'r', label: 'redo', taskId: 'T-8' });
  assert.ok(!items.some((n) => n.id === 'integrate' && n.taskId === 'T-8'));
  const b = resolveKey(s, 'r');
  assert.equal(b?.id, 'center.redo');
  assert.equal(canRun(s, b!), null);
  assert.equal(conflictTarget(s)?.id, 'T-8');
  assert.equal(canRun(base, b!), 'no task has an integration conflict');
});

test('client sends redo-on-latest to the task command route', async () => {
  const calls: Array<[string, string, unknown]> = [];
  const client = createWorkspaceClient(async (m, p, b) => {
    calls.push([m, p, b]);
    return { ok: true, value: { task: { ...conflicted, status: 'ready', lastIntegrationConflict: null } } };
  });
  await client.command('T-8', { command: 'redo-on-latest' });
  assert.deepEqual(calls[0], ['POST', '/v1/tasks/T-8/commands', { command: 'redo-on-latest' }]);
});
