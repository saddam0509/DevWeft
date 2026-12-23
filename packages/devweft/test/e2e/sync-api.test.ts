// SYNC-* and API-level cases from docs/acceptance/TEST-CASES-2026-12.md. "Web" writes go through
// the packages/web client functions against a real isolated controller; "TUI" reads come from the
// real `devweft tui` in tmux, asserting only text that any TUI design must show. Cases for features
// for unmerged features are skipped with the owning OpenSpec change.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { startController, waitFor, type Controller } from './harness/controller.ts';
import { TmuxTui } from './harness/tui.ts';
import { buildRepo, type Repo } from './harness/git.ts';
import { startFakeProvider, type FakeProvider } from './harness/fake-provider.ts';

const web = await import('../../../web/src/api.ts');
const chat = await import('../../../web/src/ideation.ts');

const NEW_TUI = false; // tui-agents-command-center
const QUALITY = false; // default-quality-stack merged
const noTmux = spawnSync('tmux', ['-V']).status !== 0 && 'tmux not installed';
const SYNC_MS = 10_000;

let c: Controller;
let repo: Repo;
let provider: FakeProvider;
let tui: TmuxTui | undefined;
let restore = (): void => {};

before(async () => {
  repo = buildRepo({ files: { 'README.md': '# existing\n', 'src/app.txt': 'v1\n' }, uncommitted: { 'owner-wip.txt': 'keep\n' } });
  provider = await startFakeProvider();
  c = await startController();
  restore = c.api.installWebFetch();
});
after(async () => {
  restore();
  tui?.kill();
  await c?.stop();
  await provider?.close();
  repo?.remove();
});

function value<T>(r: { ok: boolean; value?: T; message?: string; failure?: { message?: string }; serverMessage?: string | undefined }): T {
  assert.ok(r.ok, r.serverMessage ?? r.message ?? r.failure?.message);
  return r.value as T;
}
/** One long-lived TUI for the sync cases, so they prove live refresh rather than first load. */
async function screen(): Promise<TmuxTui> {
  if (!tui) {
    tui = TmuxTui.forController(c, { cols: 200, rows: 60 });
    await tui.waitFor('sync-existing', 20_000);
  }
  return tui;
}

test('SYNC-01 web registers an existing repo: API has it, working tree untouched', async () => {
  const head = repo.head();
  const event = await c.api.waitForEvent((e) => e.kind === 'project-registered');
  const project = value(await web.registerProject({ id: 'sync-existing', repositoryPath: repo.path, targetBranch: 'main' }));
  assert.equal(project.id, 'sync-existing');
  await event.seen;
  assert.equal(repo.head(), head, 'registration must not commit to main');
  assert.match(repo.dirty(), /owner-wip\.txt/);
  assert.equal(readFileSync(join(repo.path, 'owner-wip.txt'), 'utf8'), 'keep\n');
});

test('SYNC-02 web creates a new project: folder is a git repo and the open TUI shows it', { skip: noTmux }, async () => {
  const t = await screen();
  const path = join(c.home, 'sync-new');
  value(await web.registerProject({ id: 'sync-new', repositoryPath: path, targetBranch: 'main', create: true }));
  assert.ok(existsSync(join(path, '.git')));
  await t.waitFor('sync-new', SYNC_MS);
  // Task rows live on F2 Command Center, per project: switch to the new one (p) so SYNC-03..05 watch it.
  t.sendKeys('F2');
  await t.waitFor('IN REVIEW');
  t.sendKeys('p');
  await t.waitFor('›  sync-new  ›  Command Center', SYNC_MS);
});

test('SYNC-03 web creates a task: event within 2 s, TUI shows the title', { skip: noTmux }, async () => {
  const t = await screen();
  // Creation is announced as spec-linked; no 'task-created' event exists in the product.
  const event = await c.api.waitForEvent((e) => e.kind === 'spec-linked' && e.taskId === 'sync-t1');
  const task = value(await web.createTask({ projectId: 'sync-new', id: 'sync-t1', title: 'Zebra sync probe', changeName: 'sync-change' }));
  assert.equal(task.status, 'draft');
  await event.seen;
  await t.waitFor('Zebra sync probe', SYNC_MS);
});

