// Tasks view rendering (M9-01 correction 1): server-rendered checks
// over the JSX-free `tasks-view.ts` (`.tsx` cannot be imported by
// node --test — same constraint as plugins-view.ts). Covers the
// table shape, filter chips with counts, the card layout, the
// detail sheet semantics, and relative timestamps.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dependencyAvailable } from './deps.ts';

const available = dependencyAvailable('react-dom');
const SKIP_MSG = 'SKIP: react-dom not installed (run npm install at the workspace root to install web dependencies)';

const NOW = Date.parse('2026-12-11T12:00:00Z');

const tasks = [
  { id: 't-1', projectId: 'alpha', status: 'running', title: 'Wire the CLI', attempt: 2, owner: 'Worker 01', updatedAt: NOW - 12 * 60_000 },
  { id: 't-2', projectId: 'alpha', status: 'awaiting-review', title: 'Key vault', attempt: 1, createdAt: NOW - 3600_000 },
  { id: 't-3', projectId: 'alpha', status: 'done', title: 'Ship it', attempt: 3 },
];

async function render(props: Record<string, unknown>): Promise<string> {
  const React = (await import('react')).default;
  const { renderToStaticMarkup } = await import('react-dom/server');
  const mod = await import('../src/tasks-view.ts');
  return renderToStaticMarkup(React.createElement(mod.TasksView, props));
}

test('row menu offers Resume task for a task blocked by checks', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await render({
    tasks: [{ id: 't-9', projectId: 'alpha', status: 'blocked', blockedReason: 'checks-failed', title: 'Blocked', attempt: 1 }],
    filter: 'all', query: '', now: NOW, onOpenTask: () => undefined,
    scopes: ['local'], openMenuTaskId: 't-9', onToggleMenu: () => undefined,
  });
  assert.match(html, /Resume task/);
  assert.doesNotMatch(html, /Release hold/);
});

test('desktop renders a table: id, title, state chip, owner, attempt, relative age', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await render({ tasks, filter: 'all', query: '', now: NOW, onOpenTask: () => undefined });
  assert.match(html, /<table/);
  assert.match(html, /Wire the CLI/);
  assert.match(html, /Running/);
  // R-H05: no owner is a dash with aria-label "no owner", never a chip.
  assert.match(html, /aria-label="no owner"[^>]*>—</);
  // (Scoped: t-3's AGE cell legitimately reads "unknown" — no timestamp.)
  assert.doesNotMatch(html, /model-chip[^>]*>unknown/);
  assert.doesNotMatch(html, /data-unknown/);
  assert.match(html, /data-label="Attempt"[^>]*>2</);
  assert.doesNotMatch(html, /attempt 2/);
  assert.match(html, /12 mins ago/);
  // The absolute stamp rides in the tooltip and the machine-readable
  // dateTime attribute — never as the visible text.
  assert.match(html, /title="11 Dec 2026, 11:48 UTC"/);
  assert.doesNotMatch(html, />2026-12-11T/);
});

test('state filter chips show counts and the active state', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await render({ tasks, filter: 'running', query: '', onOpenTask: () => undefined });
  assert.match(html, /All/);
  assert.match(html, /Running/);
  assert.match(html, /aria-pressed="true"/);
  // Only the running task row renders under the running filter.
  assert.match(html, /Wire the CLI/);
  assert.doesNotMatch(html, /Key vault/);
});

test('a dashboard board deep link renders only the clicked state\'s tasks (M10-05 correction)', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await render({ tasks, filter: 'running', query: '', now: NOW, onOpenTask: () => undefined });
  assert.match(html, /Wire the CLI/);
  assert.doesNotMatch(html, /Key vault/);
  // R-H20: the pressed filter chip leads with the StatusBadge tone icon (decorative).
  assert.match(html, /aria-pressed="true"[^>]*><svg[^>]*aria-hidden="true"[^>]*>.*?<\/svg><span>Running<\/span>/);
});

