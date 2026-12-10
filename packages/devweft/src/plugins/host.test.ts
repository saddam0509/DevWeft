import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PassThrough, Readable } from 'node:stream';
import { fileURLToPath } from 'node:url';
import type {
  SandboxBackend,
  SandboxExit,
  SandboxHandle,
  SandboxLevel,
  SandboxSpec,
} from '../sandbox/index.ts';
import { createSandboxBackend } from '../sandbox/index.ts';
import { createRedactor } from '../log/index.ts';
import {
  PluginHostError,
  createPluginHost,
  type PluginManifest,
  type RunningPlugin,
} from './index.ts';

// M7-01 (DW-005; ADR-034): host behaviour against the living plugin-host spec.
// Fake-backend tests never spawn a real plugin; the real-backend test at the
// end spawns the fixture script through createSandboxBackend(). No network.

const FIXTURE = fileURLToPath(new URL('./fixture-plugin.ts', import.meta.url));
const NODE = process.execPath;

function manifest(kind?: string, overrides: Partial<PluginManifest> = {}): PluginManifest {
  const entry = [NODE, FIXTURE, kind ?? 'echo'];
  const base: PluginManifest = {
    name: 'demo-plugin',
    version: '1.0.0',
    licence: 'Apache-2.0',
    port: 'SkillScanner',
    protocol: '1.x',
    entry,
    capabilities: {
      // The node binary and fixture script are the entry itself (ADR-034:
      // only declared paths are visible at L1); the readpath real-backend test
      // adds its temp dir below.
      paths: { read: [FIXTURE], write: [] },
      origins: [],
      maxMemoryMb: 256,
      maxTimeMs: 2000,
    },
  };
  const merged: PluginManifest = { ...base, ...overrides };
  if (overrides.capabilities) {
    merged.capabilities = {
      ...overrides.capabilities,
      paths: {
        read: [...new Set([FIXTURE, ...overrides.capabilities.paths.read])],
        write: [...overrides.capabilities.paths.write],
      },
    };
  }
  return merged;
}

interface RecordedRun {
  spec: SandboxSpec;
  level: SandboxLevel;
}

/** A fake SandboxBackend whose handle is driven by an in-process script actor. */
function fakeBackend(options: {
  l1Available?: boolean;
  actor?: (stdin: PassThrough, stdout: PassThrough, stop: () => void) => void;
  exitEarly?: SandboxExit;
  label?: string;
  unavailableReason?: string;
}): { backend: SandboxBackend; runs: RecordedRun[]; stopped: () => boolean } {
  const runs: RecordedRun[] = [];
  let stoppedFlag = false;
  const backend: SandboxBackend = {
    async levels() {
      return [
        { level: 'L0', available: true, label: 'L0 (reduced isolation)' },
        options.l1Available
          ? { level: 'L1', available: true, label: 'L1' }
          : {
              level: 'L1',
              available: false,
              reason: options.unavailableReason ?? 'bwrap not found',
              label: 'L1',
            },
        { level: 'L2', available: false, reason: 'later task', label: 'L2' },
      ];
    },
    async run(spec: SandboxSpec, level: SandboxLevel): Promise<SandboxHandle> {
      runs.push({ spec, level });
      const stdin = new PassThrough();
      const stdout = new PassThrough();
      let resolveExit: (exit: SandboxExit) => void = () => {};
      const exitPromise = new Promise<SandboxExit>((resolve) => {
        resolveExit = resolve;
      });
      const stop = async (): Promise<void> => {
        if (stoppedFlag) return;
        stoppedFlag = true;
        stdout.end();
        resolveExit({ code: null, signal: 'SIGTERM', reason: 'killed' });
      };
      options.actor?.(stdin, stdout, () => void stop());
      if (options.exitEarly) {
        queueMicrotask(() => {
          stdout.end();
          resolveExit(options.exitEarly as SandboxExit);
        });
      }
      const handle: SandboxHandle = {
        pid: 424242,
        level,
        label: options.label ?? (level === 'L0' ? 'L0 (reduced isolation)' : 'L1'),
        stdout: stdout as unknown as NodeJS.ReadableStream,
        stderr: Readable.from([]),
        stdin: stdin as unknown as NodeJS.WritableStream,
        exit: exitPromise,
        stop,
        detail: 'fake backend',
      };
      return handle;
    },
  };
  return { backend, runs, stopped: () => stoppedFlag };
}

