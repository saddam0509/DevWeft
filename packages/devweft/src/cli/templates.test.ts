import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Platform } from '../platform/index.ts';
import { EXIT_NOT_ADMITTED, EXIT_OK, EXIT_USAGE } from './client.ts';
import type { ClientOutcome } from './client.ts';
import { runTemplatesCommand } from './templates.ts';
import type { TemplatesApiClient } from './templates.ts';
import type { CliIo } from './index.ts';

// custom-task-templates (DW-009, DW-021): `devweft templates` is a loopback
// client. Fields go to the controller as one body; usage errors exit 2 before
// any request; a refusal prints verbatim with the client's exit code.

function ioFor(cwd: string) {
  const out: string[] = [];
  const err: string[] = [];
  const io: CliIo = { stdout: (t: string) => { out.push(t); }, stderr: (t: string) => { err.push(t); }, prompt: async () => '', cwd, env: {} };
  return { io, out, err };
}

async function withHome(fn: (home: string) => Promise<void>): Promise<void> {
  const home = mkdtempSync(join(tmpdir(), 'devweft-templates-cli-'));
  try { await fn(home); } finally { rmSync(home, { recursive: true, force: true }); }
}

type Call = { method: string; path: string; body?: unknown };
function recorder(reply: (call: Call) => ClientOutcome<unknown>): { client: TemplatesApiClient; calls: Call[] } {
  const calls: Call[] = [];
  const client: TemplatesApiClient = {
    async request<T>(method: string, path: string, body?: unknown): Promise<ClientOutcome<T>> {
      const call: Call = body === undefined ? { method, path } : { method, path, body };
      calls.push(call);
      return reply(call) as ClientOutcome<T>;
    },
  };
  return { client, calls };
}

const rec = { id: 'mine', title: 'T', description: 'D', objective: 'O', acceptanceCriteria: 'A', version: 1, source: 'user' };

test('templates list shows id, source, version and title from every page', async () => {
  await withHome(async (home) => {
    const { client, calls } = recorder(() => ({ ok: true, value: { rows: [{ ...rec, id: 'bugfix', source: 'bundled' }, rec], total: 2 } }));
    const cap = ioFor(home);
    const code = await runTemplatesCommand({ roots: Platform.paths({ home, env: {}, cwd: home }), args: ['list'], json: false, client }, cap.io);
    assert.equal(code, EXIT_OK, cap.err.join(''));
    assert.match(calls[0]?.path ?? '', /^\/v1\/task-templates\?limit=\d+&offset=0$/);
    assert.match(cap.out.join(''), /bugfix\s+bundled\s+v1\s+T/);
    assert.match(cap.out.join(''), /mine\s+user\s+v1\s+T/);
  });
});

test('templates add sends the flags as one POST body; flags win over --file', async () => {
  await withHome(async (home) => {
    const file = join(home, 't.json');
    writeFileSync(file, JSON.stringify({ title: 'From file', description: 'D', objective: 'O', acceptanceCriteria: 'A', scopeIn: 'src' }), 'utf8');
    const { client, calls } = recorder(() => ({ ok: true, value: { template: rec } }));
    const cap = ioFor(home);
    const code = await runTemplatesCommand({ roots: Platform.paths({ home, env: {}, cwd: home }), args: ['add', 'mine', '--file', file, '--title', 'From flag', '--acceptance', 'Flag A'], json: false, client }, cap.io);
    assert.equal(code, EXIT_OK, cap.err.join(''));
    assert.deepEqual(calls, [{
      method: 'POST', path: '/v1/task-templates',
      body: { title: 'From flag', description: 'D', objective: 'O', acceptanceCriteria: 'Flag A', scopeIn: 'src', id: 'mine' },
    }]);
    assert.match(cap.out.join(''), /added mine\s+v1/);
  });
});

test('templates update uses PUT and remove uses DELETE on the encoded id', async () => {
  await withHome(async (home) => {
    const { client, calls } = recorder(() => ({ ok: true, value: { template: { ...rec, version: 2 } } }));
    const roots = Platform.paths({ home, env: {}, cwd: home });
    const cap = ioFor(home);
    assert.equal(await runTemplatesCommand({ roots, args: ['update', 'mine', '--title', 'New'], json: false, client }, cap.io), EXIT_OK);
    assert.equal(await runTemplatesCommand({ roots, args: ['remove', 'mine'], json: true, client }, cap.io), EXIT_OK);
    assert.deepEqual(calls.map((c) => `${c.method} ${c.path}`), ['PUT /v1/task-templates/mine', 'DELETE /v1/task-templates/mine']);
    assert.match(cap.out.join(''), /updated mine\s+v2/);
    assert.match(cap.out.join(''), /"removed":"mine"/);
  });
});

test('usage errors and an unreadable --file exit 2 before any request', async () => {
  await withHome(async (home) => {
    const { client, calls } = recorder(() => ({ ok: true, value: {} }));
    const roots = Platform.paths({ home, env: {}, cwd: home });
    for (const args of [[], ['add'], ['frobnicate', 'x'], ['list', 'extra'], ['add', 'mine', '--file', join(home, 'missing.json')]]) {
      const cap = ioFor(home);
      assert.equal(await runTemplatesCommand({ roots, args, json: false, client }, cap.io), EXIT_USAGE, args.join(' '));
    }
    assert.deepEqual(calls, []);
  });
});

test('a server refusal prints its detail and returns the client exit code', async () => {
  await withHome(async (home) => {
    const { client } = recorder(() => ({ ok: false, exitCode: EXIT_NOT_ADMITTED, message: 'template "bugfix" is bundled and read-only' }));
    const cap = ioFor(home);
    const code = await runTemplatesCommand({ roots: Platform.paths({ home, env: {}, cwd: home }), args: ['remove', 'bugfix'], json: false, client }, cap.io);
    assert.equal(code, EXIT_NOT_ADMITTED);
    assert.match(cap.err.join(''), /bundled and read-only/);
  });
});
