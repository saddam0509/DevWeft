// R-H06 pure models: project task summaries and supervision parsing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { summarizeTasks, projectRowsModel } from '../src/projects-model.ts';
import {
  idleLabel,
  incidentLabel,
  loadSupervision,
  parseSupervision,
} from '../src/agents-model.ts';

test('summarizeTasks counts total and orders states by count', () => {
  const s = summarizeTasks([
    { id: 'a', projectId: 'p', status: 'running' },
    { id: 'b', projectId: 'p', status: 'running' },
    { id: 'c', projectId: 'p', status: 'awaiting-review' },
    { id: 'd', projectId: 'p', status: 'running' },
    { id: 'e', projectId: 'p', status: 'awaiting-review' },
  ]);
  assert.equal(s.total, 5);
  assert.equal(s.summary, '3 running · 2 awaiting review');
  assert.deepEqual(s.counts, [{ status: 'running', count: 3 }, { status: 'awaiting-review', count: 2 }]);
});

test('summarizeTasks with none and unknown (null) never invents a count', () => {
  assert.deepEqual(summarizeTasks([]), { total: 0, summary: '', counts: [] });
  assert.equal(summarizeTasks(null), null);
});

test('projectRowsModel marks the active project and keeps unknown fields as dashes', () => {
  const rows = projectRowsModel(
    [
      { id: 'alpha', repositoryPath: '/r/a', targetBranch: 'main', createdAt: '2026-12-01T00:00:00Z' },
      { id: 'beta', repositoryPath: null, targetBranch: null, createdAt: null },
    ],
    'beta',
    { alpha: [{ id: 't', projectId: 'alpha', status: 'done' }] },
  );
  assert.equal(rows[0]!.active, false);
  assert.equal(rows[0]!.tasks?.total, 1);
  assert.equal(rows[1]!.active, true);
  assert.equal(rows[1]!.repositoryPath, '—');
  assert.equal(rows[1]!.targetBranch, '—');
  assert.equal(rows[1]!.tasks, null);
});

const SUP = {
  generatedAt: '2026-12-13T10:00:00Z',
  running: [{ taskId: 't1', attempt: 2, owner: 'w1', projectId: 'p', lastActivityAt: '2026-12-13T09:59:00Z', idleMs: 60000 }],
  recent: [{ id: 'e1', kind: 'attempt-stalled', taskId: 't1', projectId: 'p', at: '2026-12-13T09:58:00Z', attempt: 1, reason: 'idle', idleMs: 300000 }],
};

test('parseSupervision accepts the contract shape and rejects others', () => {
  assert.deepEqual(parseSupervision(SUP)?.running.length, 1);
  assert.equal(parseSupervision({ running: 1, recent: [] }), null);
  assert.equal(parseSupervision(null), null);
});

test('labels are honest', () => {
  assert.equal(incidentLabel('attempt-stalled'), 'Stalled');
  assert.equal(incidentLabel('attempt-exit'), 'Exited');
  assert.equal(incidentLabel('supervision.escalated'), 'Escalated');
  assert.equal(incidentLabel('weird'), 'weird');
  assert.equal(idleLabel(125000), 'idle 2 min');
  assert.equal(idleLabel(4000), 'idle 4 s');
  assert.equal(idleLabel(null), '—');
});

function stub(status: number, body: unknown): void {
  (globalThis as { fetch: unknown }).fetch = async () => ({ status, ok: status < 400, json: async () => body });
}

test('loadSupervision: 200 live, 501 unavailable, bad body failure, network failure', async () => {
  stub(200, SUP);
  const live = await loadSupervision();
  assert.ok(live.ok && live.available);
  stub(501, { error: { code: 'not-implemented', message: 'x' } });
  const none = await loadSupervision();
  assert.ok(none.ok && !none.available);
  stub(500, { error: { code: 'boom', message: 'bad' } });
  const bad = await loadSupervision();
  assert.equal(bad.ok, false);
  (globalThis as { fetch: unknown }).fetch = async () => { throw new Error('down'); };
  const net = await loadSupervision();
  assert.ok(!net.ok && net.failure.kind === 'unreachable');
});

test('incidents exclude clean exits; crashes, stalls and escalations stay (R-H07)', async () => {
  const { incidentsOf } = await import('../src/agents-model.ts');
  const base = { taskId: 't', projectId: 'p', at: 1, attempt: 1, idleMs: null };
  const kept = incidentsOf([
    { ...base, id: 1, kind: 'attempt-exit', reason: 'completed' },
    { ...base, id: 2, kind: 'attempt-exit', reason: 'exited' },
    { ...base, id: 3, kind: 'attempt-exit', reason: 'exit-code-1' },
    { ...base, id: 4, kind: 'attempt-stalled', reason: 'stalled' },
    { ...base, id: 5, kind: 'supervision.escalated', reason: 'attempts-exhausted' },
  ]).map((e) => e.id);
  assert.deepEqual(kept, [3, 4, 5]);
});
