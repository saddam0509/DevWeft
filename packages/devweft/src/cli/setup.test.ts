import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Platform } from '../platform/index.ts';
import type { DataRoots } from '../platform/index.ts';
import { EXIT_OK, EXIT_USAGE, EXIT_UNREACHABLE } from './client.ts';
import type { ClientOutcome } from './client.ts';
import { runSetupCommand } from './setup.ts';
import type { SetupApiClient, DiscoveryReportBody, AgentPluginsBody, AgentPluginInstallBody } from './setup.ts';
import type { CliIo } from './index.ts';

// M9-03 (ADR-041 decision 5; ADR-017/018/020): `devweft setup detect` is a
// loopback client only — it never opens the store; with no controller it
// reports unreachable (exit 4); human and `--json` output render the
// discovery report as data (env key NAMES only, `~` paths preserved).

interface Capture {
  io: CliIo;
  out: string[];
  err: string[];
}

function ioFor(cwd: string, answer = ''): Capture & { prompts: string[] } {
  const out: string[] = [];
  const err: string[] = [];
  const prompts: string[] = [];
  const io: CliIo = {
    stdout: (t: string) => { out.push(t); },
    stderr: (t: string) => { err.push(t); },
    prompt: async (q: string) => { prompts.push(q); return answer; },
    cwd,
    env: {},
  };
  return { io, out, err, prompts };
}

function rootsFor(home: string): DataRoots {
  return Platform.paths({ home, env: {}, cwd: home });
}

const sampleBody: DiscoveryReportBody = {
  scannedAt: '2026-12-11T10:00:00.000Z',
  agents: [
    { id: 'opencode', name: 'OpenCode', installed: true, path: '~/.opencode/bin/opencode', version: '1.2.3', signedIn: null, models: ['openai/gpt-5'] },
    { id: 'claude-code', name: 'Claude Code', installed: false, path: null, version: null, signedIn: null, models: [] },
  ],
  gateways: [
    { id: 'omniroute', name: 'OmniRoute', url: 'http://127.0.0.1:20128', reachable: true, models: ['omni/auto'] },
    { id: 'magpie', name: 'Magpie', url: null, reachable: false, models: [] },
  ],
  localServers: [
    { id: 'ollama', url: 'http://127.0.0.1:11434', reachable: true, models: [{ id: 'llama3.1:8b', sizeGb: 4.9 }] },
    { id: 'lmstudio', url: null, reachable: false, models: [] },
  ],
  envKeys: [{ variable: 'OPENAI_API_KEY', provider: 'openai' }],
  device: { cpuCores: 8, memoryGb: 16, gpu: null, recommendedWorkers: 2 },
};

function stubClient(body: DiscoveryReportBody | { fail: ClientOutcome<never> }): { client: SetupApiClient; calls: Array<{ method: string; path: string }> } {
  const calls: Array<{ method: string; path: string }> = [];
  const client: SetupApiClient = {
    async request<T>(method: string, path: string): Promise<ClientOutcome<T>> {
      calls.push({ method, path });
      if ('fail' in body) return body.fail as ClientOutcome<T>;
      return { ok: true, value: body as T };
    },
  };
  return { client, calls };
}

function withTempHome(fn: (home: string) => Promise<void>): Promise<void> {
  const home = mkdtempSync(join(tmpdir(), 'devweft-setup-cli-'));
  return fn(home).finally(() => rmSync(home, { recursive: true, force: true }));
}

test('setup detect prints the readable report and reads the cached route', async () => {
  await withTempHome(async (home) => {
    const { client, calls } = stubClient(sampleBody);
    const cap = ioFor(home);
    const code = await runSetupCommand({ roots: rootsFor(home), args: ['detect'], json: false, client }, cap.io);
    assert.equal(code, EXIT_OK, cap.err.join(''));
    assert.deepEqual(calls, [{ method: 'GET', path: '/v1/setup/discovery' }]);
    const text = cap.out.join('');
    assert.match(text, /opencode/);
    assert.match(text, /1\.2\.3/);
    assert.match(text, /~\/.opencode\/bin\/opencode/);
    assert.match(text, /claude-code.*not installed/);
    assert.match(text, /omniroute.*reachable/);
    assert.match(text, /magpie.*unreachable/);
    assert.match(text, /ollama.*reachable at http:\/\/127\.0\.0\.1:11434.*1 models/);
    assert.match(text, /OPENAI_API_KEY/);
    assert.match(text, /cpuCores: 8/);
  });
});

