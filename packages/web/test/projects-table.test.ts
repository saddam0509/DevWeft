// WUX-17 projects table: middle-truncated path + segmented Tasks bar.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { middleTruncatePath, summarizeTasks } from '../src/projects-model.ts';

test('middleTruncatePath returns the input when it fits', () => {
  assert.equal(middleTruncatePath('~/Projects/pantry-planner', 40), '~/Projects/pantry-planner');
  assert.equal(middleTruncatePath('pantry-planner', 20), 'pantry-planner');
});

test('middleTruncatePath keeps start and last folder', () => {
  assert.equal(middleTruncatePath('/home/sadi/Projects/DevWeft-worktrees/ux-w1-tables', 40),
    '/home/sadi/Projects/DevW…/ux-w1-tables');
  assert.equal(middleTruncatePath('a/b/c/d/e/f', 10), 'a/b/c…/f');
});

test('middleTruncatePath single segment returns input when it fits', () => {
  assert.equal(middleTruncatePath('pantry-planner', 20), 'pantry-planner');
  assert.equal(middleTruncatePath('pantry-planner', 10), 'pantry-planner');
});

test('middleTruncatePath last segment longer than max returns input', () => {
  assert.equal(middleTruncatePath('a/b/c/verylonglastsegment', 15), 'a/b/c/verylonglastsegment');
});

test('summarizeTasks is the counts source for the bar', () => {
  const s = summarizeTasks([
    { id: 'a', projectId: 'p', status: 'running' },
    { id: 'b', projectId: 'p', status: 'running' },
    { id: 'c', projectId: 'p', status: 'done' },
  ]);
  assert.equal(s.total, 3);
  assert.equal(s.summary, '2 running · 1 done');
});

async function render(file: string, name: string, props: Record<string, unknown>): Promise<string> {
  const React = (await import('react')).default;
  const { renderToStaticMarkup } = await import('react-dom/server');
  const mod = (await import(file)) as Record<string, never>;
  return renderToStaticMarkup(React.createElement(mod[name] as never, props));
}

const row = (repositoryPath: string, tasksTotal: number, summary: string) => ({
  id: 'alpha', repositoryPath, targetBranch: 'main', createdAt: '2026-12-13T09:00:00Z', active: false,
  tasks: { total: tasksTotal, summary, counts: [{ status: 'running', count: 2 }, { status: 'integrated', count: 3 }] },
});

test('projects render: path cell truncated with full title', { skip: false }, async () => {
  const html = await render('../src/projects-view.ts', 'ProjectsView',
    { rows: [row('/home/sadi/Projects/DevWeft-worktrees/ux-w1-tables', 5, '2 running · 3 done')], failure: null });
  assert.match(html, /title="\/home\/sadi\/Projects\/DevWeft-worktrees\/ux-w1-tables"/);
  assert.match(html, /class="project-path gp-path"/);
  assert.match(html, /data-label="Repository"[^>]*>~\/?Projects\/Dev…\/ux-w1-tables<\/td>/);
});

test('projects render: Tasks cell segmented bar with aria-label and no run-on text', { skip: false }, async () => {
  const html = await render('../src/projects-view.ts', 'ProjectsView',
    { rows: [row('/r/alpha', 5, '2 running · 3 done')], failure: null });
  assert.match(html, /aria-label="5 tasks: 2 running, 3 integrated"/);
  assert.match(html, /class="project-tasks-segment" style="width:40%;background-color:var\(--state-running\)"/);
  assert.match(html, /width:60%;background-color:var\(--state-done\)/, 'the verified tone uses the done token');
  assert.doesNotMatch(html, /2 running · 3 done/);
});