test('a board deep link for a state absent from the seeded list still mounts cleanly', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await render({ tasks, filter: 'draft', query: '', now: NOW, onOpenTask: () => undefined });
  assert.match(html, /No tasks match/);
  assert.match(html, /All/);
});

test('search narrows the rows; no match shows the empty state with a reset action', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await render({ tasks, filter: 'all', query: 'zzz-nothing', onOpenTask: () => undefined, onResetFilters: () => undefined });
  assert.match(html, /No tasks match/);
  assert.match(html, /Clear search/);
});

test('the task sections render timeline, diff and evidence for the task page (web-premium-shell)', { skip: available ? false : SKIP_MSG }, async () => {
  const React = (await import('react')).default;
  const { renderToStaticMarkup } = await import('react-dom/server');
  const mod = await import('../src/tasks-view.ts');
  const html = renderToStaticMarkup(React.createElement(mod.TaskSheet, {
    task: tasks[0],
    diff: '+added line',
    events: [{ id: 1, kind: 'task.created', actor: 'planner', createdAt: NOW - 3_600_000 }],
    now: NOW,
    onClose: () => undefined,
  }));
  // The sheet dialog became the task page (deep-linkable route); the
  // sections render inline with every tab shown by default.
  assert.doesNotMatch(html, /role="dialog"/);
  assert.match(html, /class="task-sections" data-tab="all"/);
  assert.match(html, /Lifecycle timeline/);
  assert.match(html, />Diff</);
  assert.match(html, />Events</);
});

test('the sheet shows the attempt-launched owner as the model; unassigned stays a muted dash', { skip: available ? false : SKIP_MSG }, async () => {
  const React = (await import('react')).default;
  const { renderToStaticMarkup } = await import('react-dom/server');
  const mod = await import('../src/tasks-view.ts');
  const launched = [
    { id: 1, projectId: 'alpha', taskId: 't-1', kind: 'attempt-launched', actor: 'scheduler', payload: { owner: 'omniroute/coding-free-fallback' }, createdAt: NOW - 600_000 },
  ];
  const withOwner = renderToStaticMarkup(React.createElement(mod.TaskSheet, {
    task: tasks[0], diff: '', events: launched, now: NOW, onClose: () => undefined,
  }));
  assert.match(withOwner, /Model/);
  assert.match(withOwner, /class="model-chip"[^>]*>omniroute\/coding-free-fallback</);

  const unassigned = renderToStaticMarkup(React.createElement(mod.TaskSheet, {
    task: tasks[0], diff: '', events: [], now: NOW, onClose: () => undefined,
  }));
  assert.match(unassigned, /class="cell-empty"[^>]*title="not assigned yet"/);
  assert.doesNotMatch(unassigned, /model-chip/);
  assert.doesNotMatch(unassigned, />unknown</);
});

test('with no project selected (D1) the main TasksView empty branch shows project-add guidance and no New-task control', { skip: available ? false : SKIP_MSG }, async () => {
  // The container contract behind this render: main.tsx passes
  // onNewTask only when projectId !== '' and renders
  // tasksEmptyCopy(projectId) for tasks.length === 0; loadTasks('')
  // supplies that empty list without any request (tasks-model.test.ts).
  // Here we pin the presentational half: no create control is offered
  // when the container withholds onNewTask.
  const html = await render({ tasks: [], filter: 'all', query: '', onOpenTask: () => undefined });
  assert.match(html, /No tasks match/);
  assert.doesNotMatch(html, /New task/);
});

test('malicious task text renders inert (escaped, never raw HTML)', { skip: available ? false : SKIP_MSG }, async () => {
  const evil = [{ id: 't-evil', projectId: 'alpha', status: 'running', title: '<script>alert(1)</script>', attempt: 1 }];
  const html = await render({ tasks: evil, filter: 'all', query: '', onOpenTask: () => undefined });
  assert.doesNotMatch(html, /<script>alert/);
  assert.match(html, /&lt;script&gt;/);
});

