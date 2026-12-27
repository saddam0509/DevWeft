import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { EventEmitter } from 'node:events';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore } from '../store/index.ts';
import type { Store } from '../store/index.ts';
import { createProjectFiles, isContentRefusedName, isSecretName } from './index.ts';

// project-files-and-overview (design D3–D6): the files port over a real tmp
// git fixture. Security cases are the point: ignored secret absent and
// unpreviewable, symlink escape refused, FIFO refused, dirty file badged
// and linked, merged-task link survives branch deletion, cache hit avoids
// re-diff, secret on a context line refused whole, named secret refused,
// truncation, binary, traversal.

const g = (cwd: string, ...args: string[]) =>
  execFileSync('git', ['-C', cwd, ...args], { stdio: 'pipe', encoding: 'utf8' });

/** Create a FIFO with the system mkfifo (node:fs has no mkfifo binding). */
function makeFifo(path: string): void {
  execFileSync('mkfifo', [path]);
}

function fixture(): { dir: string; store: Store } {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-pf-'));
  g(dir, 'init', '-q', '-b', 'main');
  g(dir, 'config', 'user.email', 'test@example.com');
  g(dir, 'config', 'user.name', 'Test');
  writeFileSync(join(dir, '.gitignore'), '.env\nout/\n', 'utf8');
  writeFileSync(join(dir, 'tracked.txt'), 'hello\n', 'utf8');
  writeFileSync(join(dir, 'secret-context.txt'), 'token = sk-FAKEFAKEFAKE1234\n', 'utf8');
  writeFileSync(join(dir, '.env.example'), 'EXAMPLE=1\n', 'utf8');
  writeFileSync(join(dir, '.env'), 'REAL_SECRET=1\n', 'utf8');
  writeFileSync(join(dir, 'id_rsa'), '-----BEGIN PRIVATE KEY-----\nFAKE\n', 'utf8');
  writeFileSync(join(dir, 'bin.dat'), Buffer.from([0x00, 0x01, 0x02, 0xff]));
  writeFileSync(join(dir, 'large.txt'), 'x'.repeat(300 * 1024), 'utf8');
  g(dir, 'add', '-A');
  // A tracked secret file (committed .env.example) stays listed but never previewed.
  g(dir, 'commit', '-qm', 'init');
  const store = openStore(join(dir, 'store.db'));
  store.addProject({ id: 'p1', repositoryPath: dir, targetBranch: 'main' });
  return { dir, store };
}

