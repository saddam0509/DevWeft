// live-agent-sessions unit tests: the service over a fake SessionHost, the
// store record, worktree create/merge on a temp repository, transcripts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore } from '../store/index.ts';
import type { Store } from '../store/index.ts';
import {
  createSessionService, mergeSessionBranch, normaliseTranscript, readTaskTranscript, SessionError,
  serializeSession, tmuxSocketName, worktreesDirFor, insideProject,
} from './index.ts';
import type { HostCreateInput, HostSessionState, SessionHost } from './index.ts';

class FakeHost implements SessionHost {
  sessions = new Map<string, { input: HostCreateInput; dead: boolean; exitCode: number | null; screen: string; sent: string[]; size: [number, number]; command?: string }>();
  reason: string | null = null;
  captures = 0;
  async unavailableReason() { return this.reason; }
  async create(input: HostCreateInput) { this.sessions.set(input.name, { input, dead: false, exitCode: null, screen: `$ ${input.argv.join(' ')}`, sent: [], size: [input.cols, input.rows] }); }
  async list(): Promise<HostSessionState[]> { return [...this.sessions.entries()].map(([name, s]) => ({ name, dead: s.dead, exitCode: s.exitCode, ...(s.command ? { command: s.command } : {}) })); }
  async capture(name: string) { this.captures++; const s = this.sessions.get(name); if (!s) throw new Error('gone'); return s.screen; }
  async sendText(name: string, text: string) { this.sessions.get(name)?.sent.push(`text:${text}`); }
  async sendKeys(name: string, keys: readonly string[]) { this.sessions.get(name)?.sent.push(`keys:${keys.join(',')}`); }
  async resize(name: string, cols: number, rows: number) { const s = this.sessions.get(name); if (s) s.size = [cols, rows]; }
  async kill(name: string) { this.sessions.delete(name); }
  async revive(name: string, _cwd: string, argv: readonly string[]) { const s = this.sessions.get(name); if (s) { s.dead = false; s.exitCode = null; s.screen = `$ ${argv.join(' ')}`; } }
  attachArgv(name: string) { return ['tmux', 'attach', '-t', `=${name}`]; }
}

