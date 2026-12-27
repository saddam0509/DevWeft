import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Platform } from '../../platform/index.ts';

// Task lifecycle E2E (catalogue D02, D03, D04, D07) with a STAND-IN agent (not a
// real agent CLI): the REAL `devweft serve` and CLI run on a temp home. The
// stand-in commits in its worktree and reports through the REAL MCP
// `task_complete` tool; a task id starting `busy` just stays running. Proof is
// taken from controller events, CLI --json output and git state only (workers
// run sandboxed). Linux only; skipped when git is missing. Loopback only.

const REPO_ROOT = resolve(fileURLToPath(new URL('.', import.meta.url)), '../../../../..');
const MAIN = join(REPO_ROOT, 'packages/devweft/src/main.ts');
const gitMissing = spawnSync('git', ['--version'], { encoding: 'utf8' }).error !== undefined;
const OPTS = { skip: process.platform !== 'linux' || gitMissing, timeout: 180000 };

const STAND_IN = `#!/bin/sh
if [ "$1" = "--version" ]; then echo "opencode v2.4.4"; exit 0; fi
if [ "$1" = "models" ]; then echo "local/opencode"; exit 0; fi
me=$(basename "$PWD")
case "$me" in busy*) sleep 120; exit 0;; esac
sleep 3
# The argv carries the prompt: committing it proves what reached the worker.
printf '%s\\n' "$*" > "prompt-$me.txt"
git add "prompt-$me.txt"
git -c user.email=t@example.invalid -c user.name=t commit -qm "stand-in done $me"
{ printf '%s\\n' '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"task_complete","arguments":{}}}'; sleep 2; } | $DEVWEFT_MCP_SERVER
exit 0
`;

interface Ev { taskId: string | null; kind: string; createdAt: number; payload?: Record<string, unknown> }
interface Task { id: string; status: string; title?: string | null }

type Project = ReturnType<typeof helpers>;

function helpers(env: NodeJS.ProcessEnv, repo: string, data: string, config: string) {
  const cli = (...args: string[]): { status: number; out: string; stdout: string } => {
    const r = spawnSync(process.execPath, [MAIN, ...args], { cwd: REPO_ROOT, env, encoding: 'utf8', timeout: 30000 });
    return { status: r.status ?? 1, out: `${r.stdout}\n${r.stderr}`, stdout: r.stdout };
  };
  const ok = (...args: string[]): string => {
    const r = cli(...args);
    assert.equal(r.status, 0, `devweft ${args.join(' ')} failed (${r.status}): ${r.out}`);
    return r.stdout;
  };
  const events = (): Ev[] => ok('logs', '--events', '--json').split('\n').filter((l) => l.startsWith('{')).map((l) => JSON.parse(l) as Ev);
  const task = (id: string): Task => JSON.parse(ok('task', 'status', id, '--json').trim()) as Task;
  const git = (dir: string, ...args: string[]): { status: number; out: string } => {
    const r = spawnSync('git', ['-C', dir, ...args], { encoding: 'utf8' });
    return { status: r.status ?? 1, out: r.stdout };
  };
  return {
    cli,
    ok,
    events,
    task,
    git,
    repo,
    checkout: (id: string): string => join(data, 'checkouts', 'alpha', id),
    plan: (id: string, ...extra: string[]): string =>
      ok('task', 'plan', '--project', 'alpha', '--id', id, '--objective', `Do ${id}`, '--acceptance', `${id} works`, '--change', 'lifecycle', ...extra),
    async waitStatus(id: string, status: string): Promise<void> {
      await waitFor(() => task(id).status === status, `task ${id} -> ${status} (last: ${task(id).status})`);
    },
    of: (id: string, kind: string): Ev[] => events().filter((e) => e.taskId === id && e.kind === kind),
    hasTransition(id: string, from: string, to: string): boolean {
      return this.of(id, 'transition').some((e) => e.payload?.from === from && e.payload?.to === to);
    },
    async post(path: string, body: unknown): Promise<number> {
      const { port } = JSON.parse(readFileSync(join(data, 'livedata.json'), 'utf8')) as { port: number };
      const token = readFileSync(join(config, 'api-token'), 'utf8').trim();
      const res = await fetch(`http://127.0.0.1:${port}${path}`, {
        method: 'POST',
        headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });
      await res.text();
      return res.status;
    },
  };
}

async function waitFor(check: () => boolean, label: string, timeoutMs = 60000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (check()) return;
    await new Promise((r) => setTimeout(r, 200));
  }
  assert.fail(`${label} not satisfied within ${timeoutMs}ms`);
}

