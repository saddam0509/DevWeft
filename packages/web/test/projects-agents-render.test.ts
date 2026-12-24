// R-H06 render tests (server-rendered, JSX-free views).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dependencyAvailable } from './deps.ts';

const available = dependencyAvailable('react-dom');
const SKIP = { skip: available ? false : 'SKIP: react-dom not installed' };
const NOW = Date.parse('2026-12-13T10:00:00Z');

async function render(file: string, name: string, props: Record<string, unknown>): Promise<string> {
  const React = (await import('react')).default;
  const { renderToStaticMarkup } = await import('react-dom/server');
  const mod = (await import(file)) as Record<string, never>;
  return renderToStaticMarkup(React.createElement(mod[name] as never, props));
}

const row = (id: string, active: boolean) => ({
  id, repositoryPath: '/r/' + id, targetBranch: 'main', createdAt: '2026-12-13T09:00:00Z', active,
  tasks: { total: 5, summary: '3 running · 2 awaiting review', counts: [{ status: 'running', count: 3 }, { status: 'awaiting-review', count: 2 }] },
});

test('projects table lists rows, marks active, Switch only on others', SKIP, async () => {
  const html = await render('../src/projects-view.ts', 'ProjectsView', { rows: [row('alpha', true), row('beta', false)], failure: null });
  assert.doesNotMatch(html, /overview-eyebrow/); // eyebrow now rendered once by the shell (R-H12)
  assert.match(html, /Repository path/);
  assert.match(html, /Active/);
  // The Tasks cell: total on its own line, then one segment per state; the
  // segment widths follow the state share, state colour via --state-* tokens.
  assert.match(html, /<strong class="project-tasks-total">5<\/strong>/);
  assert.equal((html.match(/class="project-tasks-segment"/g) ?? []).length, 4, 'two rows, two states each');
  assert.match(html, /aria-label="5 tasks: 3 running, 2 awaiting review"/);
  assert.match(html, /aria-haspopup="menu"/, 'Switch lives in the row kebab (3.6)');
  const openHtml = await render('../src/projects-view.ts', 'ProjectsView', { rows: [row('alpha', true), row('beta', false)], failure: null, openMenuId: 'beta', onToggleMenu: () => undefined });
  assert.equal((openHtml.match(/Switch to project/g) ?? []).length, 1);
  assert.match(openHtml, /Switch to project beta/);
  // R-H19: Active is coloured text, not a pill; the path is shown home-relative.
  assert.match(html, /<td data-label="Status" class="ok">Active<\/td>/);
  assert.doesNotMatch(html, /state-chip/);
  assert.match(html, /class="ov-muted">Selected</);
});

test('projects: paths under the home read ~/ with the full path as a tooltip', SKIP, async () => {
  const html = await render('../src/projects-view.ts', 'ProjectsView', { rows: [{ ...row('a', true), repositoryPath: '/home/u/src/a' }], failure: null });
  assert.match(html, /title="\/home\/u\/src\/a">~\/src\/a</);
});

test('projects empty, loading and failure states', SKIP, async () => {
  assert.match(await render('../src/projects-view.ts', 'ProjectsView', { rows: [], failure: null }), /No projects yet/);
  assert.match(await render('../src/projects-view.ts', 'ProjectsView', { rows: null, failure: null }), /Loading/);
  const f = { kind: 'unreachable', message: 'Controller unreachable.', retryable: true };
  const html = await render('../src/projects-view.ts', 'ProjectsView', { rows: null, failure: f, onRetry: () => undefined });
  assert.match(html, /Controller unreachable/);
  assert.match(html, /Retry/);
});

const base = { architects: [], supervision: null, supervisionUnavailable: false, failure: null, now: NOW };

test('agents: no architect lease and unavailable supervision are honest', SKIP, async () => {
  const html = await render('../src/agents-view.ts', 'AgentsView', { ...base, supervisionUnavailable: true });
  assert.doesNotMatch(html, /overview-eyebrow/);
  assert.match(html, /No architect lease reported\./);
  assert.match(html, /not available on this controller/);
});

