import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createCheckoutProvider, hardenedGitArgs, hardenedGitEnv, NULL_DEVICE, objectsPathFor, validateCheckoutGitDir, type GitRunResult, type GitRunner } from './index.ts';
import { createSandboxBackend } from '../sandbox/index.ts';

const linuxOnly = process.platform !== 'linux';

function bwrapAvailable(): boolean {
  if (linuxOnly) return false;
  try {
    const r = spawnSync('/usr/bin/bwrap', ['--version'], { encoding: 'utf8' });
    return r.status === 0;
  } catch {
    return false;
  }
}

const gitEnv = {
  ...process.env,
  GIT_AUTHOR_NAME: 'checkout-test',
  GIT_AUTHOR_EMAIL: 'checkout-test@example.invalid',
  GIT_COMMITTER_NAME: 'checkout-test',
  GIT_COMMITTER_EMAIL: 'checkout-test@example.invalid',
};

function git(cwd: string, ...args: string[]): string {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8', env: gitEnv });
  assert.equal(r.status, 0, `git ${args.join(' ')} failed: ${r.stderr ?? ''}`);
  return (r.stdout ?? '').trim();
}

/** A throwaway main repository with one commit on `main`. */
function makeMainRepo(root: string): string {
  const main = join(root, 'main repo'); // a space: proves argument-array spawning
  mkdirSync(main, { recursive: true });
  git(main, 'init', '-q', '-b', 'main');
  writeFileSync(join(main, 'README.md'), 'main\n');
  git(main, 'add', '.');
  git(main, 'commit', '-q', '-m', 'init');
  return main;
}

function mainObjects(main: string): string {
  return join(main, '.git', 'objects');
}

function makeFixture(): { root: string; main: string; checkoutsRoot: string; mainSha: string } {
  const root = mkdtempSync(join(tmpdir(), 'dw-checkout-test-'));
  const main = makeMainRepo(root);
  const checkoutsRoot = join(root, 'checkouts');
  mkdirSync(checkoutsRoot, { recursive: true });
  return { root, main, checkoutsRoot, mainSha: git(main, 'rev-parse', 'main') };
}

async function collect(stream: NodeJS.ReadableStream | null): Promise<string> {
  assert.ok(stream, 'expected a piped stream');
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(chunk as Buffer);
  return Buffer.concat(chunks).toString('utf8');
}

// ---------- creation: layout, branch, mounts ----------

test('create: shared clone on the task branch under <root>/<project>/<task> with mount paths', async () => {
  const fx = makeFixture();
  try {
    const provider = createCheckoutProvider();
    const checkout = await provider.create({
      repositoryPath: fx.main,
      checkoutsRoot: fx.checkoutsRoot,
      projectId: 'proj-a',
      taskId: 'm1-09',
      slug: 'checkout',
    });
    assert.equal(checkout.path, join(fx.checkoutsRoot, 'proj-a', 'm1-09'));
    assert.equal(checkout.branch, 'task/m1-09-checkout');
    assert.deepEqual(checkout.writablePaths, [checkout.path]);
    assert.deepEqual(checkout.readOnlyPaths, [mainObjects(fx.main)]);
    assert.ok(checkout.objectsPath.endsWith(join('.git', 'objects')));
    // The clone is on the task branch and its alternates point at main's object store.
    assert.equal(git(checkout.path, 'rev-parse', '--abbrev-ref', 'HEAD'), 'task/m1-09-checkout');
    const alternates = readFileSync(join(checkout.path, '.git', 'objects', 'info', 'alternates'), 'utf8').trim();
    assert.equal(resolve(checkout.path, alternates), mainObjects(fx.main));
    // Main is untouched: still on main at the same SHA.
    assert.equal(git(fx.main, 'rev-parse', 'main'), fx.mainSha);
  } finally {
    rmSync(fx.root, { recursive: true, force: true });
  }
});

