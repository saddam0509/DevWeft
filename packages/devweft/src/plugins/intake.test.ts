import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openStore } from '../store/index.ts';
import type { Store } from '../store/index.ts';
import type { Principal } from '../api/index.ts';
import {
  SkillsError,
  approveSkill,
  decideIntake,
  inspectIntake,
  landSkill,
  overrideSkill,
  promoteSkill,
  rejectSkill,
  revokeSkill,
  rollbackSkill,
  runScanners,
  verdictFor,
  verifySkill,
  SkillRegistry,
} from '../skills/index.ts';
import type { ScanOutcome, SkillScannerPort } from '../skills/index.ts';
import {
  PluginIntakeError,
  approvePlugin,
  describeForApproval,
  landPlugin,
  revokePlugin,
  startApprovedPlugin,
  verifyBeforeStart,
} from './intake.ts';
import type { PluginManifest, PluginPort, RunningPlugin } from './index.ts';
import type { PluginHost } from './index.ts';

// M7-02 part A (DW-012; ADR-024/ADR-034): plugin intake core against the
// living plugin-intake spec — quarantine landing through the shared skill
// path, capabilities shown before approval, local-only approval with the
// full-network acknowledgement gate, tree-digest pinning + re-verification,
// one port per plugin, upgrade = full re-intake, revocation stops the
// plugin. No network; store is a temp file; host is a recording stub.

const FIXTURE = fileURLToPath(new URL('./fixture-plugin.ts', import.meta.url));
const NODE = process.execPath;

const human: Principal = { kind: 'cli', id: 'owner@local', scopes: ['local'] };
const remote: Principal = { kind: 'remote', id: 'paired-phone', scopes: ['read'] };
const agentPrincipal: Principal = { kind: 'cli', id: 'worker-1', scopes: ['read'] };

function tmpDir(prefix: string): string {
  return mkdtempSync(join(tmpdir(), prefix));
}

function cleanup(dir: string): void {
  rmSync(dir, { recursive: true, force: true });
}

interface PluginFixtureOpts {
  manifest?: Record<string, unknown>;
  withLicenceFile?: boolean;
  lifecycleHook?: boolean;
  extraFiles?: Record<string, string>;
}

let fixtureCounter = 0;

/** Write a plugin source folder; returns its path and the manifest object written. */
function makePluginSource(
  base: string,
  manifestOverrides: Record<string, unknown> = {},
  opts: PluginFixtureOpts = {},
): { dir: string; manifest: Record<string, unknown> } {
  fixtureCounter += 1;
  const dirName = `src-${fixtureCounter}`;
  const dir = join(base, dirName);
  mkdirSync(dir, { recursive: true });
  const manifest: Record<string, unknown> = {
    name: 'demo-plugin',
    version: '1.0.0',
    licence: 'Apache-2.0',
    port: 'SkillScanner',
    protocol: '1.x',
    entry: [NODE, FIXTURE, 'echo'],
    capabilities: {
      paths: { read: [FIXTURE], write: [] },
      origins: [],
      maxMemoryMb: 256,
      maxTimeMs: 2000,
    },
    ...opts.manifest,
    ...manifestOverrides,
  };
  writeFileSync(join(dir, 'devweft-plugin.json'), `${JSON.stringify(manifest, null, 2)}\n`);
  writeFileSync(join(dir, 'plugin.ts'), 'export const op = (x: unknown): unknown => x;\n');
  if (opts.withLicenceFile !== false) writeFileSync(join(dir, 'LICENSE'), 'MIT License\n');
  if (opts.lifecycleHook) {
    writeFileSync(join(dir, 'package.json'), JSON.stringify({ scripts: { postinstall: 'echo pwned' } }));
  }
  for (const [rel, content] of Object.entries(opts.extraFiles ?? {})) {
    writeFileSync(join(dir, rel), content);
  }
  return { dir, manifest };
}

function openTestStore(base: string): Store {
  return openStore(join(base, 'devweft.db'));
}

function eventsOfKind(store: Store, kind: string): Array<Record<string, unknown>> {
  return store
    .listEvents({ limit: 10000 })
    .filter((e) => e.kind === kind)
    .map((e) => e.payload as Record<string, unknown>);
}

interface FakeHost {
  host: PluginHost;
  startedManifests: PluginManifest[];
  stoppedNames: string[];
}

function fakeRunningPlugin(manifest: PluginManifest): RunningPlugin {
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
    async listTools(): Promise<never[]> {
      return [];
    },
    async callTool(): Promise<never> {
      throw new PluginIntakeError('NOT_APPROVED', 'stub plugin has no tools');
    },
    async stop(): Promise<void> {
      /* stub */
    },
  };
}

