import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { Platform } from '../platform/index.ts';
import type { DataRoots } from '../platform/index.ts';
import { openStore } from '../store/index.ts';
import { buildApartmentFixturePack } from '../learning/index.ts';
import { runServe } from './serve.ts';
import type { CliIo } from './index.ts';

// R-P06a (DW-023/025/026; ADR-017/018/021/028): `devweft serve` binds the two
// seams the api surface already describes but production wiring left unwired:
//  - POST /v1/design-companions/:id/route-check must answer from the real
//    companions gate (catalogue cost class + the evidenced route for the
//    hinted provider/model, with the paid allowance bound from config —
//    never the request body), not the unwired 501. Unknown companion ids
//    stay 404; may-be-paid companions and unknown routes stay refused 403.
//  - GET/POST /v1/learning/projects/:projectId/missions/:missionId/... must
//    answer from the real mission-progress seam over the durable store
//    (loaded packs, registered-project check, production check context),
//    not the unwired 501. Unregistered projects and unknown missions stay
//    fail-closed 404.

interface Booted {
  home: string;
  roots: DataRoots;
  abort: AbortController;
  done: Promise<number>;
  port: number;
  token: string;
  stdout: string;
}

const APARTMENT_MISSION = 'apartment-maintenance-001';

async function waitForPort(roots: DataRoots, stdout: () => string, ms = 30_000): Promise<number> {
  const livePath = join(roots.data, 'livedata.json');
  const deadline = Date.now() + ms;
  let port = 0;
  while (Date.now() < deadline) {
    if (existsSync(livePath)) {
      try {
        port = (JSON.parse(readFileSync(livePath, 'utf8')) as { port: number }).port;
      } catch { /* serve still writing */ }
    }
    if (port > 0) break;
    await new Promise((r) => setTimeout(r, 50));
  }
  assert.ok(port > 0, `serve did not publish livedata.json: ${stdout()}`);
  return port;
}

interface SeedOpts {
  spendPolicy?: 'budget' | 'free-only';
  missionPack?: boolean;
  project?: boolean;
  catalogueRows?: Array<{ provider: string; model: string; entry: Record<string, unknown> }>;
  overlayRows?: Array<{ provider: string; model: string | null; access: string }>;
}

async function bootServe(opts: SeedOpts = {}): Promise<Booted> {
  const home = mkdtempSync(join(tmpdir(), 'devweft-serve-seam-bind-'));
  const roots = Platform.paths({ home, env: {}, cwd: home });
  Platform.ensureRoots(roots);
  writeFileSync(
    join(roots.config, 'config.json'),
    JSON.stringify({
      $schema: 'urn:devweft:schema:config:v1',
      spendPolicy: opts.spendPolicy ?? 'free-only',
    }),
    'utf8',
  );

  const repoPath = opts.project === false ? null : join(home, 'repo');
  if (repoPath !== null) mkdirSync(repoPath, { recursive: true });

  // The flagship pack is buildable fixture data; a missing pack means the
  // seam must still bind (reads answer 404 for the mission, never 501).
  // Stage it under a `missions/` parent (design D1 layout) the way an
  // installed pack would arrive: `missions/<id>/mission.json`.
  let packDir: string | undefined;
  if (opts.missionPack === true) {
    const built = buildApartmentFixturePack().packDir;
    const parent = join(home, 'missions');
    mkdirSync(parent, { recursive: true });
    cpSync(built, join(parent, APARTMENT_MISSION), { recursive: true });
    rmSync(dirname(built), { recursive: true, force: true });
    packDir = parent;
  }

  {
    const seeded = openStore(join(roots.data, 'devweft.db'));
    try {
      if (repoPath !== null) {
        seeded.addProject({ id: 'proj-1', repositoryPath: repoPath, targetBranch: 'main' });
      }
      if (opts.catalogueRows !== undefined && opts.catalogueRows.length > 0) {
        seeded.replaceCatalogueSnapshot(opts.catalogueRows, 1000);
      }
      if (opts.overlayRows !== undefined) {
        seeded.replaceOverlayRows(
          opts.overlayRows.map((r) => ({ ...r, source: 'local', verifiedBy: 'owner' })),
        );
      }
    } finally {
      seeded.close();
    }
  }

  let stdoutText = '';
  const io: CliIo = {
    stdout: (t) => { stdoutText += t; },
    stderr: (t) => { stdoutText += t; },
    prompt: () => Promise.resolve(''),
    cwd: home,
    env: {},
  };
  const abort = new AbortController();
  const done = runServe(
    {
      roots,
      signal: abort.signal,
      dispatch: null,
      uiDistDir: null,
      ...(packDir !== undefined ? { missionPacksDir: packDir } : {}),
    },
    io,
  );
  const port = await waitForPort(roots, () => stdoutText);
  const token = readFileSync(join(roots.config, 'api-token'), 'utf8').trim();
  assert.ok(token.length > 0, 'serve wrote its api-token');
  return { home, roots, abort, done, port, token, stdout: stdoutText };
}