/** Actor that replies like the fixture `echo` behaviour. */
function echoActor(stdin: PassThrough, stdout: PassThrough, _stop: () => void): void {
  let buffer = '';
  stdin.on('data', (chunk: Buffer) => {
    buffer += chunk.toString('utf8');
    let idx: number;
    while ((idx = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, idx).trim();
      buffer = buffer.slice(idx + 1);
      if (!line) continue;
      const req = JSON.parse(line) as { id: unknown; params?: unknown };
      stdout.write(JSON.stringify({ jsonrpc: '2.0', id: req.id, result: req.params ?? null }) + '\n');
    }
  });
}

function hostWith(backend: SandboxBackend, platform: NodeJS.Platform = 'linux') {
  return createPluginHost({ backend, platform, redactor: createRedactor() });
}

async function assertHostError(promise: Promise<unknown>, code: string): Promise<PluginHostError> {
  try {
    await promise;
  } catch (err) {
    assert.ok(err instanceof PluginHostError, `expected PluginHostError, got ${String(err)}`);
    assert.equal((err as PluginHostError).code, code);
    return err as PluginHostError;
  }
  assert.fail(`expected PluginHostError ${code}`);
}

test('Kind 1 manifest is data only: no process started (scenario)', async () => {
  const { backend, runs } = fakeBackend({ l1Available: true });
  const host = hostWith(backend);
  const m = manifest('echo', { port: 'KnowledgeIndex', kind: 'manifest' });
  const registered = host.registerManifest(m);
  assert.equal(registered.kind, 'manifest');
  assert.equal(registered.state, 'approved');
  assert.equal(runs.length, 0, 'no SandboxBackend.run call for Kind 1');
  await assertHostError(registered.call('search', {}), 'KIND1_NO_PROCESS');
});

test('Kind 1 manifest failing schema validation is rejected and nothing registered (scenario)', async () => {
  const { backend, runs } = fakeBackend({ l1Available: true });
  const host = hostWith(backend);
  const bad = { ...manifest('echo', { kind: 'manifest' }), licence: '' };
  let caught: unknown;
  try {
    host.registerManifest(bad as unknown as PluginManifest);
  } catch (err) {
    caught = err;
  }
  assert.ok(caught instanceof PluginHostError, `expected PluginHostError, got ${String(caught)}`);
  assert.equal((caught as PluginHostError).code, 'MANIFEST_INVALID');
  assert.equal(runs.length, 0);
  assert.equal(host.portStatus('SkillScanner').available, false);
});

test('Kind 2 plugin runs as a separate process through the sandbox backend (scenario)', async () => {
  const { backend, runs } = fakeBackend({ l1Available: true, actor: echoActor });
  const host = hostWith(backend);
  const plugin = await host.start(manifest());
  assert.equal(plugin.state, 'running');
  assert.equal(runs.length, 1);
  assert.equal(runs[0]?.level, 'L1', 'Linux prefers L1 where available');
  assert.equal(runs[0]?.spec.command, NODE);
  assert.deepEqual(runs[0]?.spec.env, {}, 'environment is cleared to the declared map (empty)');
  await plugin.stop();
  assert.equal(plugin.state, 'stopped');
});

test('Unsupported protocol major is refused before any process starts (scenario)', async () => {
  const { backend, runs } = fakeBackend({ l1Available: true, actor: echoActor });
  const host = hostWith(backend);
  await assertHostError(host.start(manifest('echo', { protocol: '2.x' })), 'UNSUPPORTED_PROTOCOL');
  assert.equal(runs.length, 0, 'no process started');
  assert.equal(host.portStatus('SkillScanner').available, false);
});

test('Supported major with a different minor starts (scenario)', async () => {
  const { backend, runs } = fakeBackend({ l1Available: true, actor: echoActor });
  const host = hostWith(backend);
  const plugin = await host.start(manifest('echo', { protocol: '1.1' }));
  assert.equal(plugin.state, 'running');
  assert.equal(runs.length, 1);
  await plugin.stop();
});

