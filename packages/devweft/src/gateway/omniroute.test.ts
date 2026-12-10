// OmniRoute gateway adapter (M2-05, #36): tests first, using recorded JSON
// fixtures and an in-process loopback stub server. No live OmniRoute, no
// non-loopback network, no credentials.
import { createServer } from 'node:http';
import type { IncomingMessage, Server, ServerResponse } from 'node:http';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Platform } from '../platform/index.ts';
import { resolveGatewayRoute } from '../models/index.ts';
import { createOmniRouteGateway } from './omniroute.ts';
import type { Gateway, GatewayRouteRequest } from './index.ts';

// Recorded shape from omniroute@3.8.54: `GET /api/combos` returns the combo
// list; each combo carries `name` and authored `models[]` steps (string
// "provider/model" or structured step objects). See design.md.
const COMBOS = {
  combos: [
    {
      id: 'c1',
      name: 'worker-free',
      strategy: 'priority',
      models: ['acme/tool-1', { kind: 'model', providerId: 'gw-beta', model: 'tool-2' }],
    },
    {
      name: 'nested-alias',
      strategy: 'priority',
      models: [{ kind: 'combo-ref', comboName: 'worker-free' }],
    },
    {
      name: 'wildcard-alias',
      strategy: 'priority',
      models: ['acme/*'],
    },
    {
      name: 'auto-alias',
      strategy: 'auto',
      models: ['acme/tool-1'],
    },
    {
      name: 'capability-alias',
      strategy: 'priority',
      models: ['acme/tool-1'],
      routes: { chat: { models: ['acme/other-9'] } },
    },
    { name: 'empty-alias', strategy: 'priority', models: [] },
  ],
};

interface SeenRequest {
  method?: string | undefined;
  url?: string | undefined;
  authorization?: string | undefined;
}

