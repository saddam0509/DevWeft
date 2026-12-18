import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, linkSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore } from '../store/index.ts';
import type { Store } from '../store/index.ts';
import {
  PackLifecycleError,
  applyPackClean,
  applyPackInstall,
  applyPackRemove,
  classifyPackFolder,
  disablePack,
  enablePack,
  listPackViews,
  packDirectory,
  planPackClean,
  planPackInstall,
  planPackRemove,
  reconcilePackStorage,
  stagingRootOf,
} from './index.ts';

function makeRoots(): { base: string; roots: { config: string; data: string; logs: string; cache: string } } {
  const base = mkdtempSync(join(tmpdir(), 'devweft-packs-'));
  const roots = { config: join(base, 'config'), data: join(base, 'data'), logs: join(base, 'logs'), cache: join(base, 'cache') };
  for (const dir of Object.values(roots)) mkdirSync(dir, { recursive: true });
  return { base, roots };
}

function manifest(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    schemaVersion: 1,
    id: 'official.course',
    version: '1.0.0',
    name: 'Course',
    type: 'course',
    publisher: 'official',
    license: 'CC-BY-4.0',
    compatibility: { core: '>=0.1.0 <1.0.0' },
    locales: ['en'],
    entrypoint: 'README.md',
    dependencies: [],
    conflicts: [],
    requiresCapabilities: [],
    permissionsRequested: { network: false, shell: false, externalWrite: false, modelUse: 'none' },
    resources: [],
    offline: { reading: true, deterministicExercises: true, remoteAI: false },
    ...overrides,
  };
}

function makePack(base: string, name: string, overrides: Record<string, unknown> = {}, files: Record<string, string> = {}): string {
  const dir = join(base, name);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'pack.json'), JSON.stringify(manifest(overrides), null, 2));
  writeFileSync(join(dir, 'README.md'), `# ${String(overrides.name ?? 'Course')}\n`);
  for (const [rel, content] of Object.entries(files)) {
    const target = join(dir, rel);
    mkdirSync(join(target, '..'), { recursive: true });
    writeFileSync(target, content);
  }
  return dir;
}

function install(store: Store, roots: { config: string; data: string; logs: string; cache: string }, dir: string) {
  const plan = planPackInstall(store, roots, dir);
  return applyPackInstall(store, roots, plan, { approved: true });
}

