import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { openStore } from '../store/index.ts';
import type { Store } from '../store/index.ts';
import { loadConfig } from '../config/index.ts';
import { Platform } from '../platform/index.ts';
import type { DataRoots } from '../platform/index.ts';
import type { Candidate, ModelEntry } from '../models/index.ts';
import { defaultRolesConfig } from '../roles/index.ts';
import type { RolesConfig } from '../roles/index.ts';
import { ServeHandler } from './serve.ts';

// M9-04 (ADR-041 decision 6): when the architect role configures a
// non-empty chain, leadership candidates come from that chain
// (existing leadership module, fenced as today); an empty chain
// keeps ranked automatic succession over the whole pool.

const SCHEMA = 'urn:devweft:schema:config:v1';
const freeEntry: ModelEntry = { cost: { input: 0, output: 0 }, tool_call: true, reasoning: true, limit: { context: 128000 } };

function candidate(model: string, over: Partial<Candidate> = {}): Candidate {
  return {
    provider: 'acme',
    model,
    entry: freeEntry,
    listed: true,
    overlay: { access: 'api-key', trainsOnPrompts: false },
    account: { id: `acct-${model}`, signedIn: true },
    ...over,
  };
}

function architectChain(...chain: string[]): RolesConfig {
  const base = defaultRolesConfig();
  return {
    version: 1,
    assignments: base.assignments.map((a) => (a.role === 'architect' ? { ...a, chain } : a)),
  };
}

interface Fixture {
  dir: string;
  store: Store;
  handler: ServeHandler;
  roots: DataRoots;
}

function setup(roles: RolesConfig): Fixture {
  const dir = mkdtempSync(join(tmpdir(), 'dw-m904lead-'));
  const roots = Platform.paths({ home: dir, env: process.env, cwd: dir });
  mkdirSync(roots.config, { recursive: true });
  mkdirSync(roots.data, { recursive: true });
  writeFileSync(join(roots.config, 'config.json'), JSON.stringify({ $schema: SCHEMA, roles }));
  const store = openStore(join(roots.data, 'devweft.db'));
  const config = loadConfig({ userFile: join(roots.config, 'config.json') });
  const handler = new ServeHandler(store, config, 'cli', roots.data, roots.config);
  return { dir, store, handler, roots };
}

function close(f: Fixture) {
  f.store.close();
  rmSync(f.dir, { recursive: true, force: true });
}

function configureLeadership(store: Store): void {
  store.setLeadershipConfig({ projectId: 'p1', candidateIds: null, minHoldMs: 1, leaseTtlMs: 60000 });
}

test('architect chain bounds the leadership pool: non-chain candidate never leads', () => {
  const roles = architectChain('acme/chain-one');
  const f = setup(roles);
  try {
    configureLeadership(f.store);
    const pool = [candidate('free-one'), candidate('chain-one')];
    f.handler.withCandidates(pool);
    f.handler.registerProject('p1');
    f.handler.tick();
    const lease = f.store.currentLeadershipLease('p1');
    assert.ok(lease, 'leadership lease acquired');
    assert.equal(lease?.holder, 'acme/chain-one/acct-chain-one');
  } finally { close(f); }
});

test('architect chain with no eligible member records vacancy, non-chain never promoted', () => {
  const roles = architectChain('acme/paused-one');
  const f = setup(roles);
  try {
    configureLeadership(f.store);
    const now = Date.now();
    const pool = [
      candidate('paused-one', { account: { id: 'acct-paused-one', signedIn: true, pausedUntil: now + 3_600_000 } }),
      candidate('free-one'),
    ];
    f.handler.withCandidates(pool);
    f.handler.registerProject('p1');
    f.handler.tick();
    const lease = f.store.currentLeadershipLease('p1');
    assert.equal(lease?.holder ?? null, null, 'vacant: the non-chain candidate is never promoted');
    const vacant = f.store.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'leadership.vacant');
    assert.equal(vacant.length, 1, 'vacancy recorded once');
  } finally { close(f); }
});

test('empty architect chain keeps ranked automatic succession over the pool', () => {
  const f = setup(defaultRolesConfig());
  try {
    configureLeadership(f.store);
    const pool = [candidate('free-one'), candidate('chain-one')];
    f.handler.withCandidates(pool);
    f.handler.registerProject('p1');
    f.handler.tick();
    const lease = f.store.currentLeadershipLease('p1');
    assert.ok(lease, 'a leader is elected from the pool');
    assert.ok(lease?.holder !== null);
  } finally { close(f); }
});
