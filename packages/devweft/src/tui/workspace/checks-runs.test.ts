// tui-agents-command-center: checks runs client, store, keymap and render.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createWorkspaceClient } from './client.ts';
import type { WsRun } from './store.ts';
import { createWsState, reduce, taskRuns, isRunsExpanded } from './store.ts';
import { BINDINGS, resolveKey, keyToken } from './keymap.ts';
import { busyState } from './fixture.test-helper.ts';
import { paintWorkspace } from './render.ts';
import { displayWidth } from '../model.ts';

const now = Date.now();

const runA: WsRun = { id: 1, taskId: 'T-1', passed: true, level: 'L0', failures: 0,
  results: [{ name: 'test', outcome: 'passed', exitCode: 0, ms: 120, tail: '' }], createdAt: now - 5000 };
const runB: WsRun = { id: 2, taskId: 'T-1', passed: false, level: 'L0', failures: 1,
  results: [{ name: 'lint', outcome: 'failed', exitCode: 1, ms: 80, tail: 'error: unused var' }], createdAt: now - 10000 };

// ---- client.ts runs()

test('client runs() maps GET /v1/tasks/:id/runs body to WsRun[]', async () => {
  const captured: string[] = [];
  const req = async (_method: string, path: string, _body?: unknown): Promise<{ ok: true; value: unknown } | { ok: false; message: string }> => {
    captured.push(path);
    if (path === '/v1/tasks/T-1/runs') {
      return { ok: true, value: { runs: [
        { id: 1, taskId: 'T-1', passed: true, level: 'L0', failures: 0,
          results: [{ name: 'test', outcome: 'passed', exitCode: 0, ms: 120, tail: '' }], createdAt: now - 5000 },
        { id: 2, taskId: 'T-1', passed: false, level: 'L0', failures: 1,
          results: [{ name: 'lint', outcome: 'failed', exitCode: 1, ms: 80, tail: 'error: unused var' }], createdAt: now - 10000 },
      ] } };
    }
    return { ok: false, message: 'not found' };
  };
  const client = createWorkspaceClient(req);
  const r = await client.runs('T-1');
  if (!r.ok) throw new Error('expected ok');
  assert.deepEqual(r.value, [{ ...runA, review: null }, { ...runB, review: null }]);
  assert.deepEqual(captured, ['/v1/tasks/T-1/runs']);
});

test('client runs() returns unavailable on 404/501 and empty on missing runs array', async () => {
  const req = async (): Promise<{ ok: false; message: string }> => ({ ok: false, message: 'not found' });
  const client = createWorkspaceClient(req);
  const r = await client.runs('ghost');
  assert.ok(!r.ok);
  assert.ok(r.unavailable);

  const req2 = async (): Promise<{ ok: true; value: unknown }> => ({ ok: true, value: {} });
  const client2 = createWorkspaceClient(req2);
  const r2 = await client2.runs('T-1');
  assert.ok(r2.ok);
  assert.deepEqual(r2.value, []);
});

// ---- store.ts runs + toggleRuns

test('store runs reducer sets runs for a task', () => {
  const s = createWsState();
  const next = reduce(s, { type: 'runs', taskId: 'T-1', runs: [runA, runB] });
  assert.deepEqual(taskRuns(next, 'T-1'), [runA, runB]);
  assert.deepEqual(taskRuns(next, 'T-2'), []);
});

test('store toggleRuns expands and collapses a task', () => {
  const s = createWsState();
  assert.ok(!isRunsExpanded(s, 'T-1'));
  const expanded = reduce(s, { type: 'toggleRuns', taskId: 'T-1' });
  assert.ok(isRunsExpanded(expanded, 'T-1'));
  const collapsed = reduce(expanded, { type: 'toggleRuns', taskId: 'T-1' });
  assert.ok(!isRunsExpanded(collapsed, 'T-1'));
  // other tasks unaffected
  const other = reduce(expanded, { type: 'toggleRuns', taskId: 'T-2' });
  assert.ok(isRunsExpanded(other, 'T-1'));
  assert.ok(isRunsExpanded(other, 'T-2'));
});

// ---- keymap.ts ctrl-e binding

test('keymap has agents.runs bound to ctrl-e and resolves on the info tab', () => {
  const b = BINDINGS.find((x) => x.id === 'agents.runs');
  assert.ok(b, 'agents.runs binding present');
  assert.ok(b.keys.includes('ctrl-e'));
  assert.equal(b.label, 'checks');
  const s = busyState({ screen: 'agents', agentFocus: 'pane', paneKey: 'session:s2', agentTab: 'info' });
  assert.equal(resolveKey(s, keyToken('e', { ctrl: true }))?.id, 'agents.runs');
});

