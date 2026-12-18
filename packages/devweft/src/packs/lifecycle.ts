// Pack storage lifecycle (R-Q02): five visible states, measured plans,
// staged verified installs, reference-aware remove and dry-run-first clean,
// report-only reconciliation. The Store is the authority; pack bytes live
// under <data>/packs/ and disposable staging under <cache>/pack-staging/.
// No network, no registry, no new dependency.
import { createHash, randomUUID } from 'node:crypto';
import {
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  realpathSync,
  renameSync,
  rmSync,
  statfsSync,
} from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import type { DataRoots } from '../platform/index.ts';
import type {
  PackLifecycleState,
  StoredPackInstallation,
  StoredPackReference,
  Store,
} from '../store/index.ts';
import {
  PackAdmissionError,
  assertNoExecutables,
  classifyPackFolder,
  copyAdmittedTree,
  scanPackSecrets,
} from './admission.ts';
import type { PackEntry } from './admission.ts';
import { loadPackManifest } from './manifest.ts';
import type { PackManifest } from './manifest.ts';

export type PackVisibleState = 'available' | 'installed' | 'active' | 'disabled' | 'removable';

export type PackLifecycleErrorCode =
  | 'invalid-manifest'
  | 'admission-refused'
  | 'not-approved'
  | 'conflict'
  | 'insufficient-disk'
  | 'illegal-transition'
  | 'not-found'
  | 'ambiguous'
  | 'refused'
  | 'target-exists'
  | 'verification-failed';

export class PackLifecycleError extends Error {
  readonly code: PackLifecycleErrorCode;
  readonly issues: unknown;
  constructor(code: PackLifecycleErrorCode, message: string, issues?: unknown) {
    super(message);
    this.name = 'PackLifecycleError';
    this.code = code;
    this.issues = issues;
  }
}

export interface PackView {
  id: string;
  version: string;
  digest: string;
  state: PackLifecycleState;
  visibleState: PackVisibleState;
  measuredBytes: number;
  tier: StoredPackInstallation['tier'];
  manifest: Record<string, unknown>;
  referenceCount: number;
  pinned: boolean;
  directory: string;
}

export interface PackStorageTotals {
  packs: number;
  installedBytes: number;
  stagingBytes: number | null;
  cacheBytes: number | null;
}

export interface PackReferencePlan {
  packId: string;
  packVersion: string;
  packDigest: string;
  referrerKind: string;
  referrerId: string;
}

export interface PackInstallPlan {
  kind: 'install';
  manifest: PackManifest;
  sourceDir: string;
  digest: string;
  measuredBytes: number;
  reusedBytes: number;
  netNewBytes: number;
  peakStagingBytes: number;
  freeBytes: number | null;
  alreadyInstalled: boolean;
  existing: StoredPackInstallation | null;
  referencesToAdd: PackReferencePlan[];
  unmeasured: Array<{ label: string; size: 'unknown' }>;
}

export interface PackRemovePlan {
  kind: 'remove';
  id: string;
  version: string;
  digest: string;
  directory: string;
  measuredBytes: number | null;
  blockers: string[];
  ok: boolean;
}

export interface PackCleanCandidate {
  kind: 'removable-pack' | 'orphan-pack' | 'staging' | 'cache';
  id?: string;
  version?: string;
  digest?: string;
  path: string;
  measuredBytes: number | null;
}

export interface PackCleanPlan {
  kind: 'clean';
  candidates: PackCleanCandidate[];
  reclaimableBytes: number;
  unknownSizes: number;
}

export interface PackReconcileReport {
  rolledBackOperations: string[];
  missingDirectories: Array<{ id: string; version: string; digest: string }>;
  orphanPackDirectories: string[];
  orphanStaging: string[];
  notes: string[];
}

export function packsRootOf(roots: DataRoots): string {
  return join(roots.data, 'packs');
}

export function stagingRootOf(roots: DataRoots): string {
  return join(roots.cache, 'pack-staging');
}

export function cacheRootOf(roots: DataRoots): string {
  return join(roots.cache, 'pack-cache');
}

