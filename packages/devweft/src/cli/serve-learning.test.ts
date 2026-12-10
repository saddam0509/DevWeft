import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore } from '../store/index.ts';
import type { Store } from '../store/index.ts';
import { loadConfig } from '../config/index.ts';
import { Platform } from '../platform/index.ts';
import type { DataRoots } from '../platform/index.ts';
import type { Candidate, ModelEntry } from '../models/index.ts';
import type { ExplanationModel } from '../learning/index.ts';
import type { Principal } from '../api/index.ts';
import { ServeHandler } from './serve.ts';

// M6-04 (DW-021; ADR-017/021): the serve handler generates explanations only
// through the eligible gated seam, stores them as labelled events, refuses
// non-human principals, and never changes task state. The stub model records
// calls so "no other model is called" is asserted, not assumed.

interface Fixture {
  home: string;
  roots: DataRoots;
  store: Store;
  handler: ServeHandler;
  calls: Array<{ provider: string; model: string; prompt: string }>;
}

const freeEntry: ModelEntry = { cost: { input: 0, output: 0 }, tool_call: true, reasoning: true, limit: { context: 128000 } };

const freeCandidate: Candidate = {
  provider: 'acme',
  model: 'free-1',
  entry: freeEntry,
  listed: true,
  overlay: { access: 'api-key', trainsOnPrompts: false },
  account: { signedIn: true },
};

const cliPrincipal: Principal = { kind: 'cli', id: 'cli-1', scopes: ['read', 'local'] };
const remotePrincipal: Principal = { kind: 'remote', id: 'remote-1', scopes: ['read'] };

function setup(opts: { preset?: string; model?: boolean } = {}): Fixture {
  const home = mkdtempSync(join(tmpdir(), 'devweft-serve-learning-'));
  const roots = Platform.paths({ home, env: {}, cwd: home });
  Platform.ensureRoots(roots);
  const preset = opts.preset ?? 'student';
  writeFileSync(
    join(roots.config, 'config.json'),
    JSON.stringify({ $schema: 'urn:devweft:schema:config:v1', preset }),
    'utf8',
  );
  const store = openStore(join(roots.data, 'devweft.db'));
  const config = loadConfig({ userFile: join(roots.config, 'config.json') });
  const calls: Array<{ provider: string; model: string; prompt: string }> = [];
  const model: ExplanationModel = {
    async generate(input) {
      calls.push(input);
      return 'Adds helper().';
    },
  };
  const handler = new ServeHandler(store, config, 'cli', roots.data, roots.config, {
    ...(opts.model === false ? {} : { explanationModel: model }),
  }).withCandidates([freeCandidate]);
  handler.registerProject('p1');
  return { home, roots, store, handler, calls };
}

function teardown(f: Fixture): void {
  f.store.close();
  rmSync(f.home, { recursive: true, force: true });
}

function seedCompletedTask(store: Store, opts: { evidenceRef?: string | null } = {}): void {
  store.insertTask({ id: 't1', projectId: 'p1', status: 'completed' });
  const lease = store.acquireLease({ taskId: 't1', owner: 'worker', ttlMs: 60_000 });
  store.saveCheckpoint({
    taskId: 't1',
    owner: 'worker',
    token: lease!.token, // acquired on a fresh store
    attempt: 1,
    state: { progress: 'done' },
    evidenceRef: opts.evidenceRef === undefined ? 'checkpoint:1' : opts.evidenceRef,
  });
}

const explainRequest = (principal: Principal, body: Record<string, unknown> = { projectId: 'p1', diff: '+code' }) => ({
  method: 'POST' as const,
  path: '/v1/learning/tasks/t1/explain',
  principal,
  scopes: principal.scopes,
  body,
});

