// Settings › Security model (R-N05, DW-019/DW-023; ADR-027/018/019):
// remote-access state parses from GET /v1/remote/access (hashes only),
// the pairing code has a hard lifecycle — visible before expiry, removed
// at/after expiry — and a 403 refusal maps to the not-admitted state
// with no mutation control. Stubbed fetch — no network.
import { test } from 'node:test';
import assert from 'node:assert/strict';

interface StubResponse {
  status: number;
  body: unknown;
}

async function withFetch<T>(
  respond: (url: string, init?: RequestInit) => StubResponse,
  fn: (calls: Array<{ url: string; init?: RequestInit }>) => Promise<T>,
): Promise<T> {
  const calls: Array<{ url: string; init?: RequestInit }> = [];
  const original = globalThis.fetch;
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    calls.push({ url, init });
    const r = respond(url, init);
    return new Response(JSON.stringify(r.body), {
      status: r.status,
      headers: { 'content-type': 'application/json' },
    });
  }) as typeof fetch;
  try {
    return await fn(calls);
  } finally {
    globalThis.fetch = original;
  }
}

const ACCESS_BODY = {
  enabled: true,
  allowedHosts: ['phone.example.test'],
  sessions: [
    { idHash: 'a'.repeat(64), createdAt: 1700000000000, expiresAt: 1700043200000 },
    { idHash: 'b'.repeat(64), createdAt: 1700001000000, expiresAt: 1700044200000 },
  ],
};

test('parseRemoteAccess reads mode, hosts and hashed sessions verbatim', async () => {
  const mod = await import('../src/security-model.ts');
  const view = mod.parseRemoteAccess(ACCESS_BODY);
  assert.ok(view);
  assert.equal(view.enabled, true);
  assert.deepEqual(view.allowedHosts, ['phone.example.test']);
  assert.equal(view.sessions.length, 2);
  assert.equal(view.sessions[0]?.idHash, 'a'.repeat(64));
  assert.equal(mod.sessionPrefix(view.sessions[0]!.idHash), 'aaaaaaaaaaaa');
  assert.equal(mod.remoteModeLine(view), 'On — phone.example.test');
});

test('remote mode off by default renders the off line, never public', async () => {
  const mod = await import('../src/security-model.ts');
  const view = mod.parseRemoteAccess({ enabled: false, allowedHosts: [], sessions: [] });
  assert.ok(view);
  assert.equal(mod.remoteModeLine(view), 'Off');
});

test('malformed access bodies parse to null (unavailable, not fixtures)', async () => {
  const mod = await import('../src/security-model.ts');
  assert.equal(mod.parseRemoteAccess(null), null);
  assert.equal(mod.parseRemoteAccess({}), null);
  assert.equal(mod.parseRemoteAccess({ enabled: 'yes' }), null);
  assert.equal(mod.parseRemoteAccess({ enabled: true, allowedHosts: 'x', sessions: [] }), null);
});

test('pairing code is visible before expiry and removed at expiry', async () => {
  const mod = await import('../src/security-model.ts');
  const issued = mod.parsePairingIssued({ code: 'AbC123_-xyz', expiresAt: 300000 });
  assert.ok(issued);
  assert.equal(mod.pairingCodeVisible(issued, 0), true);
  assert.equal(mod.pairingCodeVisible(issued, 299999), true);
  assert.equal(mod.pairingCodeVisible(issued, 300000), false);
  assert.equal(mod.pairingCodeVisible(issued, 300001), false);
  assert.equal(mod.pairingCodeVisible(null, 0), false);
  assert.equal(mod.pairingCountdownLabel(issued, 0), 'Expires in 5:00');
  assert.equal(mod.pairingCountdownLabel(issued, 61000), 'Expires in 3:59');
  assert.equal(mod.pairingCountdownLabel(issued, 300000), '');
});

