import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { CommandResult, CommandRunner, DiscoveryOptions } from './types.ts';
import { createDiscoveryService, createLoopbackHttpProbe, KNOWN_ENV_KEYS } from './index.ts';

// M9-03 (ADR-041 decision 5): discovery is local and read-only. These tests
// inject the command runner and point the HTTP probe at in-test loopback
// fake servers — no real CLI is spawned and nothing leaves loopback.

const HOME = '/home/tester';

interface FakeHttp {
  server: Server;
  port: number;
  hits: string[];
  close(): Promise<void>;
}

async function startFake(handler: (url: string, res: import('node:http').ServerResponse) => void): Promise<FakeHttp> {
  const hits: string[] = [];
  const server = createServer((req, res) => {
    hits.push(req.url ?? '');
    handler(req.url ?? '', res);
  });
  await new Promise<void>((resolve) => { server.listen(0, '127.0.0.1', resolve); });
  const port = (server.address() as AddressInfo).port;
  return {
    server,
    port,
    hits,
    close: () => new Promise<void>((resolve) => { server.close(() => resolve()); server.closeAllConnections?.(); }),
  };
}

function json(res: import('node:http').ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(JSON.stringify(body));
}

/** A runner backed by a scripted table: key `${command} ${args.join(' ')}`. */
function scriptedRunner(table: Record<string, CommandResult | null>): { runner: CommandRunner; calls: string[] } {
  const calls: string[] = [];
  const runner: CommandRunner = {
    async run(command, args) {
      const key = `${command} ${args.join(' ')}`;
      calls.push(key);
      return table[key] ?? (command === 'which' || command === 'where.exe' ? null : null);
    },
  };
  return { runner, calls };
}

const ok = (stdout: string): CommandResult => ({ code: 0, stdout, stderr: '' });

function makeService(over: Partial<DiscoveryOptions> & { runner: CommandRunner }): ReturnType<typeof createDiscoveryService> {
  return createDiscoveryService({
    commandRunner: over.runner,
    ...(over.httpProbe ? { httpProbe: over.httpProbe } : {}),
    ...(over.readFile ? { readFile: over.readFile } : {}),
    ...(over.isSymlinkRecognized ? { isSymlinkRecognized: over.isSymlinkRecognized } : {}),
    ...(over.knownCloneDirs ? { knownCloneDirs: over.knownCloneDirs } : {}),
    env: over.env ?? {},
    homeDir: over.homeDir ?? HOME,
    fileExists: over.fileExists ?? (() => false),
    device: over.device ?? (() => ({ cpuCores: 8, memoryGb: 16, gpu: null, recommendedWorkers: 2 })),
    ports: over.ports ?? { omniroute: 20128, magpie: 3425, ollama: 11434, lmstudio: 1234 },
    now: over.now ?? (() => 1_700_000_000_000),
  });
}

test('installed agent reports ~-rendered path, version, and lists OpenCode models', async () => {
  const { runner, calls } = scriptedRunner({
    'which opencode': ok(`${HOME}/.opencode/bin/opencode\n`),
    'opencode --version': ok('1.2.3\n'),
    'opencode models': ok('openai/gpt-5\nanthropic/claude-sonnet\n\n'),
    'which claude': null,
  });
  const svc = makeService({ runner });
  const report = await svc.scan(false);
  const agent = report.agents.find((a) => a.id === 'opencode');
  assert.ok(agent);
  assert.equal(agent.installed, true);
  assert.equal(agent.path, '~/.opencode/bin/opencode');
  assert.equal(agent.version, '1.2.3');
  assert.deepEqual(agent.models, ['openai/gpt-5', 'anthropic/claude-sonnet']);
  assert.equal(agent.signedIn, null, 'no auth artifact => signedIn unknown, never guessed');
  assert.ok(calls.some((c) => c === 'opencode models'), 'opencode models probed via argv array');
  assert.ok(!calls.some((c) => c.includes('shell') || c.includes('-c ')), 'no shell invocation');
});

