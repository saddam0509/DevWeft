import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fixture, git, PHONE, READER } from './auto-integrate.test-helper.ts';

const URL = '/v1/projects/p1/auto-integrate';
const PASS = { command: 'review', verdict: 'pass' };

test('setting: off by default, audited once per change, guarded', async () => {
  const f = fixture();
  try {
    assert.deepEqual((await f.call('GET', URL)).body, { enabled: false });
    assert.deepEqual((await f.call('POST', `${URL}/disable`)).body, { enabled: false });
    assert.equal(f.events('auto-integrate-changed').length, 0);
    assert.equal((await f.call('POST', `${URL}/enable`, {}, READER)).status, 403);
    assert.equal((await f.call('GET', '/v1/projects/nope/auto-integrate')).status, 404);
    assert.deepEqual((await f.call('POST', `${URL}/enable`)).body, { enabled: true });
    f.restart();
    assert.deepEqual((await f.call('GET', URL)).body, { enabled: true });
    await f.call('POST', `${URL}/disable`, {}, PHONE);
    assert.deepEqual(f.events('auto-integrate-changed').map((e) => [e.actor, e.payload]), [['ui', { enabled: true }], ['phone-1', { enabled: false }]]);
  } finally { f.cleanup(); }
});

test('a pass integrates when on; off, fail, missing verdict and older passes do not', async () => {
  const f = fixture({ approvalMode: 'auto' });
  try {
    const main = git(f.repo, 'rev-parse', 'main');
    f.task('t1');
    const off = await f.cmd('t1', { ...PASS, headSha: f.shas.get('t1') });
    assert.equal(off.body.task.status, 'reviewed');
    assert.equal(off.body.autoIntegration, undefined);

    await f.call('POST', `${URL}/enable`);
    assert.equal(f.status('t1'), 'reviewed');
    const t2 = f.task('t2');
    const on = await f.cmd('t2', { ...PASS, reviewer: 'ana', headSha: t2.sha });
    assert.equal(on.status, 200);
    assert.equal(on.body.task.status, 'integrated');
    const tip = git(f.repo, 'rev-parse', 'ai/integration');
    assert.deepEqual(on.body.autoIntegration, { status: 'integrated', mergeSha: tip });
    assert.equal(git(f.repo, 'rev-parse', `${tip}^2`), t2.sha);
    assert.equal(git(f.repo, 'rev-parse', 'main'), main);
    const ev = f.events('integration-recorded')[0]!;
    assert.equal(ev.actor, 'auto-integrate');
    assert.equal((ev.payload as any).trigger, 'auto');
    assert.equal((ev.payload as any).reviewer, 'ana');

    await f.cmd('t1', { command: 'integrate' });
    assert.equal((f.events('integration-recorded')[1]!.payload as any).trigger, undefined);

    f.task('t3');
    assert.equal((await f.cmd('t3', { command: 'review', verdict: 'fail' })).body.autoIntegration, undefined);
    f.task('t6');
    assert.equal((await f.cmd('t6', { ...PASS, skipAutoIntegrate: true })).body.task.status, 'reviewed');
    f.task('t4');
    assert.equal((await f.cmd('t4', { command: 'review' })).body.task.status, 'reviewed');
    await f.call('POST', `${URL}/disable`);
    f.task('t5');
    assert.equal((await f.cmd('t5', { ...PASS, headSha: f.shas.get('t5') })).body.task.status, 'reviewed');
  } finally { f.cleanup(); }
});

test('a refused attempt keeps the pass and is not retried', async () => {
  const f = fixture();
  try {
    await f.call('POST', `${URL}/enable`);
    f.task('t1', 'f.txt', 'one\n');
    f.task('t2', 'f.txt', 'two\n');
    await f.cmd('t1', { ...PASS, headSha: f.shas.get('t1') });
    const r = await f.cmd('t2', { ...PASS, headSha: f.shas.get('t2') });
    assert.equal(r.status, 200);
    assert.equal(r.body.task.status, 'reviewed');
    assert.equal(r.body.autoIntegration.status, 'refused');
    assert.match(r.body.autoIntegration.message, /conflict/);
    assert.equal((await f.cmd('t2', { command: 'redo-on-latest' })).status, 200);

    const t3 = f.task('t3');
    git(f.repo, 'checkout', '-q', 'ai/integration');
    const held = await f.cmd('t3', { ...PASS, headSha: f.shas.get('t3') });
    assert.match(held.body.autoIntegration.message, /switch that worktree/);
    git(f.repo, 'checkout', '-q', 'main');
    f.restart();
    f.handler.controllerForDispatch().tick();
    assert.equal(f.status('t3'), 'reviewed');
    assert.equal((await f.cmd('t3', { command: 'integrate' })).status, 200);
  } finally { f.cleanup(); }
});
