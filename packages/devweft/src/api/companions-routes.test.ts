import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import http from 'node:http';
import { openStore } from '../store/index.ts';
import { companionInstallGuidance, listDesignCompanions } from '../companions/index.ts';
import type { CompanionDetection, CompanionView, InstallGuidance } from '../companions/index.ts';
import { createApiServer, requireBearerToken } from './index.ts';
import type { ApiServer } from './index.ts';

// R-P01d (DW-025; ADR-017, ADR-018, ADR-028): the design-companions read
// surface on the loopback API. Every route is GET-only and read-scope; the
// seam is injected (absent ⇒ 501, failing ⇒ 503); an unknown companion id is
// refused (fail closed, never a fabricated row); guidance text is served
// unchanged. Nothing here downloads, installs, launches or writes.

interface Resp { status: number; body: string }

function requestBody(port: number, method: string, path: string, token: string | undefined, body: string): Promise<Resp> {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        host: '127.0.0.1', port, method, path,
        headers: {
          host: `127.0.0.1:${port}`,
          'content-type': 'application/json',
          ...(token !== undefined ? { authorization: `Bearer ${token}` } : {}),
        },
      },
      (res) => {
        let data = '';
        res.on('data', (c: Buffer) => { data += c.toString('utf8'); });
        res.on('end', () => resolve({ status: res.statusCode ?? 0, body: data }));
      },
    );
    req.on('error', reject);
    req.end(body);
  });
}

function request(port: number, method: string, path: string, token?: string): Promise<Resp> {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        host: '127.0.0.1', port, method, path,
        headers: {
          host: `127.0.0.1:${port}`,
          ...(token !== undefined ? { authorization: `Bearer ${token}` } : {}),
        },
      },
      (res) => {
        let data = '';
        res.on('data', (c: Buffer) => { data += c.toString('utf8'); });
        res.on('end', () => resolve({ status: res.statusCode ?? 0, body: data }));
      },
    );
    req.on('error', reject);
    req.end();
  });
}

interface SeamOpts {
  companions?: boolean;
  catalogue?: () => CompanionView[];
  detect?: (id: string) => Promise<CompanionDetection>;
  guidance?: (id: string) => InstallGuidance;
  checkDispatch?: (input: {
    companionId: string;
    provider?: string | undefined;
    model?: string | undefined;
  }) => Promise<unknown>;
  launch?: (input: {
    companionId: string;
    provider?: string | undefined;
    model?: string | undefined;
  }) => Promise<unknown>;
}