/** Temp home, stand-in on PATH, real `serve`, one `--create` project; always torn down. */
async function withProject(maxWorkers: number, body: (p: Project) => Promise<void>): Promise<void> {
  const home = mkdtempSync(join(tmpdir(), 'devweft-lifecycle-'));
  const bin = join(home, 'bin');
  const repo = join(home, 'alpha-repo');
  const roots = Platform.paths({ home, env: { DEVWEFT_HOME: home }, cwd: home });
  mkdirSync(roots.config, { recursive: true });
  mkdirSync(bin, { recursive: true });
  writeFileSync(join(bin, 'opencode'), STAND_IN, 'utf8');
  chmodSync(join(bin, 'opencode'), 0o755);
  writeFileSync(join(roots.config, 'config.json'), JSON.stringify({
    $schema: 'urn:devweft:schema:config:v1', allowedRunners: ['local/opencode'], catalogueRefresh: true, maxWorkers,
  }), 'utf8');
  const overlay = join(roots.config, 'reviewed-overlay.json');
  writeFileSync(overlay, JSON.stringify({
    schema: 'urn:devweft:schema:reviewed-overlay:v1',
    entries: [{
      provider: 'local', model: 'opencode', access: 'local', cost: { input: 0, output: 0 }, limit: { context: 128000 },
      toolCall: true, trainsOnPrompts: false, reviewedBy: 'test', reviewedAt: '2026-12-10', evidence: 'Stand-in on PATH; no network.',
    }],
  }), 'utf8');
  chmodSync(overlay, 0o600);
  writeFileSync(join(roots.config, 'catalogue-snapshot.json'), JSON.stringify({
    local: { models: { opencode: { cost: { input: 0, output: 0 }, limit: { context: 128000 }, tool_call: true } } },
  }), 'utf8');

  const env: NodeJS.ProcessEnv = { ...process.env, DEVWEFT_HOME: home, PATH: `${bin}:${process.env.PATH ?? '/usr/bin:/bin'}` };
  const child: ChildProcess = spawn(process.execPath, [MAIN, 'serve'], { cwd: REPO_ROOT, env, stdio: ['ignore', 'pipe', 'pipe'] });
  let serveOut = '';
  child.stdout?.on('data', (c: Buffer) => { serveOut += c.toString('utf8'); });
  child.stderr?.on('data', (c: Buffer) => { serveOut += c.toString('utf8'); });
  try {
    const live = join(roots.data, 'livedata.json');
    await waitFor(() => existsSync(live) && JSON.parse(readFileSync(live, 'utf8')).port > 0, 'serve published livedata.json');
    const p = helpers(env, repo, roots.data, roots.config);
    p.ok('project', 'add', 'alpha', repo, '--create');
    p.ok('catalogue', 'refresh');
    await body(p);
  } catch (err) {
    console.error(`serve output tail:\n${serveOut.slice(-2000)}`);
    throw err;
  } finally {
    child.kill('SIGTERM');
    await new Promise((r) => {
      const t = setTimeout(r, 5000);
      child.once('exit', () => { clearTimeout(t); r(undefined); });
    });
    if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL');
    rmSync(home, { recursive: true, force: true });
  }
}

test('D02: a dependent task is not launched until its dependency is reviewed, then launches by itself', OPTS, async () => {
  await withProject(2, async (p) => {
    p.plan('a');
    p.plan('b', '--depends-on', 'a');

    await p.waitStatus('a', 'running');
    assert.equal(p.task('b').status, 'draft', 'B is not ready while A runs');

    // A finished running is not enough: unreviewed work does not satisfy B.
    await p.waitStatus('a', 'awaiting-review');
    await waitFor(() => p.of('a', 'attempt-exited').length === 1, 'A attempt exited');
    await new Promise((r) => setTimeout(r, 3000)); // several scheduler ticks, with a free worker slot
    assert.equal(p.task('b').status, 'draft', 'B stays draft while A awaits review');
    assert.equal(p.of('b', 'attempt-launched').length, 0, 'B never launched before A was reviewed');

    p.ok('task', 'review', 'a', '--verdict', 'pass');
    await waitFor(() => p.of('b', 'attempt-launched').length > 0, 'B launched automatically');
    const launched = p.of('b', 'attempt-launched')[0]!.createdAt;
    const exited = p.of('a', 'attempt-exited')[0]!.createdAt;
    assert.ok(launched > exited, `B launched (${launched}) after A exited (${exited})`);
  });
});

