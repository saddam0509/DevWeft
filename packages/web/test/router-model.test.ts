// Free router page view-model (task 7.1): status words, consent text,
// limit/usage strings and order list ops. Pure — no DOM, no network.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { RouterSourcesApi } from '../src/router-model.ts';
import {
  cooldownText,
  manualOrderFrom,
  moveSource,
  routerRows,
  type RouterSourceApi,
  type RouterSourceRow,
} from '../src/router-model.ts';

function source(partial: Partial<RouterSourceApi>): RouterSourceApi {
  return {
    id: 'src',
    label: 'Source',
    tier: 'builtin',
    auth: 'bearer-key',
    enabled: true,
    connected: true,
    status: 'ready',
    consentNeeded: false,
    consented: true,
    consentReasons: [],
    terms: '',
    warning: null,
    limitsNote: '',
    verifiedOn: null,
    limits: { rpd: null, tpd: null },
    usageToday: { requests: 0, tokens: 0 },
    priority: null,
    coolingUntil: null,
    lockReason: null,
    modelCount: null,
    signupUrl: null,
    keyUrl: null,
    docsUrl: 'https://example.dev/docs',
    ...partial,
  };
}

function api(sources: RouterSourceApi[], mode: 'auto' | 'manual' = 'auto'): RouterSourcesApi {
  return { mode, sources, snapshotDate: '2026-12-25' };
}

function baseNow(): number {
  return new Date('2026-12-25T10:00:00Z').getTime();
}

test('each status maps to label, tone and action (scenario: each status mapping)', () => {
  const cases: Array<[RouterSourceStatus, string, 'ok' | 'warn' | 'bad' | 'muted', 'enable' | 'connect' | 'consent' | 'reconnect' | 'retry' | null, string | null]> = [
    ['ready', 'Ready', 'ok', null, null],
    ['off', 'Off', 'muted', 'enable', 'Turn on'],
    ['needs-key', 'Needs a key', 'warn', 'connect', 'Add key'],
    ['needs-consent', 'Needs your OK', 'warn', 'consent', 'Review terms'],
    ['locked', 'Key rejected', 'bad', 'reconnect', 'Reconnect'],
    ['unreachable', 'Not running', 'bad', 'retry', 'Check again'],
  ];
  const now = baseNow();
  for (const [status, label, tone, action, actionLabel] of cases) {
    const rows = routerRows(api([source({ status, lockReason: status === 'locked' ? 'auth' : null })]), now);
    assert.equal(rows[0]?.statusLabel, label, `${status} label`);
    assert.equal(rows[0]?.statusTone, tone, `${status} tone`);
    assert.equal(rows[0]?.action, action, `${status} action`);
    assert.equal(rows[0]?.actionLabel, actionLabel, `${status} actionLabel`);
  }
});

test('needs-key with oauth-pkce signs in with OpenRouter (scenario: oauth vs key label)', () => {
  const rows = routerRows(api([source({ status: 'needs-key', auth: 'oauth-pkce' })]), baseNow());
  assert.equal(rows[0]?.actionLabel, 'Sign in with OpenRouter');
});

test('locked reasons map to plain words (scenario: each status mapping)', () => {
  const rows = routerRows(api([source({ status: 'locked', lockReason: 'region' })]), baseNow());
  assert.equal(rows[0]?.statusLabel, 'Not available in your region');
  assert.equal(rows[0]?.actionLabel, 'Reconnect');
});

test('cooling shows cooldown text, no action (scenario: each status mapping)', () => {
  const rows = routerRows(api([source({ status: 'cooling', coolingUntil: baseNow() + 45_000 })]), baseNow());
  assert.equal(rows[0]?.statusLabel, 'Back in 45 s');
  assert.equal(rows[0]?.action, null);
});

