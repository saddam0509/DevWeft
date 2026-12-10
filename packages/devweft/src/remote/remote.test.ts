import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore } from '../store/index.ts';
import type { Store } from '../store/index.ts';
import { createRedactor } from '../log/index.ts';
import type { GitRunner, GitRunResult } from '../checkout/index.ts';
import { createRemoteService, RemoteError } from './index.ts';
import type { GhRunner, GhRunResult } from './index.ts';

// Every scenario of openspec/specs/git-remote/spec.md is exercised here
// against local bare repositories in a temp dir (or stubbed runners) — never
// a network remote, never a real credential.

const gitEnv = {
  ...process.env,
  GIT_AUTHOR_NAME: 'remote-test',
  GIT_AUTHOR_EMAIL: 'remote-test@example.invalid',
  GIT_COMMITTER_NAME: 'remote-test',
  GIT_COMMITTER_EMAIL: 'remote-test@example.invalid',
};

function git(cwd: string, ...args: string[]): string {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8', env: gitEnv });
  assert.equal(r.status, 0, `git ${args.join(' ')} failed: ${r.stderr ?? ''}`);
  return (r.stdout ?? '').trim();
}

interface Fixture {
  root: string;
  repo: string;
  bare: string;
  store: Store;
  /** every CWD-agnostic git/push argv the service ran through the counting runner */
  gitCalls: string[][];
}

function bareRef(bare: string, ref: string): string | null {
  const r = spawnSync('git', ['-C', bare, 'rev-parse', '--verify', '--quiet', ref], { encoding: 'utf8', env: gitEnv });
  return r.status === 0 ? (r.stdout ?? '').trim() : null;
}

function makeFixture(): Fixture {
  const root = mkdtempSync(join(tmpdir(), 'dw-remote-test-'));
  const repo = join(root, 'repo');
  mkdirSync(repo, { recursive: true });
  git(repo, 'init', '-q', '-b', 'main');
  writeFileSync(join(repo, 'README.md'), 'main\n');
  git(repo, 'add', '.');
  git(repo, 'commit', '-q', '-m', 'init');

  const bare = join(root, 'remote.git');
  git(root, 'clone', '-q', '--bare', repo, bare);
  // A task branch with one commit on top of main, and ai/integration.
  git(repo, 'checkout', '-q', '-b', 'task/t1-work');
  writeFileSync(join(repo, 'work.txt'), 'work\n');
  git(repo, 'add', '.');
  git(repo, 'commit', '-q', '-m', 'task work');
  git(repo, 'checkout', '-q', '-b', 'ai/integration', 'main');
  writeFileSync(join(repo, 'integ.txt'), 'integ\n');
  git(repo, 'add', '.');
  git(repo, 'commit', '-q', '-m', 'integration work');
  git(repo, 'checkout', '-q', 'main');

  const store = openStore(join(root, 'devweft.db'));
  return { root, repo, bare, store, gitCalls: [] };
}

function teardown(fx: Fixture): void {
  fx.store.close();
  rmSync(fx.root, { recursive: true, force: true });
}

/** A runner that executes for real but records every invocation (push calls included). */
function countingRunner(fx: Fixture): GitRunner {
  return (args, opts) => {
    fx.gitCalls.push([...args]);
    const r = spawnSync('git', args, { cwd: opts?.cwd, encoding: 'utf8', env: gitEnv, maxBuffer: 16 * 1024 * 1024 });
    return { status: r.status ?? 1, stdout: r.stdout ?? '', stderr: r.stderr ?? '' } satisfies GitRunResult;
  };
}

function pushCalls(fx: Fixture): string[][] {
  return fx.gitCalls.filter((a) => a.includes('push'));
}

function eventsOfKind(store: Store, kind: string): Array<Record<string, unknown>> {
  return store.listEvents({ limit: 10000 })
    .filter((e) => e.kind === kind)
    .map((e) => (typeof e.payload === 'object' && e.payload !== null ? (e.payload as Record<string, unknown>) : {}));
}

// ---------- no remote: the project still works ----------

