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
import { inspectIntake, landSkill } from '../skills/index.ts';
import { landPlugin, verifyBeforeStart } from '../plugins/index.ts';
import type { PluginHost } from '../plugins/index.ts';
import { ServeHandler } from './serve.ts';

// M7-02b (ADR-018/ADR-024/ADR-034; DW-012/DW-022): plugin intake routes live
// on the running controller's loopback API. GETs are read-scope and served
// from the store (plugin rows only); POSTs are local-scope and delegate to
// ServeHandler, which passes every mutation through requireHumanPrincipal
// with the admitted Principal before any write. Approval of a plugin that
// declares origins requires the explicit full-network acknowledgement.
// Plugin rows are refused on the skill routes and skill rows on the plugin
// routes (WRONG_INTAKE_KIND; reads 404).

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
  stoppedNames: string[];
}

/** Recording stub PluginHost for the revocation stop path. */
function stubHost(stoppedNames: string[]): PluginHost {
  return {
    registerManifest(manifestInput: unknown): never {
      void manifestInput;
      throw new Error('stub host does not register manifests');
    },
    async start(manifestInput: unknown): Promise<never> {
      void manifestInput;
      throw new Error('stub host does not start plugins');
    },
    portStatus(port) {
      return { port, available: false, state: 'never-started' as const };
    },
    async stopPlugin(name: string): Promise<boolean> {
      stoppedNames.push(name);
      return true;
    },
  };
}

async function setup(): Promise<Fixture> {
  const home = mkdtempSync(join(tmpdir(), 'devweft-serve-plugins-'));
  const roots = Platform.paths({ home, env: {}, cwd: home });
  Platform.ensureRoots(roots);
  writeFileSync(join(roots.config, 'config.json'), '{"$schema":"urn:devweft:schema:config:v1"}\n', 'utf8');
  const store = openStore(join(roots.data, 'devweft.db'));
  const config = loadConfig({ userFile: join(roots.config, 'config.json') });
  const stoppedNames: string[] = [];
  const handler = new ServeHandler(store, config, 'cli', roots.data, undefined, {
    pluginHost: stubHost(stoppedNames),
  });
  const tokenFile = join(roots.config, 'api-token');
  const server = createApiServer({ store, tokenFile, handlers: handler });
  const { port } = await server.listen();
  const token = requireBearerToken(tokenFile);
  return { home, roots, store, handler, server, port, token, stoppedNames };
}

async function teardown(f: Fixture): Promise<void> {
  await f.server.close();
  f.store.close();
  rmSync(f.home, { recursive: true, force: true });
}

interface PluginFixtureOpts {
  origins?: string[];
  name?: string;
  port?: string;
}

/** Write a plugin source folder; returns its path. */
function makePluginFolder(f: Fixture, opts: PluginFixtureOpts = {}): string {
  const counter = `${opts.name ?? 'demo-plugin'}-${Math.floor(Math.random() * 1e9)}`;
  const src = join(f.home, counter);
  mkdirSync(src, { recursive: true });
  const manifest = {
    name: opts.name ?? 'demo-plugin',
    version: '1.0.0',
    licence: 'Apache-2.0',
    port: opts.port ?? 'SkillScanner',
    protocol: '1.x',
    entry: [process.execPath, join(f.home, 'entry.mjs'), 'echo'],
    capabilities: {
      paths: { read: [f.home], write: [] },
      origins: opts.origins ?? [],
      maxMemoryMb: 256,
      maxTimeMs: 2000,
    },
  };
  writeFileSync(join(src, 'devweft-plugin.json'), `${JSON.stringify(manifest, null, 2)}\n`);
  writeFileSync(join(src, 'LICENSE'), 'MIT License\n');
  return src;
}

/** Land an inspected plugin intake directly in the controller store. */
function landInspectedPlugin(f: Fixture, intakeId: string, opts: PluginFixtureOpts = {}): void {
  const src = makePluginFolder(f, opts);
  landPlugin(f.store, { dataRoot: f.roots.data, sourceDir: src, intakeId, actor: 'test' });
}