// R-H18 (web-ui "Tasks state column and review-versus-verified honesty"): no separate
// status legend; the State column labels every row (icon + label).
test('no status legend above the table; the state column labels each row (scenario: State column labels every row)', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await render({ tasks, filter: 'all', query: '', now: NOW, onOpenTask: () => undefined });
  assert.doesNotMatch(html, /status-legend|Status guide/);
  // WUX-07: one StatusBadge everywhere — tone icon, then the shared label.
  assert.match(html, /<td[^>]*data-label="State"[^>]*><span class="badge state-chip[^"]*"[^>]*><svg[^>]*aria-hidden="true"[\s\S]*?<\/svg><span>Running<\/span>/);
  assert.match(html, /Awaiting review/);
});

test('awaiting-review sheet says implemented, needs review to be verified (scenario: Awaiting-review sheet distinguishes implemented from verified)', { skip: available ? false : SKIP_MSG }, async () => {
  const React = (await import('react')).default;
  const { renderToStaticMarkup } = await import('react-dom/server');
  const mod = await import('../src/tasks-view.ts');
  const awaiting = renderToStaticMarkup(React.createElement(mod.TaskSheet, {
    task: tasks[1], diff: '', events: [], now: NOW, onClose: () => undefined,
  }));
  assert.match(awaiting, /Implemented — a review pass is needed before this counts as verified/);
  // Crucially it does NOT claim the task IS verified (OP-5).
  assert.doesNotMatch(awaiting, /<p class="review-note"[^>]*>Verified|>Verified —|Verified\. /);
});

test('done sheet names the protected-branch merge as the human\'s in Git (scenario: Awaiting-review sheet distinguishes implemented from verified)', { skip: available ? false : SKIP_MSG }, async () => {
  const React = (await import('react')).default;
  const { renderToStaticMarkup } = await import('react-dom/server');
  const mod = await import('../src/tasks-view.ts');
  const done = renderToStaticMarkup(React.createElement(mod.TaskSheet, {
    task: tasks[2], diff: '', events: [], now: NOW, onClose: () => undefined,
  }));
  assert.match(done, /Nothing reaches your main branch until you press Merge into main/);
});

// R-H01 correction round: the controller's real verified states
// (reviewed after a recordReview pass) carry the same sheet note
// and done styling as the done/completed display aliases.
test('reviewed sheet carries the verified note and a done chip (scenario: Awaiting-review sheet distinguishes implemented from verified)', { skip: available ? false : SKIP_MSG }, async () => {
  const React = (await import('react')).default;
  const { renderToStaticMarkup } = await import('react-dom/server');
  const mod = await import('../src/tasks-view.ts');
  const reviewed = renderToStaticMarkup(React.createElement(mod.TaskSheet, {
    task: { id: 't-4', projectId: 'alpha', status: 'reviewed', title: 'Reviewed widget', attempt: 1 },
    diff: '', events: [], now: NOW, onClose: () => undefined,
  }));
  assert.match(reviewed, /Nothing reaches your main branch until you press Merge into main/);
  const chipMod = await import('../src/state-chip.ts');
  const chip = renderToStaticMarkup(React.createElement(chipMod.StateChip, { state: 'reviewed' }));
  assert.match(chip, /br-state-verified/);
  assert.match(chip, /Reviewed/);
});