test('grok on PATH is reported as grok with its version; sign-in stays unknown', async () => {
  const { runner } = scriptedRunner({
    'which grok': ok(`${HOME}/.local/bin/grok\n`),
    'grok --version': ok('grok 1.0.0\n'),
  });
  const report = await makeService({ runner }).scan(false);
  const grok = report.agents.find((a) => a.id === 'grok');
  assert.ok(grok);
  assert.equal(grok.installed, true);
  assert.equal(grok.version, 'grok 1.0.0');
  assert.equal(grok.signedIn, null);
  assert.equal(grok.plugins, undefined);
});

test('absent agents report not installed with null path and version', async () => {
  const { runner } = scriptedRunner({});
  const svc = makeService({ runner });
  const report = await svc.scan(false);
  assert.equal(report.agents.length, 7);
  for (const agent of report.agents) {
    assert.equal(agent.installed, false, agent.id);
    assert.equal(agent.path, null, agent.id);
    assert.equal(agent.version, null, agent.id);
    assert.deepEqual(agent.models, [], agent.id);
  }
});

test('signedIn is true only when an auth artifact exists (existence only)', async () => {
  const { runner } = scriptedRunner({
    'which claude': ok(`${HOME}/.local/bin/claude\n`),
    'claude --version': ok('2.0.0\n'),
  });
  const checked: string[] = [];
  const svc = makeService({
    runner,
    fileExists: (p) => { checked.push(p); return p === `${HOME}/.claude.json`; },
  });
  const report = await svc.scan(false);
  const claude = report.agents.find((a) => a.id === 'claude-code');
  assert.ok(claude);
  assert.equal(claude.signedIn, true);
  assert.ok(checked.length > 0, 'the artifact path was probed');
  assert.ok(!JSON.stringify(report).includes('credentials'), 'no credential content anywhere');
});

test('loopback fakes: Ollama tags and gateway models are read with sizes', async () => {
  const ollama = await startFake((_url, res) => json(res, 200, {
    models: [
      { name: 'llama3.1:8b', size: 4_900_000_000 },
      { name: 'qwen2.5:7b' },
    ],
  }));
  const omni = await startFake((_url, res) => json(res, 200, {
    data: [{ id: 'omni/auto' }, { id: 'omni/fast' }],
  }));
  try {
    const { runner } = scriptedRunner({});
    const svc = makeService({
      runner,
      ports: { omniroute: omni.port, magpie: 3425, ollama: ollama.port, lmstudio: 1234 },
    });
    const report = await svc.scan(false);
    const oll = report.localServers.find((s) => s.id === 'ollama');
    assert.ok(oll);
    assert.equal(oll.reachable, true);
    assert.equal(oll.url, `http://127.0.0.1:${ollama.port}`);
    assert.deepEqual(oll.models[0], { id: 'llama3.1:8b', sizeGb: 4.9 });
    assert.deepEqual(oll.models[1], { id: 'qwen2.5:7b', sizeGb: null });
    const gw = report.gateways.find((g) => g.id === 'omniroute');
    assert.ok(gw);
    assert.equal(gw.reachable, true);
    assert.deepEqual(gw.models, ['omni/auto', 'omni/fast']);
    const magpie = report.gateways.find((g) => g.id === 'magpie');
    assert.equal(magpie?.reachable, false, 'nothing listening on the Magpie port');
    assert.deepEqual(magpie?.models, []);
    assert.ok(ollama.hits.includes('/api/tags'));
    assert.ok(omni.hits.includes('/v1/models'));
  } finally {
    await ollama.close();
    await omni.close();
  }
});

