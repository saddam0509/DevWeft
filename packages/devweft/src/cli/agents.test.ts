import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Platform } from '../platform/index.ts';
import type { DataRoots } from '../platform/index.ts';
import { EXIT_OK, EXIT_UNREACHABLE, EXIT_USAGE } from './client.ts';
import type { ClientOutcome } from './client.ts';
import { runAgentsCommand } from './agents.ts';
import type { AgentsApiClient } from './agents.ts';
import type { CliIo } from './index.ts';

// R-U02b (UF-08): `devweft agents` is a loopback client only — it never
// opens the store; list renders the shared registry records; enable/disable
// post the shared routes exactly once; a server refusal prints its detail
// verbatim and exits with the client's code; usage errors exit 2 before
// connecting; unreachable exits 4.

interface Capture {
  io: CliIo;
  out: string[];
  err: string[];
}

function ioFor(cwd: string): Capture {
  const out: string[] = [];
  const err: string[] = [];
  const io: CliIo = {
    stdout: (t: string) => { out.push(t); },
    stderr: (t: string) => { err.push(t); },
    prompt: async () => '',
    cwd,
    env: {},
  };
  return { io, out, err };
}

function rootsFor(home: string): DataRoots {
  return Platform.paths({ home, env: {}, cwd: home });
}

function withTempHome(fn: (home: string) => Promise<void>): Promise<void> {
  const home = mkdtempSync(join(tmpdir(), 'devweft-agents-cli-'));
  return fn(home).finally(() => rmSync(home, { recursive: true, force: true }));
}

const AGENTS = [
  { id: 'opencode', kind: 'discovered', displayName: null, command: ['/usr/bin/opencode'], sandboxLevel: 'L1', enabled: true, createdAt: 1, updatedAt: 1 },
  { id: 'my-cli', kind: 'custom-cli', displayName: 'Mine', command: ['/usr/local/bin/my-cli', 'run'], sandboxLevel: 'L0', enabled: false, createdAt: 1, updatedAt: 1 },
];

test('agents list renders registry rows with kind, level, name, executable and state', async () => {
  await withTempHome(async (home) => {
    const calls: Array<{ method: string; path: string; body?: unknown }> = [];
    const client: AgentsApiClient = {
      async request<T>(method: string, path: string, body?: unknown): Promise<ClientOutcome<T>> {
        calls.push({ method, path, body });
        return { ok: true, value: { rows: AGENTS, total: AGENTS.length } as T };
      },
    };
    const cap = ioFor(home);
    const code = await runAgentsCommand({ roots: rootsFor(home), args: ['list'], json: false, client }, cap.io);
    assert.equal(code, EXIT_OK, cap.err.join(''));
    assert.deepEqual(calls, [{ method: 'GET', path: '/v1/agents?limit=100&offset=0', body: undefined }]);
    const text = cap.out.join('');
    assert.match(text, /opencode\s+discovered\s+enabled\s+L1\s+\/usr\/bin\/opencode/);
    assert.match(text, /my-cli\s+custom-cli\s+disabled\s+L0\s+Mine\s+\/usr\/local\/bin\/my-cli/);
  });
});

test('agents list empty renders the contextual empty line', async () => {
  await withTempHome(async (home) => {
    const client: AgentsApiClient = {
      async request<T>(): Promise<ClientOutcome<T>> {
        return { ok: true, value: { rows: [], total: 0 } as T };
      },
    };
    const cap = ioFor(home);
    const code = await runAgentsCommand({ roots: rootsFor(home), args: ['list'], json: false, client }, cap.io);
    assert.equal(code, EXIT_OK, cap.err.join(''));
    assert.match(cap.out.join(''), /no registered agents/);
  });
});

test('agents list --json emits the records verbatim', async () => {
  await withTempHome(async (home) => {
    const client: AgentsApiClient = {
      async request<T>(): Promise<ClientOutcome<T>> {
        return { ok: true, value: { rows: AGENTS, total: AGENTS.length } as T };
      },
    };
    const cap = ioFor(home);
    const code = await runAgentsCommand({ roots: rootsFor(home), args: ['list', '--json'], json: true, client }, cap.io);
    assert.equal(code, EXIT_OK, cap.err.join(''));
    assert.deepEqual(JSON.parse(cap.out.join('')), { agents: AGENTS });
  });
});

test('agents enable/disable post once; refusal prints the server detail verbatim', async () => {
  await withTempHome(async (home) => {
    const calls: Array<{ method: string; path: string }> = [];
    let n = 0;
    const client: AgentsApiClient = {
      async request<T>(method: string, path: string): Promise<ClientOutcome<T>> {
        calls.push({ method, path });
        n += 1;
        if (n === 1) {
          return { ok: true, value: { agent: { id: 'my-cli', kind: 'custom-cli', displayName: null, enabled: false, createdAt: 1, updatedAt: 1 } } as T };
        }
        return { ok: false, exitCode: 3, message: 'a human principal is required to enable an agent' };
      },
    };
    const cap = ioFor(home);
    const code = await runAgentsCommand({ roots: rootsFor(home), args: ['disable', 'my-cli'], json: false, client }, cap.io);
    assert.equal(code, EXIT_OK, cap.err.join(''));
    assert.match(cap.out.join(''), /my-cli disabled/);
    const cap2 = ioFor(home);
    const code2 = await runAgentsCommand({ roots: rootsFor(home), args: ['enable', 'my-cli'], json: false, client }, cap2.io);
    assert.equal(code2, 3);
    assert.match(cap2.err.join(''), /human principal is required/);
    assert.deepEqual(calls, [
      { method: 'POST', path: '/v1/agents/my-cli/disable' },
      { method: 'POST', path: '/v1/agents/my-cli/enable' },
    ]);
  });
});

