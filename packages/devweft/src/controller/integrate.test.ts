import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { completeTaskInput, harness } from './harness.ts';
import { IllegalTransitionError } from './index.ts';
import type { IntegrationMergeResult } from './index.ts';
import { integrateTaskBranch } from '../checkout/index.ts';

const gitEnv = {
  ...process.env,
  GIT_AUTHOR_NAME: 'integrate-test',
  GIT_AUTHOR_EMAIL: 'integrate-test@example.invalid',
  GIT_COMMITTER_NAME: 'integrate-test',
  GIT_COMMITTER_EMAIL: 'integrate-test@example.invalid',
};

function git(cwd: string, ...args: string[]): string {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8', env: gitEnv });
  assert.equal(r.status, 0, `git ${args.join(' ')} failed: ${r.stderr ?? ''}`);
  return (r.stdout ?? '').trim();
}

function commitFile(repo: string, name: string, content: string, message: string): void {
  writeFileSync(join(repo, name), content);
  git(repo, 'add', '--', name);
  git(repo, 'commit', '-q', '-m', message);
}

/** Source repo where task/t1-t1 is ready to merge into ai/integration;
 * the work lives in a per-task checkout cloned --shared from it. */
function makeRepo(): { root: string; repo: string; mainSha: string; checkout: string } {
  const root = mkdtempSync(join(tmpdir(), 'dw-integrate-test-'));
  const repo = join(root, 'repo');
  mkdirSync(repo, { recursive: true });
  git(repo, 'init', '-q', '-b', 'main');
  commitFile(repo, 'f.txt', 'l1\nl2\nl3\n', 'base');
  commitFile(repo, 'g.txt', 'base\n', 'base g');
  git(repo, 'checkout', '-qb', 'task/t1-t1');
  commitFile(repo, 'g.txt', 'task work\n', 'task work');
  git(repo, 'checkout', '-q', 'main');
  commitFile(repo, 'f.txt', 'l1\nMAIN\nl3\n', 'main work');
  const checkout = join(root, 't1-co');
  git(root, 'clone', '-q', '--shared', '--branch', 'task/t1-t1', repo, 't1-co');
  return { root, repo, mainSha: git(repo, 'rev-parse', 'main'), checkout };
}

function reviewed(h: ReturnType<typeof harness>, id: string) {
  h.controller.createTask(completeTaskInput(id));
  h.controller.tick();
  const lease = h.store.currentLease(id);
  assert.ok(lease);
  h.controller.markRunning(id, lease.owner, lease.token);
  h.controller.completeTask(id, lease.owner, lease.token);
  h.controller.recordReview(id, 'pass', 'architect-1');
  assert.equal(h.store.getTask(id)?.status, 'reviewed');
}

test('clean integration: status integrated, integration-recorded names the merge SHA', () => {
  const seams: Array<{ taskId: string; projectId: string; branch: string | null; checkoutPath: string | null }> = [];
  const h = harness({
    checkoutPathFor: (projectId, taskId) => `/checkouts/${projectId}/${taskId}`,
    integration: (input): IntegrationMergeResult => {
      seams.push(input);
      return { status: 'merged', mergeSha: 'a'.repeat(40), created: true };
    },
  });
  try {
    reviewed(h, 't1');
    const { task: row } = h.controller.integrate('t1', 'architect-1');
    assert.equal(row.status, 'integrated');
    assert.deepEqual(seams, [{ taskId: 't1', projectId: 'p1', branch: 'task/t1-t1', checkoutPath: '/checkouts/p1/t1' }]);
    const events = h.store.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'integration-recorded');
    assert.equal(events.length, 1);
    const payload = events[0]?.payload as Record<string, unknown>;
    assert.equal(payload.mergeSha, 'a'.repeat(40));
    assert.equal(payload.targetBranch, 'ai/integration');
    assert.equal(payload.taskBranch, 'task/t1-t1');
    assert.equal(payload.created, true);
  } finally {
    h.cleanup();
  }
});

