// Regressions found by driving the workspace in a real PTY (change task 4.2).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PassThrough } from 'node:stream';
import type * as WsApp from './app.ts';
import { recipePlanLines } from './tables.ts';
import { createWsState, sessionForTask } from './store.ts';
import type { WsSession } from './store.ts';
import { bindingById, canRun } from './keymap.ts';
import { newTaskForm, providerForm, taskBody, validate } from './forms.ts';
import { createWorkspaceClient, draftSourceText, toTask } from './client.ts';

test('new-task body omits branch so the controller derives a valid one', () => {
  const form = newTaskForm(createWsState({ projects: [{ id: 'demo', path: '/d', branch: 'main' }], clis: [] }));
  const body = taskBody({ ...form, fields: form.fields.map((f) => (f.key === 'title' ? { ...f, value: 'Add a hello file' } : f)) }, 'ab12');
  assert.equal(body.id, 'add-a-hello-file-ab12');
  assert.equal(body.projectId, 'demo');
  assert.equal(body.branch, undefined);
});

test('a waiting session (CLI asking for approval) can still be attached, answered and killed', () => {
  const session: WsSession = { id: 's1', projectId: 'demo', taskId: 't1', agentId: 'opencode', model: null, name: 'opencode', cwd: '/d', branch: null, worktree: null, status: 'waiting', exitCode: null, createdAt: 1 };
  const s = createWsState({ projects: [{ id: 'demo', path: '/d', branch: 'main' }], tasks: [], sessions: [{ ...session, id: 's0', status: 'killed' }, session], paneKey: 'session:s1', agentFocus: 'pane' });
  for (const id of ['agents.attach', 'agents.send', 'agents.kill']) assert.equal(canRun(s, bindingById(id)), null, id);
  assert.equal(sessionForTask(s, 't1')?.id, 's1');
});

test('an incomplete draft is never reported as started (the scheduler would not promote it)', () => {
  const form = newTaskForm(createWsState({ projects: [{ id: 'demo', path: '/d', branch: 'main' }], clis: [] }));
  const titled = { ...form, fields: form.fields.map((f) => (f.key === 'title' ? { ...f, value: 'X' } : f)) };
  assert.match(validate(titled) ?? '', /Objective and Acceptance/);
  const draft = { id: 't1', projectId: 'demo', status: 'draft', attempt: 0, objective: 'o' };
  const s = createWsState({ projects: [{ id: 'demo', path: '/d', branch: 'main' }], tasks: [draft], screen: 'center' });
  assert.match(canRun(s, bindingById('center.start')) ?? '', /acceptance/);
  assert.equal(canRun({ ...s, tasks: [{ ...draft, acceptance: 'a' }] }, bindingById('center.start')), null);
});

test('editing a non-custom provider offers no models field (the controller refuses even an empty list)', () => {
  const keys = (kind: string) => providerForm({ id: 'p', kind }).fields.map((f) => f.key);
  assert.ok(!keys('local').includes('models'));
  assert.ok(!keys('known').includes('models'));
  assert.ok(keys('custom').includes('models'));
});

test('recipe plan lines name the runner with its source, and anything still missing', () => {
  const runner = { kind: 'overlay', key: 'opencode/x', to: { cost: { input: 0, output: 0 } }, runner: { source: 'https://opencode.ai/docs/zen/' } };
  assert.deepEqual(recipePlanLines({ changes: [{ kind: 'config', key: 'preset' }, runner], missing: [] }), {
    changes: ['config preset', 'Runner: opencode/x (free — https://opencode.ai/docs/zen/)'], count: 2,
  });
  assert.deepEqual(recipePlanLines({ changes: [], missing: [{ kind: 'runner', fix: 'add one' }] }), { changes: ['missing runner: add one'], count: 0 });
});

test('the chat draft result says whether the change was drafted from the conversation or the template (draft-from-conversation)', () => {
  assert.equal(draftSourceText({ drafted: 'model' }), 'drafted from the conversation');
  assert.equal(draftSourceText({ drafted: 'template', draftReason: 'policy: refused' }), 'template draft — policy: refused');
  assert.equal(draftSourceText({ change: 'x' }), '');
});

