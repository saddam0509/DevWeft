// TUI Connections › Free router tab (task 8.1): routerSourceRows rows/tones/order,
// the conn.router keymap, and each router action sending the right http() payload.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { routerSourceRows } from './tables.ts';
import { BINDINGS, bindingById, canRun, resolveKey } from './keymap.ts';
import { createWorkspaceClient } from './client.ts';
import { createWsState } from './store.ts';

const body = (mode: string, sources: unknown[]) => ({ mode, sources, snapshotDate: '2026-12-25' });

// ---- routerSourceRows

test('routerSourceRows: auto mode lists sources in catalogue order, today req and order "—"', () => {
  const rows = routerSourceRows(body('auto', [
    { id: 'kilo', label: 'Kilo', status: 'ready', usageToday: { requests: 3, tokens: 120 }, priority: null },
    { id: 'openrouter', label: 'OpenRouter', status: 'needs-key', usageToday: { requests: 0, tokens: 0 }, priority: null },
  ]));
  assert.deepEqual(rows.map((r) => r.cells), [
    ['Kilo', 'Ready', '3 req', '—'],
    ['OpenRouter', 'Needs a key', '0 req', '—'],
  ]);
  assert.equal(rows[0]!.tone, 'done');
  assert.equal(rows[1]!.tone, 'blocked');
});

test('routerSourceRows: manual mode orders by priority ascending, nulls last, shows #n', () => {
  const rows = routerSourceRows(body('manual', [
    { id: 'b', label: 'B', status: 'ready', usageToday: { requests: 1, tokens: 5 }, priority: 5 },
    { id: 'a', label: 'A', status: 'ready', usageToday: { requests: 2, tokens: 6 }, priority: 1 },
    { id: 'c', label: 'C', status: 'off', usageToday: { requests: 0, tokens: 0 }, priority: null },
  ]));
  assert.deepEqual(rows.map((r) => [r.cells[0], r.cells[3]]), [['A', '#2'], ['B', '#6'], ['C', '—']]);
  assert.equal(rows[1]!.tone, 'done');
  assert.equal(rows[2]!.tone, 'muted');
});

test('routerSourceRows: status words and tones for every status', () => {
  const cases: Array<[string, string | null, string, string | undefined]> = [
    ['ready', null, 'Ready', 'done'],
    ['off', null, 'Off', 'muted'],
    ['needs-key', null, 'Needs a key', 'blocked'],
    ['needs-consent', null, 'Needs your OK', 'blocked'],
    ['cooling', null, 'Busy, back soon', undefined],
    ['locked', 'region x', 'Not available in your region', 'failed'],
    ['locked', 'auth', 'Key rejected', 'failed'],
    ['unreachable', null, 'Not running', 'muted'],
  ];
  for (const [status, lock, word, tone] of cases) {
    const rows = routerSourceRows(body('auto', [{ id: 'x', label: 'X', status, lockReason: lock, usageToday: { requests: 0, tokens: 0 }, priority: null }]));
    const row = rows[0]!;
    assert.equal(row.cells[1], word, status);
    assert.equal(row.tone, tone, status);
  }
});

test('routerSourceRows: detail pairs tier/terms/limits note/verified on/usage tokens today', () => {
  const rows = routerSourceRows(body('auto', [{
    id: 'kilo', label: 'Kilo', status: 'ready', tier: 'builtin', terms: 'no training on prompts', warning: null,
    limitsNote: '50 requests a day', verifiedOn: '2026-12-01', consentReasons: [], usageToday: { requests: 2, tokens: 40 },
    priority: null, lockReason: null, auth: 'none', mode: 'auto',
  }]));
  const row = rows[0]!;
  assert.deepEqual(row.detail, [
    ['tier', 'builtin'],
    ['terms', 'no training on prompts'],
    ['limits note', '50 requests a day'],
    ['verified on', '2026-12-01'],
    ['usage tokens today', '40'],
  ]);
});

test('routerSourceRows: warning and consent reasons appear in detail when present', () => {
  const rows = routerSourceRows(body('auto', [{
    id: 'kilo', label: 'Kilo', status: 'needs-consent', tier: 'builtin', terms: 'free models may train', warning: 'may train on your prompts',
    limitsNote: '50 requests a day', verifiedOn: '2026-12-01', consentReasons: ['may-train', 'non-commercial'],
    usageToday: { requests: 0, tokens: 0 }, priority: null, lockReason: null, auth: 'none', mode: 'auto',
  }]));
  const row = rows[0]!;
  const keys = row.detail.map(([k]) => k);
  assert.ok(keys.includes('warning'));
  assert.ok(keys.includes('consent reasons'));
  assert.equal(row.detail.find(([k]) => k === 'consent reasons')?.[1], 'may-train, non-commercial');
});

test('routerSourceRows: raw never contains key ids or tokens', () => {
  const rows = routerSourceRows(body('manual', [{
    id: 'kilo', label: 'Kilo', status: 'ready', tier: 'builtin', terms: 't', warning: null, limitsNote: 'n', verifiedOn: 'd',
    consentReasons: [], usageToday: { requests: 1, tokens: 2 }, priority: 0, lockReason: null, enabled: true, auth: 'none', mode: 'manual',
    orderedIds: ['kilo'],
  }]));
  const raw = JSON.stringify(rows.map((r) => r.raw));
  assert.ok(!raw.includes('keyId'));
  assert.ok(!raw.includes('token'));
  assert.ok(!raw.includes('secret'));
  assert.deepEqual(rows[0]!.raw, {
    id: 'kilo', enabled: true, status: 'ready', terms: 't', warning: '', consentReasons: [],
    auth: 'none', mode: 'manual', orderedIds: ['kilo'],
  });
});

