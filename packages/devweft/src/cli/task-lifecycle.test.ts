// Task lifecycle CLI subcommands (cli-task-lifecycle-subcommands).
// Deterministic tests: each subcommand posts `{ command: ... }` to
// `POST /v1/tasks/:id/commands` through an injected fake loopback client
// (never the store), covering the 200 path, 409 refusal naming current
// state, JSON output, `request-changes` note required (exit 2), edit
// cycle error surface, and unreachable controller exit 4.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { DataRoots } from '../platform/index.ts';
import { Platform } from '../platform/index.ts';
import type { ClientOutcome } from './client.ts';
import type { CliIo } from './index.ts';
import { runTaskCommand } from './index.ts';

interface Capture {
  out: string[];
  err: string[];
  io: CliIo;
}

function captureIo(cwd: string): Capture {
  const out: string[] = [];
  const err: string[] = [];
  const io: CliIo = {
    stdout: (s: string) => { out.push(s); },
    stderr: (s: string) => { err.push(s); },
    cwd,
    env: {},
    prompt: async () => '',
  };
  return { out, err, io };
}

interface FakeClient {
  calls: string[];
  request: <T>(method: string, path: string, body?: unknown) => Promise<ClientOutcome<T>>;
}

function makeFakeClient(outcomes: Record<string, ClientOutcome<unknown>> = {}): FakeClient {
  const calls: string[] = [];
  const client: FakeClient = {
    calls,
    request: async <T>(method: string, path: string, body?: unknown): Promise<ClientOutcome<T>> => {
      calls.push(`${method} ${path} ${JSON.stringify(body ?? {})}`);
      const key = `${method} ${path}`;
      const outcome = outcomes[key];
      if (outcome !== undefined) return outcome as ClientOutcome<T>;
      return { ok: false, exitCode: 1, message: `unexpected ${method} ${path}` };
    },
  };
  return client;
}

async function setupRoots(): Promise<DataRoots> {
  const home = mkdtempSync(join(tmpdir(), 'devweft-task-lifecycle-'));
  const roots = Platform.paths({ home, env: {}, cwd: home });
  Platform.ensureRoots(roots);
  writeFileSync(join(roots.config, 'config.json'), '{"$schema":"urn:devweft:schema:config:v1"}\n', 'utf8');
  return roots;
}

const baseTask = { id: 't1', projectId: 'p1', status: 'draft', branch: 'task/t1-slug', attempt: 0 };

// --- cancel ---

test('task cancel: 200 path prints updated status and exits 0', async () => {
  const roots = await setupRoots();
  const client = makeFakeClient({
    'POST /v1/tasks/t1/commands': {
      ok: true,
      value: { task: { ...baseTask, status: 'cancelled' } },
    },
  });
  const cap = captureIo(roots.config);
  const code = await runTaskCommand(
    { roots, args: ['cancel', 't1', '--reason', 'no longer needed'], json: false, client },
    cap.io,
  );
  assert.equal(code, 0);
  assert.match(cap.out.join(''), /cancelled/);
  assert.ok(client.calls.some((c) => c.includes('POST /v1/tasks/t1/commands') && c.includes('"command":"cancel"') && c.includes('"reason":"no longer needed"')));
});

test('task cancel: 409 refusal names current state and exits 1', async () => {
  const roots = await setupRoots();
  const client = makeFakeClient({
    'POST /v1/tasks/t1/commands': {
      ok: false,
      exitCode: 1,
      message: 'illegal-transition: cannot cancel a terminal task in state cancelled',
    },
  });
  const cap = captureIo(roots.config);
  const code = await runTaskCommand(
    { roots, args: ['cancel', 't1'], json: false, client },
    cap.io,
  );
  assert.equal(code, 1);
  assert.match(cap.err.join(''), /illegal-transition/);
  assert.match(cap.err.join(''), /cancelled/);
});

// --- hold ---

test('task hold: 200 path prints blocked status and exits 0', async () => {
  const roots = await setupRoots();
  const client = makeFakeClient({
    'POST /v1/tasks/t1/commands': {
      ok: true,
      value: { task: { ...baseTask, status: 'blocked' } },
    },
  });
  const cap = captureIo(roots.config);
  const code = await runTaskCommand(
    { roots, args: ['hold', 't1', '--reason', 'awaiting decision'], json: false, client },
    cap.io,
  );
  assert.equal(code, 0);
  assert.match(cap.out.join(''), /blocked/);
  assert.ok(client.calls.some((c) => c.includes('"command":"hold"') && c.includes('"reason":"awaiting decision"')));
});

