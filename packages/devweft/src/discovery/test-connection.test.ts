import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { createConnectionTester } from './test-connection.ts';
import { createLoopbackHttpProbe } from './detect.ts';
import { createOutboundProbe } from './outbound-probe.ts';
import type { HttpProbe } from './types.ts';

// M9-03 (ADR-041 decision 5): the connection test makes exactly one minimal
// list-models call, 10 s timeout, key from vault seam or env, and never
// stores or returns response content. Fakes are in-test loopback servers.

interface FakeHttp {
  server: Server;
  port: number;
  hits: Array<{ url: string; auth: string | undefined }>;
  close(): Promise<void>;
}

async function startFake(handler: (auth: string | undefined, res: ServerResponse) => void): Promise<FakeHttp> {
  const hits: FakeHttp['hits'] = [];
  const server = createServer((req, res) => {
    hits.push({ url: req.url ?? '', auth: req.headers.authorization });
    handler(req.headers.authorization, res);
  });
  await new Promise<void>((resolve) => { server.listen(0, '127.0.0.1', resolve); });
  const port = (server.address() as AddressInfo).port;
  return {
    server,
    port,
    hits,
    close: () => new Promise<void>((resolve) => { server.close(() => resolve()); server.closeAllConnections?.(); }),
  };
}

function json(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(JSON.stringify(body));
}

const BASE_PORTS = { omniroute: 20128, magpie: 3425, ollama: 11434, lmstudio: 1234 };

test('2xx with a model list reports ok with latency and checkedAt; content absent', async () => {
  const fake = await startFake((_auth, res) => json(res, 200, {
    data: [{ id: 'model-a' }, { id: 'model-b' }],
    secret_field: 'RESPONSE-SECRET-SHOULD-NEVER-APPEAR',
  }));
  try {
    const tester = createConnectionTester({
      httpProbe: createLoopbackHttpProbe(),
      env: {},
      ports: { ...BASE_PORTS, omniroute: fake.port },
    });
    const result = await tester.test({ providerId: 'omniroute' });
    assert.equal(result.ok, true, result.detail);
    assert.equal(typeof result.latencyMs, 'number');
    assert.ok((result.latencyMs as number) >= 0);
    assert.match(result.checkedAt, /^\d{4}-\d{2}-\d{2}T/);
    assert.match(result.detail, /2 models listed/);
    assert.ok(!JSON.stringify(result).includes('RESPONSE-SECRET'));
    assert.equal(fake.hits.length, 1, 'exactly one call');
    assert.equal(fake.hits[0]?.url, '/v1/models');
  } finally {
    await fake.close();
  }
});

test('401 names the key as rejected and leaks neither key nor body', async () => {
  const fake = await startFake((_auth, res) => json(res, 401, { error: 'BODY-SECRET' }));
  try {
    const tester = createConnectionTester({
      httpProbe: createLoopbackHttpProbe(),
      env: { OPENAI_API_KEY: 'sk-test-key-value' },
      ports: BASE_PORTS,
    });
    // openai resolves to its hosted base; inject a probe that rewrites to the fake.
    const rewriting: HttpProbe = {
      async getJson(url, opts) {
        return createLoopbackHttpProbe().getJson(`http://127.0.0.1:${fake.port}/v1/models`, opts);
      },
    };
    const withProbe = createConnectionTester({ httpProbe: rewriting, env: { OPENAI_API_KEY: 'sk-test-key-value' }, ports: BASE_PORTS });
    void tester;
    const result = await withProbe.test({ providerId: 'openai' });
    assert.equal(result.ok, false);
    assert.match(result.detail, /rejected the key/);
    assert.ok(!JSON.stringify(result).includes('sk-test-key-value'), 'key leaked into result');
    assert.ok(!JSON.stringify(result).includes('BODY-SECRET'), 'response content leaked');
    assert.equal(fake.hits[0]?.auth, 'Bearer sk-test-key-value', 'env key sent as bearer');
  } finally {
    await fake.close();
  }
});

test('vault seam keyId wins over the environment key', async () => {
  const fake = await startFake((_auth, res) => json(res, 200, { data: [{ id: 'm' }] }));
  try {
    const rewriting: HttpProbe = {
      async getJson(url, opts) {
        return createLoopbackHttpProbe().getJson(`http://127.0.0.1:${fake.port}/v1/models`, opts);
      },
    };
    const tester = createConnectionTester({
      httpProbe: rewriting,
      env: { OPENAI_API_KEY: 'env-key-should-not-win' },
      resolveKey: async (keyId) => (keyId === 'vault-1' ? 'vault-secret-key' : null),
      ports: BASE_PORTS,
    });
    const result = await tester.test({ providerId: 'openai', keyId: 'vault-1' });
    assert.equal(result.ok, true, result.detail);
    assert.equal(fake.hits[0]?.auth, 'Bearer vault-secret-key');
  } finally {
    await fake.close();
  }
});

