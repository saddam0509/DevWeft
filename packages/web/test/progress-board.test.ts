// Agent progress board model + render (agent-progress-board).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { activityLine, boardCards, elapsed, ProgressBoard, tileCounts } from '../src/progress-board.ts';
import type { TaskSummary } from '../src/api.ts';

const task = (id: string, status: string, extra: Partial<TaskSummary> = {}): TaskSummary => ({ id, projectId: 'notes', status, title: `T ${id}`, ...extra });
const tasks = [task('a', 'running'), task('b', 'awaiting-review'), task('c', 'blocked'), task('d', 'integrated'), task('e', 'leased', { owner: 'codex/gpt-5/w1' })];

test('cards: dashboard workers in the project, leased tasks without a launch, live agent sessions; plain shells and others dropped', () => {
  const cards = boardCards({
    projectId: 'notes', tasks,
    agents: [
      { taskId: 'a', title: 'Add search', model: 'omniroute/coding-free-fallback', role: null, state: 'running', startedAt: '2026-12-23T10:00:00Z', attempt: 2 },
      { taskId: 'zz', title: 'other project', model: 'x/y', role: null, state: 'running', startedAt: null, attempt: 1 },
    ],
    sessions: [
      { id: 's1', projectId: 'notes', taskId: null, agentId: 'claude-code', model: 'haiku', status: 'waiting', createdAt: 1, updatedAt: 2 },
      { id: 's2', projectId: 'notes', taskId: null, agentId: 'agy', model: null, status: 'killed', createdAt: 1, updatedAt: 2 },
      { id: 's3', projectId: 'other', taskId: null, agentId: 'grok', model: null, status: 'running', createdAt: 1, updatedAt: 2 },
      { id: 's4', projectId: 'notes', taskId: null, agentId: 'shell', model: null, status: 'running', createdAt: 1, updatedAt: 2 },
    ],
    activity: new Map([['a', 'Edited index.html']]),
  });
  assert.deepEqual(cards.map((c) => [c.key, c.agent, c.state]), [['s-s1', 'claude-code', 'waiting'], ['w-a', 'omniroute', 'running'], ['w-e', 'codex', 'leased']]);
  assert.equal(cards[1]?.activity, 'Edited index.html');
  assert.equal(cards[1]?.title, 'Add search');
});

test('tiles count the project tasks; unknown is null, never zero', () => {
  assert.deepEqual(tileCounts(tasks, null), { running: 2, review: 1, blocked: 1, done: 1 });
  assert.deepEqual(tileCounts(null, null), { running: null, review: null, blocked: null, done: null });
  assert.deepEqual(tileCounts(null, { integrated: 3, blocked: 2 }), { running: 0, review: 0, blocked: 2, done: 3 });
  assert.equal(tileCounts(null, { rejected: 4, failed: 1 }).blocked, 1, 'a rejected task is history, not blocked (WUX-07)');
});

test('elapsed and activity lines', () => {
  assert.equal(elapsed(0, 42_000), '42s');
  assert.equal(elapsed(0, 252_000), '4m 12s');
  assert.equal(elapsed(0, 3_900_000), '1h 05m');
  assert.equal(elapsed(null, 5), null);
  assert.equal(activityLine({ kind: 'worker-output', payload: { line: '  Running tests  ' } }), 'Running tests');
  assert.equal(activityLine({ kind: 'transition', payload: { to: 'awaiting-review' } }), 'Moved to awaiting-review');
  assert.equal(activityLine({ kind: 'mystery' }), null);
});

test('board renders cards as inert text, and one idle line when nobody works', () => {
  const html = renderToStaticMarkup(createElement(ProgressBoard, {
    cards: boardCards({ projectId: 'notes', tasks, agents: [], sessions: [] }).slice(0, 1).map((c) => ({ ...c, title: '<b>x</b>' })),
    now: 0, projectLabel: 'notes', onOpenTask: () => undefined,
  }));
  assert.match(html, /Agents at work/);
  assert.match(html, /&lt;b&gt;x&lt;\/b&gt;/);
  const idle = renderToStaticMarkup(createElement(ProgressBoard, { cards: [], now: 0, projectLabel: 'notes', onOpenTask: () => undefined }));
  assert.match(idle, /No agent is working on notes right now/);
  assert.doesNotMatch(idle, /pb-grid/);
});

test('task stepper stage and tone', async () => {
  const { taskStage } = await import('../src/task-page-model.ts');
  assert.deepEqual(taskStage('running'), { index: 2, tone: 'active' });
  assert.deepEqual(taskStage('blocked'), { index: 1, tone: 'waiting' });
  assert.deepEqual(taskStage('failed'), { index: 3, tone: 'failed' });
  assert.deepEqual(taskStage('integrated'), { index: 4, tone: 'done' });
});
