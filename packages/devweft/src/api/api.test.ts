import { test } from 'node:test';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import http from 'node:http';
import { networkInterfaces } from 'node:os';
import { openStore } from '../store/index.ts';
import { createRedactor } from '../log/index.ts';
import { createApiServer, requireBearerToken } from './index.ts';
import type { ApiServer, SpecSyncSeam, TaskCommandHandler } from './index.ts';

interface Resp {
  status: number;
  headers: http.IncomingHttpHeaders;
  body: string;
}

function request(
  port: number,
  method: string,
  path: string,
  options: { headers?: Record<string, string>; body?: string; hostHeader?: string; address?: string } = {},
): Promise<Resp> {
  return new Promise((resolve, reject) => {
    const headers: Record<string, string> = {
      host: options.hostHeader ?? `127.0.0.1:${port}`,
      ...options.headers,
    };
    const req = http.request(
      { host: options.address ?? '127.0.0.1', port, method, path, headers },
      (res) => {
        let data = '';
        res.on('data', (c: Buffer) => { data += c.toString('utf8'); });
        res.on('end', () => resolve({ status: res.statusCode ?? 0, headers: res.headers, body: data }));
      },
    );
    req.on('error', reject);
    req.end(options.body);
  });
}

interface SseResult {
  status: number;
  ids: number[];
  data: string;
}

function readEvents(port: number, headers: Record<string, string>, windowMs = 600, path = '/v1/events'): Promise<SseResult> {
  return new Promise((resolve) => {
    const ids: number[] = [];
    let data = '';
    let buf = '';
    let status = 0;
    const req = http.get(
      { host: '127.0.0.1', port, path, headers: { host: `127.0.0.1:${port}`, ...headers } },
      (res) => {
        status = res.statusCode ?? 0;
        if (status !== 200) {
          res.resume();
          res.on('end', () => resolve({ status, ids, data }));
          return;
        }
        res.on('data', (c: Buffer) => {
          buf += c.toString('utf8');
          data += c.toString('utf8');
          let i: number;
          while ((i = buf.indexOf('\n\n')) !== -1) {
            const block = buf.slice(0, i);
            buf = buf.slice(i + 2);
            const m = /^id: (\d+)/m.exec(block);
            if (m) ids.push(Number(m[1]));
          }
        });
      },
    );
    req.on('error', () => {});
    setTimeout(() => {
      req.destroy();
      resolve({ status: status || 200, ids, data });
    }, windowMs);
  });
}

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

