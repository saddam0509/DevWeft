// R-H13: pull-delivered owner notes through the worker MCP tools.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore } from '../store/index.ts';
import { createController, listTaskNotes, markNotesDelivered, promptNotes } from '../controller/index.ts';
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
    assert.deepEqual(((got.data?.notes as Array<{ text: string }> | undefined) ?? []).map((n) => n.text), ['use tabs']);
    assert.ok(!(got.text ?? '').includes('SECRET-OTHER-TASK'));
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

test('task_complete with a pending note defers, delivers and records; the second call completes (R-H14)', async () => {
  const w = world();
  try {
    w.note('t1', 'also add docs', 'n1');
    const r = await handleToolCall(w.ctx, 'task_complete', {});
    assert.equal(r.ok, true);
    assert.match(r.text, /Owner notes arrived while you worked[\s\S]*1\. also add docs/);
    assert.equal(w.store.getTask('t1')?.status, 'running');
    assert.equal(listTaskNotes(w.store, 't1')[0]?.delivered, true);
    const ev = w.store.listEvents({ taskId: 't1' }).find((e) => e.kind === 'completion-deferred');
    assert.deepEqual(ev?.payload, { attemptId: 't1-1', noteIds: ['n1'] });
    const r2 = await handleToolCall(w.ctx, 'task_complete', {});
    assert.match(r2.text, /queued for review/);
    assert.notEqual(w.store.getTask('t1')?.status, 'running');
  } finally { w.cleanup(); }
});

test('task_complete without notes is unchanged (R-H14)', async () => {
  const w = world();
  try {
    const r = await handleToolCall(w.ctx, 'task_complete', {});
    assert.match(r.text, /queued for review/);
    assert.ok(!w.store.listEvents({ taskId: 't1' }).some((e) => e.kind === 'completion-deferred'));
  } finally { w.cleanup(); }
});

test('prompt: instruction line, earlier labels and the cap (R-H14)', () => {
  assert.match(buildTaskPrompt({ id: 't1', objective: 'X' }), /call task\.notes after each major step and before task_complete/);
  const p = buildTaskPrompt({ id: 't1', objective: 'X' }, [{ text: 'old', earlier: true }, { text: 'new' }]);
  assert.match(p, /1\. \(earlier\) old\n2\. new/);
  const big = buildTaskPrompt({ id: 't1', objective: 'X' }, [{ text: 'a'.repeat(5000) }, { text: 'b'.repeat(5000) }]);
  assert.match(big, /\(older notes omitted\)\n1\. b{5000}/);
  assert.ok(!big.includes('aaaa'));
});

test('promptNotes keeps earlier-delivered notes for a retry and returns only undelivered ones to mark (R-H14)', () => {
  const w = world();
  try {
    w.note('t1', 'one', 'n1');
    markNotesDelivered(w.store, 't1', 't1-1', listTaskNotes(w.store, 't1'));
    w.note('t1', 'two', 'n2');
    const r = promptNotes(w.store, 't1');
    assert.deepEqual(r.notes, [{ text: 'one', earlier: true }, { text: 'two', earlier: false }]);
    assert.deepEqual(r.undelivered.map((n) => n.noteId), ['n2']);
  } finally { w.cleanup(); }
});

test('task_complete from a stale lease never takes owner notes (R-H14 review)', async () => {
  const w = world();
  try {
    w.note('t1', 'for the live attempt only', 'n1');
    const stale = { ...w.ctx, token: w.ctx.token + 99, attemptId: 't1-stale' };
    await handleToolCall(stale, 'task_complete', {}).catch(() => undefined);
    assert.equal(listTaskNotes(w.store, 't1')[0]?.delivered, false);
    assert.ok(!w.store.listEvents({ taskId: 't1' }).some((e) => e.kind === 'completion-deferred'));
  } finally { w.cleanup(); }
});