test('SYNC-04 web status change (cancel) reaches the TUI', { skip: noTmux }, async () => {
  const t = await screen();
  assert.doesNotMatch(t.capture(), /cancelled/);
  const task = value(await web.postTaskCommand('sync-t1', { command: 'cancel' }));
  assert.equal(task.status, 'cancelled');
  await t.waitFor(/cancelled/, SYNC_MS);
});

test('SYNC-05 a task created by the CLI is in the web list and the TUI', { skip: noTmux }, async () => {
  const t = await screen();
  const r = c.cli('task', 'plan', '--project', 'sync-new', '--id', 'sync-t2', '--objective', 'Do it', '--acceptance', 'Done', '--change', 'sync-change');
  assert.equal(r.status, 0, r.stderr);
  const page = value(await web.listTasks('sync-new', { limit: 100, offset: 0 }));
  assert.ok(page.rows.some((row) => row.id === 'sync-t2'));
  await t.waitFor(/sync-t2|Do it/, SYNC_MS);
});

test('NEG-07 dirty working tree: task creation is refused and the owner file is untouched', async () => {
  const head = repo.head();
  const r = await c.api.request('POST', '/v1/tasks', { projectId: 'sync-existing', id: 'dirty-t', title: 'Dirty', changeName: 'sync-change' });
  assert.ok(r.status >= 400 && r.status < 500, JSON.stringify(r.body));
  assert.match(JSON.stringify(r.body), /working tree is dirty[\s\S]*owner-wip\.txt/);
  assert.equal((await c.api.ok('GET', '/v1/tasks?project=sync-existing')).total, 0);
  assert.equal(repo.head(), head);
  assert.equal(readFileSync(join(repo.path, 'owner-wip.txt'), 'utf8'), 'keep\n');
});

test('SYNC-06 chat: create, streamed reply, rename, delete (web client, stand-in provider)', async () => {
  const created = value(await chat.createIdeationSession({ projectId: 'sync-existing', adapter: 'http-openai', model: 'stand-in', baseUrl: provider.baseUrl, costClass: 'free', policy: 'free-only' }));
  const id = created.session.id;
  let streamed = '';
  const reply = await chat.streamIdeationMessage(id, 'I want a habit tracker', (d) => { streamed += d; });
  assert.ok(reply.ok, JSON.stringify(reply));
  assert.equal(streamed, 'Stand-in reply: who are the users?');
  assert.deepEqual(provider.requests.at(-1)?.stream, true);
  const stored = value(await chat.getIdeationSession(id));
  assert.deepEqual(stored.messages.map((m) => [m.role, m.content]), [['user', 'I want a habit tracker'], ['assistant', streamed]]);
  value(await chat.renameIdeationSession(id, 'Habit chat'));
  assert.equal(value(await chat.listIdeationSessions()).find((s) => s.id === id)?.title, 'Habit chat');
  value(await chat.deleteIdeationSession(id));
  assert.equal(value(await chat.listIdeationSessions()).some((s) => s.id === id), false);
});

test('NEG-10 free-only chat refuses a paid route without calling the provider', async () => {
  const calls = provider.requests.length;
  const r = await chat.createIdeationSession({ adapter: 'http-openai', model: 'paid-model', baseUrl: provider.baseUrl, costClass: 'paid', policy: 'free-only' });
  assert.equal(r.ok, false);
  assert.match(r.ok ? '' : r.message, /free-only/);
  assert.equal(provider.requests.length, calls);
});

test('SYNC-07 provider: create, test, disable, enable, delete', async () => {
  value(await web.createProviderRecord({ id: 'stand-in', kind: 'custom', displayName: 'Stand-in', baseUrl: provider.baseUrl }));
  const tested = await c.api.request('POST', '/v1/providers/stand-in/test', {});
  assert.equal(tested.status, 200, JSON.stringify(tested.body));
  assert.equal(value(await web.setProviderEnabled('stand-in', false)).enabled, false);
  assert.equal(value(await web.listProviders()).find((p) => p.id === 'stand-in')?.enabled, false);
  assert.equal(value(await web.setProviderEnabled('stand-in', true)).enabled, true);
  await c.api.ok('DELETE', '/v1/providers/stand-in');
  assert.equal(value(await web.listProviders()).some((p) => p.id === 'stand-in'), false);
});