function fakeHost(): FakeHost {
  const startedManifests: PluginManifest[] = [];
  const stoppedNames: string[] = [];
  const host: PluginHost = {
    registerManifest(manifestInput: unknown): never {
      void manifestInput;
      throw new PluginIntakeError('NOT_APPROVED', 'fake host does not register manifests');
    },
    async start(manifestInput: unknown): Promise<RunningPlugin> {
      const manifest = manifestInput as PluginManifest;
      startedManifests.push(manifest);
      return fakeRunningPlugin(manifest);
    },
    portStatus(port: PluginPort) {
      return { port, available: false, state: 'never-started' as const };
    },
    async stopPlugin(name: string): Promise<boolean> {
      stoppedNames.push(name);
      return true;
    },
  };
  return { host, startedManifests, stoppedNames };
}

function assertIntakeError(fn: () => unknown, code: string): PluginIntakeError {
  try {
    fn();
  } catch (err) {
    assert.ok(err instanceof PluginIntakeError, `expected PluginIntakeError, got ${String(err)}`);
    assert.equal((err as PluginIntakeError).code, code);
    return err as PluginIntakeError;
  }
  assert.fail(`expected PluginIntakeError ${code}`);
}

async function assertIntakeErrorAsync(promise: Promise<unknown>, code: string): Promise<PluginIntakeError> {
  try {
    await promise;
  } catch (err) {
    assert.ok(err instanceof PluginIntakeError, `expected PluginIntakeError, got ${String(err)}`);
    assert.equal((err as PluginIntakeError).code, code);
    return err as PluginIntakeError;
  }
  assert.fail(`expected PluginIntakeError ${code}`);
}

test('new plugin lands in quarantine unexecuted (scenario)', () => {
  const base = tmpDir('devweft-plugin-land-');
  const store = openTestStore(base);
  try {
    const src = makePluginSource(base);
    const landed = landPlugin(store, { dataRoot: base, sourceDir: src.dir, actor: 'test', origin: 'local-folder' });
    const row = store.getSkillIntake(landed.intakeId);
    assert.equal(row?.kind, 'plugin', 'plugin record reuses skill_intakes with kind=plugin');
    assert.equal(row?.status, 'inspected');
    assert.ok(row?.treeDigest, 'tree digest recorded at landing');
    assert.equal(landed.treeDigest, row?.treeDigest);
    assert.equal(landed.manifest.name, 'demo-plugin');
    assert.equal(landed.manifest.port, 'SkillScanner');
    assert.ok(existsSync(join(landed.quarantinePath, 'devweft-plugin.json')), 'tree copied into quarantine');
    assert.equal(readFileSync(join(landed.quarantinePath, 'plugin.ts'), 'utf8').includes('export const op'), true);
    assert.equal(eventsOfKind(store, 'skill.quarantined').length, 1, 'shared-path quarantine event recorded');
    assert.equal(store.listSkillApprovals(landed.intakeId).length, 0, 'nothing approved or started at landing');
    assert.equal(eventsOfKind(store, 'plugin.approved').length, 0);
  } finally {
    store.close();
    cleanup(base);
  }
});

test('unknown licence stays quarantined for human review (scenario)', () => {
  const base = tmpDir('devweft-plugin-licence-');
  const store = openTestStore(base);
  try {
    // Licence cannot be determined: non-SPDX manifest licence, no LICENSE file.
    const src = makePluginSource(base, { licence: 'All rights reserved' }, { withLicenceFile: false });
    const landed = landPlugin(store, { dataRoot: base, sourceDir: src.dir, actor: 'test' });
    const row = store.getSkillIntake(landed.intakeId);
    assert.equal(row?.licence, null, 'undetermined licence is never treated as known');
    const description = describeForApproval(store, landed.intakeId);
    assert.equal(description.licence, null);
    assert.ok(description.warnings.some((w) => /licence/i.test(w)), 'approval description flags the unknown licence');
    // Pending human review: not approved, and approval remains the human's call.
    assert.equal(store.listSkillApprovals(landed.intakeId).length, 0);
    const approved = approvePlugin(store, { intakeId: landed.intakeId, principal: human });
    assert.equal(approved.status, 'approved');
  } finally {
    store.close();
    cleanup(base);
  }
});

test('approval description shows declared capabilities before approval (scenario)', () => {
  const base = tmpDir('devweft-plugin-describe-');
  const store = openTestStore(base);
  try {
    const src = makePluginSource(base, {
      capabilities: {
        paths: { read: [FIXTURE, '/srv/in'], write: ['/srv/out'] },
        origins: ['https://example.com'],
        maxMemoryMb: 128,
        maxTimeMs: 3000,
      },
    });
    const landed = landPlugin(store, { dataRoot: base, sourceDir: src.dir, actor: 'test' });
    const d = describeForApproval(store, landed.intakeId);
    assert.equal(d.name, 'demo-plugin');
    assert.equal(d.port, 'SkillScanner');
    assert.deepEqual(d.readPaths, [FIXTURE, '/srv/in']);
    assert.deepEqual(d.writePaths, ['/srv/out']);
    assert.deepEqual(d.origins, ['https://example.com']);
    assert.equal(d.maxMemoryMb, 128);
    assert.equal(d.maxTimeMs, 3000);
    assert.equal(d.treeDigest, landed.treeDigest);
    assert.equal(d.kind, 'process');
    // Mandatory full-network warning: origins declared => unrestricted network.
    assert.equal(d.fullNetwork, true);
    assert.ok(
      d.warnings.some((w) => /cannot restrict network/i.test(w) && /full network access/i.test(w)),
      'warning states DevWeft cannot restrict network to the declared origins',
    );
    assert.match(d.text, /full network access/);
    assert.match(d.text, /SkillScanner/);
    assert.match(d.text, /maxMemoryMb|128/);
    // Nothing approved before the presentation (approval is a separate call).
    assert.equal(store.listSkillApprovals(landed.intakeId).length, 0);
    assert.notEqual(store.getSkillIntake(landed.intakeId)?.status, 'approved');

    // Windows shows the reduced-isolation label; linux does not claim it.
    const win = describeForApproval(store, landed.intakeId, { platform: 'win32' });
    assert.equal(win.windowsReducedIsolation, true);
    assert.match(win.text, /reduced isolation/);
    assert.equal(describeForApproval(store, landed.intakeId, { platform: 'linux' }).windowsReducedIsolation, false);
  } finally {
    store.close();
    cleanup(base);
  }
});