export function packDirectory(roots: DataRoots, id: string, version: string, digest: string): string {
  return join(packsRootOf(roots), id, `${version}-${digest.slice(0, 12)}`);
}

/** Deterministic content digest: sorted relative paths, sizes and file bytes. */
export function computePackDigest(entries: readonly PackEntry[], sourceRoot: string): string {
  const hash = createHash('sha256');
  for (const entry of entries) {
    hash.update(entry.rel);
    hash.update('\0');
    hash.update(String(entry.size));
    hash.update('\0');
    hash.update(readFileSync(join(sourceRoot, entry.rel)));
  }
  return hash.digest('hex');
}

function digestDirectory(dir: string): string {
  const classified = classifyPackFolder(dir);
  if (!classified.ok) {
    throw new PackLifecycleError('verification-failed', `staged pack failed verification: ${classified.issues.map((i) => `${i.path}: ${i.reason}`).join('; ')}`, classified.issues);
  }
  return computePackDigest(classified.entries, dir);
}

/** Sum of regular-file bytes under `dir` without following links; null when unmeasurable. */
export function measureDirectoryBytes(dir: string): number | null {
  let total = 0;
  const walk = (current: string): boolean => {
    let names: string[];
    try {
      names = readdirSync(current);
    } catch {
      return false;
    }
    for (const name of names) {
      const abs = join(current, name);
      let st;
      try {
        st = lstatSync(abs);
      } catch {
        return false;
      }
      if (st.isSymbolicLink()) continue;
      if (st.isDirectory()) {
        if (!walk(abs)) return false;
      } else if (st.isFile()) {
        total += st.size;
      }
    }
    return true;
  };
  if (!existsSync(dir)) return null;
  return walk(dir) ? total : null;
}

function isInside(root: string, candidate: string): boolean {
  let realRoot: string;
  let realCandidate: string;
  try {
    realRoot = realpathSync(root);
    realCandidate = realpathSync(candidate);
  } catch {
    return false;
  }
  return realCandidate === realRoot || realCandidate.startsWith(`${realRoot}${sep}`);
}

function pickInstallation(store: Store, id: string, version?: string, digest?: string): StoredPackInstallation {
  const all = store.listPackInstallations().filter((p) => p.id === id)
    .filter((p) => version === undefined || p.version === version)
    .filter((p) => digest === undefined || p.digest === digest);
  if (all.length === 0) throw new PackLifecycleError('not-found', `pack not installed: ${id}`);
  if (all.length > 1) {
    const active = all.find((p) => p.state === 'active');
    if (active && (version === undefined || active.version === version)) return active;
    throw new PackLifecycleError('ambiguous', `pack ${id} has ${all.length} installed copies; pass version and digest`);
  }
  return all[0] as StoredPackInstallation;
}

export function visibleStateOf(installation: StoredPackInstallation, references: readonly StoredPackReference[]): PackVisibleState {
  if (installation.state === 'active') return 'active';
  if (installation.state === 'disabled') {
    return references.length === 0 ? 'removable' : 'disabled';
  }
  // installed: removable only when unreferenced and unpinned
  if (references.length === 0) return 'removable';
  return 'installed';
}

export function listPackViews(store: Store, roots: DataRoots): PackView[] {
  const refs = store.listPackReferences();
  return store.listPackInstallations().map((p) => {
    const own = refs.filter((r) => r.packId === p.id && r.packVersion === p.version && r.packDigest === p.digest);
    return {
      id: p.id,
      version: p.version,
      digest: p.digest,
      state: p.state,
      visibleState: visibleStateOf(p, own),
      measuredBytes: p.measuredBytes,
      tier: p.tier,
      manifest: p.manifest,
      referenceCount: own.length,
      pinned: own.some((r) => r.pinned),
      directory: packDirectory(roots, p.id, p.version, p.digest),
    };
  });
}