test('conflict: task stays reviewed, refusal names paths, nothing integrated', () => {
  const h = harness({
    integration: (): IntegrationMergeResult => ({ status: 'conflict', paths: ['f.txt', 'src/x.ts'] }),
  });
  try {
    reviewed(h, 't1');
    assert.throws(
      () => h.controller.integrate('t1', 'architect-1'),
      (err: unknown) => err instanceof IllegalTransitionError && /f\.txt/.test((err as Error).message),
    );
    assert.equal(h.store.getTask('t1')?.status, 'reviewed');
    const refused = h.store.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'transition-refused');
    assert.ok(refused.some((e) => (e.payload as { reason?: string }).reason === 'integration-conflict'));
    assert.equal(h.store.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'integration-recorded').length, 0);
  } finally {
    h.cleanup();
  }
});

test('unavailable seam result refuses fail-closed and keeps reviewed', () => {
  const h = harness({
    integration: (): IntegrationMergeResult => ({ status: 'unavailable', message: 'no repository registered for project p1' }),
  });
  try {
    reviewed(h, 't1');
    assert.throws(() => h.controller.integrate('t1', 'architect-1'), IllegalTransitionError);
    assert.equal(h.store.getTask('t1')?.status, 'reviewed');
    const refused = h.store.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'transition-refused');
    assert.ok(refused.some((e) => (e.payload as { reason?: string }).reason === 'integration-unavailable'));
  } finally {
    h.cleanup();
  }
});

test('real git: integrate merges the task branch into ai/integration and leaves main alone', () => {
  const fx = makeRepo();
  const h = harness({
    integration: (input): IntegrationMergeResult => {
      const r = integrateTaskBranch({
        repositoryPath: fx.repo,
        taskBranch: input.branch ?? '',
        checkoutPath: input.checkoutPath ?? fx.checkout,
        targetBranch: 'main',
      });
      if (r.status === 'merged') return { status: 'merged', mergeSha: r.mergeSha, created: r.created };
      if (r.status === 'conflict') return { status: 'conflict', paths: r.paths };
      return { status: 'unavailable', message: r.message };
    },
  });
  try {
    reviewed(h, 't1');
    const { task: row } = h.controller.integrate('t1', 'architect-1');
    assert.equal(row.status, 'integrated');
    const events = h.store.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'integration-recorded');
    assert.equal(events.length, 1);
    const payload = events[0]?.payload as { mergeSha?: string; created?: boolean };
    assert.ok(payload.mergeSha && /^[0-9a-f]{40}$/.test(payload.mergeSha));
    assert.equal(payload.created, true, 'ai/integration did not exist before this integration');
    assert.equal(git(fx.repo, 'rev-parse', 'main'), fx.mainSha, 'main unchanged');
    assert.equal(git(fx.repo, 'rev-parse', 'ai/integration'), payload.mergeSha);
    assert.equal(git(fx.repo, 'rev-parse', '--abbrev-ref', 'HEAD'), 'main');
    assert.equal(git(fx.repo, 'status', '--porcelain'), '', 'working tree clean and untouched');
  } finally {
    h.cleanup();
    rmSync(fx.root, { recursive: true, force: true });
  }
});