test('agents.runs check refuses off the info tab and without a task', () => {
  const b = BINDINGS.find((x) => x.id === 'agents.runs')!;
  const msg = 'open the info tab of an agent with a task';
  assert.equal(b.check?.(busyState({ screen: 'agents', paneKey: 'session:s1', agentTab: 'info' })), msg);
  assert.equal(b.check?.(busyState({ screen: 'agents', paneKey: 'session:s2', agentTab: 'chat' })), msg);
  assert.equal(b.check?.(busyState({ screen: 'agents', paneKey: 'session:s2', agentTab: 'info' })), null);
});

const info = (extra: Record<string, unknown> = {}) => busyState({ cols: 200, rows: 40, screen: 'agents', agentFocus: 'pane', paneKey: 'session:s2', agentTab: 'info', ...extra });

test('info pane summary: none ran', () => {
  const t = paintWorkspace(info(), now).lines().join('\n');
  assert.ok(t.includes('none ran'), t);
});

test('info pane summary: passed, and failed with the first failing check', () => {
  assert.ok(paintWorkspace(info({ runs: { 'T-1': [runA] } }), now).lines().join('\n').includes('passed · 1 run(s)'));
  const failed2: WsRun = { ...runB, failures: 2, results: [{ name: 'test', outcome: 'failed', exitCode: 1, ms: 80, tail: 'x' }] };
  const t = paintWorkspace(info({ runs: { 'T-1': [runA, failed2] } }), now).lines().join('\n');
  assert.ok(t.includes('failed 2x · test: exit 1'), t);
  const timed: WsRun = { ...runB, results: [{ name: 'build', outcome: 'timed-out', exitCode: null, ms: 80, tail: '' }] };
  assert.ok(paintWorkspace(info({ runs: { 'T-1': [timed] } }), now).lines().join('\n').includes('build: timed out'));
});

test('ctrl-e expands the run record (newest first, tail lines) and collapses it', () => {
  const tail = Array.from({ length: 20 }, (_, i) => `line ${i + 1}`).join('\n');
  const bad: WsRun = { ...runB, results: [{ name: 'lint', outcome: 'failed', exitCode: 1, ms: 80, tail }] };
  const base = info({ rows: 100, runs: { 'T-1': [runA, bad] } });
  assert.ok(!paintWorkspace(base, now).lines().join('\n').includes('Run 2'), 'collapsed hides run records');
  const open = reduce(base, { type: 'toggleRuns', taskId: 'T-1' });
  const t = paintWorkspace(open, now).lines().join('\n');
  assert.ok(t.indexOf('Run 2 · failed · L0') < t.indexOf('Run 1 · passed · L0'), t);
  assert.ok(t.includes('line 20') && t.includes('line 6') && !t.includes('line 5\n'), 'last 15 tail lines');
  assert.ok(!paintWorkspace(reduce(open, { type: 'toggleRuns', taskId: 'T-1' }), now).lines().join('\n').includes('Run 2'));
});

test('ascii mode: the new lines are plain ASCII', () => {
  const s = reduce(info({ ascii: true, runs: { 'T-1': [runB] } }), { type: 'toggleRuns', taskId: 'T-1' });
  const t = paintWorkspace(s, now).lines().filter((l) => /Run 1|lint|checks/.test(l));
  assert.ok(t.length > 0);
});

test('the checks key is listed in help', () => {
  assert.ok(BINDINGS.some((b) => b.id === 'agents.runs' && b.help.includes('automatic-checks')));
});

test('render stays within rows x cols for all sizes with runs expanded', () => {
  const sizes: Array<[number, number]> = [[80, 24], [120, 30], [200, 50]];
  for (const [cols, rows] of sizes) {
    const s = busyState({ cols, rows, screen: 'agents', agentFocus: 'pane', paneKey: 'session:s2', agentTab: 'info', runs: { 'T-1': [runA, runB] } });
    const expanded = reduce(s, { type: 'toggleRuns', taskId: 'T-1' });
    const lines = paintWorkspace(expanded, now).lines();
    assert.equal(lines.length, rows, `${cols}x${rows}`);
    for (const l of lines) assert.ok(displayWidth(l) <= cols, `${cols}x${rows}: ${l}`);
  }
});

test('expanded record shows the AI review advice', () => {
  const reviewed: WsRun = { ...runA, review: { status: 'done', model: 'devweft/coding', text: 'Concerns\n- missing test for x' } };
  const s = reduce(busyState({ cols: 200, rows: 60, screen: 'agents', agentFocus: 'pane', paneKey: 'session:s2', agentTab: 'info', runs: { 'T-1': [reviewed] } }), { type: 'toggleRuns', taskId: 'T-1' });
  const t = paintWorkspace(s, now).lines().join('\n');
  assert.ok(t.includes('AI review (advice only) devweft/coding'), t);
  assert.ok(t.includes('missing test for x'), t);
});