test('task hold: 409 refusal names current state and exits 1', async () => {
  const roots = await setupRoots();
  const client = makeFakeClient({
    'POST /v1/tasks/t1/commands': {
      ok: false,
      exitCode: 1,
      message: 'illegal-transition: cannot hold a task in state cancelled',
    },
  });
  const cap = captureIo(roots.config);
  const code = await runTaskCommand(
    { roots, args: ['hold', 't1'], json: false, client },
    cap.io,
  );
  assert.equal(code, 1);
  assert.match(cap.err.join(''), /illegal-transition/);
  assert.match(cap.err.join(''), /cancelled/);
});

// --- release-hold ---

test('task release-hold: 200 path prints ready status and exits 0', async () => {
  const roots = await setupRoots();
  const client = makeFakeClient({
    'POST /v1/tasks/t1/commands': {
      ok: true,
      value: { task: { ...baseTask, status: 'ready' } },
    },
  });
  const cap = captureIo(roots.config);
  const code = await runTaskCommand(
    { roots, args: ['release-hold', 't1'], json: false, client },
    cap.io,
  );
  assert.equal(code, 0);
  assert.match(cap.out.join(''), /ready/);
  assert.ok(client.calls.some((c) => c.includes('"command":"release-hold"')));
});

// --- hold-draft ---

test('task hold-draft: 200 path keeps draft status and exits 0', async () => {
  const roots = await setupRoots();
  const client = makeFakeClient({
    'POST /v1/tasks/t1/commands': {
      ok: true,
      value: { task: { ...baseTask, status: 'draft' } },
    },
  });
  const cap = captureIo(roots.config);
  const code = await runTaskCommand(
    { roots, args: ['hold-draft', 't1'], json: false, client },
    cap.io,
  );
  assert.equal(code, 0);
  assert.match(cap.out.join(''), /draft/);
  assert.ok(client.calls.some((c) => c.includes('"command":"hold-draft"')));
});

// --- mark-ready ---

test('task mark-ready: 200 path keeps draft status and exits 0', async () => {
  const roots = await setupRoots();
  const client = makeFakeClient({
    'POST /v1/tasks/t1/commands': {
      ok: true,
      value: { task: { ...baseTask, status: 'draft' } },
    },
  });
  const cap = captureIo(roots.config);
  const code = await runTaskCommand(
    { roots, args: ['mark-ready', 't1'], json: false, client },
    cap.io,
  );
  assert.equal(code, 0);
  assert.match(cap.out.join(''), /draft/);
  assert.ok(client.calls.some((c) => c.includes('"command":"mark-ready"')));
});

// --- pause ---

test('task pause: 200 path prints checkpointed status and exits 0', async () => {
  const roots = await setupRoots();
  const client = makeFakeClient({
    'POST /v1/tasks/t1/commands': {
      ok: true,
      value: { task: { ...baseTask, status: 'checkpointed' } },
    },
  });
  const cap = captureIo(roots.config);
  const code = await runTaskCommand(
    { roots, args: ['pause', 't1'], json: false, client },
    cap.io,
  );
  assert.equal(code, 0);
  assert.match(cap.out.join(''), /checkpointed/);
  assert.ok(client.calls.some((c) => c.includes('"command":"pause"')));
});

// --- retry ---

test('task retry: 200 path prints follow-up id and exits 0', async () => {
  const roots = await setupRoots();
  const client = makeFakeClient({
    'POST /v1/tasks/t1/commands': {
      ok: true,
      value: { task: { id: 't1-r1', projectId: 'p1', status: 'draft', attempt: 1 }, retryOf: 't1' },
    },
  });
  const cap = captureIo(roots.config);
  const code = await runTaskCommand(
    { roots, args: ['retry', 't1'], json: false, client },
    cap.io,
  );
  assert.equal(code, 0);
  assert.match(cap.out.join(''), /t1-r1/);
  assert.ok(client.calls.some((c) => c.includes('"command":"retry"')));
});

// --- request-changes ---

test('task request-changes: 200 path prints rejected + follow-up and exits 0', async () => {
  const roots = await setupRoots();
  const client = makeFakeClient({
    'POST /v1/tasks/t1/commands': {
      ok: true,
      value: {
        task: { ...baseTask, status: 'rejected' },
        followUp: { id: 't1-r1', projectId: 'p1', status: 'draft' },
      },
    },
  });
  const cap = captureIo(roots.config);
  const code = await runTaskCommand(
    { roots, args: ['request-changes', 't1', '--note', 'fix the acceptance criteria'], json: false, client },
    cap.io,
  );
  assert.equal(code, 0);
  assert.match(cap.out.join(''), /rejected/);
  assert.match(cap.out.join(''), /t1-r1/);
  assert.ok(client.calls.some((c) => c.includes('"command":"request-changes"') && c.includes('"note":"fix the acceptance criteria"')));
});

