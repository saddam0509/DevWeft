// tui-agents-command-center: keymap reachability, F-keys, store selectors, client additions, parsers.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BINDINGS, keyToken, paletteCommands, pasteClean, resolveKey, splitFnKeys, textMode } from './keymap.ts';
import type { Scope } from './keymap.ts';
import { CONN_TABS, SET_TABS, agentItems, agentRows, counts, levelFor, needsYou, reduce } from './store.ts';
import type { WsState } from './store.ts';
import { busyState } from './fixture.test-helper.ts';
import { createWorkspaceClient } from './client.ts';
import { flatten, setupRows, vaultRows } from './tables.ts';
import { parseCpu, parseMem, parseNet } from './sysinfo.ts';
import { PONYTAIL_PROMPTS, chatRoutes, mergeToast, unknownChatCommand } from './app.ts';
import { installFnKeyFilter, streamChatFor } from '../../cli/index.ts';
import { EventEmitter } from 'node:events';

const allStates = (): WsState[] => [
  busyState({}), busyState({ agentTab: 'diff' }), busyState({ agentFocus: 'pane' }), busyState({ screen: 'center' }), busyState({ screen: 'chat' }), busyState({ screen: 'chat', chatFocus: 'input' }),
  ...CONN_TABS.map((t) => busyState({ screen: 'conn', connTab: t })), ...SET_TABS.map((t) => busyState({ screen: 'settings', setTab: t })),
];

test('no key is bound twice in one scope', () => {
  const seen = new Map<string, string>();
  for (const b of BINDINGS) for (const k of b.keys) {
    const at = `${b.scope}|${k}`;
    assert.ok(!seen.has(at), `${at}: ${seen.get(at)} and ${b.id}`);
    seen.set(at, b.id);
  }
});

test('every binding is reachable: by its key on some screen, or from the palette', () => {
  const reached = new Set<string>();
  for (const s of allStates()) {
    for (const b of BINDINGS) for (const k of b.keys) if (resolveKey(s, k)?.id === b.id) reached.add(b.id);
    for (const b of paletteCommands(s, '')) reached.add(b.id);
  }
  // movement in a text field is the arrow keys; check a list state for them
  for (const b of BINDINGS) assert.ok(reached.has(b.id), b.id);
});

test('F1–F5 and digits switch screens; digits type when an input is focused', () => {
  const s = busyState({});
  for (const [k, id] of [['f1', 'agents'], ['f2', 'center'], ['f3', 'chat'], ['f4', 'conn'], ['f5', 'settings'], ['1', 'agents'], ['5', 'settings']]) assert.equal(resolveKey(s, k!)?.id, `screen.${id}`, k);
  const pane = busyState({ agentFocus: 'pane' });
  assert.ok(textMode(pane));
  assert.equal(resolveKey(pane, '2'), null);
  assert.equal(resolveKey(pane, 'f2')?.id, 'screen.center');
  assert.equal(resolveKey(pane, 'ctrl-p')?.id, 'agents.ponytail');
  assert.equal(resolveKey(pane, 'ctrl-q')?.id, 'back');
});

test('splitFnKeys takes xterm and linux-console F1–F5 out of a chunk', () => {
  assert.deepEqual(splitFnKeys('\x1bOP'), { keys: ['f1'], rest: '' });
  assert.deepEqual(splitFnKeys('a\x1b[15~b\x1bOS'), { keys: ['f5', 'f4'], rest: 'ab' });
  assert.deepEqual(splitFnKeys('\x1b[A'), { keys: [], rest: '\x1b[A' });
  assert.equal(keyToken('\r', { return: true, shift: true }), 'shift-enter');
});

test('installFnKeyFilter reports F-keys and passes other data on', () => {
  const em = new EventEmitter() as unknown as NodeJS.ReadStream;
  const data: string[] = [];
  em.on('data', (d: Buffer | string) => data.push(String(d)));
  const keys: string[] = [];
  const off = installFnKeyFilter(em, (k) => keys.push(k));
  em.emit('data', Buffer.from('\x1bOQ'));
  em.emit('data', Buffer.from('jk'));
  off();
  assert.deepEqual(keys, ['f2']);
  assert.deepEqual(data, ['jk']);
  assert.equal(streamChatFor({ request: () => null }), undefined);
});

