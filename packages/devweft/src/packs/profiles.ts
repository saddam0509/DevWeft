// Install profiles (R-Q05): five editable profiles over one core. Profiles are
// named lists of pack ids plus an optional-runtime flag stored in the Store.
// Applying a profile goes through R-Q02 plan→apply; a profile never grants a
// permission, widens spend, changes config presets or fetches anything.
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import type { DataRoots } from '../platform/index.ts';
import type {
  InstallProfileRecord,
  StoredPackInstallation,
  Store,
  UpsertInstallProfileInput,
} from '../store/index.ts';
import {
  PackLifecycleError,
  applyPackInstall,
  applyPackRemove,
  measureDirectoryBytes,
  packStorageTotals,
  planPackInstall,
  planPackRemove,
  type PackInstallPlan,
  type PackRemovePlan,
} from './lifecycle.ts';

/** Core components shipped in every build (Essential is core only). */
export const CORE_COMPONENTS = ['controller', 'cli', 'tui', 'web-ui', 'store', 'policy', 'pack-services'] as const;
/** Optional components: never core, never in Essential without an explicit profile naming them. */
export const OPTIONAL_COMPONENTS = ['learning-runtime', 'course-packs', 'media-datasets', 'models', 'containers', 'engineering-adapters', 'authoring-tools'] as const;

export const PROFILE_LIMITS = { maxPackIds: 64, maxIdChars: 128, maxNameChars: 80, maxDescriptionChars: 400 } as const;

export const PROFILE_FIELDS = ['id', 'name', 'description', 'packIds', 'requiresLearningRuntime'] as const;

export const BUILTIN_PROFILE_IDS = ['essential', 'student', 'professional', 'educator', 'custom'] as const;
export type BuiltinProfileId = (typeof BUILTIN_PROFILE_IDS)[number];

export interface BuiltinProfileBaseline {
  id: BuiltinProfileId;
  name: string;
  description: string;
  packIds: string[];
  requiresLearningRuntime: boolean;
}

export const BUILTIN_PROFILES: readonly BuiltinProfileBaseline[] = [
  {
    id: 'essential',
    name: 'Essential',
    description: 'Core only: controller, CLI/TUI/Web UI, store, policy and pack services. No packs, models or runtime.',
    packIds: [],
    requiresLearningRuntime: false,
  },
  {
    id: 'student',
    name: 'Student',
    description: 'Essential plus the optional learning runtime and selected starter challenge and mission packs.',
    packIds: [],
    requiresLearningRuntime: true,
  },
  {
    id: 'professional',
    name: 'Professional',
    description: 'Essential plus selected engineering adapters; no course packs.',
    packIds: [],
    requiresLearningRuntime: false,
  },
  {
    id: 'educator',
    name: 'Educator',
    description: 'Essential plus selected authoring, assessment and curriculum packs.',
    packIds: [],
    requiresLearningRuntime: false,
  },
  {
    id: 'custom',
    name: 'Custom',
    description: 'An explicit per-pack selection with previewed permission, size and dependency effects.',
    packIds: [],
    requiresLearningRuntime: false,
  },
];

export type ProfileErrorCode = 'not-found' | 'invalid-profile' | 'not-approved' | 'blocked' | 'pack-conflict';

export class ProfileError extends Error {
  readonly code: ProfileErrorCode;
  constructor(code: ProfileErrorCode, message: string) {
    super(message);
    this.name = 'ProfileError';
    this.code = code;
  }
}

/** Packs are always optional; a pack manifest can never declare itself core. */
export function classifyPackComponent(): 'optional' {
  return 'optional';
}

export function assertPackNotCore(manifest: Record<string, unknown>): void {
  if (manifest.core === true || manifest.component === 'core') {
    throw new ProfileError('invalid-profile', 'a pack manifest cannot declare itself core; packs are optional components');
  }
}