test('no-remote project completes locally: commits exist locally, no push attempted, no remotes row created (scenario: No-remote project completes locally)', async () => {
  const fx = makeFixture();
  try {
    const service = createRemoteService({ store: fx.store, gitRunner: countingRunner(fx), ghRunner: () => ({ status: 0, stdout: '', stderr: '' }) });
    // Local work on the task branch and integration into ai/integration proceed.
    git(fx.repo, 'checkout', '-q', 'task/t1-work');
    writeFileSync(join(fx.repo, 'local.txt'), 'local work\n');
    git(fx.repo, 'add', '.');
    git(fx.repo, 'commit', '-q', '-m', 'local task commit');
    const localTaskSha = git(fx.repo, 'rev-parse', 'HEAD');
    git(fx.repo, 'checkout', '-q', 'ai/integration');
    git(fx.repo, 'merge', '-q', '--no-edit', 'task/t1-work');
    const localIntegSha = git(fx.repo, 'rev-parse', 'HEAD');
    git(fx.repo, 'checkout', '-q', 'main');

    assert.ok(localTaskSha.length > 0);
    assert.ok(localIntegSha.length > 0);
    assert.equal(fx.store.getRemote('proj-a'), null);

    const check = service.checkPush({ projectId: 'proj-a', ref: 'task/t1-work' });
    assert.deepEqual(check, { allowed: false, reason: 'no-remote' });
    assert.equal(pushCalls(fx).length, 0, 'no push is attempted without a remote');
    assert.equal(fx.store.getRemote('proj-a'), null, 'no remote record is created');
    assert.equal(git(fx.repo, 'rev-parse', 'task/t1-work'), localTaskSha);
    assert.equal(git(fx.repo, 'rev-parse', 'ai/integration'), localIntegSha);
  } finally {
    teardown(fx);
  }
});

// ---------- connect: approved scopes recorded exactly; auth by name only ----------

test('human connects with approved scopes: the remotes row stores project, URL and exactly those scopes (scenario: Human connects with approved scopes)', () => {
  const fx = makeFixture();
  try {
    const service = createRemoteService({ store: fx.store, gitRunner: countingRunner(fx) });
    const row = service.connect({ projectId: 'proj-a', url: fx.bare, scopes: ['push-task'], authMethod: 'gh' });
    assert.equal(row.projectId, 'proj-a');
    assert.equal(row.url, fx.bare);
    assert.deepEqual([...row.scopes], ['push-task']);
    assert.equal(row.auth, 'gh');
    assert.equal(row.keychainRef, null);
    const stored = fx.store.getRemote('proj-a');
    assert.deepEqual([...(stored?.scopes ?? [])], ['push-task']);
    assert.equal(eventsOfKind(fx.store, 'remote.connected').length, 1);
  } finally {
    teardown(fx);
  }
});

test('connect with gh auth records auth: gh and no credential value (scenario: Connect with gh auth)', () => {
  const fx = makeFixture();
  try {
    const service = createRemoteService({ store: fx.store, gitRunner: countingRunner(fx) });
    const row = service.connect({ projectId: 'proj-a', url: fx.bare, scopes: ['push-task'], authMethod: 'gh' });
    assert.equal(row.auth, 'gh');
    assert.deepEqual(Object.keys(row).sort(), ['auth', 'createdAt', 'keychainRef', 'projectId', 'scopes', 'updatedAt', 'url']);
  } finally {
    teardown(fx);
  }
});

test('connect with credential helper records auth: credential-helper and no credential value (scenario: Connect with credential helper)', () => {
  const fx = makeFixture();
  try {
    const service = createRemoteService({ store: fx.store, gitRunner: countingRunner(fx) });
    const row = service.connect({ projectId: 'proj-a', url: fx.bare, scopes: ['push-ai'], authMethod: 'credential-helper' });
    assert.equal(row.auth, 'credential-helper');
    assert.equal(row.keychainRef, null);
  } finally {
    teardown(fx);
  }
});