test('agent rows: one per session or active task; other projects collapse; Ponytail defaults to full (local)', () => {
  const s = busyState({});
  const rows = agentRows(s);
  assert.deepEqual(rows.filter((r) => r.projectId === 'devweft').map((r) => r.name).sort(), ['T-2', 'login', 'scratch']);
  const items = agentItems(s);
  assert.deepEqual(items.filter((i) => i.kind === 'project').map((i) => (i as { projectId: string }).projectId), ['todo-app', 'empty']);
  assert.deepEqual(levelFor(s, 'devweft'), { level: 'full', local: true });
  const opened = reduce(s, { type: 'patch', patch: { expanded: ['todo-app'], tasks: [...s.tasks!, { id: 'T-6', projectId: 'todo-app', status: 'running', attempt: 1 }] } });
  assert.ok(agentItems(opened).some((i) => i.kind === 'agent' && i.row.projectId === 'todo-app'));
  assert.equal(counts(s).review, 1);
  assert.deepEqual(needsYou(s).map((n) => n.id), ['review', 'fill', 'merge']);
  // A passed review waits for the person to integrate it, as the web's "Ready to integrate".
  const reviewed = reduce(s, { type: 'patch', patch: { tasks: [...s.tasks!, { id: 'T-7', projectId: 'devweft', title: 'Passed one', status: 'reviewed', attempt: 1 }] } });
  const item = needsYou(reviewed).find((n) => n.id === 'integrate');
  assert.deepEqual([item?.taskId, item?.key, item?.label], ['T-7', 'i', 'integrate']);
});

test('client: quality 404 ⇒ unavailable; PUT sends { ponytail }; vault rows never carry a secret', async () => {
  const calls: Array<[string, string, unknown]> = [];
  const client = createWorkspaceClient(async (m, p, b) => {
    calls.push([m, p, b]);
    if (p.endsWith('/quality') && m === 'GET') return { ok: false, message: 'not found' };
    if (p.startsWith('/v1/vault/status')) return { ok: true, value: { unlocked: true } };
    if (p.startsWith('/v1/vault/keys')) return { ok: true, value: { rows: [{ id: 'k1', provider: 'openai', label: 'me', fingerprint: 'ab12', secret: 'sk-XYZ' }], total: 1 } };
    return { ok: true, value: {} };
  });
  const q = await client.quality('p1');
  assert.ok(!q.ok && q.unavailable);
  await client.setQuality('p1', 'ultra');
  assert.deepEqual(calls.at(-1), ['PUT', '/v1/projects/p1/quality', { ponytail: 'ultra' }]);
  const v = await client.table('vault', { projectId: null, query: '' });
  assert.ok(v.ok);
  assert.ok(!JSON.stringify(v.value.map((r) => [r.cells, r.detail])).includes('sk-XYZ'));
  assert.deepEqual(flatten({ apiKey: 'sk-1', a: { token: 't' }, n: 1 }), [['apiKey', '•••• (hidden)'], ['a.token', '•••• (hidden)'], ['n', '1']]);
  assert.equal(vaultRows({ rows: [] }).length, 0);
});

test('chat routes follow the web: enabled providers with a base URL, agent CLIs with their prompt flag', () => {
  const r = chatRoutes([{ id: 'omni', kind: 'custom', baseUrl: 'http://x/v1', models: ['m1'] }, { id: 'off', baseUrl: 'http://y', enabled: false }, { id: 'ollama', kind: 'local', baseUrl: 'http://z' }],
    [{ id: 'opencode', command: ['opencode'] }, { id: 'claude-code', command: ['claude'] }]);
  assert.deepEqual(r.map((x) => [x.adapter, x.model, x.costClass, x.command ?? '']), [
    // Free routes first (the default is routes[0]); order within each group is kept.
    ['http-openai', '', 'free', ''], ['native-cli', 'opencode', 'free', 'opencode run'], ['http-openai', 'm1', 'unknown', ''], ['native-cli', 'claude-code', 'unknown', 'claude -p'],
  ]);
});