/** Closed-field validation for profile drafts (same hand-written style as R-Q01). */
export function validateProfileDraft(input: unknown, opts: { allowId: boolean } = { allowId: false }): {
  id?: string;
  name?: string;
  description?: string;
  packIds?: string[];
  requiresLearningRuntime?: boolean;
} {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) {
    throw new ProfileError('invalid-profile', 'profile draft must be an object');
  }
  const record = input as Record<string, unknown>;
  const allowed = new Set<string>(opts.allowId ? PROFILE_FIELDS : PROFILE_FIELDS.filter((f) => f !== 'id'));
  for (const key of Object.keys(record)) {
    if (!allowed.has(key)) throw new ProfileError('invalid-profile', `unknown profile field: ${key}`);
  }
  const out: { id?: string; name?: string; description?: string; packIds?: string[]; requiresLearningRuntime?: boolean } = {};
  if (record.id !== undefined) {
    if (typeof record.id !== 'string' || !/^[a-z][a-z0-9-]{0,31}$/.test(record.id)) {
      throw new ProfileError('invalid-profile', 'profile id must be lower-case letters, digits and hyphens');
    }
    out.id = record.id;
  }
  if (record.name !== undefined) {
    if (typeof record.name !== 'string' || record.name.trim() === '' || record.name.length > PROFILE_LIMITS.maxNameChars) {
      throw new ProfileError('invalid-profile', `profile name must be 1..${PROFILE_LIMITS.maxNameChars} characters`);
    }
    out.name = record.name.trim();
  }
  if (record.description !== undefined) {
    if (typeof record.description !== 'string' || record.description.length > PROFILE_LIMITS.maxDescriptionChars) {
      throw new ProfileError('invalid-profile', `profile description must be at most ${PROFILE_LIMITS.maxDescriptionChars} characters`);
    }
    out.description = record.description;
  }
  if (record.requiresLearningRuntime !== undefined) {
    if (typeof record.requiresLearningRuntime !== 'boolean') {
      throw new ProfileError('invalid-profile', 'requiresLearningRuntime must be a boolean');
    }
    out.requiresLearningRuntime = record.requiresLearningRuntime;
  }
  if (record.packIds !== undefined) {
    if (!Array.isArray(record.packIds)) throw new ProfileError('invalid-profile', 'packIds must be an array of pack ids');
    if (record.packIds.length > PROFILE_LIMITS.maxPackIds) {
      throw new ProfileError('invalid-profile', `packIds has ${record.packIds.length} entries; the limit is ${PROFILE_LIMITS.maxPackIds}`);
    }
    const seen = new Set<string>();
    const ids: string[] = [];
    for (const raw of record.packIds) {
      if (typeof raw !== 'string' || raw.length === 0 || raw.length > PROFILE_LIMITS.maxIdChars || !/^[a-z0-9][a-z0-9._-]*$/i.test(raw)) {
        throw new ProfileError('invalid-profile', `invalid pack id in profile: ${String(raw)}`);
      }
      if (seen.has(raw)) continue;
      seen.add(raw);
      ids.push(raw);
    }
    out.packIds = ids;
  }
  return out;
}

function builtinFor(id: string): BuiltinProfileBaseline | undefined {
  return BUILTIN_PROFILES.find((p) => p.id === id);
}

/** List the stored profiles; seeds built-ins when the Store is empty (restart-safe). */
export function listProfiles(store: Store): InstallProfileRecord[] {
  const existing = store.listInstallProfiles();
  if (existing.length > 0) return existing;
  return BUILTIN_PROFILES.map((p) =>
    store.upsertInstallProfile({ ...p, builtIn: true, edited: false }),
  );
}

export function getProfile(store: Store, id: string): InstallProfileRecord {
  listProfiles(store);
  const found = store.getInstallProfile(id);
  if (!found) throw new ProfileError('not-found', `profile not found: ${id}`);
  return found;
}

/**
 * Edit one stored profile. Built-in edits set `edited` when the draft diverges
 * from the built-in baseline. Editing never installs or removes a pack.
 */