/** Land + inspect a clean (low-risk) skill fixture in the controller store. */
function landCleanSkill(f: Fixture, intakeId: string): void {
  const src = join(f.home, 'table-format');
  mkdirSync(join(src, 'references'), { recursive: true });
  writeFileSync(join(src, 'SKILL.md'), '---\nname: table-format\ndescription: Formats tables.\n---\nBody\n');
  writeFileSync(join(src, 'references', 'a.md'), 'ref\n');
  writeFileSync(join(src, 'LICENSE'), 'MIT License\n');
  landSkill(f.store, { dataRoot: f.roots.data, sourceDir: src, intakeId, actor: 'test' });
  inspectIntake(f.store, { dataRoot: f.roots.data, intakeId });
}

test('plugin reads round-trip through the running server (read scope) and never return skill rows', async () => {
  const f = await setup();
  try {
    landInspectedPlugin(f, 'plugin-read');
    landCleanSkill(f, 'skill-read');

    const listed = await request(f.port, 'GET', '/v1/plugins', { token: f.token });
    assert.equal(listed.status, 200, listed.body);
    const plugins = listed.json.rows as Array<Record<string, unknown>>;
    assert.equal(listed.json.total, 1);
    assert.equal(plugins.length, 1);
    assert.equal(plugins[0]?.id, 'plugin-read');

    const filtered = await request(f.port, 'GET', '/v1/plugins?status=approved', { token: f.token });
    assert.deepEqual(filtered.json.rows, []);
    assert.equal(filtered.json.total, 0);

    const got = await request(f.port, 'GET', '/v1/plugins/plugin-read', { token: f.token });
    assert.equal(got.status, 200, got.body);
    const plugin = got.json.plugin as Record<string, unknown>;
    assert.equal(plugin.id, 'plugin-read');
    assert.equal(plugin.name, 'demo-plugin');
    assert.equal(plugin.port, 'SkillScanner');
    assert.equal(typeof plugin.text, 'string');
    assert.match(String(plugin.text), /SkillScanner/);
    assert.equal(Array.isArray(plugin.findings), true);

    const missing = await request(f.port, 'GET', '/v1/plugins/ghost', { token: f.token });
    assert.equal(missing.status, 404, missing.body);

    // The skill listing still never returns the plugin row.
    const skills = await request(f.port, 'GET', '/v1/skills', { token: f.token });
    const skillRows = skills.json.rows as Array<Record<string, unknown>>;
    assert.deepEqual(skillRows.map((r) => r.id), ['skill-read']);
  } finally {
    await teardown(f);
  }
});

test('owner adds a plugin through the controller: quarantined, inspected, nothing approved', async () => {
  const f = await setup();
  try {
    const src = makePluginFolder(f);
    const res = await request(f.port, 'POST', '/v1/plugins', {
      token: f.token,
      body: { sourceDir: src },
    });
    assert.equal(res.status, 201, res.body);
    const intakeId = res.json.intakeId as string;
    assert.equal(typeof intakeId, 'string');
    assert.ok(intakeId.length > 0);
    const row = f.store.getSkillIntake(intakeId);
    assert.ok(row, 'intake row exists');
    assert.equal(row?.kind, 'plugin');
    assert.equal(row?.status, 'inspected');
    assert.ok(row?.treeDigest, 'digest pinned by the inspection');
    assert.ok(existsSync(join(f.roots.data, 'quarantine', intakeId, 'devweft-plugin.json')), 'landed in quarantine');
    assert.equal(f.store.listSkillApprovals(intakeId).length, 0, 'nothing approved at landing');
  } finally {
    await teardown(f);
  }
});

test('plugin add refuses empty or relative sourceDir (400, no intake)', async () => {
  const f = await setup();
  try {
    for (const sourceDir of ['', 'relative/path', 'demo-plugin']) {
      const res = await request(f.port, 'POST', '/v1/plugins', {
        token: f.token,
        body: { sourceDir },
      });
      assert.equal(res.status, 400, JSON.stringify(sourceDir));
    }
    assert.equal(
      f.store.listSkillIntakes().filter((r) => r.kind === 'plugin').length,
      0,
      'no plugin intake row exists',
    );
  } finally {
    await teardown(f);
  }
});