test('Ponytail review/audit/debt send the agreed lines', () => {
  assert.equal(PONYTAIL_PROMPTS['pt.review'], 'Ponytail review: review your current diff for over-engineering and unneeded code; reply with findings only.');
  assert.match(PONYTAIL_PROMPTS['pt.audit'], /whole repository/);
  assert.match(PONYTAIL_PROMPTS['pt.debt'], /TODOs/);
});

test('sysinfo parsers read /proc text', () => {
  assert.deepEqual(parseCpu('cpu  10 0 10 80 0 0 0 0\ncpu0 1 1 1 1'), { busy: 20, idle: 80 });
  assert.deepEqual(parseNet('h1\nh2\n  lo: 5 0 0 0 0 0 0 0 5\n eth0: 100 0 0 0 0 0 0 0 40 0'), { rx: 100, tx: 40 });
  assert.deepEqual(parseMem('MemTotal: 1000 kB\nMemAvailable: 250 kB'), { used: 750 * 1024, total: 1000 * 1024 });
});

const _scopes: Scope[] = ['global'];
void _scopes;

test('setup rows say whether a local server or gateway is reachable', () => {
  const states = setupRows({ localServers: [{ id: 'ollama', reachable: true }, { id: 'lmstudio', reachable: false }] }).map((r) => r.cells[1]);
  assert.deepEqual(states, ['reachable', 'not reachable']);
});

test('ACT-40 setup rows give a CLI version and sign-in, and the quality stack its versions and next step', async () => {
  const { qualityRows } = await import('./tables.ts');
  const cli = setupRows({ agents: [{ id: 'opencode', installed: true, version: 'opencode v2.6.6', models: ['a', 'b'] }, { id: 'gemini', installed: false }] }).map((r) => r.cells[1]);
  assert.deepEqual(cli, ['opencode v2.6.6 · 2 models', 'not installed']);
  const q = qualityRows({ openspec: { installed: true, version: '1.2.0', initialised: false }, graphify: { installed: false }, ponytail: { level: 'full' } }).map((r) => r.cells[1]);
  assert.deepEqual(q, ['1.2.0 · not set up — o sets it up', 'not installed — i installs it', 'level full']);
});

test('a local provider with no declared models takes them from discovery of the same server', () => {
  const [r] = chatRoutes([{ id: 'ollama', kind: 'local', baseUrl: 'http://127.0.0.1:11434/v1' }], [], [{ url: 'http://127.0.0.1:11434', models: [{ id: 'qwen3:4b' }] }]);
  assert.equal(r!.model, 'qwen3:4b');
});

test('client: dashboard asks for the current project, or the workspace without one', async () => {
  const paths: string[] = [];
  const client = createWorkspaceClient(async (_m, p) => { paths.push(p); return { ok: true, value: {} }; });
  await client.dashboard('p1');
  await client.dashboard(null);
  assert.deepEqual(paths, ['/v1/dashboard?projectId=p1', '/v1/dashboard']);
});

test('chats are scoped to the current project, as in the web', async () => {
  const { visibleChats, chatSession, currentProject } = await import('./store.ts');
  const s = busyState({});
  const pid = currentProject(s)!;
  const mk = (id: string, projectId: string | null) => ({ id, projectId, title: id, adapter: 'native-cli', model: 'm', costClass: 'free', policy: 'free-only', updatedAt: 1 });
  const st = reduce(s, { type: 'patch', patch: { chats: [mk('mine', pid), mk('other', 'elsewhere'), mk('none', null)], chatSel: 'other' } });
  assert.deepEqual(visibleChats(st).map((c) => c.id), ['mine']);
  assert.equal(chatSession(st), null, 'a selection from another project is not shown');
});

test('approve dialog summary lists what changed before the verdict', async () => {
  const { diffSummaryLines } = await import('./diff.ts');
  const f = (path: string, added: number, removed: number) => ({ path, change: 'M' as const, added, removed, lines: [], hunkStarts: [] });
  const lines = diffSummaryLines([f('a.py', 3, 1), f('b.py', 2, 0), f('c.py', 1, 1)], 2);
  assert.equal(lines[0], '3 files changed · +6 −2');
  assert.deepEqual(lines.slice(1, 4), ['  M a.py  +3 −1', '  M b.py  +2 −0', '  … 1 more']);
  assert.equal(lines.at(-1), 'full diff: n to close, then d (ctrl+d in Agents)');
  assert.deepEqual(diffSummaryLines([]), ['No changes found for this task.']);
});