test('connect with keychain token stores the method and the keychain reference, and the token value is absent (scenario: Connect with keychain token)', () => {
  const fx = makeFixture();
  try {
    const service = createRemoteService({ store: fx.store, gitRunner: countingRunner(fx) });
    const row = service.connect({
      projectId: 'proj-a', url: fx.bare, scopes: ['push-task'], authMethod: 'keychain-token', keychainRef: 'devweft/github-proj-a',
    });
    assert.equal(row.auth, 'keychain-token');
    assert.equal(row.keychainRef, 'devweft/github-proj-a');
    const serialized = JSON.stringify(row);
    assert.ok(!/ghp_[A-Za-z0-9]{20,}|github_pat_/i.test(serialized), serialized);
  } finally {
    teardown(fx);
  }
});

test('connect refuses unknown auth methods and unknown scopes without storing anything', () => {
  const fx = makeFixture();
  try {
    const service = createRemoteService({ store: fx.store, gitRunner: countingRunner(fx) });
    assert.throws(
      () => service.connect({ projectId: 'proj-a', url: fx.bare, scopes: [], authMethod: 'plaintext-password' }),
      (err: unknown) => err instanceof RemoteError && err.code === 'unknown-auth-method',
    );
    assert.throws(
      () => service.connect({ projectId: 'proj-a', url: fx.bare, scopes: ['admin'] as never, authMethod: 'gh' }),
      (err: unknown) => err instanceof RemoteError && err.code === 'unknown-scope',
    );
    assert.equal(fx.store.getRemote('proj-a'), null);
  } finally {
    teardown(fx);
  }
});

// ---------- checkPush gate ----------

test('allowed task branch push: checkPush allows and the bare ref equals the local commit (scenario: Allowed task branch push)', async () => {
  const fx = makeFixture();
  try {
    const service = createRemoteService({ store: fx.store, gitRunner: countingRunner(fx) });
    service.connect({ projectId: 'proj-a', url: fx.bare, scopes: ['push-task'], authMethod: 'gh' });
    assert.deepEqual(service.checkPush({ projectId: 'proj-a', ref: 'task/t1-work' }), { allowed: true });
    const outcome = await service.push({ projectId: 'proj-a', repositoryPath: fx.repo, ref: 'task/t1-work' });
    assert.equal(outcome.ok, true, JSON.stringify(outcome));
    assert.equal(bareRef(fx.bare, 'refs/heads/task/t1-work'), git(fx.repo, 'rev-parse', 'task/t1-work'));
    assert.equal(eventsOfKind(fx.store, 'remote.push').length, 1);
  } finally {
    teardown(fx);
  }
});

test('allowed ai integration push: checkPush allows and the bare ref equals the local commit (scenario: Allowed ai integration push)', async () => {
  const fx = makeFixture();
  try {
    const service = createRemoteService({ store: fx.store, gitRunner: countingRunner(fx) });
    service.connect({ projectId: 'proj-a', url: fx.bare, scopes: ['push-ai'], authMethod: 'gh' });
    assert.deepEqual(service.checkPush({ projectId: 'proj-a', ref: 'ai/integration' }), { allowed: true });
    const outcome = await service.push({ projectId: 'proj-a', repositoryPath: fx.repo, ref: 'ai/integration' });
    assert.equal(outcome.ok, true, JSON.stringify(outcome));
    assert.equal(bareRef(fx.bare, 'refs/heads/ai/integration'), git(fx.repo, 'rev-parse', 'ai/integration'));
  } finally {
    teardown(fx);
  }
});

test('push refused with no remote: reason no-remote, local commits intact, refusal event recorded (scenario: Push refused with no remote)', async () => {
  const fx = makeFixture();
  try {
    const service = createRemoteService({ store: fx.store, gitRunner: countingRunner(fx) });
    const before = git(fx.repo, 'rev-parse', 'task/t1-work');
    const outcome = await service.push({ projectId: 'proj-a', repositoryPath: fx.repo, ref: 'task/t1-work' });
    assert.deepEqual(outcome, { ok: false, reason: 'no-remote', attempts: 0 });
    assert.equal(git(fx.repo, 'rev-parse', 'task/t1-work'), before);
    assert.equal(bareRef(fx.bare, 'refs/heads/task/t1-work'), null);
    assert.equal(pushCalls(fx).length, 0);
    const refused = eventsOfKind(fx.store, 'remote.push-refused');
    assert.equal(refused.length, 1);
    assert.equal(refused[0]?.reason, 'no-remote');
  } finally {
    teardown(fx);
  }
});