export function packStorageTotals(store: Store, roots: DataRoots): PackStorageTotals {
  const installs = store.listPackInstallations();
  const seenDigests = new Set<string>();
  let installedBytes = 0;
  for (const p of installs) {
    if (seenDigests.has(p.digest)) continue;
    seenDigests.add(p.digest);
    installedBytes += p.measuredBytes;
  }
  return {
    packs: installs.length,
    installedBytes,
    stagingBytes: measureDirectoryBytes(stagingRootOf(roots)),
    cacheBytes: existsSync(cacheRootOf(roots)) ? measureDirectoryBytes(cacheRootOf(roots)) : 0,
  };
}

function freeBytesAt(path: string): number | null {
  try {
    const stats = statfsSync(path);
    return Number(stats.bavail) * Number(stats.bsize);
  } catch {
    return null;
  }
}

/** Validate and measure a local pack folder without writing anything. */
export function planPackInstall(store: Store, roots: DataRoots, sourceDir: string, overrides: { freeBytes?: number } = {}): PackInstallPlan {
  const validation = loadPackManifest(sourceDir);
  if (!validation.ok) {
    throw new PackLifecycleError(
      'invalid-manifest',
      `pack manifest is invalid: ${validation.issues.map((i) => `${i.path}: ${i.reason}`).join('; ')}`,
      validation.issues,
    );
  }
  const manifest = validation.pack;
  const classified = classifyPackFolder(sourceDir);
  if (!classified.ok) {
    throw new PackLifecycleError(
      'admission-refused',
      `pack folder refused: ${classified.issues.map((i) => `${i.path}: ${i.reason}`).join('; ')}`,
      classified.issues,
    );
  }
  try {
    assertNoExecutables(classified.entries, sourceDir);
  } catch (err) {
    if (err instanceof PackAdmissionError) {
      throw new PackLifecycleError(
        'admission-refused',
        `pack refused: ${err.issues.map((i) => `${i.path}: ${i.reason}`).join('; ')}`,
        err.issues,
      );
    }
    throw err;
  }
  const secretIssues = scanPackSecrets(classified.entries, sourceDir);
  if (secretIssues.length > 0) {
    throw new PackLifecycleError(
      'admission-refused',
      `pack refused: secret-shaped content found (${secretIssues.map((i) => `${i.path}: ${i.reason}`).join('; ')})`,
      secretIssues,
    );
  }
  const digest = computePackDigest(classified.entries, sourceDir);
  const quarantine = store.getPackQuarantine(manifest.id, manifest.version, digest);
  if (quarantine !== null && quarantine.clearedAt === null) {
    throw new PackLifecycleError(
      'refused',
      `pack ${manifest.id}@${manifest.version} (digest ${digest.slice(0, 12)}) is quarantined: ${quarantine.reason}; clear the quarantine record before importing it again`,
    );
  }
  const sameIdVersion = store.listPackInstallations().filter((p) => p.id === manifest.id && p.version === manifest.version);
  const identical = sameIdVersion.find((p) => p.digest === digest) ?? null;
  if (sameIdVersion.length > 0 && !identical) {
    throw new PackLifecycleError(
      'conflict',
      `pack ${manifest.id}@${manifest.version} is already installed with a different digest (${sameIdVersion[0]?.digest.slice(0, 12)}); resolve the conflict before installing`,
    );
  }
  const measuredBytes = classified.totalBytes;
  const reusedBytes = identical ? measuredBytes : 0;
  const netNewBytes = identical ? 0 : measuredBytes;
  const peakStagingBytes = identical ? 0 : measuredBytes;
  const freeBytes = overrides.freeBytes ?? freeBytesAt(roots.data);
  if (!identical && freeBytes !== null && freeBytes < peakStagingBytes) {
    throw new PackLifecycleError(
      'insufficient-disk',
      `insufficient disk space: need ${peakStagingBytes} bytes for staging, ${freeBytes} bytes free`,
    );
  }
  const installs = store.listPackInstallations();
  const referencesToAdd: PackReferencePlan[] = [];
  for (const dep of manifest.dependencies ?? []) {
    const candidates = installs.filter((p) => p.id === dep.id);
    if (candidates.length === 0) continue;
    const target = candidates.find((p) => p.state === 'active') ?? candidates[0];
    if (target) {
      referencesToAdd.push({
        packId: target.id,
        packVersion: target.version,
        packDigest: target.digest,
        referrerKind: 'pack',
        referrerId: manifest.id,
      });
    }
  }
  return {
    kind: 'install',
    manifest,
    sourceDir,
    digest,
    measuredBytes,
    reusedBytes,
    netNewBytes,
    peakStagingBytes,
    freeBytes,
    alreadyInstalled: identical !== null,
    existing: identical,
    referencesToAdd,
    unmeasured: [{ label: 'External tools referenced by the pack', size: 'unknown' }],
  };
}