test('declared origins require explicit full-network acknowledgement at approval', () => {
  const base = tmpDir('devweft-plugin-fullnet-');
  const store = openTestStore(base);
  try {
    const src = makePluginSource(base, {
      capabilities: { paths: { read: [FIXTURE], write: [] }, origins: ['https://example.com'], maxMemoryMb: 64, maxTimeMs: 1000 },
    });
    const landed = landPlugin(store, { dataRoot: base, sourceDir: src.dir, actor: 'test' });
    const statusBefore = store.getSkillIntake(landed.intakeId)?.status;
    const err = assertIntakeError(
      () => approvePlugin(store, { intakeId: landed.intakeId, principal: human }),
      'FULL_NETWORK_NOT_ACKNOWLEDGED',
    );
    assert.match(err.message, /full network access/i);
    assert.equal(store.listSkillApprovals(landed.intakeId).length, 0, 'refused approval writes no approval row');
    assert.equal(store.getSkillIntake(landed.intakeId)?.status, statusBefore, 'refused approval leaves status untouched');
    assert.equal(eventsOfKind(store, 'plugin.approved').length, 0);

    const approved = approvePlugin(store, { intakeId: landed.intakeId, principal: human, acknowledgeFullNetwork: true });
    assert.equal(approved.status, 'approved');
    assert.equal(store.listSkillApprovals(landed.intakeId).length, 1);
  } finally {
    store.close();
    cleanup(base);
  }
});

test('no-origins plugin approves without the full-network acknowledgement', () => {
  const base = tmpDir('devweft-plugin-noorigins-');
  const store = openTestStore(base);
  try {
    const src = makePluginSource(base);
    const landed = landPlugin(store, { dataRoot: base, sourceDir: src.dir, actor: 'test' });
    assert.equal(describeForApproval(store, landed.intakeId).fullNetwork, false);
    const approved = approvePlugin(store, { intakeId: landed.intakeId, principal: human });
    assert.equal(approved.status, 'approved');
  } finally {
    store.close();
    cleanup(base);
  }
});

test('remote principal cannot approve a plugin (scenario)', () => {
  const base = tmpDir('devweft-plugin-remote-');
  const store = openTestStore(base);
  try {
    const src = makePluginSource(base);
    const landed = landPlugin(store, { dataRoot: base, sourceDir: src.dir, actor: 'test' });
    const before = store.getSkillIntake(landed.intakeId)?.status;
    assert.throws(() => approvePlugin(store, { intakeId: landed.intakeId, principal: remote }), /may not/);
    assert.throws(() => approvePlugin(store, { intakeId: landed.intakeId, principal: agentPrincipal }), /may not/);
    assert.equal(store.listSkillApprovals(landed.intakeId).length, 0, 'no state change on refused approval');
    assert.equal(store.getSkillIntake(landed.intakeId)?.status, before);
    assert.equal(eventsOfKind(store, 'plugin.approved').length, 0);
  } finally {
    store.close();
    cleanup(base);
  }
});

test('local principal approves and the digest is pinned (scenario)', () => {
  const base = tmpDir('devweft-plugin-approve-');
  const store = openTestStore(base);
  try {
    const src = makePluginSource(base);
    const landed = landPlugin(store, { dataRoot: base, sourceDir: src.dir, actor: 'test' });
    const approved = approvePlugin(store, { intakeId: landed.intakeId, principal: human });
    assert.equal(approved.status, 'approved');
    assert.equal(approved.name, 'demo-plugin');
    assert.equal(approved.port, 'SkillScanner');
    assert.equal(approved.treeDigest, landed.treeDigest, 'approval records the pinned tree digest');
    assert.equal(approved.manifest.digest, landed.treeDigest, 'returned manifest carries the approval pin for the host');
    assert.equal(approved.approver, 'owner@local');
    assert.equal(store.getSkillIntake(landed.intakeId)?.status, 'approved');
    const approvals = store.listSkillApprovals(landed.intakeId);
    assert.equal(approvals.length, 1);
    assert.equal(approvals[0]?.treeDigest, landed.treeDigest);
    assert.equal(approvals[0]?.approver, 'owner@local');
    assert.equal(eventsOfKind(store, 'plugin.approved').length, 1);
    // Durable registry record under the plugin name (revocable).
    const entry = store.getSkillRegistryEntry('demo-plugin', landed.treeDigest);
    assert.equal(entry?.status, 'active');
    assert.equal(entry?.approver, 'owner@local');
  } finally {
    store.close();
    cleanup(base);
  }
});