test('unreachable endpoint fails with null latency', async () => {
  // Bind then close to get a refused loopback port.
  const fake = await startFake((_a, res) => json(res, 200, { data: [] }));
  const port = fake.port;
  await fake.close();
  const tester = createConnectionTester({
    httpProbe: createLoopbackHttpProbe(),
    env: {},
    ports: { ...BASE_PORTS, magpie: port },
  });
  const result = await tester.test({ providerId: 'magpie' });
  assert.equal(result.ok, false);
  assert.equal(result.latencyMs, null);
  assert.match(result.detail, /Could not reach/);
});

test('slow endpoint times out instead of hanging', async () => {
  const fake = await startFake((_auth, res) => {
    const t = setTimeout(() => { try { json(res, 200, { data: [] }); } catch { /* gone */ } }, 15_000);
    t.unref?.();
  });
  try {
    const tester = createConnectionTester({
      httpProbe: createLoopbackHttpProbe(),
      env: {},
      ports: { ...BASE_PORTS, omniroute: fake.port },
    });
    const started = Date.now();
    const result = await tester.test({ providerId: 'omniroute' });
    assert.equal(result.ok, false);
    assert.equal(result.latencyMs, null);
    // 10s timeout is the contract; allow generous headroom for slow CI.
    assert.ok(Date.now() - started < 15_000, 'did not hang past the timeout');
  } finally {
    await fake.close();
  }
});

test('unknown provider makes no network call', async () => {
  let calls = 0;
  const counting: HttpProbe = {
    async getJson() {
      calls += 1;
      return null;
    },
  };
  const tester = createConnectionTester({ httpProbe: counting, env: {}, ports: BASE_PORTS });
  const result = await tester.test({ providerId: 'no-such-provider' });
  assert.equal(result.ok, false);
  assert.equal(result.latencyMs, null);
  assert.match(result.detail, /Unknown provider/);
  assert.equal(calls, 0, 'no request issued');
});

test('ollama test reads /api/tags and counts models', async () => {
  const fake = await startFake((_auth, res) => json(res, 200, {
    models: [{ name: 'llama3.1:8b', size: 1 }, { name: 'qwen2.5:7b', size: 2 }],
  }));
  try {
    const tester = createConnectionTester({
      httpProbe: createLoopbackHttpProbe(),
      env: {},
      ports: { ...BASE_PORTS, ollama: fake.port },
    });
    const result = await tester.test({ providerId: 'ollama' });
    assert.equal(result.ok, true, result.detail);
    assert.match(result.detail, /2 models listed/);
    assert.equal(fake.hits[0]?.url, '/api/tags');
  } finally {
    await fake.close();
  }
});

// --- R-U02b registered-endpoint resolution (design §5) ---

test('a registered custom provider resolves to its stored baseUrl via the outbound probe (scenario: Explicit test resolves the registered endpoint)', async () => {
  const seen: string[] = [];
  const outbound = createOutboundProbe({
    resolve: async () => ['93.184.216.34'],
    connect: async (input) => {
      seen.push(`${input.ip}:${input.port}${input.path}`);
      return { status: 200, body: { data: [{ id: 'm1' }] } };
    },
  });
  const tester = createConnectionTester({
    env: { ACME_API_KEY: 'env-secret-must-not-be-used' },
    ports: BASE_PORTS,
    outboundProbe: outbound,
    registeredEndpoint: (id) => (id === 'acme'
      ? { baseUrl: 'https://api.acme.example/v1', kind: 'custom', keyId: 'k-1' }
      : null),
    resolveKey: async (keyId) => (keyId === 'k-1' ? 'vault-bound-secret' : null),
  });
  const result = await tester.test({ providerId: 'acme' });
  assert.equal(result.ok, true, result.detail);
  assert.deepEqual(seen, ['93.184.216.34:443/v1/models']);
});

test('a custom id gets NO PROVIDER_ENV_VARS fallback (design §5)', async () => {
  let authSeen: string | undefined;
  const outbound = createOutboundProbe({
    resolve: async () => ['93.184.216.34'],
    connect: async (input) => {
      authSeen = input.headers.authorization;
      return { status: 200, body: { data: [] } };
    },
  });
  const tester = createConnectionTester({
    env: { OPENAI_API_KEY: 'env-openai-secret' },
    ports: BASE_PORTS,
    outboundProbe: outbound,
    registeredEndpoint: (id) => (id === 'openai'
      ? { baseUrl: 'https://api.acme.example/v1', kind: 'custom', keyId: null }
      : null),
  });
  const result = await tester.test({ providerId: 'openai' });
  assert.equal(result.ok, true, result.detail);
  assert.equal(authSeen, undefined, 'no env fallback key for a custom id');
});