test('real git B1: checkout-only work merges even when the source task ref is at base', () => {
  const fx = makeRepo();
  const h = harness({
    integration: (input): IntegrationMergeResult => {
      const r = integrateTaskBranch({
        repositoryPath: fx.repo,
        taskBranch: input.branch ?? '',
        checkoutPath: input.checkoutPath ?? fx.checkout,
        targetBranch: 'main',
      });
      if (r.status === 'merged') return { status: 'merged', mergeSha: r.mergeSha, created: r.created };
      if (r.status === 'conflict') return { status: 'conflict', paths: r.paths };
      return { status: 'unavailable', message: r.message };
    },
  });
  try {
    // Force the F3 state: source task ref back at the branch base,
    // work commit exists only in the checkout (plus a fresh commit).
    const baseSha = git(fx.checkout, 'rev-parse', 'HEAD~1');
    git(fx.repo, 'update-ref', 'refs/heads/task/t1-t1', baseSha);
    commitFile(fx.checkout, 'g.txt', 'fresh work\n', 'fresh task work');
    const freshCommit = git(fx.checkout, 'rev-parse', 'HEAD');
    reviewed(h, 't1');
    const { task: row } = h.controller.integrate('t1', 'architect-1');
    assert.equal(row.status, 'integrated');
    const parents = git(fx.repo, 'show', '-s', '--format=%P', 'ai/integration').split(' ');
    assert.equal(parents[1], freshCommit, 'merge second parent is the checkout-only work commit');
    assert.equal(git(fx.repo, 'rev-parse', 'task/t1-t1'), baseSha, 'source task ref never moved');
  } finally {
    h.cleanup();
    rmSync(fx.root, { recursive: true, force: true });
  }
});

test('real git B2: ai/integration checked out clean refuses and the task stays reviewed', () => {
  const fx = makeRepo();
  const h = harness({
    integration: (input): IntegrationMergeResult => {
      const r = integrateTaskBranch({
        repositoryPath: fx.repo,
        taskBranch: input.branch ?? '',
        checkoutPath: input.checkoutPath ?? fx.checkout,
        targetBranch: 'main',
      });
      if (r.status === 'merged') return { status: 'merged', mergeSha: r.mergeSha, created: r.created };
      if (r.status === 'conflict') return { status: 'conflict', paths: r.paths };
      return { status: 'unavailable', message: r.message };
    },
  });
  try {
    git(fx.repo, 'checkout', '-q', '-b', 'ai/integration');
    const integBefore = git(fx.repo, 'rev-parse', 'ai/integration');
    assert.equal(git(fx.repo, 'status', '--porcelain'), '', 'fixture: tree is clean');
    reviewed(h, 't1');
    assert.throws(() => h.controller.integrate('t1', 'architect-1'), IllegalTransitionError);
    assert.equal(h.store.getTask('t1')?.status, 'reviewed');
    assert.equal(git(fx.repo, 'rev-parse', 'ai/integration'), integBefore);
    assert.equal(git(fx.repo, 'rev-parse', 'main'), fx.mainSha);
  } finally {
    h.cleanup();
    rmSync(fx.root, { recursive: true, force: true });
  }
});

test('no integration seam: legacy bare transition (existing suite behaviour)', () => {
  const h = harness();
  try {
    reviewed(h, 't1');
    const { task: row } = h.controller.integrate('t1', 'architect-1');
    assert.equal(row.status, 'integrated');
    assert.equal(
      h.store.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'integration-recorded').length,
      0,
      'no fake audit record without a merge',
    );
  } finally {
    h.cleanup();
  }
});

test('integrate before review is still refused even with a seam', () => {
  const calls: string[] = [];
  const h = harness({
    integration: (input): IntegrationMergeResult => {
      calls.push(input.taskId);
      return { status: 'merged', mergeSha: 'b'.repeat(40), created: false };
    },
  });
  try {
    h.controller.createTask(completeTaskInput('t1'));
    assert.throws(() => h.controller.integrate('t1', 'architect-1'), IllegalTransitionError);
    assert.deepEqual(calls, [], 'seam must not run for a non-reviewed task');
  } finally {
    h.cleanup();
  }
});

test('automatic integration refuses without an integration seam', () => {
  const h = harness();
  reviewed(h, 't1');
  assert.throws(() => h.controller.integrate('t1', 'auto-integrate', { trigger: 'auto', reviewer: 'r' }), /no integration path/);
  assert.equal(h.store.getTask('t1')?.status, 'reviewed');
});
