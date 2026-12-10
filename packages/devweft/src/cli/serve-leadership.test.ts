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
import type { Candidate } from '../models/index.ts';
import { ServeHandler } from './serve.ts';

// M2-08b (tasks 2.1): serve passes leadership options to the controller —
// architect candidates from the handler's current candidate list with live
// account state joined from the store, and a rank()-based successor order.
// These tests use the store's own clock-independent paths: candidates carry
// account ids bound to stored accounts, and a limit pause recorded through
// the accounts store must become visible to leadership eligibility.

interface Fixture {
  home: string;
  roots: DataRoots;
  store: Store;
  handler: ServeHandler;
}

// Real-clock timestamps: the handler's controller runs on Date.now(), so
// a frozen historical clock would make the pause read as already expired.
const NOW0 = Date.now();

function setup(candidates: Candidate[]): Fixture {
  const home = mkdtempSync(join(tmpdir(), 'devweft-serve-leadership-'));
  const roots = Platform.paths({ home, env: {}, cwd: home });
  Platform.ensureRoots(roots);
  writeFileSync(join(roots.config, 'config.json'), '{"$schema":"urn:devweft:schema:config:v1"}\n', 'utf8');
  const store = openStore(join(roots.data, 'devweft.db'));
  const config = loadConfig({ userFile: join(roots.config, 'config.json') });
  const handler = new ServeHandler(store, config, 'cli', roots.data).withCandidates(candidates);
  return { home, roots, store, handler };
}

function teardown(f: Fixture): void {
  f.store.close();
  rmSync(f.home, { recursive: true, force: true });
}

function architect(provider: string, model: string, accountId: string, over: Partial<Candidate> = {}): Candidate {
  return {
    provider,
    model,
    entry: { cost: { input: 0, output: 0 }, tool_call: true, reasoning: true, limit: { context: 128000 } },
    listed: true,
    overlay: { access: 'local', trainsOnPrompts: false },
    account: { id: accountId, signedIn: true },
    ...over,
  };
}

function bindAccount(store: Store, id: string, provider: string): void {
  store.upsertAccount({ id, provider });
  store.setSignedIn(id, true, NOW0);
}

test('limit pause hands leadership to the ranked deputy (scenario: Limit pause hands leadership to the ranked deputy)', () => {
  // Two eligible architects on the same provider/model with different
  // accounts. The handler's candidate list orders acct-2 first, but the
  // ranked deputy is picked by rank(): equal entries tie-break by
  // candidate (account) id, so acct-1 wins — proving succession follows
  // ranking, not list order.
  const f = setup([
    architect('acme', 'arch', 'acct-2'),
    architect('acme', 'arch', 'acct-1'),
  ]);
  try {
    const { store, handler } = f;
    bindAccount(store, 'acct-1', 'acme');
    bindAccount(store, 'acct-2', 'acme');
    store.setLeadershipConfig({ projectId: 'p1', candidateIds: null, minHoldMs: 300_000, leaseTtlMs: 600_000 });
    handler.registerProject('p1');

    // Automatic mode acquires a leader at construction/registration; the
    // ranked top is acct-1 (deterministic tie-break), token 1.
    const lease0 = store.currentLeadershipLease('p1');
    assert.equal(lease0?.holder, 'acme/arch/acct-1', JSON.stringify(lease0));
    assert.equal(lease0?.token, 1);

    // Simulate architect quota exhaustion: pause the leader's account in
    // the accounts store, then tick. The store-joined candidate must now
    // read limit-paused, and leadership transfers to the deputy.
    store.setLimitPause({ accountId: 'acct-1', pausedUntil: NOW0 + 3_600_000, resetSource: 'official-store' });
    handler.tick();

    const lease = store.currentLeadershipLease('p1');
    assert.equal(lease?.holder, 'acme/arch/acct-2');
    assert.equal(lease?.token, 2);
    const transferred = store.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'leadership.transferred');
    assert.equal(transferred.length, 1, JSON.stringify(store.listEvents({ projectId: 'p1' })));
    const payload = transferred[0]?.payload as { fromHolder?: string; toHolder?: string; reason?: unknown };
    assert.equal(payload.fromHolder, 'acme/arch/acct-1');
    assert.equal(payload.toHolder, 'acme/arch/acct-2');
    assert.ok(Array.isArray(payload.reason) && payload.reason.includes('limit-paused'), JSON.stringify(payload));
  } finally {
    teardown(f);
  }
});

test('no eligible architect leaves leadership vacant (scenario: No eligible architect records vacancy)', async () => {
  const f = setup([architect('acme', 'arch', 'acct-1')]);
  try {
    const { store, handler } = f;
    bindAccount(store, 'acct-1', 'acme');
    store.setLimitPause({ accountId: 'acct-1', pausedUntil: NOW0 + 3_600_000, resetSource: 'official-store' });
    store.setLeadershipConfig({ projectId: 'p1', candidateIds: null, minHoldMs: 300_000, leaseTtlMs: 600_000 });
    handler.registerProject('p1');
    handler.tick();

    const lease = store.currentLeadershipLease('p1');
    assert.equal(lease?.holder, null);
    const vacant = store.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'leadership.vacant');
    assert.equal(vacant.length, 1, JSON.stringify(store.listEvents({ projectId: 'p1' })));
    const payload = vacant[0]?.payload as { reasons?: Record<string, string[]> };
    assert.deepEqual(payload.reasons?.['acme/arch/acct-1'], ['limit-paused']);

    // Ready work continues: a task planned now still promotes.
    const created = await handler.handleCommand({
      method: 'POST',
      path: '/v1/tasks',
      principal: { kind: 'cli', id: 'cli', scopes: ['local'] },
      scopes: ['local'],
      body: { projectId: 'p1', id: 't1', objective: 'Build the thing', acceptanceCriteria: 'Tests pass' },
    });
    assert.equal(created.status, 201, JSON.stringify(created));
    handler.tick();
    // The tick promotes and — an eligible candidate being present — leases.
    assert.ok(['ready', 'leased'].includes(store.getTask('t1')?.status ?? ''), store.getTask('t1')?.status);

    // A second tick records no duplicate vacancy.
    handler.tick();
    assert.equal(store.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'leadership.vacant').length, 1);
  } finally {
    teardown(f);
  }
});

test('a project without leadership configuration is never gated or reconciled (scenario: Unconfigured project keeps M1 behaviour)', () => {
  const f = setup([architect('acme', 'arch', 'acct-1')]);
  try {
    const { store, handler } = f;
    handler.registerProject('p1');
    handler.tick();
    handler.tick();
    assert.equal(store.currentLeadershipLease('p1'), null);
    assert.deepEqual(store.listEvents({ projectId: 'p1' }).filter((e) => e.kind.startsWith('leadership.')), []);
  } finally {
    teardown(f);
  }
});
