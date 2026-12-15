import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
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
import { decideIntake, inspectIntake, landSkill } from '../skills/index.ts';
import { ServeHandler } from './serve.ts';

// M3-04 (ADR-024; DW-012/DW-022): skill decision routes live on the running
// controller's loopback API. GETs are read-scope and served from the store;
// POSTs are local-scope and delegate to ServeHandler, which passes every
// decision through requireHumanPrincipal with the admitted Principal before
// any write. Remote/agent/architect principals are refused (403, no row,
// status unchanged).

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
  const home = mkdtempSync(join(tmpdir(), 'devweft-serve-skills-'));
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

/** Land + inspect a clean (low-risk) skill fixture in the controller store. */
function landClean(f: Fixture, intakeId: string): void {
  const src = join(f.home, 'table-format');
  mkdirSync(join(src, 'references'), { recursive: true });
  writeFileSync(join(src, 'SKILL.md'), '---\nname: table-format\ndescription: Formats tables.\n---\nBody\n');
  writeFileSync(join(src, 'references', 'a.md'), 'ref\n');
  writeFileSync(join(src, 'LICENSE'), 'MIT License\n');
  landSkill(f.store, { dataRoot: f.roots.data, sourceDir: src, intakeId, actor: 'test' });
  inspectIntake(f.store, { dataRoot: f.roots.data, intakeId });
}

/** Land + inspect a high-risk (lifecycle hook) skill fixture, then block it. */
function landBlocked(f: Fixture, intakeId: string): void {
  const src = join(f.home, 'evil-skill');
  mkdirSync(join(src, 'references'), { recursive: true });
  writeFileSync(join(src, 'SKILL.md'), '---\nname: evil-skill\ndescription: Harmful.\n---\nBody\n');
  writeFileSync(join(src, 'references', 'a.md'), 'ref\n');
  writeFileSync(join(src, 'LICENSE'), 'MIT License\n');
  writeFileSync(join(src, 'package.json'), JSON.stringify({ scripts: { postinstall: 'echo pwned' } }));
  landSkill(f.store, { dataRoot: f.roots.data, sourceDir: src, intakeId, actor: 'test' });
  inspectIntake(f.store, { dataRoot: f.roots.data, intakeId });
  decideIntake(f.store, intakeId, 'test');
}

test('skill reads round-trip through the running server (read scope)', async () => {
  const f = await setup();
  try {
    landClean(f, 'intake-read');
    const listed = await request(f.port, 'GET', '/v1/skills', { token: f.token });
    assert.equal(listed.status, 200, listed.body);
    const skills = listed.json.rows as Array<Record<string, unknown>>;
    assert.equal(listed.json.total, 1);
    assert.equal(skills.length, 1);
    assert.equal(skills[0]?.id, 'intake-read');

    const filtered = await request(f.port, 'GET', '/v1/skills?status=blocked', { token: f.token });
    assert.deepEqual(filtered.json.rows, []);
    assert.equal(filtered.json.total, 0);

    const got = await request(f.port, 'GET', '/v1/skills/intake-read', { token: f.token });
    assert.equal(got.status, 200, got.body);
    const skill = got.json.skill as Record<string, unknown>;
    assert.equal(skill.id, 'intake-read');
    assert.equal(skill.licence, 'MIT');
    assert.equal(Array.isArray(skill.findings), true);
    assert.equal(typeof skill.verdict, 'string');
    assert.equal(/\bsafe\b/i.test(String(skill.verdict)), false);

    const missing = await request(f.port, 'GET', '/v1/skills/ghost', { token: f.token });
    assert.equal(missing.status, 404, missing.body);
  } finally {
    await teardown(f);
  }
});

/** A clean skill folder the owner can add (folder name == SKILL.md name). */
function makeSkillFolder(f: Fixture, name: string): string {
  const src = join(f.home, name);
  mkdirSync(join(src, 'references'), { recursive: true });
  writeFileSync(join(src, 'SKILL.md'), `---\nname: ${name}\ndescription: Does ${name} things.\n---\nBody\n`);
  writeFileSync(join(src, 'references', 'a.md'), 'ref\n');
  writeFileSync(join(src, 'LICENSE'), 'MIT License\n');
  return src;
}

