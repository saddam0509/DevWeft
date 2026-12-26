import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore } from '../store/index.ts';
import { loadConfig } from '../config/index.ts';
import { ServeHandler, commitIsInBranch } from './serve.ts';

// ORC-16 (ADR-028 kept): approve-merge records only an owner git merge of
// an integrated task; refusals name the next step and change nothing.
const gitMissing = spawnSync('git', ['--version']).error !== undefined;

test('ORC-16: commitIsInBranch answers from the target ref and refuses option-like input', { skip: gitMissing }, () => {
  const repo = mkdtempSync(join(tmpdir(), 'devweft-approve-'));
  try {
    const g = (...a: string[]) => spawnSync('git', ['-C', repo, '-c', 'user.email=t@example.invalid', '-c', 'user.name=t', ...a], { encoding: 'utf8' });
    g('init', '-q', '-b', 'main');
    g('commit', '-q', '--allow-empty', '-m', 'a');
    g('checkout', '-q', '-b', 'ai/integration');
    g('commit', '-q', '--allow-empty', '-m', 'b');
    const sha = g('rev-parse', 'HEAD').stdout.trim();
    assert.equal(commitIsInBranch(repo, sha, 'main'), false, 'not merged yet');
    g('checkout', '-q', 'main');
    g('merge', '-q', '--ff-only', 'ai/integration');
    assert.equal(commitIsInBranch(repo, sha, 'main'), true, 'owner merged with git');
    assert.equal(commitIsInBranch(repo, '--all', 'main'), false);
    assert.equal(commitIsInBranch(repo, sha, '-x'), false);
  } finally { rmSync(repo, { recursive: true, force: true }); }
});

