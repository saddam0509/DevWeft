// R-U02b review item 8: a remote (paired) session must be refused 403 on
// EVERY provider/agent mutation route and on the owner attestation —
// even though remote principals may hold `read`+`approve` scopes, the
// registry mutations are loopback-human work (admit strips `local` from
// remote principals, so the `local`-scoped routes refuse at admission;
// the attestation route is `local`-scoped too and its handler re-checks
// the human principal). Reads stay available (remote `read` covers
// them). Real store + api server + pairing flow; fakes only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { chmodSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import http from 'node:http';
import { openStore } from '../store/index.ts';
import type { Store } from '../store/index.ts';
import { createApiServer, requireBearerToken } from './index.ts';
import type { ApiServer } from './index.ts';

const REMOTE_HOST = 'dw-phone.tailnet.example.test';
const REMOTE_ORIGIN = `https://${REMOTE_HOST}`;

interface Resp {
  status: number;
  headers: http.IncomingHttpHeaders;
  body: string;
  json: Record<string, unknown>;
}

function request(
  port: number,
  method: string,
  path: string,
  options: {
    headers?: Record<string, string>;
    body?: string | undefined;
    hostHeader?: string | undefined;
  } = {},
): Promise<Resp> {
  return new Promise((resolve, reject) => {
    const headers: Record<string, string> = {
      host: options.hostHeader ?? `127.0.0.1:${port}`,
      ...options.headers,
    };
    const req = http.request({ host: '127.0.0.1', port, method, path, headers }, (res) => {
      let data = '';
      res.on('data', (c: Buffer) => { data += c.toString('utf8'); });
      res.on('end', () => {
        let json: Record<string, unknown> = {};
        try { json = JSON.parse(data) as Record<string, unknown>; } catch { /* keep {} */ }
        resolve({ status: res.statusCode ?? 0, headers: res.headers, body: data, json });
      });
    });
    req.on('error', reject);
    req.end(options.body);
  });
}

interface World {
  dir: string;
  store: Store;
  server: ApiServer;
  port: number;
  token: string;
  execPath: string;
  remoteHeaders: Record<string, string>;
}

async function setup(): Promise<World> {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-pa-remote-'));
  const tokenFile = join(dir, 'config', 'api-token');
  const token = requireBearerToken(tokenFile);
  const store = openStore(join(dir, 'devweft.db'));
  const execPath = join(dir, 'fake-agent');
  writeFileSync(execPath, '#!/bin/sh\nexit 0\n');
  chmodSync(execPath, 0o755);

  let testCalls = 0;
  const server = createApiServer({
    store,
    tokenFile,
    remoteAccess: { allowedHosts: [REMOTE_HOST] },
    connectionTest: {
      test: async () => {
        testCalls += 1;
        return { ok: true, latencyMs: null, detail: 'connected', checkedAt: new Date().toISOString() };
      },
    },
    providerAgents: {
      catalogueIds: ['openai', 'anthropic'],
      sandboxFloor: 'L0',
    },
  });
  void testCalls;
  const { port } = await server.listen();

  // Seed rows the mutations will target.
  store.insertProvider({ id: 'acme', kind: 'custom', baseUrl: 'https://api.acme.example/v1', keyId: 'k-1', keyOrigin: 'https://api.acme.example' });
  store.insertProvider({ id: 'offp', kind: 'custom', baseUrl: 'https://off.example/v1', enabled: false });
  store.insertAgent({ id: 'my-cli', kind: 'custom-cli', command: [execPath], sandboxLevel: 'L1', enabled: false });
  store.insertAgent({ id: 'on-cli', kind: 'custom-cli', command: [execPath], sandboxLevel: 'L1', enabled: true });

  // Pair a real remote session (issue locally, redeem on the remote Host).
  const auth = { authorization: `Bearer ${token}`, 'content-type': 'application/json' };
  const pairing = await request(port, 'POST', '/v1/remote/pairing', { headers: auth, body: '{}' });
  assert.equal(pairing.status, 201, pairing.body);
  const code = pairing.json.code as string;
  const redeemed = await request(port, 'POST', '/v1/remote/pair', {
    hostHeader: REMOTE_HOST,
    headers: { origin: REMOTE_ORIGIN, 'content-type': 'application/json' },
    body: JSON.stringify({ code }),
  });
  assert.equal(redeemed.status, 200, redeemed.body);
  const setCookie = redeemed.headers['set-cookie'];
  const header = Array.isArray(setCookie) ? (setCookie[0] ?? '') : (setCookie ?? '');
  const m = /__Host-dw_remote=([^;]+)/.exec(header);
  assert.ok(m, `expected remote cookie in: ${header}`);
  const sid = m[1] as string;

  return {
    dir,
    store,
    server,
    port,
    token,
    execPath,
    remoteHeaders: {
      host: REMOTE_HOST,
      origin: REMOTE_ORIGIN,
      cookie: `__Host-dw_remote=${sid}`,
      'content-type': 'application/json',
    },
  };
}

async function teardown(w: World): Promise<void> {
  await w.server.close();
  w.store.close();
  rmSync(w.dir, { recursive: true, force: true });
}

function auditKinds(store: Store): string[] {
  return store.listEvents({ limit: 200 })
    .map((e) => e.kind)
    .filter((k) => k.startsWith('provider-') || k.startsWith('agent-'));
}