test('unreachable and slow servers are marked unreachable without stalling', async () => {
  const slow = await startFake((_url, res) => {
    // Never respond within the probe timeout; answer late so the socket closes cleanly.
    const t = setTimeout(() => { try { json(res, 200, { data: [] }); } catch { /* socket gone */ } }, 5_000);
    t.unref?.();
  });
  try {
    const { runner } = scriptedRunner({});
    const svc = makeService({
      runner,
      ports: { omniroute: slow.port, magpie: 3425, ollama: 11434, lmstudio: 1234 },
    });
    const started = Date.now();
    const report = await svc.scan(false);
    assert.ok(Date.now() - started < 4_000, 'slow server did not stall discovery');
    const gw = report.gateways.find((g) => g.id === 'omniroute');
    assert.equal(gw?.reachable, false);
    assert.deepEqual(gw?.models, []);
  } finally {
    await slow.close();
  }
});

test('env keys report names only — values never appear in the serialized report', async () => {
  const { runner } = scriptedRunner({});
  const svc = makeService({
    runner,
    env: {
      OPENAI_API_KEY: 'sk-live-super-secret-value',
      ANTHROPIC_API_KEY: 'sk-ant-another-secret',
      GEMINI_API_KEY: '',
      UNRELATED_TOKEN: 'whatever',
    },
  });
  const report = await svc.scan(false);
  assert.deepEqual(report.envKeys, [
    { variable: 'OPENAI_API_KEY', provider: 'openai' },
    { variable: 'ANTHROPIC_API_KEY', provider: 'anthropic' },
  ]);
  const serialized = JSON.stringify(report);
  assert.ok(!serialized.includes('sk-live-super-secret-value'), 'env value leaked');
  assert.ok(!serialized.includes('sk-ant-another-secret'), 'env value leaked');
  assert.ok(!serialized.includes('UNRELATED_TOKEN'), 'unknown variable named');
  assert.ok(KNOWN_ENV_KEYS.some((k) => k.variable === 'OPENROUTER_API_KEY'));
});

test('device summary comes from the injected device callback', async () => {
  const { runner } = scriptedRunner({});
  const svc = makeService({
    runner,
    device: () => ({ cpuCores: 12, memoryGb: 31.5, gpu: 'NVIDIA RTX 4070', recommendedWorkers: 3 }),
  });
  const report = await svc.scan(false);
  assert.deepEqual(report.device, { cpuCores: 12, memoryGb: 31.5, gpu: 'NVIDIA RTX 4070', recommendedWorkers: 3 });
  assert.equal(report.scannedAt, new Date(1_700_000_000_000).toISOString());
});

test('scan(false) caches; scan(true) rescans; concurrent scans coalesce', async () => {
  const { runner, calls } = scriptedRunner({ 'which opencode': ok(`${HOME}/bin/opencode\n`), 'opencode --version': ok('1.0.0\n') });
  let tick = 1_700_000_000_000;
  const svc = makeService({ runner, now: () => (tick += 1000) });
  const [a, b] = await Promise.all([svc.scan(false), svc.scan(false)]);
  assert.equal(a.scannedAt, b.scannedAt, 'coalesced scans share one report');
  const callsAfterFirst = calls.length;
  const again = await svc.scan(false);
  assert.equal(again.scannedAt, a.scannedAt, 'cached report reused');
  assert.equal(calls.length, callsAfterFirst, 'no new probes for the cached read');
  const fresh = await svc.scan(true);
  assert.notEqual(fresh.scannedAt, a.scannedAt, 'refresh rescans');
  assert.ok(calls.length > callsAfterFirst, 'refresh probed again');
  assert.equal(svc.cached()?.scannedAt, fresh.scannedAt);
});