test('KEY-20 a multi-line paste keeps its lines; the filter gets one line; control bytes drop', () => {
  assert.equal(pasteClean('first line\r\nsecond\tline\x07', false), 'first line\nsecond line');
  assert.equal(pasteClean('a\nb\n', true), 'a b');
});

test('KEY-16 a mistyped chat command is caught; known commands and paths are not', () => {
  assert.equal(unknownChatCommand('/zzz'), '/zzz');
  assert.equal(unknownChatCommand('/brs'), null);
  assert.equal(unknownChatCommand('/usr/bin is a path'), null);
  assert.equal(unknownChatCommand('hello'), null);
});

test('KEY-05 the Diff tab owns n/N hunk and ]/[ file jumps; elsewhere n is still new task', async () => {
  const { diffAnchors, jumpAnchor, parseUnifiedDiff } = await import('./diff.ts');
  const files = parseUnifiedDiff([
    'diff --git a/a.py b/a.py', '--- a/a.py', '+++ b/a.py', '@@ -1,2 +1,2 @@', ' x', '-y', '+z', '@@ -9,1 +9,1 @@', '-p', '+q',
    'diff --git a/b.py b/b.py', '--- a/b.py', '+++ b/b.py', '@@ -1 +1 @@', '-m', '+n',
  ].join('\n'));
  const a = diffAnchors(files);
  // summary 0, blank 1, a.py 2, @@ 3, x 4, -y 5, +z 6, @@ 7, -p 8, +q 9, blank 10, b.py 11, @@ 12
  assert.deepEqual(a.files, [2, 11]);
  assert.deepEqual(a.hunks, [3, 7, 12]);
  assert.equal(jumpAnchor(a.hunks, 3, 1), 7);
  assert.equal(jumpAnchor(a.hunks, 7, -1), 3);
  assert.equal(jumpAnchor(a.hunks, 12, 1), 12);
  const s = busyState({ agentFocus: 'list', agentTab: 'diff' });
  assert.equal(resolveKey(s, 'n')?.id, 'diff.nextHunk');
  assert.equal(resolveKey(s, ']')?.id, 'diff.nextFile');
  assert.equal(resolveKey(busyState({ agentFocus: 'list', agentTab: 'chat' }), 'n')?.id, 'agents.newTask');
});

test('one-click merge toast names tasks left unapproved', () => {
  assert.equal(mergeToast({ status: 'up-to-date', approved: [], skipped: [] }, 'main'), 'already merged');
  assert.equal(mergeToast({ status: 'merged', approved: ['a'], skipped: [] }, 'main'), 'merged into main; approved 1 task(s)');
  assert.equal(
    mergeToast({ status: 'merged', approved: ['a'], skipped: [{ taskId: 'b', reason: 'illegal-transition' }] }, 'main'),
    'merged into main; approved 1 task(s). Not approved: b — illegal-transition',
  );
});

test('setup shows auto-integrate and a changes it', async () => {
  const s = busyState({ screen: 'settings', setTab: 'setup' });
  assert.equal(resolveKey(s, 'a')?.id, 'setup.auto');
  const client = createWorkspaceClient(async (_m, p) => ({ ok: true, value: p.endsWith('/auto-integrate') ? { enabled: true } : {} }));
  const t = await client.table('setup', { projectId: 'p1', query: '' });
  assert.ok(t.ok && t.value.some((r) => r.key === 'auto-integrate' && String(r.cells[1]).startsWith('on')));
});

test('u undoes only an integrated task', async () => {
  const { canRun } = await import('./keymap.ts');
  const base = busyState({ screen: 'center' });
  const at = (status: string) => ({ ...base, tasks: [{ ...base.tasks![0]!, status }] });
  const b = resolveKey(at('integrated'), 'u')!;
  assert.equal(b.id, 'center.undo');
  assert.equal(canRun(at('integrated'), b), null);
  assert.match(canRun(at('reviewed'), b) ?? '', /cannot undo/);
});
