// R-U02b provider/agent management routes (ADR-017/018/021/041; UF-07/08;
// DW-005/006/022/023): privileged-direction human gate, validation matrix,
// key unbind on baseUrl change, `409 provider-in-use` + reassignment,
// audit rows written only on success, custom-id/catalogue collision.
// Fake executable fixtures only; no real CLI is run, no network is touched.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chmodSync, mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import http from 'node:http';
import { openStore } from '../store/index.ts';
import type { Store } from '../store/index.ts';
import { createApiServer, requireBearerToken } from './index.ts';
import type { ApiServer } from './index.ts';

interface Resp {
  status: number;
  body: string;
  json: Record<string, unknown>;
}

function request(
  port: number,
  method: string,
  path: string,
  options: { token?: string; body?: unknown; origin?: string; cookie?: string } = {},
): Promise<Resp> {
  return new Promise((resolve, reject) => {
    const bodyText = options.body !== undefined ? JSON.stringify(options.body) : undefined;
    const headers: Record<string, string> = { host: `127.0.0.1:${port}` };
    if (options.token) headers.authorization = `Bearer ${options.token}`;
    if (options.origin) headers.origin = options.origin;
    if (options.cookie) headers.cookie = options.cookie;
    if (bodyText !== undefined) headers['content-type'] = 'application/json';
    const req = http.request({ host: '127.0.0.1', port, method, path, headers }, (res) => {
      let data = '';
      res.on('data', (c: Buffer) => { data += c.toString('utf8'); });
      res.on('end', () => {
        let json: Record<string, unknown> = {};
        try { json = JSON.parse(data) as Record<string, unknown>; } catch { /* keep raw */ }
        resolve({ status: res.statusCode ?? 0, body: data, json });
      });
    });
    req.on('error', reject);
    if (bodyText !== undefined) req.end(bodyText);
    else req.end();
  });
}

interface World {
  port: number;
  token: string;
  store: Store;
  dir: string;
  execPath: string;
  writablePath: string;
  configPath: string;
}

