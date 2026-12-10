import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore } from '../store/index.ts';
import type { Store } from '../store/index.ts';
import { addAccount, recordSignIn, recordLimitPause } from './index.ts';
import { buildQuotaView } from './quota.ts';
import type { QuotaReader } from './quota.ts';

// M2-09 (design decisions 1–4): the quota view joins accounts, the latest
// limit pause and attempt counts (last 24 h) with reader results. Readers
// run controller-side only, each with a timeout; a failure yields unknown.

const NOW = 1_800_000_000_000;
const DAY_MS = 24 * 60 * 60 * 1000;

function freshStore(): { store: Store; dir: string; setClock: (t: number) => void } {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-quota-'));
  let clock = NOW;
  const store = openStore(join(dir, 'devweft.db'), { now: () => clock });
  return { store, dir, setClock: (t) => { clock = t; } };
}

function cleanup(dir: string): void {
  rmSync(dir, { recursive: true, force: true });
}

test('limit-paused account shows its reset (scenario: Limit-paused account shows its reset)', async () => {
  const { store, dir } = freshStore();
  try {
    addAccount(store, { id: 'acct-1', provider: 'acme' });
    recordSignIn(store, 'acct-1', NOW - 3_600_000);
    recordLimitPause(store, 'acct-1', NOW + 7_200_000, 'official-store');

    const view = await buildQuotaView(store, [], NOW);
    assert.equal(view.length, 1);
    assert.deepEqual(view[0], {
      id: 'acct-1',
      provider: 'acme',
      signedIn: true,
      signedInAt: NOW - 3_600_000,
      availability: { state: 'limit-paused', pausedUntil: NOW + 7_200_000, resetSource: 'official-store' },
      attemptsLast24h: 0,
      remaining: { state: 'unknown', reason: 'no-reader' },
    });
  } finally {
    store.close();
    cleanup(dir);
  }
});

test('no reader means unknown, not a guess (scenario: No reader means unknown, not a guess)', async () => {
  const { store, dir } = freshStore();
  try {
    addAccount(store, { id: 'acct-1', provider: 'acme' });

    const view = await buildQuotaView(store, [], NOW);
    assert.equal(view.length, 1);
    // Not a number, not an estimate: the structured unknown state only.
    assert.deepEqual(view[0]?.remaining, { state: 'unknown', reason: 'no-reader' });
    assert.equal(view[0]?.availability.state, 'available');
  } finally {
    store.close();
    cleanup(dir);
  }
});

test('reader figure is shown with source and time (scenario: Reader figure is shown with source and time)', async () => {
  const { store, dir } = freshStore();
  try {
    addAccount(store, { id: 'acct-1', provider: 'acme' });
    const seen: string[] = [];
    const reader: QuotaReader = {
      provider: 'acme',
      name: 'acme-official',
      async read(accountId) {
        seen.push(accountId);
        return { remaining: 42, unit: 'credits', window: 'daily', at: NOW - 5_000 };
      },
    };

    const view = await buildQuotaView(store, [reader], NOW);
    assert.deepEqual(seen, ['acct-1']);
    assert.deepEqual(view[0]?.remaining, {
      state: 'reported',
      remaining: 42,
      unit: 'credits',
      window: 'daily',
      at: NOW - 5_000,
      source: 'acme-official',
    });
  } finally {
    store.close();
    cleanup(dir);
  }
});

test('reader timeout yields unknown with a reason (design decision 1)', async () => {
  const { store, dir } = freshStore();
  try {
    addAccount(store, { id: 'acct-1', provider: 'acme' });
    const reader: QuotaReader = {
      provider: 'acme',
      name: 'stuck-reader',
      read: () => new Promise(() => { /* never settles */ }),
    };

    const view = await buildQuotaView(store, [reader], NOW, { readerTimeoutMs: 20 });
    assert.deepEqual(view[0]?.remaining, {
      state: 'unknown',
      reason: 'reader-timeout',
      detail: 'reader "stuck-reader" did not respond within 20 ms',
    });
  } finally {
    store.close();
    cleanup(dir);
  }
});

test('reader failure, null and malformed figures yield unknown with a reason', async () => {
  const { store, dir } = freshStore();
  try {
    addAccount(store, { id: 'acct-1', provider: 'acme' });
    addAccount(store, { id: 'acct-2', provider: 'beta' });
    addAccount(store, { id: 'acct-3', provider: 'gamma' });
    const readers: QuotaReader[] = [
      {
        provider: 'acme',
        name: 'broken',
        async read() { throw new Error('endpoint down'); },
      },
      {
        provider: 'beta',
        name: 'empty',
        async read() { return null; },
      },
      {
        provider: 'gamma',
        name: 'garbled',
        async read() { return { remaining: 'lots', unit: 'credits', at: NOW } as never; },
      },
    ];

    const view = await buildQuotaView(store, readers, NOW);
    assert.deepEqual(view[0]?.remaining, { state: 'unknown', reason: 'reader-error', detail: 'endpoint down' });
    assert.deepEqual(view[1]?.remaining, { state: 'unknown', reason: 'reader-null' });
    assert.deepEqual(view[2]?.remaining, { state: 'unknown', reason: 'reader-malformed' });
  } finally {
    store.close();
    cleanup(dir);
  }
});

