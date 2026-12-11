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

// M9-04 (ADR-041 decision 6; M8-05): when the coder role chain is set
// and has no eligible member, scheduling emits exactly one
// `no-eligible-candidate` event naming the role per blocked state —
// never one per tick with an unchanged payload; a reasons change
// emits a fresh one.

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

function coderChain(...chain: string[]): RolesConfig {
  const base = defaultRolesConfig();
  return {
    version: 1,
    assignments: base.assignments.map((a) => (a.role === 'coder' ? { ...a, chain } : a)),
  };
}

interface Fixture {
  dir: string;
  store: Store;
  handler: ServeHandler;
  roots: DataRoots;
}

function setup(roles: RolesConfig): Fixture {
  const dir = mkdtempSync(join(tmpdir(), 'dw-m904blk-'));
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

function namedBlockingEvents(store: Store) {
  return store.listEvents({ projectId: 'p1' }).filter((e) => {
    if (e.kind !== 'no-eligible-candidate') return false;
    const payload = e.payload as { role?: unknown };
    return payload.role === 'coder';
  });
}

test('blocked coder chain emits once naming the role, however often the scheduler ticks', () => {
  const f = setup(coderChain('acme/missing-0'));
  try {
    f.handler.withCandidates([candidate('free-one')]);
    f.handler.registerProject('p1');
    f.handler.controllerForDispatch().createTask({ id: 't1', projectId: 'p1', objective: 'Build', acceptanceCriteria: 'Pass' });

    f.handler.tick();
    f.handler.tick();
    f.handler.tick();

    const named = namedBlockingEvents(f.store);
    assert.equal(named.length, 1, 'exactly one role-naming event for the blocked state');
    const payload = named[0]?.payload as { reasons?: string[]; candidateCount?: number; role?: string };
    assert.equal(payload.role, 'coder');
    assert.ok(Array.isArray(payload.reasons) && payload.reasons.length > 0, 'reasons reported');

    // The task stays unleased: the chain member may not be bypassed.
    assert.equal(f.store.currentLease('t1'), null);
  } finally { close(f); }
});

test('changed blocked reasons emit a fresh role-naming event', () => {
  const f = setup(coderChain('acme/paused-one'));
  try {
    const now = Date.now();
    f.handler.withCandidates([
      candidate('paused-one', { account: { id: 'acct-paused-one', signedIn: true, pausedUntil: now + 3_600_000 } }),
      candidate('free-one'),
    ]);
    f.handler.registerProject('p1');
    f.handler.controllerForDispatch().createTask({ id: 't1', projectId: 'p1', objective: 'Build', acceptanceCriteria: 'Pass' });

    f.handler.tick();
    f.handler.tick();
    assert.equal(namedBlockingEvents(f.store).length, 1);

    // The pool changes so the chain member's reasons change: no longer
    // limit-paused, now signed out (still ineligible, different reason).
    f.handler.withCandidates([
      candidate('paused-one', {
        account: { id: 'acct-paused-one', signedIn: false },
      }),
      candidate('free-one'),
    ]);
    f.handler.tick();

    const named = namedBlockingEvents(f.store);
    assert.equal(named.length, 2, 'a fresh event for the new blocked state');
    const first = named[0]?.payload as { reasons?: string[] };
    const second = named[1]?.payload as { reasons?: string[] };
    assert.ok((first.reasons ?? []).includes('limit-paused'), `first reasons: ${JSON.stringify(first.reasons)}`);
    assert.ok((second.reasons ?? []).includes('signed-out'), `second reasons: ${JSON.stringify(second.reasons)}`);
  } finally { close(f); }
});