test('install plan and apply commit a verified copy; enable/disable follow the state model (R-Q02)', () => {
  const { base, roots } = makeRoots();
  try {
    const store = openStore(':memory:');
    const dir = makePack(base, 'src', {}, { 'chapters/intro.md': '# Intro\n' });
    const plan = planPackInstall(store, roots, dir);
    assert.equal(plan.alreadyInstalled, false);
    assert.ok(plan.measuredBytes > 0);
    assert.equal(plan.peakStagingBytes, plan.measuredBytes);
    assert.equal(plan.unmeasured[0]?.size, 'unknown');
    assert.throws(() => applyPackInstall(store, roots, plan, { approved: false }), (err: unknown) => err instanceof PackLifecycleError && err.code === 'not-approved');
    assert.equal(store.listPackInstallations().length, 0);

    const applied = applyPackInstall(store, roots, plan, { approved: true });
    assert.equal(applied.reused, false);
    assert.equal(applied.installation.state, 'installed');
    assert.ok(existsSync(join(applied.directory, 'pack.json')));
    assert.ok(!existsSync(join(stagingRootOf(roots), `pack-install`) ));
    const views = listPackViews(store, roots);
    assert.equal(views.length, 1);
    assert.equal(views[0]?.visibleState, 'removable');

    assert.equal(enablePack(store, 'official.course').state, 'active');
    assert.equal(listPackViews(store, roots)[0]?.visibleState, 'active');
    assert.equal(disablePack(store, 'official.course').state, 'disabled');
    assert.equal(enablePack(store, 'official.course').state, 'active');
    assert.equal(store.schemaVersion(), 28);

    // Illegal transitions are refused naming the current state.
    const fresh = makePack(base, 'src2', { id: 'official.other', name: 'Other' });
    install(store, roots, fresh);
    assert.throws(() => disablePack(store, 'official.other'), /current state is installed/);
    assert.throws(() => enablePack(store, 'official.missing'), /not installed/);
    store.close();
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});

test('identical packs are shared and re-install is idempotent; a conflicting digest is refused', () => {
  const { base, roots } = makeRoots();
  try {
    const store = openStore(':memory:');
    const first = makePack(base, 'one');
    const result = install(store, roots, first);
    const again = planPackInstall(store, roots, makePack(base, 'two'));
    assert.equal(again.alreadyInstalled, true);
    assert.equal(again.netNewBytes, 0);
    assert.equal(again.reusedBytes, again.measuredBytes);
    const reapplied = applyPackInstall(store, roots, again, { approved: true });
    assert.equal(reapplied.reused, true);
    assert.equal(store.listPackInstallations().length, 1);

    const changed = makePack(base, 'three', {}, { 'README.md': '# Different content\n' });
    assert.throws(() => planPackInstall(store, roots, changed), (err: unknown) => err instanceof PackLifecycleError && err.code === 'conflict');
    assert.equal(store.listPackInstallations().length, 1);
    assert.equal(store.listPackInstallations()[0]?.digest, result.installation.digest);
    store.close();
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});

test('dependent references block removal; removing the referrer releases the shared copy (R-Q02)', () => {
  const { base, roots } = makeRoots();
  try {
    const store = openStore(':memory:');
    const depDir = makePack(base, 'dep', { id: 'official.base', version: '1.0.0', name: 'Base' });
    const dep = install(store, roots, depDir).installation;
    const missionDir = makePack(base, 'mission', {
      id: 'official.mission', name: 'Mission', type: 'mission',
      dependencies: [{ id: 'official.base', version: '^1.0.0', optional: false }],
    });
    const missionPlan = planPackInstall(store, roots, missionDir);
    assert.equal(missionPlan.referencesToAdd.length, 1);
    const mission = applyPackInstall(store, roots, missionPlan, { approved: true }).installation;
    assert.equal(store.listPackReferences({ packId: 'official.base' }).length, 1);
    assert.equal(listPackViews(store, roots).find((v) => v.id === 'official.base')?.visibleState, 'installed');

    const blocked = planPackRemove(store, roots, 'official.base');
    assert.equal(blocked.ok, false);
    assert.match(blocked.blockers.join(' '), /official\.mission/);
    assert.throws(() => applyPackRemove(store, roots, blocked, { approved: true }), /cannot be removed/);

    const missionRemove = planPackRemove(store, roots, 'official.mission');
    assert.equal(missionRemove.ok, true);
    const removedMission = applyPackRemove(store, roots, missionRemove, { approved: true });
    assert.ok(removedMission.reclaimedBytes > 0);
    assert.equal(store.listPackReferences({ packId: 'official.base' }).length, 0);
    assert.ok(!existsSync(packDirectory(roots, mission.id, mission.version, mission.digest)));

    const depRemove = planPackRemove(store, roots, 'official.base');
    assert.equal(depRemove.ok, true);
    applyPackRemove(store, roots, depRemove, { approved: true });
    assert.ok(!existsSync(packDirectory(roots, dep.id, dep.version, dep.digest)));
    assert.equal(store.listPackInstallations().length, 0);
    store.close();
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});

test('active packs refuse removal with the state named; pinned references refuse too', () => {
  const { base, roots } = makeRoots();
  try {
    const store = openStore(':memory:');
    install(store, roots, makePack(base, 'src'));
    enablePack(store, 'official.course');
    const active = planPackRemove(store, roots, 'official.course');
    assert.equal(active.ok, false);
    assert.match(active.blockers[0] ?? '', /state active/);
    disablePack(store, 'official.course');
    const inst = store.listPackInstallations()[0]!;
    store.insertPackReference({ packId: inst.id, packVersion: inst.version, packDigest: inst.digest, referrerKind: 'learner', referrerId: 'instance-1', pinned: true });
    const pinned = planPackRemove(store, roots, 'official.course');
    assert.equal(pinned.ok, false);
    assert.match(pinned.blockers.join(' '), /pinned/);
    store.close();
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});

test('local import refuses yaml manifests, symlinks, hardlinks, executables, secret content and bad names', () => {
  const { base, roots } = makeRoots();
  try {
    const store = openStore(':memory:');
    const yamlDir = join(base, 'yaml');
    mkdirSync(yamlDir);
    writeFileSync(join(yamlDir, 'pack.yaml'), 'id: official.yaml\n');
    assert.throws(() => planPackInstall(store, roots, yamlDir), /pack\.json is missing/);

    const secretDir = makePack(base, 'secret', {}, { 'notes.md': `key ${'sk-'}${'abcdefghijklmnopqrst'} here\n` });
    assert.throws(() => planPackInstall(store, roots, secretDir), /secret-shaped content/);

    const execDir = makePack(base, 'exec', {}, { 'run.sh': '#!/bin/sh\necho hi\n' });
    assert.throws(() => planPackInstall(store, roots, execDir), /executable extension/);

    const magicDir = makePack(base, 'magic', {}, { 'notes.md': '' });
    writeFileSync(join(magicDir, 'notes.md'), Buffer.from([0x7f, 0x45, 0x4c, 0x46, 0, 0, 0, 0]));
    assert.throws(() => planPackInstall(store, roots, magicDir), /executable binary magic/);

    const linkDir = makePack(base, 'link');
    symlinkSync(join(linkDir, 'README.md'), join(linkDir, 'alias.md'));
    const refused = classifyPackFolder(linkDir);
    assert.equal(refused.ok, false);
    if (!refused.ok) assert.match(refused.issues.map((i) => i.reason).join(' '), /symlink refused/);

    const hardDir = makePack(base, 'hard');
    linkSync(join(hardDir, 'README.md'), join(hardDir, 'copy.md'));
    assert.throws(() => planPackInstall(store, roots, hardDir), /hardlink refused/);

    const reservedDir = makePack(base, 'reserved', {}, { 'CON.txt': 'x' });
    assert.throws(() => planPackInstall(store, roots, reservedDir), /Windows reserved/);
    assert.equal(store.listPackInstallations().length, 0);
    store.close();
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});

test('insufficient disk stops before any mutation and names need and free space', () => {
  const { base, roots } = makeRoots();
  try {
    const store = openStore(':memory:');
    const dir = makePack(base, 'src');
    assert.throws(
      () => planPackInstall(store, roots, dir, { freeBytes: 3 }),
      (err: unknown) => err instanceof PackLifecycleError && err.code === 'insufficient-disk' && /need \d+ bytes/.test(err.message) && /3 bytes free/.test(err.message),
    );
    assert.equal(store.listPackInstallations().length, 0);
    assert.ok(!existsSync(join(roots.data, 'packs')));
    store.close();
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});

test('clean is dry-run by default; --apply deletes only removable packs, staging and orphans, never user data', () => {
  const { base, roots } = makeRoots();
  try {
    const store = openStore(':memory:');
    install(store, roots, makePack(base, 'keep', { id: 'official.keep', name: 'Keep' }));
    install(store, roots, makePack(base, 'drop', { id: 'official.drop', name: 'Drop' }));
    enablePack(store, 'official.keep');
    const stagingOrphan = join(stagingRootOf(roots), 'old-tx');
    mkdirSync(stagingOrphan, { recursive: true });
    writeFileSync(join(stagingOrphan, 'junk.bin'), 'junk');
    const orphanPack = join(roots.data, 'packs', 'official.orphan', '1.0.0-abc');
    mkdirSync(orphanPack, { recursive: true });
    writeFileSync(join(orphanPack, 'pack.json'), '{}');
    const userData = join(roots.data, 'projects', 'my-project', 'README.md');
    mkdirSync(join(userData, '..'), { recursive: true });
    writeFileSync(userData, 'my work');

    const plan = planPackClean(store, roots);
    assert.ok(plan.candidates.some((c) => c.kind === 'removable-pack' && c.id === 'official.drop'));
    assert.ok(plan.candidates.some((c) => c.kind === 'staging' && c.path === stagingOrphan));
    assert.ok(plan.candidates.some((c) => c.kind === 'orphan-pack' && c.path === orphanPack));
    assert.ok(!plan.candidates.some((c) => c.kind === 'removable-pack' && c.id === 'official.keep'));
    assert.ok(plan.reclaimableBytes > 0);
    // Bare clean (no approval) deletes nothing.
    assert.throws(() => applyPackClean(store, roots, plan, { approved: false }), /not given/);
    assert.ok(existsSync(stagingOrphan));
    assert.ok(existsSync(orphanPack));

    const applied = applyPackClean(store, roots, plan, { approved: true });
    assert.equal(applied.reclaimedBytes, plan.reclaimableBytes);
    assert.ok(!existsSync(stagingOrphan));
    assert.ok(!existsSync(orphanPack));
    assert.ok(listPackViews(store, roots).some((v) => v.id === 'official.keep'));
    assert.ok(!listPackViews(store, roots).some((v) => v.id === 'official.drop'));
    assert.equal(readFileSync(userData, 'utf8'), 'my work');
    store.close();
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});

test('reconciliation rolls back incomplete journals, clears staging only and reports orphans and missing directories', () => {
  const { base, roots } = makeRoots();
  try {
    const store = openStore(':memory:');
    const applied = install(store, roots, makePack(base, 'src'));
    store.insertPackOperation({ id: 'op-incomplete', kind: 'install', state: 'staging', plannedBytes: 10 });
    const staging = join(stagingRootOf(roots), 'op-incomplete');
    mkdirSync(staging, { recursive: true });
    writeFileSync(join(staging, 'partial'), 'x');
    const orphan = join(roots.data, 'packs', 'official.orphan', '9.9.9-deadbeef1234');
    mkdirSync(orphan, { recursive: true });
    rmSync(applied.directory, { recursive: true, force: true });

    const report = reconcilePackStorage(store, roots);
    assert.deepEqual(report.rolledBackOperations, ['op-incomplete']);
    assert.equal(store.listPackOperations().find((o) => o.id === 'op-incomplete')?.state, 'rolled-back');
    assert.ok(!existsSync(staging));
    assert.deepEqual(report.orphanPackDirectories, [orphan]);
    assert.ok(existsSync(orphan), 'reconciliation never deletes from <data>/packs');
    assert.equal(report.missingDirectories.length, 1);
    assert.match(report.notes.join(' '), /reinstall or remove/);
    store.close();
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});
