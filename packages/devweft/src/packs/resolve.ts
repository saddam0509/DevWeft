// Bounded pack resolver and canonical lock record (R-Q01d tasks 2.1+2.2;
// DW-026; ADR-013, ADR-017, ADR-021): pure functions over validated
// `PackManifest` rows. The resolver walks the declared dependency graph with
// the design D6 bounds (depth <= 16, nodes <= 1024), pins exactly one exact
// version per id across the whole graph (AC-04), reports every problem it
// finds instead of stopping at the first, and never downgrades silently.
// The lock record it emits is canonical JSON: sorted keys, packs sorted by
// id, no timestamps, no host paths — the same graph is byte-identical on
// any host. Digests are installer facts (R-Q02): the resolver only carries
// caller-supplied digests through; it never invents one and never reads one
// from `pack.json` (design D8).

import { VERSION, comparePackVersions, packVersionInRange, parsePackRange, parsePackVersion } from './semver.ts';
import type { PackManifest } from './manifest.ts';

/** Host-supported lock-record schema major. Bump when the record shape changes. */
export const SUPPORTED_PACK_LOCK_SCHEMA_MAJOR = 1;

/** Dependency-graph depth cap (design D6). */
export const MAX_PACK_RESOLUTION_DEPTH = 16;

/** Total resolved-node cap (design D6). */
export const MAX_PACK_RESOLUTION_NODES = 1024;

/** One pinned pack in a lock record. `digest` is an installer-supplied fact (R-Q02), never author-declared. */
export interface PackLockEntry {
  id: string;
  version: string;
  digest?: string;
}

/**
 * Canonical lock record (design D4): exact versions (plus installer digests),
 * the resolved dependency map (every required edge, sorted), and the host
 * core / learning-runtime versions resolved against. `learningRuntime` is
 * present only when the caller states one (enforcement arrives with R-Q04).
 */
export interface PackLock {
  schemaVersion: typeof SUPPORTED_PACK_LOCK_SCHEMA_MAJOR;
  core: string;
  learningRuntime?: string;
  packs: PackLockEntry[];
  dependencies: Record<string, string[]>;
}

export type PackResolutionIssueCode =
  | 'invalid'
  | 'duplicate'
  | 'missing'
  | 'cycle'
  | 'range'
  | 'conflict'
  | 'depth'
  | 'core';

export interface PackResolutionIssue {
  code: PackResolutionIssueCode;
  reason: string;
}

export type PackResolution =
  | { ok: true; lock: PackLock; skippedOptional: Array<{ id: string; requiredBy: string[] }> }
  | { ok: false; issues: PackResolutionIssue[] };

export interface PackLockIssue {
  path: string;
  reason: string;
}

export type PackLockValidation =
  | { ok: true; lock: PackLock }
  | { ok: false; issues: PackLockIssue[] };

export interface ResolvePacksOptions {
  /** Host core version the manifests are checked against. Defaults to the shipped `VERSION`. */
  hostVersion?: string;
  /** Learning-runtime version recorded in the lock (states no enforcement until R-Q04). */
  learningRuntimeVersion?: string;
  /** Depth cap override (tests). Defaults to {@link MAX_PACK_RESOLUTION_DEPTH}; clamped to [1, 1024]. */
  maxDepth?: number;
  /** Node cap override (tests). Defaults to {@link MAX_PACK_RESOLUTION_NODES}; clamped to [1, 100000]. */
  maxNodes?: number;
  /** Installer digests (R-Q02) keyed by pack id; carried into matching lock entries, never invented. */
  digests?: Readonly<Record<string, string>>;
  /** A previously validated lock whose pins win over catalog selection in a re-resolution. */
  pinned?: PackLock;
}

const LOCK_ALLOWED_FIELDS = new Set(['schemaVersion', 'core', 'learningRuntime', 'packs', 'dependencies']);
const LOCK_ENTRY_FIELDS = new Set(['id', 'version', 'digest']);