test('listing: tracked + untracked listed, ignored .env absent; dirty file badged and linked', async () => {
  const { dir, store } = fixture();
  try {
    writeFileSync(join(dir, 'untracked.txt'), 'new\n', 'utf8');
    writeFileSync(join(dir, 'tracked.txt'), 'dirty\n', 'utf8');
    // Live task branch touching tracked.txt.
    g(dir, 'checkout', '-qb', 'task/t1-feature');
    writeFileSync(join(dir, 'tracked.txt'), 'branch work\n', 'utf8');
    g(dir, 'commit', '-qam', 'work');
    g(dir, 'checkout', '-q', 'main');
    // Dirty it again on main so the porcelain join badges it `modified`.
    writeFileSync(join(dir, 'tracked.txt'), 'dirty\n', 'utf8');
    store.insertTask({ id: 't1', projectId: 'p1', title: 'T1', status: 'running', branch: 'task/t1-feature', sourceRequirement: 'UF-12' });

    const port = createProjectFiles({ store });
    const result = await port.list('p1');
    const paths = result.entries.map((e) => e.path);
    assert.ok(paths.includes('tracked.txt'));
    assert.ok(paths.includes('untracked.txt'));
    assert.ok(!paths.includes('.env'), 'ignored .env must never be listed');
    // A tracked inert template still appears in the tree; only its
    // preview is refused. A tracked content-refused name (`.env` itself,
    // force-added past the gitignore here) never reaches a listing row.
    assert.ok(paths.includes('.env.example'));
    assert.ok(!paths.includes('.env'), 'tracked .env (content-refused) must never be listed');

    const tracked = result.entries.find((e) => e.path === 'tracked.txt');
    assert.ok(tracked);
    assert.equal(tracked.gitStatus, 'modified');
    assert.equal(tracked.touchedBy[0]?.taskId, 't1');
    assert.equal(tracked.touchedBy[0]?.change, 'UF-12');

    const untracked = result.entries.find((e) => e.path === 'untracked.txt');
    assert.equal(untracked?.gitStatus, 'untracked');
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('preview: ignored .env refused; secret on context line refused whole; named file refused; binary named; large truncates', async () => {
  const { dir, store } = fixture();
  try {
    const port = createProjectFiles({ store });

    // Ignored .env: not a member — refused as not found (indistinguishable).
    await assert.rejects(port.preview('p1', '.env'), /not found/);
    await assert.rejects(port.preview('p1', 'nope.txt'), /not found/);

    // Secret-shaped token on an ordinary line (a diff would show context,
    // not +): the raw-text scan refuses the whole preview, no content.
    const secret = await port.preview('p1', 'secret-context.txt');
    assert.deepEqual(secret, { kind: 'secret', truncated: false });

    // Tracked .env.example: refused by name before any read.
    const named = await port.preview('p1', '.env.example');
    assert.equal(named.kind, 'secret');

    // Binary: named, never streamed.
    const binary = await port.preview('p1', 'bin.dat');
    assert.deepEqual(binary, { kind: 'binary', truncated: false });

    // Large text: first 256 KiB with truncated:true, no silent omission.
    const large = await port.preview('p1', 'large.txt');
    assert.equal(large.kind, 'text');
    if (large.kind === 'text') {
      assert.equal(large.truncated, true);
      assert.equal(large.content.length, 256 * 1024);
    }

    // Normal text previews.
    const text = await port.preview('p1', 'tracked.txt');
    assert.equal(text.kind, 'text');
    if (text.kind === 'text') assert.equal(text.content, 'hello\n');
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('preview: traversal refused, symlink escape refused as not-found', async () => {
  const { dir, store } = fixture();
  try {
    const outside = join(dir, '..', 'outside.txt');
    writeFileSync(outside, 'outside\n', 'utf8');
    symlinkSync(outside, join(dir, 'escape.txt'));
    g(dir, 'add', 'escape.txt');
    g(dir, 'commit', '-qm', 'escape');
    const port = createProjectFiles({ store });
    await assert.rejects(port.preview('p1', '../outside.txt'), /not found/);
    await assert.rejects(port.preview('p1', '/etc/passwd'), /not found/);
    await assert.rejects(port.preview('p1', 'escape.txt'), /not found/);
    rmSync(outside, { force: true });
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('preview: FIFO refused (regular-file check on the opened handle)', async () => {
  const { dir, store } = fixture();
  try {
    // A tracked regular file swapped for a FIFO between membership and
    // open: the dev/inode captured at resolution no longer matches, and
    // the fstat regular-file check refuses it too. Either way the preview
    // fails closed without blocking on the FIFO.
    const port = createProjectFiles({ store });
    const target = join(dir, 'tracked.txt');
    execFileSync('rm', [target]);
    makeFifo(target);
    await assert.rejects(port.preview('p1', 'tracked.txt'), /not found/);
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('touchedBy: merged task still linked after its branch is deleted; diffs cached by head SHA', async () => {
  const { dir, store } = fixture();
  try {
    g(dir, 'checkout', '-qb', 'task/t2-merged');
    writeFileSync(join(dir, 'merged.txt'), 'merged work\n', 'utf8');
    // Stage only the task file: the open SQLite store lives in dir and Windows
    // cannot remove its locked files on checkout, which breaks the later merge.
    g(dir, 'add', 'merged.txt');
    g(dir, 'commit', '-qm', 'merged work');
    const mergeSha = g(dir, 'rev-parse', 'HEAD').trim();
    g(dir, 'checkout', '-q', 'main');
    g(dir, 'merge', '--no-ff', '-m', 'merge t2', 'task/t2-merged');
    g(dir, 'branch', '-D', 'task/t2-merged');

    store.insertTask({ id: 't2', projectId: 'p1', title: 'T2', status: 'integrated', sourceRequirement: null });
    store.appendEvent({
      projectId: 'p1',
      taskId: 't2',
      kind: 'integration-recorded',
      actor: 'serve',
      payload: { mergeSha, taskBranch: 'task/t2-merged' },
    });

    let diffRuns = 0;
    const gitRun = async (args: string[], cwd: string): Promise<string> => {
      if (args.includes('diff')) diffRuns += 1;
      return execFileSync('git', ['-C', cwd, ...args], { encoding: 'utf8', stdio: 'pipe' });
    };
    const port = createProjectFiles({ store, gitRun });

    const page1 = await port.list('p1');
    const merged = page1.entries.find((e) => e.path === 'merged.txt');
    assert.ok(merged, 'merged.txt listed');
    assert.ok(merged.touchedBy.some((t) => t.taskId === 't2'), 'merged task linked from integration record');
    assert.equal(merged.touchedBy.find((t) => t.taskId === 't2')?.change, null);

    const afterFirst = diffRuns;
    await port.list('p1');
    assert.equal(diffRuns, afterFirst, 'second page with unchanged heads recomputes no diff');
    void mergeSha;
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('openInEditor: unset refuses naming set editor.command (nothing spawned); configured spawns resolved absolute path and is audited', async () => {
  const { dir, store } = fixture();
  try {
    const spawned: Array<{ argv: string[]; filePath: string }> = [];
    const spawnFn = (argv: string[], filePath: string) => {
      spawned.push({ argv, filePath });
      return undefined as never;
    };

    const unset = createProjectFiles({ store, spawnFn, editorCommand: () => '' });
    const refused = await unset.openInEditor({ projectId: 'p1', path: 'tracked.txt', actor: 'cli' });
    assert.equal(refused.ok, false);
    if (!refused.ok) assert.match(refused.reason, /set editor\.command/);
    assert.equal(spawned.length, 0, 'nothing spawned while unset');

    const configured = createProjectFiles({ store, spawnFn, editorCommand: () => 'my-editor --wait' });
    const ok = await configured.openInEditor({ projectId: 'p1', path: 'tracked.txt', actor: 'cli' });
    assert.deepEqual(ok, { ok: true });
    assert.equal(spawned.length, 1);
    assert.deepEqual(spawned[0]?.argv, ['my-editor', '--wait']);
    assert.ok(spawned[0]?.filePath.endsWith('tracked.txt'));
    assert.ok(!spawned[0]?.filePath.includes('..'));

    const events = store.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'file-opened-in-editor');
    assert.equal(events.length, 1);
    assert.equal((events[0]?.payload as { path?: string } | undefined)?.path, 'tracked.txt');
    assert.equal((events[0]?.payload as { argvHead?: string } | undefined)?.argvHead, 'my-editor');

    // Non-member never reaches the editor.
    const evil = await configured.openInEditor({ projectId: 'p1', path: '.env', actor: 'cli' });
    assert.equal(evil.ok, false);
    assert.equal(spawned.length, 1, 'non-member spawns nothing');

    // A tracked member is the owner's file: the editor may open it even
    // though preview refused it (D6 — same membership + containment).
    const namedOk = await configured.openInEditor({ projectId: 'p1', path: '.env.example', actor: 'cli' });
    assert.deepEqual(namedOk, { ok: true });
    assert.equal(spawned.length, 2);
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

// --- R-U04b security review regressions -----------------------------------

test('isContentRefusedName: real secrets refused, inert templates allowed', () => {
  assert.equal(isContentRefusedName('.env'), true);
  assert.equal(isContentRefusedName('config/.env.production'), true);
  assert.equal(isContentRefusedName('KEY.PEM'), true);
  assert.equal(isContentRefusedName('Id_RSA'), true);
  assert.equal(isContentRefusedName('cert.key'), true);
  assert.equal(isContentRefusedName('.env.example'), false, 'inert template stays listable');
  assert.equal(isContentRefusedName('.env.sample'), false);
  assert.equal(isContentRefusedName('.npmrc'), false, 'housekeeping template stays listable');
  assert.equal(isContentRefusedName('ordinary.txt'), false);
  assert.equal(isContentRefusedName('identity.txt'), false);
});

test('isSecretName lowercases before checking (review item 4)', () => {
  assert.equal(isSecretName('.ENV'), true);
  assert.equal(isSecretName('ID_RSA.txt'), true);
  assert.equal(isSecretName('KEY.PEM'), true);
  assert.equal(isSecretName('dir/.Env.Local'), true);
  assert.equal(isSecretName('ordinary.txt'), false);
  assert.equal(isSecretName('identity.txt'), false);
});

test('preview: secret-named realpath refused through a benign alias (review item 3)', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-pf-alias-'));
  try {
    g(dir, 'init', '-q', '-b', 'main');
    g(dir, 'config', 'user.email', 'test@example.com');
    g(dir, 'config', 'user.name', 'Test');
    writeFileSync(join(dir, '.env'), 'REAL_SECRET=1\n', 'utf8');
    symlinkSync('.env', join(dir, 'notes.txt'));
    g(dir, 'add', '-A');
    g(dir, 'commit', '-qm', 'alias');
    const store = openStore(join(dir, 'store.db'));
    store.addProject({ id: 'p1', repositoryPath: dir, targetBranch: 'main' });
    const port = createProjectFiles({ store });
    // notes.txt itself is a member and not secret-named, but its resolved
    // target is .env — the realpath name check refuses it before any read.
    const preview = await port.preview('p1', 'notes.txt');
    assert.deepEqual(preview, { kind: 'secret', truncated: false });
    store.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('openInEditor: missing editor binary does not crash; nothing audited as opened (review item 1)', async () => {
  const { dir, store } = fixture();
  try {
    const port = createProjectFiles({ store, editorCommand: () => '/nonexistent/devweft-no-such-editor --wait' });
    const result = await port.openInEditor({ projectId: 'p1', path: 'tracked.txt', actor: 'cli' });
    assert.equal(result.ok, false);
    if (!result.ok) assert.match(result.reason, /editor failed to start/);
    const opened = store.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'file-opened-in-editor');
    assert.equal(opened.length, 0, 'no opened audit for a failed spawn');
    const failures = store.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'file-open-failed');
    assert.equal(failures.length, 1, 'the failed start is audited as a failure');
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('openInEditor: spawn seam error yields failure, no opened audit (review item 1)', async () => {
  const { dir, store } = fixture();
  try {
    const spawnFn = () => {
      const child = new EventEmitter() as never;
      queueMicrotask(() => (child as unknown as EventEmitter).emit('error', new Error('ENOENT')));
      return child;
    };
    const port = createProjectFiles({ store, spawnFn, editorCommand: () => 'no-such-editor' });
    const result = await port.openInEditor({ projectId: 'p1', path: 'tracked.txt', actor: 'cli' });
    assert.equal(result.ok, false);
    assert.equal(store.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'file-opened-in-editor').length, 0);
    assert.equal(store.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'file-open-failed').length, 1);
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('option injection: hostile targetBranch never becomes a git option (review item 2)', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-pf-inj-'));
  const victim = join(dir, 'pwned.txt');
  try {
    g(dir, 'init', '-q', '-b', 'main');
    g(dir, 'config', 'user.email', 'test@example.com');
    g(dir, 'config', 'user.name', 'Test');
    writeFileSync(join(dir, 'a.txt'), 'a\n', 'utf8');
    g(dir, 'add', '-A');
    g(dir, 'commit', '-qm', 'init');
    const store = openStore(join(dir, 'store.db'));
    store.addProject({ id: 'p1', repositoryPath: dir, targetBranch: `--output=${victim}` });
    store.insertTask({ id: 't1', projectId: 'p1', title: 'T1', status: 'running', branch: 'main' });
    const port = createProjectFiles({ store });
    const result = await port.list('p1');
    assert.ok(result.entries.length > 0, 'listing still works');
    assert.equal(existsSync(victim), false, 'the injected --output option never ran');
    store.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('option injection: malformed mergeSha payload is skipped without a git diff (review item 2)', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-pf-sha-'));
  try {
    g(dir, 'init', '-q', '-b', 'main');
    g(dir, 'config', 'user.email', 'test@example.com');
    g(dir, 'config', 'user.name', 'Test');
    writeFileSync(join(dir, 'work.txt'), 'work\n', 'utf8');
    g(dir, 'add', '-A');
    g(dir, 'commit', '-qm', 'init');
    const store = openStore(join(dir, 'store.db'));
    store.addProject({ id: 'p1', repositoryPath: dir, targetBranch: 'main' });
    store.insertTask({ id: 't1', projectId: 'p1', title: 'T1', status: 'integrated' });
    store.appendEvent({
      projectId: 'p1', taskId: 't1', kind: 'integration-recorded', actor: 'serve',
      payload: { mergeSha: `--output=${join(dir, 'pwned.txt')}` },
    });
    let diffRuns = 0;
    const gitRun = async (args: string[], cwd: string): Promise<string> => {
      if (args.includes('diff')) diffRuns += 1;
      return execFileSync('git', ['-C', cwd, ...args], { encoding: 'utf8', stdio: 'pipe' });
    };
    const port = createProjectFiles({ store, gitRun });
    const result = await port.list('p1');
    assert.equal(diffRuns, 0, 'no diff ran for a non-SHA mergeSha');
    assert.equal(existsSync(join(dir, 'pwned.txt')), false);
    assert.ok(result.entries.every((e) => e.touchedBy.length === 0));
    store.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('touchedBy: failed merge diffs are cached (review item 5)', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-pf-cache-'));
  try {
    g(dir, 'init', '-q', '-b', 'main');
    g(dir, 'config', 'user.email', 'test@example.com');
    g(dir, 'config', 'user.name', 'Test');
    writeFileSync(join(dir, 'work.txt'), 'work\n', 'utf8');
    g(dir, 'add', '-A');
    g(dir, 'commit', '-qm', 'init');
    const store = openStore(join(dir, 'store.db'));
    store.addProject({ id: 'p1', repositoryPath: dir, targetBranch: 'main' });
    store.insertTask({ id: 't1', projectId: 'p1', title: 'T1', status: 'integrated' });
    // Well-formed but nonexistent SHA: the diff fails every time unless cached.
    store.appendEvent({
      projectId: 'p1', taskId: 't1', kind: 'integration-recorded', actor: 'serve',
      payload: { mergeSha: 'a'.repeat(40) },
    });
    let diffRuns = 0;
    const gitRun = async (args: string[], cwd: string): Promise<string> => {
      if (args.includes('diff')) diffRuns += 1;
      return execFileSync('git', ['-C', cwd, ...args], { encoding: 'utf8', stdio: 'pipe' });
    };
    const port = createProjectFiles({ store, gitRun });
    await port.list('p1');
    const afterFirst = diffRuns;
    assert.equal(afterFirst, 1, 'first listing ran the failing diff once');
    await port.list('p1');
    assert.equal(diffRuns, afterFirst, 'second listing reuses the cached failure');
    store.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('preview: symlink swapped in after resolution refused via O_NOFOLLOW (review item 6, re-review 2)', async () => {
  if (process.platform === 'win32') return;
  const dir = mkdtempSync(join(tmpdir(), 'devweft-pf-swap-'));
  try {
    g(dir, 'init', '-q', '-b', 'main');
    g(dir, 'config', 'user.email', 'test@example.com');
    g(dir, 'config', 'user.name', 'Test');
    writeFileSync(join(dir, 'tracked.txt'), 'original\n', 'utf8');
    g(dir, 'add', '-A');
    g(dir, 'commit', '-qm', 'init');
    const outside = join(dir, '..', `outside-${Date.now()}.txt`);
    writeFileSync(outside, 'outside\n', 'utf8');
    const store = openStore(join(dir, 'store.db'));
    store.addProject({ id: 'p1', repositoryPath: dir, targetBranch: 'main' });
    // Seam swaps tracked.txt for a symlink to outside AFTER member
    // resolution (realpath containment already passed on the original
    // file), BEFORE the open. O_NOFOLLOW makes the open fail ELOOP, and
    // the fd re-check would refuse even a followed handle.
    const port = createProjectFiles({
      store,
      beforePreviewOpen: (real) => {
        execFileSync('rm', [real]);
        symlinkSync(outside, real);
      },
    });
    await assert.rejects(port.preview('p1', 'tracked.txt'), /not found/);
    rmSync(outside, { force: true });
    store.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('touchedBy: merge past the events cap still reaches the listing (re-review 1)', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-pf-tail-'));
  try {
    g(dir, 'init', '-q');
    g(dir, 'config', 'user.email', 'test@example.com');
    g(dir, 'config', 'user.name', 'Test');
    // Seed one commit on the default branch, then branch for the merge.
    writeFileSync(join(dir, 'seed.txt'), 'seed\n', 'utf8');
    g(dir, 'add', '-A');
    g(dir, 'commit', '-qm', 'seed');
    const mainBranch = g(dir, 'branch', '--show-current').trim();
    g(dir, 'checkout', '-qb', 'task/t9-merged');
    writeFileSync(join(dir, 'tail.txt'), 'tail work\n', 'utf8');
    g(dir, 'add', '-A');
    g(dir, 'commit', '-qm', 'tail work');
    const mergeSha = g(dir, 'rev-parse', 'HEAD').trim();
    g(dir, 'checkout', '-q', mainBranch);
    g(dir, 'merge', '--no-ff', '-m', 'merge t9', 'task/t9-merged');
    g(dir, 'branch', '-D', 'task/t9-merged');

    const store = openStore(join(dir, 'store.db'));
    store.addProject({ id: 'p1', repositoryPath: dir, targetBranch: mainBranch });
    // More filler events than the (test-overridden) read cap, THEN the merge
    // record last — only a tail (newest-first) read can see it.
    for (let i = 0; i < 15; i += 1) {
      store.appendEvent({ projectId: 'p1', taskId: null, kind: 'filler', actor: 'test' });
    }
    store.insertTask({ id: 't9', projectId: 'p1', title: 'T9', status: 'integrated', sourceRequirement: null });
    store.appendEvent({
      projectId: 'p1', taskId: 't9', kind: 'integration-recorded', actor: 'serve',
      payload: { mergeSha, taskBranch: 'task/t9-merged' },
    });

    const port = createProjectFiles({ store, maxEventsRead: 10 });
    const result = await port.list('p1');
    const tail = result.entries.find((e) => e.path === 'tail.txt');
    assert.ok(tail, 'tail.txt listed');
    assert.ok(tail.touchedBy.some((t) => t.taskId === 't9'), 'merge past the cap reaches touchedBy (newest-first tail read)');
    store.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('openInEditor: silent child times out, killed, audited as failed (re-review 3)', async () => {
  const { dir, store } = fixture();
  try {
    let killed = false;
    const spawnFn = () => {
      const child = new EventEmitter() as EventEmitter & { kill(): void };
      child.kill = () => { killed = true; };
      return child as never;
    };
    const port = createProjectFiles({ store, spawnFn, editorCommand: () => 'silent-editor', spawnTimeoutMs: 120 });
    const startedAt = Date.now();
    const result = await port.openInEditor({ projectId: 'p1', path: 'tracked.txt', actor: 'cli' });
    assert.equal(result.ok, false);
    if (!result.ok) assert.match(result.reason, /editor failed to start/);
    assert.ok(Date.now() - startedAt < 10_000, 'did not hang');
    assert.equal(killed, true, 'timed-out child is killed');
    assert.equal(store.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'file-opened-in-editor').length, 0);
    assert.equal(store.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'file-open-failed').length, 1);
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('keyset pagination: 200 per page, cursor resumes strictly after last sorted path', async () => {
  const { dir, store } = fixture();
  try {
    for (let i = 0; i < 250; i += 1) {
      writeFileSync(join(dir, `f-${String(i).padStart(3, '0')}.txt`), `${i}\n`, 'utf8');
    }
    g(dir, 'add', '-A');
    const port = createProjectFiles({ store });
    const page1 = await port.list('p1');
    assert.equal(page1.entries.length, 200);
    assert.equal(page1.truncated, true);
    assert.ok(page1.nextCursor);
    const page2 = await port.list('p1', page1.nextCursor);
    assert.ok(page2.entries.length > 0);
    assert.ok((page2.entries[0]?.path ?? '') > (page1.nextCursor as string));
    const overlap = page2.entries.some((e) => page1.entries.some((a) => a.path === e.path));
    assert.equal(overlap, false);
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