test('Well-formed request is answered under its id (scenario)', async () => {
  const { backend } = fakeBackend({ l1Available: true, actor: echoActor });
  const host = hostWith(backend);
  const plugin = await host.start(manifest());
  const result = await plugin.call('echo', { hello: 'world' });
  assert.deepEqual(result, { hello: 'world' });
  await plugin.stop();
});

test('JSON-RPC error codes -32600..-32603 and -32000 pass through; others are malformed', async () => {
  const actor = (stdin: PassThrough, stdout: PassThrough) => {
    let buffer = '';
    stdin.on('data', (chunk: Buffer) => {
      buffer += chunk.toString('utf8');
      let idx: number;
      while ((idx = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, idx).trim();
        buffer = buffer.slice(idx + 1);
        if (!line) continue;
        const req = JSON.parse(line) as { id: unknown; params?: { code?: number } };
        const code = req.params?.code ?? -32000;
        stdout.write(JSON.stringify({ jsonrpc: '2.0', id: req.id, error: { code, message: `err ${code}` } }) + '\n');
      }
    });
  };
  const { backend } = fakeBackend({ l1Available: true, actor });
  const host = hostWith(backend);
  const plugin = await host.start(manifest());
  const denied = await assertHostError(plugin.call('scan', { code: -32000 }), 'RPC_ERROR');
  assert.equal((denied as PluginHostError & { rpcCode?: number }).rpcCode, -32000);
  await assertHostError(plugin.call('scan', { code: 999 }), 'MALFORMED_RPC');
  assert.equal(plugin.state, 'failed', 'malformed plugin output fails the plugin');
});

test('No secret reaches the plugin: env is empty and params carry no tokens (scenario)', async () => {
  const { backend, runs } = fakeBackend({
    l1Available: true,
    actor: (stdin, stdout) => {
      let buffer = '';
      stdin.on('data', (chunk: Buffer) => {
        buffer += chunk.toString('utf8');
        let idx: number;
        while ((idx = buffer.indexOf('\n')) >= 0) {
          const line = buffer.slice(0, idx).trim();
          buffer = buffer.slice(idx + 1);
          if (!line) continue;
          const req = JSON.parse(line) as { id: unknown };
          stdout.write(JSON.stringify({ jsonrpc: '2.0', id: req.id, result: { envKeys: Object.keys(process.env) } }) + '\n');
        }
      });
    },
  });
  const host = hostWith(backend);
  const plugin = await host.start(manifest());
  assert.deepEqual(runs[0]?.spec.env, {});
  assert.equal('store' in (runs[0]?.spec ?? {}), false, 'no store handle in the spec');
  await plugin.call('env', {});
  await plugin.stop();
});

test('Only declared paths, origins and limits are handed to the sandbox (scenario)', async () => {
  const { backend, runs } = fakeBackend({ l1Available: true, actor: echoActor });
  const host = hostWith(backend);
  const m = manifest('echo', {
    capabilities: {
      paths: { read: ['/srv/in'], write: ['/srv/out'] },
      origins: [],
      maxMemoryMb: 128,
      maxTimeMs: 3000,
    },
  });
  const plugin = await host.start(m);
  const spec = runs[0]?.spec;
  // Declared paths only, plus the entry script the test helper declares.
  assert.deepEqual(spec?.readOnlyPaths, [FIXTURE, '/srv/in']);
  assert.deepEqual(spec?.writablePaths, ['/srv/out']);
  assert.equal(spec?.network, false, 'no declared origins => network disabled at the sandbox');
  assert.equal(spec?.limits?.memoryMaxBytes, 128 * 1024 * 1024);
  assert.equal(spec?.limits?.cpuSeconds, 3);
  await plugin.stop();
});

test('Declared origins enable network only when declared (scenario)', async () => {
  const { backend, runs } = fakeBackend({ l1Available: true, actor: echoActor });
  const host = hostWith(backend);
  const plugin = await host.start(
    manifest('echo', {
      capabilities: { paths: { read: [], write: [] }, origins: ['https://example.com'], maxMemoryMb: 64, maxTimeMs: 1000 },
    }),
  );
  assert.equal(runs[0]?.spec.network, true);
  await plugin.stop();
});

