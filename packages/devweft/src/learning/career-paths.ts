// Career/subject paths (learning-career-and-specialist task 5.3, DW-026/
// DW-025; EDU-21, EDU-26; AC-21; ADR-013; design D6): each path is a
// reference graph over shared packs and skills (brief §8.1) — a `path`
// listing pack ids/versions (optionally narrowed to one skill), never a
// copy of pack bodies. Two paths requiring the same exact compatible
// version share one immutable registry record (pack id + version + lock
// digest); removing one path's reference cannot delete the record another
// path or instance pins.
//
// A goal change edits only the learner-owned selection record below: it
// names the current path and deletes nothing — instances, evidence and
// rubric history survive untouched (proven against a real Store in
// tests). Opening one unfamiliar topic resolves that topic's shared pack
// directly with `enrolled: false` — enrolment is presentation, not a gate.
import type { LearningInstances } from './instances.ts';

/** Why an operation refused — closed set, stable for callers. */
export type CareerPathsRefusalReason =
  | 'invalid-input'
  | 'no-path'
  | 'no-pack'
  | 'unknown-pack-version'
  | 'version-conflict'
  | 'no-instance';

/** Outcome of a career-paths operation: a value, or a refusal. */
export type CareerPathsOutcome<T> =
  | { status: 'ok'; value: T }
  | { status: 'refused'; reason: CareerPathsRefusalReason; detail: string };

/** One immutable shared pack version in the registry (identity only). */
export interface SharedPackRecord {
  packId: string;
  version: string;
  /** Canonical lock digest of this exact version. */
  digest: string;
  skills: readonly string[];
}

/** One reference-graph edge: a path's pointer at a pack (never its body). */
export interface PathReference {
  packId: string;
  version: string;
  /** Optional single-topic narrowing to one skill of the shared pack. */
  skillId?: string;
}

/** The resolved view of one path: references plus the shared records. */
export interface ResolvedPath {
  pathId: string;
  title: string;
  references: PathReference[];
  /** Distinct shared pack records the references resolve to. */
  packs: { packId: string; version: string; digest: string }[];
  /** Distinct skills covered, from the referenced packs' skill lists. */
  skillGraph: string[];
}

/** The result of opening one topic without enrolment. */
export interface OpenedTopic {
  pack: { packId: string; version: string; digest: string };
  enrolled: false;
}

/** Durable learner-owned goal record (the selection record only; never
 *  progress, evidence, instances or packs). Serve binds the store row. */
export interface CareerPathGoalRecord {
  load(): { pathId: string } | null;
  save(goal: { pathId: string }): void;
}

export interface CareerPathsOptions {
  /** Instance seam (read-only here): goal changes never write instances. */
  instances: Pick<LearningInstances, 'getInstance'>;
  /** Pack registry port; the in-memory registry below is the default. */
  registry?: PackRegistry;
  /** Optional durable goal record; absent keeps the goal in memory. */
  goalRecord?: CareerPathGoalRecord;
}

/** The shared-pack registry: immutable (packId, version) → record. */
export interface PackRegistry {
  register(record: SharedPackRecord): CareerPathsOutcome<SharedPackRecord>;
  lookup(packId: string, version: string): SharedPackRecord | null;
}

/** The career-paths port the learning runtime consumes. */
export interface CareerPaths {
  registerPack(record: SharedPackRecord): CareerPathsOutcome<SharedPackRecord>;
  definePath(input: {
    pathId: string;
    title: string;
    references: readonly PathReference[];
  }): CareerPathsOutcome<ResolvedPath>;
  resolvePath(input: { pathId: string }): CareerPathsOutcome<ResolvedPath>;
  removePathReference(input: {
    pathId: string;
    packId: string;
    version: string;
  }): CareerPathsOutcome<ResolvedPath>;
  openTopic(input: { packId: string; version: string }): CareerPathsOutcome<OpenedTopic>;
  setGoal(input: { pathId: string }): CareerPathsOutcome<{ pathId: string }>;
  getGoal(): CareerPathsOutcome<{ pathId: string } | null>;
}

const DETAIL_MAX = 2000;

function ok<T>(value: T): CareerPathsOutcome<T> {
  return { status: 'ok', value };
}

function refused<T>(reason: CareerPathsRefusalReason, detail: string): CareerPathsOutcome<T> {
  return { status: 'refused', reason, detail };
}

function truncate(text: string): string {
  return text.length > DETAIL_MAX ? `${text.slice(0, DETAIL_MAX)}…` : text;
}

function nonEmpty(v: unknown): v is string {
  return typeof v === 'string' && v.trim() !== '';
}

function packKey(packId: string, version: string): string {
  return `${packId}@${version}`;
}

/** The in-memory immutable registry (tests/dev default). Registering the
 *  same (packId, version) with the same digest is idempotent; a different
 *  digest refuses — one version, one immutable record. */
export function createMemoryPackRegistry(): PackRegistry {
  const records = new Map<string, SharedPackRecord>();
  return {
    register(record) {
      if (!record || !nonEmpty(record.packId) || !nonEmpty(record.version) || !nonEmpty(record.digest)) {
        return refused('invalid-input', 'registerPack needs a pack id, a version and a lock digest');
      }
      const key = packKey(record.packId, record.version);
      const existing = records.get(key);
      if (existing) {
        if (existing.digest !== record.digest) {
          return refused(
            'version-conflict',
            truncate(
              `${key} is already registered with digest ${truncate(existing.digest)}; refusing a different digest for the same immutable version`,
            ),
          );
        }
        return ok({ ...existing, skills: [...existing.skills] });
      }
      const stored: SharedPackRecord = {
        packId: record.packId,
        version: record.version,
        digest: record.digest,
        skills: [...(record.skills ?? [])],
      };
      records.set(key, stored);
      return ok({ ...stored, skills: [...stored.skills] });
    },
    lookup(packId, version) {
      const found = records.get(packKey(packId, version));
      return found ? { ...found, skills: [...found.skills] } : null;
    },
  };
}