test('tier labels (scenario: tier mapping)', () => {
  const rows = routerRows(api([
    source({ id: 'a', tier: 'builtin' }),
    source({ id: 'b', tier: 'upstream' }),
    source({ id: 'c', tier: 'low-trust' }),
    source({ id: 'd', tier: 'local' }),
  ]));
  assert.equal(rows[0]?.tierLabel, 'Free provider');
  assert.equal(rows[1]?.tierLabel, 'Your gateway');
  assert.equal(rows[2]?.tierLabel, 'Low-trust (opt-in)');
  assert.equal(rows[3]?.tierLabel, 'On this computer');
});

test('usage text with rpd, tpd, neither and thousands separator (scenario: usage text)', () => {
  const now = baseNow();
  assert.equal(
    routerRows(api([source({ limits: { rpd: 1000, tpd: null }, usageToday: { requests: 1234, tokens: 0 } })]), now)[0]?.usageText,
    '1,234 of 1,000 requests today',
  );
  assert.equal(
    routerRows(api([source({ limits: { rpd: null, tpd: 2000 }, usageToday: { requests: 0, tokens: 5678 } })]), now)[0]?.usageText,
    '5,678 of 2,000 tokens today',
  );
  assert.equal(
    routerRows(api([source({ limits: { rpd: null, tpd: null }, usageToday: { requests: 7, tokens: 0 } })]), now)[0]?.usageText,
    '7 requests today',
  );
});

test('usage share is clamped 0..1 and null without limits (scenario: share clamp)', () => {
  const now = baseNow();
  assert.equal(routerRows(api([source({ limits: { rpd: 100, tpd: null }, usageToday: { requests: 250, tokens: 0 } })]), now)[0]?.usageShare, 1);
  assert.equal(routerRows(api([source({ limits: { rpd: 100, tpd: null }, usageToday: { requests: 25, tokens: 0 } })]), now)[0]?.usageShare, 0.25);
  assert.equal(routerRows(api([source({ limits: { rpd: null, tpd: 50 }, usageToday: { requests: 0, tokens: 200 } })]), now)[0]?.usageShare, 1);
  assert.equal(routerRows(api([source({ limits: { rpd: null, tpd: null }, usageToday: { requests: 5, tokens: 0 } })]), now)[0]?.usageShare, null);
});

test('verified text (scenario: verified text)', () => {
  const now = baseNow();
  assert.equal(
    routerRows(api([source({ verifiedOn: '2026-12-24' })]), now)[0]?.verifiedText,
    'Limits checked 2026-12-24',
  );
  assert.equal(routerRows(api([source({ verifiedOn: null })]), now)[0]?.verifiedText, 'Limits not yet checked');
});

test('links: skips nulls, dedupes identical hrefs, keeps first label (scenario: duplicate link dedupe)', () => {
  const now = baseNow();
  const rows = routerRows(api([
    source({
      signupUrl: 'https://example.dev/signup',
      keyUrl: 'https://example.dev/signup',
      docsUrl: 'https://example.dev/docs',
    }),
  ]), now);
  assert.deepEqual(rows[0]?.links, [
    { label: 'Create account', href: 'https://example.dev/signup' },
    { label: 'Docs', href: 'https://example.dev/docs' },
  ]);
});

test('consent reasons carried through', () => {
  const now = baseNow();
  const rows = routerRows(api([source({ consentNeeded: true, consentReasons: ['adult-only', 'no-eea-uk-ch'] })]), now);
  assert.deepEqual(rows[0]?.consentReasons, ['adult-only', 'no-eea-uk-ch']);
});

test('warning passed through', () => {
  const now = baseNow();
  const rows = routerRows(api([source({ warning: 'Opt in to use low-trust models' })]), now);
  assert.equal(rows[0]?.warning, 'Opt in to use low-trust models');
});

test('priority passed through', () => {
  const now = baseNow();
  const rows = routerRows(api([source({ priority: 2 })]), now);
  assert.equal(rows[0]?.priority, 2);
});

test('manualOrderFrom sorts priorities then keeps api order for the rest (scenario: manual order)', () => {
  const now = baseNow();
  const result = manualOrderFrom(api([
    source({ id: 'c', priority: 2 }),
    source({ id: 'a', priority: null }),
    source({ id: 'b', priority: 1 }),
    source({ id: 'd', priority: null }),
  ]));
  assert.deepEqual(result, ['b', 'c', 'a', 'd']);
});