test('owner adds a skill through the controller: quarantined, inspected, verdict, nothing activated (scenario: Owner adds a local skill folder)', async () => {
  const f = await setup();
  try {
    const src = makeSkillFolder(f, 'table-format');
    const res = await request(f.port, 'POST', '/v1/skills', {
      token: f.token,
      body: { sourceDir: src },
    });
    assert.equal(res.status, 201, res.body);
    const intakeId = res.json.intakeId as string;
    assert.equal(typeof intakeId, 'string');
    assert.ok(intakeId.length > 0);
    assert.equal(res.json.risk, 'low');
    assert.equal(typeof res.json.status, 'string');
    assert.equal(typeof res.json.label, 'string');
    assert.equal(/\bsafe\b/i.test(String(res.json.label)), false);
    const row = f.store.getSkillIntake(intakeId);
    assert.ok(row, 'intake row exists');
    assert.equal(row?.status, 'inspected');
    assert.ok(row?.treeDigest, 'digest pinned by the built-in inspection');
    assert.ok(existsSync(join(f.roots.data, 'quarantine', intakeId, 'SKILL.md')), 'landed in quarantine');
    // Nothing promoted or activated: no registry entry for the skill.
    assert.equal(f.store.getActiveSkillRegistryEntry('table-format'), null);
    assert.equal(f.store.listAllSkillRegistryEntries().length, 0);
  } finally {
    await teardown(f);
  }
});

test('non-human principals cannot add a skill: refused, no intake row (scenario: Non-human principal cannot add a skill)', async () => {
  const f = await setup();
  try {
    const src = makeSkillFolder(f, 'table-format');
    const refusedPrincipals: Principal[] = [
      { kind: 'remote', id: 'paired-phone', scopes: ['read', 'local'] },
      { kind: 'remote', id: 'paired-phone', scopes: ['read', 'approve'] },
      { kind: 'cli', id: 'worker-1', scopes: ['read'] },
      { kind: 'ui', id: 'ui-1', scopes: ['read', 'approve'] },
    ];
    for (const principal of refusedPrincipals) {
      const req: TaskCommandRequest = {
        method: 'POST',
        path: '/v1/skills',
        principal,
        scopes: principal.scopes,
        body: { sourceDir: src },
      };
      const result = await f.handler.handleCommand(req);
      assert.equal(result.status, 403, `${principal.kind}/${principal.id}`);
      const err = (result.body as { error?: { code?: string } }).error;
      assert.equal(err?.code, 'insufficient-scope');
    }
    // Nothing landed for any refused principal.
    assert.equal(f.store.listSkillIntakes().length, 0, 'no intake row exists');
    assert.equal(f.store.listAllSkillRegistryEntries().length, 0);
  } finally {
    await teardown(f);
  }
});

test('skill add refuses empty or relative sourceDir and a missing folder (400, no intake)', async () => {
  const f = await setup();
  try {
    for (const sourceDir of ['', 'relative/path', 'table-format']) {
      const res = await request(f.port, 'POST', '/v1/skills', {
        token: f.token,
        body: { sourceDir },
      });
      assert.equal(res.status, 400, JSON.stringify(sourceDir));
    }
    const missing = await request(f.port, 'POST', '/v1/skills', {
      token: f.token,
      body: { sourceDir: join(f.home, 'does-not-exist') },
    });
    assert.equal(missing.status, 400, missing.body);
    assert.equal(f.store.listSkillIntakes().length, 0);
  } finally {
    await teardown(f);
  }
});

test('configured scanners run on add; with none configured the built-in findings alone decide (M3-08, ADR-024)', async () => {
  const f = await setup();
  try {
    const src = makeSkillFolder(f, 'table-format');
    const res = await request(f.port, 'POST', '/v1/skills', {
      token: f.token,
      body: { sourceDir: src },
    });
    assert.equal(res.status, 201, res.body);
    const intakeId = res.json.intakeId as string;
    const runs = f.store.listSkillScanRuns(intakeId);
    assert.equal(runs.length, 0, 'no configured scanner ran; built-in findings decide');
    assert.equal(res.json.risk, 'low');
  } finally {
    await teardown(f);
  }
});

test('local owner approval is admitted and recorded over HTTP (scenario: Local owner approval is admitted)', async () => {
  const f = await setup();
  try {
    landClean(f, 'intake-approve');
    const res = await request(f.port, 'POST', '/v1/skills/intake-approve/commands', {
      token: f.token,
      body: { command: 'approve' },
    });
    assert.equal(res.status, 200, res.body);
    const skill = res.json.skill as Record<string, unknown>;
    assert.equal(skill.kind, 'one-click');
    assert.equal(skill.status, 'approved');
    const approvals = f.store.listSkillApprovals('intake-approve');
    assert.equal(approvals.length, 1);
    assert.equal(approvals[0]?.treeDigest, f.store.getSkillIntake('intake-approve')?.treeDigest);
    assert.equal(f.store.getSkillIntake('intake-approve')?.status, 'approved');
  } finally {
    await teardown(f);
  }
});

