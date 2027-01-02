// task-acceptance-gate 2.1/2.2: serve's acceptance seam over the store, a task checkout and the sandbox.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore } from '../store/index.ts';
import { promptNotes } from '../controller/index.ts';
import { loadConfig } from '../config/index.ts';
import { createSandboxBackend } from '../sandbox/index.ts';
import type { SandboxBackend } from '../sandbox/index.ts';
import { execFileSync } from 'node:child_process';
import { diffAgainstBase, ServeHandler } from './serve.ts';

/** The real backend, offering only L0 so the test runs anywhere. */
function l0Only(): SandboxBackend {
  const real = createSandboxBackend();
  return { levels: async () => (await real.levels()).filter((l) => l.level === 'L0'), run: (spec, level) => real.run(spec, level) };
}

function world() {
  const home = mkdtempSync(join(tmpdir(), 'dw-serve-accept-'));
  const data = join(home, 'data');
  const repo = join(home, 'repo');
  mkdirSync(data, { recursive: true });
  mkdirSync(repo);
  const cfgFile = join(home, 'config.json');
  writeFileSync(cfgFile, '{"$schema":"urn:devweft:schema:config:v1"}\n');
  const store = openStore(join(data, 'devweft.db'));
  store.addProject({ id: 'p', repositoryPath: repo, targetBranch: 'main' });
  store.insertTask({ id: 't', projectId: 'p', status: 'running' });
  const handler = new ServeHandler(store, loadConfig({ userFile: cfgFile }), 'cli', data, undefined, { egmSandbox: l0Only() });
  const checkout = join(data, 'checkouts', 'p', 't');
  mkdirSync(checkout, { recursive: true });
  const run = () => handler.acceptanceSeam().run({ taskId: 't', owner: 'w', token: 1 });
  return { store, checkout, run, handler, cleanup: () => { store.close(); rmSync(home, { recursive: true, force: true }); } };
}

const node = process.execPath;

test('unconfirmed or empty checks never run', async () => {
  const w = world();
  try {
    assert.deepEqual(await w.run(), { status: 'none' });
    assert.equal(w.store.listEvents({ taskId: 't' }).filter((e) => e.kind === 'checks-run').length, 0);
  } finally { w.cleanup(); }
});

test('failures count per task; the third is final; output stays out of the event; durable run rows keep full tails', async () => {
  const w = world();
  try {
    w.store.setProjectChecks('p', { checks: [{ name: 'test', command: [node, '-e', 'console.error("boom-detail"); process.exit(2)'] }], timeoutMs: 30_000, aiReview: false }, Date.now());
    const one = await w.run();
    assert.equal(one.status, 'failed');
    if (one.status !== 'failed') return;
    assert.equal(one.failures, 1);
    assert.equal(one.final, false);
    assert.match(one.report, /^test: exit 2\nboom-detail/);
    assert.equal((await w.run() as { failures: number; final: boolean }).final, false);
    const three = await w.run() as { failures: number; final: boolean };
    assert.deepEqual([three.failures, three.final], [3, true]);
    const events = w.store.listEvents({ taskId: 't' }).filter((e) => e.kind === 'checks-run');
    assert.equal(events.length, 3);
    assert.ok(!JSON.stringify(events.map((e) => e.payload)).includes('boom-detail'), 'no output in events');
    const first = events[0];
    assert.ok(first);
    const results = (first.payload as { results: Array<{ name: string; outcome: string; exitCode: number | null; ms: number }> }).results;
    assert.deepEqual(results.map((r) => [r.name, r.outcome, r.exitCode, typeof r.ms]), [['test', 'failed', 2, 'number']]);

    // Durable run rows: 3 rows after 3 failing runs; failures accumulate 1,2,3.
    const runs = w.store.listTaskRuns('t');
    assert.equal(runs.length, 3);
    for (const i of [0, 1, 2]) {
      const run = runs[i]!;
      assert.equal(run.passed, false);
      assert.equal(run.failures, i + 1);
      assert.deepEqual(run.results, [{ name: 'test', outcome: 'failed', exitCode: 2, ms: typeof run.results[0]?.ms === 'number' ? run.results[0].ms : 0, tail: 'boom-detail\n' }]);
    }
    assert.ok(runs.every((r) => r.createdAt !== undefined && r.createdAt > 0));
  } finally { w.cleanup(); }
});