// D6 bounds for the lock record itself (import is untrusted input).
const MAX_LOCK_PACKS = 4096;
const MAX_LOCK_DEPENDENCIES = 4096;
const MAX_LOCK_EDGES_PER_PACK = 1024;
const MAX_LOCK_STRING_CHARS = 512;
const MAX_LOCK_DIGEST_CHARS = 512;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function clampBound(value: number | undefined, fallback: number, min: number, max: number): number {
  if (value === undefined || !Number.isInteger(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

type CatalogOutcome =
  | { ok: true; byId: Map<string, PackManifest[]> }
  | { ok: false; issues: PackResolutionIssue[] };

function indexCatalog(catalog: readonly PackManifest[]): CatalogOutcome {
  const byId = new Map<string, PackManifest[]>();
  const issues: PackResolutionIssue[] = [];
  const seen = new Set<string>();
  for (const row of catalog) {
    if (!isRecord(row) || typeof row.id !== 'string' || typeof row.version !== 'string') {
      issues.push({ code: 'invalid', reason: 'catalog entries must be pack manifests with a string id and version' });
      continue;
    }
    if (parsePackVersion(row.version) === null) {
      issues.push({
        code: 'invalid',
        reason: `pack "${row.id}" has malformed version "${row.version}" (strict semver "x.y.z" required); refusing to resolve it`,
      });
      continue;
    }
    const key = `${row.id}@${row.version}`;
    if (seen.has(key)) {
      issues.push({ code: 'duplicate', reason: `duplicate catalog entry for "${row.id}" version ${row.version}` });
      continue;
    }
    seen.add(key);
    const list = byId.get(row.id);
    if (list) list.push(row);
    else byId.set(row.id, [row]);
  }
  for (const versions of byId.values()) {
    versions.sort((a, b) => {
      const cmp = comparePackVersions(a.version, b.version);
      return cmp === null ? 0 : cmp;
    });
  }
  return issues.length > 0 ? { ok: false, issues } : { ok: true, byId };
}

interface Requirement {
  id: string;
  range: string;
  optional: boolean;
  requiredBy: string;
}

function collectRequirements(
  roots: string[],
  byId: ReadonlyMap<string, PackManifest[]>,
  opts: { maxDepth: number; maxNodes: number },
  pinned: ReadonlyMap<string, PackLockEntry> | null,
): { issues: PackResolutionIssue[]; reachable: Map<string, PackManifest | null>; skippedOptional: Map<string, string[]> } {
  const issues: PackResolutionIssue[] = [];
  const reachable = new Map<string, PackManifest | null>();
  const skippedOptional = new Map<string, string[]>();
  const queue: Array<{ req: Requirement; depth: number }> = roots.map((id) => ({
    req: { id, range: '', optional: false, requiredBy: '$root' },
    depth: 1,
  }));

  while (queue.length > 0) {
    const item = queue.shift() as { req: Requirement; depth: number };
    const { req, depth } = item;
    if (depth > opts.maxDepth) {
      issues.push({
        code: 'depth',
        reason: `dependency chain through "${req.requiredBy}" to "${req.id}" exceeds the depth cap ${opts.maxDepth} (design D6); refusing to recurse further`,
      });
      continue;
    }
    if (reachable.size >= opts.maxNodes && !reachable.has(req.id)) {
      issues.push({
        code: 'depth',
        reason: `resolved graph exceeds the node cap ${opts.maxNodes} at "${req.id}" (design D6); refusing to continue`,
      });
      continue;
    }

    const versions = byId.get(req.id);
    const pin = pinned?.get(req.id);
    let chosen: PackManifest | undefined;
    if (pin && (!versions || versions.some((v) => v.version === pin.version))) {
      chosen = versions?.find((v) => v.version === pin.version);
    } else if (versions && versions.length > 0) {
      chosen = versions[versions.length - 1];
      if (req.range !== '' && parsePackRange(req.range) !== null) {
        const satisfying = versions.filter((v) => packVersionInRange(v.version, req.range));
        if (satisfying.length > 0) chosen = satisfying[satisfying.length - 1];
      }
    }

    if (!chosen) {
      if (req.optional) {
        const requirers = skippedOptional.get(req.id);
        if (requirers) {
          if (!requirers.includes(req.requiredBy)) requirers.push(req.requiredBy);
        } else {
          skippedOptional.set(req.id, [req.requiredBy]);
        }
      } else if (req.requiredBy === '$root') {
        issues.push({ code: 'missing', reason: `requested pack "${req.id}" is absent from the catalog` });
      } else {
        issues.push({
          code: 'missing',
          reason: `pack "${req.requiredBy}" requires "${req.id}"${req.range ? ` (range "${req.range}")` : ''}, which is absent from the catalog`,
        });
      }
      continue;
    }

    const prior = reachable.get(req.id);
    if (prior === undefined) reachable.set(req.id, chosen);
    else if (prior !== null && prior.version !== chosen.version) {
      reachable.set(req.id, chosen);
    }
    if (prior !== undefined) continue; // already expanded (or an optional skip)

    for (const dep of chosen.dependencies ?? []) {
      queue.push({
        req: { id: dep.id, range: dep.version, optional: dep.optional, requiredBy: req.id },
        depth: depth + 1,
      });
    }
  }
  return { issues, reachable, skippedOptional };
}

function detectCycles(
  edges: ReadonlyMap<string, string[]>,
  issues: PackResolutionIssue[],
): void {
  const state = new Map<string, 'visiting' | 'done'>();
  const stack: string[] = [];
  const seenCycles = new Set<string>();

  const visit = (id: string): void => {
    const mark = state.get(id);
    if (mark === 'done') return;
    if (mark === 'visiting') {
      const start = stack.indexOf(id);
      const cycle = start >= 0 ? [...stack.slice(start), id] : [id, id];
      const key = cycle.join('>');
      if (!seenCycles.has(key)) {
        seenCycles.add(key);
        issues.push({ code: 'cycle', reason: `dependency cycle detected: ${cycle.join(' -> ')}` });
      }
      return;
    }
    state.set(id, 'visiting');
    stack.push(id);
    for (const next of edges.get(id) ?? []) {
      if (edges.has(next)) visit(next);
    }
    stack.pop();
    state.set(id, 'done');
  };

  for (const id of edges.keys()) visit(id);
}

function isNamespacedIdForConflict(value: unknown): value is string {
  return typeof value === 'string' && value.trim() !== '' && value.length <= MAX_LOCK_STRING_CHARS;
}

/**
 * Resolve `requested` pack ids against a validated catalog to one pinned
 * exact version per id (design D4). Reports every problem found
 * (`missing`, `cycle`, `range`, `conflict`, `depth`, `core`, `invalid`,
 * `duplicate`); on any failure no lock is produced. Optional dependencies
 * that cannot resolve are reported in `skippedOptional` and never fail the
 * resolution. Pure: no I/O, no network, no wall clock.
 */
export function resolvePacks(
  requested: readonly string[],
  catalog: readonly PackManifest[],
  options?: ResolvePacksOptions,
): PackResolution {
  const hostVersion = options?.hostVersion ?? VERSION;
  const maxDepth = clampBound(options?.maxDepth, MAX_PACK_RESOLUTION_DEPTH, 1, 1024);
  const maxNodes = clampBound(options?.maxNodes, MAX_PACK_RESOLUTION_NODES, 1, 100000);

  const indexed = indexCatalog(catalog);
  if (!indexed.ok) return { ok: false, issues: indexed.issues };
  const byId = indexed.byId;

  const pinned = options?.pinned
    ? new Map(options.pinned.packs.map((p) => [p.id, p] as const))
    : null;

  const { issues, reachable, skippedOptional } = collectRequirements(
    [...requested],
    byId,
    { maxDepth, maxNodes },
    pinned,
  );

  // Expand the pinned-consistent assignment: where an id first arrived via a
  // range, keep the highest version satisfying every collected range.
  const rangesById = new Map<string, Array<{ range: string; requiredBy: string }>>();
  const expand = (id: string, manifest: PackManifest): void => {
    for (const dep of manifest.dependencies ?? []) {
      const list = rangesById.get(dep.id);
      if (list) list.push({ range: dep.version, requiredBy: id });
      else rangesById.set(dep.id, [{ range: dep.version, requiredBy: id }]);
    }
  };
  for (const [id, manifest] of reachable) {
    if (manifest) expand(id, manifest);
  }

  let changed = true;
  let guard = 0;
  while (changed && guard < 64) {
    changed = false;
    guard += 1;
    for (const [id, ranges] of rangesById) {
      if (pinned?.has(id)) continue;
      const versions = byId.get(id);
      if (!versions || versions.length === 0) continue;
      const satisfying = versions.filter((v) => ranges.every((r) => packVersionInRange(v.version, r.range)));
      if (satisfying.length === 0) continue;
      const best = satisfying[satisfying.length - 1] as PackManifest;
      const current = reachable.get(id);
      if (current && current.version !== best.version) {
        reachable.set(id, best);
        expand(id, best);
        changed = true;
      }
    }
  }

  // Range conflicts: ranges collected for one id with no common version.
  for (const [id, ranges] of rangesById) {
    if (pinned?.has(id)) {
      const pin = pinned.get(id) as PackLockEntry;
      for (const r of ranges) {
        if (!packVersionInRange(pin.version, r.range)) {
          issues.push({
            code: 'range',
            reason: `pinned version ${pin.version} of "${id}" does not satisfy range "${r.range}" required by "${r.requiredBy}"; refusing to silently re-resolve a pinned instance`,
          });
        }
      }
      continue;
    }
    const versions = byId.get(id) ?? [];
    const satisfying = versions.filter((v) => ranges.every((r) => packVersionInRange(v.version, r.range)));
    if (versions.length > 0 && satisfying.length === 0) {
      const details = ranges.map((r) => `"${r.range}" (required by "${r.requiredBy}")`).join(', ');
      issues.push({
        code: 'range',
        reason: `no available version of "${id}" satisfies all ranges: ${details}; refusing to downgrade silently`,
      });
    }
  }

  // Resolved edges (required dependencies that resolved to a pinned pack).
  const edges = new Map<string, string[]>();
  for (const [id, manifest] of reachable) {
    if (!manifest) continue;
    const resolvedDeps = (manifest.dependencies ?? [])
      .filter((d) => reachable.has(d.id) && reachable.get(d.id) !== null)
      .map((d) => d.id)
      .sort();
    edges.set(id, [...new Set(resolvedDeps)]);
  }

  detectCycles(edges, issues);

  // Declared conflicts, either direction, version-scoped when a range is given.
  const declaredPairs = new Set<string>();
  for (const [id, manifest] of reachable) {
    if (!manifest) continue;
    for (const conflict of manifest.conflicts ?? []) {
      if (!isNamespacedIdForConflict(conflict.id)) continue;
      const other = reachable.get(conflict.id);
      if (!other) continue;
      if (conflict.version !== undefined && !packVersionInRange(other.version, conflict.version)) continue;
      const pairKey = [id, conflict.id].sort().join('|');
      if (declaredPairs.has(pairKey)) continue;
      declaredPairs.add(pairKey);
      issues.push({
        code: 'conflict',
        reason:
          conflict.version !== undefined
            ? `"${id}" declares a conflict with "${conflict.id}" version "${conflict.version}", and "${conflict.id}@${other.version}" is resolved`
            : `"${id}" declares a conflict with "${conflict.id}", and "${conflict.id}@${other.version}" is resolved`,
      });
    }
  }

  // Core compatibility for every resolved pack (AC-05 host-exclusion arm).
  for (const [id, manifest] of reachable) {
    if (!manifest) continue;
    const core = manifest.compatibility?.core;
    const host = parsePackVersion(hostVersion);
    if (host === null || typeof core !== 'string' || parsePackRange(core) === null || !packVersionInRange(host, core)) {
      issues.push({
        code: 'core',
        reason: `pack "${id}" requires core "${String(core)}" but host core is ${hostVersion}; pack refused, not activated`,
      });
    }
  }

  if (issues.length > 0) return { ok: false, issues };

  const suppliedDigests = options?.digests ?? {};
  const packs: PackLockEntry[] = [...reachable.entries()]
    .filter(([, manifest]) => manifest !== null)
    .map(([id, manifest]) => {
      const pin = pinned?.get(id);
      const digest = suppliedDigests[id] ?? pin?.digest;
      return {
        id,
        version: (manifest as PackManifest).version,
        ...(typeof digest === 'string' && digest !== '' ? { digest } : {}),
      };
    })
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

  const dependencies: Record<string, string[]> = {};
  for (const entry of packs) {
    dependencies[entry.id] = edges.get(entry.id) ?? [];
  }

  const lock: PackLock = {
    schemaVersion: SUPPORTED_PACK_LOCK_SCHEMA_MAJOR,
    core: hostVersion,
    ...(options?.learningRuntimeVersion !== undefined
      ? { learningRuntime: options.learningRuntimeVersion }
      : {}),
    packs,
    dependencies,
  };

  const skipped = [...skippedOptional.entries()]
    .map(([id, requiredBy]) => ({ id, requiredBy: [...requiredBy].sort() }))
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

  return { ok: true, lock, skippedOptional: skipped };
}

function sortValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortValue);
  if (isRecord(value)) {
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(value).sort()) {
      const child = value[key];
      if (child !== undefined) out[key] = sortValue(child);
    }
    return out;
  }
  return value;
}

