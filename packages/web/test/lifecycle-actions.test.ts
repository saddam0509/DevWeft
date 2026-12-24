// R-N01 task lifecycle controls (f7d3b67e): taskActions matrix/scopes/
// attempt gate, blockedLabel, cancelled chip, command bodies, note-
// required request-changes, edit cycle surface, rendered menu/sheet
// markup (design.md §6-7).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dependencyAvailable } from './deps.ts';

const available = dependencyAvailable('react-dom');
const SKIP_MSG = 'SKIP: react-dom not installed (run npm install at the workspace root to install web dependencies)';

function src(name: string): string {
  return readFileSync(new URL(`../src/${name}`, import.meta.url), 'utf8');
}

async function model() {
  return import('../src/tasks-model.ts');
}

async function dashboard() {
  return import('../src/dashboard.ts');
}

test('taskActions matrix matches design §6 for every status', async () => {
  const { taskActions } = await model();
  const acts = (status: string, opts?: { attempt?: number }) =>
    taskActions(status, ['local'], opts).map((a) => a.action);

  assert.deepEqual(acts('draft'), ['mark-ready', 'edit', 'cancel', 'delete']);
  assert.deepEqual(acts('ready'), ['hold', 'edit', 'cancel']);
  assert.deepEqual(acts('blocked'), ['release-hold', 'edit', 'cancel']);
  assert.deepEqual(acts('checkpointed'), ['cancel', 'resume']);
  assert.deepEqual(acts('retryable'), ['retry', 'cancel']);
  assert.deepEqual(acts('leased'), ['pause', 'cancel']);
  assert.deepEqual(acts('running'), ['pause', 'cancel']);
  assert.deepEqual(acts('awaiting-review'), ['request-changes']);
  assert.deepEqual(acts('failed'), ['retry']);
  assert.deepEqual(acts('rejected'), ['retry']);
  assert.deepEqual(acts('cancelled'), ['retry', 'delete']);
  assert.deepEqual(acts('approved-merge'), []);
  assert.deepEqual(acts('reviewed'), []);
  assert.deepEqual(acts('integrated'), []);
  assert.deepEqual(acts('done'), []);
});

test('taskActions attempt gate: delete only for draft/cancelled with attempt 0', async () => {
  const { taskActions } = await model();
  const names = (status: string, attempt?: number) =>
    taskActions(status, ['local'], { attempt }).map((a) => a.action);
  assert.ok(names('draft', 0).includes('delete'));
  assert.ok(!names('draft', 1).includes('delete'));
  assert.ok(names('cancelled', 0).includes('delete'));
  assert.ok(!names('cancelled', 2).includes('delete'));
  // Unknown attempt defaults to shown for draft (server is authority).
  assert.ok(names('draft').includes('delete'));
});

test('taskActions without local scope disables every action with the reason', async () => {
  const { taskActions } = await model();
  for (const status of ['draft', 'ready', 'blocked', 'running', 'failed']) {
    const actions = taskActions(status, ['read']);
    assert.ok(actions.length > 0, `${status} has actions`);
    for (const a of actions) {
      assert.equal(a.disabled, true, `${status}/${a.action} disabled`);
      assert.equal(a.disabledReason, 'Needs local access');
    }
  }
  // With local scope nothing is scope-disabled.
  for (const a of taskActions('draft', ['local'])) assert.equal(a.disabled, undefined);
});

test('taskActions labels and destructive/confirm affordances', async () => {
  const { taskActions } = await model();
  const find = (status: string, action: string) =>
    taskActions(status, ['local']).find((a) => a.action === action);
  assert.equal(find('running', 'cancel')?.destructive, true);
  assert.match(find('draft', 'cancel')?.label ?? '', /Cancel/);
  assert.equal(find('awaiting-review', 'request-changes')?.requiresNote, true);
  assert.match(find('ready', 'hold')?.label ?? '', /Hold/);
});