test('acceptance run tails longer than 8192 chars are cut keeping the end', async () => {
  const w = world();
  try {
    const long = 'x'.repeat(10_000) + 'boom-detail';
    w.store.setProjectChecks('p', { checks: [{ name: 'test', command: [node, '-e', `process.stderr.write(${JSON.stringify(long)}); process.exit(2)`] }], timeoutMs: 30_000, aiReview: false }, Date.now());
    const one = await w.run();
    assert.equal(one.status, 'failed');
    const runs = w.store.listTaskRuns('t');
    assert.equal(runs.length, 1);
    const tail = runs[0]?.results[0]?.tail ?? '';
    assert.equal(tail.length, 8192, 'tail capped at 8192 chars');
    assert.equal(tail.slice(-'boom-detail'.length), 'boom-detail', 'keeps the end of the tail');
  } finally { w.cleanup(); }
});

test('passing checks pass and run in the task checkout', async () => {
  const w = world();
  try {
    writeFileSync(join(w.checkout, 'marker.txt'), 'here');
    w.store.setProjectChecks('p', { checks: [{ name: 'test', command: [node, '-e', 'process.exit(require("fs").existsSync("marker.txt") ? 0 : 5)'] }], timeoutMs: 30_000, aiReview: false }, Date.now());
    assert.deepEqual(await w.run(), { status: 'passed' });
  } finally { w.cleanup(); }
});

test('AI review: off by default; on with no eligible reviewer model it is skipped and the task still passes', async () => {
  const w = world();
  try {
    let called = 0;
    w.handler.setReviewCall(async () => { called += 1; return { ok: true, content: 'Looks good' }; });
    const ok = { checks: [{ name: 'test' as const, command: [node, '-e', 'process.exit(0)'] }], timeoutMs: 30_000 };
    w.store.setProjectChecks('p', { ...ok, aiReview: false }, Date.now());
    assert.deepEqual(await w.run(), { status: 'passed' });
    await Promise.all(w.handler.pendingReviews);
    assert.equal(w.store.listTaskRuns('t')[0]!.review, null);
    w.store.setProjectChecks('p', { ...ok, aiReview: true }, Date.now());
    assert.deepEqual(await w.run(), { status: 'passed' });
    await Promise.all(w.handler.pendingReviews);
    const review = w.store.listTaskRuns('t')[1]!.review;
    assert.equal(review?.status, 'skipped');
    assert.match(review?.reason ?? '', /no eligible reviewer model/);
    assert.equal(called, 0, 'no model call without an eligible reviewer model');
    assert.ok(w.store.listEvents({ taskId: 't' }).some((e) => e.kind === 'ai-review'));
  } finally { w.cleanup(); }
});