// CORRECTION 1: gateways/local servers are ALSO discovered from the providers
// OpenCode is configured with (its config names the serving ports — e.g. an
// OmniRoute install on 127.0.0.1:8080, not the documented 20128). Only the
// provider id/name and options.baseURL are read; apiKey/headers never reach
// the report, and non-loopback baseURLs are never probed.
test('config-discovered gateway endpoint wins over the configured port (JSONC, secrets dropped)', async () => {
  const omni = await startFake((_url, res) => json(res, 200, { data: [{ id: 'omni/auto' }] }));
  const secretToken = 'sk-fixture-secret-should-never-appear';
  const secretHeader = 'X-Custom-Secret-Header-Value';
  const configPath = `${HOME}/.config/opencode/opencode.jsonc`;
  const text = `{
    // fixture comment
    "provider": {
      "omniroute": {
        "name": "My OmniRoute gateway",
        "options": {
          "baseURL": "http://127.0.0.1:${omni.port}/v1",
          "apiKey": "${secretToken}",
          "headers": { "Authorization": "Bearer ${secretToken}", "X-Custom": "${secretHeader}" }
        }
      },
      "openai": { "options": { "apiKey": "OPENAI-SECRET-SHOULD-NOT-APPEAR" } }
    }
  }`;
  const probedUrls: string[] = [];
  const probe = {
    async getJson(url: string) {
      probedUrls.push(url);
      return createLoopbackHttpProbe().getJson(url, { timeoutMs: 1_500 });
    },
  };
  try {
    const { runner } = scriptedRunner({});
    const svc = makeService({
      runner,
      httpProbe: probe,
      env: { XDG_CONFIG_HOME: `${HOME}/.config` },
      fileExists: (p) => p === configPath,
      readFile: (p) => (p === configPath ? text : null),
      ports: { omniroute: 20128, magpie: 3425, ollama: 11434, lmstudio: 1234 },
    });
    const report = await svc.scan(false);
    const gw = report.gateways.find((g) => g.id === 'omniroute');
    assert.ok(gw);
    assert.equal(gw.reachable, true, 'config-discovered endpoint answered');
    assert.equal(gw.url, `http://127.0.0.1:${omni.port}`, 'report url is the discovered one (port + no /v1 suffix)');
    assert.deepEqual(gw.models, ['omni/auto']);
    assert.ok(omni.hits.includes('/v1/models'), 'probed /v1/models on the discovered port');
    assert.ok(!probedUrls.some((u) => u.includes(':20128')), 'configured port must not be probed after a config hit');
    const serialized = JSON.stringify(report);
    for (const leak of [secretToken, secretHeader, 'OPENAI-SECRET-SHOULD-NOT-APPEAR', 'apiKey', 'Authorization']) {
      assert.ok(!serialized.includes(leak), `config secret leaked into the report: ${leak}`);
    }
  } finally {
    await omni.close();
  }
});

test('non-loopback OpenCode baseURL is never probed; configured port still used', async () => {
  const configPath = `${HOME}/.config/opencode/opencode.json`;
  const text = JSON.stringify({
    provider: {
      omniroute: { options: { baseURL: 'https://gateway.example.com:9999/v1', apiKey: 'REMOTE-SECRET' } },
    },
  });
  // A known-refused port stands in for the configured port (the real default
  // may be occupied on a developer machine).
  const dead = await startFake((_url, res) => json(res, 200, {}));
  const configuredPort = dead.port;
  await dead.close();
  const probedUrls: string[] = [];
  const probe = {
    async getJson(url: string) {
      probedUrls.push(url);
      return createLoopbackHttpProbe().getJson(url, { timeoutMs: 1_500 });
    },
  };
  const { runner } = scriptedRunner({});
  const svc = makeService({
    runner,
    httpProbe: probe,
    fileExists: (p) => p === configPath,
    readFile: (p) => (p === configPath ? text : null),
    ports: { omniroute: configuredPort, magpie: 3425, ollama: 11434, lmstudio: 1234 },
  });
  const report = await svc.scan(false);
  assert.ok(!probedUrls.some((u) => u.includes('gateway.example.com')), 'non-loopback baseURL was probed');
  assert.ok(probedUrls.some((u) => u === `http://127.0.0.1:${configuredPort}/v1/models`), 'configured port fallback probed');
  const gw = report.gateways.find((g) => g.id === 'omniroute');
  assert.equal(gw?.reachable, false);
  assert.equal(gw?.url, null);
  assert.ok(!JSON.stringify(report).includes('REMOTE-SECRET'));
});