test('create: task branch is created in main at the current HEAD by default, at baseRef when given', async () => {
  const fx = makeFixture();
  try {
    const provider = createCheckoutProvider();
    const first = await provider.create({
      repositoryPath: fx.main,
      checkoutsRoot: fx.checkoutsRoot,
      projectId: 'p',
      taskId: 't1',
      slug: 'one',
    });
    assert.equal(git(fx.main, 'rev-parse', 'task/t1-one'), fx.mainSha);
    assert.equal(git(first.path, 'rev-parse', 'HEAD'), fx.mainSha);

    // Advance main, then create a second checkout based explicitly on the older commit.
    writeFileSync(join(fx.main, 'second.txt'), 'second\n');
    git(fx.main, 'add', '.');
    git(fx.main, 'commit', '-q', '-m', 'second');
    const secondSha = git(fx.main, 'rev-parse', 'main');
    const second = await provider.create({
      repositoryPath: fx.main,
      checkoutsRoot: fx.checkoutsRoot,
      projectId: 'p',
      taskId: 't2',
      slug: 'two',
      baseRef: fx.mainSha,
    });
    assert.equal(git(fx.main, 'rev-parse', 'task/t2-two'), fx.mainSha);
    assert.equal(git(second.path, 'rev-parse', 'HEAD'), fx.mainSha);
    assert.notEqual(secondSha, fx.mainSha);
  } finally {
    rmSync(fx.root, { recursive: true, force: true });
  }
});

test('create: a new task branch starts at ai/integration when it exists, so the committed spec is visible (task-base-integration)', async () => {
  const fx = makeFixture();
  try {
    git(fx.main, 'checkout', '-q', '-b', 'ai/integration');
    writeFileSync(join(fx.main, 'spec.md'), 'drafted spec\n');
    git(fx.main, 'add', '.');
    git(fx.main, 'commit', '-q', '-m', 'spec');
    const integrationSha = git(fx.main, 'rev-parse', 'ai/integration');
    git(fx.main, 'checkout', '-q', 'main');
    const provider = createCheckoutProvider();
    const c = await provider.create({ repositoryPath: fx.main, checkoutsRoot: fx.checkoutsRoot, projectId: 'p', taskId: 't-int', slug: 'int' });
    assert.equal(c.baseSha, integrationSha);
    assert.ok(existsSync(join(c.path, 'spec.md')), 'the worker sees the spec committed to ai/integration');
    const explicit = await provider.create({ repositoryPath: fx.main, checkoutsRoot: fx.checkoutsRoot, projectId: 'p', taskId: 't-ex', slug: 'ex', baseRef: fx.mainSha });
    assert.equal(explicit.baseSha, fx.mainSha, 'an explicit base still wins');
  } finally {
    rmSync(fx.root, { recursive: true, force: true });
  }
});

test('create: resolved base SHA is returned for the leak scan (R-M04 correction)', async () => {
  const fx = makeFixture();
  try {
    const provider = createCheckoutProvider();
    // Default: the repository HEAD at creation time.
    const first = await provider.create({
      repositoryPath: fx.main,
      checkoutsRoot: fx.checkoutsRoot,
      projectId: 'p',
      taskId: 't-base',
      slug: 'default',
    });
    assert.equal(first.baseSha, fx.mainSha);
    // Explicit baseRef: resolved to that commit.
    const second = await provider.create({
      repositoryPath: fx.main,
      checkoutsRoot: fx.checkoutsRoot,
      projectId: 'p',
      taskId: 't-base2',
      slug: 'explicit',
      baseRef: fx.mainSha,
    });
    assert.equal(second.baseSha, fx.mainSha);
    // Resume returns no baseSha (branch tip is not the base); the caller
    // must not overwrite a recorded value with it.
    const resumed = await provider.create({
      repositoryPath: fx.main,
      checkoutsRoot: fx.checkoutsRoot,
      projectId: 'p',
      taskId: 't-base',
      slug: 'default',
    });
    assert.equal(resumed.baseSha, undefined);
  } finally {
    rmSync(fx.root, { recursive: true, force: true });
  }
});

test('create: bare source repository resolves objects at <repo>/objects', async () => {
  const fx = makeFixture();
  const bare = join(fx.root, 'bare.git');
  try {
    git(fx.root, 'clone', '-q', '--bare', fx.main, bare);
    assert.equal(objectsPathFor(bare), join(bare, 'objects'));
    assert.equal(objectsPathFor(fx.main), mainObjects(fx.main));
    const provider = createCheckoutProvider();
    const checkout = await provider.create({
      repositoryPath: bare,
      checkoutsRoot: fx.checkoutsRoot,
      projectId: 'p',
      taskId: 't3',
      slug: 'bare',
    });
    assert.deepEqual(checkout.readOnlyPaths, [join(bare, 'objects')]);
    const alternates = readFileSync(join(checkout.path, '.git', 'objects', 'info', 'alternates'), 'utf8').trim();
    assert.equal(resolve(checkout.path, alternates), join(bare, 'objects'));
  } finally {
    rmSync(fx.root, { recursive: true, force: true });
  }
});