async function stubServer(
  handler: (req: IncomingMessage, res: ServerResponse) => void,
): Promise<{ baseUrl: string; server: Server; seen: SeenRequest[] }> {
  const seen: SeenRequest[] = [];
  const server = createServer((req, res) => {
    seen.push({ method: req.method, url: req.url, authorization: req.headers.authorization });
    handler(req, res);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  const port = typeof address === 'object' && address !== null ? address.port : 0;
  return { baseUrl: `http://127.0.0.1:${port}`, server, seen };
}

function jsonResponse(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(typeof body === 'string' ? body : JSON.stringify(body));
}

async function withGateway<T>(
  handler: (req: IncomingMessage, res: ServerResponse) => void,
  run: (gateway: Gateway, seen: SeenRequest[], baseUrl: string) => Promise<T>,
  options?: { token?: string; timeoutMs?: number },
): Promise<T> {
  const { baseUrl, server, seen } = await stubServer(handler);
  const gateway = createOmniRouteGateway({ baseUrl, token: options?.token, timeoutMs: options?.timeoutMs });
  try {
    return await run(gateway, seen, baseUrl);
  } finally {
    gateway.close();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

const unknown = (alias: string): GatewayRouteRequest => ({ alias, members: undefined });

test('authored string steps become members in combo order', async () => {
  await withGateway(
    (_req, res) => jsonResponse(res, 200, COMBOS),
    async (gateway) => {
      const route = await gateway.resolveRoute('worker-free');
      assert.equal(route.alias, 'worker-free');
      assert.deepEqual(route.members, [
        { provider: 'acme', model: 'tool-1' },
        { provider: 'gw-beta', model: 'tool-2' },
      ]);
    },
  );
});

test('explicit providerId distinct from the prefix is the canonical provider', async () => {
  const body = {
    combos: [
      {
        name: 'aliased',
        strategy: 'priority',
        models: [{ provider: 'gw-acme', providerId: 'acme', model: 'tool-1' }],
      },
    ],
  };
  await withGateway(
    (_req, res) => jsonResponse(res, 200, body),
    async (gateway) => {
      const route = await gateway.resolveRoute('aliased');
      assert.deepEqual(route.members, [{ provider: 'gw-acme', model: 'tool-1', canonicalProvider: 'acme' }]);
    },
  );
});

test('adapter members feed resolveGatewayRoute like fixture evidence', async () => {
  await withGateway(
    (_req, res) => jsonResponse(res, 200, COMBOS),
    async (gateway) => {
      const route = await gateway.resolveRoute('worker-free');
      const resolved = resolveGatewayRoute(route, {}, {
        role: 'worker',
        minContext: 0,
        now: 0,
        policy: { spend: 'free-only', approvedUnknown: new Set() },
        project: { trainingConsent: true },
      });
      assert.equal(resolved.members.length, 2);
      assert.equal(resolved.members[0]?.candidate.canonicalProvider, 'acme');
      assert.equal(resolved.members[0]?.candidate.canonicalProviderSource, 'requested');
    },
  );
});

test('combo-ref, wildcard, dynamic strategy and capability routes stay unknown', async () => {
  await withGateway(
    (_req, res) => jsonResponse(res, 200, COMBOS),
    async (gateway) => {
      for (const alias of ['nested-alias', 'wildcard-alias', 'auto-alias', 'capability-alias']) {
        assert.deepEqual(await gateway.resolveRoute(alias), unknown(alias), alias);
      }
    },
  );
});

test('missing alias, duplicate names and empty alias stay unknown', async () => {
  const dupes = {
    combos: [
      { name: 'dup', models: ['acme/tool-1'] },
      { name: 'dup', models: ['acme/tool-2'] },
    ],
  };
  await withGateway(
    (_req, res) => jsonResponse(res, 200, dupes),
    async (gateway) => {
      assert.deepEqual(await gateway.resolveRoute('absent'), unknown('absent'));
      assert.deepEqual(await gateway.resolveRoute('dup'), unknown('dup'));
      assert.deepEqual(await gateway.resolveRoute(''), unknown(''));
    },
  );
});

test('explicitly empty combo models stay an explicit empty route', async () => {
  await withGateway(
    (_req, res) => jsonResponse(res, 200, COMBOS),
    async (gateway) => {
      assert.deepEqual(await gateway.resolveRoute('empty-alias'), { alias: 'empty-alias', members: [] });
    },
  );
});

test('only GET is sent, to /api/combos, with the injected Bearer token', async () => {
  await withGateway(
    (_req, res) => jsonResponse(res, 200, COMBOS),
    async (gateway, seen) => {
      await gateway.resolveRoute('worker-free');
      assert.equal(seen.length, 1);
      assert.equal(seen[0]?.method, 'GET');
      assert.equal(seen[0]?.url, '/api/combos');
      assert.equal(seen[0]?.authorization, 'Bearer test-token');
    },
    { token: 'test-token' },
  );
});

test('non-2xx, malformed JSON and malformed shapes stay unknown', async () => {
  const cases: Array<[string, (res: ServerResponse) => void]> = [
    ['status 500', (res) => jsonResponse(res, 500, { error: 'boom' })],
    ['not json', (res) => jsonResponse(res, 200, 'not json')],
    ['no combos field', (res) => jsonResponse(res, 200, { nope: true })],
    ['combo without models', (res) => jsonResponse(res, 200, { combos: [{ name: 'x' }] })],
    ['model without provider', (res) => jsonResponse(res, 200, { combos: [{ name: 'x', models: ['tool-1'] }] })],
  ];
  for (const [label, respond] of cases) {
    await withGateway(
      (_req, res) => respond(res),
      async (gateway) => {
        assert.deepEqual(await gateway.resolveRoute('x'), unknown('x'), label);
      },
    );
  }
});

test('unreachable gateway stays unknown instead of throwing', async () => {
  const gateway = createOmniRouteGateway({ baseUrl: 'http://127.0.0.1:1', timeoutMs: 250 });
  try {
    assert.deepEqual(await gateway.resolveRoute('worker-free'), unknown('worker-free'));
  } finally {
    gateway.close();
  }
});

test('slow gateway times out into unknown topology', async () => {
  await withGateway(
    (_req, res) => {
      // Respond after the client timeout; the socket may already be gone.
      setTimeout(() => {
        if (!res.destroyed) jsonResponse(res, 200, COMBOS);
      }, 150).unref();
    },
    async (gateway) => {
      assert.deepEqual(await gateway.resolveRoute('worker-free'), unknown('worker-free'));
    },
    { timeoutMs: 50 },
  );
});

test('non-loopback base URL is refused before any request', async () => {
  assert.throws(
    () => createOmniRouteGateway({ baseUrl: 'http://example.com:20128' }),
    /loopback/,
  );
  assert.throws(
    () => createOmniRouteGateway({ baseUrl: 'http://192.168.1.10:20128' }),
    /loopback/,
  );
  assert.throws(
    () => createOmniRouteGateway({ baseUrl: 'ftp://127.0.0.1:20128' }),
    /http/,
  );
});

test('destination is registered with the platform and removed on close', async () => {
  const { baseUrl, server } = await stubServer((_req, res) => jsonResponse(res, 200, COMBOS));
  const gateway = createOmniRouteGateway({ baseUrl });
  try {
    const destination = `GET ${baseUrl}/api/combos`;
    const during = Platform.doctor();
    assert.ok(during.outboundDestinations.includes(destination), during.outboundDestinations.join(','));
    gateway.close();
    const after = Platform.doctor();
    assert.ok(!after.outboundDestinations.includes(destination), after.outboundDestinations.join(','));
  } finally {
    gateway.close();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test('redirects are refused, so the loopback-only rule cannot be bypassed', async () => {
  await withGateway(
    (req, res) => {
      if (req.url === '/api/combos') {
        res.writeHead(302, { location: '/elsewhere' });
        res.end();
        return;
      }
      jsonResponse(res, 200, [{ name: 'free', models: ['acme/model-a'] }]);
    },
    async (gateway, seen) => {
      assert.deepEqual(await gateway.resolveRoute('free'), unknown('free'));
      assert.deepEqual(seen.map((r) => r.url), ['/api/combos']);
    },
  );
});