test('R-H05 tasks table columns are ID, Title, State, Owner, Attempt, Updated; owner and title cells', { skip: available ? false : SKIP_MSG }, async () => {
  const withOwner = [
    { ...tasks[0]!, owner: 'Worker 01', objective: 'A very long objective that must not be printed in the row' },
    { id: 't-9', projectId: 'alpha', status: 'draft', objective: 'Objective only' },
  ];
  const html = await render({ tasks: withOwner, filter: 'all', query: '', now: NOW, onOpenTask: () => undefined });
  const heads = [...html.matchAll(/<th scope="col">([^<]*)<\/th>/g)].map((m) => m[1]);
  // R-U03b: the Change column (with the standalone warning) joins the table.
  assert.deepEqual(heads, ['ID', 'Title', 'Change', 'State', 'Owner', 'Attempt', 'Updated']);
  assert.doesNotMatch(html, />Model</);
  assert.doesNotMatch(html, />Role</);
  assert.match(html, /data-label="ID" class="task-id"><button[^>]*><span class="task-id-text">t-1</);
  assert.match(html, /<td data-label="Owner"[^>]*>Worker 01</);
  // Title: ellipsis cell with the full text in a title attribute; objective is the fallback.
  assert.match(html, /class="task-title" title="Wire the CLI"/);
  assert.match(html, /title="Objective only"/);
});

// WUX-49: Owner column hidden when all owners empty; shown when one is set.
test('WUX-49 hides the Owner header and cells when every owner is empty', { skip: available ? false : SKIP_MSG }, async () => {
  const allEmpty = [
    { id: 't-1', projectId: 'alpha', status: 'running', title: 'Wire the CLI', owner: null },
    { id: 't-2', projectId: 'alpha', status: 'draft', title: 'Legacy row', owner: '' },
  ];
  const html = await render({ tasks: allEmpty, filter: 'all', query: '', now: NOW, onOpenTask: () => undefined });
  const heads = [...html.matchAll(/<th scope="col">([^<]*)<\/th>/g)].map((m) => m[1]);
  assert.deepEqual(heads, ['ID', 'Title', 'Change', 'State', 'Attempt', 'Updated']);
  assert.doesNotMatch(html, /data-label="Owner"/);
});

test('WUX-49 shows the Owner column when at least one task has an owner', { skip: available ? false : SKIP_MSG }, async () => {
  const mixed = [
    { id: 't-1', projectId: 'alpha', status: 'running', title: 'Wire the CLI', owner: null },
    { id: 't-2', projectId: 'alpha', status: 'draft', title: 'Legacy row', owner: 'Worker 01' },
  ];
  const html = await render({ tasks: mixed, filter: 'all', query: '', now: NOW, onOpenTask: () => undefined });
  const heads = [...html.matchAll(/<th scope="col">([^<]*)<\/th>/g)].map((m) => m[1]);
  assert.deepEqual(heads, ['ID', 'Title', 'Change', 'State', 'Owner', 'Attempt', 'Updated']);
  assert.match(html, /<td data-label="Owner"[^>]*>Worker 01</);
  assert.match(html, /aria-label="no owner"[^>]*>—</);
});