test('D03: legal lifecycle commands move the task and are recorded; illegal ones change nothing', OPTS, async () => {
  // One worker slot, held by `busy`, keeps every other task observably `ready`.
  await withProject(1, async (p) => {
    p.plan('busy');
    await p.waitStatus('busy', 'running');
    for (const id of ['held', 'gone']) {
      p.plan(id);
      await p.waitStatus(id, 'ready');
    }

    const refused = (id: string, status: string, ...args: string[]): void => {
      const before = p.of(id, 'transition-refused').length;
      const r = p.cli('task', ...args);
      assert.notEqual(r.status, 0, `task ${args.join(' ')} must be refused: ${r.out}`);
      assert.equal(p.task(id).status, status, `task ${args.join(' ')} left ${id} unchanged`);
      assert.equal(p.of(id, 'transition-refused').length, before + 1, `refusal of ${args.join(' ')} recorded`);
    };
    refused('held', 'ready', 'pause', 'held');
    refused('held', 'ready', 'release-hold', 'held');
    refused('held', 'ready', 'retry', 'held');
    refused('held', 'ready', 'delete', 'held');
    refused('busy', 'running', 'hold', 'busy');
    refused('busy', 'running', 'edit', 'busy', '--title', 'nope');
    refused('busy', 'running', 'delete', 'busy');

    p.ok('task', 'edit', 'held', '--title', 'Renamed');
    assert.equal(p.task('held').status, 'ready');
    assert.match(p.ok('task', 'list', '--project', 'alpha', '--json'), /"title":"Renamed"/);
    const commands = (id: string): unknown[] => p.of(id, 'task-command').map((e) => e.payload?.command);
    assert.deepEqual(commands('held'), ['edit']);

    p.ok('task', 'hold', 'held', '--reason', 'wait');
    assert.equal(p.task('held').status, 'blocked');
    assert.ok(p.hasTransition('held', 'ready', 'blocked'), 'hold: ready -> blocked');

    p.ok('task', 'release-hold', 'held');
    assert.equal(p.task('held').status, 'ready');
    assert.ok(p.hasTransition('held', 'blocked', 'ready'), 'release-hold: blocked -> ready');

    // `resume` is the other way out of blocked.
    p.ok('task', 'hold', 'held');
    p.ok('task', 'resume', 'held');
    assert.equal(p.task('held').status, 'ready');
    assert.ok(p.of('held', 'transition').some((e) => e.payload?.to === 'ready' && e.payload?.reason === 'cli-resume'), 'resume recorded');

    p.ok('task', 'cancel', 'gone');
    assert.equal(p.task('gone').status, 'cancelled');
    assert.ok(p.hasTransition('gone', 'ready', 'cancelled'), 'cancel: ready -> cancelled');

    p.ok('task', 'retry', 'gone');
    assert.equal(p.task('gone').status, 'cancelled', 'retry leaves the old task terminal');
    assert.equal(p.task('gone-r1').status, 'ready');
    assert.ok(p.hasTransition('gone-r1', 'draft', 'ready'), 'retry follow-up: draft -> ready');
    assert.deepEqual(commands('gone'), ['cancel', 'retry']);

    p.ok('task', 'delete', 'gone');
    assert.notEqual(p.cli('task', 'status', 'gone').status, 0, 'deleted task is gone');
    assert.deepEqual(commands('gone'), ['cancel', 'retry', 'delete']);

    // Pause last: the scheduler re-queues a checkpointed task on a later tick,
    // so the proof is the recorded edge, not a status that lasts.
    p.ok('task', 'pause', 'busy');
    assert.ok(p.hasTransition('busy', 'running', 'checkpointed'), 'pause: running -> checkpointed');
  });
});