test('loopback OpenCode baseURL on an Ollama port maps to the ollama server; localhost normalizes', async () => {
  const ollama = await startFake((_url, res) => json(res, 200, {
    models: [{ name: 'llama3.1:8b', size: 4_900_000_000 }],
  }));
  const configPath = `${HOME}/.config/opencode/opencode.jsonc`;
  const text = `{
    "provider": {
      "local-llama": {
        "name": "Ollama (local)",
        "options": { "baseURL": "http://localhost:${ollama.port}/api" }
      }
    }
  }`;
  try {
    const { runner } = scriptedRunner({});
    const svc = makeService({
      runner,
      fileExists: (p) => p === configPath,
      readFile: (p) => (p === configPath ? text : null),
      // The fake stands in for the real Ollama install at its configured port.
      ports: { omniroute: 20128, magpie: 3425, ollama: ollama.port, lmstudio: 1234 },
    });
    const report = await svc.scan(false);
    const srv = report.localServers.find((s) => s.id === 'ollama');
    assert.ok(srv);
    assert.equal(srv.reachable, true);
    assert.equal(srv.url, `http://127.0.0.1:${ollama.port}`, 'localhost normalized to 127.0.0.1, /api stripped');
    assert.deepEqual(srv.models, [{ id: 'llama3.1:8b', sizeGb: 4.9 }]);
  } finally {
    await ollama.close();
  }
});

test('configured OpenCode endpoint still falls back when the discovered one is dead', async () => {
  const omni = await startFake((_url, res) => json(res, 200, { data: [{ id: 'omni/auto' }] }));
  // Find a refused loopback port for the "dead" config endpoint.
  const dead = await startFake((_url, res) => json(res, 200, {}));
  const deadPort = dead.port;
  await dead.close();
  const configPath = `${HOME}/.config/opencode/opencode.jsonc`;
  const text = JSON.stringify({
    provider: { omniroute: { options: { baseURL: `http://127.0.0.1:${deadPort}/v1` } } },
  });
  try {
    const { runner } = scriptedRunner({});
    const svc = makeService({
      runner,
      fileExists: (p) => p === configPath,
      readFile: (p) => (p === configPath ? text : null),
      ports: { omniroute: omni.port, magpie: 3425, ollama: 11434, lmstudio: 1234 },
    });
    const report = await svc.scan(false);
    const gw = report.gateways.find((g) => g.id === 'omniroute');
    assert.ok(gw);
    assert.equal(gw.reachable, true, 'fell back to the configured port endpoint');
    assert.equal(gw.url, `http://127.0.0.1:${omni.port}`);
  } finally {
    await omni.close();
  }
});

// CORRECTION 2: any HTTP answer means reachable. A 401 from the discovered
// OpenCode endpoint (the 8080 case) is reachable + authRequired, not
// "unreachable"; refused/timeout remain unreachable.
test('401 from the config-discovered OmniRoute endpoint is reachable with authRequired', async () => {
  const omni = await startFake((_url, res) => json(res, 401, { error: 'AUTH-SECRET-SHOULD-NOT-APPEAR' }));
  const configPath = `${HOME}/.config/opencode/opencode.jsonc`;
  const text = JSON.stringify({
    provider: {
      omniroute: { options: { baseURL: `http://127.0.0.1:${omni.port}/v1`, apiKey: 'CONFIG-SECRET' } },
    },
  });
  try {
    const { runner } = scriptedRunner({});
    const svc = makeService({
      runner,
      fileExists: (p) => p === configPath,
      readFile: (p) => (p === configPath ? text : null),
      ports: { omniroute: 20128, magpie: 3425, ollama: 11434, lmstudio: 1234 },
    });
    const report = await svc.scan(false);
    const gw = report.gateways.find((g) => g.id === 'omniroute');
    assert.ok(gw);
    assert.equal(gw.reachable, true, 'an answering gateway is reachable even without a key');
    assert.equal(gw.authRequired, true);
    assert.equal(gw.url, `http://127.0.0.1:${omni.port}`, 'the discovered endpoint is probed and reported');
    assert.deepEqual(gw.models, []);
    assert.ok(omni.hits.includes('/v1/models'));
    const serialized = JSON.stringify(report);
    assert.ok(!serialized.includes('AUTH-SECRET-SHOULD-NOT-APPEAR'));
    assert.ok(!serialized.includes('CONFIG-SECRET'));
  } finally {
    await omni.close();
  }
});

