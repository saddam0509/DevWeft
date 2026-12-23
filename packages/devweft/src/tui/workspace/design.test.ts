// agent-progress-board (TUI): brand canvas, chat line colours, progress view.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { counts, createWsState, progressRows, reduce } from './store.ts';
import type { WsState } from './store.ts';
import { wsPalette } from './theme.ts';
import { paintWorkspace } from './render.ts';
import { chatLines } from './chat.ts';
import { toolLine } from './client.ts';
import { resolveKey } from './keymap.ts';
import { hitTest, PROGRESS_ROW_Y } from './layout.ts';

const backgrounds = (s: WsState): Set<string | undefined> => new Set(paintWorkspace(s, 0).runs().flat().map((r) => r.bg));

test('dark truecolor/256 paint every cell; 16 and none keep the terminal background', () => {
  const empty = { projects: [], tasks: [], sessions: [] };
  for (const [depth, canvas] of [['truecolor', '#090E1C'], ['256', 'ansi256(233)']] as const) {
    const bg = backgrounds(createWsState({ ...empty, depth }));
    assert.ok(bg.has(canvas), depth);
    assert.ok(!bg.has(undefined), `${depth}: no unpainted cell`);
  }
  assert.ok(!backgrounds(createWsState({ ...empty, depth: '16' })).has('black'));
  assert.deepEqual([...backgrounds(createWsState({ ...empty, depth: 'none' }))], [undefined]);
  for (const theme of ['light', 'high-contrast'] as const) assert.equal(wsPalette(theme, 'truecolor').canvas, undefined);
});

test('chat lines: each kind has its own glyph and colour', () => {
  const p = wsPalette('dark', 'truecolor');
  const out = chatLines(p, [
    { who: 'you', tone: 'you', text: 'fix src/a.ts' },
    { who: 'agent', tone: 'agent', text: 'Looking.\n- a bullet\n@@ -1 +1 @@\n-old\n+new' },
    toolLine({ tool: 'Edit', args: { file_path: 'src/a.ts', old_string: 'a', new_string: 'b\nc' }, result: 'done' }),
    toolLine({ tool: 'shell', args: 'npm test', result: 'boom', failed: true }),
    { who: 'status', tone: 'ctrl', text: 'ready -> running' },
  ], 60);
  const run = (text: string) => out.flat().find((r) => r.text === text);
  assert.equal(run('▌ ')?.fg, p.borderFocus);
  assert.equal(run('▌ ')?.bg, p.selBgDim);
  assert.equal(run('src/a.ts')?.fg, p.ready);
  assert.equal(run('✦ ')?.fg, p.agent);
  assert.equal(run('- a bullet')?.fg, p.text, 'prose bullets are not diff lines');
  assert.equal(run('-old')?.fg, p.diffDel);
  assert.equal(run('+new')?.fg, p.diffAdd);
  assert.equal(run('@@ -1 +1 @@')?.fg, p.hunk);
  assert.equal(run('Edit')?.fg, p.waiting);
  assert.equal(run('Edit')?.bold, true);
  assert.equal(run(' +2')?.fg, p.diffAdd);
  assert.equal(run(' −1')?.fg, p.diffDel);
  assert.equal(run('  ✓ ')?.fg, p.done);
  assert.equal(run('  ✗ ')?.fg, p.failed);
  assert.equal(run('ready -> running')?.italic, true);
});

const busy = (scope: string | null): WsState => createWsState({
  cols: 120, rows: 30, scope,
  projects: [{ id: 'a', path: '/a', branch: 'main' }, { id: 'b', path: '/b', branch: 'main' }],
  tasks: [{ id: 't1', projectId: 'a', status: 'running', title: 'Add login', attempt: 1 }, { id: 't2', projectId: 'b', status: 'leased', title: 'Other', attempt: 1 }],
  agents: [{ taskId: 't1', title: 'Add login', model: 'omniroute/coding-free-fallback', state: 'running', startedAt: 1000, attempt: 1 }, { taskId: 't2', title: 'Other', model: 'x/y', state: 'leased', startedAt: null, attempt: 1 }],
  sessions: [
    { id: 's1', projectId: 'a', taskId: null, agentId: 'opencode', model: null, name: 'scratch', cwd: '/a', branch: null, worktree: null, status: 'running', exitCode: null, createdAt: 1000 },
    { id: 's3', projectId: 'a', taskId: null, agentId: 'shell', model: null, name: 'term', cwd: '/a', branch: null, worktree: null, status: 'running', exitCode: null, createdAt: 1000 },
    { id: 's2', projectId: 'a', taskId: null, agentId: 'shell', model: null, name: 'old', cwd: '/a', branch: null, worktree: null, status: 'exited', exitCode: 0, createdAt: 1 },
  ],
  activity: { 'task:t1': 'Edit src/login.ts' },
});

test('progress view: rows are filtered to the project and include live agent sessions only (no plain shells)', () => {
  assert.deepEqual(progressRows(busy('a')).map((r) => r.key), ['task:t1', 'session:s1']);
  assert.deepEqual(progressRows(busy(null)).map((r) => r.key), ['task:t1', 'task:t2', 'session:s1']);
  const s = { ...busy('a'), progress: true };
  const text = paintWorkspace(s, 253_000).lines().join('\n');
  for (const want of ['omniroute/coding-free-fallback', 'Add login', 'running', '4m12s', 'Edit src/login.ts']) assert.ok(text.includes(want), want);
  assert.equal(resolveKey(s, 'enter')?.id, 'progress.open');
  assert.equal(resolveKey(busy('a'), '4')?.id, 'view.progress');
  assert.deepEqual(hitTest(s, 5, PROGRESS_ROW_Y + 2), { kind: 'progress-row', index: 1 });
  assert.equal(reduce(s, { type: 'move', delta: 9 }).progressSel, 1);
});

test('progress view: empty state names the project', () => {
  const s = createWsState({ cols: 120, rows: 30, progress: true, scope: 'b', agents: [], tasks: [], sessions: [] });
  assert.ok(paintWorkspace(s, 0).lines().join('\n').includes('No agent is working on b. Press 3 for tasks, n to start one.'));
});

test('focusing sessions shows the terminal; back to tasks shows the chat; blocked is counted', () => {
  let s = createWsState({ tab: 'diff' });
  s = reduce(s, { type: 'focus', focus: 'sessions' });
  assert.equal(s.tab, 'terminal');
  s = reduce(s, { type: 'focus', focus: 'tasks' });
  assert.equal(s.tab, 'chat');
  const t = (id: string, status: string) => ({ id, projectId: 'p', status, title: id }) as never;
  assert.equal(counts(createWsState({ tasks: [t('a', 'blocked'), t('b', 'running')] })).blocked, 1);
});

test('chat shows task checkout paths relative to the checkout', async () => {
  const { shortPaths } = await import('./chat.ts');
  const root = '/tmp/x/e2e-home-1/data/checkouts/habit-tracker/add-readme';
  assert.equal(shortPaths(`${root}/HABITS.md`), './HABITS.md');
  assert.equal(shortPaths(`cd ${root} && ls`), 'cd . && ls');
  assert.equal(shortPaths('/home/u/other/file.ts'), '/home/u/other/file.ts');
});