// R-U03b: linked rows show `<change>#<line>`; legacy standalone rows
// carry the visible "belongs to no OpenSpec change" warning.
test('tasks table shows the OpenSpec link and the standalone warning (R-U03b)', { skip: available ? false : SKIP_MSG }, async () => {
  const linked = [
    { id: 't-1', projectId: 'alpha', status: 'running', title: 'Linked', changeName: 'task-openspec-sync', specItemId: '1.2' },
    { id: 't-2', projectId: 'alpha', status: 'draft', title: 'Legacy row' },
  ];
  const html = await render({ tasks: linked, filter: 'all', query: '', now: NOW, onOpenTask: () => undefined });
  assert.match(html, /<td data-label="Change"[^>]*><span class="task-change-split"><span class="task-change-text">task-openspec-sync<\/span> · tasks\.md#1\.2<\/span><\/td>/);
  assert.match(html, /<td data-label="Change"[^>]*><span class="change-warning"[^>]*>standalone<\/span>/);
  assert.match(html, /aria-label="Belongs to no OpenSpec change — run `devweft spec link` to migrate it\."/);
});

// R-U03b: the sheet carries the Change fact; standalone tasks also get
// the warning sentence under the facts.
test('task sheet shows the OpenSpec change fact and the standalone warning (R-U03b)', { skip: available ? false : SKIP_MSG }, async () => {
  const React = (await import('react')).default;
  const { renderToStaticMarkup } = await import('react-dom/server');
  const mod = await import('../src/tasks-view.ts');
  const linkedSheet = renderToStaticMarkup(React.createElement(mod.TaskSheet, {
    task: { id: 't-1', projectId: 'alpha', status: 'running', title: 'Linked', changeName: 'task-openspec-sync', specItemId: '1.2' },
    diff: '', events: [], now: NOW, onClose: () => undefined,
  }));
  assert.match(linkedSheet, /<span class="change-chip">task-openspec-sync · tasks\.md#1\.2<\/span>/);
  assert.doesNotMatch(linkedSheet, /Belongs to no OpenSpec change/);

  const standaloneSheet = renderToStaticMarkup(React.createElement(mod.TaskSheet, {
    task: { id: 't-2', projectId: 'alpha', status: 'draft', title: 'Legacy row' },
    diff: '', events: [], now: NOW, onClose: () => undefined,
  }));
  assert.match(standaloneSheet, /<p class="change-warning" role="status">Belongs to no OpenSpec change — run `devweft spec link` to migrate it\.<\/p>/);
});

// R-N20 (R-K21 F3): the sheet's EVIDENCE list must surface the
// integration merge SHA from the `integration-recorded` event payload
// (short SHA visible, full SHA in title/aria) instead of kind+actor only.
test('sheet EVIDENCE shows the integration merge SHA for an integration-recorded event (R-N20, R-K21 F3)', { skip: available ? false : SKIP_MSG }, async () => {
  const React = (await import('react')).default;
  const { renderToStaticMarkup } = await import('react-dom/server');
  const mod = await import('../src/tasks-view.ts');
  const FULL = 'a26e5d426ed3a70e8d294f21457f268f67717519';
  const html = renderToStaticMarkup(React.createElement(mod.TaskSheet, {
    task: { id: 't1', projectId: 'p', status: 'integrated', title: 'T1', attempt: 1 },
    diff: '',
    now: NOW,
    onClose: () => undefined,
    events: [{
      id: 33, projectId: 'p', taskId: 't1', kind: 'integration-recorded', actor: 'architect-1',
      createdAt: NOW - 60_000,
      payload: { mergeSha: FULL, targetBranch: 'ai/integration', taskBranch: 'task/t1-t1', created: true },
    }],
  }));
  assert.match(html, /a26e5d4/);
  assert.match(html, new RegExp(`title="${FULL}"`));
  assert.match(html, new RegExp(`aria-label="[^"]*${FULL}[^"]*"`));
});

test('review sheet shows the contract, diff source, one title, no stray unknown line (R-H10)', { skip: available ? false : SKIP_MSG }, async () => {
  const React = (await import('react')).default;
  const { renderToStaticMarkup } = await import('react-dom/server');
  const mod = await import('../src/tasks-view.ts');
  const base = { diff: '+x', events: [], now: NOW, onClose: () => undefined };
  const html = renderToStaticMarkup(React.createElement(mod.TaskSheet, {
    ...base, diffSource: 'git',
    task: { id: 'par-div', projectId: 'p', status: 'awaiting-review', title: 'par-div', attempt: 1, objective: 'Divide', acceptanceCriteria: 'one\ntwo', branch: 'task/par-div-x' },
  }));
  assert.match(html, /Task contract/);
  assert.match(html, /<li>one<\/li><li>two<\/li>/);
  assert.doesNotMatch(html, /In scope/);
  assert.doesNotMatch(html, /unknown/);
  assert.match(html, /from the task branch task\/par-div-x/);
  assert.doesNotMatch(html, /sheet-subtitle/);
  const empty = renderToStaticMarkup(React.createElement(mod.TaskSheet, { ...base, diff: '', task: { id: 't', projectId: 'p', status: 'draft', title: 'T' } }));
  assert.match(empty, /No contract recorded/);
});
