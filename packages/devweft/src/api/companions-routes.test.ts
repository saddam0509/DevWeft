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

test('unauthenticated requests are refused before any catalogue bytes are sent (ADR-018 admit)', async () => {
  await withServer(async ({ port }) => {
    const res = await request(port, 'GET', '/v1/design-companions');
    assert.equal(res.status, 401);
    assert.match(res.body, /unauthenticated/);
    assert.doesNotMatch(res.body, /opendesign/);
  });
});