test('D04: request-changes sends the note to a new attempt; nothing merges before review and integrate', OPTS, async () => {
  await withProject(1, async (p) => {
    p.plan('t1');
    await p.waitStatus('t1', 'awaiting-review');
    const base = p.git(p.repo, 'symbolic-ref', '--short', 'HEAD').out.trim();
    const baseTip = (): string => p.git(p.repo, 'rev-parse', base).out.trim();
    const original = baseTip();
    assert.match(original, /^[0-9a-f]{40}$/);

    p.ok('task', 'request-changes', 't1', '--note', 'ADD-THE-MISSING-CASE');
    assert.equal(p.task('t1').status, 'rejected');
    assert.ok(p.hasTransition('t1', 'awaiting-review', 'rejected'));

    // Rework is a follow-up task with its own attempt; the note reaches the worker.
    await p.waitStatus('t1-r1', 'awaiting-review');
    assert.equal(p.of('t1-r1', 'attempt-launched').length, 1, 'rework launched a new attempt');
    const tip = p.git(p.checkout('t1-r1'), 'rev-parse', 'HEAD').out.trim();
    assert.match(p.git(p.checkout('t1-r1'), 'show', 'HEAD:prompt-t1-r1.txt').out, /Reviewer requested: ADD-THE-MISSING-CASE/);

    const merged = (ref: string): boolean => p.git(p.repo, 'merge-base', '--is-ancestor', tip, ref).status === 0;
    assert.equal(merged(base), false);
    assert.equal(merged('ai/integration'), false);
    assert.equal(await p.post('/v1/tasks/t1-r1/commands', { command: 'integrate' }), 409, 'integrate refused before review');
    assert.equal(merged('ai/integration'), false);

    p.ok('task', 'review', 't1-r1', '--verdict', 'pass');
    assert.equal(merged('ai/integration'), false, 'review alone merges nothing');
    assert.equal(await p.post('/v1/tasks/t1-r1/commands', { command: 'integrate' }), 200);
    assert.equal(p.task('t1-r1').status, 'integrated');
    assert.equal(merged('ai/integration'), true, 'integrated work is on ai/integration');

    // The protected branch is never written by DevWeft (ADR-028).
    const approve = p.cli('task', 'approve-merge', 't1-r1');
    assert.equal(approve.status, 3, approve.out);
    assert.equal(p.task('t1-r1').status, 'integrated');
    assert.equal(merged(base), false);
    assert.equal(baseTip(), original, 'default branch did not move');
  });
});

test.skip('D04: approve-merge merges into the default branch after approval: deferred by design until protected approval exists (M1 answers 501 protected-approval-unavailable, ADR-028)', OPTS, async () => {
  await withProject(1, async (p) => {
    p.plan('t1');
    await p.waitStatus('t1', 'awaiting-review');
    const tip = p.git(p.checkout('t1'), 'rev-parse', 'HEAD').out.trim();
    p.ok('task', 'review', 't1', '--verdict', 'pass');
    assert.equal(await p.post('/v1/tasks/t1/commands', { command: 'integrate' }), 200);
    const base = p.git(p.repo, 'symbolic-ref', '--short', 'HEAD').out.trim();
    assert.equal(p.git(p.repo, 'merge-base', '--is-ancestor', tip, base).status, 1, 'not merged before approval');
    p.ok('task', 'approve-merge', 't1');
    assert.equal(p.git(p.repo, 'merge-base', '--is-ancestor', tip, base).status, 0, 'merged after approval');
  });
});

// The product runs no acceptance check itself (`expectedTests` is only prompt
// text), so the check here is the reviewer's failing verdict.
test('D07: a task that fails its acceptance review keeps the evidence and never reaches integrated or approved-merge', OPTS, async () => {
  await withProject(1, async (p) => {
    p.plan('t1');
    await p.waitStatus('t1', 'awaiting-review');
    const tip = p.git(p.checkout('t1'), 'rev-parse', 'HEAD').out.trim();

    p.ok('task', 'review', 't1', '--verdict', 'fail', '--notes', 'acceptance check failed');
    assert.equal(p.task('t1').status, 'rejected');

    assert.equal(await p.post('/v1/tasks/t1/commands', { command: 'integrate' }), 409);
    assert.notEqual(p.cli('task', 'approve-merge', 't1').status, 0);
    assert.notEqual(p.cli('task', 'review', 't1', '--verdict', 'pass').status, 0, 'rejected is terminal');
    await new Promise((r) => setTimeout(r, 3000)); // several scheduler ticks
    assert.equal(p.task('t1').status, 'rejected');

    for (const to of ['reviewed', 'integrated', 'approved-merge']) {
      assert.equal(p.of('t1', 'transition').some((e) => e.payload?.to === to), false, `never ${to}`);
    }
    assert.ok(p.hasTransition('t1', 'awaiting-review', 'rejected'), 'verdict recorded');
    assert.equal(p.of('t1', 'attempt-launched').length, 1, 'no relaunch of rejected work');
    assert.equal(p.git(p.checkout('t1'), 'cat-file', '-e', `${tip}:prompt-t1.txt`).status, 0, 'work kept as evidence');
    assert.notEqual(p.git(p.repo, 'merge-base', '--is-ancestor', tip, 'HEAD').status, 0, 'not on the default branch');
  });
});
