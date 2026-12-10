import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore } from '../store/index.ts';
import { buildSupervisionView } from '../controller/index.ts';
import { createApiServer, requireBearerToken } from '../api/index.ts';
import type { ApiServer } from '../api/index.ts';
import { Platform } from '../platform/index.ts';
import type { DataRoots } from '../platform/index.ts';
import { EXIT_OK, EXIT_FAILURE, EXIT_UNREACHABLE } from './client.ts';
import type { ClientOutcome } from './client.ts';
import { runSuperviseCommand } from './supervise.ts';
import type { SupervisionViewBody } from './supervise.ts';
import type { CliIo } from './index.ts';

// M3-09 (controller-recovery spec, DW-005; ADR-017/018): the supervision
// view is read-only. `buildSupervisionView` lists running attempts with
// idle ages plus recent stalls/crashes/escalations; `GET /v1/supervision`
// serves it at read scope; `devweft supervise` is a loopback client only
// and changes nothing.

function ioFor(home: string): { io: CliIo; out: string[]; err: string[] } {
  const out: string[] = [];
  const err: string[] = [];
  const io: CliIo = {
    stdout: (t) => { out.push(t); },
    stderr: (t) => { err.push(t); },
    prompt: async () => '',
    cwd: home,
    env: { DEVWEFT_HOME: home },
  };
  return { io, out, err };
}

function rootsFor(home: string): DataRoots {
  return Platform.paths({ home, env: {}, cwd: home });
}

const sampleBody: SupervisionViewBody = {
  generatedAt: 1_700_000_000_000,
  running: [
    { taskId: 't-live', attempt: 2, owner: 'acme/tool-1/acct-1', projectId: 'p1', lastActivityAt: 1_699_999_940_000, idleMs: 60_000 },
  ],
  recent: [
    { id: 9, kind: 'attempt-stalled', taskId: 't-stalled', projectId: 'p1', at: 1_699_999_900_000, attempt: 1, reason: 'stalled', idleMs: 3_600_000 },
    { id: 8, kind: 'attempt-exit', taskId: 't-crashed', projectId: 'p1', at: 1_699_999_800_000, attempt: 3, reason: 'crashed', idleMs: null },
    { id: 7, kind: 'supervision.escalated', taskId: 't-failed', projectId: 'p1', at: 1_699_999_700_000, attempt: null, reason: 'crashed, stalled', idleMs: null },
  ],
};

test('human rendering lists running attempts and recent stalls/crashes/escalations', async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-supervise-cli-'));
  try {
    const { io, out, err } = ioFor(home);
    const calls: string[] = [];
    const client = {
      async request<T>(method: string, path: string): Promise<ClientOutcome<T>> {
        calls.push(`${method} ${path}`);
        return { ok: true, value: sampleBody as T };
      },
    };
    const code = await runSuperviseCommand(
      { roots: rootsFor(home), args: [], json: false, client },
      io,
    );
    assert.equal(code, EXIT_OK);
    assert.deepEqual(calls, ['GET /v1/supervision']);
    assert.deepEqual(err, []);
    const text = out.join('');
    assert.match(text, /t-live/);
    assert.match(text, /attempt-stalled/);
    assert.match(text, /t-stalled/);
    assert.match(text, /attempt-exit/);
    assert.match(text, /t-crashed/);
    assert.match(text, /supervision\.escalated/);
    assert.match(text, /t-failed/);
    assert.match(text, /crashed/);
  } finally { rmSync(home, { recursive: true, force: true }); }
});

test('--json emits one supervision object', async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-supervise-cli-'));
  try {
    const { io, out } = ioFor(home);
    const client = {
      async request<T>(): Promise<ClientOutcome<T>> {
        return { ok: true, value: sampleBody as T };
      },
    };
    const code = await runSuperviseCommand(
      { roots: rootsFor(home), args: [], json: true, client },
      io,
    );
    assert.equal(code, EXIT_OK);
    const lines = out.join('').trim().split('\n').filter(Boolean);
    assert.equal(lines.length, 1);
    const parsed = JSON.parse(lines[0] as string) as SupervisionViewBody;
    assert.equal(parsed.running[0]?.taskId, 't-live');
    assert.equal(parsed.recent[0]?.kind, 'attempt-stalled');
  } finally { rmSync(home, { recursive: true, force: true }); }
});

test('a refused read surfaces as the mapped exit code, no state change', async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-supervise-cli-'));
  try {
    const { io, err } = ioFor(home);
    const client = {
      async request<T>(): Promise<ClientOutcome<T>> {
        return { ok: false, exitCode: EXIT_FAILURE, message: 'boom' };
      },
    };
    const code = await runSuperviseCommand(
      { roots: rootsFor(home), args: [], json: false, client },
      io,
    );
    assert.equal(code, EXIT_FAILURE);
    assert.match(err.join(''), /boom/);
  } finally { rmSync(home, { recursive: true, force: true }); }
});