test('agents: architect, workers and incidents render with inert text', SKIP, async () => {
  const html = await render('../src/agents-view.ts', 'AgentsView', {
    ...base,
    architects: [{ projectId: 'p', holder: 'claude/opus', epoch: 4, expiresAt: '2026-12-13T11:00:00Z', renewedAt: '2026-12-13T09:50:00Z', live: true }],
    supervision: {
      generatedAt: '2026-12-13T10:00:00Z',
      running: [{ taskId: 't1', attempt: 2, owner: 'w1', projectId: 'p', lastActivityAt: '2026-12-13T09:58:00Z', idleMs: 120000 }],
      recent: [{ id: 'e1', kind: 'attempt-stalled', taskId: 't1', projectId: 'p', at: '2026-12-13T09:50:00Z', attempt: 1, reason: '<script>x</script>', idleMs: 1 }],
    },
    onOpenTask: () => undefined,
  });
  assert.match(html, /Live lease/);
  assert.match(html, /epoch 4/);
  assert.match(html, /Running workers/);
  assert.match(html, /idle 2 min/);
  assert.match(html, /Stalled/);
  assert.match(html, /Recent stalls, crashes and escalations/);
  assert.doesNotMatch(html, /<script>/);
});

test('agents: empty running and incident lists', SKIP, async () => {
  const html = await render('../src/agents-view.ts', 'AgentsView', { ...base, supervision: { generatedAt: '', running: [], recent: [] } });
  assert.match(html, /No workers running\./);
  assert.match(html, /No recent stalls/);
});

test('agents: real controller shape with epoch-ms times renders times, not "unknown"', SKIP, async () => {
  const at = Date.parse('2026-12-13T09:50:00Z');
  const html = await render('../src/agents-view.ts', 'AgentsView', {
    ...base,
    supervision: {
      generatedAt: at + 600000,
      running: [{ taskId: 't1', attempt: 2, owner: 'w1', projectId: 'p', lastActivityAt: at + 480000, idleMs: 120000 }],
      recent: [{ id: 7, kind: 'supervision.escalated', taskId: 't1', projectId: 'p', at, attempt: 1, reason: 'exited twice', idleMs: null }],
    },
  });
  assert.match(html, /<time dateTime="2026-12-13T09:58:00.000Z"/);
  assert.match(html, /<time dateTime="2026-12-13T09:50:00.000Z"/);
  assert.match(html, /Escalated/);
});

// R-H19: the guide rail language — .label headings over plain content, no boxed panels;
// running workers as a plain Task | Role | Model | Elapsed | Last activity table.
test('agents: workers table joins role, model and elapsed from the dashboard agents', SKIP, async () => {
  const html = await render('../src/agents-view.ts', 'AgentsView', {
    ...base,
    agents: [{ taskId: 't1', title: 'x', model: 'omniroute/coding-free-fallback', role: 'coder', state: 'running', startedAt: '2026-12-13T09:45:00Z', attempt: 2 }],
    supervision: {
      generatedAt: '',
      running: [
        { taskId: 't1', attempt: 2, owner: 'w1', projectId: 'p', lastActivityAt: '2026-12-13T09:58:00Z', idleMs: 120000 },
        { taskId: 't2', attempt: 1, owner: 'w2', projectId: 'p', lastActivityAt: null, idleMs: null },
      ],
      recent: [],
    },
  });
  const heads = [...html.matchAll(/<th[^>]*>([^<]*)<\/th>/g)].map((m) => m[1]);
  assert.deepEqual(heads, ['Task', 'Role', 'Model', 'Elapsed', 'Last activity']);
  assert.match(html, /Coder/);
  assert.match(html, /omniroute\/coding-free-fallback/);
  assert.match(html, />15:00</);
  assert.match(html, /class="ov-label ov-caps"[^>]*>Architect</);
  assert.match(html, /class="ov-label ov-caps"[^>]*>Running workers</);
  assert.doesNotMatch(html, /class="panel/, 'no boxed panels on the Workers page');
});

test('agents: workerRows joins by task id and leaves unknowns null', async () => {
  const { workerRows } = await import('../src/agents-model.ts');
  const rows = workerRows(
    [{ taskId: 'a', attempt: 1, owner: null, projectId: 'p', lastActivityAt: null, idleMs: null }],
    [{ taskId: 'b', title: '', model: 'm', role: 'coder', state: 'running', startedAt: null, attempt: 1 }],
  );
  assert.equal(rows[0]!.role, null);
  assert.equal(rows[0]!.model, null);
  assert.equal(rows[0]!.startedAt, null);
});