// M10-01 (ADR-042): per-agent plugin detection — Claude via
// `plugin list --json`, Codex via JSON when supported, OpenCode via its
// plugins folder file. Each probe failure degrades to `installed: null`
// without breaking the scan; order is tokeneconomizer then egm.
test('claude plugin list --json reports both plugins with enabled and version', async () => {
  const { runner, calls } = scriptedRunner({
    'which claude': ok(`${HOME}/.local/bin/claude\n`),
    'claude --version': ok('2.0.0\n'),
    'claude plugin list --json': ok(JSON.stringify([
      { id: 'other@market', version: '1.0.0', enabled: true },
      { id: 'egm@egm', version: '0.2.0', enabled: true },
      { id: 'tokeneconomizer@tokeneconomizer', version: '0.1.0', enabled: false },
    ])),
  });
  const svc = makeService({ runner });
  const report = await svc.scan(false);
  const claude = report.agents.find((a) => a.id === 'claude-code');
  assert.ok(claude);
  assert.deepEqual(claude.plugins, [
    { id: 'tokeneconomizer', installed: true, enabled: false, version: '0.1.0' },
    { id: 'egm', installed: true, enabled: true, version: '0.2.0' },
  ]);
  assert.ok(calls.some((c) => c === 'claude plugin list --json'), 'probed via argv array');
  assert.ok(!calls.some((c) => c.includes('shell') || c.includes('-c ')), 'no shell invocation');
});

test('claude plugin probe failures degrade to null entries, scan intact', async () => {
  for (const bad of [null, { code: 1, stdout: '', stderr: 'boom' }, ok('not json'), ok('{"not":"an array"}')]) {
    const { runner } = scriptedRunner({
      'which claude': ok(`${HOME}/.local/bin/claude\n`),
      'claude --version': ok('2.0.0\n'),
      'claude plugin list --json': bad as CommandResult | null,
    });
    const svc = makeService({ runner });
    const report = await svc.scan(false);
    const claude = report.agents.find((a) => a.id === 'claude-code');
    assert.ok(claude);
    assert.equal(claude.installed, true, 'agent still installed');
    assert.equal(report.agents.length, 7);
    for (const p of claude.plugins ?? []) {
      assert.equal(p.installed, null, `${p.id} unknown, never guessed`);
      assert.equal(p.enabled, null);
      assert.equal(p.version, null);
    }
  }
});

test('claude plugins absent from the list report installed:false', async () => {
  const { runner } = scriptedRunner({
    'which claude': ok(`${HOME}/.local/bin/claude\n`),
    'claude --version': ok('2.0.0\n'),
    'claude plugin list --json': ok('[]'),
  });
  const svc = makeService({ runner });
  const report = await svc.scan(false);
  const claude = report.agents.find((a) => a.id === 'claude-code');
  assert.deepEqual(claude?.plugins, [
    { id: 'tokeneconomizer', installed: false, enabled: null, version: null },
    { id: 'egm', installed: false, enabled: null, version: null },
  ]);
});