test('matching digest starts the plugin through the host (scenario)', async () => {
  const base = tmpDir('devweft-plugin-start-');
  const store = openTestStore(base);
  try {
    const src = makePluginSource(base);
    const landed = landPlugin(store, { dataRoot: base, sourceDir: src.dir, actor: 'test' });
    approvePlugin(store, { intakeId: landed.intakeId, principal: human });
    const check = verifyBeforeStart(store, { dataRoot: base, intakeId: landed.intakeId });
    assert.deepEqual(check, { ok: true, intakeId: landed.intakeId, name: 'demo-plugin', digest: landed.treeDigest });

    const fake = fakeHost();
    const running = await startApprovedPlugin(store, fake.host, { dataRoot: base, intakeId: landed.intakeId });
    assert.equal(running.state, 'running');
    assert.equal(fake.startedManifests.length, 1, 'host start called exactly once');
    assert.equal(fake.startedManifests[0]?.digest, landed.treeDigest, 'host receives the pinned digest');
    assert.equal(fake.startedManifests[0]?.name, 'demo-plugin');
  } finally {
    store.close();
    cleanup(base);
  }
});

test('digest mismatch before start re-quarantines and refuses start (scenario)', async () => {
  const base = tmpDir('devweft-plugin-mismatch-');
  const store = openTestStore(base);
  try {
    const src = makePluginSource(base);
    const landed = landPlugin(store, { dataRoot: base, sourceDir: src.dir, actor: 'test' });
    approvePlugin(store, { intakeId: landed.intakeId, principal: human });
    // Post-approval edit of the quarantined tree.
    writeFileSync(join(landed.quarantinePath, 'plugin.ts'), 'tampered\n');
    const check = verifyBeforeStart(store, { dataRoot: base, intakeId: landed.intakeId });
    assert.equal(check.ok, false);
    if (!check.ok) {
      assert.equal(check.code, 'DIGEST_MISMATCH');
      assert.match(check.reason, /digest mismatch/i);
    }
    assert.equal(store.getSkillIntake(landed.intakeId)?.status, 'quarantined', 'mismatch returns the plugin to quarantine');
    const events = eventsOfKind(store, 'plugin.requarantined');
    assert.equal(events.length, 1, 'mismatch is reported as an event');
    assert.equal(events[0]?.name, 'demo-plugin');

    const fake = fakeHost();
    await assertIntakeErrorAsync(
      startApprovedPlugin(store, fake.host, { dataRoot: base, intakeId: landed.intakeId }),
      'DIGEST_MISMATCH',
    );
    assert.equal(fake.startedManifests.length, 0, 'host never starts a mismatched plugin');
  } finally {
    store.close();
    cleanup(base);
  }
});

test('unapproved plugin cannot start', async () => {
  const base = tmpDir('devweft-plugin-unapproved-');
  const store = openTestStore(base);
  try {
    const src = makePluginSource(base);
    const landed = landPlugin(store, { dataRoot: base, sourceDir: src.dir, actor: 'test' });
    const check = verifyBeforeStart(store, { dataRoot: base, intakeId: landed.intakeId });
    assert.equal(check.ok, false);
    if (!check.ok) assert.equal(check.code, 'NOT_APPROVED');
    const fake = fakeHost();
    await assertIntakeErrorAsync(
      startApprovedPlugin(store, fake.host, { dataRoot: base, intakeId: landed.intakeId }),
      'NOT_APPROVED',
    );
    assert.equal(fake.startedManifests.length, 0);
  } finally {
    store.close();
    cleanup(base);
  }
});

test('manifest claiming two ports is refused at landing (scenario)', () => {
  const base = tmpDir('devweft-plugin-twoports-');
  const store = openTestStore(base);
  try {
    const src = makePluginSource(base, { port: ['SkillScanner', 'KnowledgeIndex'] });
    const err = assertIntakeError(
      () => landPlugin(store, { dataRoot: base, sourceDir: src.dir, actor: 'test' }),
      'MANIFEST_INVALID',
    );
    assert.match(err.message, /port/);
    assert.equal(store.listSkillIntakes().length, 0, 'refused landing leaves no intake row');
    assert.equal(existsSync(join(base, 'quarantine')), false, 'refused landing leaves no quarantine copy');
  } finally {
    store.close();
    cleanup(base);
  }
});

