import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { commitLeftoverWork, createServeDispatcher } from './serve.ts';
import { openStore } from '../store/index.ts';
import { createController } from '../controller/index.ts';
import { createLogger } from '../log/index.ts';
import type { Candidate } from '../models/index.ts';
import type { ExecutionBackend, ExecutionHandle } from '../execution/index.ts';

// Dispatcher-level exit handling (orchestration-hardening): ORC-15, ORC-20 and
// the checkout sweep's retention clock.
const gitMissing = spawnSync('git', ['--version']).error !== undefined;

function git(cwd: string, ...args: string[]): string {
  const r = spawnSync('git', ['-c', 'user.email=t@example.invalid', '-c', 'user.name=t', ...args], { cwd, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  return r.stdout.trim();
}

type Exit = { code: number | null; signal: string | null; reason: 'completed'; level: 'L0' };

function fixture(taskComplete: boolean) {
  const dir = mkdtempSync(join(tmpdir(), 'dw-exit-'));
  const store = openStore(join(dir, 'store.db'));
  const candidates: Candidate[] = [{
    provider: 'fakeprov', model: 'm1', listed: true,
    entry: { cost: { input: 0, output: 0 }, tool_call: true, reasoning: true, limit: { context: 128000 } },
    overlay: { access: 'api-key', trainsOnPrompts: false },
  }];
  const controller = createController(store, { candidates, projects: [{ id: 'p1', trainingConsent: true }] });
  const stops: string[] = [];
  let finish: () => void = () => undefined;
  const backend: ExecutionBackend = {
    async start(input) {
      const exit = new Promise<Exit>((res) => { finish = () => res({ code: 0, signal: null, reason: 'completed', level: 'L0' }); });
      return {
        pid: process.pid, level: 'L0', label: 'fake', taskId: input.taskId, attempt: 1, exit,
        onOutput: () => undefined, taskComplete: Promise.resolve(taskComplete), checkpoints: Promise.resolve(0),
      } as ExecutionHandle;
    },
    async stop(_handle, reason) { stops.push(reason); finish(); },
    async versionCheck() { return { definitionId: 'opencode', foundVersion: '2.4.4', inRange: true, available: true, detail: '' }; },
    definitions() { return [{ id: 'opencode', command: 'fake', buildArgs: () => [], versionArgs: ['--version'], versionOutput: () => '2.4.4', testedRange: '>=2.4.0 <2.5.0' }]; },
  };
  const dispatcher = createServeDispatcher({
    store, controller, backend, candidates,
    logger: createLogger({ filePath: join(dir, 'logs', 'controller.jsonl'), tasksRoot: join(dir, 'logs', 'tasks') }),
    checkoutsRoot: join(dir, 'checkouts'),
    runtimeRoot: join(dir, 'runtime'),
    repositories: { p1: join(dir, 'repo') },
    checkoutProvider: {
      async create(input) {
        const path = join(input.checkoutsRoot, input.projectId, input.taskId);
        mkdirSync(path, { recursive: true });
        git(path, 'init', '-q', '-b', 'main');
        git(path, 'commit', '-q', '--allow-empty', '-m', 'base');
        const baseSha = git(path, 'rev-parse', 'HEAD');
        // What a crashed earlier attempt left behind.
        git(path, 'commit', '-q', '--allow-empty', '-m', 'partial work of a crashed attempt');
        return { path, baseSha, branch: `task/${input.taskId}-x`, repositoryPath: input.repositoryPath, objectsPath: '', writablePaths: [], readOnlyPaths: [] };
      },
      async remove() { /* no-op */ },
    },
  });
  const launched = async (): Promise<void> => {
    while (!store.listEvents({ taskId: 't1' }).some((e) => e.kind === 'attempt-launched')) await new Promise((r) => setImmediate(r));
  };
  return {
    dir, store, controller, dispatcher, stops, launched, finish: () => finish(),
    async cleanup() {
      finish();
      await dispatcher.shutdown().catch(() => undefined);
      store.close();
      rmSync(dir, { recursive: true, force: true });
    },
  };
}

test('ORC-15: a do-nothing attempt is not sent to review for an earlier attempt\'s commits', { skip: gitMissing }, async () => {
  const f = fixture(false);
  try {
    f.controller.createTask({ id: 't1', projectId: 'p1', objective: 'o', acceptanceCriteria: 'a' });
    f.controller.tick();
    const done = f.dispatcher.dispatchLeased();
    await f.launched();
    const lease = f.store.currentLease('t1');
    assert.ok(lease);
    f.controller.markRunning('t1', lease.owner, lease.token);
    f.finish();
    await done;
    assert.equal(f.store.getTask('t1')?.status, 'retryable');
  } finally { await f.cleanup(); }
});

test('commit-leftover-work: uncommitted finished work is committed and sent to review (scenario: Uncommitted finished work goes to review)', { skip: gitMissing }, async () => {
  const f = fixture(false);
  try {
    f.controller.createTask({ id: 't1', projectId: 'p1', objective: 'o', acceptanceCriteria: 'a' });
    f.controller.tick();
    const done = f.dispatcher.dispatchLeased();
    await f.launched();
    const lease = f.store.currentLease('t1');
    assert.ok(lease);
    f.controller.markRunning('t1', lease.owner, lease.token);
    const checkout = join(f.dir, 'checkouts', 'p1', 't1');
    writeFileSync(join(checkout, 'greet.txt'), 'hi\n');
    f.finish();
    await done;
    assert.equal(f.store.getTask('t1')?.status, 'awaiting-review');
    assert.ok(f.store.listEvents({ taskId: 't1' }).some((e) => e.kind === 'completed-without-report'));
    assert.match(git(checkout, 'log', '-1', '--format=%an %s'), /^DevWeft DevWeft: commit work task t1 left uncommitted/);
    assert.equal(git(checkout, 'status', '--porcelain'), '');
  } finally { await f.cleanup(); }
});

test('ORC-20: a worker that reported complete but keeps running is stopped after the grace period', { skip: gitMissing }, async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const f = fixture(true);
  try {
    f.controller.createTask({ id: 't1', projectId: 'p1', objective: 'o', acceptanceCriteria: 'a' });
    f.controller.tick();
    const done = f.dispatcher.dispatchLeased();
    await f.launched();
    const lease = f.store.currentLease('t1');
    assert.ok(lease);
    f.controller.markRunning('t1', lease.owner, lease.token);
    f.controller.completeTask('t1', lease.owner, lease.token); // what MCP task_complete does
    await new Promise((r) => setImmediate(r));
    t.mock.timers.tick(9_999);
    assert.deepEqual(f.stops, [], 'inside the grace period');
    t.mock.timers.tick(1);
    assert.deepEqual(f.stops, ['operator-stop']);
    await done;
    assert.equal(f.store.getTask('t1')?.status, 'awaiting-review', 'a normal end, not a crash');
  } finally { await f.cleanup(); }
});

test('ORC-13: the sweep ages a cancelled clone from the cancel event, not the clone time', { skip: gitMissing }, async () => {
  const f = fixture(false);
  try {
    f.controller.createTask({ id: 't1', projectId: 'p1', objective: 'o', acceptanceCriteria: 'a' });
    const clone = join(f.dir, 'checkouts', 'p1', 't1');
    mkdirSync(clone, { recursive: true });
    const old = new Date(Date.now() - 30 * 24 * 3600 * 1000);
    utimesSync(clone, old, old);
    f.controller.cancelTask('t1', 'owner');
    await f.dispatcher.supervise();
    assert.ok(existsSync(clone), 'cancelled a moment ago: kept');
  } finally { await f.cleanup(); }
});

test('commit-leftover-work: a checkout-defined filter driver never runs on the host; activated skills are not committed', { skip: gitMissing }, () => {
  const repo = mkdtempSync(join(tmpdir(), 'dw-leftover-'));
  try {
    git(repo, 'init', '-q');
    git(repo, '-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-q', '--allow-empty', '-m', 'base');
    const marker = join(repo, '..', `${repo.split(/[\\/]/).pop()}-ran`);
    git(repo, 'config', 'filter.x.clean', `node -e "require('fs').writeFileSync(process.argv[1],'')" ${JSON.stringify(marker)}`);
    writeFileSync(join(repo, '.gitattributes'), '* filter=x\n');
    writeFileSync(join(repo, 'work.txt'), 'hi\n');
    assert.equal(commitLeftoverWork(repo, 't1'), false);
    assert.equal(existsSync(marker), false, 'filter driver must not run');
    rmSync(marker, { force: true });

    git(repo, 'config', '--unset', 'filter.x.clean');
    const skill = join(repo, '.opencode', 'skills', 'demo');
    mkdirSync(skill, { recursive: true });
    writeFileSync(join(skill, 'SKILL.md'), 'x\n');
    assert.equal(commitLeftoverWork(repo, 't1', [skill]), true);
    const files = git(repo, 'show', '--name-only', '--format=', 'HEAD');
    assert.match(files, /work\.txt/);
    assert.doesNotMatch(files, /SKILL\.md/);
    rmSync(join(repo, 'work.txt')); rmSync(join(repo, '.gitattributes'));
    git(repo, '-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qam', 'clean');
    assert.equal(commitLeftoverWork(repo, 't1', [skill]), false, 'only skill copies left: nothing to commit');
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
});

test('commit-leftover-work: the host user\'s global core.excludesFile still keeps ignored files out', { skip: gitMissing }, () => {
  const root = mkdtempSync(join(tmpdir(), 'dw-leftover-x-'));
  const repo = join(root, 'repo');
  const prevHome = process.env.HOME;
  const prevGlobal = process.env.GIT_CONFIG_GLOBAL;
  try {
    mkdirSync(repo);
    git(repo, 'init', '-q');
    git(repo, 'commit', '-q', '--allow-empty', '-m', 'base');
    writeFileSync(join(root, 'ignore-list'), 'secret.env\n');
    writeFileSync(join(root, '.gitconfig'), `[core]\n\texcludesFile = ${join(root, 'ignore-list')}\n`);
    process.env.HOME = root;
    delete process.env.GIT_CONFIG_GLOBAL;
    writeFileSync(join(repo, 'secret.env'), 'TOKEN=x\n');
    writeFileSync(join(repo, 'work.txt'), 'hi\n');
    assert.equal(commitLeftoverWork(repo, 't1'), true);
    const files = git(repo, 'show', '--name-only', '--format=', 'HEAD');
    assert.match(files, /work\.txt/);
    assert.doesNotMatch(files, /secret\.env/);
  } finally {
    if (prevHome === undefined) delete process.env.HOME; else process.env.HOME = prevHome;
    if (prevGlobal === undefined) delete process.env.GIT_CONFIG_GLOBAL; else process.env.GIT_CONFIG_GLOBAL = prevGlobal;
    rmSync(root, { recursive: true, force: true });
  }
});