test('codex plugin list --json maps pluginId entries; unsupported degrades to null', async () => {
  const supported = scriptedRunner({
    'which codex': ok(`${HOME}/.local/bin/codex\n`),
    'codex --version': ok('0.50.0\n'),
    'codex plugin list --json': ok(JSON.stringify({
      installed: [
        { pluginId: 'documents@openai-primary-runtime', name: 'documents', version: '1.0.0', installed: true, enabled: true },
        { pluginId: 'egm@egm', name: 'egm', version: '0.2.0', installed: true, enabled: true },
      ],
    })),
  });
  let svc = makeService({ runner: supported.runner });
  let report = await svc.scan(false);
  const codex = report.agents.find((a) => a.id === 'codex');
  assert.deepEqual(codex?.plugins, [
    { id: 'tokeneconomizer', installed: false, enabled: null, version: null },
    { id: 'egm', installed: true, enabled: true, version: '0.2.0' },
  ]);
  assert.ok(supported.calls.some((c) => c === 'codex plugin list --json'));

  const unsupported = scriptedRunner({
    'which codex': ok(`${HOME}/.local/bin/codex\n`),
    'codex --version': ok('0.50.0\n'),
    'codex plugin list --json': { code: 2, stdout: 'error: unexpected argument', stderr: '' },
  });
  svc = makeService({ runner: unsupported.runner });
  report = await svc.scan(false);
  const codex2 = report.agents.find((a) => a.id === 'codex');
  for (const p of codex2?.plugins ?? []) assert.equal(p.installed, null, `${p.id} null when --json unsupported`);
});

test('claude plugin list from an unknown marketplace is a look-alike, not counted (D-N3)', async () => {
  const { runner } = scriptedRunner({
    'which claude': ok(`${HOME}/.local/bin/claude\n`),
    'claude --version': ok('2.0.0\n'),
    'claude plugin list --json': ok(JSON.stringify([
      { id: 'egm@someone-else', version: '9.9.9', enabled: true },
      { id: 'tokeneconomizer@fork', version: '0.0.1', enabled: true },
    ])),
  });
  const svc = makeService({ runner });
  const report = await svc.scan(false);
  const claude = report.agents.find((a) => a.id === 'claude-code');
  assert.deepEqual(claude?.plugins, [
    { id: 'tokeneconomizer', installed: false, enabled: null, version: null, lookAlike: true },
    { id: 'egm', installed: false, enabled: null, version: null, lookAlike: true },
  ]);
});

test('claude plugin list from a pinned local clone source counts as the real plugin (D-N3)', async () => {
  const cloneDir = `${HOME}/.local/share/devweft/agent-plugins/egm`;
  const { runner } = scriptedRunner({
    'which claude': ok(`${HOME}/.local/bin/claude\n`),
    'claude --version': ok('2.0.0\n'),
    'claude plugin list --json': ok(JSON.stringify([
      { id: 'egm@local', version: '0.2.0', enabled: true, source: cloneDir },
    ])),
  });
  const svc = makeService({ runner, knownCloneDirs: [cloneDir] });
  const report = await svc.scan(false);
  const claude = report.agents.find((a) => a.id === 'claude-code');
  const egm = claude?.plugins?.find((p) => p.id === 'egm');
  assert.equal(egm?.installed, true, 'pinned clone source counts');
  assert.equal(egm?.lookAlike, undefined);
});

test('codex pluginId from an unknown marketplace is a look-alike, not counted (D-N3)', async () => {
  const { runner } = scriptedRunner({
    'which codex': ok(`${HOME}/.local/bin/codex\n`),
    'codex --version': ok('0.50.0\n'),
    'codex plugin list --json': ok(JSON.stringify({
      installed: [
        { pluginId: 'egm@someone-else', name: 'egm', version: '9.9.9', installed: true, enabled: true },
      ],
    })),
  });
  const svc = makeService({ runner });
  const report = await svc.scan(false);
  const codex = report.agents.find((a) => a.id === 'codex');
  const egm = codex?.plugins?.find((p) => p.id === 'egm');
  assert.equal(egm?.installed, false, 'look-alike never counts as installed');
  assert.equal(egm?.lookAlike, true);
});

