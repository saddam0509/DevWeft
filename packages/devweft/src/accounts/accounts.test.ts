import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore } from '../store/index.ts';
import type { Store } from '../store/index.ts';
import { eligible } from '../models/index.ts';
import type { Candidate, EligibilityContext } from '../models/index.ts';
import {
  AccountsError,
  addAccount,
  recordSignIn,
  recordSignOut,
  recordLimitPause,
  clearLimitPause,
  accountStatus,
  accountStateFor,
  requireHumanPrincipal,
} from './index.ts';
import type { Principal } from '../api/index.ts';

function freshStore(): { store: Store; dir: string } {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-accounts-'));
  return { store: openStore(join(dir, 'devweft.db')), dir };
}

function cleanup(dir: string): void {
  rmSync(dir, { recursive: true, force: true });
}

const HUMAN: Principal = { kind: 'cli', id: 'cli', scopes: ['local'] };

test('added account is stored as identity reference and sign-in state only (scenario: Credentials never written to the store)', () => {
  const { store, dir } = freshStore();
  try {
    const added = addAccount(store, { id: 'acct-1', provider: 'acme' });
    assert.deepEqual(added, { id: 'acct-1', provider: 'acme', signedIn: false, signedInAt: null, pausedUntil: null, resetSource: null });
    // Nothing secret-shaped can enter through the only write path: the stored
    // row has exactly the four identity/sign-in fields.
    assert.deepEqual(Object.keys(store.getAccount('acct-1') ?? {}).sort(), ['id', 'provider', 'signedIn', 'signedInAt']);
  } finally {
    store.close();
    cleanup(dir);
  }
});

test('duplicate add and blank id/provider are refused', () => {
  const { store, dir } = freshStore();
  try {
    addAccount(store, { id: 'acct-1', provider: 'acme' });
    assert.throws(() => addAccount(store, { id: 'acct-1', provider: 'acme' }), AccountsError);
    assert.throws(() => addAccount(store, { id: '  ', provider: 'acme' }), AccountsError);
    assert.throws(() => addAccount(store, { id: 'acct-2', provider: '' }), AccountsError);
    assert.throws(() => addAccount(store, { id: 'acct-2', provider: '   ' }), AccountsError);
  } finally {
    store.close();
    cleanup(dir);
  }
});

test('native sign-in is recorded as signed-in state (scenario: Subscription account used via runner sign-in)', () => {
  const { store, dir } = freshStore();
  try {
    addAccount(store, { id: 'acct-1', provider: 'acme' });
    const signedIn = recordSignIn(store, 'acct-1', 1_700_000_000_000);
    assert.equal(signedIn.signedIn, true);
    assert.equal(signedIn.signedInAt, 1_700_000_000_000);
    assert.equal(accountStateFor(store, 'acct-1')?.signedIn, true);
    const signedOut = recordSignOut(store, 'acct-1');
    assert.equal(signedOut.signedIn, false);
    assert.equal(signedOut.signedInAt, null);
  } finally {
    store.close();
    cleanup(dir);
  }
});

test('sign-in/out and pause on an unknown account throw AccountsError', () => {
  const { store, dir } = freshStore();
  try {
    assert.throws(() => recordSignIn(store, 'ghost', 1), AccountsError);
    assert.throws(() => recordSignOut(store, 'ghost'), AccountsError);
    assert.throws(() => recordLimitPause(store, 'ghost', 9_999, 'official-store'), AccountsError);
    assert.throws(() => accountStatus(store, 'ghost'), AccountsError);
  } finally {
    store.close();
    cleanup(dir);
  }
});

test('pause requires a reset source and is stored once in limit_pauses (scenario: Paused account waits for reset)', () => {
  const { store, dir } = freshStore();
  try {
    addAccount(store, { id: 'acct-1', provider: 'acme' });
    recordSignIn(store, 'acct-1', 1_700_000_000_000);
    assert.throws(() => recordLimitPause(store, 'acct-1', 1_800_000_000_000, '  '), AccountsError);
    const status = recordLimitPause(store, 'acct-1', 1_800_000_000_000, 'official-store');
    assert.equal(status.pausedUntil, 1_800_000_000_000);
    assert.equal(status.resetSource, 'official-store');
    // The accounts row itself never carries the pause.
    assert.equal(store.getAccount('acct-1')?.signedIn, true);
    assert.equal(store.getLimitPause('acct-1')?.pausedUntil, 1_800_000_000_000);
    // Re-recording replaces the single row.
    recordLimitPause(store, 'acct-1', 1_900_000_000_000, 'documented-endpoint');
    assert.equal(accountStatus(store, 'acct-1').pausedUntil, 1_900_000_000_000);
    assert.equal(clearLimitPause(store, 'acct-1'), true);
    assert.equal(accountStatus(store, 'acct-1').pausedUntil, null);
    assert.equal(clearLimitPause(store, 'acct-1'), false);
  } finally {
    store.close();
    cleanup(dir);
  }
});