test('push refused for missing scope: reason scope-missing, remote unchanged, local intact, refusal event (scenario: Push refused for missing scope)', async () => {
  const fx = makeFixture();
  try {
    const service = createRemoteService({ store: fx.store, gitRunner: countingRunner(fx) });
    service.connect({ projectId: 'proj-a', url: fx.bare, scopes: ['push-task'], authMethod: 'gh' });
    const before = git(fx.repo, 'rev-parse', 'ai/integration');
    const outcome = await service.push({ projectId: 'proj-a', repositoryPath: fx.repo, ref: 'ai/integration' });
    assert.deepEqual(outcome, { ok: false, reason: 'scope-missing', attempts: 0 });
    assert.equal(bareRef(fx.bare, 'refs/heads/ai/integration'), null, 'remote ref unchanged');
    assert.equal(git(fx.repo, 'rev-parse', 'ai/integration'), before, 'local commits intact');
    assert.equal(pushCalls(fx).length, 0);
    const refused = eventsOfKind(fx.store, 'remote.push-refused');
    assert.equal(refused.length, 1);
    assert.equal(refused[0]?.reason, 'scope-missing');
  } finally {
    teardown(fx);
  }
});

test('push to the default branch refused as protected even with all scopes approved (scenario: Push to the default branch refused as protected)', async () => {
  const fx = makeFixture();
  try {
    const service = createRemoteService({ store: fx.store, gitRunner: countingRunner(fx) });
    service.connect({
      projectId: 'proj-a', url: fx.bare,
      scopes: ['push-task', 'push-ai', 'open-pr', 'read-issues', 'comment-issues'],
      authMethod: 'gh',
    });
    const bareMain = bareRef(fx.bare, 'refs/heads/main');
    const outcome = await service.push({ projectId: 'proj-a', repositoryPath: fx.repo, ref: 'main' });
    assert.deepEqual(outcome, { ok: false, reason: 'protected-branch', attempts: 0 });
    assert.equal(bareRef(fx.bare, 'refs/heads/main'), bareMain, 'remote ref unchanged');
    assert.equal(pushCalls(fx).length, 0);
    const refused = eventsOfKind(fx.store, 'remote.push-refused');
    assert.equal(refused.length, 1);
    assert.equal(refused[0]?.reason, 'protected-branch');
    // checkPush alone agrees, including the fully-qualified ref spelling.
    assert.deepEqual(service.checkPush({ projectId: 'proj-a', ref: 'refs/heads/main' }), { allowed: false, reason: 'protected-branch' });
  } finally {
    teardown(fx);
  }
});

test('force push refused: explicit force flag, and non-fast-forward against the remote (scenario: Force push refused)', async () => {
  const fx = makeFixture();
  try {
    const service = createRemoteService({ store: fx.store, gitRunner: countingRunner(fx) });
    service.connect({ projectId: 'proj-a', url: fx.bare, scopes: ['push-task'], authMethod: 'gh' });

    // Explicit force request.
    const forced = await service.push({ projectId: 'proj-a', repositoryPath: fx.repo, ref: 'task/t1-work', force: true });
    assert.deepEqual(forced, { ok: false, reason: 'force', attempts: 0 });
    assert.equal(bareRef(fx.bare, 'refs/heads/task/t1-work'), null);
    assert.equal(pushCalls(fx).length, 0);

    // Non-fast-forward: advance the bare's task branch divergently, then push.
    const other = join(fx.root, 'other');
    git(fx.root, 'clone', '-q', fx.repo, other);
    git(other, 'checkout', '-q', 'task/t1-work');
    writeFileSync(join(other, 'divergent.txt'), 'divergent\n');
    git(other, 'add', '.');
    git(other, 'commit', '-q', '-m', 'divergent remote commit');
    git(other, 'push', '-q', fx.bare, 'task/t1-work');
    const bareSha = bareRef(fx.bare, 'refs/heads/task/t1-work');
    const localBefore = git(fx.repo, 'rev-parse', 'task/t1-work');

    const nonFf = await service.push({ projectId: 'proj-a', repositoryPath: fx.repo, ref: 'task/t1-work' });
    assert.deepEqual(nonFf, { ok: false, reason: 'force', attempts: 0 });
    assert.equal(bareRef(fx.bare, 'refs/heads/task/t1-work'), bareSha, 'remote ref unchanged');
    assert.equal(git(fx.repo, 'rev-parse', 'task/t1-work'), localBefore, 'local commits intact');
    assert.equal(pushCalls(fx).length, 0, 'the git push never ran');
    const refused = eventsOfKind(fx.store, 'remote.push-refused');
    assert.equal(refused.length, 2);
    assert.ok(refused.every((e) => e.reason === 'force'));
  } finally {
    teardown(fx);
  }
});