test('an unbound key is never sent after a baseUrl change (scenario: Base URL change unbinds the key)', async () => {
  let authSeen: string | undefined;
  let resolvedKeys = 0;
  const outbound = createOutboundProbe({
    resolve: async () => ['93.184.216.34'],
    connect: async (input) => {
      authSeen = input.headers.authorization;
      return { status: 401, body: null };
    },
  });
  const tester = createConnectionTester({
    env: {},
    ports: BASE_PORTS,
    outboundProbe: outbound,
    // The stored record after the edit: keyId cleared by the API layer.
    registeredEndpoint: () => ({ baseUrl: 'https://api.other.example/v1', kind: 'custom', keyId: null }),
    resolveKey: async (keyId) => {
      resolvedKeys += 1;
      void keyId;
      return 'stale-secret';
    },
  });
  const result = await tester.test({ providerId: 'acme' });
  assert.equal(result.ok, false);
  assert.match(result.detail, /rejected the key/);
  assert.equal(resolvedKeys, 0, 'no key was resolved for the new origin');
  assert.equal(authSeen, undefined);
  assert.ok(!JSON.stringify(result).includes('stale-secret'));
});

test('outbound refusal detail names the address class without any key (scenario: Private-address endpoint is refused)', async () => {
  let connections = 0;
  const outbound = createOutboundProbe({
    resolve: async () => ['169.254.169.254'],
    connect: async () => {
      connections += 1;
      return { status: 200, body: { data: [] } };
    },
  });
  const tester = createConnectionTester({
    env: {},
    ports: BASE_PORTS,
    outboundProbe: outbound,
    registeredEndpoint: () => ({ baseUrl: 'https://169.254.169.254/', kind: 'custom', keyId: 'k-9' }),
    resolveKey: async () => 'sk-never-sent',
  });
  const result = await tester.test({ providerId: 'evil' });
  assert.equal(result.ok, false);
  assert.match(result.detail, /169\.254\.169\.254/);
  assert.equal(connections, 0);
  assert.ok(!JSON.stringify(result).includes('sk-never-sent'));
});

test('a registered local provider goes through the loopback probe (scenario: Local kind permits loopback http)', async () => {
  const fake = await startFake((_auth, res) => json(res, 200, { data: [{ id: 'llama' }] }));
  try {
    const tester = createConnectionTester({
      env: {},
      ports: BASE_PORTS,
      registeredEndpoint: () => ({ baseUrl: `http://127.0.0.1:${fake.port}`, kind: 'local', keyId: null }),
    });
    const result = await tester.test({ providerId: 'ollama-local' });
    assert.equal(result.ok, true, result.detail);
    assert.equal(fake.hits.length, 1);
  } finally {
    await fake.close();
  }
});

// CORRECTION 1: `providers test omniroute` must reach the instance OpenCode
// is configured with, not the documented port — the serve wiring passes the
// discovered endpoints and they take precedence over the configured ports.
test('config-discovered gateway endpoint wins over the configured port', async () => {
  const fake = await startFake((_auth, res) => json(res, 200, { data: [{ id: 'omni/auto' }] }));
  try {
    const tester = createConnectionTester({
      httpProbe: createLoopbackHttpProbe(),
      env: {},
      ports: BASE_PORTS, // documented 20128 — nothing is listening there in this test
      discoveredEndpoints: { omniroute: `http://127.0.0.1:${fake.port}` },
    });
    const result = await tester.test({ providerId: 'omniroute' });
    assert.equal(result.ok, true, result.detail);
    assert.equal(fake.hits.length, 1);
    assert.equal(fake.hits[0]?.url, '/v1/models');
  } finally {
    await fake.close();
  }
});

test('an id with no endpoint of its own is tested via the gateway, and the result says so', async () => {
  const fake = await startFake((_auth, res) => json(res, 401, { error: 'no key' }));
  try {
    const tester = createConnectionTester({ httpProbe: createLoopbackHttpProbe(), env: {}, ports: BASE_PORTS, gatewayBaseUrl: `http://127.0.0.1:${fake.port}/v1` });
    const result = await tester.test({ providerId: 'not-a-registered-id' });
    assert.equal(result.ok, false);
    assert.match(result.detail, /^Via the gateway \(not-a-registered-id has no endpoint of its own\): The endpoint rejected the key/);
    assert.equal(fake.hits[0]?.url, '/v1/models');
    // A direct id (omniroute) keeps the plain wording.
    const direct = createConnectionTester({ httpProbe: createLoopbackHttpProbe(), env: {}, ports: { ...BASE_PORTS, omniroute: fake.port } });
    assert.match((await direct.test({ providerId: 'omniroute' })).detail, /^The endpoint rejected the key/);
  } finally {
    await fake.close();
  }
});