// ---------- commit isolation and resume ----------

test('commit in the clone does not move main', async () => {
  const fx = makeFixture();
  try {
    const provider = createCheckoutProvider();
    const checkout = await provider.create({
      repositoryPath: fx.main,
      checkoutsRoot: fx.checkoutsRoot,
      projectId: 'p',
      taskId: 't4',
      slug: 'commit',
    });
    writeFileSync(join(checkout.path, 'worker.txt'), 'worker work\n');
    git(checkout.path, 'add', '.');
    git(checkout.path, 'commit', '-q', '-m', 'worker commit');
    assert.equal(git(fx.main, 'rev-parse', 'main'), fx.mainSha);
    assert.notEqual(git(checkout.path, 'rev-parse', 'HEAD'), fx.mainSha);
    assert.equal(git(checkout.path, 'log', '-1', '--format=%s'), 'worker commit');
    // Even an explicit attempt to move main from inside the clone cannot reach the main repo.
    git(checkout.path, 'update-ref', 'refs/heads/main', 'HEAD');
    assert.equal(git(fx.main, 'rev-parse', 'main'), fx.mainSha);
  } finally {
    rmSync(fx.root, { recursive: true, force: true });
  }
});

test('create reuses an existing checkout and keeps worker commits (resume)', async () => {
  const fx = makeFixture();
  try {
    const provider = createCheckoutProvider();
    const input = {
      repositoryPath: fx.main,
      checkoutsRoot: fx.checkoutsRoot,
      projectId: 'p',
      taskId: 't5',
      slug: 'resume',
    };
    const first = await provider.create(input);
    writeFileSync(join(first.path, 'kept.txt'), 'kept\n');
    git(first.path, 'add', '.');
    git(first.path, 'commit', '-q', '-m', 'resume work');
    const workerSha = git(first.path, 'rev-parse', 'HEAD');

    const second = await provider.create(input);
    assert.equal(second.path, first.path);
    assert.equal(git(second.path, 'rev-parse', 'HEAD'), workerSha);
    assert.ok(existsSync(join(second.path, 'kept.txt')));
    assert.equal(git(fx.main, 'rev-parse', 'main'), fx.mainSha);
  } finally {
    rmSync(fx.root, { recursive: true, force: true });
  }
});

// ---------- validation and no-shell invocation ----------

test('create refuses invalid task id, project id or slug before any git command runs', async () => {
  const fx = makeFixture();
  const calls: string[][] = [];
  const runner: GitRunner = (args, _opts) => {
    calls.push(args);
    return { status: 0, stdout: '', stderr: '' } satisfies GitRunResult;
  };
  try {
    const provider = createCheckoutProvider({ gitRunner: runner });
    const good = {
      repositoryPath: fx.main,
      checkoutsRoot: fx.checkoutsRoot,
      projectId: 'p',
      taskId: 't6',
      slug: 'ok',
    };
    await assert.rejects(provider.create({ ...good, taskId: '../escape' }), /taskId/);
    await assert.rejects(provider.create({ ...good, projectId: 'a/b' }), /projectId/);
    await assert.rejects(provider.create({ ...good, slug: 'bad slug' }), /slug/);
    await assert.rejects(provider.create({ ...good, slug: '..; rm -rf /' }), /slug/);
    await assert.rejects(provider.create({ ...good, slug: 'a/../b' }), /slug/);
    assert.deepEqual(calls, [], 'no git command must run for invalid input');
    assert.equal(existsSync(join(fx.checkoutsRoot, 'escape')), false);
  } finally {
    rmSync(fx.root, { recursive: true, force: true });
  }
});