test('checkPush refuses branch shapes outside task/<id>-<slug> and ai/integration', () => {
  const fx = makeFixture();
  try {
    const service = createRemoteService({ store: fx.store, gitRunner: countingRunner(fx) });
    service.connect({
      projectId: 'proj-a', url: fx.bare,
      scopes: ['push-task', 'push-ai', 'open-pr', 'read-issues', 'comment-issues'],
      authMethod: 'gh',
    });
    for (const ref of ['feature/x', 'task', 'task/t1', 'task/t1-', 'task/-work', 'task/t1-work/../escape', 'ai/other', 'develop', 'release/1.0']) {
      assert.deepEqual(service.checkPush({ projectId: 'proj-a', ref }), { allowed: false, reason: 'unknown-branch' }, ref);
    }
    // Any well-formed task/<id>-<slug> (checkout segment discipline) is a
    // task branch; the id↔slug split is not re-derived here.
    assert.deepEqual(service.checkPush({ projectId: 'proj-a', ref: 'task/no-slug-separator' }), { allowed: true });
    assert.deepEqual(service.checkPush({ projectId: 'proj-a', ref: 'task/t1-work' }), { allowed: true });
    assert.deepEqual(service.checkPush({ projectId: 'proj-a', ref: 'ai/integration' }), { allowed: true });
  } finally {
    teardown(fx);
  }
});

// ---------- repository settings never changed ----------

test('settings change refused before any remote call: no git invocation, bare repository unchanged (scenario: Settings change refused before any remote call)', async () => {
  const fx = makeFixture();
  try {
    const service = createRemoteService({ store: fx.store, gitRunner: countingRunner(fx) });
    service.connect({ projectId: 'proj-a', url: fx.bare, scopes: ['push-task'], authMethod: 'gh' });
    fx.gitCalls.length = 0;
    const headBefore = readFileSync(join(fx.bare, 'HEAD'), 'utf8');
    const listingBefore = readdirSync(fx.bare).sort().join(',');
    assert.throws(
      () => service.requestSettingsChange({ projectId: 'proj-a', setting: 'branch-protection' }),
      (err: unknown) => err instanceof RemoteError && err.code === 'settings-change-refused',
    );
    assert.equal(fx.gitCalls.length, 0, 'no git call is made for a settings change');
    assert.equal(readFileSync(join(fx.bare, 'HEAD'), 'utf8'), headBefore);
    assert.equal(readdirSync(fx.bare).sort().join(','), listingBefore, 'local bare repository is unchanged');
    assert.ok(existsSync(join(fx.bare, 'config')));
    assert.equal(eventsOfKind(fx.store, 'remote.settings-refused').length, 1);
  } finally {
    teardown(fx);
  }
});

// ---------- auth / network failure: local, one attempt, no retry ----------