test('agents enable --json emits the confirmed record', async () => {
  await withTempHome(async (home) => {
    const record = { id: 'my-cli', kind: 'custom-cli', displayName: null, enabled: true, createdAt: 1, updatedAt: 1 };
    const client: AgentsApiClient = {
      async request<T>(): Promise<ClientOutcome<T>> {
        return { ok: true, value: { agent: record } as T };
      },
    };
    const cap = ioFor(home);
    const code = await runAgentsCommand({ roots: rootsFor(home), args: ['enable', 'my-cli', '--json'], json: true, client }, cap.io);
    assert.equal(code, EXIT_OK, cap.err.join(''));
    assert.deepEqual(JSON.parse(cap.out.join('')), record);
  });
});

test('agents without a controller reports unreachable (exit 4)', async () => {
  await withTempHome(async (home) => {
    const cap = ioFor(home);
    const code = await runAgentsCommand({ roots: rootsFor(home), args: ['list'], json: false }, cap.io);
    assert.equal(code, EXIT_UNREACHABLE, cap.err.join(''));
  });
});

test('agents usage errors exit 2 before connecting', async () => {
  await withTempHome(async (home) => {
    const calls: Array<{ method: string; path: string }> = [];
    const client: AgentsApiClient = {
      async request<T>(method: string, path: string): Promise<ClientOutcome<T>> {
        calls.push({ method, path });
        return { ok: true, value: { rows: [], total: 0 } as T };
      },
    };
    for (const args of [[], ['bogus'], ['list', 'extra'], ['enable'], ['enable', ''], ['disable'], ['list', '--nope'], ['enable', 'a', 'b']]) {
      const cap = ioFor(home);
      const code = await runAgentsCommand({ roots: rootsFor(home), args, json: false, client }, cap.io);
      assert.equal(code, EXIT_USAGE, `args ${JSON.stringify(args)}: ${cap.err.join('')}`);
      assert.match(cap.err.join(''), /Usage: devweft agents list\|add\|remove\|enable\|disable/);
    }
    assert.equal(calls.length, 0, 'no request issued for usage errors');
  });
});

// `agents add|remove` (cli-register-provider-agent): the command after `--`
// is sent as an argv array, never through a shell; the controller checks it.
test('agents add sends the command after -- as an argv array with the default sandbox L1', async () => {
  await withTempHome(async (home) => {
    const calls: Array<{ method: string; path: string; body?: unknown }> = [];
    const client: AgentsApiClient = {
      async request<T>(method: string, path: string, body?: unknown): Promise<ClientOutcome<T>> {
        calls.push({ method, path, body });
        return { ok: true, value: { agent: { id: 'my-cli', kind: 'custom-cli', displayName: null, enabled: false, createdAt: 1, updatedAt: 1 } } as T };
      },
    };
    const cap = ioFor(home);
    const code = await runAgentsCommand({
      roots: rootsFor(home),
      args: ['add', 'my-cli', '--name', 'Mine', '--', '/usr/local/bin/my-cli', 'run', '--fast'],
      json: false,
      client,
    }, cap.io);
    assert.equal(code, EXIT_OK, cap.err.join(''));
    assert.deepEqual(calls, [{
      method: 'POST',
      path: '/v1/agents',
      body: { id: 'my-cli', kind: 'custom-cli', command: ['/usr/local/bin/my-cli', 'run', '--fast'], sandboxLevel: 'L1', displayName: 'Mine' },
    }]);
    assert.match(cap.out.join(''), /registered my-cli\s+custom-cli\s+disabled/);
  });
});

test('agents add without a command or id is a usage error before any request; remove sends DELETE', async () => {
  await withTempHome(async (home) => {
    const calls: Array<{ method: string; path: string }> = [];
    const client: AgentsApiClient = {
      async request<T>(method: string, path: string): Promise<ClientOutcome<T>> {
        calls.push({ method, path });
        return { ok: true, value: {} as T };
      },
    };
    for (const args of [['add', 'my-cli'], ['add', '--', '/bin/x'], ['add', 'my-cli', '--']]) {
      const cap = ioFor(home);
      assert.equal(await runAgentsCommand({ roots: rootsFor(home), args, json: false, client }, cap.io), EXIT_USAGE, args.join(' '));
    }
    assert.deepEqual(calls, []);
    const cap = ioFor(home);
    assert.equal(await runAgentsCommand({ roots: rootsFor(home), args: ['remove', 'my-cli'], json: false, client }, cap.io), EXIT_OK);
    assert.deepEqual(calls, [{ method: 'DELETE', path: '/v1/agents/my-cli' }]);
  });
});