export function editProfile(store: Store, id: string, draft: unknown): InstallProfileRecord {
  const current = getProfile(store, id);
  const validated = validateProfileDraft(draft);
  const next: UpsertInstallProfileInput = {
    id: current.id,
    name: validated.name ?? current.name,
    description: validated.description ?? current.description,
    packIds: validated.packIds ?? current.packIds,
    requiresLearningRuntime: validated.requiresLearningRuntime ?? current.requiresLearningRuntime,
    builtIn: current.builtIn,
    edited: false,
  };
  const baseline = builtinFor(current.id);
  if (baseline) {
    next.edited =
      next.name !== baseline.name ||
      next.description !== baseline.description ||
      next.requiresLearningRuntime !== baseline.requiresLearningRuntime ||
      JSON.stringify(next.packIds) !== JSON.stringify(baseline.packIds);
  } else {
    next.edited = true;
  }
  return store.upsertInstallProfile(next);
}

export function appliedProfileId(store: Store): string {
  return store.getProfileState().appliedProfileId;
}

export interface ProfilePlanPack {
  id: string;
  installed: boolean;
  versions: string[];
  state?: string;
  tier?: string;
  measuredBytes: number | null;
  permissions: { network: boolean; shell: boolean; externalWrite: boolean; modelUse: string };
  cost: 'none' | 'model-may-cost';
  sharedWith: string[];
  dependencies: string[];
}

export interface ProfilePlanMissing {
  id: string;
  reason: string;
}

export interface ProfilePlanRemoval {
  id: string;
  version: string;
  digest: string;
  measuredBytes: number | null;
  pinned: boolean;
  blockers: string[];
  removePlan: PackRemovePlan;
}

export interface ProfilePlan {
  profileId: string;
  profileName: string;
  toKeep: ProfilePlanPack[];
  toAdd: ProfilePlanPack[];
  missing: ProfilePlanMissing[];
  shared: string[];
  toRemove: ProfilePlanRemoval[];
  staging: { peakStagingBytes: number; reusedBytes: number };
  freeBytes: number | null;
  blockers: string[];
  installPlans: PackInstallPlan[];
  removePlans: PackRemovePlan[];
  requiresLearningRuntime: boolean;
  runtime: { required: boolean; present: boolean; status: 'ready' | 'bundled-not-enabled' | 'unavailable-in-this-form'; note: string };
  networkDownloads: number;
  budget: { set: false; note: string };
  grants: string[];
  spendWidened: false;
  presetsChanged: false;
}

export interface ProfilePlanOptions {
  sourceDirs?: Record<string, string>;
  runtimePresent?: boolean;
  freeBytes?: number;
  policy?: 'free-only' | 'standard';
}

function packFacts(installation: StoredPackInstallation): Pick<ProfilePlanPack, 'measuredBytes' | 'permissions' | 'cost' | 'dependencies'> {
  const manifest = installation.manifest as Record<string, unknown>;
  const req = (typeof manifest.permissionsRequested === 'object' && manifest.permissionsRequested !== null
    ? manifest.permissionsRequested
    : {}) as Record<string, unknown>;
  const modelUse = typeof req.modelUse === 'string' ? req.modelUse : 'none';
  const deps = Array.isArray(manifest.dependencies)
    ? manifest.dependencies
        .map((d) => (typeof d === 'object' && d !== null && typeof (d as { id?: unknown }).id === 'string' ? (d as { id: string }).id : null))
        .filter((d): d is string => d !== null)
    : [];
  return {
    measuredBytes: installation.measuredBytes,
    permissions: {
      network: req.network === true,
      shell: req.shell === true,
      externalWrite: req.externalWrite === true,
      modelUse,
    },
    cost: modelUse === 'none' || modelUse === 'eligible-only' ? 'none' : 'model-may-cost',
    dependencies: deps,
  };
}

