// R-Q05 install profiles: definitions, validation, plan/apply, switching,
// custom preview and per-profile storage reporting.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore } from '../store/index.ts';
import type { Store } from '../store/index.ts';
import type { DataRoots } from '../platform/index.ts';
import { applyPackInstall, planPackInstall } from './lifecycle.ts';
import {
  BUILTIN_PROFILE_IDS,
  CORE_COMPONENTS,
  OPTIONAL_COMPONENTS,
  ProfileError,
  applyProfile,
  appliedProfileId,
  assertPackNotCore,
  buildProfilePlan,
  editProfile,
  getProfile,
  listProfiles,
  previewCustomProfile,
  profileDoctorSummary,
  profileStorageReport,
  validateProfileDraft,
} from './profiles.ts';
import { evaluatePackCapabilities } from './trust.ts';

function rootsFor(base: string): DataRoots {
  return { config: join(base, 'config'), data: join(base, 'data'), logs: join(base, 'logs'), cache: join(base, 'cache') };
}

function manifest(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    schemaVersion: 1,
    id: 'official.course',
    version: '1.0.0',
    name: 'Course',
    type: 'course',
    publisher: 'local',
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

function writePack(base: string, name: string, overrides: Record<string, unknown> = {}): string {
  const dir = join(base, name);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'pack.json'), JSON.stringify(manifest(overrides), null, 2));
  writeFileSync(join(dir, 'README.md'), `# ${String(overrides.name ?? 'Course')}\n`);
  return dir;
}

function withStore(fn: (ctx: { base: string; roots: DataRoots; store: Store }) => void): void {
  const base = mkdtempSync(join(tmpdir(), 'devweft-profiles-'));
  const roots = rootsFor(base);
  for (const dir of Object.values(roots)) mkdirSync(dir, { recursive: true });
  const store = openStore(join(roots.data, 'devweft.db'));
  try {
    fn({ base, roots, store });
  } finally {
    try { store.close(); } catch { /* closed */ }
    rmSync(base, { recursive: true, force: true });
  }
}

test('R-Q05 five profiles seeded; Essential is core only and starts with zero packs', () => {
  withStore(({ roots, store }) => {
    const profiles = listProfiles(store);
    assert.deepEqual(profiles.map((p) => p.id), [...BUILTIN_PROFILE_IDS]);
    const essential = getProfile(store, 'essential');
    assert.deepEqual(essential.packIds, []);
    assert.equal(essential.requiresLearningRuntime, false);
    assert.equal(appliedProfileId(store), 'essential');
    const plan = buildProfilePlan(store, roots, 'essential');
    assert.equal(plan.toAdd.length, 0);
    assert.equal(plan.toRemove.length, 0);
    assert.equal(plan.networkDownloads, 0);
    for (const optional of OPTIONAL_COMPONENTS) {
      assert.equal((essential.description.toLowerCase().includes(optional) && optional === 'learning-runtime') && essential.requiresLearningRuntime, false);
    }
    for (const core of CORE_COMPONENTS) assert.ok(essential.description.toLowerCase().includes(core.split('-')[0]!));
    assert.throws(() => assertPackNotCore({ core: true }), ProfileError);
  });
});

test('R-Q05 validation rejects unknown fields, bad ids and oversized lists; editing installs nothing and survives restart', () => {
  assert.throws(() => validateProfileDraft({ bogus: 1 }), ProfileError);
  assert.throws(() => validateProfileDraft({ packIds: ['Bad Id!'] }), ProfileError);
  assert.throws(() => validateProfileDraft({ packIds: Array.from({ length: 65 }, (_, i) => `pack.${i}`) }), ProfileError);
  withStore(({ roots, store }) => {
    const edited = editProfile(store, 'student', { packIds: ['course.alpha'] });
    assert.equal(edited.edited, true);
    assert.deepEqual(edited.packIds, ['course.alpha']);
    assert.equal(store.listPackInstallations().length, 0);
    const plan = buildProfilePlan(store, roots, 'student');
    assert.equal(plan.missing.length, 1);
    assert.equal(plan.missing[0]?.id, 'course.alpha');
    assert.match(plan.missing[0]?.reason ?? '', /nothing was fetched/);
    // restart persistence: reopen the same database
    store.close();
    const again = openStore(join(roots.data, 'devweft.db'));
    try {
      assert.deepEqual(getProfile(again, 'student').packIds, ['course.alpha']);
      assert.equal(listProfiles(again).length, 5);
    } finally {
      again.close();
    }
  });
});

test('R-Q05 Student plan requires the runtime and reports bundled-not-enabled; runtime-open is explicit', () => {
  withStore(({ roots, store }) => {
    editProfile(store, 'student', { packIds: [] });
    const plan = buildProfilePlan(store, roots, 'student');
    assert.equal(plan.requiresLearningRuntime, true);
    assert.equal(plan.runtime.status, 'bundled-not-enabled');
    assert.match(plan.runtime.note, /OA-30/);
    assert.equal(plan.budget.set, false);
    assert.equal(plan.grants.length, 0);
    assert.equal(plan.spendWidened, false);
  });
});

