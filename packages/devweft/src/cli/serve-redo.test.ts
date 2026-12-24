// integration-conflict-redo: a conflicted integration is visible on the task
// read model, and redo-on-latest keeps the work on a backup branch, resets
// the task branch to ai/integration, removes the checkout and readies the task.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore } from '../store/index.ts';
import { loadConfig } from '../config/index.ts';
import { Platform } from '../platform/index.ts';
import { integrationConflicts, listTaskNotes } from '../controller/index.ts';
import { ServeHandler } from './serve.ts';

const gitEnv = {
  ...process.env,
  GIT_AUTHOR_NAME: 'redo-test',
  GIT_AUTHOR_EMAIL: 'redo-test@example.invalid',
  GIT_COMMITTER_NAME: 'redo-test',
  GIT_COMMITTER_EMAIL: 'redo-test@example.invalid',
};

function git(cwd: string, ...args: string[]): string {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8', env: gitEnv });
  assert.equal(r.status, 0, `git ${args.join(' ')} failed: ${r.stderr ?? ''}`);
  return (r.stdout ?? '').trim();
}

function commit(repo: string, name: string, content: string, message: string): void {
  writeFileSync(join(repo, name), content);
  git(repo, 'add', '--', name);
  git(repo, 'commit', '-q', '-m', message);
}

function setup() {
  const home = mkdtempSync(join(tmpdir(), 'devweft-serve-redo-'));
  const roots = Platform.paths({ home, env: {}, cwd: home });
  Platform.ensureRoots(roots);
  writeFileSync(join(roots.config, 'config.json'), JSON.stringify({ $schema: 'urn:devweft:schema:config:v1' }) + '\n', 'utf8');
  const repo = join(home, 'repo');
  mkdirSync(repo);
  git(repo, 'init', '-q', '-b', 'main');
  commit(repo, 'f.txt', 'base\n', 'base');
  git(repo, 'branch', 'task/t1-t1');
  git(repo, 'branch', 'task/t2-t2');
  git(repo, 'checkout', '-qb', 'ai/integration');
  commit(repo, 'f.txt', 'integration\n', 'integration work');
  git(repo, 'checkout', '-q', 'main');
  const checkout = join(roots.data, 'checkouts', 'p1', 't1');
  mkdirSync(join(roots.data, 'checkouts', 'p1'), { recursive: true });
  git(home, 'clone', '-q', '--shared', '--branch', 'task/t1-t1', repo, checkout);
  commit(checkout, 'f.txt', 'task work\n', 'task work');
  const workSha = git(checkout, 'rev-parse', 'HEAD');
  const store = openStore(join(roots.data, 'devweft.db'));
  store.addProject({ id: 'p1', repositoryPath: repo, targetBranch: 'main' });
  const config = loadConfig({ userFile: join(roots.config, 'config.json') });
  const handler = new ServeHandler(store, config, 'cli', roots.data, roots.config, {
    deviceProbe: () => ({ platform: 'linux', arch: 'x64', totalRamMb: 16384, freeRamMb: 8192, cpus: 8, load1: 0, freeDiskBytes: 64 * 1024 ** 3, gpus: [], tools: [] }),
  });
  handler.registerProject('p1');
  const controller = handler.controllerForDispatch();
  for (const id of ['t1', 't2']) {
    controller.createTask({ id, projectId: 'p1', objective: 'o', acceptanceCriteria: 'a' });
    for (const to of ['ready', 'leased', 'running', 'awaiting-review', 'reviewed'] as const) controller.transition(id, to, { actor: 'scheduler' });
  }
  return {
    repo, checkout, workSha, store, handler,
    cleanup() { store.close(); rmSync(home, { recursive: true, force: true }); },
  };
}

type Principal = { kind: 'ui' | 'remote'; id: string; scopes: string[] };
const LOCAL: Principal = { kind: 'ui', id: 'ui', scopes: ['local'] };

function req(f: ReturnType<typeof setup>, taskId: string, body: Record<string, unknown>, principal: Principal = LOCAL) {
  return f.handler.handleCommand({
    method: 'POST',
    path: `/v1/tasks/${taskId}/commands`,
    principal: principal as never,
    scopes: principal.scopes as never,
    body,
  });
}

const bodyOf = (r: { body: unknown }) => (r.body ?? {}) as Record<string, unknown>;

test('real git: conflicted integration shows on the task, redo-on-latest keeps the work and restarts from ai/integration', async () => {
  const f = setup();
  try {
    const integ = git(f.repo, 'rev-parse', 'ai/integration');
    const refused = await req(f, 't1', { command: 'integrate' });
    assert.equal(refused.status, 409);
    assert.match(JSON.stringify(refused.body), /integration conflict/);
    const conflict = integrationConflicts(f.store.listEvents({ projectId: 'p1' })).get('t1');
    assert.ok(conflict);
    assert.deepEqual(conflict.paths, ['f.txt']);
    assert.equal(typeof conflict.at, 'number');

    const redone = await req(f, 't1', { command: 'redo-on-latest' });
    assert.equal(redone.status, 200, JSON.stringify(redone.body));
    const task = bodyOf(redone).task as Record<string, unknown>;
    assert.equal(task.status, 'ready');
    assert.equal(task.lastIntegrationConflict, null);
    assert.equal(bodyOf(redone).backupBranch, 'task/t1-t1-conflict-1');
    assert.equal(git(f.repo, 'rev-parse', 'task/t1-t1-conflict-1'), f.workSha);
    assert.equal(git(f.repo, 'rev-parse', 'task/t1-t1'), integ);
    assert.equal(existsSync(f.checkout), false);
    assert.equal(f.store.getTask('t1')?.baseRef, integ);
    const notes = listTaskNotes(f.store, 't1');
    assert.equal(notes.length, 1);
    assert.match(notes[0]?.text ?? '', /f\.txt/);
    assert.match(notes[0]?.text ?? '', /task\/t1-t1-conflict-1/);
    const transition = f.store.listEvents({ taskId: 't1' }).filter((e) => e.kind === 'transition').at(-1);
    assert.deepEqual(transition?.payload, { from: 'reviewed', to: 'ready', reason: 'redo-on-latest' });
  } finally {
    f.cleanup();
  }
});