test('a reader for another provider is never consulted for an account', async () => {
  const { store, dir } = freshStore();
  try {
    addAccount(store, { id: 'acct-1', provider: 'acme' });
    let calls = 0;
    const reader: QuotaReader = {
      provider: 'beta',
      name: 'beta-official',
      async read() {
        calls += 1;
        return { remaining: 1, unit: 'credits', at: NOW };
      },
    };

    const view = await buildQuotaView(store, [reader], NOW);
    assert.equal(calls, 0);
    assert.deepEqual(view[0]?.remaining, { state: 'unknown', reason: 'no-reader' });
  } finally {
    store.close();
    cleanup(dir);
  }
});

test('only the first configured reader for a provider is consulted', async () => {
  const { store, dir } = freshStore();
  try {
    addAccount(store, { id: 'acct-1', provider: 'acme' });
    const calls: string[] = [];
    const readers: QuotaReader[] = [
      {
        provider: 'acme',
        name: 'first',
        async read() { calls.push('first'); return null; },
      },
      {
        provider: 'acme',
        name: 'second',
        async read() { calls.push('second'); return { remaining: 9, unit: 'credits', at: NOW }; },
      },
    ];

    const view = await buildQuotaView(store, readers, NOW);
    assert.deepEqual(calls, ['first']);
    assert.deepEqual(view[0]?.remaining, { state: 'unknown', reason: 'reader-null' });
  } finally {
    store.close();
    cleanup(dir);
  }
});

test('attempts in the last 24 hours are counted per provider from attempt events', async () => {
  const { store, dir, setClock } = freshStore();
  try {
    addAccount(store, { id: 'acct-1', provider: 'acme' });
    addAccount(store, { id: 'acct-2', provider: 'beta' });

    setClock(NOW - DAY_MS - 1);
    store.appendEvent({ kind: 'attempt-launched', actor: 'scheduler', payload: { owner: 'acme/m1' } });
    setClock(NOW - DAY_MS);
    store.appendEvent({ kind: 'attempt-launched', actor: 'scheduler', payload: { owner: 'acme/m1' } });
    setClock(NOW - 1_000);
    store.appendEvent({ kind: 'attempt-launched', actor: 'scheduler', payload: { owner: 'acme/m2' } });
    store.appendEvent({ kind: 'attempt-launched', actor: 'scheduler', payload: { provider: 'acme' } });
    store.appendEvent({ kind: 'attempt-launched', actor: 'scheduler', payload: { owner: 'beta/m1' } });
    store.appendEvent({ kind: 'attempt-exited', actor: 'scheduler', payload: { owner: 'acme/m1' } });
    setClock(NOW);

    const view = await buildQuotaView(store, [], NOW);
    // acme: the boundary event (exactly 24 h ago) and the two recent launches;
    // the 24 h + 1 ms event and the exit event are excluded.
    assert.equal(view.find((r) => r.id === 'acct-1')?.attemptsLast24h, 3);
    assert.equal(view.find((r) => r.id === 'acct-2')?.attemptsLast24h, 1);
  } finally {
    store.close();
    cleanup(dir);
  }
});

test('expired pause shows available; signed-out account is still listed', async () => {
  const { store, dir } = freshStore();
  try {
    addAccount(store, { id: 'acct-1', provider: 'acme' });
    recordLimitPause(store, 'acct-1', NOW - 1, 'official-store');

    const view = await buildQuotaView(store, [], NOW);
    assert.equal(view[0]?.signedIn, false);
    assert.deepEqual(view[0]?.availability, { state: 'available' });
  } finally {
    store.close();
    cleanup(dir);
  }
});

test('quota view is read-only (scenario: Quota view is read-only)', async () => {
  const { store, dir } = freshStore();
  try {
    addAccount(store, { id: 'acct-1', provider: 'acme' });
    recordSignIn(store, 'acct-1', NOW - 1_000);
    recordLimitPause(store, 'acct-1', NOW + 1_000, 'official-store');
    store.appendEvent({ kind: 'attempt-launched', actor: 'scheduler', payload: { owner: 'acme/m1' } });

    const accountsBefore = store.listAccounts();
    const pauseBefore = store.getLimitPause('acct-1');
    const eventsBefore = store.listEvents();

    await buildQuotaView(store, [], NOW);

    assert.deepEqual(store.listAccounts(), accountsBefore);
    assert.deepEqual(store.getLimitPause('acct-1'), pauseBefore);
    assert.deepEqual(store.listEvents(), eventsBefore);
  } finally {
    store.close();
    cleanup(dir);
  }
});

test('empty store yields an empty view', async () => {
  const { store, dir } = freshStore();
  try {
    assert.deepEqual(await buildQuotaView(store, [], NOW), []);
  } finally {
    store.close();
    cleanup(dir);
  }
});
