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

async function renderEl(name: string, props: Record<string, unknown>): Promise<string> {
  const React = (await import('react')).default;
  const { renderToStaticMarkup } = await import('react-dom/server');
  const mod = (await import('../src/workstream-view.ts')) as unknown as Record<string, never>;
  return renderToStaticMarkup(React.createElement(mod[name], props as never));
}
const render = (props: Record<string, unknown>) => renderEl('WorkstreamTable', { onOpenTask: () => undefined, ...props });

test('workstream table: Task | State | Owner, shared status badge, owner dash, view-all, inert text (R-H17)', SKIP, async () => {
  const html = await render({
    projectId: 'p',
    failure: null,
    tasks: [
      t('UI-042', { title: 'Setup <b>flow</b>', owner: 'omniroute/x', updatedAt: '2026-12-13T09:55:00Z' }),
      t('UI-043', { title: 'Second', owner: null, status: 'blocked', updatedAt: '2026-12-13T09:00:00Z' }),
    ],
    onViewAll: () => undefined,
  });
  assert.deepEqual([...html.matchAll(/<th[^>]*>([^<]*)<\/th>/g)].map((m) => m[1]), ['Task', 'State', 'Owner']);
  assert.doesNotMatch(html, /panel|Workstream/);
  assert.match(html, /UI-042/);
  assert.match(html, /Setup &lt;b&gt;flow&lt;\/b&gt;/);
  assert.doesNotMatch(html, /<b>flow/);
  // WUX-07: icon (decorative) + label, so state is never colour-only.
  assert.match(html, /br-state-running"[^>]*><svg[^>]*aria-hidden="true"[\s\S]*?<\/svg><span>Running<\/span>/);
  assert.match(html, /br-state-waiting"[^>]*><svg[^>]*aria-hidden="true"[\s\S]*?<\/svg><span>Blocked/);
  assert.match(html, /omniroute\/x/);
  assert.match(html, /aria-label="no owner"/);
  assert.match(html, /View all 2 tasks/);
});

test('workstream table: no project, loading, failure and empty states', SKIP, async () => {
  assert.match(await render({ projectId: '', tasks: [], failure: null }), /Select or register a project to see its tasks\./);
  assert.match(await render({ projectId: 'p', tasks: null, failure: null }), /Loading tasks/);
  assert.match(await render({ projectId: 'p', tasks: null, failure: { kind: 'error', message: 'boom', retryable: false } }), /boom/);
  assert.match(await render({ projectId: 'p', tasks: [], failure: null }), /No tasks in this project yet\./);
});

test('overview stats: exactly three tiles, label over value, no icons (R-H17)', SKIP, async () => {
  const { overviewMetrics } = await import('../src/dashboard.ts');
  const metrics = overviewMetrics({ agents: [], taskCounts: { done: 18, running: 3, 'awaiting-review': 2, blocked: 9 }, providers: [], recentEscalations: [], freeRuns: 0, paidRuns: 0 });
  const html = await renderEl('OverviewStats', { metrics, onDrill: () => undefined });
  assert.equal((html.match(/class="ov-stat /g) ?? []).length, 3);
  assert.match(html, /<span class="ov-label">Verified<\/span><strong[^>]*>18\/32<\/strong>/);
  assert.match(html, />Running<\/span><strong[^>]*>3</);
  assert.match(html, />Review<\/span><strong[^>]*>2</);
  assert.doesNotMatch(html, /Blocked|<svg/);
});

test('dependency flow: Plan, Implement, Review; only the active stage carries the highlight; no counts (R-H17)', SKIP, async () => {
  const { flowStages } = await import('../src/dashboard.ts');
  const stages = flowStages({ agents: [], taskCounts: { running: 3, 'awaiting-review': 2 }, providers: [], recentEscalations: [], freeRuns: 0, paidRuns: 0 });
  const html = await renderEl('DependencyFlow', { stages });
  assert.match(html, /DEPENDENCY FLOW|Dependency flow/);
  assert.equal((html.match(/ov-node-active/g) ?? []).length, 1);
  assert.match(html, /ov-node-active[^>]*>Implement</);
  // web-ui-consistency 3.13: decorative flow arrows are gone.
  assert.doesNotMatch(html, /ov-edge/);
  assert.match(html, /ov-flow br-flow-live/, 'running work puts the flow live');
  assert.doesNotMatch(html, />\s*3\s*</);
});

const NOW_MS = Date.parse('2026-12-14T12:00:00Z');
const railBase = { attention: [], architect: null, recovery: null, providers: [], tokenEconomizer: undefined, now: NOW_MS };

test('rail: Needs attention chips, architect, next recovery, providers in order (R-H17)', SKIP, async () => {
  const { attentionItems } = await import('../src/dashboard.ts');
  const html = await renderEl('OverviewRail', {
    ...railBase,
    attention: attentionItems({ agents: [], taskCounts: { 'awaiting-review': 5, blocked: 2 }, providers: [], recentEscalations: [], freeRuns: 0, paidRuns: 0 }),
    architect: { projectId: 'p', holder: 'Claude', epoch: 9, expiresAt: '2026-12-14T13:00:00Z', renewedAt: '2026-12-14T11:00:00Z', live: true },
    recovery: { provider: 'codex', at: NOW_MS + 3_600_000 },
    providers: [{ id: 'omniroute', healthy: true, quotaUsedPct: null }, { id: 'codex', healthy: false, quotaUsedPct: null }],
  });
  const order = ['Needs attention', 'Current architect', 'Next recovery', 'Providers'].map((w) => html.indexOf(w));
  assert.ok(order.every((n, i) => n >= 0 && (i === 0 || n > order[i - 1]!)), `rail order ${order.join(',')}`);
  assert.match(html, /<h3[^>]*>Needs attention<\/h3>/);
  // R-H20: chips lead with the §03 symbol glyph, then the count text.
  assert.match(html, /class="ov-chip[^"]*"[^>]*><span class="br-symbol"[^>]*>\?<\/span> 5 reviews ready</);
  assert.match(html, /Inspect evidence and changes before integration\./);
  assert.match(html, /2 blocked/);
  assert.match(html, /<strong>Claude · epoch 9<\/strong>/);
  assert.match(html, /ov-tone-ok">Live lease</);
  assert.match(html, /codex · /);
  assert.match(html, /ov-tone-wait br-state-waiting"><span class="br-symbol"[^>]*>!<\/span> Quota waiting</);
  assert.match(html, /omniroute[^<]*<\/span>.*signed in/);
  assert.match(html, /paused/);
  assert.doesNotMatch(html, /class="panel/);
});

test('rail empty states (R-H17)', SKIP, async () => {
  const html = await renderEl('OverviewRail', railBase);
  assert.match(html, /Nothing needs you right now\./);
  assert.match(html, /No architect lease/);
  assert.match(html, /Leadership is not configured for this project\./);
  assert.match(html, /No recovery pending/);
  assert.match(html, /No providers connected yet/);
});

test('recent activity: at most five lines, time · task · reason, inert (R-H17)', SKIP, async () => {
  const events = Array.from({ length: 7 }, (_, i) => ({ taskId: `t-${i}`, at: '2026-12-14T09:0' + i + ':00Z', reason: i === 0 ? '<i>x</i>' : 'quota' }));
  const html = await renderEl('RecentActivity', { events, onOpenTask: () => undefined });
  assert.equal((html.match(/<li/g) ?? []).length, 5);
  assert.match(html, /Recent activity/);
  assert.match(html, /&lt;i&gt;x/);
  assert.equal(await renderEl('RecentActivity', { events: [], onOpenTask: () => undefined }), '');
});

test('overview keeps the TokenEconomizer panel off and shows the agent progress board (agent-progress-board)', async () => {
  const { readFileSync } = await import('node:fs');
  const src = readFileSync(new URL('../src/dashboard-view.tsx', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /TokenEconomizerPanel|StatTile|kpi-row|free-model runs|Provider health|DependencyFlow|TrendBars/);
  assert.match(src, /ProgressBoard/);
  assert.match(src, /OverviewRail/);
});

test('workstream table drops the Owner column when no listed task has an owner (WUX-49)', SKIP, async () => {
  const html = await render({ projectId: 'p', failure: null, tasks: [t('UI-050', { owner: null }), t('UI-051', { owner: null })] });
  assert.deepEqual([...html.matchAll(/<th[^>]*>([^<]*)<\/th>/g)].map((m) => m[1]), ['Task', 'State']);
  assert.doesNotMatch(html, /no owner/);
});

test('rail counts ready free-router sources as connected (no "No providers" when the router serves)', SKIP, async () => {
  const html = await renderEl('OverviewRail', { ...railBase, routerReady: 3 });
  assert.match(html, /Free router[\s\S]*3 sources ready/);
  assert.doesNotMatch(html, /No providers connected yet/);
  const off = await renderEl('OverviewRail', { ...railBase, routerReady: 0 });
  assert.match(off, /No providers connected yet/);
});