function git(cwd: string, ...args: string[]): string {
  return execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

function fixture(): { dir: string; repo: string; store: Store; host: FakeHost; cleanup: () => void } {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-sessions-'));
  const repo = join(dir, 'repo');
  mkdirSync(repo);
  git(repo, 'init', '-q', '-b', 'main');
  writeFileSync(join(repo, 'a.txt'), 'a\n');
  git(repo, 'add', '.');
  git(repo, 'commit', '-qm', 'init');
  const store = openStore(join(dir, 'devweft.db'));
  store.addProject({ id: 'p', repositoryPath: repo, targetBranch: 'main' });
  return { dir, repo, store, host: new FakeHost(), cleanup: () => { store.close(); rmSync(dir, { recursive: true, force: true }); } };
}

let n = 0;
const service = (f: ReturnType<typeof fixture>, extra: Partial<Parameters<typeof createSessionService>[0]> = {}) => createSessionService({
  store: f.store, host: f.host, projectRoot: (id) => f.store.getProject(id)?.repositoryPath ?? undefined,
  resolveCommand: (b) => `/opt/bin/${b}`, randomId: () => `dw-${(++n).toString(16).padStart(8, '0')}`, streamPollMs: 10, ...extra,
});

test('create: adapter argv with absolute path, record, event; unsandboxed label; argv never serialized', async () => {
  const f = fixture();
  try {
    const svc = service(f);
    const row = await svc.create({ projectId: 'p', agentId: 'claude-code', model: 'opus', effort: 'high', prompt: 'secret plan' });
    assert.deepEqual(f.host.sessions.get(row.id)?.input.argv, ['/opt/bin/claude', '--model', 'opus', '--effort', 'high', 'secret plan']);
    assert.equal(f.host.sessions.get(row.id)?.input.cwd, f.repo);
    assert.equal(row.status, 'running');
    assert.equal(row.sandbox, 'L0');
    const json = serializeSession(row);
    assert.equal(json.unsandboxed, true);
    assert.equal(JSON.stringify(json).includes('secret plan'), false);
    const ev = f.store.listEvents({}).find((e) => e.kind === 'session-created');
    assert.ok(ev);
    assert.equal(JSON.stringify(ev.payload).includes('secret plan'), false, 'the prompt never reaches the event log');
  } finally { f.cleanup(); }
});

test('create refusals: unknown agent, not installed, bad model, cwd outside project, unknown project, tmux missing', async () => {
  const f = fixture();
  try {
    const svc = service(f, { resolveCommand: (b) => (b === 'codex' ? null : `/opt/bin/${b}`) });
    const code = async (p: Promise<unknown>): Promise<string> => { try { await p; return 'ok'; } catch (e) { return (e as SessionError).code; } };
    assert.equal(await code(svc.create({ projectId: 'p', agentId: 'vim' })), 'bad-request');
    assert.equal(await code(svc.create({ projectId: 'p', agentId: 'codex' })), 'agent-not-installed');
    assert.equal(await code(svc.create({ projectId: 'p', agentId: 'claude-code', model: '--dangerously-skip-permissions' })), 'bad-request');
    assert.equal(await code(svc.create({ projectId: 'p', agentId: 'shell', cwd: '/etc' })), 'bad-request');
    assert.equal(await code(svc.create({ projectId: 'zz', agentId: 'shell' })), 'not-found');
    f.host.reason = 'sessions-unavailable: tmux not found';
    assert.equal(await code(svc.create({ projectId: 'p', agentId: 'shell' })), 'sessions-unavailable');
    assert.equal(f.store.listAgentSessions().length, 0, 'no record for a refused create');
  } finally { f.cleanup(); }
});

test('send/resize/kill/revive lifecycle with exit detection and key validation', async () => {
  const f = fixture();
  try {
    const svc = service(f);
    const row = await svc.create({ projectId: 'p', agentId: 'codex' });
    await svc.send(row.id, { text: 'hello', keys: ['Enter', 'C-c'] });
    assert.deepEqual(f.host.sessions.get(row.id)?.sent, ['text:hello', 'keys:Enter,C-c']);
    await assert.rejects(svc.send(row.id, { keys: ['Enter; rm -rf /'] }), /keys must be/);
    await assert.rejects(svc.send(row.id, {}), /text or keys/);
    await svc.resize(row.id, 100, 40);
    assert.deepEqual(f.host.sessions.get(row.id)?.size, [100, 40]);
    await assert.rejects(svc.resize(row.id, 5, 40), /cols must be/);
    // The agent exits: the record follows the host.
    const s = f.host.sessions.get(row.id);
    if (s) { s.dead = true; s.exitCode = 3; }
    const exited = await svc.get(row.id);
    assert.equal(exited.status, 'exited');
    assert.equal(exited.exitCode, 3);
    await assert.rejects(svc.send(row.id, { text: 'x' }), /revive it first/);
    const revived = await svc.revive(row.id);
    assert.equal(revived.status, 'running');
    assert.deepEqual(revived.argv, ['/opt/bin/codex', 'resume', '--last']);
    const killed = await svc.kill(row.id);
    assert.equal(killed.status, 'killed');
    assert.equal(f.host.sessions.has(row.id), false);
    // Revive after kill re-creates the tmux session.
    assert.equal((await svc.revive(row.id)).status, 'running');
    assert.equal(f.host.sessions.has(row.id), true);
    await assert.rejects(svc.get('dw-zz;rm'), /not found/);
  } finally { f.cleanup(); }
});

test('subscribe: frames only on change; polling stops with the last subscriber', async () => {
  const f = fixture();
  try {
    const svc = service(f);
    const row = await svc.create({ projectId: 'p', agentId: 'shell' });
    const frames: string[] = [];
    const off = svc.subscribe(row.id, (fr) => frames.push(fr.screen));
    await new Promise((r) => setTimeout(r, 40));
    const s = f.host.sessions.get(row.id);
    if (s) s.screen = 'changed';
    await new Promise((r) => setTimeout(r, 40));
    off();
    assert.deepEqual(frames.filter((x, i) => frames.indexOf(x) === i), frames, 'no duplicate frames');
    assert.equal(frames.at(-1), 'changed');
    const before = f.host.captures;
    await new Promise((r) => setTimeout(r, 40));
    assert.equal(f.host.captures, before, 'no capture after unsubscribe');
  } finally { f.cleanup(); }
});

test('worktree session and merge-back: dirty, checked-out target and conflict refusals; clean merge', async () => {
  const f = fixture();
  try {
    const svc = service(f);
    const row = await svc.create({ projectId: 'p', agentId: 'shell', worktree: 'feat-x' });
    assert.equal(row.branch, 'dw/feat-x');
    assert.equal(row.worktree, join(worktreesDirFor(f.repo), 'feat-x'));
    assert.ok(insideProject(row.worktree ?? '', f.repo));
    const wt = row.worktree as string;
    writeFileSync(join(wt, 'b.txt'), 'b\n');
    await assert.rejects(svc.merge(row.id, 'release'), (e: SessionError) => e.code === 'dirty' && e.paths.includes('b.txt'));
    git(wt, 'add', '.');
    git(wt, 'commit', '-qm', 'b');
    // main is checked out in the repo itself: report, never move it under the user.
    await assert.rejects(svc.merge(row.id, 'main'), (e: SessionError) => e.code === 'target-checked-out');
    git(f.repo, 'branch', 'release', 'main');
    const merged = await svc.merge(row.id, 'release');
    assert.equal(merged.status, 'merged');
    assert.equal(git(f.repo, 'show', 'release:b.txt'), 'b\n');
    assert.equal(git(f.repo, 'rev-list', '--parents', '-n1', 'release').trim().split(' ').length, 3, '--no-ff merge commit');
    assert.equal((await svc.merge(row.id, 'release')).status, 'up-to-date');
    // Conflict: both sides change a.txt.
    git(f.repo, 'branch', 'other', 'main');
    git(wt, 'checkout', '-q', '-b', 'tmp');
    git(wt, 'checkout', '-q', 'dw/feat-x');
    writeFileSync(join(wt, 'a.txt'), 'session\n'); git(wt, 'commit', '-qam', 's');
    const side = join(f.dir, 'side'); git(f.repo, 'worktree', 'add', '-q', side, 'other');
    writeFileSync(join(side, 'a.txt'), 'other\n'); git(side, 'commit', '-qam', 'o');
    git(f.repo, 'worktree', 'remove', side);
    assert.throws(() => mergeSessionBranch({ repoRoot: f.repo, worktree: wt, branch: 'dw/feat-x', target: 'other' }), (e: { code: string; paths: string[] }) => e.code === 'conflict' && e.paths.includes('a.txt'));
    await assert.rejects(svc.create({ projectId: 'p', agentId: 'shell', worktree: '../evil' }), /worktree name/);
  } finally { f.cleanup(); }
});

test('store: tasks carry agentId/model; sessions round-trip', () => {
  const f = fixture();
  try {
    f.store.insertTask({ id: 't', projectId: 'p', status: 'draft', agentId: 'claude-code', model: 'opus' });
    assert.equal(f.store.getTask('t')?.agentId, 'claude-code');
    assert.equal(f.store.getTask('t')?.model, 'opus');
    f.store.updateTaskFields('t', { agentId: null, model: null });
    assert.equal(f.store.getTask('t')?.agentId, null);
    const s = f.store.insertAgentSession({ id: 'dw-00000001', projectId: 'p', agentId: 'shell', name: 'n', cwd: '/x', argv: ['/bin/sh'] });
    assert.equal(s.status, 'running');
    assert.equal(f.store.updateAgentSession(s.id, { status: 'exited', exitCode: 0 }).exitCode, 0);
    assert.equal(f.store.listAgentSessions({ projectId: 'p' }).length, 1);
    assert.equal(f.store.deleteAgentSession(s.id), true);
  } finally { f.cleanup(); }
});

test('tmux socket name is private per DevWeft home and stable', () => {
  assert.equal(tmuxSocketName('/a'), tmuxSocketName('/a'));
  assert.notEqual(tmuxSocketName('/a'), tmuxSocketName('/b'));
  assert.match(tmuxSocketName('/a'), /^devweft-[0-9a-f]{10}$/);
});

test('transcript: bounded tail of the latest attempt, normalised OpenCode / Claude / Codex events, raw otherwise', () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-tr-'));
  try {
    const t = join(dir, 'task1');
    mkdirSync(t);
    const lines = [
      { type: 'text', part: { text: 'Hello' } },
      { type: 'tool_use', part: { tool: 'shell', state: { input: { command: 'ls' }, output: 'a.txt' } } },
      { type: 'step_finish', part: {} },
      { type: 'assistant', message: { content: [{ type: 'text', text: 'Claude says' }, { type: 'tool_use', name: 'Edit', input: { file: 'x' } }] } },
      { type: 'item.completed', item: { type: 'agent_message', text: 'codex done' } },
    ].map((j) => JSON.stringify({ ts: 't', stream: 'stdout', text: JSON.stringify(j) }));
    lines.push(JSON.stringify({ ts: 't', stream: 'stderr', text: 'plain warning' }));
    writeFileSync(join(t, '1.log'), 'old\n');
    writeFileSync(join(t, '2.log'), `${lines.join('\n')}\n`);
    const out = readTaskTranscript(dir, 'task1');
    assert.equal(out.attempt, 2);
    assert.deepEqual(out.attempts, [1, 2]);
    assert.deepEqual(out.turns.map((x) => [x.role, x.text ?? x.tool]), [
      ['assistant', 'Hello'], ['tool', 'shell'], ['assistant', 'Claude says'], ['tool', 'Edit'], ['assistant', 'codex done'], ['error', 'plain warning'],
    ]);
    const tail = readTaskTranscript(dir, 'task1', { maxBytes: 1024 });
    assert.equal(tail.truncated, lines.join('\n').length + 1 > 1024);
    assert.equal(readTaskTranscript(dir, 'nope').attempt, null);
    assert.deepEqual(normaliseTranscript([{ ts: '', stream: 'stdout', text: 'not json' }]).map((x) => x.role), ['raw']);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('waiting status: session enters waiting on permission prompt', async () => {
  const f = fixture();
  try {
    const svc = service(f);
    const row = await svc.create({ projectId: 'p', agentId: 'claude-code' });
    assert.equal(row.status, 'running');
    
    // Change the screen to show a permission prompt
    const s = f.host.sessions.get(row.id);
    if (s) s.screen = 'Do you want to continue? [Y/n]';
    
    // Screen capture should trigger waiting transition
    const frame = await svc.screen(row.id);
    assert.equal(frame.session.status, 'waiting');
    assert.equal(frame.session.id, row.id);
    
    // Check that session-waiting event was emitted
    const waitingEv = f.store.listEvents({}).find((e) => e.kind === 'session-waiting');
    assert.ok(waitingEv, 'session-waiting event should be emitted');
    const payload = waitingEv.payload as { session: { status: string } };
    assert.equal(payload.session.status, 'waiting');
  } finally { f.cleanup(); }
});

test('waiting status: session exits waiting when prompt clears', async () => {
  const f = fixture();
  try {
    const svc = service(f);
    const row = await svc.create({ projectId: 'p', agentId: 'claude-code' });
    
    // Set to waiting first
    const s = f.host.sessions.get(row.id);
    if (s) s.screen = 'Do you want to continue? [Y/n]';
    await svc.screen(row.id);
    
    // Now change screen to show output (prompt cleared)
    if (s) s.screen = '✓ Changes applied successfully.';
    const frame = await svc.screen(row.id);
    assert.equal(frame.session.status, 'running');
    
    // Check that session-running event was emitted
    const runningEv = f.store.listEvents({}).find((e) => e.kind === 'session-running');
    assert.ok(runningEv, 'session-running event should be emitted');
    const payload = runningEv.payload as { session: { status: string } };
    assert.equal(payload.session.status, 'running');
  } finally { f.cleanup(); }
});

test('waiting status: idle shell prompt is not waiting', async () => {
  const f = fixture();
  try {
    const svc = service(f);
    const row = await svc.create({ projectId: 'p', agentId: 'shell' });
    assert.equal(row.status, 'running');
    
    // Shell idle prompt
    const s = f.host.sessions.get(row.id);
    if (s) s.screen = '$ _';
    const frame = await svc.screen(row.id);
    assert.equal(frame.session.status, 'running');
    
    // No waiting event should be emitted
    const waitingEv = f.store.listEvents({}).find((e) => e.kind === 'session-waiting');
    assert.equal(waitingEv, undefined, 'idle shell should not trigger waiting');
  } finally { f.cleanup(); }
});

test('waiting status: spinner output is not waiting', async () => {
  const f = fixture();
  try {
    const svc = service(f);
    const row = await svc.create({ projectId: 'p', agentId: 'claude-code' });
    
    // Spinner output
    const s = f.host.sessions.get(row.id);
    if (s) s.screen = '• Executing task...\n• Fetching results...';
    const frame = await svc.screen(row.id);
    assert.equal(frame.session.status, 'running');
  } finally { f.cleanup(); }
});

test('waiting status: subscribe emits status change frames', async () => {
  const f = fixture();
  try {
    const svc = service(f);
    const row = await svc.create({ projectId: 'p', agentId: 'claude-code' });
    
    const frames: { screen: string; status: string }[] = [];
    const off = svc.subscribe(row.id, (fr) => frames.push(fr));
    await new Promise((r) => setTimeout(r, 30));
    
    // Trigger waiting
    const s = f.host.sessions.get(row.id);
    if (s) s.screen = 'Allow the agent to edit files? [Y/n]';
    await new Promise((r) => setTimeout(r, 30));
    
    // Check that a waiting frame was emitted
    const waitingFrame = frames.find((f) => f.status === 'waiting');
    assert.ok(waitingFrame, 'subscribe should emit waiting frame');
    assert.ok(waitingFrame.screen.includes('Allow the agent'));
    
    off();
  } finally { f.cleanup(); }
});

test('watcher: background updates status without screen() calls (tick)', async () => {
  const f = fixture();
  try {
    const svc = service(f);
    const row = await svc.create({ projectId: 'p', agentId: 'claude-code' });
    const s = f.host.sessions.get(row.id);
    if (s) s.screen = 'Allow the agent to edit files? [Y/n]';
    // Manually trigger the watcher tick
    await svc.tick();
    const rowUpdated = await svc.get(row.id);
    assert.equal(rowUpdated.status, 'waiting');
    const waitingEv = f.store.listEvents({}).filter((e) => e.kind === 'session-waiting');
    assert.equal(waitingEv.length, 1);
  } finally { f.cleanup(); }
});

test('watcher: dead pane becomes exited', async () => {
  const f = fixture();
  try {
    const svc = service(f);
    const row = await svc.create({ projectId: 'p', agentId: 'claude-code' });
    const s = f.host.sessions.get(row.id);
    if (s) { s.dead = true; s.exitCode = 0; }
    await svc.tick();
    const rowUpdated = await svc.get(row.id);
    assert.equal(rowUpdated.status, 'exited');
  } finally { f.cleanup(); }
});

test('idle shell: a shell at its prompt with no output, input or viewer is stopped after the idle time; busy shells and agents are not', async () => {
  const f = fixture();
  try {
    let clock = 1_000;
    const svc = service(f, { idleShellMs: 60_000, now: () => clock, resolveArgv: (id) => (id === 'shell' ? ['/bin/bash'] : null) });
    const idle = await svc.create({ projectId: 'p', agentId: 'shell' });
    const busy = await svc.create({ projectId: 'p', agentId: 'shell' });
    const agent = await svc.create({ projectId: 'p', agentId: 'claude-code' });
    f.host.sessions.get(idle.id)!.command = 'bash';
    f.host.sessions.get(busy.id)!.command = 'npm';
    f.host.sessions.get(agent.id)!.command = 'claude';
    await svc.tick(); // first sight starts the clock
    clock += 30_000;
    await svc.send(idle.id, { text: 'ls' }); // input resets the clock
    clock += 59_000;
    await svc.tick();
    assert.equal((await svc.get(idle.id)).status, 'running', 'input 59s ago keeps it');
    clock += 2_000;
    await svc.tick();
    assert.equal((await svc.get(idle.id)).status, 'killed');
    assert.equal((await svc.get(busy.id)).status, 'running', 'a command is running in it');
    assert.equal((await svc.get(agent.id)).status, 'running', 'agent CLIs are never stopped');
    const ev = f.store.listEvents({}).filter((e) => e.kind === 'session-idle-stopped');
    assert.equal(ev.length, 1);
  } finally { f.cleanup(); }
});

test('idle shell: a shell someone is watching is kept', async () => {
  const f = fixture();
  try {
    let clock = 1_000;
    const svc = service(f, { idleShellMs: 60_000, now: () => clock, resolveArgv: (id) => (id === 'shell' ? ['/bin/bash'] : null) });
    const row = await svc.create({ projectId: 'p', agentId: 'shell' });
    f.host.sessions.get(row.id)!.command = 'bash';
    const stop = svc.subscribe(row.id, () => undefined);
    await svc.tick();
    clock += 120_000;
    await svc.tick();
    assert.equal((await svc.get(row.id)).status, 'running');
    stop();
    svc.close();
  } finally { f.cleanup(); }
});

test('create: a custom CLI from the agent registry runs its own command and gets the prompt typed in; a disabled one is unknown', async () => {
  const f = fixture();
  try {
    f.store.insertAgent({ id: 'my-cli', kind: 'custom-cli', displayName: 'My CLI', command: ['mycli', '--chat'] });
    const svc = service(f);
    const row = await svc.create({ projectId: 'p', agentId: 'my-cli', prompt: 'hello' });
    assert.deepEqual(f.host.sessions.get(row.id)?.input.argv, ['/opt/bin/mycli', '--chat']);
    assert.deepEqual(f.host.sessions.get(row.id)?.sent, ['text:hello', 'keys:Enter']);
    f.store.insertAgent({ id: 'off-cli', kind: 'custom-cli', command: ['offcli'], enabled: false });
    await assert.rejects(svc.create({ projectId: 'p', agentId: 'off-cli' }), (e: unknown) => e instanceof SessionError && e.status === 400);
  } finally { f.cleanup(); }
});

test('a new session worktree is reported before the CLI starts; the project folder itself is not', async () => {
  const f = fixture();
  try {
    const seen: string[][] = [];
    const svc = service(f, { onWorktreeCreated: (agentId, root, wt) => { seen.push([agentId, root, wt]); } });
    await svc.create({ projectId: 'p', agentId: 'agy' });
    assert.deepEqual(seen, []);
    const row = await svc.create({ projectId: 'p', agentId: 'agy', worktree: 'trust-me' });
    assert.deepEqual(seen, [['agy', f.repo, row.worktree]]);
    // A failing hook never blocks the session: the CLI asks for trust itself.
    const failing = service(f, { onWorktreeCreated: () => { throw new Error('boom'); } });
    assert.equal((await failing.create({ projectId: 'p', agentId: 'agy', worktree: 'still-starts' })).status, 'running');
  } finally { f.cleanup(); }
});