export interface ApplyPackInstallResult {
  installation: StoredPackInstallation;
  directory: string;
  reused: boolean;
  netNewBytes: number;
  referencesAdded: number;
}

/** Stage, verify and atomically commit an approved install plan. */
export function applyPackInstall(
  store: Store,
  roots: DataRoots,
  plan: PackInstallPlan,
  options: { approved: boolean; tier?: 'local' | 'built-in'; now?: () => number },
): ApplyPackInstallResult {
  if (!options.approved) throw new PackLifecycleError('not-approved', 'install was not approved; nothing was changed');
  if (plan.alreadyInstalled && plan.existing) {
    return {
      installation: plan.existing,
      directory: packDirectory(roots, plan.existing.id, plan.existing.version, plan.existing.digest),
      reused: true,
      netNewBytes: 0,
      referencesAdded: 0,
    };
  }
  const txId = `pack-install-${randomUUID()}`;
  const stagingRoot = stagingRootOf(roots);
  const stagingDir = join(stagingRoot, txId);
  const targetDir = packDirectory(roots, plan.manifest.id, plan.manifest.version, plan.digest);
  store.insertPackOperation({
    id: txId,
    kind: 'install',
    packId: plan.manifest.id,
    packVersion: plan.manifest.version,
    packDigest: plan.digest,
    state: 'planned',
    plannedBytes: plan.peakStagingBytes,
  });
  try {
    mkdirSync(stagingDir, { recursive: true, mode: 0o700 });
    store.updatePackOperation(txId, 'staging');
    // Re-check the source right before copying; a change since the plan fails closed.
    const recheck = classifyPackFolder(plan.sourceDir);
    if (!recheck.ok) throw new PackAdmissionError('source changed after plan: admission failed', recheck.issues);
    const digestNow = computePackDigest(recheck.entries, plan.sourceDir);
    if (digestNow !== plan.digest) {
      throw new PackAdmissionError('source changed after plan: digest differs');
    }
    copyAdmittedTree(recheck.entries, plan.sourceDir, stagingDir);
    const stagedDigest = digestDirectory(stagingDir);
    if (stagedDigest !== plan.digest) {
      const reason = `staged digest ${stagedDigest.slice(0, 12)} does not match planned digest ${plan.digest.slice(0, 12)}`;
      store.recordPackQuarantine({ id: plan.manifest.id, version: plan.manifest.version, digest: plan.digest, reason });
      throw new PackLifecycleError('verification-failed', reason);
    }
    store.updatePackOperation(txId, 'verified');
    if (existsSync(targetDir)) {
      throw new PackLifecycleError('target-exists', `pack directory already exists without a Store row: ${relative(roots.data, targetDir)}; run pack clean --dry-run`);
    }
    mkdirSync(dirname(targetDir), { recursive: true, mode: 0o700 });
    if (!isInside(packsRootOf(roots), dirname(targetDir))) {
      throw new PackLifecycleError('admission-refused', 'target directory escapes the managed packs root');
    }
    renameSync(stagingDir, targetDir);
    let installation: StoredPackInstallation;
    try {
      installation = store.insertPackInstallation({
        id: plan.manifest.id,
        version: plan.manifest.version,
        digest: plan.digest,
        state: 'installed',
        measuredBytes: plan.measuredBytes,
        manifest: plan.manifest as unknown as Record<string, unknown>,
        tier: options.tier ?? 'local',
        sourceKind: 'local-folder',
        sourceLabel: plan.sourceDir,
      });
      for (const ref of plan.referencesToAdd) store.insertPackReference(ref);
    } catch (err) {
      rmSync(targetDir, { recursive: true, force: true });
      throw err;
    }
    store.updatePackOperation(txId, 'committed');
    return {
      installation,
      directory: targetDir,
      reused: false,
      netNewBytes: plan.netNewBytes,
      referencesAdded: plan.referencesToAdd.length,
    };
  } catch (err) {
    rmSync(stagingDir, { recursive: true, force: true });
    try {
      store.updatePackOperation(txId, 'rolled-back', err instanceof Error ? err.message : String(err));
    } catch {
      // journal update is best effort after a failed operation
    }
    throw err;
  }
}

