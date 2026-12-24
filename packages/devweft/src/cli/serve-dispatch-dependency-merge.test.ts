// sequential-drafted-tasks: a dependant's NEW task branch includes each
// reviewed, not yet integrated dependency; a conflicting one is aborted,
// recorded as `dependency-merge-skipped`, and the clone stays clean.
// Real store + controller + dispatcher + real git + a fake CLI.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { openStore } from '../store/index.ts';
import { createController } from '../controller/index.ts';
import { createCheckoutProvider } from '../checkout/index.ts';
import { createSandboxBackend } from '../sandbox/index.ts';
import { createLogger } from '../log/index.ts';
import { opencodeDefinition } from '../execution/index.ts';
import type { AgentCliDefinition } from '../execution/index.ts';
import { createServeDispatcher } from './serve.ts';
import type { Candidate } from '../models/index.ts';

function freeCandidate(): Candidate {
  return {
    provider: 'fakeprov', model: 'fake-1',
    entry: { cost: { input: 0, output: 0 }, tool_call: true, reasoning: true, limit: { context: 128000 } },
    listed: true, overlay: { access: 'api-key', trainsOnPrompts: false },
    account: { id: 'acct-a', signedIn: true },
  };
}

test('a dependant checkout holds the reviewed dependency commit; a conflicting dependency is skipped with an event', { skip: process.platform !== 'linux', timeout: 60000 }, async () => {
  const dir = mkdtempSync(join(tmpdir(), 'dw-dep-merge-'));
  const store = openStore(join(dir, 'store.db'));
  try {
    const controller = createController(store, { candidates: [freeCandidate()], projects: [{ id: 'p1', trainingConsent: true }] });
    const repo = join(dir, 'repo');
    mkdirSync(repo, { recursive: true });
    const env = { ...process.env, HOME: dir, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@example.invalid', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@example.invalid' };
    const git = (cwd: string, ...args: string[]): string => {
      const r = spawnSync('git', args, { cwd, encoding: 'utf8', env });
      assert.equal(r.status, 0, `git ${args.join(' ')}: ${r.stderr}`);
      return r.stdout.trim();
    };
    const commit = (cwd: string, file: string, content: string): string => {
      writeFileSync(join(cwd, file), content);
      git(cwd, 'add', '--', file);
      git(cwd, 'commit', '-qm', `edit ${file}`);
      return git(cwd, 'rev-parse', 'HEAD');
    };
    git(repo, 'init', '-q', '-b', 'main');
    commit(repo, 'f.txt', 'l1\nl2\nl3\n');
    git(repo, 'branch', 'ai/integration');
    const checkoutsRoot = join(dir, 'checkouts');
    const provider = createCheckoutProvider();
    // Two reviewed dependencies whose work lives in their own checkouts; C conflicts with A.
    for (const id of ['a', 'c']) controller.createTask({ id, projectId: 'p1', objective: 'x', acceptanceCriteria: 'y' });
    const a = await provider.create({ repositoryPath: repo, checkoutsRoot, projectId: 'p1', taskId: 'a', slug: 'a' });
    const aTip = commit(a.path, 'f.txt', 'l1\nA\nl3\n');
    const c = await provider.create({ repositoryPath: repo, checkoutsRoot, projectId: 'p1', taskId: 'c', slug: 'c' });
    commit(c.path, 'f.txt', 'l1\nC\nl3\n');
    for (const id of ['a', 'c']) store.updateTaskStatus(id, 'reviewed');
    controller.createTask({ id: 'b', projectId: 'p1', objective: 'Build', acceptanceCriteria: 'Pass', dependencies: ['a', 'c'] });

    const cli = join(dir, 'opencode-fake');
    writeFileSync(cli, `#!${process.execPath}\nif (process.argv[2] === '--version') { console.log('1.0.0'); }\nprocess.exit(0);\n`, 'utf8');
    chmodSync(cli, 0o755);
    const defs: AgentCliDefinition[] = [{ ...opencodeDefinition(), command: cli, testedRange: '>=0.0.0' }];
    const dispatcher = createServeDispatcher({
      store, controller,
      logger: createLogger({ filePath: join(dir, 'logs', 'controller.jsonl'), tasksRoot: join(dir, 'logs', 'tasks') }),
      checkoutsRoot, runtimeRoot: join(dir, 'runtime'),
      candidates: [freeCandidate()], repositories: { p1: repo },
      definitions: defs, defaultDefinitionId: 'opencode',
      resolveAgents: { definitions: () => defs, isDisabled: () => false, selectedDefinitionId: () => undefined },
      level: 'L0', sandbox: createSandboxBackend(), checkoutProvider: provider,
      parentEnv: { PATH: process.env.PATH ?? '/usr/bin:/bin', LANG: 'C.UTF-8' },
      mcpServerPath: ['/usr/bin/node', '/x/devweft.ts', 'mcp'],
    });
    controller.tick();
    const results = await dispatcher.dispatchLeased();
    assert.equal(results.find((r) => r.taskId === 'b')?.outcome, 'launched', JSON.stringify(results));

    const bPath = join(checkoutsRoot, 'p1', 'b');
    git(bPath, 'merge-base', '--is-ancestor', aTip, 'HEAD');
    assert.equal(readFileSync(join(bPath, 'f.txt'), 'utf8'), 'l1\nA\nl3\n');
    assert.equal(existsSync(join(bPath, '.git', 'MERGE_HEAD')), false);
    assert.equal(git(bPath, 'status', '--porcelain'), '');
    const skipped = store.listEvents({ taskId: 'b' }).filter((e) => e.kind === 'dependency-merge-skipped');
    assert.equal(skipped.length, 1);
    const payload = skipped[0]!.payload as { dependency: string; reason: string };
    assert.equal(payload.dependency, 'c');
    assert.match(payload.reason, /^merge conflict: /);
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('a request-changes follow-up starts with the rejected attempt\'s work merged in; a plain retry does not', { skip: process.platform !== 'linux', timeout: 60000 }, async () => {
  const dir = mkdtempSync(join(tmpdir(), 'dw-prev-work-'));
  const store = openStore(join(dir, 'store.db'));
  try {
    const controller = createController(store, { candidates: [freeCandidate()], projects: [{ id: 'p1', trainingConsent: true }] });
    const repo = join(dir, 'repo');
    mkdirSync(repo, { recursive: true });
    const env = { ...process.env, HOME: dir, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@example.invalid', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@example.invalid' };
    const git = (cwd: string, ...args: string[]): string => {
      const r = spawnSync('git', args, { cwd, encoding: 'utf8', env });
      assert.equal(r.status, 0, `git ${args.join(' ')}: ${r.stderr}`);
      return r.stdout.trim();
    };
    git(repo, 'init', '-q', '-b', 'main');
    writeFileSync(join(repo, 'f.txt'), 'base\n');
    git(repo, 'add', 'f.txt');
    git(repo, 'commit', '-qm', 'base');
    git(repo, 'branch', 'ai/integration');
    const checkoutsRoot = join(dir, 'checkouts');
    const provider = createCheckoutProvider();
    for (const id of ['t', 'u']) controller.createTask({ id, projectId: 'p1', objective: 'x', acceptanceCriteria: 'y' });
    const tips: Record<string, string> = {};
    for (const id of ['t', 'u']) {
      const co = await provider.create({ repositoryPath: repo, checkoutsRoot, projectId: 'p1', taskId: id, slug: id });
      writeFileSync(join(co.path, `${id}.txt`), 'work\n');
      git(co.path, 'add', `${id}.txt`);
      git(co.path, 'commit', '-qm', `work ${id}`);
      tips[id] = git(co.path, 'rev-parse', 'HEAD');
      store.updateTaskStatus(id, 'awaiting-review');
    }
    const { followUp } = controller.requestChanges('t', 'reviewer', 'Reject qty 0.');
    store.updateTaskStatus('u', 'failed');
    const retry = controller.retryTask('u', 'reviewer').task;

    const cli = join(dir, 'opencode-fake');
    writeFileSync(cli, `#!${process.execPath}\nif (process.argv[2] === '--version') { console.log('1.0.0'); }\nprocess.exit(0);\n`, 'utf8');
    chmodSync(cli, 0o755);
    const defs: AgentCliDefinition[] = [{ ...opencodeDefinition(), command: cli, testedRange: '>=0.0.0' }];
    const dispatcher = createServeDispatcher({
      store, controller,
      logger: createLogger({ filePath: join(dir, 'logs', 'controller.jsonl'), tasksRoot: join(dir, 'logs', 'tasks') }),
      checkoutsRoot, runtimeRoot: join(dir, 'runtime'),
      candidates: [freeCandidate()], repositories: { p1: repo },
      definitions: defs, defaultDefinitionId: 'opencode',
      resolveAgents: { definitions: () => defs, isDisabled: () => false, selectedDefinitionId: () => undefined },
      level: 'L0', sandbox: createSandboxBackend(), checkoutProvider: provider,
      parentEnv: { PATH: process.env.PATH ?? '/usr/bin:/bin', LANG: 'C.UTF-8' },
      mcpServerPath: ['/usr/bin/node', '/x/devweft.ts', 'mcp'],
    });
    for (let i = 0; i < 2; i++) { controller.tick(); await dispatcher.dispatchLeased(); }

    const fPath = join(checkoutsRoot, 'p1', followUp.id);
    git(fPath, 'merge-base', '--is-ancestor', tips.t!, 'HEAD');
    assert.equal(readFileSync(join(fPath, 't.txt'), 'utf8'), 'work\n');
    assert.match(git(fPath, 'log', '-1', '--format=%s', 'HEAD'), /^Carry over the work of t, sent back for changes$/);
    assert.equal(store.listEvents({ taskId: followUp.id }).filter((e) => e.kind === 'previous-work-merged').length, 1);
    const rPath = join(checkoutsRoot, 'p1', retry.id);
    assert.equal(existsSync(join(rPath, 'u.txt')), false, 'a retry starts fresh');
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
