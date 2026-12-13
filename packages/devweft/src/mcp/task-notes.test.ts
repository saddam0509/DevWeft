// R-H13: pull-delivered owner notes through the worker MCP tools.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore } from '../store/index.ts';
import { createController, listTaskNotes, markNotesDelivered } from '../controller/index.ts';
import { buildTaskPrompt } from '../execution/index.ts';
import { handleToolCall, listedToolsFor } from './index.ts';

function world() {
  const dir = mkdtempSync(join(tmpdir(), 'dw-rh13-mcp-'));
  const store = openStore(join(dir, 'store.db'));
  const controller = createController(store, {
    candidates: [{
      provider: 'acme', model: 'tool-1',
      entry: { cost: { input: 0, output: 0 }, tool_call: true, reasoning: true, limit: { context: 128000 } },
      listed: true, overlay: { access: 'api-key', trainsOnPrompts: false },
      account: { id: 'acct-1', signedIn: true },
    }],
    projects: [{ id: 'p1', trainingConsent: true }],
  });
  controller.createTask({ id: 't1', projectId: 'p1', objective: 'A', acceptanceCriteria: 'B' });
  controller.createTask({ id: 't2', projectId: 'p1', objective: 'C', acceptanceCriteria: 'D' });
  controller.tick();
  const lease = store.currentLease('t1');
  assert.ok(lease);
  controller.markRunning('t1', lease.owner, lease.token);
  const note = (taskId: string, text: string, noteId: string) =>
    store.appendEvent({ projectId: 'p1', taskId, kind: 'operator-note', actor: 'ui', payload: { text, noteId } });
  const ctx = { controller, store, taskId: 't1', owner: lease.owner, token: lease.token, attemptId: 't1-1' };
  return { dir, store, controller, ctx, note, cleanup: () => { store.close(); rmSync(dir, { recursive: true, force: true }); } };
}

test('task.notes is listed with the owner-note description', () => {
  const tool = listedToolsFor('t1').find((t) => t.name === 'task.notes');
  assert.match(tool?.description ?? '', /instructions from the project owner for THIS task/);
});

test('task.notes returns only this task\'s undelivered notes, once, and records delivery; checkpoint reports pendingNotes', async () => {
  const w = world();
  try {
    w.note('t1', 'use tabs', 'n1');
    w.note('t2', 'SECRET-OTHER-TASK', 'n2');
    const cp = await handleToolCall(w.ctx, 'checkpoint', { state: {}, progress: 'half' });
    assert.equal(cp.data?.pendingNotes, 1);
    // A caller-supplied task id is ignored.
    const got = await handleToolCall(w.ctx, 'task.notes', { taskId: 't2' });
    assert.deepEqual((got.data?.notes as Array<{ text: string }>).map((n) => n.text), ['use tabs']);
    assert.ok(!got.text.includes('SECRET-OTHER-TASK'));
    const again = await handleToolCall(w.ctx, 'task.notes', {});
    assert.deepEqual(again.data?.notes, []);
    assert.equal(listTaskNotes(w.store, 't1')[0]?.delivered, true);
    assert.equal(listTaskNotes(w.store, 't2')[0]?.delivered, false);
    const delivered = w.store.listEvents({ taskId: 't1' }).find((e) => e.kind === 'operator-note-delivered');
    assert.deepEqual(delivered?.payload, { noteId: 'n1', attemptId: 't1-1' });
    assert.equal((await handleToolCall(w.ctx, 'checkpoint', { state: {} })).data?.pendingNotes, 0);
  } finally { w.cleanup(); }
});

test('buildTaskPrompt appends owner notes under their own heading', () => {
  const p = buildTaskPrompt({ id: 't1', objective: 'X' }, ['be brief', 'no network']);
  assert.match(p, /Owner notes[^\n]*\n1\. be brief\n2\. no network/);
  assert.ok(!buildTaskPrompt({ id: 't1', objective: 'X' }).includes('Owner notes'));
});

test('launch marks only the notes it put in the prompt; a note posted meanwhile stays pending (R-H13 review)', () => {
  const w = world();
  try {
    w.note('t1', 'first', 'n1');
    const inPrompt = listTaskNotes(w.store, 't1').filter((n) => !n.delivered);
    w.note('t1', 'arrived during launch', 'n2');
    markNotesDelivered(w.store, 't1', 't1-1', inPrompt);
    const after = listTaskNotes(w.store, 't1');
    assert.deepEqual(after.map((n) => [n.noteId, n.delivered]), [['n1', true], ['n2', false]]);
  } finally { w.cleanup(); }
});