test('task request-changes: missing note is a usage error exit 2', async () => {
  const roots = await setupRoots();
  const client = makeFakeClient();
  const cap = captureIo(roots.config);
  const code = await runTaskCommand(
    { roots, args: ['request-changes', 't1'], json: false, client },
    cap.io,
  );
  assert.equal(code, 2);
});

test('task request-changes: empty note is a usage error exit 2', async () => {
  const roots = await setupRoots();
  const client = makeFakeClient();
  const cap = captureIo(roots.config);
  const code = await runTaskCommand(
    { roots, args: ['request-changes', 't1', '--note', '   '], json: false, client },
    cap.io,
  );
  assert.equal(code, 2);
});

// --- edit ---

test('task edit: 200 path prints updated task and exits 0', async () => {
  const roots = await setupRoots();
  const client = makeFakeClient({
    'POST /v1/tasks/t1/commands': {
      ok: true,
      value: { task: { ...baseTask, status: 'draft', title: 'New title' } },
    },
  });
  const cap = captureIo(roots.config);
  const code = await runTaskCommand(
    {
      roots,
      args: ['edit', 't1', '--title', 'New title', '--objective', 'O', '--acceptance', 'A', '--depends-on', 't0', '--role', 'coder'],
      json: false,
      client,
    },
    cap.io,
  );
  assert.equal(code, 0);
  assert.match(cap.out.join(''), /draft/);
  assert.ok(client.calls.some((c) => c.includes('"command":"edit"') && c.includes('"title":"New title"')));
  // The server only accepts an array; a bare string was silently dropped.
  assert.ok(client.calls.some((c) => c.includes('"dependsOn":["t0"]')), `dependsOn sent as an array: ${client.calls.join(' | ')}`);
});

test('task edit: server cycle error is surfaced verbatim and exits 1', async () => {
  const roots = await setupRoots();
  const client = makeFakeClient({
    'POST /v1/tasks/t1/commands': {
      ok: false,
      exitCode: 1,
      message: 'transition-refused: edit would create a dependency cycle t1 → t0 → t1',
    },
  });
  const cap = captureIo(roots.config);
  const code = await runTaskCommand(
    { roots, args: ['edit', 't1', '--depends-on', 't0'], json: false, client },
    cap.io,
  );
  assert.equal(code, 1);
  assert.match(cap.err.join(''), /transition-refused/);
  assert.match(cap.err.join(''), /cycle/);
});

// --- delete ---

test('task delete: 200 path prints deleted and exits 0', async () => {
  const roots = await setupRoots();
  const client = makeFakeClient({
    'POST /v1/tasks/t1/commands': {
      ok: true,
      value: { taskId: 't1', deleted: true },
    },
  });
  const cap = captureIo(roots.config);
  const code = await runTaskCommand(
    { roots, args: ['delete', 't1'], json: false, client },
    cap.io,
  );
  assert.equal(code, 0);
  assert.match(cap.out.join(''), /deleted/);
  assert.match(cap.out.join(''), /t1/);
  assert.ok(client.calls.some((c) => c.includes('"command":"delete"')));
});

// --- JSON output ---

test('task cancel --json emits one JSON object per line and exits 0', async () => {
  const roots = await setupRoots();
  const client = makeFakeClient({
    'POST /v1/tasks/t1/commands': {
      ok: true,
      value: { task: { ...baseTask, status: 'cancelled' } },
    },
  });
  const cap = captureIo(roots.config);
  const code = await runTaskCommand(
    { roots, args: ['cancel', 't1', '--reason', 'no longer needed'], json: true, client },
    cap.io,
  );
  assert.equal(code, 0);
  const lines = cap.out.join('').trim().split('\n').filter(Boolean);
  assert.equal(lines.length, 1);
  const parsed = JSON.parse(lines[0]!);
  assert.equal(parsed.task.status, 'cancelled');
});

// --- 403 read-scope principal ---