test('diffAgainstBase: the task commits since its base; empty when the base is unknown', () => {
  const dir = mkdtempSync(join(tmpdir(), 'dw-diff-'));
  try {
    const git = (...a: string[]) => execFileSync('git', ['-C', dir, '-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { encoding: 'utf8' });
    git('init', '-q'); writeFileSync(join(dir, 'a.txt'), '1\n'); git('add', '-A'); git('commit', '-qm', 'base');
    const base = git('rev-parse', 'HEAD').trim();
    writeFileSync(join(dir, 'a.txt'), '2\n'); git('commit', '-qam', 'change');
    assert.match(diffAgainstBase(dir, base), /-1\n\+2/);
    assert.equal(diffAgainstBase(dir, null), '');
    assert.equal(diffAgainstBase(dir, 'no-such-ref'), '');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

function block(w: ReturnType<typeof world>, reason = 'checks-failed') {
  const lease = w.store.acquireLease({ taskId: 't', owner: 'w', ttlMs: 60_000 });
  assert.ok(lease);
  w.handler.controllerForDispatch().blockTask('t', lease.owner, lease.token, reason);
}

function resume(w: ReturnType<typeof world>, extra: Record<string, unknown> = {}, principal: { kind: 'cli' | 'remote'; id: string; scopes: string[] } = { kind: 'cli', id: 'cli', scopes: ['local'] }) {
  return w.handler.handleCommand({
    method: 'POST', path: '/v1/tasks/t/commands', principal, scopes: principal.scopes, body: { command: 'resume', ...extra },
  } as Parameters<ServeHandler['handleCommand']>[0]);
}

test('resume after failed checks stops the worker, keeps the checkout and restarts the failure count', async () => {
  const w = world();
  try {
    writeFileSync(join(w.checkout, 'work.txt'), 'kept');
    w.store.setProjectChecks('p', { checks: [{ name: 'test', command: [node, '-e', 'process.exit(2)'] }], timeoutMs: 30_000, aiReview: false }, Date.now());
    const fail = async () => { const r = await w.run() as { failures: number; final: boolean }; return [r.failures, r.final]; };
    await fail(); await fail();
    assert.deepEqual(await fail(), [3, true]);
    block(w);
    const stops: string[] = [];
    w.handler.attachStopAttempt(async (_id, reason) => { stops.push(`${reason}:${w.store.getTask('t')?.status}`); return true; });
    assert.equal((await resume(w, { note: 'x'.repeat(1001) })).status, 400);
    assert.equal((await resume(w, { note: 5 })).status, 400);
    assert.equal((await resume(w, {}, { kind: 'remote', id: 'phone', scopes: ['read'] })).status, 403);
    assert.deepEqual(stops, []);
    assert.equal(w.store.getTask('t')?.status, 'blocked');
    const both = await Promise.all([resume(w, { note: 'try again' }), resume(w, { note: 'try again' })]);
    assert.deepEqual(both.map((r) => r.status).sort(), [200, 409]);
    assert.equal(stops[0], 'operator-stop:blocked');
    assert.equal(w.store.getTask('t')?.status, 'ready');
    assert.equal(w.store.currentLease('t'), null);
    assert.ok(existsSync(join(w.checkout, 'work.txt')));
    const note = promptNotes(w.store, 't').notes;
    assert.equal(note.length, 1);
    assert.match(note[0]!.text, /test \(failed, exit 2\)[\s\S]*try again/);
    assert.deepEqual([await fail(), await fail(), await fail()], [[1, false], [2, false], [3, true]]);
    assert.equal(w.store.listTaskRuns('t').length, 6);
  } finally { w.cleanup(); }
});

test('resume for other block reasons is unchanged', async () => {
  const w = world();
  try {
    block(w, 'secret-detected');
    let stopped = false;
    w.handler.attachStopAttempt(async () => { stopped = true; return true; });
    assert.equal((await resume(w)).status, 200);
    assert.equal(stopped, false);
    const last = w.store.listEvents({ taskId: 't' }).filter((e) => e.kind === 'transition').at(-1);
    assert.equal((last?.payload as { reason?: string } | undefined)?.reason, 'cli-resume');
  } finally { w.cleanup(); }
});

test('the acceptance seam records the agent and model it was given', async () => {
  const w = world();
  try {
    w.store.setProjectChecks('p', { checks: [{ name: 'test', command: [node, '-e', 'process.exit(0)'] }], timeoutMs: 30_000, aiReview: false }, Date.now());
    await w.handler.acceptanceSeam().run({ taskId: 't', owner: 'w', token: 1, agent: 'opencode', model: 'free/m' });
    const run = w.store.listTaskRuns('t')[0]!;
    assert.deepEqual([run.agent, run.model], ['opencode', 'free/m']);
    assert.equal(w.store.modelReport()[0]?.model, 'free/m');
  } finally { w.cleanup(); }
});