// CORRECTION 2: a gateway that answers 401/403 is reachable but needs a key;
// the human line names the discovered URL and the `key add` hint.
test('setup detect prints the needs-a-key line for an auth-required gateway', async () => {
  await withTempHome(async (home) => {
    const body: DiscoveryReportBody = {
      ...sampleBody,
      gateways: [
        { id: 'omniroute', name: 'OmniRoute', url: 'http://127.0.0.1:8080', reachable: true, authRequired: true, models: [] },
        { id: 'magpie', name: 'Magpie', url: 'http://127.0.0.1:3425', reachable: true, authRequired: false, models: ['magpie/a'] },
      ],
    };
    const { client } = stubClient(body);
    const cap = ioFor(home);
    const code = await runSetupCommand({ roots: rootsFor(home), args: ['detect'], json: false, client }, cap.io);
    assert.equal(code, EXIT_OK, cap.err.join(''));
    const text = cap.out.join('');
    assert.match(text, /omniroute  reachable at http:\/\/127\.0\.0\.1:8080 · needs a key to list models \(devweft key add omniroute\)/);
    assert.ok(!/omniroute.*unreachable/.test(text));
    assert.match(text, /magpie.*reachable at http:\/\/127\.0\.0\.1:3425.*1 models/);
  });
});

// CORRECTION 2: human output must never print every model on one long line —
// agents summarise counts by provider prefix; gateways/servers print
// "N models". The full arrays stay in --json.
test('setup detect human output summarises model counts by prefix, never long lists', async () => {
  await withTempHome(async (home) => {
    const manyModels: string[] = [];
    for (let i = 0; i < 27; i += 1) manyModels.push(`omniroute/model-${i}`);
    for (let i = 0; i < 14; i += 1) manyModels.push(`opencode/model-${i}`);
    for (let i = 0; i < 7; i += 1) manyModels.push(`dsh/model-${i}`);
    manyModels.push('ollama/llama3.1:8b', 'bare-model-x');
    const body: DiscoveryReportBody = {
      ...sampleBody,
      agents: [
        { ...sampleBody.agents[0], models: manyModels },
        { id: 'codex', name: 'Codex', installed: true, path: null, version: null, signedIn: null, models: [] },
      ] as unknown as DiscoveryReportBody['agents'],
      gateways: [{ id: 'omniroute', name: 'OmniRoute', url: 'http://127.0.0.1:8080', reachable: true, models: ['omni/a', 'omni/b', 'omni/c'] }],
      localServers: [{ id: 'ollama', url: 'http://127.0.0.1:11434', reachable: true, models: [{ id: 'llama3.1:8b', sizeGb: 4.9 }, { id: 'qwen2.5:7b', sizeGb: null }] }],
    };
    const { client } = stubClient(body);
    const cap = ioFor(home);
    const code = await runSetupCommand({ roots: rootsFor(home), args: ['detect'], json: false, client }, cap.io);
    assert.equal(code, EXIT_OK, cap.err.join(''));
    const text = cap.out.join('');
    assert.match(text, /50 models · omniroute 27 · opencode 14 · dsh 7 · bare-model-x 1 · ollama 1/);
    assert.match(text, /\(--json for the full list\)/);
    assert.ok(!text.includes('omniroute/model-0'), 'agent model ids must not print in human mode');
    assert.ok(!text.includes('bare-model-x,'), 'no comma-joined model list');
    assert.ok(!text.includes('omni/a'), 'gateway model ids must not print in human mode');
    assert.match(text, /omniroute.*reachable at http:\/\/127\.0\.0\.1:8080.*3 models/);
    assert.match(text, /ollama.*reachable at http:\/\/127\.0\.0\.1:11434.*2 models/);
    // codex: installed with no models prints no summary fragment.
    assert.ok(!/codex.*models/.test(text), 'zero models prints no summary');
  });
});

test('setup detect --json emits the report object verbatim', async () => {
  await withTempHome(async (home) => {
    const { client } = stubClient(sampleBody);
    const cap = ioFor(home);
    const code = await runSetupCommand({ roots: rootsFor(home), args: ['detect', '--json'], json: true, client }, cap.io);
    assert.equal(code, EXIT_OK, cap.err.join(''));
    const parsed = JSON.parse(cap.out.join('')) as DiscoveryReportBody;
    assert.equal(parsed.scannedAt, sampleBody.scannedAt);
    assert.equal(parsed.agents[0]?.path, '~/.opencode/bin/opencode');
  });
});