test('task cancel: 403 insufficient scope exits 3', async () => {
  const roots = await setupRoots();
  const client = makeFakeClient({
    'POST /v1/tasks/t1/commands': {
      ok: false,
      exitCode: 3,
      message: 'insufficient-scope: read-only principal may not issue lifecycle commands',
    },
  });
  const cap = captureIo(roots.config);
  const code = await runTaskCommand(
    { roots, args: ['cancel', 't1'], json: false, client },
    cap.io,
  );
  assert.equal(code, 3);
  assert.match(cap.err.join(''), /insufficient-scope/);
});

// --- unreachable controller exit 4 ---

test('task cancel: unreachable controller exits 4', async () => {
  const roots = await setupRoots();
  // No livedata.json → connect() reports controller unreachable (exit 4).
  const cap = captureIo(roots.config);
  const code = await runTaskCommand(
    { roots, args: ['cancel', 't1'], json: false },
    cap.io,
  );
  assert.equal(code, 4);
  assert.match(cap.err.join(''), /controller unreachable/);
});

// --- ORC-16: diff + integrate ---

test('ORC-16: task diff prints the branch diff; task integrate prints the merge sha', async () => {
  const roots = await setupRoots();
  const client = makeFakeClient({
    'GET /v1/tasks/t1/diff': { ok: true, value: { taskId: 't1', diff: 'diff --git a/x b/x\n+hi\n', source: 'git' } },
    'POST /v1/tasks/t1/commands': { ok: true, value: { task: { ...baseTask, status: 'integrated' }, mergeSha: 'abc1234' } },
  });
  const d = captureIo(roots.config);
  assert.equal(await runTaskCommand({ roots, args: ['diff', 't1'], json: false, client }, d.io), 0);
  assert.equal(d.out.join(''), 'diff --git a/x b/x\n+hi\n');
  const i = captureIo(roots.config);
  assert.equal(await runTaskCommand({ roots, args: ['integrate', 't1'], json: false, client }, i.io), 0);
  assert.match(i.out.join(''), /integrated/);
  assert.match(i.out.join(''), /merged into ai\/integration at abc1234/);
  assert.ok(client.calls.some((c) => c.includes('"command":"integrate"')));
});

test('task review reports automatic integration in text and json', async () => {
  const roots = await setupRoots();
  const run = async (autoIntegration: object, json = false) => {
    const client = makeFakeClient({
      'GET /v1/tasks/t1': { ok: true, value: baseTask },
      'POST /v1/tasks/t1/commands': { ok: true, value: { task: baseTask, autoIntegration } },
    });
    const cap = captureIo(roots.config);
    assert.equal(await runTaskCommand({ roots, args: ['review', 't1', '--verdict', 'pass'], json, client }, cap.io), 0);
    return cap.out.join('');
  };
  const done = { status: 'integrated', mergeSha: 'abcdef0123456789' };
  assert.match(await run(done), /ai\/integration \(abcdef01\)/);
  assert.match(await run({ status: 'refused', message: 'conflict here' }), /Review passed, but integration did not happen: conflict here\n.*devweft task integrate t1/);
  assert.deepEqual(JSON.parse(await run(done, true)).autoIntegration, done);
});

test('task diff --pinned, review --sha and undo-integration', async () => {
  const roots = await setupRoots();
  const client = makeFakeClient({
    'GET /v1/tasks/t1': { ok: true, value: baseTask },
    'GET /v1/tasks/t1/diff?pinned=1': { ok: true, value: { taskId: 't1', diff: '+x\n', source: 'git', headSha: 'abc123' } },
    'POST /v1/tasks/t1/commands': { ok: true, value: { task: baseTask } },
    'POST /v1/tasks/t1/undo-integration': { ok: true, value: { task: { ...baseTask, status: 'rejected' }, revertSha: 'def456' } },
  });
  const cap = captureIo(roots.config);
  const run = (...args: string[]) => runTaskCommand({ roots, args, json: false, client }, cap.io);
  assert.equal(await run('undo-integration', 't1'), 2);
  assert.equal(client.calls.length, 0);
  assert.equal(await run('diff', 't1', '--pinned'), 0);
  assert.match(cap.out.join(''), /sha abc123/);
  assert.equal(await run('review', 't1', '--verdict', 'pass', '--sha', 'abc123'), 0);
  assert.match(client.calls.at(-1)!, /"headSha":"abc123"/);
  assert.equal(await run('undo-integration', 't1', '--reason', 'why'), 0);
  assert.match(cap.out.join(''), /t1  rejected  reverted in def456/);
  assert.notEqual(await run('undo-integration', 't9', '--reason', 'why'), 0);
  assert.match(cap.err.join(''), /unexpected POST/);
});