async function withServer(
  fn: (ctx: { dir: string; token: string; server: ApiServer; port: number; auth: Record<string, string>; redactor: ReturnType<typeof createRedactor> }) => Promise<void>,
  options: { handlers?: TaskCommandHandler; dbFile?: string; tokenFile?: string; vault?: import('./api.ts').VaultSeam | undefined; specSync?: SpecSyncSeam | undefined; update?: (() => Promise<{ current: string; latest: string; updateAvailable: boolean; url: string } | null>) | undefined } = {},
): Promise<void> {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-api-'));
  const dbFile = options.dbFile ?? join(dir, 'devweft.db');
  const tokenFile = options.tokenFile ?? join(dir, 'config', 'api-token');
  const token = requireBearerToken(tokenFile);
  const redactor = createRedactor();
  const store = openStore(dbFile);
  const server = createApiServer({
    store,
    tokenFile,
    redactor,
    devweftVersion: '0.1.0-test',
    handlers: options.handlers,
    vault: options.vault,
    specSync: options.specSync,
    update: options.update,
  });
  const { port } = await server.listen();
  try {
    await fn({ dir, token, server, port, auth: { authorization: `Bearer ${token}` }, redactor });
  } finally {
    await server.close();
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
}

test('GET /v1/version returns api and devweft fields (scenario: Version endpoint response)', async () => {
  await withServer(async ({ port, auth }) => {
    const res = await request(port, 'GET', '/v1/version', { headers: auth });
    assert.equal(res.status, 200);
    const body = JSON.parse(res.body) as { api?: string; devweft?: string };
    assert.match(body.api ?? '', /^1\.\d+\.\d+$/);
    assert.equal(body.devweft, '0.1.0-test');
  });
});

test('GET /v1/update with an injected seam returns the latest release', async () => {
  const latest = { current: '0.1.0-test', latest: '0.2.0', updateAvailable: true, url: 'https://github.com/saddam0509/DevWeft/releases/tag/v0.2.0' };
  await withServer(async ({ port, auth }) => {
    const res = await request(port, 'GET', '/v1/update', { headers: auth });
    assert.equal(res.status, 200);
    const body = JSON.parse(res.body) as typeof latest;
    assert.deepEqual(body, latest);
  }, { update: async () => latest });
});

test('GET /v1/update with a seam returning null returns updateAvailable false', async () => {
  await withServer(async ({ port, auth }) => {
    const res = await request(port, 'GET', '/v1/update', { headers: auth });
    assert.equal(res.status, 200);
    const body = JSON.parse(res.body) as { updateAvailable: boolean };
    assert.deepEqual(body, { updateAvailable: false });
  }, { update: async () => null });
});

test('GET /v1/update without a seam returns 501 not-implemented', async () => {
  await withServer(async ({ port, auth }) => {
    const res = await request(port, 'GET', '/v1/update', { headers: auth });
    assert.equal(res.status, 501);
    assert.equal((JSON.parse(res.body) as { error: { code: string } }).error.code, 'not-implemented');
  });
});

test('bad token, bad Host and foreign Origin are refused with the error envelope', async () => {
  await withServer(async ({ port, auth }) => {
    const noCred = await request(port, 'GET', '/v1/version');
    assert.equal(noCred.status, 401);
    assert.deepEqual(JSON.parse(noCred.body), { error: { code: 'unauthenticated', message: 'missing or invalid credentials' } });

    const wrong = await request(port, 'GET', '/v1/version', { headers: { authorization: 'Bearer wrong' } });
    assert.equal(wrong.status, 401);
    assert.equal((JSON.parse(wrong.body) as { error: { code: string } }).error.code, 'unauthenticated');

    const badHost = await request(port, 'GET', '/v1/version', { headers: auth, hostHeader: 'evil.example:1234' });
    assert.equal(badHost.status, 421);
    assert.equal((JSON.parse(badHost.body) as { error: { code: string } }).error.code, 'bad-host');

    const badOrigin = await request(port, 'GET', '/v1/version', { headers: { ...auth, origin: 'http://evil.example' } });
    assert.equal(badOrigin.status, 403);
    assert.equal((JSON.parse(badOrigin.body) as { error: { code: string } }).error.code, 'bad-origin');
  });
});

test('handler runs only after admission passes; refused requests change no state', async () => {
  let calls = 0;
  const handlers: TaskCommandHandler = {
    handleCommand: () => {
      calls += 1;
      return { status: 201, body: { created: true } };
    },
  };
  await withServer(async ({ port, auth }) => {
    const denied = await request(port, 'POST', '/v1/tasks', { body: '{"objective":"x"}' });
    assert.equal(denied.status, 401);
    assert.equal(calls, 0);

    const ok = await request(port, 'POST', '/v1/tasks', { headers: auth, body: '{"objective":"x","changeName":"alpha"}' });
    assert.equal(ok.status, 201);
    assert.equal(calls, 1);
  }, { handlers });
});

test('read-only task endpoints are backed by the store (scenarios: Task status via GET)', async () => {
  await withServer(async ({ port, auth }) => {
    // Seed through the store directly (the api tests share the same store).
    const list1 = await request(port, 'GET', '/v1/tasks?project=p1', { headers: auth });
    assert.equal(list1.status, 200);
    assert.deepEqual(JSON.parse(list1.body), { rows: [], total: 0 });

    const missing = await request(port, 'GET', '/v1/tasks/nope', { headers: auth });
    assert.equal(missing.status, 404);
    assert.equal((JSON.parse(missing.body) as { error: { code: string } }).error.code, 'not-found');

    const noProject = await request(port, 'GET', '/v1/tasks', { headers: auth });
    assert.equal(noProject.status, 400);
    assert.equal((JSON.parse(noProject.body) as { error: { code: string } }).error.code, 'bad-request');
  });
});

test('task status via GET includes status, lease token, expiry and attempt', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-api-task-'));
  const dbFile = join(dir, 'devweft.db');
  const tokenFile = join(dir, 'config', 'api-token');
  const token = requireBearerToken(tokenFile);
  const store = openStore(dbFile);
  store.insertTask({ id: 't1', projectId: 'p1', status: 'leased', attempt: 1, changeName: 'add-note-search', specItemId: 'M1', role: 'worker' });
  const lease = store.acquireLease({ taskId: 't1', owner: 'worker-1', ttlMs: 60_000 });
  assert.ok(lease);
  const server = createApiServer({ store, tokenFile, devweftVersion: '0.1.0-test' });
  const { port } = await server.listen();
  try {
    const res = await request(port, 'GET', '/v1/tasks/t1', { headers: { authorization: `Bearer ${token}` } });
    assert.equal(res.status, 200);
    const body = JSON.parse(res.body) as { id: string; status: string; leaseToken: number; expiry: number; attempt: number };
    assert.equal(body.id, 't1');
    assert.equal(body.status, 'leased');
    assert.equal(body.leaseToken, lease.token);
    assert.equal(body.expiry, lease.expiry);
    assert.equal(body.attempt, 1);
    // W2: the task page reads the spec link and role from this route, as the list does.
    const { changeName, specItemId, role } = JSON.parse(res.body) as Record<string, unknown>;
    assert.deepEqual([changeName, specItemId, role], ['add-note-search', 'M1', 'worker']);
  } finally {
    await server.close();
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('task list rows carry the current lease owner, null when unleased (R-H05)', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-api-owner-'));
  const tokenFile = join(dir, 'config', 'api-token');
  const token = requireBearerToken(tokenFile);
  const store = openStore(join(dir, 'devweft.db'));
  store.insertTask({ id: 't1', projectId: 'p1', status: 'leased', attempt: 1 });
  store.insertTask({ id: 't2', projectId: 'p1', status: 'draft', attempt: 1 });
  assert.ok(store.acquireLease({ taskId: 't1', owner: 'worker-1', ttlMs: 60_000 }));
  const server = createApiServer({ store, tokenFile, devweftVersion: '0.1.0-test' });
  const { port } = await server.listen();
  try {
    const res = await request(port, 'GET', '/v1/tasks?project=p1', { headers: { authorization: `Bearer ${token}` } });
    const rows = (JSON.parse(res.body) as { rows: { id: string; owner: string | null }[] }).rows;
    assert.equal(rows.find((r) => r.id === 't1')?.owner, 'worker-1');
    assert.equal(rows.find((r) => r.id === 't2')?.owner, null);
  } finally {
    await server.close();
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('write endpoints without an injected handler return 501 not-implemented in the envelope', async () => {
  await withServer(async ({ port, auth }) => {
    const res = await request(port, 'POST', '/v1/tasks', { headers: auth, body: '{"objective":"x"}' });
    assert.equal(res.status, 501);
    assert.equal((JSON.parse(res.body) as { error: { code: string } }).error.code, 'not-implemented');
  });
});

test('error messages pass through the redactor (scenario: Error message is redacted)', async () => {
  const handlers: TaskCommandHandler = {
    handleCommand: () => {
      throw new Error('failed with secret token sk-abcdefghijklmnop inside');
    },
  };
  await withServer(async ({ port, auth }) => {
    const res = await request(port, 'POST', '/v1/tasks', { headers: auth, body: '{"changeName":"alpha"}' });
    assert.equal(res.status, 500);
    assert.ok(!res.body.includes('sk-abcdefghijklmnop'));
    assert.ok(res.body.includes('[REDACTED:openai-key]'));
  }, { handlers });
});

test('manual create without changeName is refused and the handler never runs (scenario: Create without changeName is refused)', async () => {
  let calls = 0;
  const handlers: TaskCommandHandler = {
    handleCommand: () => {
      calls += 1;
      return { status: 201, body: { created: true } };
    },
  };
  await withServer(async ({ port, auth }) => {
    const missing = await request(port, 'POST', '/v1/tasks', { headers: auth, body: '{"objective":"x"}' });
    assert.equal(missing.status, 400);
    assert.equal((JSON.parse(missing.body) as { error: { code: string } }).error.code, 'bad-request');
    assert.equal(calls, 0);

    const invalid = await request(port, 'POST', '/v1/tasks', { headers: auth, body: '{"objective":"x","changeName":"Bad Name"}' });
    assert.equal(invalid.status, 400);
    assert.equal(calls, 0);

    // R-U03b review #5: a specItemId carrying a newline (line injection
    // toward a smuggled pre-ticked line) is refused before delegation.
    const smuggled = await request(port, 'POST', '/v1/tasks', {
      headers: auth,
      body: JSON.stringify({ objective: 'x', changeName: 'alpha', specItemId: '1.2\n- [x] 9.9 smuggled' }),
    });
    assert.equal(smuggled.status, 400);
    assert.equal(calls, 0);

    const ok = await request(port, 'POST', '/v1/tasks', { headers: auth, body: '{"objective":"x","changeName":"alpha"}' });
    assert.equal(ok.status, 201);
    assert.equal(calls, 1);
  }, { handlers });
});

test('spec change list and sync sit behind admission (scenario: Change list reads metadata from the project tree; scenario: Unadmitted sync is refused)', async () => {
  let synced: { projectId: string; changeName: string | undefined } | null = null;
  let linked: { projectId: string; changeName: string } | null = null;
  const specSync: SpecSyncSeam = {
    listChanges: () => [{ name: 'alpha', archived: false, ticked: 2, total: 5 }],
    sync: (projectId, changeName) => {
      synced = { projectId, changeName };
      return {
        status: 'committed',
        changes: [{ name: changeName ?? 'alpha', archived: false, ticked: 2, total: 5 }],
        conflicts: [],
        orphaned: [],
      };
    },
    linkStandaloneTasks: (projectId, changeName) => {
      linked = { projectId, changeName };
      return { linked: ['t1', 't2'], legacy: [] };
    },
  };
  await withServer(async ({ port, auth }) => {
    const denied = await request(port, 'GET', '/v1/spec/changes?project=p1');
    assert.equal(denied.status, 401);

    const listed = await request(port, 'GET', '/v1/spec/changes?project=p1', { headers: auth });
    assert.equal(listed.status, 200);
    assert.deepEqual((JSON.parse(listed.body) as { changes: unknown[] }).changes, [
      { name: 'alpha', archived: false, ticked: 2, total: 5 },
    ]);

    const deniedSync = await request(port, 'POST', '/v1/spec/sync', { body: '{"projectId":"p1"}' });
    assert.equal(deniedSync.status, 401);
    assert.equal(synced, null);

    const syncedRes = await request(port, 'POST', '/v1/spec/sync', { headers: auth, body: '{"projectId":"p1","changeName":"alpha"}' });
    assert.equal(syncedRes.status, 200);
    assert.deepEqual(synced, { projectId: 'p1', changeName: 'alpha' });
    const body = JSON.parse(syncedRes.body) as { sync: { status: string; changes: Array<{ ticked: number }> } };
    assert.equal(body.sync.status, 'committed');
    assert.equal(body.sync.changes[0]?.ticked, 2);

    // One-time legacy link migration (R-U03b): admitted, local scope.
    const deniedLink = await request(port, 'POST', '/v1/spec/link', { body: '{"projectId":"p1"}' });
    assert.equal(deniedLink.status, 401);
    assert.equal(linked, null);

    const linkedRes = await request(port, 'POST', '/v1/spec/link', { headers: auth, body: '{"projectId":"p1","changeName":"alpha"}' });
    assert.equal(linkedRes.status, 200);
    assert.deepEqual(linked, { projectId: 'p1', changeName: 'alpha' });
    assert.deepEqual(JSON.parse(linkedRes.body) as { linked: string[]; legacy: string[] }, { linked: ['t1', 't2'], legacy: [] });

    const badLink = await request(port, 'POST', '/v1/spec/link', { headers: auth, body: '{"projectId":"p1","changeName":"Bad Name"}' });
    assert.equal(badLink.status, 400);
  }, { specSync });
});

// R-U03b review LOW: the spec write routes refuse a remote principal
// (read scope, `local` stripped at admission) before the seam runs —
// same posture as the project-files routes. Pair locally, redeem on the
// remote host, then POST both spec routes with the remote cookie.
test('spec sync/link refuse a read/approve remote principal with 403 before the seam runs (R-U03b review)', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-api-spec-remote-'));
  const tokenFile = join(dir, 'config', 'api-token');
  const token = requireBearerToken(tokenFile);
  const store = openStore(join(dir, 'devweft.db'));
  let syncCalls = 0;
  let linkCalls = 0;
  const specSync: SpecSyncSeam = {
    listChanges: () => [{ name: 'alpha', archived: false, ticked: 0, total: 0 }],
    sync: () => {
      syncCalls += 1;
      return { status: 'noop', changes: [], conflicts: [], orphaned: [] };
    },
    linkStandaloneTasks: () => {
      linkCalls += 1;
      return { linked: [], legacy: [] };
    },
  };
  const server = createApiServer({
    store,
    tokenFile,
    specSync,
    remoteAccess: { allowedHosts: ['dw-remote.example:8443'] },
  } as Parameters<typeof createApiServer>[0]);
  const { port } = await server.listen();
  try {
    const auth = { authorization: `Bearer ${token}` };
    const pairing = await request(port, 'POST', '/v1/remote/pairing', { headers: auth, body: '{}' });
    assert.equal(pairing.status, 201, pairing.body);
    const code = (JSON.parse(pairing.body) as { code?: string }).code;
    assert.ok(code);
    const REMOTE_HOST = 'dw-remote.example:8443';
    const redeem = await request(port, 'POST', '/v1/remote/pair', {
      hostHeader: REMOTE_HOST,
      headers: { origin: `https://${REMOTE_HOST}`, 'content-type': 'application/json' },
      body: JSON.stringify({ code }),
    });
    assert.equal(redeem.status, 200, redeem.body);
    const setCookie = redeem.headers['set-cookie'];
    const cookieHeader = Array.isArray(setCookie) ? setCookie[0] ?? '' : (setCookie ?? '');
    const sid = /__Host-dw_remote=([^;]+)/.exec(cookieHeader)?.[1];
    assert.ok(sid, `expected remote cookie, got ${cookieHeader}`);
    const remoteHeaders = {
      host: REMOTE_HOST,
      origin: `https://${REMOTE_HOST}`,
      cookie: `__Host-dw_remote=${sid}`,
      'content-type': 'application/json',
    };
    // ADR-046: a session paired before phone-control keeps read/approve only.
    const idHash = createHash('sha256').update(sid).digest('hex');
    const paired = store.getRemoteSession(idHash);
    assert.ok(paired);
    store.addRemoteSession(idHash, { expiresAt: paired.expiresAt, scopes: ['read', 'approve'] });
    const syncRes = await request(port, 'POST', '/v1/spec/sync', {
      hostHeader: REMOTE_HOST,
      headers: remoteHeaders,
      body: '{"projectId":"p1","changeName":"alpha"}',
    });
    assert.equal(syncRes.status, 403, syncRes.body);
    assert.equal(syncCalls, 0, 'sync seam must not run for a remote principal');
    const linkRes = await request(port, 'POST', '/v1/spec/link', {
      hostHeader: REMOTE_HOST,
      headers: remoteHeaders,
      body: '{"projectId":"p1","changeName":"alpha"}',
    });
    assert.equal(linkRes.status, 403, linkRes.body);
    assert.equal(linkCalls, 0, 'link seam must not run for a remote principal');
    // A freshly paired (operate) session is admitted.
    store.addRemoteSession(idHash, { expiresAt: paired.expiresAt, scopes: paired.scopes });
    const operate = await request(port, 'POST', '/v1/spec/sync', {
      hostHeader: REMOTE_HOST,
      headers: remoteHeaders,
      body: '{"projectId":"p1","changeName":"alpha"}',
    });
    assert.equal(operate.status, 200, operate.body);
    assert.equal(syncCalls, 1);
  } finally {
    await server.close();
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('SSE on an empty store opens (headers flushed) with no events', async () => {
  await withServer(async ({ port, auth }) => {
    const first = await readEvents(port, auth);
    assert.equal(first.status, 200);
    assert.deepEqual(first.ids, []);
  });
});

test('SSE streams deliver stored events after Last-Event-ID and redact secrets (scenarios: SSE resume, Secret in a stream event is redacted)', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-api-sse2-'));
  const dbFile = join(dir, 'devweft.db');
  const tokenFile = join(dir, 'config', 'api-token');
  const token = requireBearerToken(tokenFile);
  const store = openStore(dbFile);
  const id1 = store.appendEvent({ projectId: 'p1', kind: 'task.created', actor: 'tester', payload: { n: 1 } });
  const id2 = store.appendEvent({ projectId: 'p1', kind: 'task.updated', actor: 'tester', payload: { note: 'key is sk-abcdefghijklmnop' } });
  const id3 = store.appendEvent({ projectId: 'p1', kind: 'task.updated', actor: 'tester', payload: { n: 3 } });
  const server = createApiServer({ store, tokenFile, devweftVersion: '0.1.0-test' });
  const { port } = await server.listen();
  const auth = { authorization: `Bearer ${token}` };
  try {
    const resumed = await readEvents(port, { ...auth, 'last-event-id': String(id1) });
    assert.equal(resumed.status, 200);
    assert.deepEqual(resumed.ids, [id2, id3]);
    assert.ok(!resumed.data.includes('sk-abcdefghijklmnop'));
    assert.ok(resumed.data.includes('[REDACTED:openai-key]'));

    const refused = await readEvents(port, {});
    assert.equal(refused.status, 401);

    const fromZero = await readEvents(port, auth);
    assert.deepEqual(fromZero.ids, [id1, id2, id3]);
  } finally {
    await server.close();
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('ORC-17: a fresh SSE connection replays only a recent window; since= and Last-Event-ID resume; tail=0 is live only', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-api-sse-tail-'));
  const tokenFile = join(dir, 'config', 'api-token');
  const token = requireBearerToken(tokenFile);
  const store = openStore(join(dir, 'devweft.db'));
  const ids: number[] = [];
  for (let i = 0; i < 250; i += 1) ids.push(store.appendEvent({ projectId: 'p1', kind: 'x', actor: 't', payload: { i } }));
  const server = createApiServer({ store, tokenFile, devweftVersion: '0.1.0-test' });
  const { port } = await server.listen();
  const auth = { authorization: `Bearer ${token}` };
  try {
    const fresh = await readEvents(port, auth);
    assert.equal(fresh.ids.length, 200, 'default window');
    assert.equal(fresh.ids[0], ids[50]);
    assert.deepEqual((await readEvents(port, auth, 600, '/v1/events?tail=3')).ids, ids.slice(-3));
    assert.deepEqual((await readEvents(port, auth, 600, '/v1/events?tail=0')).ids, []);
    assert.deepEqual((await readEvents(port, auth, 600, `/v1/events?since=${ids[246]}`)).ids, ids.slice(-3));
    assert.equal((await readEvents(port, { ...auth, 'last-event-id': '0' })).ids.length, 250, 'explicit resume from 0 keeps the full history');
    assert.equal((await readEvents(port, auth, 600, '/v1/events?tail=-1')).status, 400);
    // taskId narrows replay and the live tail to one task, beyond the global window.
    const old = store.appendEvent({ projectId: 'p1', taskId: 'T-old', kind: 'attempt-launched', actor: 't', payload: { owner: 'm' } });
    for (let i = 0; i < 210; i += 1) store.appendEvent({ projectId: 'p1', taskId: 'T-other', kind: 'x', actor: 't' });
    assert.ok(!(await readEvents(port, auth)).ids.includes(old), 'the global tail no longer reaches it');
    assert.deepEqual((await readEvents(port, auth, 600, '/v1/events?tail=200&taskId=T-old')).ids, [old]);
  } finally {
    await server.close();
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

// M8-05 correction (#79): the server writes one named `replay-complete`
// marker right after the synchronous replay — no `id:` line, so it never
// moves a client's Last-Event-ID — and then continues live streaming. The
// marker is sent exactly once per connection, also when nothing replayed,
// and carries the last replayed id (or the resume id when none).
test('SSE sends one id-less replay-complete marker after replay (scenario: replay-complete marker ends the replay)', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-api-sse-marker-'));
  const dbFile = join(dir, 'devweft.db');
  const tokenFile = join(dir, 'config', 'api-token');
  const token = requireBearerToken(tokenFile);
  const store = openStore(dbFile);
  const id1 = store.appendEvent({ projectId: 'p1', kind: 'task.created', actor: 'tester' });
  const id2 = store.appendEvent({ projectId: 'p1', kind: 'task.created', actor: 'tester' });
  const server = createApiServer({ store, tokenFile, devweftVersion: '0.1.0-test' });
  const { port } = await server.listen();
  const auth = { authorization: `Bearer ${token}` };
  try {
    const all = await readEvents(port, auth);
    const markers = all.data.split('\n\n').filter((b) => b.includes('event: replay-complete'));
    assert.equal(markers.length, 1, `exactly one marker: ${all.data}`);
    assert.doesNotMatch(markers[0] ?? '', /^id:/m, 'marker carries no id line');
    assert.match(markers[0] ?? '', new RegExp(`"lastId":${id2}\\b`), 'marker carries last replayed id');
    // The marker comes after every replayed event frame.
    assert.ok(all.data.indexOf('event: replay-complete') > all.data.lastIndexOf(`id: ${id2}`), 'marker after replay');

    // Empty replay (resume at the tail): marker still sent, with the
    // resume id, and exactly once.
    const empty = await readEvents(port, { ...auth, 'last-event-id': String(id2) });
    assert.deepEqual(empty.ids, []);
    const emptyMarkers = empty.data.split('\n\n').filter((b) => b.includes('event: replay-complete'));
    assert.equal(emptyMarkers.length, 1, `marker on empty replay: ${empty.data}`);
    assert.match(emptyMarkers[0] ?? '', new RegExp(`"lastId":${id2}\\b`), 'marker carries resume id on empty replay');
    assert.doesNotMatch(emptyMarkers[0] ?? '', /^id:/m, 'no id line on empty-replay marker');

    const zero = await readEvents(port, { ...auth, 'last-event-id': '0' });
    assert.deepEqual(zero.ids, [id1, id2]);
    assert.match(zero.data, /event: replay-complete/, 'marker also with explicit 0 resume');
  } finally {
    await server.close();
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('SSE live events arrive after headers flush (gate live-stream shape)', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-api-sse3-'));
  const dbFile = join(dir, 'devweft.db');
  const tokenFile = join(dir, 'config', 'api-token');
  const token = requireBearerToken(tokenFile);
  const store = openStore(dbFile);
  const id1 = store.appendEvent({ projectId: 'p1', kind: 'task.created', actor: 'tester' });
  const server = createApiServer({ store, tokenFile, devweftVersion: '0.1.0-test' });
  const { port } = await server.listen();
  const auth = { authorization: `Bearer ${token}` };
  try {
    let liveId = 0;
    const collecting = readEvents(port, { ...auth, 'last-event-id': String(id1) }, 900);
    await sleep(150);
    liveId = store.appendEvent({ projectId: 'p1', kind: 'task.updated', actor: 'tester' });
    const result = await collecting;
    assert.equal(result.status, 200);
    assert.deepEqual(result.ids, [liveId]);
  } finally {
    await server.close();
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('UI bootstrap exchanges a one-time token for an HttpOnly SameSite=Strict cookie and refuses reuse (scenarios: One-time token exchanged, Reused token refused)', async () => {
  await withServer(async ({ port, server, auth }) => {
    const ownOrigin = `http://127.0.0.1:${port}`;
    const oneTime = server.mintUiBootstrapToken();

    const boot = await request(port, 'GET', `/ui?t=${oneTime}`);
    assert.equal(boot.status, 303);
    const setCookie = String(boot.headers['set-cookie'] ?? '');
    assert.match(setCookie, /HttpOnly/);
    assert.match(setCookie, /SameSite=Strict/);
    const sid = /dw_session(?:_\d+)?=([^;]+)/.exec(setCookie)?.[1];
    assert.ok(sid);

    // M8-04 (DW-003): spent/invalid tokens get the small HTML guidance page
    // ("run devweft ui again"), not the JSON envelope.
    const reuse = await request(port, 'GET', `/ui?t=${oneTime}`);
    assert.equal(reuse.status, 401);
    assert.match(String(reuse.headers['content-type'] ?? ''), /text\/html/);
    assert.match(reuse.body, /devweft ui/);
    // web-ux-pass-1 U12: product colours, and the CSP admits exactly that style.
    const style = /<style>(.*)<\/style>/.exec(reuse.body)?.[1] ?? '';
    assert.match(style, /background:#090e1c/);
    assert.equal(reuse.headers['content-security-policy'], `default-src 'none'; style-src 'sha256-${createHash('sha256').update(style).digest('base64')}'`);
    assert.equal(reuse.body.includes('bootstrap-token-reused'), false, 'no JSON envelope on the guidance page');

    const wrongToken = await request(port, 'GET', '/ui?t=not-the-token');
    assert.equal(wrongToken.status, 401);
    assert.match(String(wrongToken.headers['content-type'] ?? ''), /text\/html/);
    assert.match(wrongToken.body, /devweft ui/);

    const badHostBoot = await request(port, 'GET', `/ui?t=${oneTime}`, { hostHeader: 'evil.example:9' });
    assert.equal(badHostBoot.status, 421);

    const cookieAuth = { cookie: `dw_session=${sid}` };
    const admitted = await request(port, 'GET', '/v1/version', { headers: cookieAuth });
    assert.equal(admitted.status, 200);

    const mutationNoOrigin = await request(port, 'POST', '/v1/tasks', { headers: cookieAuth, body: '{}' });
    assert.equal(mutationNoOrigin.status, 403);
    assert.equal((JSON.parse(mutationNoOrigin.body) as { error: { code: string } }).error.code, 'ui-origin-required');

    const mutationOwnOrigin = await request(port, 'POST', '/v1/tasks', { headers: { ...cookieAuth, origin: ownOrigin }, body: '{}' });
    assert.equal(mutationOwnOrigin.status, 501); // admitted; no handler injected

    void auth;
  });
});

test('POST /v1/ui/bootstrap mints a fresh one-time link each call (scenario: Fresh bootstrap token per ui invocation)', async () => {
  // The delegation seam mirrors serve's handleUiBootstrap gate: the route
  // requires the handler; the minted token replaces any unused one.
  const handler: TaskCommandHandler = {
    async handleCommand(request) {
      assert.equal(request.path, '/v1/ui/bootstrap');
      return { status: 200, body: {} };
    },
  };
  await withServer(async ({ port, auth, token }) => {
    const first = await request(port, 'POST', '/v1/ui/bootstrap', { headers: auth, body: '{}' });
    assert.equal(first.status, 200);
    const firstUrl = (JSON.parse(first.body) as { url: string }).url;
    const firstToken = /t=([^&\s]+)/.exec(firstUrl)?.[1];
    assert.ok(firstToken, `fresh url returned: ${first.body}`);

    const second = await request(port, 'POST', '/v1/ui/bootstrap', { headers: auth, body: '{}' });
    assert.equal(second.status, 200);
    const secondUrl = (JSON.parse(second.body) as { url: string }).url;
    const secondToken = /t=([^&\s]+)/.exec(secondUrl)?.[1];
    assert.ok(secondToken);
    assert.notEqual(secondToken, firstToken, 'each call mints a new token');

    // The newest link works; the superseded one is spent.
    const newest = await request(port, 'GET', `/ui?t=${secondToken}`);
    assert.equal(newest.status, 303);
    const spent = await request(port, 'GET', `/ui?t=${firstToken}`);
    assert.equal(spent.status, 401);
    assert.match(spent.body, /devweft ui/, 'spent token gets the guidance page');

    // Unauthenticated bootstrap mint is refused at admission.
    const noauth = await request(port, 'POST', '/v1/ui/bootstrap', { body: '{}' });
    assert.equal(noauth.status, 401, `unauthenticated mint refused (${noauth.body})`);
    void token;
  }, { handlers: handler });
});

test('UI session stored hashed survives a server restart on the same store file (scenario: UI session survives controller restart)', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-api-ui-'));
  const dbFile = join(dir, 'devweft.db');
  const tokenFile = join(dir, 'config', 'api-token');
  const token = requireBearerToken(tokenFile);
  const auth = { authorization: `Bearer ${token}` };
  let cookie = '';
  {
    const store = openStore(dbFile);
    const server = createApiServer({ store, tokenFile, devweftVersion: '0.1.0-test' });
    const { port } = await server.listen();
    try {
      const oneTime = server.mintUiBootstrapToken();
      const boot = await request(port, 'GET', `/ui?t=${oneTime}`);
      assert.equal(boot.status, 303);
      cookie = String(boot.headers['set-cookie'] ?? '');
    } finally {
      await server.close();
      store.close();
    }
  }
  const sid = /dw_session(?:_\d+)?=([^;]+)/.exec(cookie)?.[1];
  assert.ok(sid);
  {
    const store = openStore(dbFile);
    const server = createApiServer({ store, tokenFile, devweftVersion: '0.1.0-test' });
    const { port } = await server.listen();
    try {
      const res = await request(port, 'GET', '/v1/version', { headers: { cookie: `dw_session=${sid}` } });
      assert.equal(res.status, 200);
      void auth;
    } finally {
      await server.close();
      store.close();
    }
  }
  rmSync(dir, { recursive: true, force: true });
});

test('SSE resume after a server restart has no gap or duplicate (scenario: Resume after controller restart)', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-api-sse-restart-'));
  const dbFile = join(dir, 'devweft.db');
  const tokenFile = join(dir, 'config', 'api-token');
  const token = requireBearerToken(tokenFile);
  const auth = { authorization: `Bearer ${token}` };
  let lastId = 0;
  {
    const store = openStore(dbFile);
    const server = createApiServer({ store, tokenFile, devweftVersion: '0.1.0-test' });
    const { port } = await server.listen();
    try {
      const first = await readEvents(port, auth);
      assert.equal(first.status, 200);
      lastId = store.appendEvent({ projectId: 'p1', kind: 'task.created', actor: 'tester' });
      const second = store.appendEvent({ projectId: 'p1', kind: 'task.updated', actor: 'tester' });
      assert.ok(second > lastId);
      lastId = second;
    } finally {
      await server.close();
      store.close();
    }
  }
  {
    const store = openStore(dbFile);
    const server = createApiServer({ store, tokenFile, devweftVersion: '0.1.0-test' });
    const { port } = await server.listen();
    try {
      const resumed = await readEvents(port, { ...auth, 'last-event-id': String(lastId - 1) });
      assert.equal(resumed.status, 200);
      assert.deepEqual(resumed.ids, [lastId]);
    } finally {
      await server.close();
      store.close();
    }
  }
  rmSync(dir, { recursive: true, force: true });
});

test('listener is not reachable on a LAN address (gate not-reachable-on-lan shape)', async () => {
  const lan = Object.values(networkInterfaces()).flat()
    .find((a) => a && a.family === 'IPv4' && !a.internal)?.address;
  if (!lan) return;
  await withServer(async ({ port, auth }) => {
    await assert.rejects(
      request(port, 'GET', '/v1/version', { headers: auth, address: lan }),
      /ECONNREFUSED|ETIMEDOUT|EHOSTUNREACH/,
    );
  });
});

test('unknown route and wrong method use the envelope', async () => {
  await withServer(async ({ port, auth }) => {
    const nf = await request(port, 'GET', '/v1/nope', { headers: auth });
    assert.equal(nf.status, 404);
    assert.equal((JSON.parse(nf.body) as { error: { code: string } }).error.code, 'not-found');

    const wrongMethod = await request(port, 'DELETE', '/v1/version', { headers: auth });
    assert.equal(wrongMethod.status, 405);
    assert.equal((JSON.parse(wrongMethod.body) as { error: { code: string } }).error.code, 'method-not-allowed');
  });
});

test('ephemeral port is reported by listen() and the server binds 127.0.0.1', async () => {
  await withServer(async ({ port, server }) => {
    assert.ok(port > 0);
    const addr = server.address();
    assert.equal(addr.address, '127.0.0.1');
    assert.equal(addr.port, port);
  });
});

test('a non-loopback bind host is refused before listening', () => {
  const dir = mkdtempSync(join(tmpdir(), 'dw-api-host-'));
  const store = openStore(join(dir, 'store.db'));
  try {
    assert.throws(
      () => createApiServer({ store, tokenFile: join(dir, 'token'), devweftVersion: '0.1.0-test', host: '0.0.0.0' }),
      /non-loopback/,
    );
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('no sidecar session database is created next to the token file (scenario: UI session bootstrap)', async () => {
  const { existsSync, readdirSync } = await import('node:fs');
  await withServer(async ({ dir, server, port }) => {
    const oneTime = server.mintUiBootstrapToken();
    const boot = await request(port, 'GET', `/ui?t=${oneTime}`);
    assert.equal(boot.status, 303);
    // No sidecar session database next to the token file; walk the tree.
    const walk = (d: string): string[] =>
      readdirSync(d, { withFileTypes: true }).flatMap((e) => {
        const p = join(d, e.name);
        return e.isDirectory() ? walk(p) : [p];
      });
    const files = walk(dir);
    const sidecarNeedle = `.${'sessions'}.db`;
    assert.ok(!files.some((f) => f.endsWith(sidecarNeedle)), `unexpected sidecar file: ${files.join(', ')}`);
    assert.equal(existsSync(join(dir, 'config', `api-token${sidecarNeedle}`)), false);
  });
});