/** Build the diff plan for applying a profile. Read-only: never writes or fetches. */
export function buildProfilePlan(store: Store, roots: DataRoots, profileId: string, options: ProfilePlanOptions = {}): ProfilePlan {
  const profile = getProfile(store, profileId);
  const all = store.listPackInstallations();
  const installsFor = (id: string) => all.filter((p) => p.id === id);
  const otherProfiles = listProfiles(store).filter((p) => p.id !== profile.id);
  const sharedWith = (id: string) => otherProfiles.filter((p) => p.packIds.includes(id)).map((p) => p.id);
  const blockers: string[] = [];
  const toKeep: ProfilePlanPack[] = [];
  const toAdd: ProfilePlanPack[] = [];
  const missing: ProfilePlanMissing[] = [];
  const installPlans: PackInstallPlan[] = [];
  let peakStagingBytes = 0;
  let reusedBytes = 0;

  for (const id of profile.packIds) {
    const installed = installsFor(id);
    if (installed.length > 0) {
      const main = installed[0]!;
      const facts = packFacts(main);
      if (options.policy === 'free-only' && facts.cost === 'model-may-cost') {
        blockers.push(`pack ${id} requires a paid or unknown-eligibility model and free-only mode refuses it; no free alternative is recorded`);
      }
      toKeep.push({
        id,
        installed: true,
        versions: installed.map((p) => p.version),
        ...(main.state !== undefined ? { state: main.state } : {}),
        tier: main.tier,
        ...facts,
        sharedWith: sharedWith(id),
      });
      continue;
    }
    const sourceDir = options.sourceDirs?.[id];
    if (!sourceDir) {
      missing.push({ id, reason: 'not available locally; no registry is configured (OA-29), so nothing was fetched' });
      continue;
    }
    try {
      const plan = planPackInstall(store, roots, sourceDir, options.freeBytes !== undefined ? { freeBytes: options.freeBytes } : {});
      if (plan.alreadyInstalled) {
        toKeep.push({
          id,
          installed: true,
          versions: [plan.manifest.version],
          measuredBytes: plan.measuredBytes,
          ...packPlanFacts(plan),
          sharedWith: sharedWith(id),
        });
        continue;
      }
      const facts = packPlanFacts(plan);
      if (options.policy === 'free-only' && facts.cost === 'model-may-cost') {
        blockers.push(`pack ${id} requires a paid or unknown-eligibility model and free-only mode refuses it; no free alternative is recorded`);
      }
      installPlans.push(plan);
      peakStagingBytes += plan.peakStagingBytes;
      reusedBytes += plan.reusedBytes;
      toAdd.push({
        id,
        installed: false,
        versions: [plan.manifest.version],
        measuredBytes: plan.measuredBytes,
        ...facts,
        sharedWith: sharedWith(id),
      });
    } catch (err) {
      if (err instanceof PackLifecycleError) {
        if (err.code === 'not-approved') throw err;
        blockers.push(`pack ${id}: ${err.message}`);
      } else {
        throw err;
      }
    }
  }

  const toRemove: ProfilePlanRemoval[] = [];
  const removePlans: PackRemovePlan[] = [];
  const wanted = new Set(profile.packIds);
  const seenRemoval = new Set<string>();
  for (const installation of all) {
    if (wanted.has(installation.id)) continue;
    const key = `${installation.id}@${installation.version}@${installation.digest}`;
    if (seenRemoval.has(key)) continue;
    seenRemoval.add(key);
    const removePlan = planPackRemove(store, roots, installation.id, installation.version, installation.digest);
    removePlans.push(removePlan);
    toRemove.push({
      id: installation.id,
      version: installation.version,
      digest: installation.digest,
      measuredBytes: installation.measuredBytes,
      pinned: removePlan.blockers.some((b) => /pinned/i.test(b)),
      blockers: removePlan.blockers,
      removePlan,
    });
  }

  const runtimePresent = options.runtimePresent ?? false;
  const runtime = profile.requiresLearningRuntime
    ? runtimePresent
      ? { required: true, present: true, status: 'ready' as const, note: 'optional learning runtime is present; no download is needed' }
      : {
          required: true,
          present: false,
          status: 'bundled-not-enabled' as const,
          note: 'the optional learning runtime is bundled in the SEA binary (OA-30) and stays off until this profile is applied with explicit approval; source builds do not include it and nothing is downloaded',
        }
    : { required: false, present: runtimePresent, status: runtimePresent ? ('ready' as const) : ('unavailable-in-this-form' as const), note: 'this profile needs no learning runtime' };

  const freeBytes = options.freeBytes !== undefined ? options.freeBytes : null;
  if (freeBytes !== null && freeBytes < peakStagingBytes) {
    blockers.push(`free disk space ${freeBytes} bytes is below the measured peak temporary need ${peakStagingBytes} bytes`);
  }

  return {
    profileId: profile.id,
    profileName: profile.name,
    toKeep,
    toAdd,
    missing,
    shared: [...new Set(profile.packIds.filter((id) => sharedWith(id).length > 0))],
    toRemove,
    staging: { peakStagingBytes, reusedBytes },
    freeBytes,
    blockers,
    installPlans,
    removePlans,
    requiresLearningRuntime: profile.requiresLearningRuntime,
    runtime,
    networkDownloads: 0,
    budget: { set: false, note: 'no per-profile budget is set (OA-34 report-only); free space is shown against the measured need only' },
    grants: [],
    spendWidened: false,
    presetsChanged: false,
  };
}

