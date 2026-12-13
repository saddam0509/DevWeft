// R-H10: GET /v1/tasks/:id carries the task contract; GET /v1/tasks/:id/diff
// falls back to the task branch diff (real temp git repos).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import http from 'node:http';
import { openStore } from '../store/index.ts';
import { taskBranchDiff } from '../checkout/index.ts';
import { createApiServer, requireBearerToken } from './index.ts';

function get(port: number, path: string, token: string): Promise<{ status: number; json: Record<string, unknown> }> {
  return new Promise((resolve, reject) => {
    http.get({ host: '127.0.0.1', port, path, headers: { host: `127.0.0.1:${port}`, authorization: `Bearer ${token}` } }, (res) => {
      let d = '';
      res.on('data', (c: Buffer) => { d += c.toString('utf8'); });
      res.on('end', () => resolve({ status: res.statusCode ?? 0, json: JSON.parse(d) as Record<string, unknown> }));
    }).on('error', reject);
  });
}

const git = (cwd: string, ...a: string[]): string =>
  execFileSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', '-c', 'commit.gpgsign=false', ...a], { cwd, encoding: 'utf8' });

/** Upstream repo on main, clone at checkouts/p/t with a task branch commit. */
function makeCheckout(root: string): { upstream: string; checkouts: string } {
  const upstream = join(root, 'upstream');
  mkdirSync(upstream);
  git(upstream, 'init', '-q', '-b', 'main');
  writeFileSync(join(upstream, 'a.txt'), 'one\n');
  git(upstream, 'add', '.');
  git(upstream, 'commit', '-q', '-m', 'init');
  const checkouts = join(root, 'checkouts');
  mkdirSync(join(checkouts, 'p'), { recursive: true });
  git(root, 'clone', '-q', upstream, join(checkouts, 'p', 't1'));
  const c = join(checkouts, 'p', 't1');
  git(c, 'checkout', '-q', '-b', 'task/t1-x');
  writeFileSync(join(c, 'a.txt'), 'one\ntwo\n');
  git(c, 'commit', '-q', '-am', 'work');
  return { upstream, checkouts };
}

test('taskBranchDiff: real git diff, escape refusal, empty cases', async () => {
  const root = mkdtempSync(join(tmpdir(), 'devweft-rh10-'));
  try {
    const { checkouts } = makeCheckout(root);
    const diff = await taskBranchDiff({ checkoutsRoot: checkouts, projectId: 'p', taskId: 't1', targetBranch: 'main' });
    assert.match(diff, /\+two/);
    assert.equal(await taskBranchDiff({ checkoutsRoot: checkouts, projectId: 'p', taskId: 'nope', targetBranch: 'main' }), '');
    assert.equal(await taskBranchDiff({ checkoutsRoot: checkouts, projectId: 'p', taskId: '..', targetBranch: 'main' }), '');
    assert.equal(await taskBranchDiff({ checkoutsRoot: checkouts, projectId: 'p', taskId: 't1', targetBranch: '--output=x' }), '');
    assert.equal(await taskBranchDiff({ checkoutsRoot: checkouts, projectId: 'p', taskId: 't1', targetBranch: 'missing' }), '');
    // symlinked task dir pointing outside the checkouts root is refused
    symlinkSync(join(root, 'upstream'), join(checkouts, 'p', 'evil'));
    assert.equal(await taskBranchDiff({ checkoutsRoot: checkouts, projectId: 'p', taskId: 'evil', targetBranch: 'main' }), '');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('task-get carries the contract; task-diff prefers checkpoint, then git, then none', async () => {
  const root = mkdtempSync(join(tmpdir(), 'devweft-rh10-api-'));
  const tokenFile = join(root, 'config', 'api-token');
  const token = requireBearerToken(tokenFile);
  const store = openStore(join(root, 'devweft.db'));
  const { checkouts } = makeCheckout(root);
  store.addProject({ id: 'p', repositoryPath: join(root, 'upstream'), targetBranch: 'main' });
  store.insertTask({ id: 't1', projectId: 'p', status: 'awaiting-review', title: 'T', objective: 'Do it', scopeIn: 'src', scopeOut: 'docs', acceptanceCriteria: 'a\nb', expectedTests: 'unit', branch: 'task/t1-x' });
  store.insertTask({ id: 't2', projectId: 'p', status: 'draft' });
  const server = createApiServer({ store, tokenFile, taskDiff: { diff: (i) => taskBranchDiff({ checkoutsRoot: checkouts, ...i }) } });
  const { port } = await server.listen();
  try {
    const t1 = (await get(port, '/v1/tasks/t1', token)).json;
    assert.deepEqual([t1.title, t1.objective, t1.scopeIn, t1.scopeOut, t1.acceptanceCriteria, t1.expectedTests, t1.branch], ['T', 'Do it', 'src', 'docs', 'a\nb', 'unit', 'task/t1-x']);
    const t2 = (await get(port, '/v1/tasks/t2', token)).json;
    assert.deepEqual([t2.title, t2.objective, t2.branch], [null, null, null]);
    const d1 = (await get(port, '/v1/tasks/t1/diff', token)).json;
    assert.equal(d1.source, 'git');
    assert.match(String(d1.diff), /\+two/);
    const d2 = (await get(port, '/v1/tasks/t2/diff', token)).json;
    assert.deepEqual([d2.diff, d2.source], ['', 'none']);
  } finally {
    await server.close();
    store.close();
    rmSync(root, { recursive: true, force: true });
  }
});
