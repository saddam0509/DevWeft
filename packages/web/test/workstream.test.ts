// R-H08 Overview workstream table: pure row model + server-rendered panel.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { workstreamRows } from '../src/tasks-model.ts';
import { dependencyAvailable } from './deps.ts';

const SKIP = { skip: dependencyAvailable('react-dom') ? false : 'SKIP: react-dom not installed' };
const NOW = Date.parse('2026-12-13T10:00:00Z');

const t = (id: string, extra: Record<string, unknown> = {}) =>
  ({ id, projectId: 'p', status: 'running', ...extra }) as never;

test('workstreamRows: most recently updated first, createdAt fallback, undated last, capped', () => {
  const tasks = [
    t('old', { updatedAt: '2026-12-13T08:00:00Z' }),
    t('none'),
    t('new', { updatedAt: '2026-12-13T09:30:00Z' }),
    t('created', { createdAt: '2026-12-13T09:00:00Z' }),
  ];
  const { rows, total } = workstreamRows(tasks, 3);
  assert.deepEqual(rows.map((r) => r.id), ['new', 'created', 'old']);
  assert.equal(total, 4);
});

test('workstreamRows: empty and does not mutate input', () => {
  assert.deepEqual(workstreamRows([], 8), { rows: [], total: 0 });
  const input = [t('a', { updatedAt: 1 }), t('b', { updatedAt: 2 })];
  workstreamRows(input, 8);
  assert.equal((input[0] as { id: string }).id, 'a');
});

async function render(props: Record<string, unknown>): Promise<string> {
  const React = (await import('react')).default;
  const { renderToStaticMarkup } = await import('react-dom/server');
  const mod = await import('../src/workstream-view.ts');
  return renderToStaticMarkup(React.createElement(mod.WorkstreamPanel, { now: NOW, onOpenTask: () => undefined, ...props } as never));
}

test('workstream panel: rows, owner dash, view-all with total, inert text', SKIP, async () => {
  const html = await render({
    projectId: 'p',
    failure: null,
    tasks: [
      t('UI-042', { title: 'Setup <b>flow</b>', owner: 'omniroute/x', updatedAt: '2026-12-13T09:55:00Z' }),
      t('UI-043', { title: 'Second', owner: null, status: 'done', updatedAt: '2026-12-13T09:00:00Z' }),
    ],
    onViewAll: () => undefined,
  });
  assert.match(html, /Workstream/);
  assert.match(html, /UI-042/);
  assert.match(html, /Setup &lt;b&gt;flow&lt;\/b&gt;/);
  assert.doesNotMatch(html, /<b>flow/);
  assert.match(html, /omniroute\/x/);
  assert.match(html, /aria-label="no owner"/);
  assert.match(html, /5 mins ago/);
  assert.match(html, /View all 2 tasks/);
});

test('workstream panel: no project, loading, failure and empty states', SKIP, async () => {
  assert.match(await render({ projectId: '', tasks: [], failure: null }), /Select or register a project to see its tasks\./);
  assert.match(await render({ projectId: 'p', tasks: null, failure: null }), /Loading tasks/);
  assert.match(await render({ projectId: 'p', tasks: null, failure: { kind: 'error', message: 'boom', retryable: false } }), /boom/);
  assert.match(await render({ projectId: 'p', tasks: [], failure: null }), /No tasks in this project yet\./);
});

test('workstream heading names the selected project (tiles above count all projects) (R-H08)', async () => {
  const { renderToStaticMarkup } = await import('react-dom/server');
  const { createElement } = await import('react');
  const { WorkstreamPanel } = await import('../src/workstream-view.ts');
  const html = renderToStaticMarkup(createElement(WorkstreamPanel, { projectId: 'demo', tasks: [], failure: null, onOpenTask: () => undefined }));
  assert.match(html, /Workstream · demo/);
});
