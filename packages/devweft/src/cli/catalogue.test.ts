import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Platform } from '../platform/index.ts';
import type { DataRoots } from '../platform/index.ts';
import { LoopbackClient } from './client.ts';
import type { ClientOutcome } from './client.ts';
import { runCatalogueCommand, runCatalogueRefresh } from './catalogue.ts';
import type { CliIo } from './index.ts';

function ioFor(home: string): { io: CliIo; out: string[]; err: string[] } {
  const out: string[] = [];
  const err: string[] = [];
  const io: CliIo = {
    stdout: (t) => { out.push(t); },
    stderr: (t) => { err.push(t); },
    prompt: async () => '',
    cwd: home,
    env: { DEVWEFT_HOME: home },
  };
  return { io, out, err };
}

interface StubReply {
  status: number;
  providers?: string[];
  models?: Array<{ provider: string; model: string; entry: Record<string, unknown> }>;
  overlay?: Array<{ provider: string; model: string | null; access: string; source: string }>;
  refreshed?: boolean;
}

function stubClient(reply: StubReply): LoopbackClient {
  const client = Object.create(LoopbackClient.prototype) as LoopbackClient;
  const request = async <T>(method: string, path: string): Promise<ClientOutcome<T>> => {
    if (method === 'GET' && path === '/v1/catalogue') {
      if (reply.status === 404) {
        return { ok: false, exitCode: 1, message: 'catalogue missing' };
      }
      return { ok: true, value: { status: 'ok', snapshotAt: 1000, providers: reply.providers ?? [], models: (reply.models ?? []).length } as unknown as T };
    }
    if (method === 'GET' && path.startsWith('/v1/models')) {
      const url = new URL(path, 'http://loopback.invalid');
      const all = reply.models ?? [];
      const limit = Number(url.searchParams.get('limit') ?? '25');
      const offset = Number(url.searchParams.get('offset') ?? '0');
      return { ok: true, value: { rows: all.slice(offset, offset + limit), total: all.length } as unknown as T };
    }
    if (method === 'GET' && path.startsWith('/v1/overlay')) {
      const url = new URL(path, 'http://loopback.invalid');
      const all = reply.overlay ?? [];
      const limit = Number(url.searchParams.get('limit') ?? '25');
      const offset = Number(url.searchParams.get('offset') ?? '0');
      return { ok: true, value: { rows: all.slice(offset, offset + limit), total: all.length } as unknown as T };
    }
    if (method === 'POST' && path === '/v1/catalogue/refresh') {
      return { ok: true, value: { refreshed: reply.refreshed ?? true, status: 'ok', snapshotAt: 2000, models: (reply.models ?? []).length } as unknown as T };
    }
    return { ok: false, exitCode: 1, message: `unexpected ${method} ${path}` };
  };
  (client as unknown as { request: typeof request }).request = request;
  return client;
}

const okClient = () => stubClient({
  status: 200,
  providers: ['acme'],
  models: [{ provider: 'acme', model: 'free-model', entry: { cost: { input: 0, output: 0 }, tool_call: true } }],
  overlay: [{ provider: 'acme', model: 'free-model', access: 'api-key', source: 'local' }],
});

function rootsFor(home: string): DataRoots {
  return Platform.paths({ home, env: { DEVWEFT_HOME: home }, cwd: home });
}

test('provider list reads through the controller routes (scenario: CLI shows catalogue providers)', async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-cli-cat-'));
  try {
    const roots = rootsFor(home);
    const { io, out } = ioFor(home);
    const code = await runCatalogueCommand(
      { roots, json: false, subject: 'provider', action: 'list', connect: async () => ({ ok: true as const, value: okClient() }) },
      io,
    );
    assert.equal(code, 0);
    const text = out.join('');
    assert.match(text, /acme/);
    assert.match(text, /verified/);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('provider list with no controller reports controller unreachable (ADR-017 single writer)', async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-cli-cat-'));
  try {
    const roots = rootsFor(home);
    const { io, err } = ioFor(home);
    const code = await runCatalogueCommand(
      {
        roots, json: false, subject: 'provider', action: 'list',
        connect: async () => ({ ok: false as const, exitCode: 4, message: 'controller unreachable: no live controller (start one with: devweft serve)' }),
      },
      io,
    );
    assert.equal(code, 4);
    assert.match(err.join(''), /controller unreachable/);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('provider list with catalogue_missing from the controller is an explicit failure (scenario: Catalogue missing is reported)', async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-cli-cat-'));
  try {
    const roots = rootsFor(home);
    const { io, err } = ioFor(home);
    const code = await runCatalogueCommand(
      { roots, json: false, subject: 'provider', action: 'list', connect: async () => ({ ok: true as const, value: stubClient({ status: 404 }) }) },
      io,
    );
    assert.equal(code, 1);
    assert.match(err.join(''), /catalogue missing|catalogue_missing/);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('model list and provider show are read-only views through the controller (scenario: CLI shows catalogue providers)', async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-cli-cat-'));
  try {
    const roots = rootsFor(home);
    const connect = async () => ({ ok: true as const, value: okClient() });

    const a = ioFor(home);
    assert.equal(await runCatalogueCommand({ roots, json: false, subject: 'model', action: 'list', connect }, a.io), 0);
    assert.match(a.out.join(''), /acme\/free-model/);

    const b = ioFor(home);
    assert.equal(await runCatalogueCommand({ roots, json: false, subject: 'provider', action: 'show', provider: 'acme', connect }, b.io), 0);
    assert.match(b.out.join(''), /free-model/);

    const c = ioFor(home);
    assert.equal(await runCatalogueCommand({ roots, json: false, subject: 'provider', action: 'show', provider: 'nope', connect }, c.io), 1);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('catalogue refresh without opt-in is refused before any controller call (scenario: No refresh by default)', async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-cli-cat-'));
  try {
    const roots = rootsFor(home);
    mkdirSync(roots.config, { recursive: true });
    const { io, out, err } = ioFor(home);
    let connected = false;
    const code = await runCatalogueRefresh(
      {
        roots, json: false,
        connect: async () => { connected = true; return { ok: true as const, value: okClient() }; },
      },
      io,
    );
    assert.equal(code, 1);
    assert.equal(connected, false, 'no controller contact when refresh is not enabled');
    assert.match(out.join('') + err.join(''), /not enabled|refresh-not-enabled/);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('catalogue refresh with opt-in posts to the controller (scenario: Opted-in refresh updates the snapshot)', async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-cli-cat-'));
  try {
    const roots = rootsFor(home);
    mkdirSync(roots.config, { recursive: true });
    // M2-08a: the CLI reads the validated config key (schema required).
    writeFileSync(join(roots.config, 'config.json'), JSON.stringify({
      $schema: 'urn:devweft:schema:config:v1',
      catalogueRefresh: true,
    }));
    const { io, out } = ioFor(home);
    const code = await runCatalogueRefresh(
      { roots, json: false, connect: async () => ({ ok: true as const, value: okClient() }) },
      io,
    );
    assert.equal(code, 0);
    assert.match(out.join(''), /catalogue refreshed/);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});
