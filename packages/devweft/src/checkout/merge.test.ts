import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { integrateTaskBranch } from './index.ts';

const gitEnv = {
  ...process.env,
  GIT_AUTHOR_NAME: 'merge-test',
  GIT_AUTHOR_EMAIL: 'merge-test@example.invalid',
  GIT_COMMITTER_NAME: 'merge-test',
  GIT_COMMITTER_EMAIL: 'merge-test@example.invalid',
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

/** Repo on `main` with two divergent task branches: t1 clean, t2 conflicting on f.txt.
 * The task branches live in per-task checkouts cloned --shared from the
 * source repo (the real DevWeft layout), so their work commits exist
 * only there; the source refs stay at the base commit. */
function makeRepo(): { root: string; repo: string; mainSha: string; t1Checkout: string; t2Checkout: string } {
  const root = mkdtempSync(join(tmpdir(), 'dw-merge-test-'));
  const repo = join(root, 'repo');
  mkdirSync(repo, { recursive: true });
  git(repo, 'init', '-q', '-b', 'main');
  commitFile(repo, 'f.txt', 'l1\nl2\nl3\n', 'base');
  commitFile(repo, 'g.txt', 'base\n', 'base g');
  git(repo, 'checkout', '-qb', 'task/t1-work');
  commitFile(repo, 'g.txt', 'task work\n', 'task work');
  git(repo, 'checkout', '-q', 'main');
  git(repo, 'checkout', '-qb', 'task/t2-conflict');
  commitFile(repo, 'f.txt', 'l1\nTASK\nl3\n', 'conflicting task');
  git(repo, 'checkout', '-q', 'main');
  commitFile(repo, 'f.txt', 'l1\nMAIN\nl3\n', 'main work');
  // Real layout: work continues in per-task checkouts linked to the
  // source object store; the source task refs do NOT move with it.
  git(root, 'clone', '-q', '--shared', '--branch', 'task/t1-work', repo, 't1-co');
  git(root, 'clone', '-q', '--shared', '--branch', 'task/t2-conflict', repo, 't2-co');
  return {
    root,
    repo,
    mainSha: git(repo, 'rev-parse', 'main'),
    t1Checkout: join(root, 't1-co'),
    t2Checkout: join(root, 't2-co'),
  };
}

test('clean merge: ai/integration created from target, --no-ff merge, main unchanged, tree untouched', () => {
  const fx = makeRepo();
  try {
    const dirtyBefore = git(fx.repo, 'status', '--porcelain');
    const result = integrateTaskBranch(
      { repositoryPath: fx.repo, taskBranch: 'task/t1-work', checkoutPath: fx.t1Checkout, targetBranch: 'main' },
      { now: () => 1_700_000_000_000 },
    );
    assert.equal(result.status, 'merged');
    if (result.status !== 'merged') return;
    assert.equal(result.created, true);
    assert.equal(git(fx.repo, 'rev-parse', 'main'), fx.mainSha, 'main unchanged');
    assert.equal(git(fx.repo, 'rev-parse', 'ai/integration'), result.mergeSha);
    const parents = git(fx.repo, 'show', '-s', '--format=%P', result.mergeSha).split(' ');
    assert.equal(parents.length, 2, 'merge commit has two parents (--no-ff)');
    assert.equal(parents[0], fx.mainSha, 'first parent is the old ai/integration tip (= target tip)');
    assert.equal(parents[1], git(fx.t1Checkout, 'rev-parse', 'HEAD'), 'second parent is the checkout work commit');
    assert.notEqual(result.mergeSha, fx.mainSha, 'merge SHA differs from the old tip');
    assert.equal(git(fx.repo, 'show', 'ai/integration:g.txt'), 'task work');
    assert.equal(git(fx.repo, 'status', '--porcelain'), dirtyBefore, 'working tree untouched');
    assert.equal(git(fx.repo, 'rev-parse', '--abbrev-ref', 'HEAD'), 'main', 'checked-out branch untouched');
  } finally {
    rmSync(fx.root, { recursive: true, force: true });
  }
});

test('second integration merges onto existing ai/integration without recreating it', () => {
  const fx = makeRepo();
  try {
    const first = integrateTaskBranch({ repositoryPath: fx.repo, taskBranch: 'task/t1-work', checkoutPath: fx.t1Checkout, targetBranch: 'main' });
    assert.equal(first.status, 'merged');
    const second = integrateTaskBranch({ repositoryPath: fx.repo, taskBranch: 'task/t2-conflict', checkoutPath: fx.t2Checkout, targetBranch: 'main' });
    // t2 conflicts with main's f.txt change, which ai/integration already carries.
    assert.equal(second.status, 'conflict');
    if (second.status === 'conflict') assert.deepEqual(second.paths, ['f.txt']);
    assert.equal(git(fx.repo, 'rev-parse', 'main'), fx.mainSha);
    if (first.status === 'merged') {
      assert.equal(git(fx.repo, 'rev-parse', 'ai/integration'), first.mergeSha, 'conflict changed nothing');
    }
  } finally {
    rmSync(fx.root, { recursive: true, force: true });
  }
});

test('conflict: ai/integration unchanged, conflicting paths named, no merge commit', () => {
  const fx = makeRepo();
  try {
    // Seed ai/integration at main first via the clean t1 merge.
    const seeded = integrateTaskBranch({ repositoryPath: fx.repo, taskBranch: 'task/t1-work', checkoutPath: fx.t1Checkout, targetBranch: 'main' });
    assert.equal(seeded.status, 'merged');
    const before = git(fx.repo, 'rev-parse', 'ai/integration');
    const result = integrateTaskBranch({ repositoryPath: fx.repo, taskBranch: 'task/t2-conflict', checkoutPath: fx.t2Checkout, targetBranch: 'main' });
    assert.equal(result.status, 'conflict');
    if (result.status === 'conflict') assert.deepEqual(result.paths, ['f.txt']);
    assert.equal(git(fx.repo, 'rev-parse', 'ai/integration'), before, 'ai/integration untouched');
    assert.equal(git(fx.repo, 'rev-parse', 'main'), fx.mainSha);
    assert.equal(existsSync(join(fx.repo, '.git', 'MERGE_HEAD')), false, 'no half-merged state');
  } finally {
    rmSync(fx.root, { recursive: true, force: true });
  }
});

test('dirty working tree on ai/integration refuses and touches nothing', () => {
  const fx = makeRepo();
  try {
    git(fx.repo, 'checkout', '-q', '-b', 'ai/integration');
    writeFileSync(join(fx.repo, 'f.txt'), 'uncommitted\n');
    const integBefore = git(fx.repo, 'rev-parse', 'ai/integration');
    const result = integrateTaskBranch({ repositoryPath: fx.repo, taskBranch: 'task/t1-work', checkoutPath: fx.t1Checkout, targetBranch: 'main' });
    assert.equal(result.status, 'refusing');
    if (result.status === 'refusing') assert.match(result.message, /uncommitted|dirty|checked out/i);
    assert.equal(git(fx.repo, 'rev-parse', 'ai/integration'), integBefore);
    assert.equal(git(fx.repo, 'rev-parse', 'main'), fx.mainSha);
    assert.equal(readFileSync(join(fx.repo, 'f.txt'), 'utf8'), 'uncommitted\n', 'user edit preserved');
  } finally {
    rmSync(fx.root, { recursive: true, force: true });
  }
});

test('already-integrated task branch is a no-op merge at its tip', () => {
  const fx = makeRepo();
  try {
    const first = integrateTaskBranch({ repositoryPath: fx.repo, taskBranch: 'task/t1-work', checkoutPath: fx.t1Checkout, targetBranch: 'main' });
    assert.equal(first.status, 'merged');
    const again = integrateTaskBranch({ repositoryPath: fx.repo, taskBranch: 'task/t1-work', checkoutPath: fx.t1Checkout, targetBranch: 'main' });
    assert.equal(again.status, 'merged');
    if (first.status === 'merged' && again.status === 'merged') {
      assert.equal(again.mergeSha, first.mergeSha);
      assert.equal(again.created, false);
    }
  } finally {
    rmSync(fx.root, { recursive: true, force: true });
  }
});

test('missing checkout, task branch or target branch refuses without writing ai/integration', () => {
  const fx = makeRepo();
  try {
    const missingCheckout = integrateTaskBranch({ repositoryPath: fx.repo, taskBranch: 'task/t1-work', checkoutPath: join(fx.root, 'no-such-co'), targetBranch: 'main' });
    assert.equal(missingCheckout.status, 'refusing');
    if (missingCheckout.status === 'refusing') assert.match(missingCheckout.message, /checkout/i);
    const missingTask = integrateTaskBranch({ repositoryPath: fx.repo, taskBranch: 'task/nope-x', checkoutPath: fx.t1Checkout, targetBranch: 'main' });
    assert.equal(missingTask.status, 'refusing');
    const missingTarget = integrateTaskBranch({ repositoryPath: fx.repo, taskBranch: 'task/t1-work', checkoutPath: fx.t1Checkout, targetBranch: 'nope' });
    assert.equal(missingTarget.status, 'refusing');
    assert.equal(spawnSync('git', ['rev-parse', '--verify', '--quiet', 'refs/heads/ai/integration'], { cwd: fx.repo }).status, 1);
    assert.equal(git(fx.repo, 'rev-parse', 'main'), fx.mainSha);
  } finally {
    rmSync(fx.root, { recursive: true, force: true });
  }
});

test('invalid branch names refuse before any git ref is written', () => {
  const fx = makeRepo();
  try {
    for (const bad of ['--upload-pack=x', 'main..x', 'task/t1 work', '-x']) {
      const r = integrateTaskBranch({ repositoryPath: fx.repo, taskBranch: bad, checkoutPath: fx.t1Checkout, targetBranch: 'main' });
      assert.equal(r.status, 'refusing', `taskBranch ${bad}`);
    }
    const badTarget = integrateTaskBranch({ repositoryPath: fx.repo, taskBranch: 'task/t1-work', checkoutPath: fx.t1Checkout, targetBranch: '--exec=x' });
    assert.equal(badTarget.status, 'refusing');
    assert.equal(git(fx.repo, 'rev-parse', 'main'), fx.mainSha);
  } finally {
    rmSync(fx.root, { recursive: true, force: true });
  }
});

test('B1 stale source ref: checkout work commit merges even when the source task ref sits at base', () => {
  const fx = makeRepo();
  try {
    // Source ref forced back to the pre-work base (the F3 state): the
    // work commit exists only in the per-task checkout.
    const baseSha = git(fx.t1Checkout, 'rev-parse', 'HEAD~1');
    git(fx.repo, 'update-ref', 'refs/heads/task/t1-work', baseSha);
    const staleTip = git(fx.repo, 'rev-parse', 'task/t1-work');
    const workCommit = git(fx.t1Checkout, 'rev-parse', 'HEAD');
    assert.notEqual(staleTip, workCommit, 'fixture: source ref is stale, checkout holds new work');
    // A fresh work commit made after the checkout was cloned.
    commitFile(fx.t1Checkout, 'g.txt', 'fresh work\n', 'fresh task work');
    const freshCommit = git(fx.t1Checkout, 'rev-parse', 'HEAD');
    assert.notEqual(freshCommit, staleTip);
    const before = spawnSync('git', ['rev-parse', '--verify', '--quiet', 'refs/heads/ai/integration'], { cwd: fx.repo, encoding: 'utf8' });
    assert.notEqual(before.status, 0, 'fixture: ai/integration does not exist yet');
    const result = integrateTaskBranch({ repositoryPath: fx.repo, taskBranch: 'task/t1-work', checkoutPath: fx.t1Checkout, targetBranch: 'main' });
    assert.equal(result.status, 'merged');
    if (result.status !== 'merged') return;
    assert.equal(result.created, true);
    assert.notEqual(result.mergeSha, fx.mainSha, 'merge SHA differs from the old tip');
    assert.equal(git(fx.repo, 'rev-parse', 'ai/integration'), result.mergeSha);
    // The second parent is the fresh checkout commit: ai/integration
    // now contains the work the source ref never pointed at.
    const parents = git(fx.repo, 'show', '-s', '--format=%P', result.mergeSha).split(' ');
    assert.equal(parents[1], freshCommit);
    assert.equal(git(fx.repo, 'show', 'ai/integration:g.txt'), 'fresh work');
    // The stale source ref itself was never moved (FETCH_HEAD only).
    assert.equal(git(fx.repo, 'rev-parse', 'task/t1-work'), staleTip, 'source task ref untouched');
  } finally {
    rmSync(fx.root, { recursive: true, force: true });
  }
});

test('B2 ai/integration checked out clean refuses and changes nothing', () => {
  const fx = makeRepo();
  try {
    git(fx.repo, 'checkout', '-q', '-b', 'ai/integration');
    const integBefore = git(fx.repo, 'rev-parse', 'ai/integration');
    assert.equal(git(fx.repo, 'status', '--porcelain'), '', 'fixture: tree is clean');
    const result = integrateTaskBranch({ repositoryPath: fx.repo, taskBranch: 'task/t1-work', checkoutPath: fx.t1Checkout, targetBranch: 'main' });
    assert.equal(result.status, 'refusing');
    if (result.status === 'refusing') assert.match(result.message, /checked out/i);
    assert.equal(git(fx.repo, 'rev-parse', 'ai/integration'), integBefore);
    assert.equal(git(fx.repo, 'rev-parse', 'main'), fx.mainSha);
    assert.equal(readFileSync(join(fx.repo, 'g.txt'), 'utf8').replace(/\r\n/g, '\n'), 'base\n', 'checked-out files unchanged');
    assert.equal(git(fx.repo, 'status', '--porcelain'), '', 'tree still clean');
  } finally {
    rmSync(fx.root, { recursive: true, force: true });
  }
});

test('B2 linked worktree on ai/integration refuses even when the main tree is elsewhere', () => {
  const fx = makeRepo();
  try {
    git(fx.repo, 'checkout', '-q', '-b', 'ai/integration');
    git(fx.repo, 'checkout', '-q', 'main');
    git(fx.repo, 'worktree', 'add', join(fx.root, 'wt-integ'), 'ai/integration');
    const integBefore = git(fx.repo, 'rev-parse', 'ai/integration');
    const result = integrateTaskBranch({ repositoryPath: fx.repo, taskBranch: 'task/t1-work', checkoutPath: fx.t1Checkout, targetBranch: 'main' });
    assert.equal(result.status, 'refusing');
    if (result.status === 'refusing') assert.match(result.message, /checked out/i);
    assert.equal(git(fx.repo, 'rev-parse', 'ai/integration'), integBefore);
    assert.equal(readFileSync(join(fx.root, 'wt-integ', 'g.txt'), 'utf8').replace(/\r\n/g, '\n'), 'base\n', 'linked worktree files unchanged');
  } finally {
    rmSync(fx.root, { recursive: true, force: true });
  }
});

test('invalid checkoutPath values refuse before any fetch or ref write', () => {
  const fx = makeRepo();
  try {
    for (const bad of ['', '-x', 'co/../escape', '/dev/null']) {
      const r = integrateTaskBranch({ repositoryPath: fx.repo, taskBranch: 'task/t1-work', checkoutPath: bad, targetBranch: 'main' });
      assert.equal(r.status, 'refusing', `checkoutPath ${JSON.stringify(bad)}`);
    }
    const linkTarget = join(fx.root, 'real-co');
    symlinkSync(fx.t1Checkout, linkTarget);
    const viaLink = integrateTaskBranch({ repositoryPath: fx.repo, taskBranch: 'task/t1-work', checkoutPath: linkTarget, targetBranch: 'main' });
    assert.equal(viaLink.status, 'refusing', 'symlinked checkout path refuses');
    assert.equal(git(fx.repo, 'rev-parse', 'main'), fx.mainSha);
  } finally {
    rmSync(fx.root, { recursive: true, force: true });
  }
});

// sequential-drafted-tasks: a dependant's NEW clone gets each reviewed
// dependency's checkout tip merged in; a conflict is aborted and reported.
test('mergeDependencyBranches merges a reviewed dependency and aborts a conflicting one, leaving a clean clone', async () => {
  const { createCheckoutProvider, mergeDependencyBranches } = await import('./index.ts');
  const root = mkdtempSync(join(tmpdir(), 'dw-depmerge-test-'));
  try {
    const repo = join(root, 'repo');
    mkdirSync(repo, { recursive: true });
    git(repo, 'init', '-q', '-b', 'main');
    commitFile(repo, 'f.txt', 'l1\nl2\nl3\n', 'base');
    git(repo, 'branch', 'ai/integration');
    const checkoutsRoot = join(root, 'checkouts');
    const provider = createCheckoutProvider();
    const a = await provider.create({ repositoryPath: repo, checkoutsRoot, projectId: 'p', taskId: 'a', slug: 'a' });
    commitFile(a.path, 'a.txt', 'from A\n', 'A work');
    const aTip = git(a.path, 'rev-parse', 'HEAD');
    const c = await provider.create({ repositoryPath: repo, checkoutsRoot, projectId: 'p', taskId: 'c', slug: 'c' });
    commitFile(c.path, 'f.txt', 'l1\nC\nl3\n', 'C work');
    // D conflicts with C on f.txt: merging C after D must abort.
    const d = await provider.create({ repositoryPath: repo, checkoutsRoot, projectId: 'p', taskId: 'd', slug: 'd' });
    commitFile(d.path, 'f.txt', 'l1\nD\nl3\n', 'D work');

    const b = await provider.create({ repositoryPath: repo, checkoutsRoot, projectId: 'p', taskId: 'b', slug: 'b' });
    assert.ok(b.baseSha, 'a new branch reports its base');
    const out = mergeDependencyBranches(b.path, [
      { id: 'a', branch: 'task/a-a', checkoutPath: a.path },
      { id: 'd', branch: 'task/d-d', checkoutPath: d.path },
      { id: 'c', branch: 'task/c-c', checkoutPath: c.path },
      { id: 'gone', branch: 'task/gone-x', checkoutPath: join(checkoutsRoot, 'p', 'gone') },
    ]);
    assert.deepEqual(out.merged, ['a', 'd']);
    assert.deepEqual(out.skipped.map((s) => s.dependency), ['c', 'gone']);
    assert.match(out.skipped[0]!.reason, /^merge conflict: /);
    // B holds A's commit, its tree is clean (no half merge), and f.txt is D's.
    git(b.path, 'merge-base', '--is-ancestor', aTip, 'HEAD');
    assert.equal(readFileSync(join(b.path, 'a.txt'), 'utf8'), 'from A\n');
    assert.equal(readFileSync(join(b.path, 'f.txt'), 'utf8'), 'l1\nD\nl3\n');
    assert.equal(git(b.path, 'status', '--porcelain'), '');
    assert.equal(existsSync(join(b.path, '.git', 'MERGE_HEAD')), false);
    // The source repo's refs are untouched: only the clone moved.
    assert.equal(git(repo, 'rev-parse', 'task/b-b'), b.baseSha);
    assert.equal(git(b.path, 'log', '-1', '--format=%an', 'HEAD'), 'DevWeft');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