test('invalid manifest JSON is refused at landing with no residue', () => {
  const base = tmpDir('devweft-plugin-badjson-');
  const store = openTestStore(base);
  try {
    const dir = join(base, 'broken');
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'devweft-plugin.json'), '{not json');
    writeFileSync(join(dir, 'plugin.ts'), 'export {};\n');
    const landedIntakes = store.listSkillIntakes().length;
    assertIntakeError(() => landPlugin(store, { dataRoot: base, sourceDir: dir, actor: 'test' }), 'MANIFEST_INVALID');
    assert.equal(store.listSkillIntakes().length, landedIntakes);
  } finally {
    store.close();
    cleanup(base);
  }
});

test('one approved plugin per port', () => {
  const base = tmpDir('devweft-plugin-oneport-');
  const store = openTestStore(base);
  try {
    const a = makePluginSource(base, { name: 'plugin-a' });
    const landedA = landPlugin(store, { dataRoot: base, sourceDir: a.dir, actor: 'test' });
    approvePlugin(store, { intakeId: landedA.intakeId, principal: human });

    const b = makePluginSource(base, { name: 'plugin-b' });
    const landedB = landPlugin(store, { dataRoot: base, sourceDir: b.dir, actor: 'test' });
    const err = assertIntakeError(
      () => approvePlugin(store, { intakeId: landedB.intakeId, principal: human }),
      'PORT_OCCUPIED',
    );
    assert.match(err.message, /SkillScanner/);
    assert.equal(store.listSkillApprovals(landedB.intakeId).length, 0, 'second plugin on the port stays unapproved');
    assert.notEqual(store.getSkillIntake(landedB.intakeId)?.status, 'approved');

    // A different port is still approvable.
    const c = makePluginSource(base, { name: 'plugin-c', port: 'KnowledgeIndex' });
    const landedC = landPlugin(store, { dataRoot: base, sourceDir: c.dir, actor: 'test' });
    assert.equal(approvePlugin(store, { intakeId: landedC.intakeId, principal: human }).status, 'approved');
  } finally {
    store.close();
    cleanup(base);
  }
});

test('upgrade is a full re-intake and does not inherit approval (scenario)', async () => {
  const base = tmpDir('devweft-plugin-upgrade-');
  const store = openTestStore(base);
  try {
    const v1 = makePluginSource(base, { version: '1.0.0' });
    const landedV1 = landPlugin(store, { dataRoot: base, sourceDir: v1.dir, actor: 'test' });
    approvePlugin(store, { intakeId: landedV1.intakeId, principal: human });
    assert.equal(store.getSkillIntake(landedV1.intakeId)?.status, 'approved');

    // Upgraded tree: new version, changed code -> new digest, new intake.
    const v2 = makePluginSource(base, { version: '1.1.0' }, { extraFiles: { 'plugin.ts': 'export const op = 2;\n' } });
    const landedV2 = landPlugin(store, { dataRoot: base, sourceDir: v2.dir, actor: 'test' });
    assert.notEqual(landedV2.treeDigest, landedV1.treeDigest);
    assert.notEqual(store.getSkillIntake(landedV2.intakeId)?.status, 'approved', 'upgrade does not inherit the prior approval');
    assert.equal(store.listSkillApprovals(landedV2.intakeId).length, 0);
    // The old approved record is untouched by landing the upgrade.
    assert.equal(store.getSkillIntake(landedV1.intakeId)?.status, 'approved');
    assert.equal(store.listSkillApprovals(landedV1.intakeId).length, 1);

    // The upgraded plugin cannot start on the old approval.
    const fake = fakeHost();
    await assertIntakeErrorAsync(
      startApprovedPlugin(store, fake.host, { dataRoot: base, intakeId: landedV2.intakeId }),
      'NOT_APPROVED',
    );
    assert.equal(fake.startedManifests.length, 0);

    // Fresh approval of the new digest supersedes it.
    const approvedV2 = approvePlugin(store, { intakeId: landedV2.intakeId, principal: human });
    assert.equal(approvedV2.treeDigest, landedV2.treeDigest);
    const check = verifyBeforeStart(store, { dataRoot: base, intakeId: landedV2.intakeId });
    assert.equal(check.ok, true);
  } finally {
    store.close();
    cleanup(base);
  }
});