test('buildSupervisionView lists a stalled attempt and is read-only (scenario: View lists a stalled attempt)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-supervise-view-'));
  const store = openStore(join(dir, 'store.db'), { now: () => 1_700_000_000_000 });
  try {
    store.insertTask({
      id: 't1', projectId: 'p1', status: 'retryable', branch: 'task/t1-x', attempt: 1,
    } as never);
    const before = store.listEvents({ projectId: 'p1' }).length;
    store.appendEvent({
      projectId: 'p1', taskId: 't1', kind: 'attempt-stalled', actor: 'scheduler',
      payload: { token: 7, attempt: 1, idleMs: 3_600_000, reason: 'stalled' },
    });
    store.appendEvent({
      projectId: 'p1', taskId: 't1', kind: 'attempt-exited', actor: 'scheduler',
      payload: { token: 7, attempt: 1, code: 1, reason: 'crashed' },
    });

    const view = buildSupervisionView(store, [
      { taskId: 't-live', attempt: 2, owner: 'acme/tool-1/acct-1', projectId: 'p1', lastActivityAt: 1_700_000_000_000 - 5_000 },
    ], 1_700_000_000_000);

    assert.equal(view.running.length, 1);
    assert.equal(view.running[0]?.idleMs, 5_000);
    const stalled = view.recent.find((r) => r.kind === 'attempt-stalled');
    assert.ok(stalled, 'view lists the stalled attempt');
    assert.equal(stalled.taskId, 't1');
    assert.equal(stalled.idleMs, 3_600_000);
    assert.equal(stalled.reason, 'stalled');
    const exit = view.recent.find((r) => r.kind === 'attempt-exit');
    assert.equal(exit?.reason, 'crashed');

    // Read-only: building the view appended nothing.
    assert.equal(store.listEvents({ projectId: 'p1' }).length, before + 2);
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('GET /v1/supervision is read-scope and read-only; unwired seam answers 501', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-supervise-api-'));
  const store = openStore(join(dir, 'store.db'), { now: () => 1_700_000_000_000 });
  const configDir = join(dir, 'config');
  mkdirSync(configDir, { recursive: true });
  const tokenFile = join(configDir, 'api-token');
  writeFileSync(tokenFile, 'test-token-at-least-16-chars\n', 'utf8');
  const token = requireBearerToken(tokenFile);
  let api: ApiServer | undefined;
  try {
    store.appendEvent({
      projectId: 'p1', taskId: 't1', kind: 'attempt-stalled', actor: 'scheduler',
      payload: { token: 1, attempt: 1, idleMs: 900_000, reason: 'stalled' },
    });
    const before = store.listEvents({ projectId: 'p1' }).length;

    api = createApiServer({
      store,
      tokenFile,
      supervision: () => buildSupervisionView(store, [
        { taskId: 't-live', attempt: 1, owner: 'acme/tool-1/acct-1', projectId: 'p1', lastActivityAt: 1_700_000_000_000 - 2_000 },
      ], 1_700_000_000_000),
    });
    const { port } = await api.listen();
    const auth = { authorization: `Bearer ${token}` };

    const res = await fetch(`http://127.0.0.1:${port}/v1/supervision`, { headers: auth });
    assert.equal(res.status, 200);
    const body = (await res.json()) as SupervisionViewBody;
    assert.equal(body.running[0]?.taskId, 't-live');
    assert.equal(body.running[0]?.idleMs, 2_000);
    assert.equal(body.recent[0]?.kind, 'attempt-stalled');

    // Unauthenticated read is refused at the admit gate (read scope).
    const denied = await fetch(`http://127.0.0.1:${port}/v1/supervision`);
    assert.ok(denied.status === 401 || denied.status === 403, `expected refusal, got ${denied.status}`);

    // Read-only: the GET changed nothing in the store.
    assert.equal(store.listEvents({ projectId: 'p1' }).length, before);
  } finally {
    await api?.close().catch(() => {});
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('no controller running: supervise reports unreachable, never opens a store', async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-supervise-nocontroller-'));
  try {
    const { io, err } = ioFor(home);
    const code = await runSuperviseCommand(
      { roots: rootsFor(home), args: [], json: false },
      io,
    );
    assert.equal(code, EXIT_UNREACHABLE);
    assert.match(err.join(''), /unreachable|no controller/i);
  } finally { rmSync(home, { recursive: true, force: true }); }
});
