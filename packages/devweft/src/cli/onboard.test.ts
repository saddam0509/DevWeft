import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore } from '../store/index.ts';
import type { Store } from '../store/index.ts';
import { createApiServer, requireBearerToken } from '../api/index.ts';
import type { ApiServer, Principal } from '../api/index.ts';
import { loadConfig } from '../config/index.ts';
import { Platform } from '../platform/index.ts';
import type { DataRoots } from '../platform/index.ts';
import { ServeHandler } from './serve.ts';
import { runOnboardCommand } from './onboard.ts';
import type { OnboardApiClient, OnboardView } from './onboard.ts';
import type { ClientOutcome } from './client.ts';
import { EXIT_UNREACHABLE } from './client.ts';
import { runCli } from './index.ts';
import type { CliIo } from './index.ts';

// M4-02 (ADR-017 single writer): the onboard CLI is a loopback client. These
// tests run a real in-process controller (store + ServeHandler + API server
// on an ephemeral loopback port) and drive `devweft onboard` against it,
// plus the injected-client seam for rendering/usage/refusal paths. No
// network beyond loopback, no credentials.

interface IoCapture {
  io: CliIo;
  stdout: string[];
  stderr: string[];
}

function fakeIo(cwd: string): IoCapture {
  const stdout: string[] = [];
  const stderr: string[] = [];
  const io: CliIo = {
    stdout: (t) => { stdout.push(t); },
    stderr: (t) => { stderr.push(t); },
    isTTY: false,
    cwd,
    env: {},
    prompt: async () => '',
  };
  return { io, stdout, stderr };
}

function fakeClient(
  responder: (method: string, path: string, body: unknown) => ClientOutcome<OnboardView>,
): { client: OnboardApiClient; calls: Array<{ method: string; path: string; body: unknown }> } {
  const calls: Array<{ method: string; path: string; body: unknown }> = [];
  const client: OnboardApiClient = {
    async request<T>(method: string, path: string, body?: unknown): Promise<ClientOutcome<T>> {
      calls.push({ method, path, body });
      return responder(method, path, body) as ClientOutcome<T>;
    },
  };
  return { client, calls };
}