test('F2 the cursor follows its task when a refreshed list re-sorts (approve, then i integrates the same task)', async () => {
  const { reduce, selectedTask } = await import('./store.ts');
  const t = (id: string, status: string, updatedAt: number) => ({ id, projectId: 'p', title: id, status, updatedAt } as unknown as import('./store.ts').WsTask);
  let s = createWsState({ cols: 120, rows: 40, theme: 'dark', depth: 'truecolor', ascii: false, scope: 'p', clock: '' });
  s = { ...s, screen: 'center', tasks: [t('a', 'awaiting-review', 3), t('b', 'awaiting-review', 2)], centerSel: 0 };
  assert.equal(selectedTask(s)?.id, 'a');
  s = reduce(s, { type: 'patch', patch: { tasks: [t('a', 'reviewed', 4), t('b', 'awaiting-review', 2)] } });
  assert.equal(selectedTask(s)?.id, 'a');
});

test('SCR-04 a code-mode DevWeft call reads as its tool, not raw JSON', async () => {
  const { toolLine } = await import('./client.ts');
  assert.equal(toolLine({ tool: 'execute', args: { code: 'await tools.devweft.task_complete({})' } }).arg, 'devweft task complete');
  assert.equal(toolLine({ tool: 'bash', args: { command: 'ls' } }).arg, 'ls');
});

test('Models price never prints a cost object as JSON', async () => {
  const { modelRows } = await import('./tables.ts');
  const rows = modelRows({ rows: [{ provider: 'p', model: 'm', entry: { cost: { input: 3, output: 15 } } }, { provider: 'p', model: 'f', entry: { cost: { input: 0, output: 0 } } }] });
  assert.equal(String(rows[0]!.cells[2]), '$3/$15');
  assert.equal(String(rows[1]!.cells[2]), 'free');
});

test('ACT-26 account pause reads a duration or a future local time', async () => {
  const { pauseUntil } = await import('./forms.ts');
  const now = Date.UTC(2026, 11, 24, 12, 0);
  assert.equal(pauseUntil('2h', now), now + 2 * 3_600_000);
  assert.equal(pauseUntil('30m', now), now + 30 * 60_000);
  assert.equal(pauseUntil('1D', now), now + 86_400_000);
  assert.equal(pauseUntil('2020-01-01 09:00', now), null);
  assert.equal(pauseUntil('soon', now), null);
  assert.equal(pauseUntil('', now), null);
  assert.ok((pauseUntil('2027-01-01 09:00', now) ?? 0) > now);
});

test('R retry is offered exactly where the server retries: failed, rejected, cancelled — not a held (blocked) task', () => {
  const at = (status: string) => createWsState({ projects: [{ id: 'demo', path: '/d', branch: 'main' }], tasks: [{ id: 't1', projectId: 'demo', status, attempt: 1 }], screen: 'center' });
  for (const ok of ['failed', 'rejected', 'cancelled']) assert.equal(canRun(at(ok), bindingById('center.retry')), null, ok);
  for (const no of ['blocked', 'retryable', 'running']) assert.notEqual(canRun(at(no), bindingById('center.retry')), null, no);
});

test('a task blocked by failed checks can be resumed with s but its hold cannot be released', () => {
  const raw = { id: 't1', projectId: 'demo', status: 'blocked', attempt: 1 };
  const t = toTask({ ...raw, blockedReason: 'checks-failed' })!;
  assert.equal(t.blockedReason, 'checks-failed');
  assert.ok(!('blockedReason' in toTask({ ...raw, blockedReason: null })!));
  const at = (task: typeof t) => createWsState({ projects: [{ id: 'demo', path: '/d', branch: 'main' }], tasks: [task], screen: 'center' });
  assert.equal(canRun(at(t), bindingById('center.release')), 'blocked by checks: press s to resume');
  assert.equal(canRun(at({ ...t, blockedReason: 'owner-hold' }), bindingById('center.release')), null);
  assert.equal(canRun(at(t), bindingById('center.start')), null);
  assert.match(bindingById('center.start').help, /failed checks/);
});