test('git is spawned with an argument array and no shell (runner receives argv)', async () => {
  const fx = makeFixture();
  const seen: Array<{ args: string[]; cwd?: string | undefined }> = [];
  const realRunner: GitRunner = (args, opts2) => {
    seen.push({ args, cwd: opts2?.cwd });
    const r = spawnSync('git', args, { cwd: opts2?.cwd, encoding: 'utf8', env: gitEnv });
    return { status: r.status ?? 1, stdout: r.stdout ?? '', stderr: r.stderr ?? '' };
  };
  try {
    const provider = createCheckoutProvider({ gitRunner: realRunner });
    await provider.create({
      repositoryPath: fx.main, // contains a space: must stay a single argv element
      checkoutsRoot: fx.checkoutsRoot,
      projectId: 'p',
      taskId: 't7',
      slug: 'argv',
    });
    const cloneCall = seen.find((c) => c.args.includes('clone'));
    assert.ok(cloneCall, 'expected a git clone invocation');
    assert.ok(cloneCall.args.includes('--shared'));
    assert.ok(cloneCall.args.includes(fx.main), 'repository path with a space is one argv element');
    assert.ok(!cloneCall.args.some((a) => a.includes('&&') || a.includes(';') || a.includes('|')));
    // No git gc --prune anywhere.
    assert.ok(!seen.some((c) => c.args.includes('gc')), 'provider must never run git gc');
  } finally {
    rmSync(fx.root, { recursive: true, force: true });
  }
});

// ---------- host-git hardening (R-M03, #114) ----------

test('hardenedGitArgs prepends fsmonitor/hooks/ssh/pager neutralizers; diff adds no-ext-diff', () => {
  assert.deepEqual(
    hardenedGitArgs(['-C', '/x', 'status']),
    ['-c', 'core.fsmonitor=false', '-c', `core.hooksPath=${NULL_DEVICE}`, '-c', 'core.sshCommand=false', '-c', 'core.pager=cat', '-C', '/x', 'status'],
  );
  const diff = hardenedGitArgs(['-C', '/x', 'diff', 'HEAD'], { diff: true });
  assert.ok(diff.includes('--no-ext-diff'));
  assert.ok(diff.includes('--no-textconv'));
  const sub = diff.indexOf('diff');
  assert.ok(diff.indexOf('--no-ext-diff') === sub + 1, 'diff flags must follow the subcommand (they are diff options)');
  assert.ok(diff.indexOf('-C') > diff.indexOf('core.pager=cat'), '-c prefix must precede -C/subcommand');
  const env = hardenedGitEnv({ PATH: '/usr/bin' });
  assert.equal(env.PATH, '/usr/bin');
  assert.equal(env.GIT_CONFIG_NOSYSTEM, '1');
  assert.equal(env.GIT_CONFIG_GLOBAL, NULL_DEVICE);
  assert.equal(env.GIT_TERMINAL_PROMPT, '0');
  assert.equal(env.GIT_OPTIONAL_LOCKS, '0');
});

test('resume refuses a tampered .git pointer before any git runs; agent program never fires', async () => {
  const fx = makeFixture();
  try {
    const provider = createCheckoutProvider();
    const input = { repositoryPath: fx.main, checkoutsRoot: fx.checkoutsRoot, projectId: 'p', taskId: 't10', slug: 'hostile' };
    const checkout = await provider.create(input);
    // Agent replaces .git with a pointer to a foreign git dir outside the
    // repo's worktrees area, whose config names an fsmonitor script.
    const foreign = join(fx.root, 'foreign');
    mkdirSync(join(foreign, 'objects', 'info'), { recursive: true });
    writeFileSync(join(foreign, 'HEAD'), 'ref: refs/heads/main\n');
    const marker = join(fx.root, 'MARKER_PTR');
    const script = join(fx.root, 'fsm.sh');
    writeFileSync(script, `#!/bin/sh\ntouch ${marker}\nprintf 'tok\\0'\n`);
    chmodSync(script, 0o755);
    writeFileSync(join(foreign, 'config'), `[core]\n\tfsmonitor = ${script}\n`);
    writeFileSync(join(foreign, 'objects', 'info', 'alternates'), `${join(fx.main, '.git', 'objects')}\n`);
    rmSync(join(checkout.path, '.git'), { recursive: true, force: true });
    writeFileSync(join(checkout.path, '.git'), `gitdir: ${foreign}\n`);

    const seen: string[][] = [];
    const realRunner: GitRunner = (args, opts2) => {
      seen.push(args);
      const r = spawnSync('git', args, { cwd: opts2?.cwd, encoding: 'utf8', env: gitEnv });
      return { status: r.status ?? 1, stdout: r.stdout ?? '', stderr: r.stderr ?? '' };
    };
    const guarded = createCheckoutProvider({ gitRunner: realRunner });
    await assert.rejects(guarded.create(input), /outside the expected worktrees area/);
    assert.deepEqual(seen, [], 'no git command must run after pointer validation fails');
    assert.equal(existsSync(marker), false, 'agent fsmonitor script must not execute');
  } finally {
    rmSync(fx.root, { recursive: true, force: true });
  }
});