/** Enable a pack: installed or disabled → active. Active is already enabled. */
export function enablePack(store: Store, id: string, version?: string, digest?: string): StoredPackInstallation {
  const current = pickInstallation(store, id, version, digest);
  if (current.tier === 'revoked') {
    throw new PackLifecycleError('refused', `pack ${id} is revoked (execution blocked); learner records stay readable`);
  }
  const quarantine = store.getPackQuarantine(current.id, current.version, current.digest);
  if (quarantine !== null && quarantine.clearedAt === null) {
    throw new PackLifecycleError('refused', `pack ${id} is quarantined: ${quarantine.reason}; clear the quarantine record first`);
  }
  if (current.state === 'active') return current;
  return store.setPackInstallationState(current.id, current.version, current.digest, 'active');
}

/** Disable an active pack: active → disabled. Other states are refused. */
export function disablePack(store: Store, id: string, version?: string, digest?: string): StoredPackInstallation {
  const current = pickInstallation(store, id, version, digest);
  if (current.state !== 'active') {
    throw new PackLifecycleError(
      'illegal-transition',
      `cannot disable pack ${id}: current state is ${current.state} (only an active pack can be disabled)`,
    );
  }
  return store.setPackInstallationState(current.id, current.version, current.digest, 'disabled');
}

/** Preview a removal: blockers are active state, references and pins. */
export function planPackRemove(store: Store, roots: DataRoots, id: string, version?: string, digest?: string): PackRemovePlan {
  const current = pickInstallation(store, id, version, digest);
  const refs = store.listPackReferences({ packId: current.id, packVersion: current.version, packDigest: current.digest });
  const blockers: string[] = [];
  if (current.state === 'active') blockers.push('state active (disable it first)');
  for (const ref of refs) {
    if (ref.referrerKind === 'pack' && ref.referrerId === current.id) continue;
    blockers.push(`referenced by ${ref.referrerKind}:${ref.referrerId}${ref.pinned ? ' (pinned)' : ''}`);
  }
  const directory = packDirectory(roots, current.id, current.version, current.digest);
  const measuredBytes = existsSync(directory) ? measureDirectoryBytes(directory) : null;
  return {
    kind: 'remove',
    id: current.id,
    version: current.version,
    digest: current.digest,
    directory,
    measuredBytes,
    blockers,
    ok: blockers.length === 0,
  };
}

export interface ApplyPackRemoveResult {
  id: string;
  version: string;
  digest: string;
  reclaimedBytes: number;
  directory: string;
}