test('onboard analyse posts the explicit choice and renders sync counts', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-onboard-cli-'));
  try {
    const { client, calls } = fakeClient(() => ({
      ok: true,
      value: { choice: 'analyse', projectId: 'p1', tasks: [], imported: [], sync: { added: 3, updated: 0, removed: 0, skipped: 1 } },
    }));
    const cap = fakeIo(dir);
    const code = await runOnboardCommand(
      { roots: { data: dir, config: dir, logs: dir } as DataRoots, args: ['analyse', '--project', 'p1'], json: false, client },
      cap.io,
    );
    assert.equal(code, 0);
    assert.equal(calls.length, 1);
    assert.equal(calls[0]?.method, 'POST');
    assert.equal(calls[0]?.path, '/v1/projects/p1/onboarding');
    assert.deepEqual(calls[0]?.body, { choice: 'analyse' });
    assert.ok(cap.stdout.join('').includes('added 3'));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('onboard import issues forwards source; manual forwards objective/criteria only', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-onboard-cli-'));
  try {
    const { client, calls } = fakeClient(() => ({
      ok: true,
      value: { choice: 'import', projectId: 'p1', tasks: ['import:issues:a/b#1'], imported: [{ source: 'issues', sourceRef: 'a/b#1', taskId: 'import:issues:a/b#1', created: true }] },
    }));
    const cap = fakeIo(dir);
    const code = await runOnboardCommand(
      { roots: { data: dir, config: dir, logs: dir } as DataRoots, args: ['import', '--project', 'p1', '--source', 'issues'], json: true, client },
      cap.io,
    );
    assert.equal(code, 0);
    assert.deepEqual(calls[0]?.body, { choice: 'import', source: 'issues' });
    assert.ok(cap.stdout.join('').includes('"choice":"import"'));

    const manual = fakeClient(() => ({ ok: true, value: { choice: 'manual', projectId: 'p1', tasks: ['manual:x'], imported: [] } }));
    const cap2 = fakeIo(dir);
    const code2 = await runOnboardCommand(
      {
        roots: { data: dir, config: dir, logs: dir } as DataRoots,
        args: ['manual', '--project', 'p1', '--title', 'T', '--objective', 'O', '--acceptance', 'A'],
        json: false,
        client: manual.client,
      },
      cap2.io,
    );
    assert.equal(code2, 0);
    assert.deepEqual(manual.calls[0]?.body, { choice: 'manual', manual: { title: 'T', objective: 'O', acceptanceCriteria: 'A' } });
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('onboard without an explicit choice or project is a usage error and sends nothing', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-onboard-cli-'));
  try {
    const { client, calls } = fakeClient(() => ({ ok: true, value: { choice: 'skip', projectId: 'p1', tasks: [], imported: [] } }));
    const cap = fakeIo(dir);
    assert.equal(await runOnboardCommand(
      { roots: { data: dir, config: dir, logs: dir } as DataRoots, args: ['--project', 'p1'], json: false, client },
      cap.io,
    ), 2);
    assert.equal(await runOnboardCommand(
      { roots: { data: dir, config: dir, logs: dir } as DataRoots, args: ['skip'], json: false, client },
      cap.io,
    ), 2);
    assert.equal(calls.length, 0);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('onboard refuses credential-shaped flags by construction', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-onboard-cli-'));
  try {
    const { client, calls } = fakeClient(() => ({ ok: true, value: { choice: 'skip', projectId: 'p1', tasks: [], imported: [] } }));
    const cap = fakeIo(dir);
    const code = await runOnboardCommand(
      { roots: { data: dir, config: dir, logs: dir } as DataRoots, args: ['skip', '--project', 'p1', '--token', 'sekrit'], json: false, client },
      cap.io,
    );
    assert.equal(code, 2);
    assert.equal(calls.length, 0);
    assert.ok(!cap.stderr.join('').includes('sekrit'));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('onboard issue-import refusal reports failure without creating anything client-side', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-onboard-cli-'));
  try {
    const { client } = fakeClient(() => ({
      ok: true,
      value: { choice: 'import', projectId: 'p1', tasks: [], imported: [], refused: { reason: 'scope-missing' } },
    }));
    const cap = fakeIo(dir);
    const code = await runOnboardCommand(
      { roots: { data: dir, config: dir, logs: dir } as DataRoots, args: ['import', '--project', 'p1', '--source', 'issues'], json: false, client },
      cap.io,
    );
    assert.equal(code, 1);
    assert.ok(cap.stderr.join('').includes('scope-missing'));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

interface ServerFixture {
  home: string;
  roots: DataRoots;
  store: Store;
  server: ApiServer;
  port: number;
  token: string;
  projectRoot: string;
}

async function serverSetup(): Promise<ServerFixture> {
  const home = mkdtempSync(join(tmpdir(), 'devweft-onboard-serve-'));
  const roots = Platform.paths({ home, env: {}, cwd: home });
  Platform.ensureRoots(roots);
  writeFileSync(join(roots.config, 'config.json'), '{"$schema":"urn:devweft:schema:config:v1"}\n', 'utf8');
  const projectRoot = join(home, 'proj');
  mkdirSync(join(projectRoot, 'openspec', 'changes', 'alpha'), { recursive: true });
  writeFileSync(join(projectRoot, 'README.md'), '# Proj\n\nText.\n', 'utf8');
  writeFileSync(
    join(projectRoot, 'openspec', 'changes', 'alpha', 'proposal.md'),
    '# Proposal\n\n## What Changes\n\nAdd alpha.\n\n## Acceptance Criteria\n\n- Alpha works\n',
    'utf8',
  );
  const store = openStore(join(roots.data, 'devweft.db'));
  const config = loadConfig({ userFile: join(roots.config, 'config.json') });
  const handler = new ServeHandler(store, config, 'cli', roots.data, roots.config, {
    repositories: { p1: projectRoot },
  });
  const tokenFile = join(roots.config, 'api-token');
  const server = createApiServer({ store, tokenFile, handlers: handler });
  const { port } = await server.listen();
  const token = requireBearerToken(tokenFile);
  return { home, roots, store, server, port, token, projectRoot };
}

async function serverTeardown(f: ServerFixture): Promise<void> {
  await f.server.close();
  f.store.close();
  rmSync(f.home, { recursive: true, force: true });
}

test('end-to-end: onboard import over HTTP creates drafts; non-human principal is refused', async () => {
  const f = await serverSetup();
  try {
    const cap = fakeIo(f.home);
    const result = await runCli(
      ['onboard', '--project', 'p1', 'import', '--source', 'openspec', '--json', '--home', f.home, '--port', String(f.port)],
      cap.io,
    );
    assert.equal(result.code, 0, cap.stderr.join(''));
    const out = JSON.parse(cap.stdout.join('').trim()) as Record<string, unknown>;
    assert.equal(out.choice, 'import');
    const tasks = f.store.listTasks('p1');
    assert.equal(tasks.length, 1);
    assert.equal(tasks[0]?.status, 'draft');
    assert.ok(tasks[0]?.sourceRequirement?.includes('openspec/changes/alpha'));

    // A non-human principal is refused by the serve handler gate (invoked
    // directly, as admission would never admit it with `local` either).
    const handler = new ServeHandler(f.store, loadConfig({ userFile: join(f.roots.config, 'config.json') }), 'cli', f.roots.data, f.roots.config, {
      repositories: { p1: f.projectRoot },
    });
    const agent: Principal = { kind: 'cli', id: 'agent-1', scopes: ['read'] };
    const refused = await handler.handleCommand({
      method: 'POST',
      path: '/v1/projects/p1/onboarding',
      principal: agent,
      scopes: ['read'],
      body: { choice: 'skip' },
    });
    assert.equal(refused.status, 403);
    assert.equal(f.store.listEvents({ projectId: 'p1', limit: 100 }).filter((e) => e.kind === 'onboarding-choice').length, 1);
  } finally { await serverTeardown(f); }
});

test('end-to-end: onboard skip with no controller running is unreachable (exit 4)', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-onboard-unreachable-'));
  try {
    await rmSync(join(dir, 'data'), { recursive: true, force: true });
    const cap = fakeIo(dir);
    const code = await runOnboardCommand(
      { roots: Platform.paths({ home: dir, env: {}, cwd: dir }), args: ['skip', '--project', 'p1'], json: false },
      cap.io,
    );
    assert.equal(code, EXIT_UNREACHABLE);
    assert.ok(cap.stderr.join('').includes('unreachable') || cap.stderr.join('').includes('controller'));
    assert.equal(existsSync(join(dir, 'data', 'devweft.db')), false, 'CLI must never open the store');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