test('setup detect --refresh POSTs the refresh route', async () => {
  await withTempHome(async (home) => {
    const { client, calls } = stubClient(sampleBody);
    const cap = ioFor(home);
    const code = await runSetupCommand({ roots: rootsFor(home), args: ['detect', '--refresh'], json: false, client }, cap.io);
    assert.equal(code, EXIT_OK, cap.err.join(''));
    assert.deepEqual(calls, [{ method: 'POST', path: '/v1/setup/discovery/refresh' }]);
  });
});

test('setup detect without a controller reports unreachable (exit 4)', async () => {
  await withTempHome(async (home) => {
    const cap = ioFor(home);
    // No injected client: real LoopbackClient against an empty home.
    const code = await runSetupCommand({ roots: rootsFor(home), args: ['detect'], json: false }, cap.io);
    assert.equal(code, EXIT_UNREACHABLE, cap.err.join(''));
    assert.match(cap.err.join(''), /unreachable|no controller|livedata/i);
  });
});

test('setup usage errors exit 2 before connecting', async () => {
  await withTempHome(async (home) => {
    const { client, calls } = stubClient(sampleBody);
    for (const args of [[], ['bogus'], ['detect', 'extra']]) {
      const cap = ioFor(home);
      const code = await runSetupCommand({ roots: rootsFor(home), args, json: false, client }, cap.io);
      assert.equal(code, EXIT_USAGE, `args ${JSON.stringify(args)}`);
      assert.match(cap.err.join(''), /Usage: devweft setup detect/);
    }
    assert.equal(calls.length, 0, 'no request issued for usage errors');
  });
});

// M10-01 (ADR-042): `setup plugins` catalogue + consent-gated install,
// loopback client only — never the store.

const pluginsBody: AgentPluginsBody = {
  rows: [
    {
      id: 'tokeneconomizer',
      name: 'TokenEconomizer',
      licence: 'MIT',
      summary: 'Cuts session cost by injecting per-repository facts.',
      changes: ['Installs session hooks; state in ~/.tokeneconomizer.'],
      agents: [
        { agent: 'claude-code', installed: true, installable: true, reason: null },
        { agent: 'codex', installed: null, installable: false, reason: 'Codex marketplace install is not offered yet' },
        { agent: 'opencode', installed: true, installable: true, reason: null },
      ],
    },
    {
      id: 'egm',
      name: 'Elephant-Goldfish Model',
      licence: 'Apache-2.0',
      summary: 'Fresh-eyes reviewer agents.',
      changes: ['Adds reviewer skills only.'],
      agents: [
        { agent: 'claude-code', installed: false, installable: true, reason: null },
        { agent: 'codex', installed: null, installable: false, reason: 'Codex marketplace install is not offered yet' },
        { agent: 'opencode', installed: null, installable: false, reason: 'no documented OpenCode install marker' },
      ],
    },
  ],
  total: 2,
};

function routedClient(routes: Record<string, unknown>): {
  client: SetupApiClient;
  calls: Array<{ method: string; path: string; body?: unknown }>;
} {
  const calls: Array<{ method: string; path: string; body?: unknown }> = [];
  const client: SetupApiClient = {
    async request<T>(method: string, path: string, body?: unknown): Promise<ClientOutcome<T>> {
      calls.push({ method, path, body });
      const value = routes[`${method} ${path}`];
      if (value === undefined) return { ok: false, exitCode: 1, message: `no stub for ${method} ${path}` } as ClientOutcome<T>;
      return { ok: true, value: value as T };
    },
  };
  return { client, calls };
}

test('setup plugins renders the catalogue and reads the plugins route', async () => {
  await withTempHome(async (home) => {
    const { client, calls } = routedClient({ 'GET /v1/setup/plugins?limit=100&offset=0': pluginsBody });
    const cap = ioFor(home);
    const code = await runSetupCommand({ roots: rootsFor(home), args: ['plugins'], json: false, client }, cap.io);
    assert.equal(code, EXIT_OK, cap.err.join(''));
    assert.deepEqual(calls.map((c) => `${c.method} ${c.path}`), ['GET /v1/setup/plugins?limit=100&offset=0']);
    const text = cap.out.join('');
    assert.match(text, /tokeneconomizer\s+TokenEconomizer \(MIT\)/);
    assert.match(text, /claude-code: installed · installable/);
    assert.match(text, /codex: state unknown · not installable — Codex marketplace install is not offered yet/);
    assert.match(text, /egm\s+Elephant-Goldfish Model \(Apache-2\.0\)/);
    assert.match(text, /opencode: state unknown · not installable — no documented OpenCode install marker/);
    assert.match(text, /devweft setup plugins install <id> --agent <agent>/);
  });
});