/** Delete an approved removable pack copy. Never selects user data: only the managed pack directory. */
export function applyPackRemove(
  store: Store,
  roots: DataRoots,
  plan: PackRemovePlan,
  options: { approved: boolean; clearQuarantine?: boolean },
): ApplyPackRemoveResult {
  if (!options.approved) throw new PackLifecycleError('not-approved', 'removal was not approved; nothing was changed');
  const fresh = planPackRemove(store, roots, plan.id, plan.version, plan.digest);
  if (!fresh.ok) throw new PackLifecycleError('refused', `pack ${plan.id} cannot be removed: ${fresh.blockers.join('; ')}`, fresh.blockers);
  const directory = fresh.directory;
  if (existsSync(directory)) {
    if (!isInside(packsRootOf(roots), directory)) {
      throw new PackLifecycleError('refused', `refusing to delete outside the managed packs root: ${directory}`);
    }
    const bytes = measureDirectoryBytes(directory) ?? 0;
    rmSync(directory, { recursive: true, force: false, maxRetries: 1 });
    // Remove the now-empty id folder when it has no other versions.
    const idDir = dirname(directory);
    try {
      if (readdirSync(idDir).length === 0) rmSync(idDir, { recursive: true, force: false });
    } catch {
      // parent folder removal is optional; the pack copy is already gone
    }
    store.deletePackInstallation(plan.id, plan.version, plan.digest);
    for (const ref of store.listPackReferences({ referrerKind: 'pack', referrerId: plan.id })) {
      store.deletePackReference({
        packId: ref.packId, packVersion: ref.packVersion, packDigest: ref.packDigest,
        referrerKind: ref.referrerKind, referrerId: ref.referrerId,
      });
    }
    const opId = `pack-remove-${randomUUID()}`;
    store.insertPackOperation({ id: opId, kind: 'remove', packId: plan.id, packVersion: plan.version, packDigest: plan.digest, state: 'committed', plannedBytes: bytes });
    return { id: plan.id, version: plan.version, digest: plan.digest, reclaimedBytes: bytes, directory };
  }
  store.deletePackInstallation(plan.id, plan.version, plan.digest);
  return { id: plan.id, version: plan.version, digest: plan.digest, reclaimedBytes: 0, directory };
}

function listOrphanPackDirectories(store: Store, roots: DataRoots): string[] {
  const root = packsRootOf(roots);
  if (!existsSync(root)) return [];
  const known = new Set(
    store.listPackInstallations().map((p) => packDirectory(roots, p.id, p.version, p.digest)),
  );
  const out: string[] = [];
  for (const idEntry of readdirSync(root)) {
    const idDir = join(root, idEntry);
    let st;
    try {
      st = lstatSync(idDir);
    } catch {
      continue;
    }
    if (!st.isDirectory() || st.isSymbolicLink()) continue;
    for (const versionEntry of readdirSync(idDir)) {
      const dir = join(idDir, versionEntry);
      let vst;
      try {
        vst = lstatSync(dir);
      } catch {
        continue;
      }
      if (vst.isDirectory() && !vst.isSymbolicLink() && !known.has(dir)) out.push(dir);
    }
  }
  return out.sort();
}

function listStagingDirectories(roots: DataRoots): string[] {
  const root = stagingRootOf(roots);
  if (!existsSync(root)) return [];
  return readdirSync(root)
    .map((name) => join(root, name))
    .filter((p) => {
      try {
        const st = lstatSync(p);
        return st.isDirectory() && !st.isSymbolicLink();
      } catch {
        return false;
      }
    })
    .sort();
}

/** Preview clean: removable packs, orphan pack directories, staging trees and pack cache. */
export function planPackClean(store: Store, roots: DataRoots): PackCleanPlan {
  const candidates: PackCleanCandidate[] = [];
  for (const view of listPackViews(store, roots)) {
    if (view.visibleState !== 'removable') continue;
    candidates.push({
      kind: 'removable-pack',
      id: view.id,
      version: view.version,
      digest: view.digest,
      path: view.directory,
      measuredBytes: existsSync(view.directory) ? measureDirectoryBytes(view.directory) : null,
    });
  }
  for (const dir of listOrphanPackDirectories(store, roots)) {
    candidates.push({ kind: 'orphan-pack', path: dir, measuredBytes: measureDirectoryBytes(dir) });
  }
  for (const dir of listStagingDirectories(roots)) {
    candidates.push({ kind: 'staging', path: dir, measuredBytes: measureDirectoryBytes(dir) });
  }
  const cacheRoot = cacheRootOf(roots);
  if (existsSync(cacheRoot)) {
    candidates.push({ kind: 'cache', path: cacheRoot, measuredBytes: measureDirectoryBytes(cacheRoot) });
  }
  let reclaimableBytes = 0;
  let unknownSizes = 0;
  for (const c of candidates) {
    if (c.measuredBytes === null) unknownSizes += 1;
    else reclaimableBytes += c.measuredBytes;
  }
  return { kind: 'clean', candidates, reclaimableBytes, unknownSizes };
}