function packPlanFacts(plan: PackInstallPlan): Pick<ProfilePlanPack, 'permissions' | 'cost' | 'dependencies'> {
  const manifest = plan.manifest as unknown as Record<string, unknown>;
  const req = (typeof manifest.permissionsRequested === 'object' && manifest.permissionsRequested !== null
    ? manifest.permissionsRequested
    : {}) as Record<string, unknown>;
  const modelUse = typeof req.modelUse === 'string' ? req.modelUse : 'none';
  const deps = Array.isArray(manifest.dependencies)
    ? manifest.dependencies
        .map((d) => (typeof d === 'object' && d !== null && typeof (d as { id?: unknown }).id === 'string' ? (d as { id: string }).id : null))
        .filter((d): d is string => d !== null)
    : [];
  return {
    permissions: {
      network: req.network === true,
      shell: req.shell === true,
      externalWrite: req.externalWrite === true,
      modelUse,
    },
    cost: modelUse === 'none' || modelUse === 'eligible-only' ? 'none' : 'model-may-cost',
    dependencies: deps,
  };
}

export interface ProfileApplyResult {
  appliedProfileId: string;
  plan: ProfilePlan;
  added: Array<{ id: string; version: string; digest: string }>;
  removed: Array<{ id: string; version: string; digest: string }>;
  skippedRemovals: Array<{ id: string; blockers: string[] }>;
}

/**
 * Apply a profile through R-Q02: additions stage→verify→commit, removals are
 * reference-aware, and the profile pointer flips last. `approved: true` is
 * required; without it nothing changes. No grant is recorded and no preset is
 * touched.
 */
export function applyProfile(store: Store, roots: DataRoots, profileId: string, options: ProfilePlanOptions & { approved: boolean }): ProfileApplyResult {
  if (options.approved !== true) {
    throw new ProfileError('not-approved', 'profile changes require explicit approval; nothing changed');
  }
  const plan = buildProfilePlan(store, roots, profileId, options);
  if (plan.blockers.length > 0) {
    throw new ProfileError('blocked', `profile ${profileId} is blocked: ${plan.blockers.join('; ')}`);
  }
  const added: ProfileApplyResult['added'] = [];
  for (const installPlan of plan.installPlans) {
    const result = applyPackInstall(store, roots, installPlan, { approved: true });
    const inst = result.installation;
    added.push({ id: installPlan.manifest.id, version: installPlan.manifest.version, digest: inst ? inst.digest : installPlan.digest });
  }
  const removed: ProfileApplyResult['removed'] = [];
  const skippedRemovals: ProfileApplyResult['skippedRemovals'] = [];
  for (const removal of plan.toRemove) {
    if (removal.blockers.length > 0) {
      skippedRemovals.push({ id: removal.id, blockers: removal.blockers });
      continue;
    }
    const fresh = planPackRemove(store, roots, removal.id, removal.version, removal.digest);
    if (!fresh.ok) {
      skippedRemovals.push({ id: removal.id, blockers: fresh.blockers });
      continue;
    }
    applyPackRemove(store, roots, fresh, { approved: true });
    removed.push({ id: removal.id, version: removal.version, digest: removal.digest });
  }
  const state = store.setAppliedProfile(profileId);
  return { appliedProfileId: state.appliedProfileId, plan, added, removed, skippedRemovals };
}