test('malformed pairing bodies parse to null (no code shown)', async () => {
  const mod = await import('../src/security-model.ts');
  assert.equal(mod.parsePairingIssued(null), null);
  assert.equal(mod.parsePairingIssued({ code: 42, expiresAt: 1 }), null);
  assert.equal(mod.parsePairingIssued({ code: 'x' }), null);
  assert.equal(mod.parsePairingIssued({ code: '', expiresAt: 1 }), null);
});

test('GET /v1/remote/access loads through the client into the parsed view', async () => {
  const api = await import('../src/api.ts');
  const mod = await import('../src/security-model.ts');
  await withFetch(
    (url) => (url.includes('/v1/remote/access') ? { status: 200, body: ACCESS_BODY } : { status: 404, body: { error: { code: 'not-found', message: 'no' } } }),
    async (calls) => {
      const result = await api.getRemoteAccess();
      assert.equal(result.ok, true);
      if (result.ok) {
        const view = mod.parseRemoteAccess(result.value);
        assert.equal(view?.sessions.length, 2);
      }
      assert.equal(calls.length, 1);
    },
  );
});

test('403 on the access route maps to not-admitted (no controls behind it)', async () => {
  const api = await import('../src/api.ts');
  const mod = await import('../src/security-model.ts');
  await withFetch(
    () => ({ status: 403, body: { error: { code: 'insufficient-scope', message: 'principal lacks the required scope' } } }),
    async () => {
      const result = await api.getRemoteAccess();
      assert.equal(result.ok, false);
      if (!result.ok) {
        assert.equal(result.failure.kind, 'not-admitted');
        assert.equal(mod.canMutate(result.failure), false);
      }
    },
  );
});

test('issuePairingCode posts once and returns the code only on a well-formed 2xx', async () => {
  const api = await import('../src/api.ts');
  await withFetch(
    (url) => (url.includes('/v1/remote/pairing') ? { status: 201, body: { code: 'one-time-code', expiresAt: 999 } } : { status: 404, body: {} }),
    async (calls) => {
      const result = await api.issuePairingCode();
      assert.equal(result.ok, true);
      if (result.ok) assert.equal(result.value.code, 'one-time-code');
      assert.equal(calls.length, 1);
      assert.equal(calls[0]?.init?.method, 'POST');
    },
  );
});

test('issuePairingCode refusal rides the server message and shows no code', async () => {
  const api = await import('../src/api.ts');
  await withFetch(
    () => ({ status: 403, body: { error: { code: 'insufficient-scope', message: 'local principal required' } } }),
    async () => {
      const result = await api.issuePairingCode();
      assert.equal(result.ok, false);
      if (!result.ok) assert.equal(result.failure.kind, 'not-admitted');
    },
  );
});

test('revokeRemoteSession posts the idHash once', async () => {
  const api = await import('../src/api.ts');
  await withFetch(
    (url) => (url.includes('/v1/remote/revoke') ? { status: 200, body: { revoked: 1 } } : { status: 404, body: {} }),
    async (calls) => {
      const result = await api.revokeRemoteSession('c'.repeat(64));
      assert.equal(result.ok, true);
      assert.equal(calls.length, 1);
      const body = JSON.parse(String(calls[0]?.init?.body ?? '{}')) as Record<string, unknown>;
      assert.equal(body.idHash, 'c'.repeat(64));
    },
  );
});

test('policy summary renders spend, sandbox and approval values or --', async () => {
  const mod = await import('../src/security-model.ts');
  assert.deepEqual(
    mod.policyRows({ spendPolicy: 'free-only', approvalMode: 'manual' }, 'L1 (bubblewrap)'),
    [
      { label: 'Spend policy', value: 'free-only' },
      { label: 'Sandbox level', value: 'L1 (bubblewrap)' },
      { label: 'Approval default', value: 'manual' },
    ],
  );
  assert.deepEqual(
    mod.policyRows(null, null).map((r) => r.value),
    ['--', '--', '--'],
  );
});