export interface ApplyPackCleanResult {
  deleted: PackCleanCandidate[];
  reclaimedBytes: number;
}

/** Apply an approved clean plan; re-verifies managed roots and references before each delete. */
export function applyPackClean(store: Store, roots: DataRoots, plan: PackCleanPlan, options: { approved: boolean }): ApplyPackCleanResult {
  if (!options.approved) throw new PackLifecycleError('not-approved', 'clean --apply was not given; nothing was deleted');
  const deleted: PackCleanCandidate[] = [];
  let reclaimedBytes = 0;
  for (const candidate of plan.candidates) {
    if (candidate.kind === 'removable-pack' && candidate.id && candidate.version && candidate.digest) {
      // Re-check right before deleting: a concurrent reference or activation excludes the pack.
      let fresh: PackRemovePlan;
      try {
        fresh = planPackRemove(store, roots, candidate.id, candidate.version, candidate.digest);
      } catch {
        continue;
      }
      if (!fresh.ok) continue;
      const result = applyPackRemove(store, roots, fresh, { approved: true });
      deleted.push({ ...candidate, measuredBytes: result.reclaimedBytes });
      reclaimedBytes += result.reclaimedBytes;
      continue;
    }
    const managedRoot = candidate.kind === 'staging' ? stagingRootOf(roots)
      : candidate.kind === 'cache' ? cacheRootOf(roots)
      : packsRootOf(roots);
    if (candidate.kind === 'orphan-pack' && !isInside(packsRootOf(roots), candidate.path)) {
      throw new PackLifecycleError('refused', `clean candidate is outside the managed packs root: ${candidate.path}`);
    }
    if (candidate.kind === 'staging' && !isInside(managedRoot, candidate.path)) {
      throw new PackLifecycleError('refused', `staging candidate is outside the staging root: ${candidate.path}`);
    }
    if (candidate.kind === 'cache' && !isInside(managedRoot, candidate.path)) {
      throw new PackLifecycleError('refused', `cache candidate is outside the pack cache root: ${candidate.path}`);
    }
    const bytes = candidate.measuredBytes ?? 0;
    rmSync(candidate.path, { recursive: true, force: false, maxRetries: 1 });
    deleted.push(candidate);
    reclaimedBytes += bytes;
  }
  return { deleted, reclaimedBytes };
}

/**
 * Report-only startup reconciliation: rolls back incomplete journal rows in
 * the Store, clears the disposable staging subtree only, and reports missing
 * installed directories and orphan pack directories. Never deletes
 * `<data>/packs/` content.
 */
export function reconcilePackStorage(store: Store, roots: DataRoots): PackReconcileReport {
  const report: PackReconcileReport = {
    rolledBackOperations: [],
    missingDirectories: [],
    orphanPackDirectories: [],
    orphanStaging: [],
    notes: [],
  };
  for (const op of store.listPackOperations()) {
    if (op.state === 'planned' || op.state === 'staging' || op.state === 'verified') {
      store.updatePackOperation(op.id, 'rolled-back', 'reconciled on startup: incomplete operation');
      report.rolledBackOperations.push(op.id);
    }
  }
  for (const dir of listStagingDirectories(roots)) {
    if (!isInside(stagingRootOf(roots), dir)) continue;
    report.orphanStaging.push(dir);
    rmSync(dir, { recursive: true, force: true });
  }
  for (const install of store.listPackInstallations()) {
    const dir = packDirectory(roots, install.id, install.version, install.digest);
    if (!existsSync(dir)) {
      report.missingDirectories.push({ id: install.id, version: install.version, digest: install.digest });
    }
  }
  report.orphanPackDirectories = listOrphanPackDirectories(store, roots);
  if (report.missingDirectories.length > 0) {
    report.notes.push('installed pack rows exist without their directory; reinstall or remove those packs');
  }
  return report;
}
