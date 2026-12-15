import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Principal } from '../api/index.ts';
import { createEvidenceStore } from '../evidence/index.ts';
import { createRedactor } from '../log/index.ts';
import { approvePlugin, landPlugin, verifyBeforeStart } from '../plugins/index.ts';
import type {
  McpToolDescriptor,
  McpToolOutcome,
  PluginHost,
  PluginManifest,
  PluginPort,
  RunningPlugin,
} from '../plugins/index.ts';
import { openStore } from '../store/index.ts';
import type { Store } from '../store/index.ts';
import { createSpecialistActivator } from '../specialists/index.ts';
import type { SpecialistActivation } from '../specialists/index.ts';
import { createCompanionMcpPort } from './index.ts';
import type {
  CompanionMcpActivator,
  CompanionMcpConnectInput,
  DesignCompanion,
} from './index.ts';

// R-P01i task 3.2 (DW-025; ADR-021; design D6): connecting a companion's MCP
// server goes through the specialist approval + digest gate, scoped to one
// task. The caller presents the digest approved for that task; it must match
// the digest-pinned specialist, and the existing activator gate (intake
// approval re-verified + live lease fence) decides before anything starts.
// No standing connection: disconnect removes the registration and deactivates
// the specialist, so tools exist only while the task connection is live.

const APPROVED_DIGEST = 'a'.repeat(64);

interface StubActivator extends CompanionMcpActivator {
  activations: Array<{ taskId: string; owner: string; token: number; needs: readonly string[] }>;
  deactivated: string[];
}

function stubActivator(overrides: Partial<CompanionMcpActivator> = {}): StubActivator {
  const activations: StubActivator['activations'] = [];
  const deactivated: string[] = [];
  const base: CompanionMcpActivator = {
    async activateSpecialists(input): Promise<SpecialistActivation> {
      activations.push({ ...input, needs: [...input.needs] });
      return {
        taskId: input.taskId,
        token: input.token,
        active: [{ plugin: 'penpot-mcp', tools: ['penpot.getPage'] }],
        missing: [],
      };
    },
    async deactivateAll(input): Promise<void> {
      deactivated.push(input.taskId);
    },
  };
  return { ...base, ...overrides, activations, deactivated };
}

function connectInput(overrides: Partial<CompanionMcpConnectInput> = {}): CompanionMcpConnectInput {
  return {
    companionId: 'penpot',
    taskId: 't1',
    owner: 'worker-1',
    token: 7,
    approvedDigest: APPROVED_DIGEST,
    ...overrides,
  };
}

test('approved digest connects through the specialist activator for this task only', async () => {
  const activator = stubActivator();
  const port = createCompanionMcpPort({ activator, resolveApprovedDigest: () => APPROVED_DIGEST });
  const out = await port.connect(connectInput());
  assert.equal(out.connected, true);
  if (!out.connected) return;
  assert.equal(out.connection.companionId, 'penpot');
  assert.equal(out.connection.taskId, 't1');
  assert.equal(out.connection.capabilityTag, 'design.mcp.penpot');
  assert.equal(out.connection.plugin, 'penpot-mcp');
  assert.deepEqual(out.connection.tools, ['penpot.getPage']);
  assert.deepEqual(activator.activations, [
    { taskId: 't1', owner: 'worker-1', token: 7, needs: ['design.mcp.penpot'] },
  ]);
  assert.deepEqual(port.connectionFor('t1'), out.connection);
  assert.equal(port.connectionFor('t2'), null, 'connection is scoped to its task');
});

test('disconnect removes the connection: no standing MCP connection after the task', async () => {
  const activator = stubActivator();
  const port = createCompanionMcpPort({ activator, resolveApprovedDigest: () => APPROVED_DIGEST });
  const out = await port.connect(connectInput());
  assert.equal(out.connected, true);
  assert.equal(await port.disconnect('t1'), true);
  assert.deepEqual(activator.deactivated, ['t1'], 'specialist deactivated at disconnect');
  assert.equal(port.connectionFor('t1'), null);
  assert.equal(await port.disconnect('t1'), false, 'second disconnect is a no-op');
  assert.deepEqual(activator.deactivated, ['t1'], 'deactivate ran once');
});