test('auth failure keeps commits and does not retry: credential helper stubbed to exit non-zero, exactly one attempt (scenario: Auth failure keeps commits and does not retry)', async () => {
  const fx = makeFixture();
  try {
    let pushAttempts = 0;
    const runner: GitRunner = (args, opts) => {
      if (args.includes('push')) {
        pushAttempts += 1;
        return { status: 128, stdout: '', stderr: 'fatal: Authentication failed for https://example.invalid/repo.git' } satisfies GitRunResult;
      }
      if (args.includes('ls-remote')) return { status: 0, stdout: '', stderr: '' } satisfies GitRunResult;
      if (args.includes('rev-parse') && args.includes('task/t1-work')) {
        return { status: 0, stdout: `${git(fx.repo, 'rev-parse', 'task/t1-work')}\n`, stderr: '' } satisfies GitRunResult;
      }
      const r = spawnSync('git', args, { cwd: opts?.cwd, encoding: 'utf8', env: gitEnv });
      return { status: r.status ?? 1, stdout: r.stdout ?? '', stderr: r.stderr ?? '' } satisfies GitRunResult;
    };
    const service = createRemoteService({ store: fx.store, gitRunner: runner });
    service.connect({ projectId: 'proj-a', url: 'https://example.invalid/repo.git', scopes: ['push-task'], authMethod: 'credential-helper' });
    const localBefore = git(fx.repo, 'rev-parse', 'task/t1-work');
    const outcome = await service.push({ projectId: 'proj-a', repositoryPath: fx.repo, ref: 'task/t1-work' });
    assert.equal(outcome.ok, false, JSON.stringify(outcome));
    assert.equal(outcome.attempts, 1);
    if (!outcome.ok) assert.equal(outcome.kind, 'auth', JSON.stringify(outcome));
    assert.equal(pushAttempts, 1, 'exactly one attempt is recorded; no retry loop');
    assert.equal(git(fx.repo, 'rev-parse', 'task/t1-work'), localBefore, 'local refs unchanged');
    const failed = eventsOfKind(fx.store, 'remote.push-failed');
    assert.equal(failed.length, 1);
    assert.equal(failed[0]?.kind, 'auth');
  } finally {
    teardown(fx);
  }
});

test('network failure keeps commits and does not retry: remote path does not exist, exactly one attempt (scenario: Network failure keeps commits and does not retry)', async () => {
  const fx = makeFixture();
  try {
    const service = createRemoteService({ store: fx.store, gitRunner: countingRunner(fx) });
    const missing = join(fx.root, 'does-not-exist.git');
    service.connect({ projectId: 'proj-a', url: missing, scopes: ['push-task'], authMethod: 'gh' });
    const localBefore = git(fx.repo, 'rev-parse', 'task/t1-work');
    const outcome = await service.push({ projectId: 'proj-a', repositoryPath: fx.repo, ref: 'task/t1-work' });
    assert.equal(outcome.ok, false, JSON.stringify(outcome));
    assert.equal(outcome.attempts, 1);
    if (!outcome.ok) assert.equal(outcome.kind, 'network', JSON.stringify(outcome));
    assert.equal(pushCalls(fx).length, 1, 'exactly one push attempt; no retry loop');
    assert.equal(git(fx.repo, 'rev-parse', 'task/t1-work'), localBefore, 'local refs unchanged');
    const failed = eventsOfKind(fx.store, 'remote.push-failed');
    assert.equal(failed.length, 1);
    assert.equal(failed[0]?.kind, 'network');
  } finally {
    teardown(fx);
  }
});

// ---------- credentials never stored or emitted ----------

test('credential redacted from events and logs: push output carrying the token emits [REDACTED:…] and the raw value nowhere (scenario: Credential redacted from events and logs)', async () => {
  const fx = makeFixture();
  const TOKEN = 'ghp_secret_token_value_1234567890';
  try {
    const runner: GitRunner = (args, opts) => {
      if (args.includes('push')) {
        return { status: 1, stdout: '', stderr: `fatal: Authentication failed for https://x-access-token:${TOKEN}@example.invalid/repo.git (ghp_secret_token_value_1234567890)` } satisfies GitRunResult;
      }
      if (args.includes('ls-remote')) return { status: 0, stdout: '', stderr: '' } satisfies GitRunResult;
      if (args.includes('rev-parse') && args.includes('task/t1-work')) {
        return { status: 0, stdout: `${git(fx.repo, 'rev-parse', 'task/t1-work')}\n`, stderr: '' } satisfies GitRunResult;
      }
      const r = spawnSync('git', args, { cwd: opts?.cwd, encoding: 'utf8', env: gitEnv });
      return { status: r.status ?? 1, stdout: r.stdout ?? '', stderr: r.stderr ?? '' } satisfies GitRunResult;
    };
    const redactor = createRedactor();
    const service = createRemoteService({ store: fx.store, gitRunner: runner, redactor });
    service.connect({ projectId: 'proj-a', url: 'https://example.invalid/repo.git', scopes: ['push-task'], authMethod: 'keychain-token', keychainRef: 'devweft/github-proj-a' });
    const outcome = await service.push({ projectId: 'proj-a', repositoryPath: fx.repo, ref: 'task/t1-work', credential: TOKEN });
    assert.equal(outcome.ok, false, JSON.stringify(outcome));
    const serialized = JSON.stringify(fx.store.listEvents({ limit: 10000 }));
    assert.ok(!serialized.includes(TOKEN), 'raw credential value appears in the event stream');
    assert.ok(serialized.includes('[REDACTED:'), `expected a redaction marker in: ${serialized}`);
    // The store itself holds only the reference.
    const row = fx.store.getRemote('proj-a');
    assert.equal(row?.keychainRef, 'devweft/github-proj-a');
    assert.ok(!JSON.stringify([row]).includes(TOKEN));
  } finally {
    teardown(fx);
  }
});