async function stopServe(b: Booted): Promise<void> {
  b.abort.abort();
  await b.done;
  rmSync(b.home, { recursive: true, force: true });
}

interface Resp { status: number; body: string }

async function req(port: number, method: string, path: string, token: string, body?: unknown): Promise<Resp> {
  const res = await fetch(`http://127.0.0.1:${port}${path}`, {
    method,
    headers: {
      authorization: `Bearer ${token}`,
      host: `127.0.0.1:${port}`,
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  return { status: res.status, body: await res.text() };
}

function refusal(code: string, res: Resp): boolean {
  return res.body.includes(code);
}

test('route-check: an unknown route is refused before dispatch (403), never 501', async () => {
  const b = await bootServe();
  try {
    const res = await req(b.port, 'POST', '/v1/design-companions/opendesign/route-check', b.token, { provider: 'acme', model: 'no-such-model' });
    assert.equal(res.status, 403, res.body);
    const parsed = JSON.parse(res.body) as { error: { code: string; message: string; alternatives?: string[] } };
    assert.equal(parsed.error.code, 'dispatch-refused');
    assert.match(parsed.error.message, /unknown/i);
    assert.ok((parsed.error.alternatives ?? []).some((a) => /Mermaid/i.test(a)), 'eligible alternatives shown');
  } finally {
    await stopServe(b);
  }
});

test('route-check: an unknown companion id fails closed with 404, never 501', async () => {
  const b = await bootServe();
  try {
    const res = await req(b.port, 'POST', '/v1/design-companions/no-such-companion/route-check', b.token, {});
    assert.equal(res.status, 404, res.body);
    assert.match(res.body, /not-found/);
  } finally {
    await stopServe(b);
  }
});

test('route-check: a may-be-paid companion is refused under free-only, even with a body-smeared allowance', async () => {
  const b = await bootServe({ spendPolicy: 'free-only' });
  try {
    const res = await req(b.port, 'POST', '/v1/design-companions/pencil/route-check', b.token, {
      provider: 'acme', model: 'paid-1', allowPaidRoute: true,
    });
    assert.equal(res.status, 403, res.body);
    assert.equal(refusal('dispatch-refused', res), true);
  } finally {
    await stopServe(b);
  }
});

test('route-check: a free-byok companion passes only on an evidenced free route', async () => {
  const probe = { provider: 'acme', model: 'free-1' };
  const b = await bootServe({
    catalogueRows: [{ provider: probe.provider, model: probe.model, entry: { cost: { input: 0, output: 0 }, tool_call: true } }],
    overlayRows: [{ provider: probe.provider, model: probe.model, access: 'api-key' }],
  });
  try {
    const ok = await req(b.port, 'POST', '/v1/design-companions/open-codesign/route-check', b.token, probe);
    assert.equal(ok.status, 200, ok.body);
    assert.equal((JSON.parse(ok.body) as { allowed: boolean }).allowed, true);

    const unknownRoute = await req(b.port, 'POST', '/v1/design-companions/open-codesign/route-check', b.token, { provider: 'acme', model: 'other' });
    assert.equal(unknownRoute.status, 403, unknownRoute.body);
  } finally {
    await stopServe(b);
  }
});

test('route-check: a paid route is refused under free-only and allowed when config permits paid use', async () => {
  const probe = { provider: 'globex', model: 'paid-1' };
  const rows = {
    catalogueRows: [{ provider: probe.provider, model: probe.model, entry: { cost: { input: 2, output: 5 }, tool_call: true } }],
    overlayRows: [{ provider: probe.provider, model: probe.model, access: 'api-key' }],
  };
  const freeOnly = await bootServe({ ...rows, spendPolicy: 'free-only' });
  try {
    const res = await req(freeOnly.port, 'POST', '/v1/design-companions/open-codesign/route-check', freeOnly.token, probe);
    assert.equal(res.status, 403, res.body);
    assert.match((JSON.parse(res.body) as { error: { message: string } }).error.message, /paid/i);
  } finally {
    await stopServe(freeOnly);
  }

  const budget = await bootServe({ ...rows, spendPolicy: 'budget' });
  try {
    const res = await req(budget.port, 'POST', '/v1/design-companions/open-codesign/route-check', budget.token, probe);
    assert.equal(res.status, 200, res.body);
    assert.equal((JSON.parse(res.body) as { allowed: boolean }).allowed, true);
  } finally {
    await stopServe(budget);
  }
});

test('route-check: a companion making no model call passes regardless of route hints', async () => {
  const b = await bootServe();
  try {
    // Excalidraw draws locally (no model call): the gate allows it even
    // though the hinted provider/model has no verified route mapping.
    const res = await req(b.port, 'POST', '/v1/design-companions/excalidraw/route-check', b.token, { provider: 'local-llm', model: 'free-1' });
    assert.equal(res.status, 200, res.body);
    assert.equal((JSON.parse(res.body) as { allowed: boolean }).allowed, true);
  } finally {
    await stopServe(b);
  }
});

test('mission-progress: configured serve enrols, reads, starts and verifies a chapter (never 501)', async () => {
  const b = await bootServe({ missionPack: true });
  try {
    const enrolled = await req(b.port, 'POST', `/v1/learning/projects/proj-1/missions/${APARTMENT_MISSION}/enrol`, b.token, {});
    assert.equal(enrolled.status, 200, enrolled.body);
    const snap = (JSON.parse(enrolled.body) as { snapshot: { enrolment: Record<string, unknown>; chapters: Array<Record<string, unknown>> } }).snapshot;
    assert.equal(snap.enrolment.missionVersion, '1.0.0');
    assert.equal(snap.enrolment.projectId, 'proj-1');
    assert.ok(snap.chapters.some((c) => c.chapterId === 'problem-discovery'));

    const read = await req(b.port, 'GET', `/v1/learning/projects/proj-1/missions/${APARTMENT_MISSION}/progress`, b.token);
    assert.equal(read.status, 200, read.body);

    const started = await req(b.port, 'POST', `/v1/learning/projects/proj-1/missions/${APARTMENT_MISSION}/chapters/problem-discovery/start`, b.token, {});
    assert.equal(started.status, 200, started.body);
    assert.equal((JSON.parse(started.body) as { chapter: { state: string } }).chapter.state, 'in-progress');

    const verified = await req(b.port, 'POST', `/v1/learning/projects/proj-1/missions/${APARTMENT_MISSION}/chapters/problem-discovery/verify`, b.token, { confirmed: true });
    assert.equal(verified.status, 200, verified.body);
    const verifiedBody = JSON.parse(verified.body) as { passed: boolean; chapter: { state: string } };
    assert.equal(verifiedBody.passed, true);
    assert.equal(verifiedBody.chapter.state, 'verified');

    const completed = await req(b.port, 'POST', `/v1/learning/projects/proj-1/missions/${APARTMENT_MISSION}/chapters/problem-discovery/complete`, b.token, {});
    assert.equal(completed.status, 200, completed.body);
    assert.equal((JSON.parse(completed.body) as { chapter: { state: string } }).chapter.state, 'completed');
  } finally {
    await stopServe(b);
  }
});

test('mission-progress: unregistered projects and unknown missions fail closed 404 on configured serve', async () => {
  const b = await bootServe({ missionPack: true });
  try {
    const unknownProject = await req(b.port, 'GET', `/v1/learning/projects/nope/missions/${APARTMENT_MISSION}/progress`, b.token);
    assert.equal(unknownProject.status, 404, unknownProject.body);

    const unknownProjectWrite = await req(b.port, 'POST', `/v1/learning/projects/nope/missions/${APARTMENT_MISSION}/enrol`, b.token, {});
    assert.equal(unknownProjectWrite.status, 404, unknownProjectWrite.body);

    const unknownMission = await req(b.port, 'GET', '/v1/learning/projects/proj-1/missions/nope-001/progress', b.token);
    assert.equal(unknownMission.status, 404, unknownMission.body);

    // proj-1 has no enrolment yet: read is a fail-closed 404, never fabricated data.
    const noEnrolment = await req(b.port, 'GET', `/v1/learning/projects/proj-1/missions/${APARTMENT_MISSION}/progress`, b.token);
    assert.equal(noEnrolment.status, 404, noEnrolment.body);
  } finally {
    await stopServe(b);
  }
});

test('mission-progress: without a packs dir the seam still binds (404 for every mission, never 501)', async () => {
  const b = await bootServe({ missionPack: false });
  try {
    const read = await req(b.port, 'GET', `/v1/learning/projects/proj-1/missions/${APARTMENT_MISSION}/progress`, b.token);
    assert.equal(read.status, 404, read.body);
    const enrol = await req(b.port, 'POST', `/v1/learning/projects/proj-1/missions/${APARTMENT_MISSION}/enrol`, b.token, {});
    assert.equal(enrol.status, 404, enrol.body);
  } finally {
    await stopServe(b);
  }
});

// free-model-router 5.3 (ADR-045): serve starts the loopback router with its
// own token (an ephemeral port under node --test) and reports it on the API.
test('router: serve starts the free router, admits only its own token and reports it on /v1/router/endpoint', async () => {
  const b = await bootServe({ project: false });
  try {
    const ep = await fetch(`http://127.0.0.1:${b.port}/v1/router/endpoint`, { headers: { authorization: `Bearer ${b.token}` } });
    assert.equal(ep.status, 200);
    const body = (await ep.json()) as { running: boolean; port: number; baseUrl: string; tokenMasked: string };
    assert.equal(body.running, true);
    assert.notEqual(body.port, 42107, 'tests never hold the real router port');
    const routerToken = readFileSync(join(b.roots.config, 'router-token'), 'utf8').trim();
    assert.notEqual(routerToken, b.token);
    assert.ok(body.tokenMasked.endsWith(routerToken.slice(-4)) && !JSON.stringify(body).includes(routerToken));
    assert.equal((await fetch(`${body.baseUrl}/models`, { headers: { authorization: `Bearer ${b.token}` } })).status, 401, 'controller token refused by the router');
    const models = await fetch(`${body.baseUrl}/models`, { headers: { authorization: `Bearer ${routerToken}` } });
    assert.equal(models.status, 200);
    assert.ok(((await models.json()) as { data: Array<{ id: string }> }).data.some((m) => m.id === 'devweft/auto'));
  } finally {
    await stopServe(b);
  }
});