/** Preview a Custom edit without persisting or changing anything. */
export function previewCustomProfile(store: Store, roots: DataRoots, draftPackIds: string[], options: ProfilePlanOptions = {}): { draft: { packIds: string[] }; plan: ProfilePlan } {
  const validated = validateProfileDraft({ packIds: draftPackIds });
  const packIds = validated.packIds ?? [];
  const draftProfile: InstallProfileRecord = {
    id: 'custom',
    name: 'Custom',
    description: 'preview',
    packIds,
    requiresLearningRuntime: false,
    builtIn: true,
    edited: true,
    updatedAt: 0,
  };
  const all = store.listPackInstallations();
  const installsFor = (id: string) => all.filter((p) => p.id === id);
  const others = listProfiles(store).filter((p) => p.id !== 'custom');
  const sharedWith = (id: string) => others.filter((p) => p.packIds.includes(id)).map((p) => p.id);
  const blockers: string[] = [];
  const toKeep: ProfilePlanPack[] = [];
  const toAdd: ProfilePlanPack[] = [];
  const missing: ProfilePlanMissing[] = [];
  const installPlans: PackInstallPlan[] = [];
  let peakStagingBytes = 0;
  let reusedBytes = 0;
  for (const id of packIds) {
    const installed = installsFor(id);
    if (installed.length > 0) {
      const main = installed[0]!;
      const facts = packFacts(main);
      if (options.policy === 'free-only' && facts.cost === 'model-may-cost') blockers.push(`pack ${id} requires a paid or unknown-eligibility model and free-only mode refuses it`);
      toKeep.push({ id, installed: true, versions: installed.map((p) => p.version), state: main.state, tier: main.tier, ...facts, sharedWith: sharedWith(id) });
      continue;
    }
    const sourceDir = options.sourceDirs?.[id];
    if (!sourceDir) {
      missing.push({ id, reason: 'not available locally; no registry is configured (OA-29), so nothing was fetched' });
      continue;
    }
    try {
      const plan = planPackInstall(store, roots, sourceDir, options.freeBytes !== undefined ? { freeBytes: options.freeBytes } : {});
      const facts = packPlanFacts(plan);
      if (options.policy === 'free-only' && facts.cost === 'model-may-cost') blockers.push(`pack ${id} requires a paid or unknown-eligibility model and free-only mode refuses it`);
      installPlans.push(plan);
      peakStagingBytes += plan.peakStagingBytes;
      reusedBytes += plan.reusedBytes;
      toAdd.push({ id, installed: false, versions: [plan.manifest.version], measuredBytes: plan.measuredBytes, ...facts, sharedWith: sharedWith(id) });
    } catch (err) {
      if (err instanceof PackLifecycleError) blockers.push(`pack ${id}: ${err.message}`);
      else throw err;
    }
  }
  const wanted = new Set(packIds);
  const toRemove: ProfilePlanRemoval[] = [];
  const removePlans: PackRemovePlan[] = [];
  for (const installation of all) {
    if (wanted.has(installation.id)) continue;
    const removePlan = planPackRemove(store, roots, installation.id, installation.version, installation.digest);
    removePlans.push(removePlan);
    toRemove.push({
      id: installation.id,
      version: installation.version,
      digest: installation.digest,
      measuredBytes: installation.measuredBytes,
      pinned: removePlan.blockers.some((b) => /pinned/i.test(b)),
      blockers: removePlan.blockers,
      removePlan,
    });
  }
  const freeBytes = options.freeBytes !== undefined ? options.freeBytes : null;
  if (freeBytes !== null && freeBytes < peakStagingBytes) blockers.push(`free disk space ${freeBytes} bytes is below the measured peak temporary need ${peakStagingBytes} bytes`);
  const plan: ProfilePlan = {
    profileId: draftProfile.id,
    profileName: draftProfile.name,
    toKeep,
    toAdd,
    missing,
    shared: [...new Set(packIds.filter((id) => sharedWith(id).length > 0))],
    toRemove,
    staging: { peakStagingBytes, reusedBytes },
    freeBytes,
    blockers,
    installPlans,
    removePlans,
    requiresLearningRuntime: false,
    runtime: { required: false, present: false, status: 'unavailable-in-this-form', note: 'Custom needs no learning runtime' },
    networkDownloads: 0,
    budget: { set: false, note: 'no per-profile budget is set (OA-34 report-only); free space is shown against the measured need only' },
    grants: [],
    spendWidened: false,
    presetsChanged: false,
  };
  return { draft: { packIds }, plan };
}

