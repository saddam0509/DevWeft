import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtempSync, rmSync, mkdirSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import http from 'node:http';
import { openStore } from '../store/index.ts';
import type { Store } from '../store/index.ts';
import { createMissionProgress, createMissionProgressSeam } from '../learning/index.ts';
import type { CheckRunContext, Mission } from '../learning/index.ts';
import { createApiServer, requireBearerToken } from './index.ts';
import type { ApiServer } from './index.ts';

// Learning-paths task 1.4 (DW-026, DW-023; ADR-017/018/028): mission-progress
// API routes through the existing admit() gate and project authorisation.
// QA-24: an could read another project's mission (fail closed, no sensitive
// leakage). Headlines:
//  - authorised loopback requests enrol/read/start/verify/complete and the
//    store progress round-trips through the routes;
//  - a projectId that is not a registered project is refused 404 before the
//    seam runs (another project's progress is never served);
//  - bad token / bad Host / foreign Origin are refused at admit();
//  - a read-scope remote principal cannot mutate (operate scope on writes);
//  - refusals from the progress port map to the error envelope, never 200.

interface Resp {
  status: number;
  json: Record<string, unknown>;
  headers: http.IncomingHttpHeaders;
}

function request(
  port: number,
  method: string,
  path: string,
  opts: { token?: string; body?: unknown; host?: string; origin?: string; cookie?: string } = {},
): Promise<Resp> {
  return new Promise((resolve, reject) => {
    const payload = opts.body === undefined ? '' : JSON.stringify(opts.body);
    const req = http.request(
      {
        host: '127.0.0.1',
        port,
        method,
        path,
        headers: {
          host: opts.host ?? `127.0.0.1:${port}`,
          ...(opts.token ? { authorization: `Bearer ${opts.token}` } : {}),
          ...(opts.origin ? { origin: opts.origin } : {}),
          ...(opts.cookie ? { cookie: opts.cookie } : {}),
          ...(opts.body === undefined ? {} : { 'content-type': 'application/json', 'content-length': String(Buffer.byteLength(payload)) }),
        },
      },
      (res) => {
        let data = '';
        res.on('data', (c: Buffer) => { data += c.toString('utf8'); });
        res.on('end', () => {
          let json: Record<string, unknown> = {};
          try { json = JSON.parse(data) as Record<string, unknown>; } catch { /* keep {} */ }
          resolve({ status: res.statusCode ?? 0, json, headers: res.headers });
        });
      },
    );
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

const MISSION: Mission = {
  schemaVersion: 1,
  id: 'test-mission-001',
  version: '1.0.0',
  title: 'Test Mission',
  level: 'beginner',
  objectives: ['Learn the ropes'],
  completionPaths: ['local', 'hosted-optional'],
  constraints: { synthetic_data_default: true, incremental_budget: 0, external_actions_require_approval: true },
  chapters: [
    { id: 'discovery', title: 'Discovery', content: 'chapters/discovery.md', evidence: ['problem-statement'], prerequisites: [], checks: ['learner-confirms'] },
    { id: 'specification', title: 'Specification', content: 'chapters/specification.md', evidence: ['openspec-change'], prerequisites: ['discovery'], checks: ['learner-confirms'] },
  ],
};

interface Fixture {
  dir: string;
  store: Store;
  server: ApiServer;
  port: number;
  token: string;
  cleanup(): void;
}

function stubCtx(): CheckRunContext {
  return {
    projectDir: '/tmp/peer',
    runCommand: () => { throw new Error('stub: no command expected'); },
    exists: () => true,
    fetchUrl: () => Promise.reject(new Error('stub: no fetch expected')),
  };
}

async function setup(opts: { remote?: boolean; content?: Partial<Parameters<typeof createMissionProgressSeam>[0]> } = {}): Promise<Fixture> {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-mission-api-'));
  const store = openStore(join(dir, 'devweft.db'));
  const tokenFile = join(dir, 'api-token');
  const token = requireBearerToken(tokenFile);
  // Registered projects: the API authorisation precedent (store registry).
  store.addProject({ id: 'proj-1', repositoryPath: join(dir, 'proj1'), targetBranch: 'main' });
  store.addProject({ id: 'proj-2', repositoryPath: join(dir, 'proj2'), targetBranch: 'main' });
  const seam = createMissionProgressSeam({
    progress: createMissionProgress(store),
    missions: new Map([[MISSION.id, MISSION]]),
    checkContext: () => stubCtx(),
    projectExists: (projectId) => store.getProject(projectId) !== null,
    ...opts.content,
  });
  const server = createApiServer({
    store,
    tokenFile,
    missionProgress: seam,
    ...(opts.remote ? { remoteAccess: { allowedHosts: ['remote.example'] } } : {}),
  });
  const { port } = await server.listen();
  return {
    dir,
    store,
    server,
    port,
    token,
    cleanup() {
      store.close();
      rmSync(dir, { recursive: true, force: true });
    },
  };
}

function close(f: Fixture): Promise<void> {
  return f.server.close().finally(() => f.cleanup());
}

test('QA-24: mission progress round-trips through the API routes for an authorised project', async () => {
  const f = await setup();
  try {
    // Enrol (local write) pins the version and seeds chapters.
    const enrolled = await request(f.port, 'POST', '/v1/learning/projects/proj-1/missions/test-mission-001/enrol', { token: f.token, body: {} });
    assert.equal(enrolled.status, 200, JSON.stringify(enrolled.json));
    const snap = enrolled.json.snapshot as Record<string, unknown>;
    assert.equal((snap.enrolment as Record<string, unknown>).missionVersion, '1.0.0');

    // Read (read scope) returns the same snapshot.
    const read = await request(f.port, 'GET', '/v1/learning/projects/proj-1/missions/test-mission-001/progress', { token: f.token });
    assert.equal(read.status, 200);
    assert.equal(((read.json.snapshot as Record<string, unknown>).enrolment as Record<string, unknown>).projectId, 'proj-1');

    // Start + verify + complete a chapter.
    const started = await request(f.port, 'POST', '/v1/learning/projects/proj-1/missions/test-mission-001/chapters/discovery/start', { token: f.token, body: {} });
    assert.equal(started.status, 200, JSON.stringify(started.json));
    assert.equal((started.json.chapter as Record<string, unknown>).state, 'in-progress');

    const verified = await request(f.port, 'POST', '/v1/learning/projects/proj-1/missions/test-mission-001/chapters/discovery/verify', { token: f.token, body: { confirmed: true } });
    assert.equal(verified.status, 200, JSON.stringify(verified.json));
    assert.equal(verified.json.passed, true);
    assert.equal((verified.json.chapter as Record<string, unknown>).state, 'verified');

    const completed = await request(f.port, 'POST', '/v1/learning/projects/proj-1/missions/test-mission-001/chapters/discovery/complete', { token: f.token, body: {} });
    assert.equal(completed.status, 200, JSON.stringify(completed.json));
    assert.equal((completed.json.chapter as Record<string, unknown>).state, 'completed');
  } finally {
    await close(f);
  }
});

test('QA-24: another project\'s mission progress is never served (unknown/foreign projectRefused fail-closed)', async () => {
  const f = await setup();
  try {
    const enrolled = await request(f.port, 'POST', '/v1/learning/projects/proj-2/missions/test-mission-001/enrol', { token: f.token, body: {} });
    assert.equal(enrolled.status, 200);

    // proj-1 has no enrolment: read is a fail-closed 404, never proj-2 data.
    const cross = await request(f.port, 'GET', '/v1/learning/projects/proj-1/missions/test-mission-001/progress', { token: f.token });
    assert.equal(cross.status, 404, JSON.stringify(cross.json));
    // optional=1 (web-ux-pass-2 V01) answers 200 with no snapshot, and still nothing of proj-2.
    const quiet = await request(f.port, 'GET', '/v1/learning/projects/proj-1/missions/test-mission-001/progress?optional=1', { token: f.token });
    assert.equal(quiet.status, 200, JSON.stringify(quiet.json));
    assert.deepEqual(quiet.json, { snapshot: null });

    // An unregistered project id is refused before the seam runs.
    const unknownRead = await request(f.port, 'GET', '/v1/learning/projects/nope/missions/test-mission-001/progress', { token: f.token });
    assert.equal(unknownRead.status, 404);
    const unknownWrite = await request(f.port, 'POST', '/v1/learning/projects/nope/missions/test-mission-001/enrol', { token: f.token, body: {} });
    assert.equal(unknownWrite.status, 404);

    // proj-2 data is untouched by the proj-1 attempts.
    const own = await request(f.port, 'GET', '/v1/learning/projects/proj-2/missions/test-mission-001/progress', { token: f.token });
    assert.equal(own.status, 200);
    assert.equal(((own.json.snapshot as Record<string, unknown>).enrolment as Record<string, unknown>).projectId, 'proj-2');
  } finally {
    await close(f);
  }
});

test('QA-24: admission refuses bad token, bad Host and foreign Origin before any progress data', async () => {
  const f = await setup();
  try {
    const enrolled = await request(f.port, 'POST', '/v1/learning/projects/proj-1/missions/test-mission-001/enrol', { token: f.token, body: {} });
    assert.equal(enrolled.status, 200);

    const noToken = await request(f.port, 'GET', '/v1/learning/projects/proj-1/missions/test-mission-001/progress');
    assert.equal(noToken.status, 401);
    const badToken = await request(f.port, 'GET', '/v1/learning/projects/proj-1/missions/test-mission-001/progress', { token: 'wrong-token' });
    assert.equal(badToken.status, 401);
    const badHost = await request(f.port, 'GET', '/v1/learning/projects/proj-1/missions/test-mission-001/progress', { token: f.token, host: 'evil.example' });
    assert.equal(badHost.status, 421);
    const badOrigin = await request(f.port, 'GET', '/v1/learning/projects/proj-1/missions/test-mission-001/progress', { token: f.token, origin: 'https://evil.example' });
    assert.equal(badOrigin.status, 403);
  } finally {
    await close(f);
  }
});

test('writes need operate: a read-scope remote principal cannot mutate mission progress', async () => {
  const f = await setup({ remote: true });
  try {
    // Enrol locally so there is real progress to protect.
    const enrolled = await request(f.port, 'POST', '/v1/learning/projects/proj-1/missions/test-mission-001/enrol', { token: f.token, body: {} });
    assert.equal(enrolled.status, 200, JSON.stringify(enrolled.json));

    // Real pairing flow (remote-access precedent): issue locally, redeem on
    // the remote Host with the exact https Origin — a read-scope session.
    const pairing = await request(f.port, 'POST', '/v1/remote/pairing', { token: f.token, body: {} });
    assert.equal(pairing.status, 201, JSON.stringify(pairing.json));
    const code = pairing.json.code as string;
    const redeemed = await request(f.port, 'POST', '/v1/remote/pair', {
      host: 'remote.example',
      origin: 'https://remote.example',
      body: { code },
    });
    assert.equal(redeemed.status, 200, JSON.stringify(redeemed.json));
    const setCookie = redeemed.headers['set-cookie'];
    const cookieHeader = Array.isArray(setCookie) ? (setCookie[0] ?? '') : (setCookie ?? '');
    const sid = /__Host-dw_remote=([^;]+)/.exec(cookieHeader)?.[1] as string;
    assert.ok(sid, `expected remote cookie in: ${cookieHeader}`);
    const cookie = `__Host-dw_remote=${sid}`;
    // ADR-046: a session paired before phone-control keeps read/approve only.
    const idHash = createHash('sha256').update(sid).digest('hex');
    const paired = f.store.getRemoteSession(idHash);
    assert.ok(paired);
    f.store.addRemoteSession(idHash, { expiresAt: paired.expiresAt, scopes: ['read', 'approve'] });

    // The remote principal may READ progress (read scope)…
    const remoteRead = await request(f.port, 'GET', '/v1/learning/projects/proj-1/missions/test-mission-001/progress', { host: 'remote.example', cookie });
    assert.equal(remoteRead.status, 200, JSON.stringify(remoteRead.json));

    // …but cannot mutate it: writes declare `operate` scope, which an
    // older session does not hold (403 insufficient-scope).
    const remoteWrite = await request(f.port, 'POST', '/v1/learning/projects/proj-1/missions/test-mission-001/chapters/discovery/start', {
      host: 'remote.example',
      origin: 'https://remote.example',
      cookie,
      body: {},
    });
    assert.equal(remoteWrite.status, 403, JSON.stringify(remoteWrite.json));

    // Bearer is never accepted through a remote Host either.
    const bearerRemote = await request(f.port, 'POST', '/v1/learning/projects/proj-1/missions/test-mission-001/chapters/discovery/start', {
      host: 'remote.example',
      origin: 'https://remote.example',
      token: f.token,
      body: {},
    });
    assert.equal(bearerRemote.status, 403);

    // Nothing was mutated by the refused writes.
    const after = await request(f.port, 'GET', '/v1/learning/projects/proj-1/missions/test-mission-001/progress', { token: f.token });
    assert.equal(after.status, 200);
    const chapters = (after.json.snapshot as Record<string, unknown>).chapters as Array<Record<string, unknown>>;
    assert.equal(chapters.find((c) => c.chapterId === 'discovery')?.state, 'not-started');
  } finally {
    await close(f);
  }
});

test('unknown mission, unknown chapter and invalid transition map to the error envelope (never 200, no leakage)', async () => {
  const f = await setup();
  try {
    const unknownMission = await request(f.port, 'GET', '/v1/learning/projects/proj-1/missions/nope-001/progress', { token: f.token });
    assert.equal(unknownMission.status, 404);

    const enrolUnknown = await request(f.port, 'POST', '/v1/learning/projects/proj-1/missions/nope-001/enrol', { token: f.token, body: {} });
    assert.equal(enrolUnknown.status, 404);

    await request(f.port, 'POST', '/v1/learning/projects/proj-1/missions/test-mission-001/enrol', { token: f.token, body: {} });

    const unknownChapter = await request(f.port, 'POST', '/v1/learning/projects/proj-1/missions/test-mission-001/chapters/nope/start', { token: f.token, body: {} });
    assert.equal(unknownChapter.status, 404);

    // verify before start is an invalid transition (409), not a pass.
    const earlyVerify = await request(f.port, 'POST', '/v1/learning/projects/proj-1/missions/test-mission-001/chapters/discovery/verify', { token: f.token, body: { confirmed: true } });
    assert.equal(earlyVerify.status, 409, JSON.stringify(earlyVerify.json));

    // complete before verify is refused too.
    const earlyComplete = await request(f.port, 'POST', '/v1/learning/projects/proj-1/missions/test-mission-001/chapters/discovery/complete', { token: f.token, body: {} });
    assert.equal(earlyComplete.status, 409);
  } finally {
    await close(f);
  }
});

test('unwired mission-progress seam answers 501; verify without confirm params fails closed (check fails, stays in-progress)', async () => {
  // Unwired: no missionProgress option at all.
  const dir = mkdtempSync(join(tmpdir(), 'devweft-mission-api-'));
  const store = openStore(join(dir, 'devweft.db'));
  const tokenFile = join(dir, 'api-token');
  const token = requireBearerToken(tokenFile);
  store.addProject({ id: 'proj-1', repositoryPath: join(dir, 'proj1'), targetBranch: 'main' });
  const server = createApiServer({ store, tokenFile });
  const { port } = await server.listen();
  try {
    const res = await request(port, 'GET', '/v1/learning/projects/proj-1/missions/test-mission-001/progress', { token });
    assert.equal(res.status, 501);
  } finally {
    await server.close();
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }

  const f = await setup();
  try {
    await request(f.port, 'POST', '/v1/learning/projects/proj-1/missions/test-mission-001/enrol', { token: f.token, body: {} });
    await request(f.port, 'POST', '/v1/learning/projects/proj-1/missions/test-mission-001/chapters/discovery/start', { token: f.token, body: {} });
    // No `confirmed` param: the registered check fails closed; the chapter
    // stays in-progress and the failure detail names the check.
    const unverified = await request(f.port, 'POST', '/v1/learning/projects/proj-1/missions/test-mission-001/chapters/discovery/verify', { token: f.token, body: {} });
    assert.equal(unverified.status, 200);
    assert.equal(unverified.json.passed, false);
    assert.equal((unverified.json.chapter as Record<string, unknown>).state, 'in-progress');
    const results = unverified.json.results as Array<Record<string, unknown>>;
    assert.equal(results[0]?.passed, false);
  } finally {
    await close(f);
  }
});

test('learn-chapter-content: lesson content is path-confined; notes persist; chats are seeded server-side', async () => {
  const root = mkdtempSync(join(tmpdir(), 'devweft-mission-pack-'));
  const pack = join(root, 'pack');
  mkdirSync(join(pack, 'chapters'), { recursive: true });
  mkdirSync(join(pack, 'briefs'));
  writeFileSync(join(root, 'secret.md'), 'TOP SECRET');
  writeFileSync(join(pack, 'chapters', 'discovery.md'), '# Discovery lesson');
  symlinkSync(join(root, 'secret.md'), join(pack, 'chapters', 'specification.md'));
  symlinkSync(join(root, 'secret.md'), join(pack, 'glossary.md'));
  writeFileSync(join(pack, 'briefs', 'resident.md'), '# Resident\nI live here.');
  writeFileSync(join(pack, 'briefs', 'huge.md'), 'x'.repeat(70 * 1024));
  const seeded: Array<{ body: Record<string, unknown>; seed: string }> = [];
  let latest: Record<string, unknown> | null = null;
  const mission = { ...MISSION, chapters: [...MISSION.chapters, { ...MISSION.chapters[0]!, id: 'escape', content: '../secret.md' }] };
  const f = await setup({
    content: {
      missions: new Map([[mission.id, mission]]),
      packDir: () => pack,
      notesDir: join(root, 'notes'),
      chat: {
        latestRoute: () => latest,
        createSession: (body, seed) => { seeded.push({ body, seed }); return { status: 201, body: { session: { id: 'ide_1' } } }; },
      },
    },
  });
  const base = '/v1/learning/projects/proj-1/missions/test-mission-001';
  try {
    const content = await request(f.port, 'GET', `${base}/content`, { token: f.token });
    assert.equal(content.status, 200, JSON.stringify(content.json));
    assert.deepEqual((content.json.chapters as Array<{ id: string }>).map((c) => c.id), ['discovery']);
    assert.deepEqual((content.json.briefs as Array<{ id: string; title: string }>).map((b) => [b.id, b.title]), [['resident', 'Resident']]);
    assert.equal(content.json.glossary, null);
    assert.doesNotMatch(JSON.stringify(content.json), /TOP SECRET/);

    assert.equal((await request(f.port, 'POST', `${base}/notes`, { token: f.token, body: { text: '  ' } })).status, 400);
    assert.equal((await request(f.port, 'POST', `${base}/notes`, { token: f.token, body: { text: 'found it' } })).status, 200);
    const notes = await request(f.port, 'GET', `${base}/notes`, { token: f.token });
    assert.deepEqual((notes.json.notes as Array<{ text: string }>).map((n) => n.text), ['found it']);

    assert.equal((await request(f.port, 'POST', `${base}/chat`, { token: f.token, body: { kind: 'interview', id: 'resident' } })).status, 409);
    assert.equal((await request(f.port, 'POST', `${base}/chat`, { token: f.token, body: { kind: 'interview', id: '../secret' } })).status, 400);
    latest = { adapter: 'native-cli', model: 'm' };
    const chat = await request(f.port, 'POST', `${base}/chat`, { token: f.token, body: { kind: 'interview', id: 'resident', route: { model: 'other' } } });
    assert.equal(chat.status, 201);
    assert.equal(seeded[0]!.body.model, 'm');
    assert.equal(seeded[0]!.body.projectId, 'proj-1');
    assert.match(seeded[0]!.seed, /stay in character[^]*I live here/);
    await request(f.port, 'POST', `${base}/chat`, { token: f.token, body: { kind: 'mentor', id: 'discovery' } });
    assert.match(seeded[1]!.seed, /never full answers[^]*Discovery lesson/);
  } finally {
    await close(f);
    rmSync(root, { recursive: true, force: true });
  }
});