// ---------- GitHub operations require their scope ----------

test('missing open-pr scope refuses before any gh call: stub records zero invocations (scenario: Missing open-pr scope refuses before any gh call)', async () => {
  const fx = makeFixture();
  try {
    const ghCalls: string[][] = [];
    const gh: GhRunner = (args) => {
      ghCalls.push([...args]);
      return { status: 0, stdout: '{"number":7}', stderr: '' } satisfies GhRunResult;
    };
    const service = createRemoteService({ store: fx.store, gitRunner: countingRunner(fx), ghRunner: gh });
    service.connect({ projectId: 'proj-a', url: fx.bare, scopes: ['push-task'], authMethod: 'gh' });
    const outcome = await service.githubOp({ projectId: 'proj-a', op: 'open-pr', branch: 'task/t1-work' });
    assert.equal(outcome.ok, false, JSON.stringify(outcome));
    assert.equal(ghCalls.length, 0, 'no gh call is made');
    assert.equal(eventsOfKind(fx.store, 'remote.github-refused').length, 1);
  } finally {
    teardown(fx);
  }
});

test('read issues with read-issues scope via stubbed gh returns the fixed list with exactly one invocation (scenario: Read issues with read-issues scope via stubbed gh)', async () => {
  const fx = makeFixture();
  try {
    const ghCalls: string[][] = [];
    const gh: GhRunner = (args) => {
      ghCalls.push([...args]);
      return { status: 0, stdout: JSON.stringify([{ number: 1, title: 'first issue' }]), stderr: '' } satisfies GhRunResult;
    };
    const service = createRemoteService({ store: fx.store, gitRunner: countingRunner(fx), ghRunner: gh });
    service.connect({ projectId: 'proj-a', url: fx.bare, scopes: ['read-issues'], authMethod: 'gh' });
    const outcome = await service.githubOp({ projectId: 'proj-a', op: 'read-issues' });
    assert.equal(outcome.ok, true, JSON.stringify(outcome));
    if (outcome.ok && outcome.op === 'read-issues') {
      assert.deepEqual(outcome.issues, [{ number: 1, title: 'first issue' }]);
    }
    assert.equal(ghCalls.length, 1);
    assert.deepEqual(ghCalls[0], ['issue', 'list', '--json', 'number,title,state,url']);
  } finally {
    teardown(fx);
  }
});

test('comment with comment-issues scope via stubbed gh posts through the stub with exactly one invocation (scenario: Comment with comment-issues scope via stubbed gh)', async () => {
  const fx = makeFixture();
  try {
    const ghCalls: string[][] = [];
    const gh: GhRunner = (args) => {
      ghCalls.push([...args]);
      return { status: 0, stdout: '', stderr: '' } satisfies GhRunResult;
    };
    const service = createRemoteService({ store: fx.store, gitRunner: countingRunner(fx), ghRunner: gh });
    service.connect({ projectId: 'proj-a', url: fx.bare, scopes: ['comment-issues'], authMethod: 'gh' });
    const outcome = await service.githubOp({ projectId: 'proj-a', op: 'comment-issues', issue: 42, body: 'looks good' });
    assert.equal(outcome.ok, true, JSON.stringify(outcome));
    assert.equal(ghCalls.length, 1);
    assert.deepEqual(ghCalls[0], ['issue', 'comment', '42', '--body', 'looks good']);
  } finally {
    teardown(fx);
  }
});