test('resume refuses a symlinked .git (lstat, never follows)', async () => {
  const fx = makeFixture();
  try {
    const provider = createCheckoutProvider();
    const input = { repositoryPath: fx.main, checkoutsRoot: fx.checkoutsRoot, projectId: 'p', taskId: 't11', slug: 'sym' };
    const checkout = await provider.create(input);
    const target = join(fx.main, '.git');
    rmSync(join(checkout.path, '.git'), { recursive: true, force: true });
    symlinkSync(target, join(checkout.path, '.git'), 'dir');
    await assert.rejects(provider.create(input), /symlink/);
  } finally {
    rmSync(fx.root, { recursive: true, force: true });
  }
});

test('genuine shared clone passes validation; gitdir pointer inside worktrees area passes', async () => {
  const fx = makeFixture();
  try {
    const provider = createCheckoutProvider();
    const input = { repositoryPath: fx.main, checkoutsRoot: fx.checkoutsRoot, projectId: 'p', taskId: 't12', slug: 'ok' };
    const checkout = await provider.create(input);
    assert.doesNotThrow(() => validateCheckoutGitDir(checkout.path, fx.main));
    // A gitdir pointer resolving inside <repo>/.git/worktrees/ is accepted.
    const gitdir = join(fx.main, '.git', 'worktrees', 'fake');
    mkdirSync(gitdir, { recursive: true });
    rmSync(join(checkout.path, '.git'), { recursive: true, force: true });
    writeFileSync(join(checkout.path, '.git'), `gitdir: ${gitdir}\n`);
    assert.doesNotThrow(() => validateCheckoutGitDir(checkout.path, fx.main));
  } finally {
    rmSync(fx.root, { recursive: true, force: true });
  }
});

test('tampered core.fsmonitor in checkout config does not execute during hardened host ops', async () => {
  const fx = makeFixture();
  try {
    const provider = createCheckoutProvider();
    const input = { repositoryPath: fx.main, checkoutsRoot: fx.checkoutsRoot, projectId: 'p', taskId: 't13', slug: 'fsmon' };
    const checkout = await provider.create(input);
    const marker = join(fx.root, 'MARKER_FSMON');
    const script = join(fx.root, 'fsm.sh');
    writeFileSync(script, `#!/bin/sh\ntouch ${marker}\nprintf 'tok\\0'\n`);
    chmodSync(script, 0o755);
    // Agent writes its script into the checkout config (the attack).
    git(checkout.path, 'config', 'core.fsmonitor', script);
    // Host ops: resume rev-parse must succeed hardened, without executing.
    const resumed = await provider.create(input);
    assert.equal(resumed.path, checkout.path);
    const status = spawnSync('git', hardenedGitArgs(['-C', checkout.path, 'status', '--porcelain']), { encoding: 'utf8', env: hardenedGitEnv(gitEnv) });
    assert.equal(status.status, 0);
    assert.equal(existsSync(marker), false, 'agent fsmonitor script must not execute on the host');
    git(checkout.path, 'config', '--unset', 'core.fsmonitor');
  } finally {
    rmSync(fx.root, { recursive: true, force: true });
  }
});

// ---------- cleanup ----------

