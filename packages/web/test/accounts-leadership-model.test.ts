// R-N02 accounts/leadership models: pure transforms over the wire
// shapes — honesty rules (unknowns stay unknown, no invented fields).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  accountRows, accountStatusLabel, quotaCell, RESET_REASON_LABELS,
} from '../src/accounts-model.ts';
import type { AccountWire, QuotaWireRow } from '../src/accounts-model.ts';
import {
  leadershipViewModel, moveCandidate, addCandidate, removeCandidate,
  candidatePool, NOT_REPORTED, type LeadershipWire,
} from '../src/leadership-model.ts';

const NOW = Date.parse('2026-12-14T12:00:00Z');

const ACC: AccountWire = { id: 'gh-acme', provider: 'github', signedIn: true, signedInAt: NOW - 3600_000, pausedUntil: null, resetSource: null };
const QUOTA_REPORTED: QuotaWireRow = {
  id: 'gh-acme', provider: 'github', signedIn: true, signedInAt: NOW - 3600_000,
  availability: { state: 'available' }, attemptsLast24h: 3,
  remaining: { state: 'reported', remaining: 42, unit: 'requests', at: NOW - 600_000, source: 'official' },
};
const QUOTA_PAUSED: QuotaWireRow = {
  ...QUOTA_REPORTED, id: 'gl-acme', provider: 'gitlab',
  availability: { state: 'limit-paused', pausedUntil: NOW + 3600_000, resetSource: 'vendor banner' },
  remaining: { state: 'unknown', reason: 'no-reader' },
};
const ACC_PAUSED: AccountWire = { id: 'gl-acme', provider: 'gitlab', signedIn: true, signedInAt: NOW - 7200_000, pausedUntil: NOW + 3600_000, resetSource: 'vendor banner' };

test('rows join accounts with quota by id, order preserved', () => {
  const rows = accountRows([ACC, ACC_PAUSED], [QUOTA_PAUSED, QUOTA_REPORTED], NOW);
  assert.deepEqual(rows.map((r) => r.id), ['gh-acme', 'gl-acme']);
  assert.equal(rows[0]?.status, 'signed-in');
  assert.equal(rows[1]?.status, 'paused');
  assert.equal(rows[1]?.pausedUntil, NOW + 3600_000);
});

test('paused status comes from quota availability even without account pause', () => {
  const acc = { ...ACC_PAUSED, pausedUntil: null, resetSource: null };
  const rows = accountRows([acc], [QUOTA_PAUSED], NOW);
  assert.equal(rows[0]?.status, 'paused');
  assert.match(accountStatusLabel(rows[0]!), /Paused/);
  assert.match(accountStatusLabel(rows[0]!), /vendor banner/);
});

test('signed-out and unknown statuses', () => {
  const out = { ...ACC, signedIn: false, signedInAt: null };
  const rows = accountRows([out], [], NOW);
  assert.equal(rows[0]?.status, 'signed-out');
  assert.match(accountStatusLabel(rows[0]!), /Signed out/);
  const quotaOnly = accountRows([], [QUOTA_REPORTED], NOW);
  assert.equal(quotaOnly[0]?.status, 'unknown');
});

test('quota cell: reported figure with source and verified age', () => {
  const rows = accountRows([ACC], [QUOTA_REPORTED], NOW);
  const cell = quotaCell(rows[0]!.quota, NOW);
  assert.equal(cell.main, '42 requests');
  assert.match(cell.detail, /official/);
  assert.match(cell.detail, /10 mins ago/);
});

test('quota cell: paused shows local reset; UTC rides the tooltip', () => {
  const rows = accountRows([ACC_PAUSED], [QUOTA_PAUSED], NOW);
  const cell = quotaCell(rows[0]!.quota, NOW);
  assert.match(cell.main, /Resets /);
  assert.match(cell.tooltip, /UTC/);
  assert.match(cell.detail, /vendor banner/);
});

test('quota cell: unknown is honest with a reason label', () => {
  // Available (not paused) with unknown remaining → reason label headline.
  const unknownRow: QuotaWireRow = {
    ...QUOTA_REPORTED,
    remaining: { state: 'unknown', reason: 'no-reader' },
  };
  const cell = quotaCell(unknownRow, NOW);
  assert.equal(cell.main, RESET_REASON_LABELS['no-reader']);
  const noQuota = accountRows([ACC], [], NOW)[0]!;
  assert.equal(quotaCell(noQuota.quota, NOW).main, '—');
});