test('a second connect for the same task is refused before the activator runs again', async () => {
  const activator = stubActivator();
  const port = createCompanionMcpPort({ activator, resolveApprovedDigest: () => APPROVED_DIGEST });
  assert.equal((await port.connect(connectInput())).connected, true);
  const again = await port.connect(connectInput());
  assert.equal(again.connected, false);
  if (again.connected) return;
  assert.equal(again.reason, 'already-connected');
  assert.equal(activator.activations.length, 1);
});

test('unapproved digest is refused fail-closed, activator never runs', async () => {
  const activator = stubActivator();
  const port = createCompanionMcpPort({ activator, resolveApprovedDigest: () => APPROVED_DIGEST });
  for (const approvedDigest of [undefined, '', 'b'.repeat(64)] as const) {
    const out = await port.connect(connectInput({ approvedDigest }));
    assert.equal(out.connected, false, `digest ${String(approvedDigest)}`);
    if (out.connected) continue;
    assert.equal(out.reason, approvedDigest === 'b'.repeat(64) ? 'digest-mismatch' : 'not-approved');
    assert.ok(out.alternatives.length > 0, 'refusal names alternatives');
  }
  assert.equal(activator.activations.length, 0, 'activator never ran for an unapproved/absent digest');
  assert.equal(port.connectionFor('t1'), null);
});

test('no approved specialist digest for the companion refuses as not-approved', async () => {
  const activator = stubActivator();
  const port = createCompanionMcpPort({ activator, resolveApprovedDigest: () => null });
  const out = await port.connect(connectInput());
  assert.equal(out.connected, false);
  if (out.connected) return;
  assert.equal(out.reason, 'not-approved');
  assert.equal(activator.activations.length, 0);
});

test('a companion without an MCP server is refused and nothing connects', async () => {
  const activator = stubActivator();
  const port = createCompanionMcpPort({ activator, resolveApprovedDigest: () => APPROVED_DIGEST });
  for (const companionId of ['excalidraw', 'opendesign', 'mermaid']) {
    const out = await port.connect(connectInput({ companionId }));
    assert.equal(out.connected, false, companionId);
    if (out.connected) continue;
    assert.equal(out.reason, 'no-mcp-server', companionId);
  }
  assert.equal(activator.activations.length, 0);
});

test('unknown and candidate companions fail closed (throw), activator never runs', async () => {
  const activator = stubActivator();
  const port = createCompanionMcpPort({ activator, resolveApprovedDigest: () => APPROVED_DIGEST });
  await assert.rejects(port.connect(connectInput({ companionId: 'no-such' })), /unknown design companion: no-such/);
  await assert.rejects(
    port.connect(connectInput({ companionId: 'openpencil' })),
    /unknown design companion: openpencil/,
  );
  assert.equal(activator.activations.length, 0);
});

test('a non-loopback MCP endpoint is refused', async () => {
  const evil: DesignCompanion = {
    id: 'penpot',
    name: 'Penpot',
    licence: 'MPL-2.0',
    costClass: 'free',
    role: 'Professional design systems',
    order: 3,
    status: 'approved',
    sourceUrl: 'https://github.com/penpot/penpot',
    probe: { loopbackUrls: [], installPaths: {} },
    mcp: { capabilityTag: 'design.mcp.penpot', loopbackUrl: 'https://example.com/mcp' },
  };
  const activator = stubActivator();
  const port = createCompanionMcpPort({
    activator,
    resolveApprovedDigest: () => APPROVED_DIGEST,
    entries: [evil],
  });
  const out = await port.connect(connectInput());
  assert.equal(out.connected, false);
  if (out.connected) return;
  assert.equal(out.reason, 'non-loopback-target');
  assert.equal(activator.activations.length, 0);
});

test('activator refusal (no lease / stale token) is reported, never claimed connected', async () => {
  const activator = stubActivator({
    activateSpecialists: async () => {
      throw new Error('specialist: task t1 holds no live lease; nothing is activated before a lease');
    },
  });
  const port = createCompanionMcpPort({ activator, resolveApprovedDigest: () => APPROVED_DIGEST });
  const out = await port.connect(connectInput());
  assert.equal(out.connected, false);
  if (out.connected) return;
  assert.equal(out.reason, 'activator-refused');
  assert.match(out.detail, /no live lease/);
  assert.equal(port.connectionFor('t1'), null);
});