/** Create the career-paths port over the injected instance seam. */
export function createCareerPaths(options: CareerPathsOptions): CareerPaths {
  // The instance seam is read-only for this port: goal changes must never
  // write instances, so only `getInstance` is accepted — there is no write
  // handle to misuse. Kept for composition with the career surface.
  void options.instances;
  const registry = options.registry ?? createMemoryPackRegistry();
  const paths = new Map<string, { pathId: string; title: string; references: PathReference[] }>();
  let currentGoal: { pathId: string } | null = options.goalRecord?.load() ?? null;

  function resolvedView(pathId: string, title: string, references: readonly PathReference[]): ResolvedPath {
    const packs: ResolvedPath['packs'] = [];
    const seen = new Set<string>();
    const skills = new Set<string>();
    for (const ref of references) {
      const record = registry.lookup(ref.packId, ref.version);
      if (!record) continue; // validated at define time; defensive only
      const key = packKey(record.packId, record.version);
      if (!seen.has(key)) {
        seen.add(key);
        packs.push({ packId: record.packId, version: record.version, digest: record.digest });
      }
      for (const skill of record.skills) skills.add(skill);
    }
    return {
      pathId,
      title,
      references: references.map((r) => ({ ...r })),
      packs,
      skillGraph: [...skills].sort(),
    };
  }

  function registerPack(record: SharedPackRecord): CareerPathsOutcome<SharedPackRecord> {
    return registry.register(record);
  }

  function definePath(input: { pathId: string; title: string; references: readonly PathReference[] }): CareerPathsOutcome<ResolvedPath> {
    if (!input || !nonEmpty(input.pathId) || !nonEmpty(input.title) || !Array.isArray(input.references) || input.references.length === 0) {
      return refused('invalid-input', 'definePath needs a path id, a title and at least one pack reference');
    }
    for (const ref of input.references) {
      if (!ref || !nonEmpty(ref.packId) || !nonEmpty(ref.version)) {
        return refused('invalid-input', 'each path reference needs a pack id and a version (references only — never pack bodies)');
      }
      if (!registry.lookup(ref.packId, ref.version)) {
        return refused(
          'unknown-pack-version',
          truncate(`path "${input.pathId}" references ${ref.packId}@${ref.version}, which the registry does not serve; register that exact compatible version first`),
        );
      }
    }
    const stored = {
      pathId: input.pathId,
      title: input.title,
      references: input.references.map((r) => ({ ...r })),
    };
    paths.set(input.pathId, stored);
    return ok(resolvedView(stored.pathId, stored.title, stored.references));
  }

  function resolvePath(input: { pathId: string }): CareerPathsOutcome<ResolvedPath> {
    if (!input || !nonEmpty(input.pathId)) {
      return refused('invalid-input', 'resolvePath needs a path id');
    }
    const found = paths.get(input.pathId);
    if (!found) return refused('no-path', `no career path "${input.pathId}" is defined`);
    return ok(resolvedView(found.pathId, found.title, found.references));
  }

  function removePathReference(input: { pathId: string; packId: string; version: string }): CareerPathsOutcome<ResolvedPath> {
    if (!input || !nonEmpty(input.pathId) || !nonEmpty(input.packId) || !nonEmpty(input.version)) {
      return refused('invalid-input', 'removePathReference needs a path id and a pack reference');
    }
    const found = paths.get(input.pathId);
    if (!found) return refused('no-path', `no career path "${input.pathId}" is defined`);
    // Only this path's edge is removed. The shared registry record stays:
    // another path or instance pinning the same version keeps serving it.
    found.references = found.references.filter(
      (r) => !(r.packId === input.packId && r.version === input.version),
    );
    return ok(resolvedView(found.pathId, found.title, found.references));
  }

  function openTopic(input: { packId: string; version: string }): CareerPathsOutcome<OpenedTopic> {
    if (!input || !nonEmpty(input.packId) || !nonEmpty(input.version)) {
      return refused('invalid-input', 'openTopic needs a pack id and a version');
    }
    const record = registry.lookup(input.packId, input.version);
    if (!record) {
      return refused('no-pack', `no shared pack ${input.packId}@${input.version} is registered; nothing was opened`);
    }
    return ok({
      pack: { packId: record.packId, version: record.version, digest: record.digest },
      enrolled: false,
    });
  }

  function setGoal(input: { pathId: string }): CareerPathsOutcome<{ pathId: string }> {
    if (!input || !nonEmpty(input.pathId)) {
      return refused('invalid-input', 'setGoal needs a path id');
    }
    if (!paths.has(input.pathId)) {
      return refused('no-path', `no career path "${input.pathId}" is defined; the goal was not changed`);
    }
    // The selection record only (design D6): instances, evidence and rubric
    // history are never touched by a goal change.
    currentGoal = { pathId: input.pathId };
    options.goalRecord?.save({ ...currentGoal });
    return ok({ ...currentGoal });
  }

  function getGoal(): CareerPathsOutcome<{ pathId: string } | null> {
    return ok(currentGoal ? { ...currentGoal } : null);
  }

  return { registerPack, definePath, resolvePath, removePathReference, openTopic, setGoal, getGoal };
}