test('local owner approval is admitted and recorded over HTTP (scenario: Local principal approves)', async () => {
  const f = await setup();
  try {
    landInspectedPlugin(f, 'plugin-approve');
    const res = await request(f.port, 'POST', '/v1/plugins/plugin-approve/commands', {
      token: f.token,
      body: { command: 'approve' },
    });
    assert.equal(res.status, 200, res.body);
    const plugin = res.json.plugin as Record<string, unknown>;
    assert.equal(plugin.status, 'approved');
    assert.equal(plugin.name, 'demo-plugin');
    const approvals = f.store.listSkillApprovals('plugin-approve');
    assert.equal(approvals.length, 1);
    assert.equal(approvals[0]?.kind, 'plugin');
    assert.equal(approvals[0]?.treeDigest, f.store.getSkillIntake('plugin-approve')?.treeDigest);
    assert.equal(f.store.getSkillIntake('plugin-approve')?.status, 'approved');
  } finally {
    await teardown(f);
  }
});

test('declared origins require the full-network acknowledgement over HTTP (no state change without it)', async () => {
  const f = await setup();
  try {
    landInspectedPlugin(f, 'plugin-origins', { origins: ['https://example.com'] });
    const statusBefore = f.store.getSkillIntake('plugin-origins')?.status;

    const refused = await request(f.port, 'POST', '/v1/plugins/plugin-origins/commands', {
      token: f.token,
      body: { command: 'approve' },
    });
    assert.equal(refused.status, 400, refused.body);
    const err = refused.json.error as Record<string, unknown>;
    assert.equal(err.code, 'FULL_NETWORK_NOT_ACKNOWLEDGED');
    assert.match(String(err.message), /full network access/i);
    assert.equal(f.store.listSkillApprovals('plugin-origins').length, 0, 'no approval row written');
    assert.equal(f.store.getSkillIntake('plugin-origins')?.status, statusBefore, 'status untouched');

    const ok = await request(f.port, 'POST', '/v1/plugins/plugin-origins/commands', {
      token: f.token,
      body: { command: 'approve', acknowledgeFullNetwork: true },
    });
    assert.equal(ok.status, 200, ok.body);
    assert.equal(f.store.listSkillApprovals('plugin-origins').length, 1);
    assert.equal(f.store.getSkillIntake('plugin-origins')?.status, 'approved');
  } finally {
    await teardown(f);
  }
});