test('intake gate refusal (capability missing) connects nothing', async () => {
  const activator = stubActivator({
    activateSpecialists: async (input): Promise<SpecialistActivation> => ({
      taskId: input.taskId,
      token: input.token,
      active: [],
      missing: ['design.mcp.penpot'],
    }),
  });
  const port = createCompanionMcpPort({ activator, resolveApprovedDigest: () => APPROVED_DIGEST });
  const out = await port.connect(connectInput());
  assert.equal(out.connected, false);
  if (out.connected) return;
  assert.equal(out.reason, 'not-approved');
  assert.equal(port.connectionFor('t1'), null, 'no standing connection from a refused activation');
});

// --- Real-seam evidence: the existing specialist activator over a real store.
// A landed+approved penpot-mcp specialist (intake approval pins its tree
// digest; verifyBeforeStart re-verifies it) connects only when the presented
// per-task digest matches the pinned one; an unapproved adapter never starts.

const FIXTURE = fileURLToPath(new URL('../plugins/fixture-plugin.ts', import.meta.url));
const NODE = process.execPath;
const human: Principal = { kind: 'cli', id: 'owner@local', scopes: ['local'] };

interface RealWorld {
  base: string;
  store: Store;
  started: string[];
  stopped: string[];
  port: ReturnType<typeof createCompanionMcpPort>;
  activator: ReturnType<typeof createSpecialistActivator>;
  cleanup(): void;
}

function makeRealWorld(opts: { approve: boolean }): RealWorld {
  const base = mkdtempSync(join(tmpdir(), 'devweft-companions-mcp-'));
  const store = openStore(join(base, 'devweft.db'));
  const redactor = createRedactor();
  const started: string[] = [];
  const stopped: string[] = [];
  const host: PluginHost = {
    registerManifest(): never {
      throw new Error('fake host does not register manifests');
    },
    async start(manifestInput: unknown): Promise<RunningPlugin> {
      const manifest = manifestInput as PluginManifest;
      started.push(manifest.name);
      let stoppedFlag = false;
      return {
        name: manifest.name,
        port: manifest.port,
        state: 'running',
        level: 'L1',
        levelLabel: 'L1',
        manifest,
        async call(): Promise<unknown> {
          return null;
        },
        async listTools(): Promise<McpToolDescriptor[]> {
          return [{ name: 'penpot.getPage', description: 'read a page' }];
        },
        async callTool(tool: string): Promise<McpToolOutcome> {
          if (stoppedFlag) throw new Error(`plugin ${manifest.name} stopped`);
          return { text: `ran ${tool}`, isError: false };
        },
        async stop(): Promise<void> {
          stoppedFlag = true;
          stopped.push(manifest.name);
        },
      };
    },
    portStatus(port: PluginPort) {
      return { port, available: false, state: 'never-started' as const };
    },
    async stopPlugin(name: string): Promise<boolean> {
      stopped.push(name);
      return true;
    },
  };
  const evidence = createEvidenceStore({ store, dataRoot: base, redactor });
  const activator = createSpecialistActivator({ store, dataRoot: base, host, evidence, redactor });

  const dir = join(base, 'src');
  mkdirSync(dir, { recursive: true });
  const manifest = {
    name: 'penpot-mcp',
    version: '1.0.0',
    licence: 'Apache-2.0',
    port: 'KnowledgeIndex',
    protocol: '1.x',
    entry: [NODE, FIXTURE, 'echo'],
    capabilities: {
      paths: { read: [FIXTURE], write: [] },
      origins: [],
      maxMemoryMb: 256,
      maxTimeMs: 2000,
    },
    specialist: { category: 'design', provides: ['design.mcp.penpot'], needsModel: false },
  };
  writeFileSync(join(dir, 'devweft-plugin.json'), `${JSON.stringify(manifest, null, 2)}\n`);
  writeFileSync(join(dir, 'plugin.ts'), 'export const op = (x: unknown): unknown => x;\n');
  writeFileSync(join(dir, 'LICENSE'), 'MIT License\n');
  const landed = landPlugin(store, { dataRoot: base, sourceDir: dir, actor: 'test' });
  if (opts.approve) {
    approvePlugin(store, { intakeId: landed.intakeId, principal: human });
  }
  // Production binding shape: the pinned digest comes from the intake gate's
  // own re-verification (verifyBeforeStart), never from the request.
  const resolveApprovedDigest = (companionId: string): string | null => {
    if (companionId !== 'penpot') return null;
    const check = verifyBeforeStart(store, { dataRoot: base, intakeId: landed.intakeId, actor: 'test' });
    return check.ok ? check.digest : null;
  };
  const port = createCompanionMcpPort({ activator, resolveApprovedDigest });
  return {
    base,
    store,
    started,
    stopped,
    port,
    activator,
    cleanup() {
      store.close();
      rmSync(base, { recursive: true, force: true });
    },
  };
}