test('ORC-16: approve-merge refuses a remote principal and a task that is not integrated, unchanged', async () => {
  const root = mkdtempSync(join(tmpdir(), 'devweft-approve-h-'));
  try {
    mkdirSync(join(root, 'repo'));
    writeFileSync(join(root, 'config.json'), JSON.stringify({ $schema: 'urn:devweft:schema:config:v1' }));
    const store = openStore(join(root, 'devweft.db'));
    store.addProject({ id: 'p1', repositoryPath: join(root, 'repo'), targetBranch: 'main' });
    const handler = new ServeHandler(store, loadConfig({ userFile: join(root, 'config.json') }), 'cli', root, root);
    handler.controllerForDispatch().createTask({ id: 't1', projectId: 'p1', objective: 'o', acceptanceCriteria: 'a' });
    const post = (principal: { kind: string; id: string; scopes: string[] }) => handler.handleCommand({
      method: 'POST', path: '/v1/tasks/t1/approve-merge', principal, scopes: principal.scopes, body: {},
    } as never);
    const remote = await post({ kind: 'remote', id: 'phone', scopes: ['read', 'write'] });
    assert.equal(remote.status, 403);
    const local = await post({ kind: 'cli', id: 'cli', scopes: ['local'] });
    assert.equal(local.status, 409);
    assert.equal((local.body as { error: { code: string } }).error.code, 'not-integrated');
    assert.notEqual(store.getTask('t1')?.status, 'approved-merge');
    const refusals = store.listEvents({ taskId: 't1' }).filter((e) => e.kind === 'transition-refused');
    assert.deepEqual(refusals.map((e) => (e.payload as { reason: string }).reason), ['human-approval-required', 'not-integrated']);
    store.close();
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('WFN-14: pass-review refuses a task with no diff; a fail verdict still records', async () => {
  const root = mkdtempSync(join(tmpdir(), 'devweft-review-empty-'));
  try {
    mkdirSync(join(root, 'repo'));
    writeFileSync(join(root, 'config.json'), JSON.stringify({ $schema: 'urn:devweft:schema:config:v1' }));
    const store = openStore(join(root, 'devweft.db'));
    store.addProject({ id: 'p1', repositoryPath: join(root, 'repo'), targetBranch: 'main' });
    const handler = new ServeHandler(store, loadConfig({ userFile: join(root, 'config.json') }), 'cli', root, root);
    handler.controllerForDispatch().createTask({ id: 't1', projectId: 'p1', objective: 'o', acceptanceCriteria: 'a' });
    store.updateTaskStatus('t1', 'awaiting-review');
    const review = (verdict: string) => handler.handleCommand({
      method: 'POST', path: '/v1/tasks/t1/commands', principal: { kind: 'cli', id: 'cli', scopes: ['local'] }, scopes: ['local'], body: { command: 'review', verdict },
    } as never);
    const pass = await review('pass');
    assert.equal(pass.status, 409);
    assert.equal((pass.body as { error: { code: string } }).error.code, 'empty-diff');
    assert.equal(store.getTask('t1')?.status, 'awaiting-review', 'unchanged');
    const fail = await review('fail');
    assert.equal(fail.status, 200, JSON.stringify(fail.body));
    store.close();
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('one-click-merge: a local human merges ai/integration into main and integrated tasks are approved; remote is refused', { skip: gitMissing }, async () => {
  const root = mkdtempSync(join(tmpdir(), 'devweft-oneclick-'));
  try {
    const repo = join(root, 'repo');
    mkdirSync(repo);
    const g = (...a: string[]) => spawnSync('git', ['-C', repo, '-c', 'user.email=t@example.invalid', '-c', 'user.name=t', ...a], { encoding: 'utf8' });
    g('init', '-q', '-b', 'main');
    g('commit', '-q', '--allow-empty', '-m', 'a');
    g('checkout', '-q', '-b', 'ai/integration');
    writeFileSync(join(repo, 'f.txt'), 'x\n');
    g('add', '.');
    g('commit', '-q', '-m', 'task work');
    const sha = g('rev-parse', 'HEAD').stdout.trim();
    g('checkout', '-q', 'main');
    writeFileSync(join(root, 'config.json'), JSON.stringify({ $schema: 'urn:devweft:schema:config:v1' }));
    const store = openStore(join(root, 'devweft.db'));
    store.addProject({ id: 'p1', repositoryPath: repo, targetBranch: 'main' });
    const handler = new ServeHandler(store, loadConfig({ userFile: join(root, 'config.json') }), 'cli', root, root);
    handler.controllerForDispatch().createTask({ id: 't1', projectId: 'p1', objective: 'o', acceptanceCriteria: 'a' });
    store.updateTaskStatus('t1', 'integrated');
    store.appendEvent({ projectId: 'p1', taskId: 't1', kind: 'integration-recorded', actor: 'cli', payload: { mergeSha: sha } });
    const post = (principal: { kind: string; id: string; scopes: string[] }) => handler.handleCommand({
      method: 'POST', path: '/v1/projects/p1/merge-integration', principal, scopes: principal.scopes, body: {},
    } as never);
    assert.equal((await post({ kind: 'remote', id: 'phone', scopes: ['read', 'approve'] })).status, 403);
    assert.equal(g('rev-parse', 'main').stdout.trim() === sha, false, 'remote changed nothing');
    const res = await post({ kind: 'cli', id: 'cli', scopes: ['local', 'approve'] });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.deepEqual((res.body as { approved: string[] }).approved, ['t1']);
    assert.equal(store.getTask('t1')?.status, 'approved-merge');
    assert.equal(g('rev-parse', 'main').stdout.trim(), sha);
    store.close();
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('one-click-merge: a merged task whose linked change is archived is skipped, not a failed request', { skip: gitMissing }, async () => {
  const root = mkdtempSync(join(tmpdir(), 'devweft-oneclick-skip-'));
  try {
    const repo = join(root, 'repo');
    mkdirSync(repo);
    const g = (...a: string[]) => spawnSync('git', ['-C', repo, '-c', 'user.email=t@example.invalid', '-c', 'user.name=t', ...a], { encoding: 'utf8' });
    g('init', '-q', '-b', 'main');
    g('commit', '-q', '--allow-empty', '-m', 'a');
    g('checkout', '-q', '-b', 'ai/integration');
    writeFileSync(join(repo, 'f.txt'), 'x\n');
    g('add', '.');
    g('commit', '-q', '-m', 'task work');
    const sha = g('rev-parse', 'HEAD').stdout.trim();
    g('checkout', '-q', 'main');
    // The task's linked change is archived: only the archive copy exists.
    mkdirSync(join(repo, 'openspec', 'changes', 'archive', '2026-12-26-demo'), { recursive: true });
    writeFileSync(join(repo, 'openspec', 'changes', 'archive', '2026-12-26-demo', 'tasks.md'), '- [x] M1 t1\n');
    writeFileSync(join(root, 'config.json'), JSON.stringify({ $schema: 'urn:devweft:schema:config:v1' }));
    const store = openStore(join(root, 'devweft.db'));
    store.addProject({ id: 'p1', repositoryPath: repo, targetBranch: 'main' });
    store.insertTask({ id: 't1', projectId: 'p1', title: null, objective: 'o', sourceRequirement: null, scopeIn: null, scopeOut: null, acceptanceCriteria: 'a', expectedTests: null, dependencies: null, selectedSkills: null, status: 'integrated', branch: 'task/t1-t1', baseRef: null, costCeiling: null, attempt: 0, role: 'worker', minContext: null, requireReasoning: null, changeName: 'demo', specItemId: 'M1', agentId: null, model: null });
    const handler = new ServeHandler(store, loadConfig({ userFile: join(root, 'config.json') }), 'cli', root, root);
    store.appendEvent({ projectId: 'p1', taskId: 't1', kind: 'integration-recorded', actor: 'cli', payload: { mergeSha: sha } });
    const res = await handler.handleCommand({
      method: 'POST', path: '/v1/projects/p1/merge-integration', principal: { kind: 'cli', id: 'cli', scopes: ['local', 'approve'] }, scopes: ['local', 'approve'], body: {},
    } as never);
    assert.equal(res.status, 200, JSON.stringify(res.body));
    const body = res.body as { approved: string[]; skipped?: Array<{ taskId: string; reason: string }> };
    assert.deepEqual(body.approved, []);
    assert.equal(body.skipped?.[0]?.taskId, 't1');
    assert.match(body.skipped?.[0]?.reason ?? '', /archived change/);
    assert.equal(commitIsInBranch(repo, sha, 'main'), true, 'the merge still landed');
    assert.equal(store.getTask('t1')?.status, 'integrated');
    store.close();
  } finally {
    try { rmSync(root, { recursive: true, force: true }); } catch { /* Windows may keep the sqlite handle briefly; the OS temp cleaner removes it */ }
  }
});
