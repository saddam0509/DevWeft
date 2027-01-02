import { afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { AutoIntegrateView, autoConfirmText, changeAutoIntegrate, loadAutoIntegrate, loadPassPlan, reviewBody, reviewResultText, sendUndo } from '../src/auto-integrate.ts';

const realFetch = globalThis.fetch;
const realNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator')!;
afterEach(() => { globalThis.fetch = realFetch; Object.defineProperty(globalThis, 'navigator', realNavigator); });
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

function gated(credentialIds: string[], cancel = false) {
  const calls: string[] = [];
  globalThis.fetch = (async (path: string, init: RequestInit) => {
    calls.push(path);
    if (path.endsWith('/challenge')) return json(200, { challenge: 'AQID', rpId: 'host', credentialIds });
    if (path.endsWith('/assert')) return json(200, { assertionId: 'a-1' });
    if (path.endsWith('/disable')) return json(200, { enabled: false });
    return (init.headers as Record<string, string>)['X-DevWeft-Reconfirm'] ? json(200, { enabled: true }) : json(403, { error: { code: 'reconfirm-required', message: 'confirm' } });
  }) as typeof fetch;
  const b = new Uint8Array([1]).buffer;
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { credentials: { get: async () => {
    if (cancel) throw Object.assign(new Error('x'), { name: 'NotAllowedError' });
    return { rawId: b, response: { authenticatorData: b, clientDataJSON: b, signature: b } };
  } } } });
  return calls;
}

test('remote enable asks for the passkey; disable does not', async () => {
  const calls = gated(['BAUG']);
  assert.deepEqual(await changeAutoIntegrate('p', true), { ok: true, enabled: true });
  assert.ok(calls.includes('/v1/remote/passkey/assert'));
  calls.length = 0;
  assert.deepEqual(await changeAutoIntegrate('p', false), { ok: true, enabled: false });
  assert.equal(calls.length, 1);
});

test('cancelled or missing passkey explains why', async () => {
  gated(['BAUG'], true);
  assert.match(JSON.stringify(await changeAutoIntegrate('p', true)), /Passkey check cancelled/);
  gated([]);
  assert.match(JSON.stringify(await changeAutoIntegrate('p', true)), /No passkey yet/);
});

test('failed or malformed reads claim no value', async () => {
  globalThis.fetch = (async () => json(500, { error: { code: 'x', message: 'boom' } })) as typeof fetch;
  assert.equal((await loadAutoIntegrate('p')).ok, false);
  assert.match((await loadPassPlan('p', 't')).note, /may also be integrated/);
  globalThis.fetch = (async () => json(200, {})) as typeof fetch;
  assert.equal((await loadAutoIntegrate('p')).ok, false);
  const view = (enabled: boolean | null, error: string | null) => renderToStaticMarkup(createElement(AutoIntegrateView, { enabled, canWrite: true, busy: false, error, onChange: () => undefined }));
  assert.doesNotMatch(view(null, 'boom'), /checkbox/);
  assert.match(view(null, 'boom'), /boom/);
  assert.match(view(true, null), /checked/);
});

test('confirmation and result wording', () => {
  assert.equal(autoConfirmText(false), '');
  assert.match(autoConfirmText(true), /will also be integrated into ai\/integration/);
  assert.match(reviewResultText('t', { status: 'integrated', autoIntegration: { status: 'integrated', mergeSha: 'abcdef1234' } }), /abcdef1\./);
  assert.match(reviewResultText('t', { status: 'reviewed', autoIntegration: { status: 'refused', message: 'why' } }), /passed for t, but integration did not happen: why/);
  assert.equal(reviewResultText('t', { status: 'reviewed' }), 'Local review recorded for t: reviewed.');
});

test('activity feed labels automatic integration', async () => {
  const { eventSummary } = await import('../src/log-line.ts');
  assert.equal(eventSummary('integration-recorded', { trigger: 'auto' }), 'integrated automatically');
  assert.equal(eventSummary('integration-recorded', {}), 'integration recorded');
  assert.equal(eventSummary('auto-integrate-changed', { enabled: false }), 'automatic integration turned off');
});

test('a pass plan carries the commit of the diff it shows', async () => {
  let pinned: object = { diff: '+x', source: 'git', headSha: 'abcdef1234' };
  globalThis.fetch = (async (path: string) => json(200, path.endsWith('/auto-integrate') ? { enabled: true } : path.endsWith('?pinned=1') ? pinned : { revertSha: '1234567890' })) as typeof fetch;
  const plan = await loadPassPlan('p', 't');
  assert.equal(plan.diff, '+x');
  assert.match(plan.note, /abcdef1/);
  assert.deepEqual(reviewBody('pass', plan), { command: 'review', verdict: 'pass', headSha: 'abcdef1234' });
  assert.deepEqual(reviewBody('fail', plan), { command: 'review', verdict: 'fail' });
  pinned = { diff: '', source: 'none' };
  assert.match((await loadPassPlan('p', 't')).note, /without automatic integration/);
  assert.deepEqual(await sendUndo('t', 'why'), { ok: true, text: 'Integration of t undone · 1234567.' });
});