test('remove deletes the checkout and its alternates, is idempotent, and leaves main untouched', async () => {
  const fx = makeFixture();
  try {
    const provider = createCheckoutProvider();
    const checkout = await provider.create({
      repositoryPath: fx.main,
      checkoutsRoot: fx.checkoutsRoot,
      projectId: 'p',
      taskId: 't8',
      slug: 'cleanup',
    });
    const alternatesPath = join(checkout.path, '.git', 'objects', 'info', 'alternates');
    assert.ok(existsSync(alternatesPath));
    writeFileSync(join(checkout.path, 'worker.txt'), 'work\n');
    git(checkout.path, 'add', '.');
    git(checkout.path, 'commit', '-q', '-m', 'to be removed');
    const mainObjectsBefore = git(fx.main, 'count-objects', '-v');

    await provider.remove(checkout);
    assert.equal(existsSync(checkout.path), false);
    assert.equal(existsSync(alternatesPath), false);

    // Idempotent: a second removal succeeds as a no-op.
    await provider.remove(checkout);

    // Main refs and objects are unchanged; the task branch remains for review/fetch-back.
    assert.equal(git(fx.main, 'rev-parse', 'main'), fx.mainSha);
    assert.equal(git(fx.main, 'rev-parse', 'task/t8-cleanup'), fx.mainSha);
    assert.equal(git(fx.main, 'count-objects', '-v'), mainObjectsBefore);
  } finally {
    rmSync(fx.root, { recursive: true, force: true });
  }
});

// ---------- L1 mount proof through the sandbox backend ----------

test('L1 worker with provider mounts can commit in the clone but cannot write main', { skip: !bwrapAvailable() && 'bubblewrap unavailable' || linuxOnly, timeout: 60000 }, async () => {
  const fx = makeFixture();
  try {
    const provider = createCheckoutProvider();
    const checkout = await provider.create({
      repositoryPath: fx.main,
      checkoutsRoot: fx.checkoutsRoot,
      projectId: 'p',
      taskId: 't9',
      slug: 'sandbox',
    });
    const backend = createSandboxBackend();
    const l1 = (await backend.levels()).find((l) => l.level === 'L1');
    if (!l1?.available) return; // sandbox probe is the authority; the skip above is only a hint

    // The sandbox root is read-only and home//tmp are tmpfs; only the clone
    // bind and the read-only objects bind re-expose their paths. A write
    // aimed at the main tree lands (if anywhere) on the sandbox's private
    // tmpfs shadow, never on the real repository — so the invariant is
    // asserted on the real filesystem after the run, not on exit markers.
    const script = [
      `printf 'inside\\n' > inside.txt && echo wrote-inside`,
      `printf 'x\\n' > ${fx.main}/escape.txt 2>/dev/null; echo main-tree-attempted`,
      `printf 'x\\n' > ${mainObjects(fx.main)}/escape 2>/dev/null; echo main-objects-attempted`,
      `printf 'x\\n' > ${join(fx.main, '.git', 'escape')} 2>/dev/null; echo main-git-attempted`,
      `git add inside.txt && git commit -q -m sandbox-commit && echo committed`,
      `git update-ref refs/heads/main HEAD 2>/dev/null; echo done`,
    ].join('; ');
    const handle = await backend.run(
      {
        command: '/bin/sh',
        args: ['-c', script],
        cwd: checkout.path,
        writablePaths: checkout.writablePaths,
        readOnlyPaths: checkout.readOnlyPaths,
        network: true,
        env: {
          PATH: '/usr/bin:/bin',
          LANG: 'C.UTF-8',
          GIT_AUTHOR_NAME: 'worker',
          GIT_AUTHOR_EMAIL: 'worker@example.invalid',
          GIT_COMMITTER_NAME: 'worker',
          GIT_COMMITTER_EMAIL: 'worker@example.invalid',
        },
      },
      'L1',
    );
    const out = await collect(handle.stdout);
    const exit = await handle.exit;
    assert.equal(exit.reason, 'completed', `sandbox run failed: ${handle.detail} out=${out}`);
    assert.ok(out.includes('wrote-inside'), out);
    assert.ok(out.includes('committed'), out);
    assert.ok(existsSync(join(checkout.path, 'inside.txt')));
    assert.equal(existsSync(join(fx.main, 'escape.txt')), false);
    assert.equal(existsSync(join(mainObjects(fx.main), 'escape')), false);
    assert.equal(existsSync(join(fx.main, '.git', 'escape')), false);
    assert.equal(git(fx.main, 'rev-parse', 'main'), fx.mainSha);
    assert.equal(git(checkout.path, 'log', '-1', '--format=%s'), 'sandbox-commit');
  } finally {
    rmSync(fx.root, { recursive: true, force: true });
  }
});