test('open-pr with open-pr scope opens against ai/integration, never main, with exactly one gh invocation', async () => {
  const fx = makeFixture();
  try {
    const ghCalls: string[][] = [];
    const gh: GhRunner = (args) => {
      ghCalls.push([...args]);
      return { status: 0, stdout: 'https://example.invalid/pull/7\n', stderr: '' } satisfies GhRunResult;
    };
    const service = createRemoteService({ store: fx.store, gitRunner: countingRunner(fx), ghRunner: gh });
    service.connect({ projectId: 'proj-a', url: fx.bare, scopes: ['open-pr'], authMethod: 'gh' });
    const outcome = await service.githubOp({ projectId: 'proj-a', op: 'open-pr', branch: 'task/t1-work' });
    assert.equal(outcome.ok, true, JSON.stringify(outcome));
    assert.equal(ghCalls.length, 1);
    assert.deepEqual(ghCalls[0], ['pr', 'create', '--head', 'task/t1-work', '--base', 'ai/integration']);
    assert.ok(!(ghCalls[0] ?? []).includes('main'));
  } finally {
    teardown(fx);
  }
});

test('scoped change: scopes command replaces exactly the approved set and records an event', () => {
  const fx = makeFixture();
  try {
    const service = createRemoteService({ store: fx.store, gitRunner: countingRunner(fx) });
    service.connect({ projectId: 'proj-a', url: fx.bare, scopes: ['push-task'], authMethod: 'gh' });
    const row = service.setScopes({ projectId: 'proj-a', scopes: ['push-task', 'push-ai'] });
    assert.deepEqual([...row.scopes], ['push-task', 'push-ai']);
    assert.deepEqual([...(fx.store.getRemote('proj-a')?.scopes ?? [])], ['push-task', 'push-ai']);
    assert.equal(eventsOfKind(fx.store, 'remote.scopes-changed').length, 1);
  } finally {
    teardown(fx);
  }
});

test('connect refuses URLs git would read as options or command transports, storing nothing', () => {
  const fx = makeFixture();
  try {
    const service = createRemoteService({ store: fx.store, gitRunner: countingRunner(fx) });
    for (const url of ['--upload-pack=touch pwned', '-oProxyCommand=x', 'ext::sh -c touch% pwned', 'fd::3', 'relative/path', 'https://host/repo name', 'https://host/re\npo']) {
      assert.throws(
        () => service.connect({ projectId: 'proj-a', url, scopes: ['push-task'], authMethod: 'gh' }),
        (err: unknown) => err instanceof RemoteError && err.code === 'bad-request',
        url,
      );
    }
    assert.equal(fx.store.getRemote('proj-a'), null);
    for (const url of ['https://github.com/o/r.git', 'ssh://git@host/o/r.git', 'git@github.com:o/r.git', 'file:///srv/r.git', fx.bare]) {
      assert.equal(service.connect({ projectId: 'proj-a', url, scopes: ['push-task'], authMethod: 'gh' }).url, url);
    }
  } finally {
    teardown(fx);
  }
});

test('git receives the remote URL after --, so it can never be parsed as an option', async () => {
  const fx = makeFixture();
  try {
    const runner = countingRunner(fx);
    const service = createRemoteService({ store: fx.store, gitRunner: runner });
    service.connect({ projectId: 'proj-a', url: fx.bare, scopes: ['push-task'], authMethod: 'gh' });
    git(fx.repo, 'branch', 'task/m4-01-x');
    await service.push({ projectId: 'proj-a', ref: 'task/m4-01-x', repositoryPath: fx.repo });
    const urlCalls = fx.gitCalls.filter((call) => call.includes(fx.bare));
    assert.ok(urlCalls.some((c) => c.includes('push')) && urlCalls.some((c) => c.includes('ls-remote')));
    for (const call of urlCalls) {
      const at = call.indexOf(fx.bare);
      assert.ok(at > 0 && call[at - 1] === '--', `URL not preceded by -- in ${call.join(' ')}`);
    }
  } finally {
    teardown(fx);
  }
});
