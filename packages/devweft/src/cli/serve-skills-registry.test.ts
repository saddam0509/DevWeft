import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import http from 'node:http';
import { openStore } from '../store/index.ts';
import type { Store } from '../store/index.ts';
import { createApiServer, requireBearerToken } from '../api/index.ts';
import type { ApiServer, Principal, TaskCommandRequest } from '../api/index.ts';
import { loadConfig } from '../config/index.ts';
import { Platform } from '../platform/index.ts';
import type { DataRoots } from '../platform/index.ts';
import { inspectIntake, landSkill } from '../skills/index.ts';
import { ServeHandler } from './serve.ts';

// M3-05 (ADR-024, ADR-017; DW-012/DW-013/DW-022/DW-023): the skill registry
// on the running controller's loopback API. Reads are read-scope and served
// from the store; writes are local-scope and delegate to ServeHandler's
// registry method, which gates every write with requireHumanPrincipal
// before any write. Remote/agent/architect principals are refused (403,
// nothing written, no registry row changed).

interface Resp {
  status: number;
  body: string;
  json: Record<string, unknown>;
}

function request(
  port: number,
  method: string,
  path: string,
  options: { token?: string; body?: unknown } = {},
): Promise<Resp> {
  return new Promise((resolve, reject) => {
    const payload = options.body === undefined ? undefined : JSON.stringify(options.body);
    const req = http.request(
      {
        host: '127.0.0.1',
        port,
        method,
        path,
        headers: {
          host: `127.0.0.1:${port}`,
          ...(options.token ? { authorization: `Bearer ${options.token}` } : {}),
          ...(payload !== undefined ? { 'content-type': 'application/json', 'content-length': Buffer.byteLength(payload) } : {}),
        },
      },
      (res) => {
        let data = '';
        res.on('data', (c: Buffer) => { data += c.toString('utf8'); });
        res.on('end', () => {
          let json: Record<string, unknown> = {};
          try { json = JSON.parse(data) as Record<string, unknown>; } catch { /* keep {} */ }
          resolve({ status: res.statusCode ?? 0, body: data, json });
        });
      },
    );
    req.on('error', reject);
    if (payload !== undefined) req.write(payload);
    req.end();
  });
}

interface Fixture {
  home: string;
  roots: DataRoots;
  store: Store;
  handler: ServeHandler;
  server: ApiServer;
  port: number;
  token: string;
}

async function setup(): Promise<Fixture> {
  const home = mkdtempSync(join(tmpdir(), 'devweft-serve-skills-registry-'));
  const roots = Platform.paths({ home, env: {}, cwd: home });
  Platform.ensureRoots(roots);
  writeFileSync(join(roots.config, 'config.json'), '{"$schema":"urn:devweft:schema:config:v1"}\n', 'utf8');
  const store = openStore(join(roots.data, 'devweft.db'));
  const config = loadConfig({ userFile: join(roots.config, 'config.json') });
  const handler = new ServeHandler(store, config, 'cli', roots.data);
  const tokenFile = join(roots.config, 'api-token');
  const server = createApiServer({ store, tokenFile, handlers: handler });
  const { port } = await server.listen();
  const token = requireBearerToken(tokenFile);
  return { home, roots, store, handler, server, port, token };
}

async function teardown(f: Fixture): Promise<void> {
  await f.server.close();
  f.store.close();
  rmSync(f.home, { recursive: true, force: true });
}

/** Land + inspect a clean (low-risk, MIT) skill fixture; returns its digest. */
function landClean(f: Fixture, intakeId: string, body = 'Body\n'): string {
  const src = join(f.home, 'table-format');
  mkdirSync(join(src, 'references'), { recursive: true });
  writeFileSync(join(src, 'SKILL.md'), `---\nname: table-format\ndescription: Formats tables.\n---\n${body}`);
  writeFileSync(join(src, 'references', 'a.md'), 'ref\n');
  writeFileSync(join(src, 'LICENSE'), 'MIT License\n');
  landSkill(f.store, { dataRoot: f.roots.data, sourceDir: src, intakeId, actor: 'test' });
  inspectIntake(f.store, { dataRoot: f.roots.data, intakeId });
  return f.store.getSkillIntake(intakeId)?.treeDigest ?? '';
}

/** Approve + promote one intake through the handler as the local owner. */
async function localApprovePromote(f: Fixture, intakeId: string): Promise<number> {
  const result = await f.handler.handleCommand({
    method: 'POST',
    path: '/v1/skills/registry/table-format/commands',
    principal: { kind: 'cli', id: 'owner', scopes: ['local'] },
    scopes: ['local'],
    body: { command: 'approve-promote', intakeId },
  });
  return result.status;
}

test('registry reads and approve-promote round-trip through HTTP', async () => {
  const f = await setup();
  try {
    landClean(f, 'intake-reg-http');
    const promoted = await request(f.port, 'POST', '/v1/skills/registry/table-format/commands', {
      token: f.token,
      body: { command: 'approve-promote', intakeId: 'intake-reg-http' },
    });
    assert.equal(promoted.status, 200, promoted.body);
    const skill = promoted.json.skill as Record<string, unknown>;
    assert.equal(skill.name, 'table-format');
    assert.equal(skill.status, 'active');
    assert.equal(skill.active, true);
    assert.equal(skill.licence, 'MIT');
    assert.equal(typeof skill.digest, 'string');

    const listed = await request(f.port, 'GET', '/v1/skills/registry', { token: f.token });
    assert.equal(listed.status, 200, listed.body);
    const entries = listed.json.rows as Array<Record<string, unknown>>;
    assert.equal(listed.json.total, 1);
    assert.equal(entries.length, 1);
    assert.equal(entries[0]?.name, 'table-format');

    const got = await request(f.port, 'GET', '/v1/skills/registry/table-format', { token: f.token });
    assert.equal(got.status, 200, got.body);
    assert.equal((got.json.skill as Record<string, unknown>).name, 'table-format');

    const missing = await request(f.port, 'GET', '/v1/skills/registry/ghost-skill', { token: f.token });
    assert.equal(missing.status, 404, missing.body);

    const paths = await request(f.port, 'GET', '/v1/skills/paths', { token: f.token });
    assert.equal(paths.status, 200, paths.body);
    const pathRows = paths.json.rows as Array<Record<string, unknown>>;
    assert.equal(paths.json.total, pathRows.length);
    assert.equal(pathRows.length, 1);
    assert.equal(pathRows[0]?.verified, false, 'unverified until tested');
  } finally {
    await teardown(f);
  }
});