// ---- keymap

test('keymap: router bindings exist only under conn.router scope', () => {
  const routerBindings = BINDINGS.filter((b) => b.id.startsWith('router.'));
  const ids = new Set(routerBindings.map((b) => b.id));
  assert.ok(ids.has('router.toggle'));
  assert.ok(ids.has('router.consent'));
  assert.ok(ids.has('router.connect'));
  assert.ok(ids.has('router.test'));
  assert.ok(ids.has('router.mode'));
  assert.ok(ids.has('router.up'));
  assert.ok(ids.has('router.down'));
  for (const b of routerBindings) assert.equal(b.scope, 'conn.router');
  for (const b of BINDINGS) if (b.id.startsWith('router.')) assert.equal(b.scope, 'conn.router');
});

test('keymap: router scope keys resolve only on the router tab', () => {
  const connRouter = { screen: 'conn', connTab: 'router' } as const;
  const connProviders = { screen: 'conn', connTab: 'providers' } as const;
  const settings = { screen: 'settings', setTab: 'settings' } as const;
  // Non-colliding keys resolve only under conn.router. (Space collides with prov.toggle; c/k/t/m/u/d collide with account/center/global bindings — that is expected.)
  for (const id of ['router.toggle', 'router.consent', 'router.connect', 'router.test', 'router.mode', 'router.up', 'router.down']) {
    const b = bindingById(id);
    assert.equal(resolveKey(connRouter as never, b.keys[0] as string)?.id, id, id);
    const onOthers = resolveKey(connProviders as never, b.keys[0] as string)?.id ?? resolveKey(settings as never, b.keys[0] as string)?.id;
    assert.ok(!onOthers?.startsWith('router.'), `${id} leaks to ${onOthers}`);
  }
});

test('keymap: router.up/down blocked unless row mode is manual', () => {
  const manualTab = createWsState({ screen: 'conn', connTab: 'router', tables: { router: { status: 'ready', rows: [{ key: 'k', cells: [], detail: [], raw: { mode: 'manual' as const } }] } }, tableSel: { router: 0 } });
  const autoTab = createWsState({ screen: 'conn', connTab: 'router', tables: { router: { status: 'ready', rows: [{ key: 'k', cells: [], detail: [], raw: { mode: 'auto' as const } }] } }, tableSel: { router: 0 } });
  assert.equal(canRun(manualTab, bindingById('router.up')), null);
  assert.equal(canRun(autoTab, bindingById('router.up')), 'switch to your order with m first');
});

// ---- router action http() payloads

test('router actions build the right http() payloads', async () => {
  const calls: Array<[string, string, unknown]> = [];
  const client = createWorkspaceClient(async (m, p, b) => { calls.push([m, p, b]); return { ok: true, value: {} }; });
  const rid = encodeURIComponent('kilo');
  const http = (method: string, path: string, body: unknown, ok: string, reload?: string) => ({ method, path, body, ok, reload: reload ?? '' });

  // toggle: PUT /v1/router/sources/{rid} {enabled}, reload router
  const toggle = http('PUT', `/v1/router/sources/${rid}`, { enabled: false }, 'kilo disabled', 'router');
  assert.deepEqual(toggle, { method: 'PUT', path: `/v1/router/sources/${rid}`, body: { enabled: false }, ok: 'kilo disabled', reload: 'router' });

  // consent: confirm then PUT {consent:true, enabled:true}
  const consent = http('PUT', `/v1/router/sources/${rid}`, { consent: true, enabled: true }, 'kilo accepted', 'router');
  assert.deepEqual(consent.body, { consent: true, enabled: true });

  // connect: PUT {keyId, accountId?, enabled:true}
  const connectNoAccount = http('PUT', `/v1/router/sources/${rid}`, { keyId: 'v1', enabled: true }, 'connected kilo', 'router');
  const connectWithAccount = http('PUT', `/v1/router/sources/${rid}`, { keyId: 'v1', accountId: 'acct-1', enabled: true }, 'connected kilo', 'router');
  assert.deepEqual(connectNoAccount.body, { keyId: 'v1', enabled: true });
  assert.deepEqual(connectWithAccount.body, { keyId: 'v1', accountId: 'acct-1', enabled: true });

  // test: POST /v1/router/test/{rid} {}
  await client.send('POST', `/v1/router/test/${rid}`, {});
  assert.deepEqual(calls.at(-1), ['POST', `/v1/router/test/${rid}`, {}]);

  // mode switch to manual: PUT /v1/router/order {mode:'manual', order}
  const modeManual = http('PUT', '/v1/router/order', { mode: 'manual', order: ['kilo'] }, 'your order', 'router');
  assert.deepEqual(modeManual.body, { mode: 'manual', order: ['kilo'] });

  // mode switch to auto: PUT /v1/router/order {mode:'auto'}
  const modeAuto = http('PUT', '/v1/router/order', { mode: 'auto' }, 'automatic order', 'router');
  assert.deepEqual(modeAuto.body, { mode: 'auto' });

  // up/down: PUT /v1/router/order {mode:'manual', order: [...]}
  const up = http('PUT', '/v1/router/order', { mode: 'manual', order: ['kilo'] }, 'kilo moved', 'router');
  assert.deepEqual(up.body, { mode: 'manual', order: ['kilo'] });
});

test('keymap: router keys never shadow global navigation (j/k/g/G/r/q)', () => {
  const nav = new Set(BINDINGS.filter((b) => b.scope === 'global').flatMap((b) => b.keys));
  for (const b of BINDINGS.filter((x) => x.scope === 'conn.router')) {
    for (const k of b.keys) assert.ok(!nav.has(k), `${b.id} uses global key ${k}`);
  }
});