async function withServer(
  fn: (ctx: { port: number; token: string }) => Promise<void>,
  options: SeamOpts = {},
): Promise<void> {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-api-companions-'));
  const tokenFile = join(dir, 'config', 'api-token');
  const token = requireBearerToken(tokenFile);
  const store = openStore(join(dir, 'devweft.db'));
  const server: ApiServer = createApiServer({
    store,
    tokenFile,
    ...(options.companions === false
      ? {}
      : {
          companions: {
            catalogue: options.catalogue ?? (() => listDesignCompanions()),
            // Default detect mirrors the real port contract: unknown ids
            // (including candidates) are refused by throwing, never answered.
            detect: options.detect ?? (async (id: string): Promise<CompanionDetection> => {
              if (!listDesignCompanions().some((r) => r.id === id)) {
                throw new Error(`unknown design companion: ${id}`);
              }
              return {
                companionId: id,
                verdict: 'not-found',
                evidence: [{ kind: 'loopback-url', target: 'http://127.0.0.1:47457', detail: 'not-found: connection refused on loopback' }],
              };
            }),
            guidance: options.guidance ?? ((id: string) => companionInstallGuidance(id)),
            ...(options.checkDispatch !== undefined ? { checkDispatch: options.checkDispatch } : {}),
            ...(options.launch !== undefined ? { launch: options.launch } : {}),
          },
        }),
  });
  const { port } = await server.listen();
  try {
    await fn({ port, token });
  } finally {
    await server.close();
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
}

test('GET /v1/design-companions lists the catalogue in order with honest labels (scenario: Ordering and labels)', async () => {
  await withServer(async ({ port, token }) => {
    const res = await request(port, 'GET', '/v1/design-companions', token);
    assert.equal(res.status, 200);
    const body = JSON.parse(res.body) as { rows: CompanionView[]; total: number };
    assert.deepEqual(body.rows.map((r) => r.id), ['opendesign', 'excalidraw', 'penpot', 'open-codesign', 'pencil']);
    assert.equal(body.total, 5);
    assert.equal(body.rows[0]?.isDefault, true);
    assert.equal(body.rows[0]?.name, 'OpenDesign');
    const last = body.rows[body.rows.length - 1];
    assert.equal(last?.id, 'pencil');
    assert.equal(last?.label, 'proprietary · may be paid');
    assert.equal(last?.mayBePaid, true);
    assert.equal(body.rows.some((r) => r.id === 'mermaid'), false, 'Mermaid is built-in, not in the ordered list');
    assert.equal(body.rows.some((r) => r.id === 'openpencil'), false, 'candidates stay unlisted');
  });
});

test('GET /v1/design-companions honours limit/offset and the true total', async () => {
  await withServer(async ({ port, token }) => {
    const page = await request(port, 'GET', '/v1/design-companions?limit=2&offset=4', token);
    assert.equal(page.status, 200);
    const body = JSON.parse(page.body) as { rows: CompanionView[]; total: number };
    assert.equal(body.total, 5);
    assert.deepEqual(body.rows.map((r) => r.id), ['pencil']);
    const bad = await request(port, 'GET', '/v1/design-companions?limit=0', token);
    assert.equal(bad.status, 400);
    assert.match(bad.body, /bad-request/);
  });
});

test('GET /v1/design-companions/:id/detect returns the probe verdict and evidence (scenario: Missing companion)', async () => {
  await withServer(async ({ port, token }) => {
    const res = await request(port, 'GET', '/v1/design-companions/opendesign/detect', token);
    assert.equal(res.status, 200);
    const body = JSON.parse(res.body) as CompanionDetection;
    assert.equal(body.companionId, 'opendesign');
    assert.equal(body.verdict, 'not-found');
    assert.ok(body.evidence.some((e) => e.kind === 'loopback-url'));
    assert.match(body.evidence[0]?.detail ?? '', /connection refused/);
  });
});

test('probe failure surfaces as unknown, never as not-found (scenario: Probe failure is unknown, not absent)', async () => {
  await withServer(async ({ port, token }) => {
    const res = await request(port, 'GET', '/v1/design-companions/opendesign/detect', token);
    assert.equal(res.status, 200);
    const body = JSON.parse(res.body) as CompanionDetection;
    assert.equal(body.verdict, 'unknown');
    assert.match(body.evidence[0]?.detail ?? '', /unknown:/);
  }, {
    detect: async (id) => ({
      companionId: id,
      verdict: 'unknown',
      evidence: [{ kind: 'loopback-url', target: 'http://127.0.0.1:47457', detail: 'unknown: no answer within timeout (unreachable or timed out)' }],
    }),
  });
});

test('GET /v1/design-companions/:id/guidance serves the owner-run text unchanged, licence included (scenario: Missing companion)', async () => {
  await withServer(async ({ port, token }) => {
    const res = await request(port, 'GET', '/v1/design-companions/opendesign/guidance', token);
    assert.equal(res.status, 200);
    const body = JSON.parse(res.body) as InstallGuidance;
    // Unchanged: byte-for-value equal to the port's own construction.
    assert.deepEqual(body, companionInstallGuidance('opendesign'));
    assert.match(body.licenceLine, /Apache-2\.0/);
    const text = [body.title, ...body.steps, ...body.warnings].join('\n');
    assert.match(text, /telemetry/i);
    assert.match(text, /preselects a paid CLI/i);
    // The forbidden global-config installer is named only inside a never-warn.
    for (const line of text.split('\n').filter((l) => l.includes('od mcp install'))) {
      assert.match(line, /never/i);
    }
  });
});

test('unknown companion ids fail closed with 404 on detect and guidance — never fabricated', async () => {
  await withServer(async ({ port, token }) => {
    const detect = await request(port, 'GET', '/v1/design-companions/no-such-companion/detect', token);
    assert.equal(detect.status, 404);
    assert.match(detect.body, /not-found/);
    const guidance = await request(port, 'GET', '/v1/design-companions/no-such-companion/guidance', token);
    assert.equal(guidance.status, 404);
    assert.match(guidance.body, /not-found/);
    // Candidates are not listed and cannot be probed either (fail closed).
    const candidate = await request(port, 'GET', '/v1/design-companions/openpencil/detect', token);
    assert.equal(candidate.status, 404);
  });
});

test('the companions surface is read-only: writes are refused before the seam runs', async () => {
  let calls = 0;
  await withServer(async ({ port, token }) => {
    // Where a GET route is declared, other methods are refused 405 by the
    // route matcher; where no route is declared at all (DELETE on the id),
    // the matcher answers the standard 404 instead. Either way nothing is
    // written and the seam never runs.
    for (const [method, path, expected] of [
      ['POST', '/v1/design-companions', 405],
      ['POST', '/v1/design-companions/opendesign/detect', 405],
      ['POST', '/v1/design-companions/opendesign/guidance', 405],
      ['DELETE', '/v1/design-companions/opendesign', 404],
    ] as const) {
      const res = await request(port, method, path, token);
      assert.equal(res.status, expected, `${method} ${path}`);
    }
    assert.equal(calls, 0, 'no seam call on a refused write');
  }, {
    catalogue: () => { calls += 1; return listDesignCompanions(); },
    detect: async (id) => { calls += 1; return { companionId: id, verdict: 'unknown', evidence: [] }; },
    guidance: (id) => { calls += 1; return companionInstallGuidance(id); },
  });
});

test('absent seam answers 501 not-implemented, never a fabricated catalogue', async () => {
  await withServer(async ({ port, token }) => {
    for (const path of ['/v1/design-companions', '/v1/design-companions/opendesign/detect', '/v1/design-companions/opendesign/guidance']) {
      const res = await request(port, 'GET', path, token);
      assert.equal(res.status, 501, path);
      assert.match(res.body, /not-implemented/);
    }
  }, { companions: false });
});

test('a failing seam answers 503, never a fabricated verdict', async () => {
  await withServer(async ({ port, token }) => {
    const res = await request(port, 'GET', '/v1/design-companions', token);
    assert.equal(res.status, 503);
    assert.match(res.body, /companions-unavailable/);
    const openD = await request(port, 'GET', '/v1/design-companions/opendesign/detect', token);
    assert.equal(openD.status, 503);
  }, {
    catalogue: () => { throw new Error('catalogue blew up'); },
    detect: async () => { throw new Error('probe blew up'); },
  });
});

// R-P01e task 3.4 (DW-025; ADR-021; QA-07): the pre-dispatch route check.
// The api layer forwards only the companion id and the optional
// provider/model hints to the seam; the gate (and its config-bound explicit
// allowance) lives in the companions module. A refused dispatch answers
// 403 with the reason and the eligible alternatives; an unknown companion
// id is 404 (fail closed); an absent seam is 501 (never a fabricated
// allow); a failing seam is 503 (never a fabricated verdict).

test('POST route-check refuses an unknown route before dispatch, with the reason and eligible alternatives (scenario: Unknown provider is refused; QA-07)', async () => {
  const seen: string[] = [];
  await withServer(async ({ port, token }) => {
    const res = await requestBody(port, 'POST', '/v1/design-companions/opendesign/route-check', token, JSON.stringify({ provider: 'acme', model: 'm1' }));
    assert.equal(res.status, 403);
    const body = JSON.parse(res.body) as { error: { code: string; message: string; alternatives?: string[] } };
    assert.equal(body.error.code, 'dispatch-refused');
    assert.match(body.error.message, /unknown/i);
    assert.ok((body.error.alternatives ?? []).some((a) => /Mermaid/i.test(a)), 'eligible alternatives shown');
    assert.ok(seen.includes('opendesign'), 'the seam ran with the companion id');
  }, {
    checkDispatch: async ({ companionId }) => {
      seen.push(companionId);
      return {
        allowed: false,
        reason: 'route-unknown',
        detail: 'the model route is unknown or unverifiable, so dispatch is refused before any request is sent',
        alternatives: ['Use Mermaid, the built-in free diagram route', 'Import exported design files manually'],
      };
    },
  });
});

test('POST route-check allows an eligible free route (200) and an explicitly allowed paid route (200)', async () => {
  await withServer(async ({ port, token }) => {
    const free = await requestBody(port, 'POST', '/v1/design-companions/opendesign/route-check', token, JSON.stringify({ provider: 'local-llm', model: 'free-1' }));
    assert.equal(free.status, 200);
    assert.equal((JSON.parse(free.body) as { allowed: boolean }).allowed, true);
    const paidAllowed = await requestBody(port, 'POST', '/v1/design-companions/pencil/route-check', token, JSON.stringify({ provider: 'acme', model: 'paid-1' }));
    assert.equal(paidAllowed.status, 200);
    assert.equal((JSON.parse(paidAllowed.body) as { allowed: boolean }).allowed, true);
  }, {
    checkDispatch: async ({ companionId }) => companionId === 'pencil'
      ? { allowed: true, detail: 'route is eligible (paid use explicitly allowed by config)', alternatives: [] }
      : { allowed: true, detail: 'route is eligible', alternatives: [] },
  });
});

test('a request body cannot smuggle an explicit allowance: allowPaidRoute in the body is ignored', async () => {
  let observedAllowPaid: unknown = 'seam-not-called';
  await withServer(async ({ port, token }) => {
    const res = await requestBody(port, 'POST', '/v1/design-companions/pencil/route-check', token, JSON.stringify({ provider: 'acme', model: 'paid-1', allowPaidRoute: true }));
    assert.equal(res.status, 403);
    assert.equal(observedAllowPaid, undefined, 'the body allowance never reached the gate');
  }, {
    checkDispatch: async (input: { companionId: string; allowPaidRoute?: unknown }) => {
      observedAllowPaid = input.allowPaidRoute;
      return { allowed: false, reason: 'companion-may-be-paid', detail: 'paid not allowed', alternatives: ['Use OpenDesign, a free companion'] };
    },
  });
});

test('route-check fails closed: unknown companion 404, absent seam 501, failing seam 503, malformed body 400', async () => {
  await withServer(async ({ port, token }) => {
    const unknown = await requestBody(port, 'POST', '/v1/design-companions/no-such-companion/route-check', token, '{}');
    assert.equal(unknown.status, 404);
    const malformed = await requestBody(port, 'POST', '/v1/design-companions/opendesign/route-check', token, '{nope');
    assert.equal(malformed.status, 400);
    const wrongType = await requestBody(port, 'POST', '/v1/design-companions/opendesign/route-check', token, JSON.stringify({ provider: 42 }));
    assert.equal(wrongType.status, 400);
  }, {
    checkDispatch: async ({ companionId }) => {
      if (companionId === 'no-such-companion') throw new Error(`unknown design companion: ${companionId}`);
      return { allowed: true, detail: 'route is eligible', alternatives: [] };
    },
  });
  await withServer(async ({ port, token }) => {
    const unwired = await requestBody(port, 'POST', '/v1/design-companions/opendesign/route-check', token, '{}');
    assert.equal(unwired.status, 501);
  }, { companions: false });
  await withServer(async ({ port, token }) => {
    const failing = await requestBody(port, 'POST', '/v1/design-companions/opendesign/route-check', token, '{}');
    assert.equal(failing.status, 503);
  }, {
    checkDispatch: async () => { throw new Error('gate blew up'); },
  });
});

test('the route-check is write-scoped: GET is refused and unauthenticated calls never reach the gate', async () => {
  let calls = 0;
  await withServer(async ({ port, token }) => {
    const get = await request(port, 'GET', '/v1/design-companions/opendesign/route-check', token);
    assert.equal(get.status, 405);
    const anon = await requestBody(port, 'POST', '/v1/design-companions/opendesign/route-check', undefined, '{}');
    assert.equal(anon.status, 401);
    assert.equal(calls, 0, 'the gate never ran for a refused call');
  }, {
    checkDispatch: async () => { calls += 1; return { allowed: true, detail: 'route is eligible', alternatives: [] }; },
  });
});

test('unauthenticated requests are refused before any catalogue bytes are sent (ADR-018 admit)', async () => {
  await withServer(async ({ port }) => {
    const res = await request(port, 'GET', '/v1/design-companions');
    assert.equal(res.status, 401);
    assert.match(res.body, /unauthenticated/);
    assert.doesNotMatch(res.body, /opendesign/);
  });
});

// R-P01h task 3.1 (DW-025; ADR-017/018/021; design D3): explicit-action
// launch. The POST itself is the explicit user action; the api layer
// forwards only id + provider/model hints (body explicitAction/allowPaidRoute
// ignored — bound by serve). Launched => 200 with the catalogue target;
// gate refusal => 403 dispatch-refused with reason+alternatives; unknown id
// => 404; unwired => 501; failing seam => 503. Detect/list never launch.

test('POST launch reports the opened catalogue target (200) on explicit action and never reaches detect/list', async () => {
  let launchCalls = 0;
  await withServer(async ({ port, token }) => {
    // detect/list must not trigger a launch.
    const detect = await request(port, 'GET', '/v1/design-companions/opendesign/detect', token);
    assert.equal(detect.status, 200);
    assert.equal(launchCalls, 0, 'detect never launches');
    const list = await request(port, 'GET', '/v1/design-companions', token);
    assert.equal(list.status, 200);
    assert.equal(launchCalls, 0, 'list never launches');
    const res = await requestBody(port, 'POST', '/v1/design-companions/opendesign/launch', token, JSON.stringify({ provider: 'local-llm', model: 'free-1' }));
    assert.equal(res.status, 200);
    const body = JSON.parse(res.body) as { launched: boolean; companionId: string; target: { kind: string; target: string } };
    assert.equal(body.launched, true);
    assert.equal(body.companionId, 'opendesign');
    assert.equal(body.target.kind, 'loopback-url');
    assert.equal(body.target.target, 'http://127.0.0.1:47457');
    assert.equal(launchCalls, 1);
  }, {
    launch: async () => {
      launchCalls += 1;
      return { launched: true, companionId: 'opendesign', target: { kind: 'loopback-url', target: 'http://127.0.0.1:47457' } };
    },
  });
});

test('POST launch refuses a gated companion with 403, reason and alternatives (gate-first, opener never claimed)', async () => {
  await withServer(async ({ port, token }) => {
    const res = await requestBody(port, 'POST', '/v1/design-companions/opendesign/launch', token, JSON.stringify({ provider: 'acme', model: 'm1' }));
    assert.equal(res.status, 403);
    const body = JSON.parse(res.body) as { error: { code: string; message: string; reason?: string; alternatives?: string[] } };
    assert.equal(body.error.code, 'dispatch-refused');
    assert.equal(body.error.reason, 'route-unknown');
    assert.match(body.error.message, /unknown/i);
    assert.ok((body.error.alternatives ?? []).some((a) => /Mermaid/i.test(a)), 'eligible alternatives shown');
  }, {
    launch: async () => ({
      launched: false,
      companionId: 'opendesign',
      reason: 'route-unknown',
      detail: 'the model route is unknown or unverifiable, so dispatch is refused before any request is sent',
      alternatives: ['Use Mermaid, the built-in free diagram route'],
    }),
  });
});

test('a request body cannot smuggle explicitAction or a paid allowance into launch', async () => {
  let observed: Record<string, unknown> | null = null;
  await withServer(async ({ port, token }) => {
    const res = await requestBody(port, 'POST', '/v1/design-companions/pencil/launch', token, JSON.stringify({ provider: 'acme', model: 'paid-1', explicitAction: true, allowPaidRoute: true }));
    assert.equal(res.status, 200);
    assert.equal(observed?.explicitAction, undefined, 'body explicitAction never reached the seam');
    assert.equal(observed?.allowPaidRoute, undefined, 'body allowPaidRoute never reached the seam');
  }, {
    launch: async (input) => {
      observed = input as unknown as Record<string, unknown>;
      return { launched: true, companionId: 'pencil', target: { kind: 'install-path', target: '/opt/pencil' } };
    },
  });
});

test('POST launch fails closed: unknown companion 404, unwired 501, failing seam 503, malformed body 400', async () => {
  await withServer(async ({ port, token }) => {
    const unknown = await requestBody(port, 'POST', '/v1/design-companions/no-such-companion/launch', token, '{}');
    assert.equal(unknown.status, 404);
    const malformed = await requestBody(port, 'POST', '/v1/design-companions/opendesign/launch', token, '{nope');
    assert.equal(malformed.status, 400);
    const wrongType = await requestBody(port, 'POST', '/v1/design-companions/opendesign/launch', token, JSON.stringify({ model: 42 }));
    assert.equal(wrongType.status, 400);
  }, {
    launch: async ({ companionId }) => {
      if (companionId === 'no-such-companion') throw new Error(`unknown design companion: ${companionId}`);
      return { launched: true, companionId, target: { kind: 'loopback-url', target: 'http://127.0.0.1:47457' } };
    },
  });
  await withServer(async ({ port, token }) => {
    const unwired = await requestBody(port, 'POST', '/v1/design-companions/opendesign/launch', token, '{}');
    assert.equal(unwired.status, 501);
  }, { companions: false });
  await withServer(async ({ port, token }) => {
    const failing = await requestBody(port, 'POST', '/v1/design-companions/opendesign/launch', token, '{}');
    assert.equal(failing.status, 503);
  }, {
    launch: async () => { throw new Error('opener blew up'); },
  });
});

test('the launch route is write-scoped: GET is refused and unauthenticated calls never reach the seam', async () => {
  let calls = 0;
  await withServer(async ({ port, token }) => {
    const get = await request(port, 'GET', '/v1/design-companions/opendesign/launch', token);
    assert.equal(get.status, 405);
    const anon = await requestBody(port, 'POST', '/v1/design-companions/opendesign/launch', undefined, '{}');
    assert.equal(anon.status, 401);
    assert.equal(calls, 0, 'the launch seam never ran for a refused call');
  }, {
    launch: async () => { calls += 1; return { launched: true, companionId: 'opendesign', target: { kind: 'loopback-url', target: 'http://127.0.0.1:47457' } }; },
  });
});

// R-P01h task 3.1 (DW-025; ADR-017/018/021; design D3): explicit-action
// launch only. The POST itself is the explicit action; the api layer
// forwards only id + optional provider/model hints (body explicitAction/
// allowPaidRoute ignored, bound by serve). Launched => 200 with the opened
// target; gate refusal => 403 with reason+alternatives; unknown id => 404;
// unwired => 501; failing/malformed verdict => 503. Detect/list never
// reach the launch stub — nothing auto-launches.

test('POST launch reports the opened target on explicit action (200) and forwards only id+hints', async () => {
  let observed: { companionId: string; provider?: string | undefined; model?: string | undefined; extra: unknown } | undefined;
  await withServer(async ({ port, token }) => {
    const res = await requestBody(port, 'POST', '/v1/design-companions/opendesign/launch', token, JSON.stringify({ provider: 'local-llm', model: 'free-1', explicitAction: false, allowPaidRoute: true }));
    assert.equal(res.status, 200);
    const body = JSON.parse(res.body) as { launched: boolean; companionId: string; target: { kind: string; target: string } };
    assert.equal(body.launched, true);
    assert.equal(body.companionId, 'opendesign');
    assert.equal(body.target.kind, 'loopback-url');
    assert.match(body.target.target, /^http:\/\/127\.0\.0\.1:/);
    assert.deepEqual(
      { companionId: observed?.companionId, provider: observed?.provider, model: observed?.model },
      { companionId: 'opendesign', provider: 'local-llm', model: 'free-1' },
    );
    assert.equal(observed?.extra, undefined, 'body flags never reached the seam');
  }, {
    launch: async (input) => {
      observed = { ...input, extra: (input as { explicitAction?: unknown }).explicitAction };
      return { launched: true, companionId: input.companionId, target: { kind: 'loopback-url', target: 'http://127.0.0.1:47457' } };
    },
  });
});

test('POST launch gate refusal answers 403 with reason and eligible alternatives, never launched', async () => {
  let calls = 0;
  await withServer(async ({ port, token }) => {
    const res = await requestBody(port, 'POST', '/v1/design-companions/opendesign/launch', token, '{"provider":"acme","model":"m1"}');
    assert.equal(res.status, 403);
    const body = JSON.parse(res.body) as { error: { code: string; message: string; reason?: string; alternatives?: string[] } };
    assert.equal(body.error.code, 'dispatch-refused');
    assert.equal(body.error.reason, 'route-unknown');
    assert.match(body.error.message, /unknown/i);
    assert.ok((body.error.alternatives ?? []).some((a) => /Mermaid/i.test(a)), 'eligible alternatives shown');
    assert.equal(calls, 1);
  }, {
    launch: async ({ companionId }) => {
      calls += 1;
      return { launched: false, companionId, reason: 'route-unknown', detail: 'the model route is unknown or unverifiable, so launch is refused before anything is opened', alternatives: ['Use OpenDesign, a free companion', 'Use Mermaid, the built-in free diagram route'] };
    },
  });
});

test('launch fails closed: unknown companion 404, unwired 501, failing/malformed seam 503, bad body 400', async () => {
  await withServer(async ({ port, token }) => {
    const unknown = await requestBody(port, 'POST', '/v1/design-companions/no-such-companion/launch', token, '{}');
    assert.equal(unknown.status, 404);
    const malformed = await requestBody(port, 'POST', '/v1/design-companions/opendesign/launch', token, '{nope');
    assert.equal(malformed.status, 400);
    const wrongType = await requestBody(port, 'POST', '/v1/design-companions/opendesign/launch', token, JSON.stringify({ model: 42 }));
    assert.equal(wrongType.status, 400);
  }, {
    launch: async ({ companionId }) => {
      if (companionId === 'no-such-companion') throw new Error(`unknown design companion: ${companionId}`);
      return { launched: true, companionId, target: { kind: 'built-in', target: companionId } };
    },
  });
  await withServer(async ({ port, token }) => {
    const unwired = await requestBody(port, 'POST', '/v1/design-companions/opendesign/launch', token, '{}');
    assert.equal(unwired.status, 501);
  });
  await withServer(async ({ port, token }) => {
    const failing = await requestBody(port, 'POST', '/v1/design-companions/opendesign/launch', token, '{}');
    assert.equal(failing.status, 503);
  }, {
    launch: async () => { throw new Error('opener blew up'); },
  });
  await withServer(async ({ port, token }) => {
    const noVerdict = await requestBody(port, 'POST', '/v1/design-companions/opendesign/launch', token, '{}');
    assert.equal(noVerdict.status, 503, 'a verdict without an explicit launched boolean is not a launch');
  }, {
    launch: async () => ({ companionId: 'opendesign' }),
  });
});

test('detect, list and guidance never launch: the launch seam is only reached by the explicit POST', async () => {
  let launchCalls = 0;
  await withServer(async ({ port, token }) => {
    const list = await request(port, 'GET', '/v1/design-companions', token);
    assert.equal(list.status, 200);
    const detect = await request(port, 'GET', '/v1/design-companions/opendesign/detect', token);
    assert.equal(detect.status, 200);
    const guidance = await request(port, 'GET', '/v1/design-companions/opendesign/guidance', token);
    assert.equal(guidance.status, 200);
    const getLaunch = await request(port, 'GET', '/v1/design-companions/opendesign/launch', token);
    assert.equal(getLaunch.status, 405);
    const anon = await requestBody(port, 'POST', '/v1/design-companions/opendesign/launch', undefined, '{}');
    assert.equal(anon.status, 401);
    assert.equal(launchCalls, 0, 'no read or unauthenticated call ever launched anything');
  }, {
    launch: async ({ companionId }) => {
      launchCalls += 1;
      return { launched: true, companionId, target: { kind: 'built-in', target: companionId } };
    },
  });
});