// resume-after-checks-failed 2.3: a fake terminal, so the real key handlers run.
process.env['CI'] = 'false';
process.env['CONTINUOUS_INTEGRATION'] = 'false';
function fakeTerminal() {
  const stdout = Object.assign(new PassThrough(), { columns: 160, rows: 45, isTTY: true });
  const stdin = Object.assign(new PassThrough(), { isTTY: true, setRawMode: () => undefined });
  let buf = '';
  stdout.on('data', (chunk: Buffer) => { buf += chunk.toString('utf8'); });
  // eslint-disable-next-line no-control-regex
  const output = (): string => buf.replace(/\x1b\[[0-9;?]*[ -/]*[@-~]/g, '');
  return { stdout, stdin, output };
}
async function waitFor(ok: () => boolean, label: string, output: () => string): Promise<void> {
  const deadline = performance.now() + 10_000;
  while (!ok() && performance.now() < deadline) await new Promise((r) => setTimeout(r, 20));
  assert.ok(ok(), `timed out waiting for ${label}: ${output().slice(-3000)}`);
}

let renderWorkspace = undefined as unknown as typeof WsApp.renderWorkspace;
const inkMissing = await import('./app.ts').then((m) => { renderWorkspace = m.renderWorkspace; return false as const; }, () => 'ink and react are not installed (run npm ci)');

test('in the Command Center, s then y resumes a task blocked by failed checks', { skip: inkMissing }, async () => {
  const term = fakeTerminal();
  let row: Record<string, unknown> = { id: 't1', projectId: 'demo', title: 'Checked', status: 'blocked', attempt: 1, blockedReason: 'checks-failed' };
  let refuse = true;
  let loadsAfterResume = 0;
  const sent: unknown[] = [];
  const client = createWorkspaceClient(async (method, path, body) => {
    if (path.startsWith('/v1/projects')) return { ok: true, value: { rows: [{ id: 'demo', repositoryPath: '/d' }], total: 1 } };
    if (path.startsWith('/v1/tasks?')) {
      if (row.status === 'ready') loadsAfterResume += 1;
      return { ok: true, value: { rows: [row], total: 1 } };
    }
    if (method === 'POST' && path === '/v1/tasks/t1/commands') {
      sent.push(body);
      if (refuse) return { ok: false, message: 'resume refused by server' };
      row = { ...row, status: 'ready', blockedReason: null };
      return { ok: true, value: { task: row } };
    }
    return { ok: false, message: 'not found' };
  });
  const initialState = createWsState({ projects: [{ id: 'demo', path: '/d', branch: null }], tasks: [toTask(row)!], screen: 'center' });
  const inst = renderWorkspace({ client, home: '/d', initialState, pollMs: { tasks: 60_000, sessions: 60_000, detail: 60_000, screen: 60_000 } },
    { stdout: term.stdout as unknown as NodeJS.WriteStream, stdin: term.stdin as unknown as NodeJS.ReadStream });
  const press = async (key: string, pattern: RegExp): Promise<void> => {
    const from = term.output().length;
    term.stdin.write(key);
    await waitFor(() => pattern.test(term.output().slice(from)), String(pattern), term.output);
  };
  try {
    await waitFor(() => /Checked/.test(term.output()), 'task list', term.output);
    await press('U', /blocked by checks: press s to resume/);
    await press('s', /Resume task\?/);
    assert.deepEqual(sent, [], 'nothing sent before confirmation');
    await press('y', /resume refused by server/);
    refuse = false;
    await press('s', /Resume task\?/);
    await press('y', /resume: t1/);
    await waitFor(() => loadsAfterResume > 0, 'reload of the ready task', term.output);
    assert.deepEqual(sent, [{ command: 'resume' }, { command: 'resume' }]);
  } finally {
    inst.unmount();
  }
});

async function drive(handler: (method: string, path: string, body: unknown) => unknown, initialState: ReturnType<typeof createWsState>, steps: (press: (k: string, re: RegExp) => Promise<void>, seen: (re: RegExp) => Promise<void>) => Promise<void>) {
  const term = fakeTerminal();
  const client = createWorkspaceClient(async (m, p, b) => {
    const v = handler(m, p, b);
    if (typeof v === 'string') return { ok: false, message: v };
    if (v !== undefined) return { ok: true, value: v };
    if (p.startsWith('/v1/projects?') || p === '/v1/projects') return { ok: true, value: { rows: [{ id: 'demo', repositoryPath: '/d' }], total: 1 } };
    return { ok: false, message: 'not found' };
  });
  const inst = renderWorkspace({ client, home: '/d', initialState, pollMs: { tasks: 60_000, sessions: 60_000, detail: 60_000, screen: 60_000 } },
    { stdout: term.stdout as unknown as NodeJS.WriteStream, stdin: term.stdin as unknown as NodeJS.ReadStream });
  try {
    await steps(async (k, re) => {
      const from = term.output().length;
      term.stdin.write(k);
      await waitFor(() => re.test(term.output().slice(from)), String(re), term.output);
    }, (re) => waitFor(() => re.test(term.output()), String(re), term.output));
  } finally { inst.unmount(); }
}
const demo = [{ id: 'demo', path: '/d', branch: null }];

test('both project forms send auto-integrate when checked', { skip: inkMissing }, async () => {
  const DOWN = '\x1b[B';
  for (const key of ['P', 'o']) {
    let body: any;
    await drive((m, p, b) => (m === 'POST' && p === '/v1/projects' ? ((body = b), { project: { id: 'x', repositoryPath: '/d/x' } }) : undefined),
      createWsState({ projects: demo, tasks: [], screen: 'agents' }), async (press, seen) => {
        await seen(/demo/);
        await press(key, key === 'P' ? /New project/ : /Open repository/);
        await press('x', /x▏/);
        if (key === 'o') await press('\r', /Register repository/);
        await seen(/\[ \] Integrate automatically after a passed review/);
        for (let i = key === 'P' ? 3 : 2; i > 0; i--) await press(DOWN, /./);
        await press(' ', /\[x\] Integrate/);
        await press('\r', /(created project|registered) x/);
      });
    assert.equal(body.autoIntegrate, true);
  }
});

test('setup toggles auto-integrate after confirmation and keeps the value on refusal', { skip: inkMissing }, async () => {
  let enabled = false; let refuse = true;
  await drive((m, p) => {
    if (p === '/v1/setup/discovery') return {};
    if (p.endsWith('/auto-integrate')) return { enabled };
    if (m === 'POST' && p.endsWith('/auto-integrate/enable')) { if (refuse) return 'nope refused'; enabled = true; return { enabled }; }
    return undefined;
  }, createWsState({ projects: demo, tasks: [], screen: 'settings', setTab: 'setup' }), async (press, seen) => {
    await seen(/off — a changes it/);
    await press('a', /Turn auto-integrate on/);
    await press('y', /nope refused/);
    assert.equal(enabled, false);
    refuse = false;
    await press('a', /Turn auto-integrate on/);
    await press('y', /on — a changes it/);
  });
});

test('approving with auto-integrate on names ai/integration and shows the merge', { skip: inkMissing }, async () => {
  const row = { id: 't1', projectId: 'demo', title: 'Checked', status: 'awaiting-review', attempt: 1 };
  let sent: any;
  await drive((m, p, b) => {
    if (p.endsWith('/auto-integrate')) return { enabled: true };
    if (p.endsWith('?pinned=1')) return { diff: '', source: 'git', headSha: '1234abcd99' };
    if (p.startsWith('/v1/tasks?')) return { rows: [row], total: 1 };
    if (m === 'POST' && p.endsWith('/commands')) return (sent = b), { task: row, autoIntegration: { status: 'integrated', mergeSha: 'abcdef0123' } };
    return undefined;
  }, createWsState({ projects: demo, tasks: [toTask(row)!], screen: 'center' }), async (press, seen) => {
    await seen(/Checked/);
    await press('a', /will also be integrated into ai\/integration/);
    await press('y', /integrated abcdef01/);
  });
  assert.equal(sent.headSha, '1234abcd99');
});

test('merge sends the previewed commit and undo asks for a reason', { skip: inkMissing }, async () => {
  const row = { id: 't1', projectId: 'demo', title: 'Merged', status: 'integrated', attempt: 1 };
  const sent: unknown[] = []; let refuse = true;
  await drive((m, p, b) => {
    if (p.startsWith('/v1/tasks?')) return { rows: [row], total: 1 };
    if (p.endsWith('/merge-preview')) return { sha: 'feedface00', target: 'main', tasks: [{ id: 't1' }] };
    if (m === 'POST') sent.push(b);
    if (p.endsWith('/merge-integration')) return 'moved meanwhile';
    if (p.endsWith('/undo-integration')) return refuse ? 'already in target' : { revertSha: 'cafebabe00' };
    return undefined;
  }, createWsState({ projects: demo, tasks: [toTask(row)!], screen: 'center' }), async (press, seen) => {
    await seen(/Merged/);
    await press('M', /commit feedface/);
    await press('y', /moved meanwhile/);
    await press('u', /Undo integration/);
    await press('why', /why▏/);
    await press('\r', /already in target/);
    refuse = false;
    await press('\r', /revert cafebabe/);
  });
  assert.deepEqual(sent, [{ expectedSha: 'feedface00' }, { reason: 'why' }, { reason: 'why' }]);
});