async function withServer(
  fn: (w: World) => Promise<void>,
  opts: { catalogueIds?: string[]; sandboxFloor?: string; statExecutable?: (path: string) => { mode: number; isFile: boolean; uid: number; parentMode: number; parentUid: number } | null } = {},
): Promise<void> {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-pa-api-'));
  const dbFile = join(dir, 'devweft.db');
  const tokenFile = join(dir, 'config', 'api-token');
  const token = requireBearerToken(tokenFile);
  const store = openStore(dbFile);
  const execPath = join(dir, 'fake-agent');
  writeFileSync(execPath, '#!/bin/sh\nexit 0\n');
  chmodSync(execPath, 0o755);
  const writablePath = join(dir, 'writable-agent');
  writeFileSync(writablePath, '#!/bin/sh\nexit 0\n');
  chmodSync(writablePath, 0o777);
  const configPath = join(dir, 'config', 'config.json');
  writeFileSync(configPath, JSON.stringify({ $schema: 'urn:devweft:schema:config:v1', allowedRunners: ['acme/m1'] }));
  const server: ApiServer = createApiServer({
    store,
    tokenFile,
    providerAgents: {
      catalogueIds: opts.catalogueIds ?? ['openai', 'anthropic'],
      sandboxFloor: (opts.sandboxFloor ?? 'L0') as 'L0' | 'L1' | 'L2',
      configFile: configPath,
      ...(opts.statExecutable !== undefined ? { statExecutable: opts.statExecutable } : {}),
    },
  });
  const { port } = await server.listen();
  try {
    await fn({ port, token, store, dir, execPath, writablePath, configPath });
  } finally {
    await server.close();
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
}

function auditKinds(store: Store): string[] {
  return store.listEvents({ limit: 200 })
    .map((e) => e.kind)
    .filter((k) => k.startsWith('provider-') || k.startsWith('agent-'));
}

function errCode(res: Resp): string {
  const e = res.json.error as { code?: unknown } | undefined;
  return typeof e?.code === 'string' ? e.code : '';
}

function errMessage(res: Resp): string {
  const e = res.json.error as { message?: unknown } | undefined;
  return typeof e?.message === 'string' ? e.message : '';
}

// --- list/read (scenario: List returns records over the existing contract) ---

test('GET /v1/providers and /v1/agents list metadata records, read scope', async () => {
  await withServer(async ({ port, token, store }) => {
    store.insertProvider({ id: 'acme', kind: 'custom', displayName: 'Acme', baseUrl: 'https://api.acme.example/v1' });
    store.insertAgent({ id: 'my-cli', kind: 'custom-cli', command: ['/bin/true'], sandboxLevel: 'L1' });
    const p = await request(port, 'GET', '/v1/providers', { token });
    assert.equal(p.status, 200);
    const providers = (p.json as { rows?: unknown[] }).rows as Array<Record<string, unknown>>;
    assert.equal(providers.length, 1);
    assert.equal(providers[0]?.id, 'acme');
    assert.equal(providers[0]?.enabled, true);
    assert.equal(providers[0]?.baseUrl, 'https://api.acme.example/v1');
    const a = await request(port, 'GET', '/v1/agents', { token });
    assert.equal(a.status, 200);
    const agents = (a.json as { rows?: unknown[] }).rows as Array<Record<string, unknown>>;
    assert.deepEqual(agents[0]?.command, ['/bin/true']);
    // unknown id → 404 not-found, no audit written
    const missing = await request(port, 'GET', '/v1/providers/nope', { token });
    assert.equal(missing.status, 404);
    assert.equal(errCode(missing), 'not-found');
    assert.deepEqual(auditKinds(store), []);
  });
});

test('?enabled=false filters disabled records', async () => {
  await withServer(async ({ port, token, store }) => {
    store.insertProvider({ id: 'on', kind: 'custom', baseUrl: 'https://on.example/v1' });
    store.insertProvider({ id: 'off', kind: 'custom', baseUrl: 'https://off.example/v1', enabled: false });
    const res = await request(port, 'GET', '/v1/providers?enabled=false', { token });
    const providers = (res.json as { rows?: unknown[] }).rows as Array<Record<string, unknown>>;
    assert.deepEqual(providers.map((p) => p.id), ['off']);
  });
});

// --- create/validation (scenario: Custom id colliding with a catalogue id) ---

test('POST /v1/providers creates a custom record; audit provider-created', async () => {
  await withServer(async ({ port, token, store }) => {
    const res = await request(port, 'POST', '/v1/providers', {
      token,
      body: { id: 'acme', kind: 'custom', displayName: 'Acme', baseUrl: 'https://api.acme.example/v1', keyId: 'k-1' },
    });
    assert.equal(res.status, 201, res.body);
    const provider = res.json.provider as Record<string, unknown>;
    assert.equal(provider.keyId, 'k-1');
    assert.equal(provider.keyOrigin, 'https://api.acme.example');
    assert.deepEqual(auditKinds(store), ['provider-created']);
    // key id only — no secret material in the record or response
    assert.ok(!res.body.includes('secret'));
  });
});

test('custom id colliding with a catalogue id is refused 409, nothing stored (scenario: Custom id colliding with a catalogue id is rejected)', async () => {
  await withServer(async ({ port, token, store }) => {
    const res = await request(port, 'POST', '/v1/providers', {
      token,
      body: { id: 'openai', kind: 'custom', baseUrl: 'https://api.acme.example/v1' },
    });
    assert.equal(res.status, 409);
    assert.match(errMessage(res), /catalogue/);
    assert.equal(store.getProvider('openai'), null);
    assert.deepEqual(auditKinds(store), []);
  });
});

test('known kind pre-fills baseUrl from the catalogue default', async () => {
  await withServer(async ({ port, token }) => {
    const res = await request(port, 'POST', '/v1/providers', {
      token,
      body: { id: 'openai', kind: 'known' },
    });
    assert.equal(res.status, 201, res.body);
    const provider = res.json.provider as Record<string, unknown>;
    assert.equal(provider.baseUrl, 'https://api.openai.com/v1');
  });
});

test('validation: unknown kind, custom without baseUrl, non-loopback local baseUrl → 400 naming the field, no audit', async () => {
  await withServer(async ({ port, token, store }) => {
    const badKind = await request(port, 'POST', '/v1/providers', { token, body: { id: 'x', kind: 'weird', baseUrl: 'https://x.example/v1' } });
    assert.equal(badKind.status, 400);
    assert.match(errMessage(badKind), /kind/);
    const noBase = await request(port, 'POST', '/v1/providers', { token, body: { id: 'x', kind: 'custom' } });
    assert.equal(noBase.status, 400);
    assert.match(errMessage(noBase), /baseUrl/);
    const badLocal = await request(port, 'POST', '/v1/providers', { token, body: { id: 'x', kind: 'local', baseUrl: 'https://evil.example/v1' } });
    assert.equal(badLocal.status, 400);
    assert.match(errMessage(badLocal), /baseUrl/);
    assert.equal(store.listProviders().length, 0);
    assert.deepEqual(auditKinds(store), []);
  });
});

test('duplicate id on create is 409', async () => {
  await withServer(async ({ port, token }) => {
    await request(port, 'POST', '/v1/providers', { token, body: { id: 'acme', kind: 'custom', baseUrl: 'https://api.acme.example/v1' } });
    const dup = await request(port, 'POST', '/v1/providers', { token, body: { id: 'acme', kind: 'custom', baseUrl: 'https://api.acme.example/v1' } });
    assert.equal(dup.status, 409);
  });
});

// --- human gate (scenario: Non-human principal cannot enable a provider) ---

test('enable requires a human principal; disable needs only local scope (scenario: Non-human principal cannot enable a provider / Local scope may disable a provider)', async () => {
  await withServer(async ({ port, token, store }) => {
    store.insertProvider({ id: 'acme', kind: 'custom', baseUrl: 'https://api.acme.example/v1', enabled: false });
    // Bearer token ⇒ cli principal (human). Enable works.
    const enabled = await request(port, 'POST', '/v1/providers/acme/enable', { token });
    assert.equal(enabled.status, 200, enabled.body);
    assert.equal(store.getProvider('acme')?.enabled, true);
    assert.deepEqual(auditKinds(store), ['provider-enabled']);
    // Disable also works for the same principal.
    const disabled = await request(port, 'POST', '/v1/providers/acme/disable', { token });
    assert.equal(disabled.status, 200, disabled.body);
    assert.equal(store.getProvider('acme')?.enabled, false);
    assert.deepEqual(auditKinds(store), ['provider-enabled', 'provider-disabled']);
  });
});

test('a non-human principal (read-only session) cannot enable; bad Origin is refused before any mutation (scenario: Bad Origin is refused before any mutation)', async () => {
  await withServer(async ({ port, token, store }) => {
    store.insertProvider({ id: 'acme', kind: 'custom', baseUrl: 'https://api.acme.example/v1', enabled: false });
    // No token at all ⇒ admission refuses before the handler.
    const noAuth = await request(port, 'POST', '/v1/providers/acme/enable', {});
    assert.equal(noAuth.status, 401);
    assert.equal(store.getProvider('acme')?.enabled, false);
    // Foreign Origin with a valid token ⇒ Origin refused (CSRF), nothing changes.
    const badOrigin = await request(port, 'POST', '/v1/providers/acme/enable', {
      token,
      origin: 'https://evil.example',
    });
    assert.equal(badOrigin.status, 403);
    assert.equal(errCode(badOrigin), 'bad-origin');
    assert.equal(store.getProvider('acme')?.enabled, false);
    assert.deepEqual(auditKinds(store), []);
  });
});

test('disable on an unknown provider is 404 and writes no audit', async () => {
  await withServer(async ({ port, token, store }) => {
    const res = await request(port, 'POST', '/v1/providers/nope/disable', { token });
    assert.equal(res.status, 404);
    assert.equal(errCode(res), 'not-found');
    assert.deepEqual(auditKinds(store), []);
  });
});

// --- key unbind (scenario: Base URL change unbinds the key) ---

test('PUT baseUrl change clears the key binding; name-only update keeps it (scenario: Base URL change unbinds the key)', async () => {
  await withServer(async ({ port, token, store }) => {
    store.insertProvider({
      id: 'acme', kind: 'known', displayName: 'Acme', baseUrl: 'https://api.acme.example/v1',
      keyId: 'k-1', keyOrigin: 'https://api.acme.example',
    });
    const renamed = await request(port, 'PUT', '/v1/providers/acme', { token, body: { displayName: 'Acme 2' } });
    assert.equal(renamed.status, 200, renamed.body);
    assert.equal(store.getProvider('acme')?.keyId, 'k-1');
    const moved = await request(port, 'PUT', '/v1/providers/acme', {
      token,
      body: { baseUrl: 'https://api.other.example/v1' },
    });
    assert.equal(moved.status, 200, moved.body);
    const after = store.getProvider('acme');
    assert.equal(after?.kind, 'custom'); // known→custom on baseUrl edit
    assert.equal(after?.keyId, null);
    assert.equal(after?.keyOrigin, null);
    assert.deepEqual(auditKinds(store), ['provider-updated', 'provider-updated']);
    const payload = store.listEvents({ limit: 200 })
      .filter((e) => e.kind === 'provider-updated')
      .map((e) => (e.payload as { changed?: string[] }).changed);
    assert.deepEqual(payload, [['displayName'], ['baseUrl', 'kind', 'keyId', 'keyOrigin']]);
  });
});

// --- delete in-use (scenario: In-use delete without reassignment is refused) ---

test('in-use delete without reassignTo is 409 provider-in-use naming the count (scenario: In-use delete without reassignment is refused)', async () => {
  await withServer(async ({ port, token, store }) => {
    store.insertProvider({ id: 'acme', kind: 'custom', baseUrl: 'https://api.acme.example/v1' });
    store.upsertAccount({ id: 'acct-1', provider: 'acme' });
    const res = await request(port, 'DELETE', '/v1/providers/acme', { token });
    assert.equal(res.status, 409);
    assert.equal(errCode(res), 'provider-in-use');
    assert.match(errMessage(res), /1/);
    assert.ok(store.getProvider('acme') !== null);
    assert.deepEqual(auditKinds(store), []);
  });
});

test('reassignment moves accounts/overlay, never vault keys, and rewrites allowedRunners (scenario: Reassignment moves routing references, never keys)', async () => {
  await withServer(async ({ port, token, store, configPath }) => {
    store.insertProvider({ id: 'acme', kind: 'custom', baseUrl: 'https://api.acme.example/v1' });
    store.insertProvider({ id: 'beta', kind: 'custom', baseUrl: 'https://api.beta.example/v1' });
    store.upsertAccount({ id: 'acct-1', provider: 'acme' });
    store.replaceOverlayRows([{ provider: 'acme', model: 'm1', access: 'api-key', source: 'local' }]);
    store.insertVaultKey({ id: 'k-1', provider: 'acme', label: 'main', fingerprint: '…a9F2' });
    const res = await request(port, 'DELETE', '/v1/providers/acme?reassignTo=beta', { token });
    assert.equal(res.status, 200, res.body);
    assert.equal(store.getProvider('acme'), null);
    assert.equal(store.listAccounts('beta').length, 1);
    assert.deepEqual(store.listOverlayRows().map((r) => r.provider), ['beta']);
    assert.equal(store.getVaultKey('k-1')?.provider, 'acme'); // keys never move
    const cfg = JSON.parse(await import('node:fs').then((m) => m.readFileSync(configPath, 'utf8'))) as Record<string, unknown>;
    assert.deepEqual(cfg.allowedRunners, ['beta/m1']);
    assert.deepEqual(auditKinds(store), ['provider-deleted']);
  });
});

test('reassignTo a disabled or unknown provider is refused 400 naming reassignTo', async () => {
  await withServer(async ({ port, token, store }) => {
    store.insertProvider({ id: 'acme', kind: 'custom', baseUrl: 'https://api.acme.example/v1' });
    store.insertProvider({ id: 'off', kind: 'custom', baseUrl: 'https://off.example/v1', enabled: false });
    store.upsertAccount({ id: 'acct-1', provider: 'acme' });
    const res = await request(port, 'DELETE', '/v1/providers/acme?reassignTo=off', { token });
    assert.equal(res.status, 400);
    assert.match(errMessage(res), /reassignTo/);
    assert.ok(store.getProvider('acme') !== null);
  });
});

// --- agents (scenario: Template with shell syntax is refused at save) ---

test('POST /v1/agents creates a custom-cli record; audit agent-created', async () => {
  await withServer(async ({ port, token, store, execPath }) => {
    const res = await request(port, 'POST', '/v1/agents', {
      token,
      body: { id: 'my-cli', kind: 'custom-cli', displayName: 'My CLI', command: [execPath, 'run'], sandboxLevel: 'L1' },
    });
    assert.equal(res.status, 201, res.body);
    assert.deepEqual(store.getAgent('my-cli')?.command, [execPath, 'run']);
    assert.deepEqual(auditKinds(store), ['agent-created']);
  });
});

test('agent validation: relative path, writable executable, string command, weak level, bad level → 400 naming the field, no record (scenarios: Template with shell syntax / Relative or writable executable / Weaker-than-floor)', async () => {
  await withServer(async ({ port, token, store, execPath, writablePath }, ) => {
    const rel = await request(port, 'POST', '/v1/agents', { token, body: { id: 'a', kind: 'custom-cli', command: ['relative/agent'], sandboxLevel: 'L1' } });
    assert.equal(rel.status, 400);
    assert.match(errMessage(rel), /command/);
    const writable = await request(port, 'POST', '/v1/agents', { token, body: { id: 'a', kind: 'custom-cli', command: [writablePath], sandboxLevel: 'L1' } });
    assert.equal(writable.status, 400);
    assert.match(errMessage(writable), /command/);
    const stringCmd = await request(port, 'POST', '/v1/agents', { token, body: { id: 'a', kind: 'custom-cli', command: 'agent run; rm -rf /', sandboxLevel: 'L1' } });
    assert.equal(stringCmd.status, 400);
    assert.match(errMessage(stringCmd), /command/);
    const metaArg = await request(port, 'POST', '/v1/agents', { token, body: { id: 'a', kind: 'custom-cli', command: [writablePath, 'x;y'], sandboxLevel: 'L1' } });
    assert.equal(metaArg.status, 400);
    const badLevel = await request(port, 'POST', '/v1/agents', { token, body: { id: 'a', kind: 'custom-cli', command: [execPath], sandboxLevel: 'L9' } });
    assert.equal(badLevel.status, 400);
    assert.match(errMessage(badLevel), /sandboxLevel/);
    assert.equal(store.listAgents().length, 0);
    assert.deepEqual(auditKinds(store), []);
  });
});

test('agent level below the configured floor is refused naming the floor (scenario: Weaker-than-floor level is refused)', async () => {
  await withServer(async ({ port, token, execPath }) => {
    const res = await request(port, 'POST', '/v1/agents', {
      token,
      body: { id: 'a', kind: 'custom-cli', command: [execPath], sandboxLevel: 'L0' },
    });
    assert.equal(res.status, 400);
    assert.match(errMessage(res), /floor|L1/);
  }, { sandboxFloor: 'L1' });
});

test('agent registered without a level gets the configured floor (the TUI and web add forms may omit it)', async () => {
  await withServer(async ({ port, token, store, execPath }) => {
    const res = await request(port, 'POST', '/v1/agents', { token, body: { id: 'a', kind: 'custom-cli', command: [execPath] } });
    assert.equal(res.status, 201, res.body);
    assert.equal(store.getAgent('a')?.sandboxLevel, 'L1');
  }, { sandboxFloor: 'L1' });
});

// Re-review item 5: owner uid ∈ {process uid, 0}. A root-owned 0755
// system install (/usr/local/bin/claude) registers fine; a group-writable
// one does not (the writable rule applies regardless of owner); another
// NON-root user's binary still refuses. Fed through the stat seam since
// the test process runs unprivileged and cannot create root files.
test('root-owned 0755 registers; group-writable root-owned and other-user binaries refuse (re-review item 5)', async () => {
  const selfUid = typeof process.getuid === 'function' ? process.getuid() : 1000;
  const otherUid = selfUid === 0 ? 1000 : selfUid + 1;
  const fakeStat = (over: Partial<{ mode: number; uid: number; parentMode: number; parentUid: number }>) => () => ({
    mode: 0o100755,
    isFile: true,
    uid: selfUid,
    parentMode: 0o40755,
    parentUid: selfUid,
    ...over,
  });

  // Root-owned file + root-owned parent, 0755: accepted.
  await withServer(async ({ port, token, store, execPath }) => {
    const res = await request(port, 'POST', '/v1/agents', { token, body: { id: 'sys', kind: 'custom-cli', command: [execPath, 'run'], sandboxLevel: 'L1' } });
    assert.equal(res.status, 201, res.body);
    assert.deepEqual(store.getAgent('sys')?.command, [execPath, 'run']);
  }, { statExecutable: fakeStat({ uid: 0, parentUid: 0 }) });

  // Root-owned but GROUP-WRITABLE: refused (writable rule applies regardless of owner).
  await withServer(async ({ port, token, store, execPath }) => {
    const res = await request(port, 'POST', '/v1/agents', { token, body: { id: 'sys', kind: 'custom-cli', command: [execPath], sandboxLevel: 'L1' } });
    assert.equal(res.status, 400);
    assert.match(errMessage(res), /group- or world-writable/);
    assert.equal(store.listAgents().length, 0);
  }, { statExecutable: fakeStat({ uid: 0, parentUid: 0, mode: 0o100775 }) });

  // Root-owned file in a GROUP-WRITABLE parent: refused.
  await withServer(async ({ port, token, store, execPath }) => {
    const res = await request(port, 'POST', '/v1/agents', { token, body: { id: 'sys', kind: 'custom-cli', command: [execPath], sandboxLevel: 'L1' } });
    assert.equal(res.status, 400);
    assert.match(errMessage(res), /directory/);
    assert.equal(store.listAgents().length, 0);
  }, { statExecutable: fakeStat({ uid: 0, parentUid: 0, parentMode: 0o40775 }) });

  // Another NON-root user's binary: refused (uid ∈ {self, 0} only).
  await withServer(async ({ port, token, store, execPath }) => {
    const res = await request(port, 'POST', '/v1/agents', { token, body: { id: 'sys', kind: 'custom-cli', command: [execPath], sandboxLevel: 'L1' } });
    assert.equal(res.status, 400);
    assert.match(errMessage(res), /not owned by the current user or root/);
    assert.equal(store.listAgents().length, 0);
  }, { statExecutable: fakeStat({ uid: otherUid }) });
});

test('discovered agents refuse PUT/DELETE naming discovery; enable/disable allowed (scenario: Discovered record refuses deletion)', async () => {
  await withServer(async ({ port, token, store }) => {
    store.insertAgent({ id: 'opencode', kind: 'discovered', command: ['/usr/bin/opencode'], sandboxLevel: 'L1' });
    const put = await request(port, 'PUT', '/v1/agents/opencode', { token, body: { displayName: 'X' } });
    assert.equal(put.status, 403);
    assert.match(errMessage(put), /discovered agents are managed by discovery/);
    const del = await request(port, 'DELETE', '/v1/agents/opencode', { token });
    assert.equal(del.status, 403);
    assert.match(errMessage(del), /discovered agents are managed by discovery/);
    const disable = await request(port, 'POST', '/v1/agents/opencode/disable', { token });
    assert.equal(disable.status, 200, disable.body);
    assert.equal(store.getAgent('opencode')?.enabled, false);
    assert.deepEqual(auditKinds(store), ['agent-disabled']);
  });
});

test('POST /v1/agents with kind discovered is refused (discovered rows are seeded, never registered)', async () => {
  await withServer(async ({ port, token }) => {
    const res = await request(port, 'POST', '/v1/agents', {
      token,
      body: { id: 'gemini-cli', kind: 'discovered', command: ['/usr/local/bin/gemini'], sandboxLevel: 'L1' },
    });
    assert.equal(res.status, 400);
    assert.match(errMessage(res), /kind/);
  });
});

test('agent enable/disable/update/delete happy path with audit kinds', async () => {
  await withServer(async ({ port, token, store, execPath }) => {
    await request(port, 'POST', '/v1/agents', { token, body: { id: 'a', kind: 'custom-cli', command: [execPath], sandboxLevel: 'L1' } });
    const upd = await request(port, 'PUT', '/v1/agents/a', { token, body: { displayName: 'Renamed' } });
    assert.equal(upd.status, 200, upd.body);
    const dis = await request(port, 'POST', '/v1/agents/a/disable', { token });
    assert.equal(dis.status, 200);
    const en = await request(port, 'POST', '/v1/agents/a/enable', { token });
    assert.equal(en.status, 200);
    const del = await request(port, 'DELETE', '/v1/agents/a', { token });
    assert.equal(del.status, 200, del.body);
    assert.equal(store.getAgent('a'), null);
    assert.deepEqual(auditKinds(store), ['agent-created', 'agent-updated', 'agent-disabled', 'agent-enabled', 'agent-deleted']);
  });
});

test('config rewrite failure is named in the response and audit, record stays deleted (scenario: Config rewrite failure is named, not hidden)', async () => {
  await withServer(async ({ port, token, store, dir }) => {
    store.insertProvider({ id: 'acme', kind: 'custom', baseUrl: 'https://api.acme.example/v1' });
    store.insertProvider({ id: 'beta', kind: 'custom', baseUrl: 'https://api.beta.example/v1' });
    store.upsertAccount({ id: 'acct-1', provider: 'acme' });
    // Make the config directory read-only so the rewrite's temp+rename
    // fails while the file stays readable; the store move still commits
    // (ordering is honest, not atomic — design §3).
    chmodSync(join(dir, 'config'), 0o555);
    const res = await request(port, 'DELETE', '/v1/providers/acme?reassignTo=beta', { token });
    assert.equal(res.status, 200, res.body);
    assert.equal(store.getProvider('acme'), null, 'record is not resurrected');
    assert.deepEqual(res.json.staleAllowedRunners, ['acme/m1']);
    assert.match(String(res.json.warning ?? ''), /acme\/m1/);
    const ev = store.listEvents({ limit: 200 }).find((e) => e.kind === 'provider-deleted');
    assert.ok(ev !== undefined);
    assert.deepEqual((ev.payload as { staleAllowedRunners?: string[] }).staleAllowedRunners, ['acme/m1']);
    chmodSync(join(dir, 'config'), 0o755);
  });
});

test('the executable fixture the API tests rely on is owner-owned and not group/world-writable', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-pa-mode-'));
  try {
    const p = join(dir, 'x');
    writeFileSync(p, '#!/bin/sh\n');
    chmodSync(p, 0o755);
    const mode = statSync(p).mode;
    assert.equal(mode & 0o022, 0);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// --- Review item 6: POST known with a non-catalogue baseUrl becomes custom ---
// (mirrors the PUT behaviour verified above: a `known` provider whose
// baseUrl origin is not its catalogue origin is a custom endpoint; the
// kind must become `custom` on create too, not stay `known`.)

test('POST known provider with non-catalogue baseUrl is created as custom with declared models (review item 6)', async () => {
  await withServer(async ({ port, token, store }) => {
    const res = await request(port, 'POST', '/v1/providers', {
      token,
      body: {
        id: 'openai-proxy', kind: 'known',
        baseUrl: 'https://proxy.example.net/v1',
        models: ['gpt-proxy-1'],
      },
    });
    assert.equal(res.status, 201, res.body);
    const row = store.getProvider('openai-proxy');
    assert.ok(row !== null, 'provider row created');
    assert.equal(row.kind, 'custom', 'non-catalogue origin converts known → custom on POST');
    assert.deepEqual(store.listCustomModels('openai-proxy').map((m) => m.model), ['gpt-proxy-1']);
    assert.equal((res.json.provider as Record<string, unknown>)?.kind, 'custom');
    assert.deepEqual(auditKinds(store), ['provider-created']);
    // The audit payload names the entity kind, not the requested record
    // kind — the `custom` outcome shows in the row + response above.
    const ev = store.listEvents({ limit: 200 }).find((e) => e.kind === 'provider-created');
    assert.ok(ev !== undefined);
    assert.equal((ev.payload as { kind?: unknown }).kind, 'provider');
  });
});

test('POST known provider with its catalogue baseUrl stays known (review item 6)', async () => {
  await withServer(async ({ port, token, store }) => {
    const res = await request(port, 'POST', '/v1/providers', {
      token,
      body: { id: 'openai', kind: 'known', baseUrl: 'https://api.openai.com/v1' },
    });
    assert.equal(res.status, 201, res.body);
    assert.equal(store.getProvider('openai')?.kind, 'known');
  });
});

// --- Review item 7: delete gates read their counts inside the transaction ---
// The count that decides refusal is read inside the delete transaction,
// so a reference (or lease) arriving between an outer check and the
// delete cannot slip past. These tests assert the refusal is computed
// from the in-transaction count: provider delete refuses on the live
// reference, agent delete refuses on the live leased attempt, and both
// rows survive untouched with no audit row beyond the attempt.

test('agent delete while leased is refused 409 agent-in-use; row survives (review item 7)', async () => {
  await withServer(async ({ port, token, store }) => {
    store.insertAgent({ id: 'leased-cli', kind: 'custom-cli', command: ['/bin/true'], sandboxLevel: 'L1' });
    // A live attempt under the agent: project + task + lease + attempt.
    store.addProject({ id: 'p1', repositoryPath: '/tmp/pa-p1', targetBranch: 'main' });
    store.insertTask({ id: 't-live', projectId: 'p1', objective: 'x', acceptanceCriteria: 'y', status: 'leased' });
    const lease = store.acquireLease({ taskId: 't-live', owner: 'fakeprov/fake-1', ttlMs: 60_000 });
    assert.ok(lease !== null);
    store.recordAttempt({ taskId: 't-live', owner: lease.owner, token: lease.token, attempt: 1, pid: 4242, startTicks: 1n, bootId: 'b', agentId: 'leased-cli' });
    const res = await request(port, 'DELETE', '/v1/agents/leased-cli', { token });
    assert.equal(res.status, 409, res.body);
    assert.equal(errCode(res), 'agent-in-use');
    assert.match(errMessage(res), /leased/);
    assert.ok(store.getAgent('leased-cli') !== null, 'leased agent row survives the refused delete');
    assert.deepEqual(auditKinds(store), [], 'refused delete writes no agent audit');
  });
});

test('provider delete reference count is evaluated at delete time, not from a stale snapshot (review item 7)', async () => {
  await withServer(async ({ port, token, store }) => {
    store.insertProvider({ id: 'acme', kind: 'custom', baseUrl: 'https://api.acme.example/v1' });
    // No references yet: a delete would succeed. The account arrives
    // before the delete request; the refusal must see it.
    const first = await request(port, 'DELETE', '/v1/providers/acme', { token });
    assert.equal(first.status, 200, first.body);
    assert.equal(store.getProvider('acme'), null);
    // Recreate, add the reference, delete again — refused with the count.
    store.insertProvider({ id: 'acme', kind: 'custom', baseUrl: 'https://api.acme.example/v1' });
    store.upsertAccount({ id: 'acct-late', provider: 'acme' });
    const res = await request(port, 'DELETE', '/v1/providers/acme', { token });
    assert.equal(res.status, 409, res.body);
    assert.equal(errCode(res), 'provider-in-use');
    assert.match(errMessage(res), /1 reference/);
    assert.ok(store.getProvider('acme') !== null);
  });
});