test('opencode tokeneconomizer.ts presence maps to installed; egm stays null', async () => {
  const tePath = `${HOME}/.config/opencode/plugins/tokeneconomizer.ts`;
  const present = scriptedRunner({
    'which opencode': ok(`${HOME}/.opencode/bin/opencode\n`),
    'opencode --version': ok('1.0.0\n'),
    'opencode models': ok('openai/gpt-5\n'),
  });
  let svc = makeService({ runner: present.runner, fileExists: (p) => p === tePath });
  let report = await svc.scan(false);
  let oc = report.agents.find((a) => a.id === 'opencode');
  assert.deepEqual(oc?.plugins, [
    { id: 'tokeneconomizer', installed: true, enabled: null, version: null },
    { id: 'egm', installed: null, enabled: null, version: null },
  ]);

  svc = makeService({ runner: present.runner, fileExists: () => false });
  report = await svc.scan(false);
  oc = report.agents.find((a) => a.id === 'opencode');
  assert.deepEqual(oc?.plugins, [
    { id: 'tokeneconomizer', installed: false, enabled: null, version: null },
    { id: 'egm', installed: null, enabled: null, version: null },
  ]);
});

test('plugins field is absent for uninstalled agents and unchecked agents', async () => {
  const { runner } = scriptedRunner({
    'which gemini': ok(`${HOME}/.local/bin/gemini\n`),
    'gemini --version': ok('0.5.0\n'),
  });
  const svc = makeService({ runner });
  const report = await svc.scan(false);
  for (const agent of report.agents) {
    if (agent.id === 'gemini-cli') assert.equal(agent.plugins, undefined, 'gemini-cli is not plugin-checked');
    else assert.equal(agent.plugins, undefined, `${agent.id} absent when the binary did not resolve or agent unchecked`);
  }
});

test('403 marks reachable with authRequired; refused and slow endpoints remain unreachable', async () => {
  const forbidden = await startFake((_url, res) => json(res, 403, { error: 'no' }));
  const slowOllama = await startFake((_url, res) => {
    const timer = setTimeout(() => { try { json(res, 200, { models: [] }); } catch { /* socket gone */ } }, 5_000);
    timer.unref?.();
  });
  // A refused endpoint: bind, learn the port, close.
  const dead = await startFake((_url, res) => json(res, 200, {}));
  const deadPort = dead.port;
  await dead.close();
  try {
    const { runner } = scriptedRunner({});
    const svc = makeService({
      runner,
      ports: { omniroute: forbidden.port, magpie: deadPort, ollama: slowOllama.port, lmstudio: 1234 },
    });
    const started = Date.now();
    const report = await svc.scan(false);
    assert.ok(Date.now() - started < 4_000, 'auth/timeout probes stayed bounded');
    const omniroute = report.gateways.find((g) => g.id === 'omniroute');
    assert.equal(omniroute?.reachable, true);
    assert.equal(omniroute?.authRequired, true);
    assert.equal(omniroute?.url, `http://127.0.0.1:${forbidden.port}`);
    const magpie = report.gateways.find((g) => g.id === 'magpie');
    assert.equal(magpie?.reachable, false, 'connection refused is unreachable');
    assert.equal(magpie?.authRequired, undefined);
    assert.equal(magpie?.url, null);
    const ollama = report.localServers.find((s) => s.id === 'ollama');
    assert.equal(ollama?.reachable, false, 'timeout is unreachable');
    assert.equal(ollama?.authRequired, undefined);
    assert.equal(ollama?.url, null);
  } finally {
    await forbidden.close();
    await slowOllama.close();
  }
});

test('ORC-09: agy is detected as Antigravity; a cursor-agent that is really Grok agent-host is not reported as Cursor', async () => {
  const { runner } = scriptedRunner({
    'which agy': ok('/home/u/.local/bin/agy\n'),
    'agy --version': ok('agy 1.2.3\n'),
    'which cursor-agent': ok('/home/u/.local/bin/cursor-agent\n'),
    'cursor-agent --version': ok('grok agent-host 0.9.1\n'),
  });
  const report = await makeService({ runner }).scan(false);
  const agy = report.agents.find((a) => a.id === 'antigravity');
  assert.equal(agy?.installed, true);
  assert.equal(agy?.version, 'agy 1.2.3');
  const cursor = report.agents.find((a) => a.id === 'cursor-agent');
  assert.equal(cursor?.installed, false, 'impostor binary is not Cursor');
  assert.equal(cursor?.version, null);
});