const MUTATIONS: Array<{ name: string; method: string; path: string; body?: string }> = [
  { name: 'provider create', method: 'POST', path: '/v1/providers', body: JSON.stringify({ id: 'newp', kind: 'custom', baseUrl: 'https://new.example/v1' }) },
  { name: 'provider update', method: 'PUT', path: '/v1/providers/acme', body: JSON.stringify({ displayName: 'Hacked' }) },
  { name: 'provider delete', method: 'DELETE', path: '/v1/providers/acme' },
  { name: 'provider enable', method: 'POST', path: '/v1/providers/offp/enable' },
  { name: 'provider disable', method: 'POST', path: '/v1/providers/acme/disable' },
  { name: 'agent create', method: 'POST', path: '/v1/agents', body: JSON.stringify({ id: 'evil-cli', kind: 'custom-cli', command: ['/bin/true'], sandboxLevel: 'L1' }) },
  { name: 'agent update', method: 'PUT', path: '/v1/agents/on-cli', body: JSON.stringify({ displayName: 'Hacked' }) },
  { name: 'agent delete', method: 'DELETE', path: '/v1/agents/on-cli' },
  { name: 'agent enable', method: 'POST', path: '/v1/agents/my-cli/enable' },
  { name: 'agent disable', method: 'POST', path: '/v1/agents/on-cli/disable' },
];

test('remote paired session gets 403 on every provider/agent mutation route (review item 8)', async () => {
  const w = await setup();
  try {
    // Reads are allowed (remote `read` covers GET): proves the session is
    // genuinely admitted, so each 403 below is authorization, not authn.
    const list = await request(w.port, 'GET', '/v1/providers', {
      hostHeader: REMOTE_HOST,
      headers: { origin: REMOTE_ORIGIN, cookie: w.remoteHeaders['cookie'] as string },
    });
    assert.equal(list.status, 200, list.body);

    for (const mut of MUTATIONS) {
      const res = await request(w.port, mut.method, mut.path, {
        hostHeader: REMOTE_HOST,
        headers: { ...w.remoteHeaders, ...(mut.body !== undefined ? {} : {}) },
        body: mut.body,
      });
      assert.equal(res.status, 403, `${mut.name}: expected 403, got ${res.status} ${res.body}`);
    }

    // ADR-046: provider test is `operate`, not a registry mutation. A read/approve
    // session is refused; a freshly paired one is admitted.
    const probe = () => request(w.port, 'POST', '/v1/providers/acme/test', {
      hostHeader: REMOTE_HOST,
      headers: w.remoteHeaders,
      body: '{}',
    });
    const admitted = await probe();
    assert.equal(admitted.status, 200, admitted.body);
    const sid = (w.remoteHeaders['cookie'] as string).split('=')[1] as string;
    const idHash = createHash('sha256').update(sid).digest('hex');
    const paired = w.store.getRemoteSession(idHash);
    assert.ok(paired);
    w.store.addRemoteSession(idHash, { expiresAt: paired.expiresAt, scopes: ['read', 'approve'] });
    assert.equal((await probe()).status, 403);

    // Nothing mutated, nothing audited.
    assert.equal(w.store.getProvider('newp'), null);
    assert.equal(w.store.getProvider('acme')?.displayName, null);
    assert.equal(w.store.getProvider('acme')?.enabled, true);
    assert.equal(w.store.getProvider('offp')?.enabled, false);
    assert.equal(w.store.getAgent('evil-cli'), null);
    assert.equal(w.store.getAgent('my-cli')?.enabled, false);
    assert.equal(w.store.getAgent('on-cli')?.enabled, true);
    assert.ok(w.store.getAgent('on-cli') !== null);
    assert.deepEqual(auditKinds(w.store), [], 'no registry audit events from remote mutations');
  } finally {
    await teardown(w);
  }
});

test('remote paired session gets 403 on the owner attestation write (review item 8)', async () => {
  const w = await setup();
  try {
    const res = await request(w.port, 'POST', '/v1/overlay/entries', {
      hostHeader: REMOTE_HOST,
      headers: w.remoteHeaders,
      body: JSON.stringify({
        entry: { provider: 'acme', model: 'm1', cost: { input: 0, output: 0 } },
        confirmation: { reviewedBy: 'phone', acknowledged: true, evidence: 'checked' },
      }),
    });
    assert.equal(res.status, 403, res.body);
    // No attestation joined: the provider row carries no attested origin.
    assert.equal(w.store.getProvider('acme')?.attestedOrigin, null);
  } finally {
    await teardown(w);
  }
});

test('bearer token over a remote Host is refused before any registry mutation runs (review item 8)', async () => {
  const w = await setup();
  try {
    const res = await request(w.port, 'POST', '/v1/providers/acme/disable', {
      hostHeader: REMOTE_HOST,
      headers: {
        origin: REMOTE_ORIGIN,
        authorization: `Bearer ${w.token}`,
        'content-type': 'application/json',
      },
    });
    assert.equal(res.status, 403, res.body);
    assert.equal(w.store.getProvider('acme')?.enabled, true);
    assert.deepEqual(auditKinds(w.store), []);
  } finally {
    await teardown(w);
  }
});