test('manualOrderFrom returns empty array for empty sources', () => {
  assert.deepEqual(manualOrderFrom(api([])), []);
});

test('moveSource clamps at ends and returns a copy (scenario: moveSource ends)', () => {
  const order = ['a', 'b', 'c'];
  assert.deepEqual(moveSource(order, 'b', -1), ['b', 'a', 'c']);
  assert.deepEqual(moveSource(order, 'b', 1), ['a', 'c', 'b']);
  assert.deepEqual(moveSource(order, 'a', -1), ['a', 'b', 'c']); // clamped at start
  assert.deepEqual(moveSource(order, 'c', 1), ['a', 'b', 'c']); // clamped at end
  // original not mutated
  assert.deepEqual(order, ['a', 'b', 'c']);
});

test('moveSource unknown id returns same array copy (scenario: moveSource unknown)', () => {
  const order = ['a', 'b'];
  assert.deepEqual(moveSource(order, 'nope', 1), ['a', 'b']);
  assert.deepEqual(moveSource(order, 'nope', -1), ['a', 'b']);
});

test('cooldownText seconds / minutes / hours / null / past (scenario: cooldownText)', () => {
  const now = baseNow();
  assert.equal(cooldownText(null, now), null);
  assert.equal(cooldownText(now + 45_000, now), 'Back in 45 s');
  assert.equal(cooldownText(now + 5_000, now), 'Back in 5 s');
  assert.equal(cooldownText(now + 90_000, now), 'Back in 2 min');   // 1.5 min rounds to 2
  assert.equal(cooldownText(now + 3_600_000, now), 'Back in 1 h');  // 60 min → 1 h
  assert.equal(cooldownText(now + 7_200_000, now), 'Back in 2 h');  // 120 min → 2 h
  assert.equal(cooldownText(now - 1000, now), null); // past → not cooling
  assert.equal(cooldownText(now, now), null); // exactly now → not cooling
});

test('routerRows auto mode keeps api order; manual mode uses manualOrderFrom (scenario: order of rows)', () => {
  const now = baseNow();
  const sA = source({ id: 'a' });
  const sB = source({ id: 'b', priority: 1 });
  const sC = source({ id: 'c' });
  const rowsAuto = routerRows(api([sA, sB, sC], 'auto'), now);
  assert.deepEqual(rowsAuto.map((r) => r.id), ['a', 'b', 'c']);

  const rowsManual = routerRows(api([sA, sB, sC], 'manual'), now);
  assert.deepEqual(rowsManual.map((r) => r.id), ['b', 'a', 'c']);
});

test('routerRows maps action, warning, limitsNote and model fields through', () => {
  const now = baseNow();
  const rows = routerRows(api([
    source({
      id: 'x',
      label: 'X',
      tier: 'local',
      auth: 'none',
      enabled: false,
      connected: false,
      status: 'off',
      warning: 'Start the local server',
      limitsNote: 'No limits',
      limits: { rpd: null, tpd: null },
      usageToday: { requests: 0, tokens: 0 },
      modelCount: 3,
      docsUrl: 'https://example.dev/docs',
    }),
  ]), now);
  const row = rows[0]!;
  assert.equal(row.id, 'x');
  assert.equal(row.label, 'X');
  assert.equal(row.tierLabel, 'On this computer');
  assert.equal(row.statusLabel, 'Off');
  assert.equal(row.actionLabel, 'Turn on');
  assert.equal(row.warning, 'Start the local server');
  assert.equal(row.limitsNote, 'No limits');
});

test('usageText formats with thousands separators for large values', () => {
  const now = baseNow();
  const rows = routerRows(api([source({ limits: { rpd: 100_000, tpd: null }, usageToday: { requests: 12_345, tokens: 0 } })]), now);
  assert.equal(rows[0]?.usageText, '12,345 of 100,000 requests today');
});
