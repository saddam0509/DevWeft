import { afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { postJson } from '../src/api.ts';
import { fromBase64url, passkeyProblem, pushProblem, toBase64url, withReconfirm, type PhoneEnv } from '../src/phone.ts';
import { pushNotificationText } from '../src/push-text.ts';
import { formatRoute } from '../src/router.ts';
import { keyInput, PHONE_KEYS } from '../src/session-model.ts';
import { KeyBar } from '../src/session-view.ts';

const realFetch = globalThis.fetch;
const realNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator')!;
afterEach(() => {
  globalThis.fetch = realFetch;
  Object.defineProperty(globalThis, 'navigator', realNavigator);
});

const bytes = (...n: number[]) => new Uint8Array(n).buffer;

test('base64url round-trips without padding or +/', () => {
  for (let n = 0; n < 6; n++) {
    const data = Uint8Array.from({ length: n }, (_, i) => 251 + i);
    const text = toBase64url(data);
    assert.doesNotMatch(text, /[+/=]/);
    assert.deepEqual(fromBase64url(text), data);
  }
});

/** Fake server + authenticator; `gated` says how the gated route answers each attempt. */
function fake(gated: Array<'ok' | 'reconfirm'>, cancel = false) {
  const calls: Array<{ path: string; header: string | undefined; body: unknown }> = [];
  globalThis.fetch = (async (path: string, init: RequestInit) => {
    calls.push({ path, header: (init.headers as Record<string, string>)['X-DevWeft-Reconfirm'], body: JSON.parse(init.body as string) });
    const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });
    if (path.endsWith('/challenge')) return json(200, { challenge: 'AQID', rpId: 'host', credentialIds: ['BAUG'] });
    if (path.endsWith('/assert')) return json(200, { assertionId: 'a-1' });
    return gated.shift() === 'ok' ? json(200, {}) : json(403, { error: { code: 'reconfirm-required', message: 'confirm' } });
  }) as typeof fetch;
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: { credentials: { get: async () => {
      if (cancel) throw Object.assign(new Error('x'), { name: 'NotAllowedError' });
      return { rawId: bytes(4, 5, 6), response: { authenticatorData: bytes(1), clientDataJSON: bytes(2), signature: bytes(3) } };
    } } },
  });
  return calls;
}

const gatedCall = () => withReconfirm('approve-merge', (h) => postJson('/gated', {}, h));

test('withReconfirm: no prompt when the first call passes', async () => {
  const calls = fake(['ok']);
  assert.equal((await gatedCall()).ok, true);
  assert.equal(calls.length, 1);
});

test('withReconfirm: confirms and retries with the assertion id', async () => {
  const calls = fake(['reconfirm', 'ok']);
  assert.equal((await gatedCall()).ok, true);
  assert.deepEqual(calls.map((c) => [c.path, c.header]), [
    ['/gated', undefined], ['/v1/remote/passkey/challenge', undefined], ['/v1/remote/passkey/assert', undefined], ['/gated', 'a-1'],
  ]);
  assert.deepEqual(calls[1]!.body, { route: 'approve-merge' });
  assert.deepEqual(calls[2]!.body, { credentialId: 'BAUG', authenticatorData: 'AQ', clientDataJSON: 'Ag', signature: 'Aw' });
});

test('withReconfirm: retries once only', async () => {
  const calls = fake(['reconfirm', 'reconfirm', 'ok']);
  assert.equal((await gatedCall()).ok, false);
  assert.equal(calls.filter((c) => c.path === '/gated').length, 2);
});

test('withReconfirm: a cancelled prompt changes nothing and says so', async () => {
  const calls = fake(['reconfirm'], true);
  const r = await gatedCall();
  assert.ok(!r.ok);
  assert.equal(r.serverMessage, 'Nothing changed. Passkey check cancelled.');
  assert.equal(calls.filter((c) => c.path === '/gated').length, 1);
});

test('capability reasons are explicit', () => {
  const ok: PhoneEnv = { secure: true, passkeyApi: true, pushApi: true, ios: false, standalone: false };
  assert.equal(passkeyProblem(ok), null);
  assert.equal(pushProblem(ok), null);
  assert.match(passkeyProblem({ ...ok, passkeyApi: false })!, /passkeys/);
  assert.match(passkeyProblem({ ...ok, secure: false })!, /https/);
  assert.match(pushProblem({ ...ok, secure: false })!, /https/);
  assert.match(pushProblem({ ...ok, pushApi: false })!, /does not support notifications/);
  assert.match(pushProblem({ ...ok, pushApi: false, ios: true })!, /home screen first/);
  assert.equal(pushProblem({ ...ok, ios: true, standalone: true }), null);
});

test('push text: titles per kind, urls match the app router', () => {
  const titles: Array<[string, string]> = [
    ['awaiting-review', 'Task t-1 needs review'], ['failed', 'Task t-1 failed'], ['stalled', 'Task t-1 is stuck'], ['worker-question', 'Task t-1 has a question'],
  ];
  for (const [kind, title] of titles) {
    const text = pushNotificationText({ kind, projectId: 'demo', taskId: 't-1' });
    assert.equal(text.title, title);
    assert.equal(text.url, `/${formatRoute({ section: 'tasks', projectId: 'demo', taskId: 't-1' })}`);
  }
  const merge = pushNotificationText({ kind: 'merge-ready', projectId: 'demo', taskId: 't-1' });
  assert.equal(merge.title, 'Project demo is ready to merge');
  assert.equal(merge.url, `/${formatRoute({ section: 'dashboard', projectId: 'demo' })}`);
});

test('key bar: every button maps to a named session key', () => {
  assert.deepEqual(PHONE_KEYS.map((k) => keyInput(k.data)?.keys?.[0]), ['Escape', 'Tab', 'C-c', 'Up', 'Down', 'Left', 'Right', 'Enter']);
  const html = renderToStaticMarkup(createElement(KeyBar, { disabled: false, onKey: () => {} }));
  assert.match(html, /aria-label="Send Ctrl-C"/);
  assert.equal(html.match(/<button/g)!.length, 8);
});