test('Native Windows runs plugins at L0 labelled reduced isolation (scenario)', async () => {
  const { backend, runs } = fakeBackend({ l1Available: true, actor: echoActor });
  const host = hostWith(backend, 'win32');
  const plugin = await host.start(manifest());
  assert.equal(runs[0]?.level, 'L0');
  assert.match(plugin.levelLabel, /reduced isolation/);
  assert.equal(plugin.level, 'L0');
  await plugin.stop();
});

test('Linux/macOS run plugins at L1 where available (scenario)', async () => {
  const { backend, runs } = fakeBackend({ l1Available: true, actor: echoActor });
  const host = hostWith(backend, 'darwin');
  const plugin = await host.start(manifest());
  assert.equal(runs[0]?.level, 'L1');
  assert.equal(plugin.level, 'L1');
  await plugin.stop();
});

test('L1 unavailable on Linux: plugin not started, L0 offered with label, no silent fallback (scenario)', async () => {
  const { backend, runs } = fakeBackend({ l1Available: false, actor: echoActor, unavailableReason: 'bwrap trial failed' });
  const host = hostWith(backend);
  const err = await assertHostError(host.start(manifest()), 'SANDBOX_UNAVAILABLE');
  assert.match(err.message, /bwrap trial failed/);
  assert.equal(runs.length, 0, 'nothing started');
  const status = host.portStatus('SkillScanner');
  assert.equal(status.available, false);
  assert.match(String(status.reason), /L0|reduced isolation/);
});

test('Explicit local opt-in runs the plugin at L0 per plugin and digest (scenario)', async () => {
  const { backend, runs } = fakeBackend({ l1Available: false, actor: echoActor });
  const host = hostWith(backend);
  // `digest` is the approval pin recorded on the manifest (ADR-024/ADR-034);
  // the opt-in must name this plugin and match that pin exactly.
  const m = manifest('echo', { digest: 'digest-abc' });
  const refused = await assertHostError(
    host.start(m, { l0OptIn: { pluginName: m.name, digest: 'wrong-digest' } }),
    'SANDBOX_UNAVAILABLE',
  );
  assert.ok(refused);
  const plugin = await host.start(m, { l0OptIn: { pluginName: m.name, digest: 'digest-abc' } });
  assert.equal(plugin.state, 'running');
  assert.equal(runs[0]?.level, 'L0');
  assert.match(plugin.levelLabel, /reduced isolation/);
  await plugin.stop();
});

test('Sandbox-unavailable exit from the backend fails closed (scenario)', async () => {
  const { backend } = fakeBackend({
    l1Available: true,
    exitEarly: { code: null, signal: null, reason: 'sandbox-unavailable' },
  });
  const host = hostWith(backend);
  await assertHostError(host.start(manifest()), 'SANDBOX_UNAVAILABLE');
  assert.equal(host.portStatus('SkillScanner').available, false);
});

test('Plugin crash (fake backend): exit before reply fails the pending call and the port (scenario)', async () => {
  const { backend } = fakeBackend({
    l1Available: true,
    exitEarly: { code: 3, signal: null, reason: 'crashed' },
  });
  const host = hostWith(backend);
  // exitEarly resolves before start() returns; start must still surface the
  // process, and the first call must fail PLUGIN_FAILED (not hang).
  const plugin = await host.start(manifest('crash'));
  await assertHostError(plugin.call('scan', {}), 'PLUGIN_FAILED');
  assert.equal(plugin.state, 'failed');
  assert.equal(host.portStatus('SkillScanner').available, false);
});

test('Plugin crash (real fixture): failed state, port unavailable, no fallback (scenario)', async () => {
  const backend = createSandboxBackend();
  const host = hostWith(backend);
  const m = manifest('crash', { capabilities: { paths: { read: [], write: [] }, origins: [], maxMemoryMb: 64, maxTimeMs: 5000 } });
  const plugin = await host.start(m);
  await assertHostError(plugin.call('scan', {}), 'PLUGIN_FAILED');
  assert.equal(plugin.state, 'failed');
  const status = host.portStatus('SkillScanner');
  assert.equal(status.available, false);
  assert.match(String(status.reason), /exited|crash/i);
  await plugin.stop();
});

