// R-H11 render tests (server-rendered, JSX-free view).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dependencyAvailable } from './deps.ts';

const SKIP = { skip: dependencyAvailable('react-dom') ? false : 'SKIP: react-dom not installed' };
const NOW = Date.parse('2026-12-13T10:00:00Z');

async function render(props: Record<string, unknown>): Promise<string> {
  const React = (await import('react')).default;
  const { renderToStaticMarkup } = await import('react-dom/server');
  const mod = (await import('../src/history-view.ts')) as Record<string, never>;
  return renderToStaticMarkup(React.createElement(mod.HistoryPanel as never, props));
}
const tr = (id: number, taskId: string, from: string, to: string, at: number, reason: string | null = null) => ({ id, taskId, from, to, at, attempt: null, reason });
const base = { projectId: 'p', windowMs: 6 * 3600_000, now: NOW, failure: null, onWindow: () => {} };

test('no project: prompt to select one', SKIP, async () => {
  const html = await render({ ...base, projectId: '', transitions: null });
  assert.match(html, /Select a project to see its history\./);
  assert.doesNotMatch(html, /<svg/);
});

test('timeline: svg rows with text labels, legend, windows and table toggle', SKIP, async () => {
  const html = await render({ ...base, transitions: [tr(1, 'task-a', 'ready', 'running', NOW - 3600_000), tr(2, 'task-a', 'running', 'awaiting-review', NOW - 1800_000, 'done coding')] });
  assert.match(html, /Worker state history/);
  assert.match(html, /<svg/);
  assert.match(html, /task-a/);
  assert.match(html, /Unknown \(no evidence\)/);
  for (const l of ['Running', 'Review', 'Waiting', 'Verified', 'Failed']) assert.match(html, new RegExp(l));
  assert.match(html, /6 h/); assert.match(html, /24 h/); assert.match(html, /7 d/);
  assert.match(html, /Show data table/);
});

test('data table lists transitions when shown; empty window says so', SKIP, async () => {
  const withTable = await render({ ...base, showTable: true, transitions: [tr(1, 'task-a', 'ready', 'running', NOW - 1000, 'go')] });
  assert.match(withTable, /<table/);
  assert.match(withTable, /ready/i); assert.match(withTable, /go/);
  assert.match(withTable, /Hide data table/);
  const empty = await render({ ...base, transitions: [] });
  assert.match(empty, /No state changes recorded in this window\./);
});

test('server-paged table: pager renders when the total overflows the loaded rows (web-ui-consistency 3.15)', SKIP, async () => {
  const rows = [tr(1, 'task-a', 'ready', 'running', NOW - 1000, 'go')];
  const paged = await render({
    ...base,
    showTable: true,
    transitions: rows,
    tableRows: rows,
    total: 37,
    page: 0,
    pageSize: 25,
    onPageChange: () => {},
    onPageSizeChange: () => {},
  });
  assert.match(paged, /Page 1 of 2/);
  // No total / no handlers: no pager (the full-window load stands).
  const unpaged = await render({ ...base, showTable: true, transitions: rows });
  assert.doesNotMatch(unpaged, /Page 1 of 2/);
});

test('R-H19: window buttons are quiet status chips; the table toggle is a text button', async () => {
  const { readFileSync } = await import('node:fs');
  const src = readFileSync(new URL('../src/history-view.ts', import.meta.url), 'utf8');
  assert.match(src, /className: 'history-window ov-chip'/);
  assert.match(src, /history-toggle/);
  assert.match(src, /btn btn-ghost/, 'the table toggle is the shared ghost button (2.1)');
});