test('redo-on-latest without a recorded conflict is refused with 409 and changes nothing', async () => {
  const f = setup();
  try {
    const before = git(f.repo, 'rev-parse', 'task/t2-t2');
    const r = await req(f, 't2', { command: 'redo-on-latest' });
    assert.equal(r.status, 409);
    assert.equal((bodyOf(r).error as { code: string }).code, 'no-integration-conflict');
    assert.equal(f.store.getTask('t2')?.status, 'reviewed');
    assert.equal(git(f.repo, 'rev-parse', 'task/t2-t2'), before);
    assert.equal(spawnSync('git', ['rev-parse', '--verify', '--quiet', 'task/t2-t2-conflict-1'], { cwd: f.repo }).status, 1);
  } finally {
    f.cleanup();
  }
});

test('redo-on-latest refuses a non-local principal', async () => {
  const f = setup();
  try {
    await req(f, 't1', { command: 'integrate' });
    const r = await req(f, 't1', { command: 'redo-on-latest' }, { kind: 'remote', id: 'phone', scopes: ['read'] });
    assert.equal(r.status, 403);
    assert.equal(f.store.getTask('t1')?.status, 'reviewed');
    assert.equal(existsSync(f.checkout), true);
  } finally {
    f.cleanup();
  }
});

test('a plain resume cannot move a reviewed task back to ready', async () => {
  const f = setup();
  try {
    const r = await req(f, 't2', { command: 'resume' });
    assert.equal(r.status, 409);
    assert.match(JSON.stringify(r.body), /not declared/);
    assert.equal(f.store.getTask('t2')?.status, 'reviewed');
  } finally {
    f.cleanup();
  }
});

test('conflict-reject closes a conflicted reviewed task and keeps its branch; a fail review cannot', async () => {
  const f = setup();
  try {
    const failed = f.handler.controllerForDispatch();
    assert.throws(() => failed.recordReview('t2', 'fail', 'architect-1'), /not declared/);
    assert.equal((await req(f, 't2', { command: 'conflict-reject' })).status, 409);
    await req(f, 't1', { command: 'integrate' });
    const before = git(f.repo, 'rev-parse', 'task/t1-t1');
    const r = await req(f, 't1', { command: 'conflict-reject' });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.equal(f.store.getTask('t1')?.status, 'rejected');
    assert.equal(git(f.repo, 'rev-parse', 'task/t1-t1'), before);
  } finally {
    f.cleanup();
  }
});

test('redo-on-latest with a reviewer note redoes an awaiting-review task that never conflicted', async () => {
  const f = setup();
  try {
    f.handler.controllerForDispatch().createTask({ id: 't3', projectId: 'p1', objective: 'o', acceptanceCriteria: 'a' });
    for (const to of ['ready', 'leased', 'running', 'awaiting-review'] as const) f.handler.controllerForDispatch().transition('t3', to, { actor: 'scheduler' });
    git(f.repo, 'branch', 'task/t3-t3', 'main');
    git(f.repo, 'checkout', '-q', 'task/t3-t3');
    commit(f.repo, 'g.txt', 'own design\n', 'own design');
    const old = git(f.repo, 'rev-parse', 'HEAD');
    git(f.repo, 'checkout', '-q', 'main');
    const integ = git(f.repo, 'rev-parse', 'ai/integration');

    assert.equal((await req(f, 't3', { command: 'redo-on-latest' })).status, 409);
    assert.equal((await req(f, 't3', { command: 'redo-on-latest', note: '   ' })).status, 409);
    assert.equal((await req(f, 't3', { command: 'redo-on-latest', note: 'x'.repeat(2001) })).status, 400);
    assert.equal(f.store.getTask('t3')?.status, 'awaiting-review');
    assert.equal(git(f.repo, 'rev-parse', 'task/t3-t3'), old);

    const r = await req(f, 't3', { command: 'redo-on-latest', note: '  use the tip_split package  ' });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.equal((bodyOf(r).task as Record<string, unknown>).status, 'ready');
    assert.equal(git(f.repo, 'rev-parse', bodyOf(r).backupBranch as string), old);
    assert.equal(git(f.repo, 'rev-parse', 'task/t3-t3'), integ);
    const text = listTaskNotes(f.store, 't3')[0]?.text ?? '';
    assert.match(text, /Redo on latest \(reviewer\): use the tip_split package\./);
    assert.doesNotMatch(text, /conflicted/);
  } finally {
    f.cleanup();
  }
});