test('non-human principals cannot add, approve, reject or revoke a plugin (scenario: Remote principal cannot approve)', async () => {
  const f = await setup();
  try {
    landInspectedPlugin(f, 'plugin-guarded');
    const src = makePluginFolder(f, { name: 'other-plugin', port: 'KnowledgeIndex' });
    const refusedPrincipals: Principal[] = [
      { kind: 'remote', id: 'paired-phone', scopes: ['read', 'local'] },
      { kind: 'remote', id: 'paired-phone', scopes: ['read', 'approve'] },
      { kind: 'cli', id: 'worker-1', scopes: ['read'] },
      { kind: 'ui', id: 'ui-1', scopes: ['read', 'approve'] },
    ];
    const attempts: Array<{ path: string; body: Record<string, unknown> }> = [
      { path: '/v1/plugins', body: { sourceDir: src } },
      { path: '/v1/plugins/plugin-guarded/commands', body: { command: 'approve' } },
      { path: '/v1/plugins/plugin-guarded/commands', body: { command: 'reject' } },
      { path: '/v1/plugins/plugin-guarded/commands', body: { command: 'revoke' } },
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
    // No refused mutation wrote anything.
    assert.equal(f.store.listSkillApprovals('plugin-guarded').length, 0);
    assert.notEqual(f.store.getSkillIntake('plugin-guarded')?.status, 'approved');
    assert.notEqual(f.store.getSkillIntake('plugin-guarded')?.status, 'revoked');
    assert.equal(
      f.store.listSkillIntakes().filter((r) => r.kind === 'plugin').length,
      1,
      'refused adds landed nothing',
    );
    assert.deepEqual(f.stoppedNames, [], 'host never asked to stop');

    // The local human principal still succeeds through the same handler.
    const ok = await f.handler.handleCommand({
      method: 'POST',
      path: '/v1/plugins/plugin-guarded/commands',
      principal: { kind: 'cli', id: 'cli', scopes: ['local'] },
      scopes: ['local'],
      body: { command: 'approve' },
    });
    assert.equal(ok.status, 200);
    assert.equal(f.store.listSkillApprovals('plugin-guarded').length, 1);
  } finally {
    await teardown(f);
  }
});

test('plugin routes require admission (401 without a bearer token)', async () => {
  const f = await setup();
  try {
    landInspectedPlugin(f, 'plugin-noauth');
    const list = await request(f.port, 'GET', '/v1/plugins');
    assert.equal(list.status, 401, list.body);
    const get = await request(f.port, 'GET', '/v1/plugins/plugin-noauth');
    assert.equal(get.status, 401, get.body);
    const write = await request(f.port, 'POST', '/v1/plugins/plugin-noauth/commands', { body: { command: 'approve' } });
    assert.equal(write.status, 401, write.body);
    assert.equal(f.store.listSkillApprovals('plugin-noauth').length, 0);
  } finally {
    await teardown(f);
  }
});

test('kind isolation over HTTP: skill routes refuse plugin rows and plugin routes refuse skill rows', async () => {
  const f = await setup();
  try {
    landInspectedPlugin(f, 'iso-plugin');
    landCleanSkill(f, 'iso-skill');

    // Skill reads refuse the plugin row.
    const skillGet = await request(f.port, 'GET', '/v1/skills/iso-plugin', { token: f.token });
    assert.equal(skillGet.status, 404, skillGet.body);

    // Plugin reads refuse the skill row.
    const pluginGet = await request(f.port, 'GET', '/v1/plugins/iso-skill', { token: f.token });
    assert.equal(pluginGet.status, 404, pluginGet.body);

    // Skill approve on a plugin id: refused with WRONG_INTAKE_KIND, no approval.
    const skillApprove = await request(f.port, 'POST', '/v1/skills/iso-plugin/commands', {
      token: f.token,
      body: { command: 'approve' },
    });
    assert.equal(skillApprove.status, 400, skillApprove.body);
    assert.equal((skillApprove.json.error as Record<string, unknown>).code, 'WRONG_INTAKE_KIND');
    assert.equal(f.store.listSkillApprovals('iso-plugin').length, 0);

    // Plugin approve on a skill id: refused with WRONG_INTAKE_KIND, no approval.
    const pluginApprove = await request(f.port, 'POST', '/v1/plugins/iso-skill/commands', {
      token: f.token,
      body: { command: 'approve' },
    });
    assert.equal(pluginApprove.status, 400, pluginApprove.body);
    assert.equal((pluginApprove.json.error as Record<string, unknown>).code, 'WRONG_INTAKE_KIND');
    assert.equal(f.store.listSkillApprovals('iso-skill').length, 0);
  } finally {
    await teardown(f);
  }
});

test('owner reject leaves the plugin unapproved; revoke stops it through the host and it never starts again (scenario: Revoked plugin cannot start)', async () => {
  const f = await setup();
  try {
    landInspectedPlugin(f, 'plugin-reject');
    const rejected = await request(f.port, 'POST', '/v1/plugins/plugin-reject/commands', {
      token: f.token,
      body: { command: 'reject' },
    });
    assert.equal(rejected.status, 200, rejected.body);
    assert.equal(f.store.listSkillApprovals('plugin-reject').length, 0, 'reject writes no approval row');

    landInspectedPlugin(f, 'plugin-revoke', { name: 'revoke-me', port: 'BrowserEngine' });
    const approved = await request(f.port, 'POST', '/v1/plugins/plugin-revoke/commands', {
      token: f.token,
      body: { command: 'approve' },
    });
    assert.equal(approved.status, 200, approved.body);

    const revoked = await request(f.port, 'POST', '/v1/plugins/plugin-revoke/commands', {
      token: f.token,
      body: { command: 'revoke' },
    });
    assert.equal(revoked.status, 200, revoked.body);
    const revocation = revoked.json.revocation as Record<string, unknown>;
    assert.equal(revocation.status, 'revoked');
    assert.equal(revocation.name, 'revoke-me');
    assert.deepEqual(f.stoppedNames, ['revoke-me'], 'host stop path invoked');
    assert.equal(f.store.getSkillIntake('plugin-revoke')?.status, 'revoked');

    const check = verifyBeforeStart(f.store, { dataRoot: f.roots.data, intakeId: 'plugin-revoke' });
    assert.equal(check.ok, false);
    if (!check.ok) assert.equal(check.code, 'REVOKED');

    const bogus = await request(f.port, 'POST', '/v1/plugins/plugin-revoke/commands', {
      token: f.token,
      body: { command: 'frobnicate' },
    });
    assert.equal(bogus.status, 400, bogus.body);
  } finally {
    await teardown(f);
  }
});