test('revoked plugin cannot start and stops via the host (scenario)', async () => {
  const base = tmpDir('devweft-plugin-revoke-');
  const store = openTestStore(base);
  try {
    const src = makePluginSource(base);
    const landed = landPlugin(store, { dataRoot: base, sourceDir: src.dir, actor: 'test' });
    approvePlugin(store, { intakeId: landed.intakeId, principal: human });
    const fake = fakeHost();
    await startApprovedPlugin(store, fake.host, { dataRoot: base, intakeId: landed.intakeId });
    assert.equal(fake.startedManifests.length, 1);

    const revoked = await revokePlugin(store, fake.host, { intakeId: landed.intakeId, principal: human });
    assert.equal(revoked.status, 'revoked');
    assert.equal(revoked.name, 'demo-plugin');
    assert.deepEqual(fake.stoppedNames, ['demo-plugin'], 'host stop path invoked for the running plugin');
    assert.equal(store.getSkillIntake(landed.intakeId)?.status, 'revoked');
    assert.equal(store.isSkillDigestRevoked('demo-plugin', landed.treeDigest), true, 'revocation is durable per digest');
    const events = eventsOfKind(store, 'plugin.revoked');
    assert.equal(events.length, 1);
    assert.equal(events[0]?.name, 'demo-plugin');
    assert.equal(events[0]?.digest, landed.treeDigest);
    assert.equal(events[0]?.revoker, 'owner@local');

    const check = verifyBeforeStart(store, { dataRoot: base, intakeId: landed.intakeId });
    assert.equal(check.ok, false);
    if (!check.ok) assert.equal(check.code, 'REVOKED');
    await assertIntakeErrorAsync(
      startApprovedPlugin(store, fake.host, { dataRoot: base, intakeId: landed.intakeId }),
      'REVOKED',
    );
    assert.equal(fake.startedManifests.length, 1, 'revoked plugin is never started again');

    // Remote principals cannot revoke either.
    await assert.rejects(
      revokePlugin(store, fake.host, { intakeId: landed.intakeId, principal: remote }),
      /may not/,
    );
  } finally {
    store.close();
    cleanup(base);
  }
});

test('high-risk plugin is blocked and approval is refused', () => {
  const base = tmpDir('devweft-plugin-highrisk-');
  const store = openTestStore(base);
  try {
    const src = makePluginSource(base, {}, { lifecycleHook: true });
    const landed = landPlugin(store, { dataRoot: base, sourceDir: src.dir, actor: 'test' });
    const description = describeForApproval(store, landed.intakeId);
    assert.equal(description.risk, 'high');
    const err = assertIntakeError(
      () => approvePlugin(store, { intakeId: landed.intakeId, principal: human }),
      'NOT_APPROVED',
    );
    assert.match(err.message, /high risk|blocked/i);
    assert.equal(store.listSkillApprovals(landed.intakeId).length, 0);
    assert.equal(store.getSkillIntake(landed.intakeId)?.status, 'blocked');
    assert.equal(eventsOfKind(store, 'plugin.blocked').length, 1);
  } finally {
    store.close();
    cleanup(base);
  }
});

// ---------------------------------------------------------------------------
// Kind isolation (M7-02 security correction): plugin rows live in
// skill_intakes, so the skill-facing operations must refuse plugin rows —
// otherwise a plugin could be approved through the skill path, bypassing
// the full-network acknowledgement. Plugin operations likewise refuse
// skill rows, and start accepts only an approvePlugin-recorded approval.
// ---------------------------------------------------------------------------

function assertWrongKind(fn: () => unknown, op: string): void {
  assert.throws(
    fn,
    (err: unknown) => {
      assert.ok(err instanceof SkillsError, `${op}: expected SkillsError, got ${String(err)}`);
      assert.equal((err as SkillsError & { code?: string }).code, 'WRONG_INTAKE_KIND', `${op}: expected WRONG_INTAKE_KIND`);
      return true;
    },
    `${op} must refuse a row of the wrong kind`,
  );
}

function fakeSkillScanner(): SkillScannerPort {
  return {
    name: 'extscan',
    version: '1.0',
    async scan(): Promise<ScanOutcome> {
      return { scanner: 'extscan', scannerVersion: '1.0', completed: true, findings: [] };
    },
  };
}

test('a plugin intake declaring origins cannot be approved via approveSkill and stays unapproved', () => {
  const base = tmpDir('devweft-plugin-kind-approve-');
  const store = openTestStore(base);
  try {
    const src = makePluginSource(base, {
      capabilities: { paths: { read: [FIXTURE], write: [] }, origins: ['https://example.com'], maxMemoryMb: 64, maxTimeMs: 1000 },
    });
    const landed = landPlugin(store, { dataRoot: base, sourceDir: src.dir, actor: 'test' });
    const statusBefore = store.getSkillIntake(landed.intakeId)?.status;
    // The skill path must not be usable to bypass acknowledgeFullNetwork.
    assertWrongKind(() => approveSkill(store, { intakeId: landed.intakeId, principal: human }), 'approveSkill');
    assert.equal(store.listSkillApprovals(landed.intakeId).length, 0, 'no approval row written');
    assert.equal(store.getSkillIntake(landed.intakeId)?.status, statusBefore, 'status untouched (still unapproved)');
    assert.equal(eventsOfKind(store, 'skill.approved').length, 0);
    assert.equal(eventsOfKind(store, 'plugin.approved').length, 0);
    // Not approved for start either.
    const check = verifyBeforeStart(store, { dataRoot: base, intakeId: landed.intakeId });
    assert.equal(check.ok, false);
    if (!check.ok) assert.equal(check.code, 'NOT_APPROVED');
  } finally {
    store.close();
    cleanup(base);
  }
});

