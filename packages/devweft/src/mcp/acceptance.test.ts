// task-acceptance-gate 2.1/2.2: task_complete runs the acceptance seam before completion.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore } from '../store/index.ts';
import { createController } from '../controller/index.ts';
import { handleToolCall } from './index.ts';
import type { McpAcceptanceSeam } from './index.ts';

function world() {
  const dir = mkdtempSync(join(tmpdir(), 'dw-accept-mcp-'));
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
  controller.tick();
  const lease = store.currentLease('t1');
  assert.ok(lease);
  controller.markRunning('t1', lease.owner, lease.token);
  const ctx = { controller, store, taskId: 't1', owner: lease.owner, token: lease.token, attemptId: 't1-1' };
  return { store, ctx, cleanup: () => { store.close(); rmSync(dir, { recursive: true, force: true }); } };
}

/** A fake gate that answers from a script of verdicts, one per call. */
function scripted(verdicts: Array<Awaited<ReturnType<McpAcceptanceSeam['run']>>>): McpAcceptanceSeam & { calls: number } {
  const seam = {
    calls: 0,
    async run() {
      const v = verdicts[seam.calls] ?? { status: 'passed' as const };
      seam.calls += 1;
      return v;
    },
  };
  return seam;
}

test('passing checks complete the task and queue review', async () => {
  const w = world();
  try {
    const acceptance = scripted([{ status: 'passed' }]);
    const out = await handleToolCall({ ...w.ctx, acceptance }, 'task_complete', {});
    assert.equal(out.ok, true);
    assert.equal(w.store.getTask('t1')?.status, 'awaiting-review');
    assert.equal(acceptance.calls, 1);
  } finally { w.cleanup(); }
});

test('no confirmed checks complete as before', async () => {
  const w = world();
  try {
    const out = await handleToolCall({ ...w.ctx, acceptance: scripted([{ status: 'none' }]) }, 'task_complete', {});
    assert.equal(out.ok, true);
    assert.equal(w.store.getTask('t1')?.status, 'awaiting-review');
  } finally { w.cleanup(); }
});

test('a failed run answers the worker with "Checks failed:" and keeps it running; the retry that passes completes', async () => {
  const w = world();
  try {
    const acceptance = scripted([
      { status: 'failed', report: 'test: exit 1\nAssertionError: 1 !== 2', failures: 1, final: false },
      { status: 'passed' },
    ]);
    const first = await handleToolCall({ ...w.ctx, acceptance }, 'task_complete', {});
    assert.equal(first.ok, false);
    assert.match(first.text, /^Checks failed:\ntest: exit 1/);
    assert.match(first.text, /call task_complete again/);
    assert.equal(w.store.getTask('t1')?.status, 'running');
    const second = await handleToolCall({ ...w.ctx, acceptance }, 'task_complete', {});
    assert.equal(second.ok, true);
    assert.equal(w.store.getTask('t1')?.status, 'awaiting-review');
  } finally { w.cleanup(); }
});

test('the final failed run blocks the task with checks-failed', async () => {
  const w = world();
  try {
    const acceptance = scripted([{ status: 'failed', report: 'lint: exit 2', failures: 3, final: true }]);
    const out = await handleToolCall({ ...w.ctx, acceptance }, 'task_complete', {});
    assert.equal(out.ok, false);
    assert.equal(out.data?.status, 'blocked');
    assert.equal(w.store.getTask('t1')?.status, 'blocked');
    const moved = w.store.listEvents({ taskId: 't1' }).filter((e) => e.kind === 'transition' && (e.payload as { to?: string }).to === 'blocked');
    assert.equal((moved[0]?.payload as { reason?: string } | undefined)?.reason, 'checks-failed');
  } finally { w.cleanup(); }
});

test('a stale attempt never runs the checks', async () => {
  const w = world();
  try {
    const acceptance = scripted([{ status: 'passed' }]);
    await assert.rejects(handleToolCall({ ...w.ctx, token: w.ctx.token + 99, acceptance }, 'task_complete', {}));
    assert.equal(acceptance.calls, 0);
  } finally { w.cleanup(); }
});