function leasedTask(store: Store, taskId: string): { owner: string; token: number } {
  store.insertTask({ id: taskId, projectId: 'p1', status: 'ready' });
  const lease = store.acquireLease({ taskId, owner: 'worker-1', ttlMs: 600_000 });
  assert.ok(lease, `lease for ${taskId}`);
  const attempt = store.incrementAttempt(taskId);
  store.recordAttempt({ taskId, owner: 'worker-1', token: lease.token, attempt });
  return { owner: 'worker-1', token: lease.token };
}

test('real seam: wrong digest refused, approved digest connects, disconnect leaves nothing standing', async () => {
  const w = makeRealWorld({ approve: true });
  try {
    const { owner, token } = leasedTask(w.store, 't1');
    const intake = w.store.listSkillIntakes()[0];
    assert.ok(intake?.treeDigest, 'intake pinned a tree digest at approval');
    const pinned = intake.treeDigest;

    const wrong = await w.port.connect({
      companionId: 'penpot', taskId: 't1', owner, token, approvedDigest: 'b'.repeat(64),
    });
    assert.equal(wrong.connected, false);
    if (!wrong.connected) assert.equal(wrong.reason, 'digest-mismatch');
    assert.deepEqual(w.started, [], 'mismatched copy is not started');

    const ok = await w.port.connect({
      companionId: 'penpot', taskId: 't1', owner, token, approvedDigest: pinned,
    });
    assert.equal(ok.connected, true);
    if (!ok.connected) return;
    assert.equal(ok.connection.plugin, 'penpot-mcp');
    assert.deepEqual(ok.connection.tools, ['penpot.getPage']);
    assert.deepEqual(w.started, ['penpot-mcp']);
    assert.notEqual(w.activator.activationFor('t1'), null, 'tools live only for this task lease');

    assert.equal(await w.port.disconnect('t1'), true);
    assert.deepEqual(w.stopped, ['penpot-mcp'], 'adapter stopped at disconnect');
    assert.equal(w.activator.activationFor('t1'), null, 'no standing activation after disconnect');
    assert.equal(w.port.connectionFor('t1'), null);
  } finally {
    w.cleanup();
  }
});

test('real seam: an unapproved specialist is never connected', async () => {
  const w = makeRealWorld({ approve: false });
  try {
    const { owner, token } = leasedTask(w.store, 't1');
    const landedDigest = w.store.listSkillIntakes()[0]?.treeDigest;
    assert.ok(landedDigest);
    // Even presenting the landed tree digest cannot connect: the intake gate
    // has no approval for it, so verifyBeforeStart yields no pinned digest
    // here, and the activator would list the capability missing regardless.
    const out = await w.port.connect({
      companionId: 'penpot', taskId: 't1', owner, token, approvedDigest: landedDigest,
    });
    assert.equal(out.connected, false);
    if (out.connected) return;
    assert.equal(out.reason, 'not-approved');
    assert.deepEqual(w.started, [], 'unapproved adapter never starts');
    assert.equal(w.port.connectionFor('t1'), null);
  } finally {
    w.cleanup();
  }
});