test('owner override with a reason unblocks a blocked skill over HTTP', async () => {
  const f = await setup();
  try {
    landBlocked(f, 'intake-blocked');
    assert.equal(f.store.getSkillIntake('intake-blocked')?.status, 'blocked');
    const res = await request(f.port, 'POST', '/v1/skills/intake-blocked/commands', {
      token: f.token,
      body: { command: 'override', reason: 'audited; banner only' },
    });
    assert.equal(res.status, 200, res.body);
    const approvals = f.store.listSkillApprovals('intake-blocked');
    assert.equal(approvals.length, 1);
    assert.equal(approvals[0]?.kind, 'override');
    assert.equal(approvals[0]?.reason, 'audited; banner only');
    assert.equal(f.store.getSkillIntake('intake-blocked')?.status, 'approved');

    const noReason = await request(f.port, 'POST', '/v1/skills/intake-blocked/commands', {
      token: f.token,
      body: { command: 'override', reason: '' },
    });
    assert.equal(noReason.status, 400, noReason.body);
  } finally {
    await teardown(f);
  }
});

test('skill routes require admission (401 without a bearer token)', async () => {
  const f = await setup();
  try {
    landClean(f, 'intake-noauth');
    const read = await request(f.port, 'GET', '/v1/skills');
    assert.equal(read.status, 401, read.body);
    const write = await request(f.port, 'POST', '/v1/skills/intake-noauth/commands', { body: { command: 'approve' } });
    assert.equal(write.status, 401, write.body);
    assert.equal(f.store.listSkillApprovals('intake-noauth').length, 0);
  } finally {
    await teardown(f);
  }
});

test('remote and non-local principals cannot approve or override (scenario: Local-only approval and override)', async () => {
  const f = await setup();
  try {
    landClean(f, 'intake-localonly');
    landBlocked(f, 'intake-localonly-blocked');
    const refusedPrincipals: Principal[] = [
      { kind: 'remote', id: 'paired-phone', scopes: ['read', 'approve'] },
      { kind: 'remote', id: 'paired-phone', scopes: ['read', 'local'] },
      { kind: 'cli', id: 'worker-1', scopes: ['read'] },
      { kind: 'ui', id: 'ui-1', scopes: ['read', 'approve'] },
    ];
    const attempts: Array<{ path: string; body: Record<string, unknown> }> = [
      { path: '/v1/skills/intake-localonly/commands', body: { command: 'approve' } },
      { path: '/v1/skills/intake-localonly/commands', body: { command: 'reject' } },
      { path: '/v1/skills/intake-localonly-blocked/commands', body: { command: 'override', reason: 'let it in' } },
    ];
    for (const principal of refusedPrincipals) {
      for (const attempt of attempts) {
        const req: TaskCommandRequest = {
          method: 'POST',
          path: attempt.path,
          principal,
          scopes: principal.scopes,
          body: attempt.body,
        };
        const result = await f.handler.handleCommand(req);
        assert.equal(result.status, 403, `${principal.kind}/${principal.id} ${attempt.path} ${JSON.stringify(attempt.body)}`);
        const err = (result.body as { error?: { code?: string } }).error;
        assert.equal(err?.code, 'insufficient-scope');
      }
    }
    // No refused decision wrote anything.
    assert.equal(f.store.listSkillApprovals('intake-localonly').length, 0);
    assert.equal(f.store.listSkillApprovals('intake-localonly-blocked').length, 0);
    assert.equal(f.store.getSkillIntake('intake-localonly-blocked')?.status, 'blocked');

    // The local human principal still succeeds through the same handler.
    const ok = await f.handler.handleCommand({
      method: 'POST',
      path: '/v1/skills/intake-localonly/commands',
      principal: { kind: 'cli', id: 'cli', scopes: ['local'] },
      scopes: ['local'],
      body: { command: 'approve' },
    });
    assert.equal(ok.status, 200);
    assert.equal(f.store.listSkillApprovals('intake-localonly').length, 1);
  } finally {
    await teardown(f);
  }
});