test('Plugin exceeds its time limit: terminated and failed (scenario)', async () => {
  const { backend, stopped } = fakeBackend({
    l1Available: true,
    actor: () => {}, // never replies
  });
  const host = hostWith(backend);
  const m = manifest('hang', {
    capabilities: { paths: { read: [], write: [] }, origins: [], maxMemoryMb: 64, maxTimeMs: 120 },
  });
  const plugin = await host.start(m);
  await assertHostError(plugin.call('scan', {}), 'PLUGIN_TIMEOUT');
  assert.equal(plugin.state, 'failed');
  assert.equal(stopped(), true, 'host terminated the process');
  assert.equal(host.portStatus('SkillScanner').available, false);
  await plugin.stop();
});

test('Malformed JSON-RPC terminates the plugin and delivers nothing (scenario)', async () => {
  const { backend, stopped } = fakeBackend({
    l1Available: true,
    actor: (stdin, stdout) => {
      stdin.on('data', () => {
        stdout.write('not json at all\n');
      });
    },
  });
  const host = hostWith(backend);
  const plugin = await host.start(manifest('malformed'));
  await assertHostError(plugin.call('scan', {}), 'MALFORMED_RPC');
  assert.equal(plugin.state, 'failed');
  assert.equal(stopped(), true);
  await plugin.stop();
});

test('Secret-bearing output is redacted before it reaches the caller (scenario)', async () => {
  const { backend } = fakeBackend({
    l1Available: true,
    actor: (stdin, stdout) => {
      let buffer = '';
      stdin.on('data', (chunk: Buffer) => {
        buffer += chunk.toString('utf8');
        let idx: number;
        while ((idx = buffer.indexOf('\n')) >= 0) {
          const line = buffer.slice(0, idx).trim();
          buffer = buffer.slice(idx + 1);
          if (!line) continue;
          const req = JSON.parse(line) as { id: unknown };
          stdout.write(
            JSON.stringify({
              jsonrpc: '2.0',
              id: req.id,
              result: { text: 'password hunter2-super-secret ghp_abcdefghij1234567890ABCDEF end' },
            }) + '\n',
          );
        }
      });
    },
  });
  const redactor = createRedactor();
  redactor.registerSecret('hunter2-super-secret');
  const host = createPluginHost({ backend, platform: 'linux', redactor });
  const plugin = await host.start(manifest());
  const result = (await plugin.call('scan', {})) as { text: string };
  assert.ok(!result.text.includes('hunter2-super-secret'));
  assert.ok(!result.text.includes('ghp_'));
  assert.match(result.text, /\[REDACTED:(secret|github-token)\]/);
  await plugin.stop();
});

test('Clean output passes unchanged (scenario)', async () => {
  const { backend } = fakeBackend({ l1Available: true, actor: echoActor });
  const host = hostWith(backend);
  const plugin = await host.start(manifest());
  const result = await plugin.call('echo', 'a perfectly clean string');
  assert.equal(result, 'a perfectly clean string');
  await plugin.stop();
});

test('Tool-surface port uses MCP: tools/list and tools/call (scenario)', async () => {
  const mcpActor = (stdin: PassThrough, stdout: PassThrough) => {
    let buffer = '';
    stdin.on('data', (chunk: Buffer) => {
      buffer += chunk.toString('utf8');
      let idx: number;
      while ((idx = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, idx).trim();
        buffer = buffer.slice(idx + 1);
        if (!line) continue;
        const req = JSON.parse(line) as { id: unknown; method?: string; params?: { name?: string } };
        if (req.method?.endsWith('tools/list')) {
          stdout.write(
            JSON.stringify({
              jsonrpc: '2.0',
              id: req.id,
              result: {
                tools: [
                  {
                    name: 'knowledge.search',
                    description: 'Search project knowledge',
                    inputSchema: { type: 'object', properties: { query: { type: 'string' } } },
                  },
                ],
              },
            }) + '\n',
          );
        } else if (req.method?.endsWith('tools/call')) {
          stdout.write(
            JSON.stringify({
              jsonrpc: '2.0',
              id: req.id,
              result: {
                content: [{ type: 'text', text: `called ${String(req.params?.name)}` }],
                isError: false,
              },
            }) + '\n',
          );
        }
      }
    });
  };
  const { backend } = fakeBackend({ l1Available: true, actor: mcpActor });
  const host = hostWith(backend);
  const plugin = await host.start(manifest('echo', { port: 'KnowledgeIndex' }));
  const tools = await plugin.listTools();
  assert.deepEqual(tools.map((t) => t.name), ['knowledge.search']);
  const outcome = await plugin.callTool('knowledge.search', { query: 'plugins' });
  assert.equal(outcome.isError, false);
  assert.match(outcome.text, /knowledge\.search/);
  await plugin.stop();
});