function canonicalLock(lock: PackLock): PackLock {
  const packs = [...lock.packs]
    .map((entry) => ({
      id: entry.id,
      version: entry.version,
      ...(entry.digest !== undefined ? { digest: entry.digest } : {}),
    }))
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const dependencies: Record<string, string[]> = {};
  for (const id of Object.keys(lock.dependencies).sort()) {
    dependencies[id] = [...new Set(lock.dependencies[id] ?? [])].sort();
  }
  return {
    schemaVersion: lock.schemaVersion,
    core: lock.core,
    ...(lock.learningRuntime !== undefined ? { learningRuntime: lock.learningRuntime } : {}),
    packs,
    dependencies,
  };
}

/**
 * Serialise a lock record canonically (design D4): sorted keys at every
 * level, packs sorted by id, dependency edges sorted and deduplicated, no
 * timestamps, no host paths. The same graph yields byte-identical output on
 * any host or at any time. A trailing newline terminates the record.
 */
export function exportPackLock(lock: PackLock): string {
  return `${JSON.stringify(sortValue(canonicalLock(lock)), null, 2)}\n`;
}

/**
 * Validate an untrusted lock record (parsed JSON): closed fields, strict
 * versions, unique ids, and a dependency map that only references packed
 * ids. A future schema major is refused before any other field is read,
 * mirroring `checkPackSchema` (ADR-034 precedent).
 */