test('skill-facing decisions refuse plugin intakes (decideIntake settled form, overrideSkill, rejectSkill)', () => {
  const base = tmpDir('devweft-plugin-kind-decisions-');
  const store = openTestStore(base);
  try {
    const src = makePluginSource(base);
    const landed = landPlugin(store, { dataRoot: base, sourceDir: src.dir, actor: 'test' });
    // Default (skill-called) decideIntake refuses...
    assertWrongKind(() => decideIntake(store, landed.intakeId, 'test'), 'decideIntake(skill)');
    // ...override/reject likewise...
    assertWrongKind(() => overrideSkill(store, { intakeId: landed.intakeId, principal: human, reason: 'let it in' }), 'overrideSkill');
    assertWrongKind(() => rejectSkill(store, { intakeId: landed.intakeId, principal: human }), 'rejectSkill');
    // ...while the internal plugin leg (allowPluginIntake, used only by
    // approvePlugin) settles fine.
    const decision = decideIntake(store, landed.intakeId, 'test', { eventKind: 'plugin.blocked', allowPluginIntake: true });
    assert.equal(decision.intakeId, landed.intakeId);
    assert.equal(store.listSkillApprovals(landed.intakeId).length, 0);
  } finally {
    store.close();
    cleanup(base);
  }
});

test('skill registry operations refuse plugin intakes (promote, approveAndPromote, activate)', () => {
  const base = tmpDir('devweft-plugin-kind-registry-');
  const store = openTestStore(base);
  try {
    const src = makePluginSource(base);
    const landed = landPlugin(store, { dataRoot: base, sourceDir: src.dir, actor: 'test' });
    assertWrongKind(() => promoteSkill(store, { dataRoot: base, intakeId: landed.intakeId, principal: human }), 'promoteSkill');
    const registry = new SkillRegistry(store, base);
    assertWrongKind(() => registry.approveAndPromote(landed.intakeId, human), 'approveAndPromote');
    assert.equal(store.listSkillApprovals(landed.intakeId).length, 0, 'no approval written by the skill path');
    // Activation: a plugin name is not a skill — refused per-skill, never copied.
    const activation = registry.activate('task-1', ['demo-plugin'], { checkoutPath: base });
    assert.equal(activation.activated.length, 0);
    assert.equal(activation.refused.length, 1);
    assert.match(String(activation.refused[0]?.reason), /WRONG_INTAKE_KIND|not approved/);
  } finally {
    store.close();
    cleanup(base);
  }
});

test('skill registry entry operations refuse plugin entries (verify, revoke, rollback)', () => {
  const base = tmpDir('devweft-plugin-kind-entries-');
  const store = openTestStore(base);
  try {
    const src = makePluginSource(base);
    const landed = landPlugin(store, { dataRoot: base, sourceDir: src.dir, actor: 'test' });
    approvePlugin(store, { intakeId: landed.intakeId, principal: human });
    assert.equal(store.getSkillRegistryEntry('demo-plugin', landed.treeDigest)?.status, 'active');
    // verifySkill: a plugin entry is invisible to the skill path.
    const verified = verifySkill(store, { dataRoot: base, name: 'demo-plugin', digest: landed.treeDigest });
    assert.equal(verified.ok, false);
    assert.match(verified.ok === false ? verified.reason : '', /no approved registry entry/);
    // revoke/rollback via the skill path refuse (the plugin stays approved):
    assertWrongKind(() => revokeSkill(store, { dataRoot: base, name: 'demo-plugin', digest: landed.treeDigest, principal: human }), 'revokeSkill');
    assertWrongKind(() => rollbackSkill(store, { dataRoot: base, name: 'demo-plugin', toDigest: landed.treeDigest, principal: human }), 'rollbackSkill');
    assert.equal(store.getSkillRegistryEntry('demo-plugin', landed.treeDigest)?.status, 'active', 'plugin approval untouched by skill refusals');
    assert.equal(store.isSkillDigestRevoked('demo-plugin', landed.treeDigest), false);
  } finally {
    store.close();
    cleanup(base);
  }
});

test('skill inspection leg refuses plugin intakes (inspectIntake default, runScanners, verdictFor)', async () => {
  const base = tmpDir('devweft-plugin-kind-inspect-');
  const store = openTestStore(base);
  try {
    const src = makePluginSource(base);
    const landed = landPlugin(store, { dataRoot: base, sourceDir: src.dir, actor: 'test' });
    const findingsBefore = store.listSkillFindings(landed.intakeId).length;
    // The default skill inspector leg (no findings override) refuses...
    assertWrongKind(() => inspectIntake(store, { dataRoot: base, intakeId: landed.intakeId }), 'inspectIntake(skill)');
    assert.equal(store.listSkillFindings(landed.intakeId).length, findingsBefore, 'findings untouched by refusal');
    // ...scanners refuse...
    await assert.rejects(
      runScanners(store, { dataRoot: base, intakeId: landed.intakeId, scanners: [fakeSkillScanner()], actor: 'test' }),
      /WRONG_INTAKE_KIND/,
    );
    // ...and verdictFor refuses the skill presentation of a plugin row.
    assertWrongKind(() => verdictFor(store, landed.intakeId), 'verdictFor');
  } finally {
    store.close();
    cleanup(base);
  }
});