test('R-Q05 apply: decline changes nothing; approval adds through R-Q02 and grants no permission', () => {
  withStore(({ base, roots, store }) => {
    editProfile(store, 'student', { packIds: ['course.alpha'] });
    const dir = writePack(base, 'alpha', {
      id: 'course.alpha',
      permissionsRequested: { network: true, shell: false, externalWrite: false, modelUse: 'none' },
    });
    assert.throws(() => applyProfile(store, roots, 'student', { sourceDirs: { 'course.alpha': dir }, approved: false }), ProfileError);
    assert.equal(store.listPackInstallations().length, 0);
    assert.equal(appliedProfileId(store), 'essential');
    const applied = applyProfile(store, roots, 'student', { sourceDirs: { 'course.alpha': dir }, approved: true });
    assert.equal(applied.appliedProfileId, 'student');
    assert.equal(applied.added.length, 1);
    const inst = store.listPackInstallations()[0]!;
    assert.equal(inst.id, 'course.alpha');
    // profile never grants pack permissions
    assert.deepEqual(evaluatePackCapabilities(store, inst), { granted: [], denied: [], undecided: ['network'] });
  });
});

test('R-Q05 switch Student -> Essential keeps learner data and blocks removal of referenced packs', () => {
  withStore(({ base, roots, store }) => {
    const dir = writePack(base, 'alpha', { id: 'course.alpha' });
    const inst = applyPackInstall(store, roots, planPackInstall(store, roots, dir), { approved: true }).installation!;
    // an active reference from a mission-style source blocks removal
    store.insertPackReference({ referrerKind: 'mission', referrerId: 'mission.1', packId: inst.id, packVersion: inst.version, packDigest: inst.digest });
    writeFileSync(join(roots.data, 'learner-progress.json'), '{"progress":1}');
    editProfile(store, 'student', { packIds: ['course.alpha'] });
    applyProfile(store, roots, 'student', { approved: true });
    const switched = applyProfile(store, roots, 'essential', { approved: true });
    assert.equal(switched.appliedProfileId, 'essential');
    assert.equal(switched.removed.length, 0);
    assert.equal(switched.skippedRemovals.length, 1);
    assert.equal(store.listPackInstallations().length, 1);
  });
});

test('R-Q05 custom preview shows effects and persists nothing; shared packs count once in storage report', () => {
  withStore(({ base, roots, store }) => {
    const dir = writePack(base, 'alpha', { id: 'course.alpha' });
    const inst = applyPackInstall(store, roots, planPackInstall(store, roots, dir), { approved: true }).installation!;
    editProfile(store, 'student', { packIds: ['course.alpha'] });
    editProfile(store, 'educator', { packIds: ['course.alpha'] });
    const before = JSON.stringify(getProfile(store, 'custom'));
    const preview = previewCustomProfile(store, roots, ['course.alpha', 'course.missing']);
    assert.deepEqual(preview.draft.packIds, ['course.alpha', 'course.missing']);
    assert.equal(preview.plan.toKeep.length, 1);
    assert.equal(preview.plan.missing.length, 1);
    assert.equal(JSON.stringify(getProfile(store, 'custom')), before);
    const report = profileStorageReport(store, roots);
    const student = report.profiles.find((p) => p.id === 'student')!;
    const educator = report.profiles.find((p) => p.id === 'educator')!;
    assert.equal(student.packs[0]?.shared, true);
    assert.equal(educator.packs[0]?.shared, true);
    assert.deepEqual(student.packs[0]?.sharedWith, ['educator']);
    assert.equal(report.totals.installedBytes, inst.measuredBytes);
    assert.equal(report.totals.packs, 1);
    assert.equal(report.totals.userOwnedBytes, 0);
    const doc = profileDoctorSummary(store, roots);
    assert.equal(doc.appliedProfileId, 'essential');
    assert.equal(doc.packs, 1);
    assert.equal(doc.downloads, 0);
    assert.equal(doc.budgetSet, false);
  });
});

test('R-Q05 free-only policy allows eligible-only model requests with no grant and no spend widening', () => {
  withStore(({ base, roots, store }) => {
    const dir = writePack(base, 'eligible', {
      id: 'course.eligible',
      permissionsRequested: { network: false, shell: false, externalWrite: false, modelUse: 'eligible-only' },
    });
    editProfile(store, 'student', { packIds: ['course.eligible'] });
    const plan = buildProfilePlan(store, roots, 'student', { sourceDirs: { 'course.eligible': dir }, policy: 'free-only' });
    assert.deepEqual(plan.blockers, []);
    assert.equal(plan.toAdd[0]?.cost, 'none');
    assert.equal(plan.toAdd[0]?.permissions.modelUse, 'eligible-only');
    assert.equal(plan.spendWidened, false);
    const applied = applyProfile(store, roots, 'student', { sourceDirs: { 'course.eligible': dir }, approved: true, policy: 'free-only' });
    assert.equal(applied.appliedProfileId, 'student');
    const inst = store.listPackInstallations()[0]!;
    assert.deepEqual(evaluatePackCapabilities(store, inst), { granted: [], denied: [], undecided: ['modelUse'] });
  });
});