export interface ProfileStorageEntry {
  id: string;
  versions: string[];
  measuredBytes: number | null;
  shared: boolean;
  sharedWith: string[];
}

export interface ProfileStorageReport {
  appliedProfileId: string;
  profiles: Array<{ id: string; name: string; applied: boolean; packs: ProfileStorageEntry[] }>;
  totals: {
    installedBytes: number;
    packs: number;
    stagingBytes: number | null;
    cacheBytes: number | null;
    userOwnedBytes: number | null;
    externalTools: { measured: false; note: string };
    unknownCount: number;
  };
  note: string;
}

function userOwnedBytesOf(roots: DataRoots): number | null {
  try {
    if (!existsSync(roots.data)) return null;
    let total = 0;
    for (const name of readdirSync(roots.data)) {
      if (name === 'packs' || name === 'devweft.db' || name.startsWith('devweft.db-')) continue;
      const measured = measureDirectoryBytes(join(roots.data, name));
      if (measured === null) return null;
      total += measured;
    }
    return total;
  } catch {
    return null;
  }
}

/** Per-profile disk projection over R-Q02 accounting; shared packs count once in totals. */
export function profileStorageReport(store: Store, roots: DataRoots): ProfileStorageReport {
  const profiles = listProfiles(store);
  const applied = appliedProfileId(store);
  const installations = store.listPackInstallations();
  const totals = packStorageTotals(store, roots);
  let unknownCount = 0;
  const views = profiles.map((profile) => {
    const otherProfiles = profiles.filter((p) => p.id !== profile.id);
    const packs: ProfileStorageEntry[] = [];
    for (const id of profile.packIds) {
      const installed = installations.filter((p) => p.id === id);
      const otherIds = otherProfiles.filter((p) => p.packIds.includes(id)).map((p) => p.id);
      const measured = installed.reduce<number | null>((sum, p) => {
        if (sum === null || p.measuredBytes === null) return null;
        return sum + p.measuredBytes;
      }, 0);
      const measuredBytes = installed.length === 0 ? null : measured;
      if (measuredBytes === null) unknownCount += 1;
      packs.push({
        id,
        versions: installed.map((p) => p.version),
        measuredBytes,
        shared: otherIds.length > 0,
        sharedWith: otherIds,
      });
    }
    return { id: profile.id, name: profile.name, applied: profile.id === applied, packs };
  });
  const userOwnedBytes = userOwnedBytesOf(roots);
  return {
    appliedProfileId: applied,
    profiles: views,
    totals: {
      installedBytes: totals.installedBytes,
      packs: totals.packs,
      stagingBytes: totals.stagingBytes,
      cacheBytes: totals.cacheBytes,
      userOwnedBytes,
      externalTools: { measured: false, note: 'external tools are tracked separately and not measured here' },
      unknownCount,
    },
    note: 'shared packs are labelled and counted once in totals; unknown sizes are never shown as 0',
  };
}

/** Doctor-facing summary: applied profile, measured core bytes and baseline pointer. */
export function profileDoctorSummary(store: Store, roots: DataRoots): {
  appliedProfileId: string;
  profileName: string;
  packs: number;
  installedPackBytes: number;
  coreBytes: number | null;
  baseline: string | null;
  downloads: 0;
  budgetSet: false;
} {
  const state = store.getProfileState();
  listProfiles(store);
  const profile = store.getInstallProfile(state.appliedProfileId) ?? store.getInstallProfile('essential');
  const totals = packStorageTotals(store, roots);
  return {
    appliedProfileId: state.appliedProfileId,
    profileName: profile ? profile.name : state.appliedProfileId,
    packs: totals.packs,
    installedPackBytes: totals.installedBytes,
    coreBytes: null,
    baseline: state.baselineLabel,
    downloads: 0,
    budgetSet: false,
  };
}