test('NEG-03 bad input is refused with a message and changes nothing', async () => {
  const total = (await c.api.ok('GET', '/v1/tasks?project=sync-new&limit=1')).total;
  for (const body of [
    { projectId: 'sync-new', id: 'no-change' },
    { projectId: 'sync-new', id: 'bad-change', changeName: '../x' },
  ]) {
    const r = await c.api.request('POST', '/v1/tasks', body);
    assert.equal(r.status, 400, JSON.stringify(r.body));
    assert.match(JSON.stringify(r.body), /changeName/);
  }
  const project = await c.api.request('POST', '/v1/projects', { id: 'nope', repositoryPath: join(c.home, 'missing') });
  assert.ok(project.status >= 400 && project.status < 500, JSON.stringify(project.body));
  assert.equal((await c.api.ok('GET', '/v1/tasks?project=sync-new&limit=1')).total, total);
  assert.equal((await c.api.request('GET', '/v1/tasks')).status, 400, 'task list requires ?project=');
});

test('SYNC-08 projects and tasks survive a controller restart', async () => {
  restore();
  tui?.kill();
  tui = undefined;
  await c.restart();
  restore = c.api.installWebFetch();
  const ids = (await c.api.ok('GET', '/v1/projects?limit=100')).rows.map((p: { id: string }) => p.id).sort();
  assert.deepEqual(ids, ['sync-existing', 'sync-new']);
  const rows = (await c.api.ok('GET', '/v1/tasks?project=sync-new&limit=100')).rows as Array<{ id: string; status: string }>;
  assert.equal(rows.find((r) => r.id === 'sync-t1')?.status, 'cancelled');
});

test('SYNC-09 TUI Ponytail level (ctrl+p) is stored and served to the web', { skip: NEW_TUI || QUALITY || noTmux }, async () => {
  const t = await screen();
  t.sendKeys('F2');
  await t.waitFor('IN REVIEW');
  // SYNC-02 switched to sync-new; after the SYNC-08 restart the TUI may be back on the first project.
  if (!t.capture().includes('›  sync-existing  ›')) {
    t.sendKeys('p');
    await t.waitFor('›  sync-existing  ›  Command Center', SYNC_MS);
  }
  t.sendKeys('F1');
  await t.waitFor('computer'); // F1 (F2's Quality stack also says Ponytail)
  await t.waitFor('◆ Ponytail');
  assert.equal((await c.api.ok('GET', '/v1/projects/sync-existing/quality')).ponytail.level, 'full');
  t.sendKeys('C-p');
  await waitFor(async () => (await c.api.ok('GET', '/v1/projects/sync-existing/quality')).ponytail.level === 'ultra', 'level ultra', SYNC_MS);
});

test('API quality: registration installs OpenSpec and credited Ponytail rules; level persists', { skip: QUALITY }, async () => {
  const fresh = buildRepo();
  try {
    await c.api.ok('POST', '/v1/projects', { id: 'quality', repositoryPath: fresh.path, targetBranch: 'main' });
    const q = await c.api.ok('GET', '/v1/projects/quality/quality');
    assert.equal(q.openspec.initialised, true);
    assert.equal(q.ponytail.level, 'full');
    assert.equal(q.ponytail.installed, true);
    assert.ok(existsSync(join(fresh.path, 'openspec')));
    assert.match(readFileSync(join(fresh.path, 'AGENTS.md'), 'utf8'), /Ponytail/);
    await c.api.ok('PUT', '/v1/projects/quality/quality', { ponytail: 'off' });
    assert.equal((await c.api.ok('GET', '/v1/projects/quality/quality')).ponytail.level, 'off');
    assert.equal((await c.api.request('PUT', '/v1/projects/quality/quality', { ponytail: 'max' })).status, 400);
  } finally { fresh.remove(); }
});

test('TUI-SCR-01/05 F1 Agents is default, F2 is Command Center', { skip: NEW_TUI || noTmux }, async () => {
  const t = await screen();
  await t.waitFor('D E V W E F T');
  await t.waitFor('Ponytail');
  t.sendKeys('F1');
  await t.waitFor('computer');
  t.sendKeys('F2');
  await t.waitFor('IN REVIEW');
  const s = t.capture();
  for (const label of ['RUNNING', 'IN REVIEW', 'READY', 'NEEDS INPUT', 'DONE TODAY', 'FIRST-PASS', 'FREE QUOTA', 'Needs you', 'Activity', 'Providers', 'Specs', 'Quality stack']) assert.ok(s.includes(label), label);
  assert.equal(t.cell(0, 0).bg, '#090e1c');
});