test('setup plugins --json emits the catalogue object verbatim', async () => {
  await withTempHome(async (home) => {
    const { client } = routedClient({ 'GET /v1/setup/plugins?limit=100&offset=0': pluginsBody });
    const cap = ioFor(home);
    const code = await runSetupCommand({ roots: rootsFor(home), args: ['plugins', '--json'], json: true, client }, cap.io);
    assert.equal(code, EXIT_OK, cap.err.join(''));
    const parsed = JSON.parse(cap.out.join('')) as AgentPluginsBody;
    assert.equal(parsed.rows.length, 2);
    assert.equal(parsed.total, 2);
    assert.equal(parsed.rows[1]?.id, 'egm');
  });
});

const installOk: AgentPluginInstallBody = {
  ok: true,
  detail: 'TokenEconomizer installed for Claude Code (user scope); tool pruning set to propose-only.',
  commands: [
    ['claude', 'plugin', 'marketplace', 'add', '/data/agent-plugins/tokeneconomizer', '--scope', 'user'],
    ['claude', 'plugin', 'install', 'tokeneconomizer@tokeneconomizer', '--scope', 'user'],
  ],
};

test('plugins install declined at the prompt exits 2 without dialling', async () => {
  await withTempHome(async (home) => {
    const { client, calls } = routedClient({});
    const cap = ioFor(home, 'n');
    const code = await runSetupCommand(
      { roots: rootsFor(home), args: ['plugins', 'install', 'tokeneconomizer', '--agent', 'claude-code'], json: false, client },
      cap.io,
    );
    assert.equal(code, EXIT_USAGE, cap.err.join(''));
    assert.deepEqual(cap.prompts, ['Install tokeneconomizer for claude-code? (y/N) ']);
    assert.match(cap.err.join(''), /confirmation not given; nothing was installed/);
    assert.equal(calls.length, 0, 'nothing dialled when declined');
  });
});

test('plugins install --yes posts the confirmed install and prints the commands run', async () => {
  await withTempHome(async (home) => {
    const { client, calls } = routedClient({
      'POST /v1/setup/plugins/tokeneconomizer/install': installOk,
    });
    const cap = ioFor(home);
    const code = await runSetupCommand(
      { roots: rootsFor(home), args: ['plugins', 'install', 'tokeneconomizer', '--agent', 'claude-code', '--yes'], json: false, client },
      cap.io,
    );
    assert.equal(code, EXIT_OK, cap.err.join(''));
    assert.deepEqual(cap.prompts, [], '--yes skips the prompt');
    assert.equal(calls.length, 1);
    assert.equal(calls[0]?.path, '/v1/setup/plugins/tokeneconomizer/install');
    assert.deepEqual(calls[0]?.body, { agent: 'claude-code', confirm: true });
    const text = cap.out.join('');
    assert.match(text, /TokenEconomizer installed for Claude Code/);
    assert.match(text, /Commands run:/);
    assert.match(text, /claude plugin install tokeneconomizer@tokeneconomizer --scope user/);
  });
});

test('plugins install answered y at the prompt dials and prints the result', async () => {
  await withTempHome(async (home) => {
    const { client, calls } = routedClient({
      'POST /v1/setup/plugins/egm/install': {
        ok: true,
        detail: 'Elephant-Goldfish Model installed for Claude Code (user scope).',
        commands: [['claude', 'plugin', 'install', 'egm@egm', '--scope', 'user']],
      },
    });
    const cap = ioFor(home, 'y');
    const code = await runSetupCommand(
      { roots: rootsFor(home), args: ['plugins', 'install', 'egm', '--agent', 'claude-code'], json: false, client },
      cap.io,
    );
    assert.equal(code, EXIT_OK, cap.err.join(''));
    assert.deepEqual(cap.prompts, ['Install egm for claude-code? (y/N) ']);
    assert.equal(calls.length, 1);
    assert.match(cap.out.join(''), /Elephant-Goldfish Model installed/);
  });
});