const LEAD: LeadershipWire = {
  projectId: 'p1', candidateIds: ['a/x/1', 'b/y/2'], minHoldMs: 300000, leaseTtlMs: 60000,
  holder: 'a/x/1', token: 7, expiry: NOW + 30_000, acquiredAt: NOW - 120_000, renewedAt: NOW - 30_000,
  history: [
    { event: 'leadership.transferred', at: NOW - 120_000, fromHolder: 'c/z/3', toHolder: 'a/x/1', holder: 'a/x/1', epoch: 7, reason: 'lease-expired' },
  ],
};

test('leadership view model: current holder, epoch, state, acquired', () => {
  const vm = leadershipViewModel(LEAD, NOW, null);
  assert.equal(vm.holder, 'a/x/1');
  assert.equal(vm.epoch, 7);
  assert.equal(vm.state, 'live');
  assert.equal(vm.acquiredAt, NOW - 120_000);
  assert.equal(vm.nextCandidate, 'b/y/2');
  assert.equal(vm.history.length, 1);
  assert.equal(vm.history[0]?.fromHolder, 'c/z/3');
  assert.equal(vm.history[0]?.event, 'leadership.transferred');
  assert.equal(vm.history[0]?.epoch, 7);
});

test('leadership view model: vacant, expired, missing fields are not reported', () => {
  const vacant = leadershipViewModel({ ...LEAD, holder: null, acquiredAt: null, history: [] }, NOW, null);
  assert.equal(vacant.state, 'vacant');
  assert.equal(vacant.acquiredAt, null);
  const expired = leadershipViewModel({ ...LEAD, expiry: NOW - 1 }, NOW, null);
  assert.equal(expired.state, 'expired');
  assert.equal(leadershipViewModel(LEAD, NOW, null).lastProbe, NOT_REPORTED);
});

test('next candidate falls back to the preview architect, else not reported', () => {
  const preview = { role: 'architect' as const, active: 'd/w/4', reason: 'ranked-default', fallbacks: [] };
  const vm = leadershipViewModel({ ...LEAD, candidateIds: null }, NOW, preview);
  assert.equal(vm.nextCandidate, 'd/w/4');
  const none = leadershipViewModel({ ...LEAD, candidateIds: null, holder: null }, NOW, null);
  assert.equal(none.nextCandidate, NOT_REPORTED);
});

test('editor ops: move, add (dedup), remove, ends are no-ops', () => {
  const list = ['a/x/1', 'b/y/2', 'c/z/3'];
  assert.deepEqual(moveCandidate(list, 0, 1), ['b/y/2', 'a/x/1', 'c/z/3']);
  assert.deepEqual(moveCandidate(list, 2, -1), ['a/x/1', 'c/z/3', 'b/y/2']);
  assert.deepEqual(moveCandidate(list, 0, -1), list);
  assert.deepEqual(addCandidate(list, 'd/w/4'), [...list, 'd/w/4']);
  assert.deepEqual(addCandidate(list, 'a/x/1'), list);
  assert.deepEqual(removeCandidate(list, 1), ['a/x/1', 'c/z/3']);
  assert.deepEqual(removeCandidate(list, 9), list);
});

test('candidate pool unions models and preview, saved order first', () => {
  const pool = candidatePool(
    ['b/y/2', 'a/x/1'],
    [{ provider: 'm', model: 'n' }, { provider: 'b', model: 'y' }],
    { role: 'architect', active: 'p/q/9', reason: 'r', fallbacks: [{ model: 'f/g/1', eligible: true, reasons: [] }] },
  );
  // `b/y` is a different id from saved `b/y/2` — both ride along, no guessing.
  assert.deepEqual(pool, ['b/y/2', 'a/x/1', 'm/n', 'b/y', 'p/q/9', 'f/g/1']);
  // Exact duplicates dedupe.
  const deduped = candidatePool(['b/y/2'], [{ provider: 'b', model: 'y/2' }], null);
  assert.deepEqual(deduped, ['b/y/2']);
});
