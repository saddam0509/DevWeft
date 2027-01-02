import { test } from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createApiServer, requireBearerToken } from '../api/index.ts';
import { createSandboxBackend } from '../sandbox/index.ts';
import { commit, fixture, git, READER } from './auto-integrate.test-helper.ts';

const pass = (headSha?: string) => ({ command: 'review', verdict: 'pass', ...(headSha ? { headSha } : {}) });

test('pinned diff, review and integration', async () => {
  const f = fixture();
  const tokenFile = join(f.roots.config, 'api-token');
  const server = createApiServer({ store: f.store, tokenFile, handlers: f.handler, taskDiff: { diff: async () => 'plain', pinned: (id) => f.handler.pinnedDiff(id) } });
  const { port } = await server.listen();
  const get = async (p: string) => (await fetch(`http://127.0.0.1:${port}${p}`, { headers: { authorization: `Bearer ${requireBearerToken(tokenFile)}` } })).json() as any;
  try {
    f.store.setAutoIntegrate('p1', true);
    const t1 = f.task('t1');
    f.store.latestCheckpoint = () => ({ state: { diff: 'fake' } }) as never;
    assert.equal((await get('/v1/tasks/t1/diff')).source, 'checkpoint');
    const d = await get('/v1/tasks/t1/diff?pinned=1');
    assert.equal(d.source, 'git');
    assert.equal(d.headSha, t1.sha);
    assert.match(d.diff, /t1\.txt/);
    f.handler.controllerForDispatch().createTask({ id: 'none', projectId: 'p1' });
    assert.deepEqual(await get('/v1/tasks/none/diff?pinned=1'), { taskId: 'none', diff: '', source: 'none' });
    assert.deepEqual(await get('/v1/projects/p1/merge-preview'), { sha: null, target: 'main', tasks: [] });

    assert.equal((await f.cmd('t1', pass('abc'))).status, 400);
    const stale = await f.cmd('t1', pass(t1.base));
    assert.equal(stale.body.error.code, 'stale-review');
    assert.equal(f.status('t1'), 'awaiting-review');

    git(f.repo, 'branch', 'ai/integration');
    git(f.repo, 'checkout', '-q', 'ai/integration');
    assert.equal((await f.cmd('t1', pass(t1.sha))).body.autoIntegration.status, 'refused');
    git(f.repo, 'checkout', '-q', 'main');
    assert.equal(f.store.latestReviewForTask('t1')?.headSha, t1.sha);
    commit(t1.checkout, 'sneaky', 'x\n');
    assert.equal((await f.cmd('t1', { command: 'integrate' })).body.error.code, 'tip-moved');
    assert.equal(f.status('t1'), 'reviewed');
    assert.equal(git(f.repo, 'rev-parse', 'ai/integration'), t1.base);

    f.task('t2');
    const loose = await f.cmd('t2', pass());
    assert.equal(loose.body.task.status, 'reviewed');
    assert.match(loose.body.autoIntegration.message, /pinned review/);
    assert.equal((await f.cmd('t2', { command: 'integrate' })).status, 200);
  } finally { await server.close(); f.cleanup(); }
});

test('merge preview pins the merge; undo reverts', async () => {
  const f = fixture();
  try {
    const main = git(f.repo, 'rev-parse', 'main');
    const integrate = async (id: string) => { f.task(id); await f.cmd(id, pass()); await f.cmd(id, { command: 'integrate' }); };
    await integrate('t1');
    const preview = (await f.call('GET', '/v1/projects/p1/merge-preview')).body;
    assert.deepEqual(preview.tasks.map((t: any) => t.id), ['t1']);
    await integrate('t2');
    const moved = await f.call('POST', '/v1/projects/p1/merge-integration', { expectedSha: preview.sha });
    assert.equal(moved.status, 409);
    assert.equal(moved.body.error.code, 'integration-moved');

    const undo = (id: string, reason: string, who?: typeof READER) => f.call('POST', `/v1/tasks/${id}/undo-integration`, { reason }, who);
    assert.equal((await undo('t2', '')).status, 400);
    assert.equal((await undo('t2', 'x', READER)).status, 403);
    const ok = await undo('t2', 'not needed');
    assert.equal(ok.status, 200, JSON.stringify(ok.body));
    assert.equal(ok.body.task.status, 'rejected');
    assert.equal(ok.body.revertSha, git(f.repo, 'rev-parse', 'ai/integration'));
    assert.equal(git(f.repo, 'rev-parse', 'main'), main);

    const merged = await f.call('POST', '/v1/projects/p1/merge-integration', { expectedSha: ok.body.revertSha });
    assert.deepEqual(merged.body.approved, ['t1']);
  } finally { f.cleanup(); }
});

test('check runs record the tested commit only when it held still', async () => {
  const real = createSandboxBackend();
  const f = fixture({}, { egmSandbox: { levels: async () => (await real.levels()).filter((l) => l.level === 'L0'), run: real.run.bind(real) } });
  try {
    const t = f.task('t1');
    const run = async (command: string[]) => {
      f.store.setProjectChecks('p1', { checks: [{ name: 'test', command }], timeoutMs: 30_000, aiReview: false }, Date.now());
      assert.equal((await f.handler.acceptanceSeam().run({ taskId: 't1', owner: 'w', token: 1 } as never)).status, 'passed');
      return f.store.listTaskRuns('t1').at(-1)?.headSha;
    };
    const noop = [process.execPath, '-e', ''];
    assert.equal(await run(noop), t.sha);
    writeFileSync(join(t.checkout, 'f.txt'), 'dirty\n');
    assert.equal(await run(noop), undefined);
    git(t.checkout, 'checkout', '--', 'f.txt');
    assert.equal(await run(['git', 'reset', '-q', '--hard', 'HEAD~1']), undefined);
  } finally { f.cleanup(); }
});