test('plugins install ok:false prints detail + commands and exits 1', async () => {
  await withTempHome(async (home) => {
    const { client } = routedClient({
      'POST /v1/setup/plugins/tokeneconomizer/install': {
        ok: false,
        detail: 'command exited 1: claude plugin marketplace add … — network unreachable',
        commands: [['claude', 'plugin', 'marketplace', 'add', '/x', '--scope', 'user']],
      },
    });
    const cap = ioFor(home);
    const code = await runSetupCommand(
      { roots: rootsFor(home), args: ['plugins', 'install', 'tokeneconomizer', '--agent', 'claude-code', '--yes'], json: false, client },
      cap.io,
    );
    assert.equal(code, 1);
    assert.match(cap.out.join(''), /network unreachable/);
  });
});

test('plugins install without --agent is a usage error before dialling', async () => {
  await withTempHome(async (home) => {
    const { client, calls } = routedClient({});
    const cap = ioFor(home);
    const code = await runSetupCommand(
      { roots: rootsFor(home), args: ['plugins', 'install', 'tokeneconomizer', '--yes'], json: false, client },
      cap.io,
    );
    assert.equal(code, EXIT_USAGE);
    assert.match(cap.err.join(''), /--agent/);
    assert.equal(calls.length, 0);
  });
});

test('setup plugins without a controller reports unreachable (exit 4)', async () => {
  await withTempHome(async (home) => {
    const cap = ioFor(home);
    const code = await runSetupCommand({ roots: rootsFor(home), args: ['plugins'], json: false }, cap.io);
    assert.equal(code, EXIT_UNREACHABLE, cap.err.join(''));
  });
});

test('ORC-10: setup accounts turns signed-in agent CLIs into accounts only after confirmation', async () => {
  const calls: string[] = [];
  const client = {
    request: async <T>(method: string, path: string, body?: unknown) => {
      calls.push(`${method} ${path} ${JSON.stringify(body ?? {})}`);
      if (path === '/v1/setup/discovery') {
        return { ok: true as const, value: { scannedAt: '', agents: [
          { id: 'claude-code', name: 'Claude Code', installed: true, path: null, version: '2', signedIn: true, models: [] },
          { id: 'codex', name: 'Codex', installed: true, path: null, version: '1', signedIn: true, models: [] },
          { id: 'grok', name: 'Grok', installed: true, path: null, version: '1', signedIn: null, models: [] },
        ] } as T };
      }
      if (path.startsWith('/v1/accounts?')) return { ok: true as const, value: { rows: [{ id: 'codex' }] } as T };
      return { ok: true as const, value: {} as T };
    },
  };
  const mk = (answer: string) => ({ stdout: () => {}, stderr: () => {}, cwd: '/', env: {}, prompt: async () => answer });
  assert.equal(await runSetupCommand({ roots: {} as DataRoots, args: ['accounts'], json: false, client } as never, mk('n') as never), EXIT_USAGE);
  assert.ok(!calls.some((c) => c.startsWith('POST /v1/accounts ')), 'nothing created without confirmation');
  assert.equal(await runSetupCommand({ roots: {} as DataRoots, args: ['accounts', '--yes'], json: false, client } as never, mk('') as never), EXIT_OK);
  const created = calls.filter((c) => c.startsWith('POST /v1/accounts '));
  assert.deepEqual(created, ['POST /v1/accounts {"id":"claude-code","provider":"claude"}'], 'only the signed-in agent without an account');
});

test('ORC-10: setup accounts reports a failed sign-in instead of "signed in"', async () => {
  const client = {
    request: async (method: string, path: string) => {
      if (path === '/v1/setup/discovery') return { ok: true, value: { scannedAt: '', agents: [{ id: 'codex', name: 'Codex', installed: true, path: null, version: '1', signedIn: true, models: [] }] } };
      if (method === 'POST' && path.endsWith('/commands')) return { ok: false, message: 'sign-in refused', exitCode: 7 };
      return { ok: true, value: { rows: [] } };
    },
  };
  let out = '';
  let err = '';
  const io = { stdout: (s: string) => { out += s; }, stderr: (s: string) => { err += s; }, cwd: '/', env: {}, prompt: async () => 'y' };
  assert.equal(await runSetupCommand({ roots: {} as DataRoots, args: ['accounts', '--yes'], json: false, client } as never, io as never), 7);
  assert.match(err, /sign-in failed: sign-in refused/);
  assert.doesNotMatch(out, /signed in/);
});