test('blockedLabel: owner-hold reads "On hold", others Blocked', async () => {
  const { blockedLabel } = await dashboard();
  assert.equal(blockedLabel('owner-hold: later'), 'On hold');
  assert.equal(blockedLabel('owner-hold'), 'On hold');
  assert.equal(blockedLabel('dependency cancelled: t1'), 'Blocked');
  assert.equal(blockedLabel(null), 'Blocked');
  assert.equal(blockedLabel(undefined), 'Blocked');
  assert.equal(blockedLabel(''), 'Blocked');
});

test('cancelled chip: status-tone authority — idle tone, neutral class, "-" symbol, Cancelled label', async () => {
  const { stateTone, stateMeta, STATE_LABELS } = await dashboard();
  const { statusToneOf } = await import('../src/status-tone.ts');
  assert.equal(STATE_LABELS.cancelled, 'Cancelled');
  // Architect ruling (R-H20 authority): cancelled is a neutral
  // terminal — idle tone, "-" symbol — never a failure.
  assert.equal(stateTone('cancelled'), 'idle');
  assert.deepEqual(stateMeta('cancelled'), { className: 'state-neutral', label: 'Cancelled' });
  assert.deepEqual(statusToneOf('cancelled'), { tone: 'idle', symbol: '-', label: 'Cancelled' });
  const chip = src('state-chip.ts');
  assert.match(chip, /statusToneOf/);
  // WUX-07: one badge = tone icon + the shared label (never colour alone).
  assert.match(chip, /statusLabel/);
});

test('postTaskCommand sends lifecycle bodies verbatim and returns follow-up fields', async () => {
  const mod = await import('../src/api.ts');
  const calls: Array<{ url: string; body: unknown }> = [];
  const original = globalThis.fetch;
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input.url;
    calls.push({ url, body: init?.body ? JSON.parse(String(init.body)) : null });
    const isDelete = String(init?.body ?? '').includes('"delete"');
    const body = isDelete
      ? { taskId: 't1', deleted: true }
      : String(init?.body ?? '').includes('"request-changes"')
        ? { task: { id: 't1', status: 'rejected' }, followUp: { id: 't1-r1', status: 'ready', retryOf: 't1' } }
        : String(init?.body ?? '').includes('"retry"')
          ? { task: { id: 't1-r1', status: 'ready', retryOf: 't1' }, retryOf: 't1' }
          : { task: { id: 't1', status: 'cancelled' } };
    return new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } });
  }) as typeof fetch;
  try {
    const cancel = await mod.postTaskCommand('t1', { command: 'cancel', reason: 'drop' });
    assert.equal(cancel.ok, true);
    if (cancel.ok) assert.equal(cancel.value.status, 'cancelled');

    const rc = await mod.postTaskCommand('t1', { command: 'request-changes', note: 'fix' });
    assert.equal(rc.ok, true);
    if (rc.ok) {
      assert.equal(rc.value.status, 'rejected');
      assert.equal(rc.value.followUp?.id, 't1-r1');
    }

    const retry = await mod.postTaskCommand('t1', { command: 'retry' });
    assert.equal(retry.ok, true);
    if (retry.ok) {
      assert.equal(retry.value.retryOf, 't1');
      assert.equal(retry.value.task.id, 't1-r1');
    }

    const del = await mod.postTaskCommand('t1', { command: 'delete' });
    assert.equal(del.ok, true);
    if (del.ok) assert.equal(del.value.deleted, true);

    assert.deepEqual(calls.map((c) => c.body), [
      { command: 'cancel', reason: 'drop' },
      { command: 'request-changes', note: 'fix' },
      { command: 'retry' },
      { command: 'delete' },
    ]);
    assert.ok(calls.every((c) => c.url === '/v1/tasks/t1/commands'));
  } finally {
    globalThis.fetch = original;
  }
});