test('remote principal cannot revoke (scenario: Remote principal cannot revoke)', async () => {
  const f = await setup();
  try {
    const digest = landClean(f, 'intake-reg-revoke');
    assert.equal(await localApprovePromote(f, 'intake-reg-revoke'), 200);
    assert.equal(f.store.getSkillRegistryEntry('table-format', digest)?.status, 'active');

    const refusedPrincipals: Principal[] = [
      { kind: 'remote', id: 'paired-phone', scopes: ['read', 'local'] },
      { kind: 'remote', id: 'paired-phone', scopes: ['read', 'approve'] },
      { kind: 'cli', id: 'worker-1', scopes: ['read'] },
      { kind: 'ui', id: 'ui-1', scopes: ['read', 'approve'] },
    ];
    for (const principal of refusedPrincipals) {
      const req: TaskCommandRequest = {
        method: 'POST',
        path: '/v1/skills/registry/table-format/commands',
        principal,
        scopes: principal.scopes,
        body: { command: 'revoke' },
      };
      const result = await f.handler.handleCommand(req);
      assert.equal(result.status, 403, `${principal.kind}/${principal.id}`);
      const err = (result.body as { error?: { code?: string } }).error;
      assert.equal(err?.code, 'insufficient-scope');
    }
    // Nothing was revoked.
    assert.equal(f.store.getSkillRegistryEntry('table-format', digest)?.status, 'active');
    assert.equal(f.store.isSkillDigestRevoked('table-format', digest), false);
  } finally {
    await teardown(f);
  }
});

test('remote principal cannot roll back (scenario: Remote principal cannot roll back)', async () => {
  const f = await setup();
  try {
    const v1 = landClean(f, 'intake-reg-rb-1', 'v1\n');
    assert.equal(await localApprovePromote(f, 'intake-reg-rb-1'), 200);
    const v2 = landClean(f, 'intake-reg-rb-2', 'v2\n');
    assert.equal(await localApprovePromote(f, 'intake-reg-rb-2'), 200);
    assert.equal(f.store.getActiveSkillRegistryEntry('table-format')?.digest, v2);

    const refusedPrincipals: Principal[] = [
      { kind: 'remote', id: 'paired-phone', scopes: ['read', 'local'] },
      { kind: 'cli', id: 'worker-1', scopes: ['read'] },
    ];
    for (const principal of refusedPrincipals) {
      const result = await f.handler.handleCommand({
        method: 'POST',
        path: '/v1/skills/registry/table-format/commands',
        principal,
        scopes: principal.scopes,
        body: { command: 'rollback', digest: v1 },
      });
      assert.equal(result.status, 403, `${principal.kind}/${principal.id}`);
    }
    // Active digest unchanged by the refused rollbacks.
    assert.equal(f.store.getActiveSkillRegistryEntry('table-format')?.digest, v2);

    // The local owner can roll back over HTTP.
    const rolled = await request(f.port, 'POST', '/v1/skills/registry/table-format/commands', {
      token: f.token,
      body: { command: 'rollback', digest: v1 },
    });
    assert.equal(rolled.status, 200, rolled.body);
    assert.equal(f.store.getActiveSkillRegistryEntry('table-format')?.digest, v1);
  } finally {
    await teardown(f);
  }
});

test('local owner revocation over HTTP is recorded and blocks activation (scenario: Local owner revocation is admitted)', async () => {
  const f = await setup();
  try {
    const digest = landClean(f, 'intake-reg-revoke-http');
    assert.equal(await localApprovePromote(f, 'intake-reg-revoke-http'), 200);

    const revoked = await request(f.port, 'POST', '/v1/skills/registry/table-format/commands', {
      token: f.token,
      body: { command: 'revoke' },
    });
    assert.equal(revoked.status, 200, revoked.body);
    assert.equal((revoked.json.skill as Record<string, unknown>).status, 'revoked');
    assert.equal(f.store.isSkillDigestRevoked('table-format', digest), true);
    const revokedEvents = f.store.listEvents({ limit: 10000 }).filter((e) => e.kind === 'skill.revoked');
    assert.equal(revokedEvents.length, 1);

    // Activation of the revoked skill is refused, explicitly.
    const checkout = join(f.home, 'checkout-revoked');
    mkdirSync(checkout, { recursive: true });
    const act = await request(f.port, 'POST', '/v1/skills/registry/table-format/commands', {
      token: f.token,
      body: { command: 'activate', taskId: 'task-reg-revoked', checkoutPath: checkout, skillIds: ['table-format'] },
    });
    assert.equal(act.status, 200, act.body);
    const activation = act.json.activation as { activated: unknown[]; refused: Array<{ name: string; reason: string }> };
    assert.equal(activation.activated.length, 0);
    assert.equal(activation.refused.length, 1);
    assert.match(activation.refused[0]?.reason ?? '', /revoked/);
  } finally {
    await teardown(f);
  }
});