test('accountStateFor joins pausedUntil from limit_pauses only; absent account yields null', () => {
  const { store, dir } = freshStore();
  try {
    assert.equal(accountStateFor(store, 'ghost'), null);
    addAccount(store, { id: 'acct-1', provider: 'acme' });
    assert.deepEqual(accountStateFor(store, 'acct-1'), { id: 'acct-1', signedIn: false });
    recordSignIn(store, 'acct-1', 1_700_000_000_000);
    recordLimitPause(store, 'acct-1', 1_800_000_000_000, 'official-store');
    assert.deepEqual(accountStateFor(store, 'acct-1'), { id: 'acct-1', signedIn: true, pausedUntil: 1_800_000_000_000 });
    clearLimitPause(store, 'acct-1');
    assert.deepEqual(accountStateFor(store, 'acct-1'), { id: 'acct-1', signedIn: true });
  } finally {
    store.close();
    cleanup(dir);
  }
});

function eligibleCtx(now: number): EligibilityContext {
  return {
    role: 'worker',
    minContext: 1000,
    now,
    policy: { spend: 'free-only', approvedUnknown: new Set() },
    project: { trainingConsent: true },
  };
}

function baseCandidate(): Candidate {
  return {
    provider: 'acme',
    model: 'm1',
    entry: { cost: { input: 0, output: 0 }, limit: { context: 8000 }, tool_call: true },
    listed: true,
    overlay: { access: 'subscription-cli' },
  };
}

test('stored pause joins into eligible() unchanged (scenarios: Paused account waits for reset / Expired pause becomes eligible again / Stored pause joins into the candidate unchanged)', () => {
  const { store, dir } = freshStore();
  try {
    addAccount(store, { id: 'acct-1', provider: 'acme' });
    recordSignIn(store, 'acct-1', 1_700_000_000_000);
    recordLimitPause(store, 'acct-1', 1_800_000_000_000, 'official-store');

    const pausedCandidate = { ...baseCandidate(), account: accountStateFor(store, 'acct-1') ?? undefined };
    const whilePaused = eligible(pausedCandidate, eligibleCtx(1_700_000_500_000));
    assert.equal(whilePaused.eligible, false);
    assert.ok(whilePaused.reasons.includes('limit-paused'), whilePaused.reasons.join(','));

    // At pausedUntil the pause has expired: limit-paused clears.
    const atReset = eligible(pausedCandidate, eligibleCtx(1_800_000_000_000));
    assert.ok(!atReset.reasons.includes('limit-paused'), atReset.reasons.join(','));
    assert.equal(atReset.eligible, true, atReset.reasons.join(','));
  } finally {
    store.close();
    cleanup(dir);
  }
});

test('signed-out stored account reports signed-out through the join (scenario: Signed-out account is excluded)', () => {
  const { store, dir } = freshStore();
  try {
    addAccount(store, { id: 'acct-1', provider: 'acme' });
    const candidate = { ...baseCandidate(), account: accountStateFor(store, 'acct-1') ?? undefined };
    const result = eligible(candidate, eligibleCtx(1_700_000_000_000));
    assert.ok(result.reasons.includes('signed-out'), result.reasons.join(','));
  } finally {
    store.close();
    cleanup(dir);
  }
});

test('human principal passes the boundary gate; agent and remote principals are refused (scenarios: Non-human principal cannot mutate accounts / Human principal records sign-in state)', () => {
  assert.doesNotThrow(() => requireHumanPrincipal(HUMAN));
  assert.doesNotThrow(() => requireHumanPrincipal({ kind: 'ui', id: 'ui', scopes: ['local'] }));
  assert.throws(() => requireHumanPrincipal({ kind: 'cli', id: 'agent-1', scopes: ['read'] }), AccountsError);
  assert.throws(() => requireHumanPrincipal({ kind: 'remote', id: 'phone', scopes: ['read', 'approve'] }), AccountsError);
  assert.throws(() => requireHumanPrincipal({ kind: 'remote', id: 'phone', scopes: ['local'] }), AccountsError);
  assert.throws(() => requireHumanPrincipal(undefined), AccountsError);
});