test('rendered tasks: row menu button + items, cancelled chip, on-hold label', { skip: available ? false : SKIP_MSG }, async () => {
  const React = (await import('react')).default;
  const { renderToStaticMarkup } = await import('react-dom/server');
  const mod = await import('../src/tasks-view.ts');
  const tasks = [
    { id: 't1', projectId: 'p1', status: 'draft', title: 'Draft one', attempt: 0 },
    { id: 't2', projectId: 'p1', status: 'cancelled', title: 'Gone', attempt: 0 },
    { id: 't3', projectId: 'p1', status: 'blocked', title: 'Held', attempt: 0, blockedReason: 'owner-hold: later' },
  ];
  const html = renderToStaticMarkup(React.createElement(mod.TasksView, {
    tasks, filter: 'all', query: '', scopes: ['local'],
    onOpenTask: () => undefined, onToggleMenu: () => undefined, onTaskCommand: () => undefined, onEditTask: () => undefined,
  }));
  assert.match(html, /aria-haspopup="menu"/);
  assert.match(html, /aria-label="More actions for t1"/);
  assert.match(html, /Cancelled/);
  assert.match(html, /br-state-idle/);
  assert.match(html, /On hold/);
  assert.doesNotMatch(html, /! On hold/, 'the chip symbol is the only "!"');
});

test('an open row menu renders the shared floating RowMenu with taskActions items (not clipped in the cell)', { skip: available ? false : SKIP_MSG }, async () => {
  const React = (await import('react')).default;
  const { renderToStaticMarkup } = await import('react-dom/server');
  const mod = await import('../src/tasks-view.ts');
  const html = renderToStaticMarkup(React.createElement(mod.TasksView, {
    tasks: [{ id: 't1', projectId: 'p1', status: 'draft', title: 'Draft one', attempt: 0 }], filter: 'all', query: '', scopes: ['local'],
    openMenuTaskId: 't1', onOpenTask: () => undefined, onToggleMenu: () => undefined, onTaskCommand: () => undefined, onEditTask: () => undefined,
  }));
  assert.match(html, /class="lc-menu menu-popover"[^>]*role="menu"/, 'fixed-position popover class, so table overflow cannot clip it');
  assert.match(html, /role="menuitem"/);
  assert.match(html, /aria-expanded="true"/);
  // Esc / outside click / scroll handling lives in the shared RowMenu.
  assert.match(src('primitives-view.ts'), /e\.key === 'Escape'/);
});

test('approvals: request-changes confirm names follow-up and requires a note', () => {
  const view = src('approvals-view.ts');
  assert.match(view, /kind: 'request-changes'/);
  assert.match(view, /Request changes/);
  assert.match(view, /creates follow-up task/);
  assert.match(view, /onOpenRequestChanges/);
  const main = src('main.tsx');
  assert.match(main, /command: 'request-changes'/);
  assert.match(main, /onOpenRequestChanges=\{openRequestChanges\}/);
});

test('main.tsx sheet: confirm for cancel/delete, edit form with cycle surface, in-flight set', () => {
  const main = src('main.tsx');
  const model = src('tasks-model.ts');
  assert.match(main, /lc-actions/);
  assert.match(model, /The worker is stopped; its branch and checkout are kept\./);
  assert.match(main, /ModalDialog/, 'the edit form lives in the shared modal dialog (3.1)');
  assert.match(main, /dependsOn/);
  assert.match(main, /dependency cycle/);
  assert.match(main, /lc-toast/);
  assert.match(main, /confirmDelete|delete.*confirm|Confirm delete/);
});

test('styles.css styles the lifecycle controls inside its cascade layers', () => {
  const css = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
  assert.match(css, /@layer legacy, system;/);
  assert.match(css, /\.lc-actions\s*[,{]/);
  assert.match(css, /\.lc-menu[^{]*\{/);
  assert.match(css, /\.lc-confirm\s*\{/);
});