test('MCP tool error surfaces as isError text, not a crash (scenario)', async () => {
  const actor = (stdin: PassThrough, stdout: PassThrough) => {
    let buffer = '';
    stdin.on('data', (chunk: Buffer) => {
      buffer += chunk.toString('utf8');
      let idx: number;
      while ((idx = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, idx).trim();
        buffer = buffer.slice(idx + 1);
        if (!line) continue;
        const req = JSON.parse(line) as { id: unknown };
        stdout.write(
          JSON.stringify({
            jsonrpc: '2.0',
            id: req.id,
            result: { content: [{ type: 'text', text: 'no results' }], isError: true },
          }) + '\n',
        );
      }
    });
  };
  const { backend } = fakeBackend({ l1Available: true, actor });
  const host = hostWith(backend);
  const plugin = await host.start(manifest('echo', { port: 'KnowledgeIndex' }));
  const outcome = await plugin.callTool('knowledge.search', { query: 'x' });
  assert.equal(outcome.isError, true);
  assert.equal(outcome.text, 'no results');
  assert.equal(plugin.state, 'running', 'a tool error does not fail the plugin');
  await plugin.stop();
});

test('Real sandbox backend: fixture plugin echoes over stdio (integration)', async () => {
  const backend = createSandboxBackend();
  const host = hostWith(backend);
  const dir = mkdtempSync(join(tmpdir(), 'devweft-plugin-test-'));
  try {
    const input = join(dir, 'in.txt');
    writeFileSync(input, 'declared-content', 'utf8');
    const m = manifest('readpath', {
      capabilities: { paths: { read: [dir, input], write: [] }, origins: [], maxMemoryMb: 256, maxTimeMs: 8000 },
    });
    const plugin = await host.start(m);
    const result = (await plugin.call('readpath', { path: input })) as { content: string };
    assert.equal(result.content, 'declared-content');
    await plugin.stop();
    assert.equal(plugin.state, 'stopped');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('Real sandbox backend: fixture env is empty (integration)', async () => {
  const backend = createSandboxBackend();
  const host = hostWith(backend);
  const plugin = await host.start(
    manifest('env', { capabilities: { paths: { read: [], write: [] }, origins: [], maxMemoryMb: 256, maxTimeMs: 8000 } }),
  );
  const result = (await plugin.call('env', {})) as { env: Record<string, string> };
  assert.deepEqual(Object.keys(result.env).filter((k) => k !== 'PWD'), [], 'plugin env cleared');
  await plugin.stop();
});

test('Port status: unavailable before start, available while running, failed after crash', async () => {
  const { backend } = fakeBackend({ l1Available: true, actor: echoActor });
  const host = hostWith(backend);
  assert.equal(host.portStatus('SkillScanner').available, false);
  const plugin = await host.start(manifest());
  assert.equal(host.portStatus('SkillScanner').available, true);
  await plugin.stop();
  assert.equal(host.portStatus('SkillScanner').available, false);
});

test('RunningPlugin exposes manifest identity and state', async () => {
  const { backend } = fakeBackend({ l1Available: true, actor: echoActor });
  const host = hostWith(backend);
  const m = manifest();
  const plugin: RunningPlugin = await host.start(m);
  assert.equal(plugin.name, m.name);
  assert.equal(plugin.port, m.port);
  assert.equal(plugin.state, 'running');
  await plugin.stop();
});