test('plugin operations refuse skill intakes', async () => {
  const base = tmpDir('devweft-plugin-kind-skillrow-');
  const store = openTestStore(base);
  try {
    const skillDir = join(base, 'a-skill');
    mkdirSync(skillDir, { recursive: true });
    writeFileSync(join(skillDir, 'SKILL.md'), '---\nname: a-skill\ndescription: A skill.\n---\nBody\n');
    writeFileSync(join(skillDir, 'LICENSE'), 'MIT License\n');
    const landed = landSkill(store, { dataRoot: base, sourceDir: skillDir, intakeId: 'skill-row-1', actor: 'test' });
    inspectIntake(store, { dataRoot: base, intakeId: landed.intakeId });
    assert.equal(store.getSkillIntake(landed.intakeId)?.kind, 'skill');

    // Plugin surface refuses the skill row with WRONG_INTAKE_KIND / UNKNOWN_INTAKE.
    const describeErr = (() => {
      try {
        describeForApproval(store, landed.intakeId);
        return null;
      } catch (err) {
        return err;
      }
    })();
    assert.ok(describeErr instanceof PluginIntakeError, `expected PluginIntakeError, got ${String(describeErr)}`);
    assert.equal((describeErr as PluginIntakeError).code, 'WRONG_INTAKE_KIND');
    assertIntakeError(() => approvePlugin(store, { intakeId: landed.intakeId, principal: human }), 'WRONG_INTAKE_KIND');
    await assertIntakeErrorAsync(
      revokePlugin(store, fakeHost().host, { intakeId: landed.intakeId, principal: human }),
      'WRONG_INTAKE_KIND',
    );
    const check = verifyBeforeStart(store, { dataRoot: base, intakeId: landed.intakeId });
    assert.equal(check.ok, false);
    if (!check.ok) assert.equal(check.code, 'WRONG_INTAKE_KIND');
    // The skill itself is untouched and still approvable through its own path.
    assert.equal(store.listSkillApprovals(landed.intakeId).length, 0);
    const approved = approveSkill(store, { intakeId: landed.intakeId, principal: human });
    assert.equal(approved.status, 'approved');
  } finally {
    store.close();
    cleanup(base);
  }
});

test('verifyBeforeStart accepts only an approvePlugin-recorded approval', async () => {
  const base = tmpDir('devweft-plugin-kind-approval-');
  const store = openTestStore(base);
  try {
    const src = makePluginSource(base);
    const landed = landPlugin(store, { dataRoot: base, sourceDir: src.dir, actor: 'test' });
    // Forge the old bypass directly in the store: a skill approval row for
    // the same digest + an active registry entry, with NO plugin approval.
    const digest = landed.treeDigest;
    store.recordSkillApproval({ intakeId: landed.intakeId, treeDigest: digest, approver: 'owner@local', kind: 'one-click', reason: null });
    store.updateSkillStatus(landed.intakeId, 'approved');
    store.upsertSkillRegistryEntry({
      name: 'demo-plugin',
      digest,
      licence: 'Apache-2.0',
      scannerVersions: [{ scanner: 'builtin', version: null }],
      findings: [],
      approver: 'owner@local',
      approvedAt: Date.now(),
      pinnedPath: landed.quarantinePath,
      intakeId: landed.intakeId,
    });
    // Even the old forged state must not start: no 'plugin'-kind approval exists.
    const check = verifyBeforeStart(store, { dataRoot: base, intakeId: landed.intakeId });
    assert.equal(check.ok, false);
    if (!check.ok) assert.equal(check.code, 'NOT_APPROVED');
    const fake = fakeHost();
    await assertIntakeErrorAsync(
      startApprovedPlugin(store, fake.host, { dataRoot: base, intakeId: landed.intakeId }),
      'NOT_APPROVED',
    );
    assert.equal(fake.startedManifests.length, 0, 'host never starts on a skill-kind approval');
    // The legitimate plugin approval path works (fresh intake: the forged
    // row above already occupies this intake's digest approval slot).
    const src2 = makePluginSource(base, { name: 'demo-plugin-2', port: 'KnowledgeIndex' });
    const landed2 = landPlugin(store, { dataRoot: base, sourceDir: src2.dir, actor: 'test' });
    approvePlugin(store, { intakeId: landed2.intakeId, principal: human });
    const ok = verifyBeforeStart(store, { dataRoot: base, intakeId: landed2.intakeId });
    assert.equal(ok.ok, true);
  } finally {
    store.close();
    cleanup(base);
  }
});

test('unknown intake ids are refused', () => {
  const base = tmpDir('devweft-plugin-unknown-');
  const store = openTestStore(base);
  try {
    assertIntakeError(() => describeForApproval(store, 'nope'), 'UNKNOWN_INTAKE');
    assertIntakeError(() => approvePlugin(store, { intakeId: 'nope', principal: human }), 'UNKNOWN_INTAKE');
    const check = verifyBeforeStart(store, { dataRoot: base, intakeId: 'nope' });
    assert.equal(check.ok, false);
    if (!check.ok) assert.equal(check.code, 'UNKNOWN_INTAKE');
  } finally {
    store.close();
    cleanup(base);
  }
});