export function validatePackLock(input: unknown): PackLockValidation {
  const fail = (issues: PackLockIssue[], path: string, reason: string): void => {
    issues.push({ path, reason });
  };

  if (!isRecord(input)) {
    return { ok: false, issues: [{ path: '$', reason: 'pack lock record must be a JSON object' }] };
  }

  const declared = input['schemaVersion'];
  if (typeof declared !== 'number' || !Number.isInteger(declared)) {
    return {
      ok: false,
      issues: [
        {
          path: 'schemaVersion',
          reason: `pack lock schemaVersion is missing or not an integer (host supports ${SUPPORTED_PACK_LOCK_SCHEMA_MAJOR})`,
        },
      ],
    };
  }
  if (declared !== SUPPORTED_PACK_LOCK_SCHEMA_MAJOR) {
    return {
      ok: false,
      issues: [
        {
          path: 'schemaVersion',
          reason: `unsupported pack lock schema major ${declared} (host supports ${SUPPORTED_PACK_LOCK_SCHEMA_MAJOR})`,
        },
      ],
    };
  }

  const issues: PackLockIssue[] = [];

  for (const key of Object.keys(input)) {
    if (!LOCK_ALLOWED_FIELDS.has(key)) {
      fail(issues, key, `unknown field "${key}"`);
    }
  }

  const core = input['core'];
  if (typeof core !== 'string' || parsePackVersion(core) === null) {
    fail(issues, 'core', 'core must be a strict semver host version (e.g. "0.1.0")');
  }

  const learningRuntime = input['learningRuntime'];
  if (learningRuntime !== undefined && (typeof learningRuntime !== 'string' || parsePackVersion(learningRuntime) === null)) {
    fail(issues, 'learningRuntime', 'learningRuntime must be a strict semver version');
  }

  const packsInput = input['packs'];
  const packIds = new Set<string>();
  const packs: PackLockEntry[] = [];
  if (!Array.isArray(packsInput)) {
    fail(issues, 'packs', 'packs must be an array of { id, version, digest? } entries');
  } else if (packsInput.length > MAX_LOCK_PACKS) {
    fail(issues, 'packs', `packs must have at most ${MAX_LOCK_PACKS} entries`);
  } else {
    packsInput.forEach((entry, i) => {
      const base = `packs[${i}]`;
      if (!isRecord(entry)) {
        fail(issues, base, 'lock entry must be an object { id, version, digest? }');
        return;
      }
      for (const key of Object.keys(entry)) {
        if (!LOCK_ENTRY_FIELDS.has(key)) {
          fail(issues, `${base}.${key}`, `unknown field "${base}.${key}"`);
        }
      }
      const id = entry['id'];
      const version = entry['version'];
      const digest = entry['digest'];
      let entryOk = true;
      if (typeof id !== 'string' || id.trim() === '' || id.length > MAX_LOCK_STRING_CHARS) {
        fail(issues, `${base}.id`, 'id must be a non-empty string');
        entryOk = false;
      } else if (packIds.has(id)) {
        fail(issues, `${base}.id`, `duplicate pack id "${id}" in lock record`);
        entryOk = false;
      } else {
        packIds.add(id);
      }
      if (typeof version !== 'string' || parsePackVersion(version) === null) {
        fail(issues, `${base}.version`, 'version must be strict semver "x.y.z"');
        entryOk = false;
      }
      if (digest !== undefined && (typeof digest !== 'string' || digest === '' || digestLength(digest) > MAX_LOCK_DIGEST_CHARS)) {
        fail(issues, `${base}.digest`, 'digest must be a non-empty string computed by the installer');
        entryOk = false;
      }
      if (entryOk) {
        packs.push({
          id: id as string,
          version: version as string,
          ...(digest !== undefined ? { digest: digest as string } : {}),
        });
      }
    });
  }

  const dependenciesInput = input['dependencies'];
  const dependencies: Record<string, string[]> = {};
  if (!isRecord(dependenciesInput)) {
    fail(issues, 'dependencies', 'dependencies must be an object mapping pack id to resolved dependency ids');
  } else {
    const keys = Object.keys(dependenciesInput);
    if (keys.length > MAX_LOCK_DEPENDENCIES) {
      fail(issues, 'dependencies', `dependencies must have at most ${MAX_LOCK_DEPENDENCIES} entries`);
    }
    for (const key of keys) {
      const value = dependenciesInput[key];
      const path = `dependencies.${key}`;
      if (!packIds.has(key)) {
        fail(issues, path, `dependency map names "${key}", which is not a packed id`);
        continue;
      }
      if (!Array.isArray(value)) {
        fail(issues, path, 'dependency entry must be an array of pack ids');
        continue;
      }
      if (value.length > MAX_LOCK_EDGES_PER_PACK) {
        fail(issues, path, `dependency entry must have at most ${MAX_LOCK_EDGES_PER_PACK} edges`);
        continue;
      }
      const seen = new Set<string>();
      const edges: string[] = [];
      let edgesOk = true;
      for (const edge of value as unknown[]) {
        if (typeof edge !== 'string' || edge.trim() === '' || edge.length > MAX_LOCK_STRING_CHARS) {
          fail(issues, path, 'each dependency edge must be a non-empty pack id');
          edgesOk = false;
          continue;
        }
        if (!packIds.has(edge)) {
          fail(issues, path, `dependency edge "${edge}" is not a packed id`);
          edgesOk = false;
          continue;
        }
        if (!seen.has(edge)) {
          seen.add(edge);
          edges.push(edge);
        }
      }
      if (edgesOk) dependencies[key] = edges;
    }
  }

  if (issues.length > 0) return { ok: false, issues };

  const lock: PackLock = {
    schemaVersion: SUPPORTED_PACK_LOCK_SCHEMA_MAJOR,
    core: core as string,
    ...(learningRuntime !== undefined ? { learningRuntime: learningRuntime as string } : {}),
    packs: packs.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)),
    dependencies,
  };
  return { ok: true, lock: canonicalLock(lock) };
}

function digestLength(value: string): number {
  return value.length;
}

/** Parse and validate a canonical lock-record export (untrusted input). */
export function importPackLock(text: string): PackLockValidation {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text) as unknown;
  } catch {
    return { ok: false, issues: [{ path: '$', reason: 'pack lock record is not valid JSON' }] };
  }
  return validatePackLock(parsed);
}