test('explanation is stored as a labelled event linked to task and diff', async () => {
  const f = setup();
  try {
    seedCompletedTask(f.store);
    const before = f.store.listTasks('p1').find((t) => t.id === 't1')?.status;
    const res = await f.handler.handleCommand(explainRequest(cliPrincipal));
    assert.equal(res.status, 201);
    const body = res.body as Record<string, unknown>;
    assert.equal(body.status, 'generated');
    const explanation = body.explanation as Record<string, unknown>;
    assert.equal(explanation.taskId, 't1');
    assert.equal(explanation.diffRef, 'checkpoint:1');
    assert.equal(explanation.model, 'acme/free-1');
    assert.equal(explanation.label, 'generated');
    assert.equal(f.calls.length, 1, 'exactly one model call, to the eligible model');
    const events = f.store.listEvents({ limit: 100 }).filter((e) => e.kind === 'learning.explanation');
    assert.equal(events.length, 1);
    const payload = events[0]?.payload as Record<string, unknown>;
    assert.equal(payload.taskId, 't1');
    assert.equal(payload.diffRef, 'checkpoint:1');
    assert.equal(payload.label, 'generated');
    void before;
  } finally {
    teardown(f);
  }
});

test('stored explanation never changes task state', async () => {
  const f = setup();
  try {
    seedCompletedTask(f.store);
    const before = f.store.listTasks('p1').find((t) => t.id === 't1')?.status;
    const res = await f.handler.handleCommand(explainRequest(cliPrincipal));
    assert.equal(res.status, 201);
    const after = f.store.listTasks('p1').find((t) => t.id === 't1')?.status;
    assert.equal(after, before);
    assert.equal(after, 'completed');
  } finally {
    teardown(f);
  }
});

test('remote principal is refused and no model is called', async () => {
  const f = setup();
  try {
    seedCompletedTask(f.store);
    const res = await f.handler.handleCommand(explainRequest(remotePrincipal));
    assert.equal(res.status, 403);
    assert.equal(f.calls.length, 0);
    const events = f.store.listEvents({ limit: 100 }).filter((e) => e.kind === 'learning.explanation');
    assert.equal(events.length, 0);
  } finally {
    teardown(f);
  }
});

test('no explanation model wired skips with a reason and stores nothing', async () => {
  const f = setup({ model: false });
  try {
    seedCompletedTask(f.store);
    const res = await f.handler.handleCommand(explainRequest(cliPrincipal));
    assert.equal(res.status, 200);
    const body = res.body as Record<string, unknown>;
    assert.equal(body.status, 'skipped');
    assert.equal(body.reason, 'no-eligible-model');
    const events = f.store.listEvents({ limit: 100 }).filter((e) => e.kind === 'learning.explanation');
    assert.equal(events.length, 0);
  } finally {
    teardown(f);
  }
});

test('task with no diff produces no record', async () => {
  const f = setup();
  try {
    seedCompletedTask(f.store, { evidenceRef: null });
    const res = await f.handler.handleCommand(explainRequest(cliPrincipal));
    assert.equal(res.status, 200);
    const body = res.body as Record<string, unknown>;
    assert.equal(body.status, 'skipped');
    assert.equal(body.reason, 'no-diff');
    assert.equal(f.calls.length, 0);
  } finally {
    teardown(f);
  }
});

test('unknown task is a 404 and a non-completed task is a 409', async () => {
  const f = setup();
  try {
    seedCompletedTask(f.store);
    const missing = await f.handler.handleCommand({
      method: 'POST',
      path: '/v1/learning/tasks/nope/explain',
      principal: cliPrincipal,
      scopes: cliPrincipal.scopes,
      body: { projectId: 'p1', diff: 'd' },
    });
    assert.equal(missing.status, 404);
    // A fresh non-completed task cannot be explained.
    f.store.insertTask({ id: 't2', projectId: 'p1', status: 'planned' });
    const notCompleted = await f.handler.handleCommand({
      method: 'POST',
      path: '/v1/learning/tasks/t2/explain',
      principal: cliPrincipal,
      scopes: cliPrincipal.scopes,
      body: { projectId: 'p1', diff: 'd' },
    });
    assert.equal(notCompleted.status, 409);
    assert.equal(f.calls.length, 0);
  } finally {
    teardown(f);
  }
});
