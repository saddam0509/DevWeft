// Mission packs (DW-026; ADR-028; learning-paths design D1, tasks 1.1/1.2):
// a versioned first-party data pack is schema-validated and read without
// ever executing or following anything in it. The loader refuses unknown
// checks/schema versions, paths escaping the pack, symlinks, oversized and
// executable/binary files with the reason, never partly loads, and writes
// nothing. A pack grants no permissions and waives no policy — it is data
// only; the check *engines* (task 1.2 runners) are separate. Pure of stores
// and networks; Node built-ins only.
import {
  constants,
  lstatSync,
  openSync,
  readSync,
  closeSync,
  readdirSync,
  realpathSync,
} from 'node:fs';
import { isAbsolute, join, resolve, sep } from 'node:path';

/** The only schema version this loader reads. */
export const MISSION_PACK_SCHEMA_VERSION = 1;

/** Registered engine check ids (design D1) — the closed set a pack may name. */
export const REGISTERED_CHECKS = [
  'openspec-valid',
  'git-has-commit',
  'git-remote-has-commit',
  'tests-pass',
  'file-exists',
  'url-responds',
  'learner-confirms',
] as const;

export type MissionCheckId = (typeof REGISTERED_CHECKS)[number];

const CHECK_SET: ReadonlySet<string> = new Set<string>(REGISTERED_CHECKS);

/** Mission completion paths (design D1); every pack keeps the local route. */
export type MissionCompletionPath = 'local' | 'hosted-optional';

const COMPLETION_PATHS: readonly MissionCompletionPath[] = ['local', 'hosted-optional'];

/** Pack constraints (design D1). Defaults are the zero-cost local posture. */
export interface MissionConstraints {
  /** `true` unless the pack explicitly opts out of synthetic data. */
  synthetic_data_default: boolean;
  /** Incremental spend the pack itself needs; never negative. */
  incremental_budget: number;
  /** External actions still need explicit approval even when a pack allows them. */
  external_actions_require_approval: boolean;
}

export const DEFAULT_MISSION_CONSTRAINTS: MissionConstraints = {
  synthetic_data_default: true,
  incremental_budget: 0,
  external_actions_require_approval: true,
};

/** One validated chapter: content stays pack-relative POSIX, in pack order. */
export interface MissionChapter {
  id: string;
  title: string;
  /** Normalised pack-relative POSIX path (`chapters/<file>`). */
  content: string;
  evidence: string[];
  prerequisites: string[];
  checks: MissionCheckId[];
}

/** A loaded, validated mission pack (pinned version included). */
export interface Mission {
  schemaVersion: typeof MISSION_PACK_SCHEMA_VERSION;
  id: string;
  version: string;
  title: string;
  level: string | null;
  objectives: string[];
  completionPaths: MissionCompletionPath[];
  constraints: MissionConstraints;
  chapters: MissionChapter[];
}

/** Why a pack was refused — closed set, stable for callers and tests. */
export type MissionRefusalReason =
  | 'invalid-json'
  | 'invalid-pack'
  | 'unsupported-schema'
  | 'unknown-check'
  | 'path-escape'
  | 'missing-file'
  | 'symlink-refused'
  | 'oversized-file'
  | 'executable-content'
  | 'binary-content';

/** Load outcome: a whole validated pack, or a refusal with its reason. */
export type LoadMissionOutcome =
  | { status: 'loaded'; mission: Mission }
  | { status: 'refused'; reason: MissionRefusalReason; detail: string };

/** Hard caps a loader caller may tighten, never loosen past the defaults. */
export interface MissionLoadLimits {
  /** Per-file cap in bytes (manifest included). */
  maxFileBytes: number;
  /** Whole-pack cap in bytes (manifest + chapter contents). */
  maxTotalBytes: number;
}

export const DEFAULT_MISSION_LOAD_LIMITS: MissionLoadLimits = {
  maxFileBytes: 2 * 1024 * 1024,
  maxTotalBytes: 16 * 1024 * 1024,
};

/** Options for `loadMissionPack`. */
export interface LoadMissionOptions {
  /** Tighten the size caps; loosening past the defaults throws `RangeError`. */
  limits?: Partial<MissionLoadLimits>;
}

// Extensions that denote runnable content: a pack is text, never code.
const EXECUTABLE_EXTENSIONS = new Set([
  '.sh', '.bash', '.zsh', '.fish', '.ksh', '.csh',
  '.ps1', '.psm1', '.bat', '.cmd', '.com',
  '.exe', '.msi', '.dll', '.so', '.dylib',
  '.py', '.pl', '.rb', '.php', '.js', '.mjs', '.cjs', '.ts', '.mts', '.cts',
  '.jar', '.war', '.class',
]);
const SCRIPT_BASENAMES = new Set(['Dockerfile', 'makefile', 'gnumakefile', 'rakefile', 'vagrantfile']);

const TOP_LEVEL_KEYS = new Set([
  'schemaVersion', 'id', 'version', 'title', 'level', 'objectives',
  'completionPaths', 'constraints', 'chapters',
]);
const CHAPTER_KEYS = new Set(['id', 'title', 'content', 'evidence', 'prerequisites', 'checks']);
const CONSTRAINT_KEYS = new Set([
  'synthetic_data_default', 'incremental_budget', 'external_actions_require_approval',
]);

const ID_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const VERSION_RE = /^[A-Za-z0-9][A-Za-z0-9.+-]*$/;
const MAX_ID = 64;
const MAX_TITLE = 200;
const MAX_TEXT = 500;
const MAX_VERSION = 64;

// --- helpers -----------------------------------------------------------------

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function hasExecutableExtension(relPosix: string): boolean {
  const base = relPosix.slice(relPosix.lastIndexOf('/') + 1);
  const dot = base.lastIndexOf('.');
  if (dot > 0 && EXECUTABLE_EXTENSIONS.has(base.slice(dot).toLowerCase())) return true;
  const lower = base.toLowerCase();
  return SCRIPT_BASENAMES.has(lower) || lower.endsWith('.mk');
}

type NormalisedPath = { ok: true; rel: string } | { ok: false; reason: 'path-escape' | 'invalid-pack'; detail: string };

/** Lexically normalise a pack-relative path; refuse anything escaping the pack. */
function normalisePackPath(raw: unknown, what: string): NormalisedPath {
  if (typeof raw !== 'string' || raw.length === 0 || raw.length > 512) {
    return { ok: false, reason: 'invalid-pack', detail: `${what} must be a non-empty relative path` };
  }
  if (raw.includes('\0') || isAbsolute(raw) || /^[A-Za-z]:/.test(raw) || raw.startsWith('\\\\')) {
    return { ok: false, reason: 'path-escape', detail: `${what} "${raw}" is not pack-relative` };
  }
  const out: string[] = [];
  for (const part of raw.split(/[\\/]+/)) {
    if (part === '' || part === '.') continue;
    if (part === '..') {
      if (out.length === 0) return { ok: false, reason: 'path-escape', detail: `${what} "${raw}" escapes the pack` };
      out.pop();
      continue;
    }
    out.push(part);
  }
  if (out.length === 0) return { ok: false, reason: 'invalid-pack', detail: `${what} "${raw}" names the pack root` };
  return { ok: true, rel: out.join('/') };
}

/** Absolute target of a normalised pack-relative path, proven inside `rootAbs`. */
function resolveInside(rootAbs: string, relPosix: string): string | null {
  const abs = resolve(rootAbs, ...relPosix.split('/'));
  if (abs !== rootAbs && !abs.startsWith(rootAbs + sep)) return null;
  return abs;
}

class Refusal extends Error {
  reason: MissionRefusalReason;
  constructor(reason: MissionRefusalReason, detail: string) {
    super(detail);
    this.name = 'MissionRefusal';
    this.reason = reason;
  }
}

function refuse(reason: MissionRefusalReason, detail: string): never {
  throw new Refusal(reason, detail);
}

function checkLimits(limits: MissionLoadLimits): void {
  for (const [key, cap] of Object.entries(DEFAULT_MISSION_LOAD_LIMITS) as Array<[keyof MissionLoadLimits, number]>) {
    const value = limits[key];
    if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0 || value > cap) {
      throw new RangeError(`mission pack limit ${key} must be in (0, ${cap}]`);
    }
  }
}

function readBoundedFile(absPath: string, relPosix: string, limits: MissionLoadLimits): string {
  let st;
  try {
    st = lstatSync(absPath);
  } catch {
    refuse('missing-file', `pack file "${relPosix}" is missing`);
  }
  if (st.isSymbolicLink()) refuse('symlink-refused', `pack file "${relPosix}" is a symlink`);
  if (!st.isFile()) refuse('invalid-pack', `pack file "${relPosix}" is not a regular file`);
  if (st.size > limits.maxFileBytes) {
    refuse('oversized-file', `pack file "${relPosix}" is ${st.size} bytes (limit ${limits.maxFileBytes})`);
  }
  if ((st.mode & 0o111) !== 0) refuse('executable-content', `pack file "${relPosix}" is executable`);
  let buf: Buffer;
  try {
    // O_NOFOLLOW closes the lstat→open symlink-swap race: a path swapped for
    // a link between the stat above and this open refuses instead of following.
    const flags = constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0);
    const fd = openSync(absPath, flags);
    try {
      buf = Buffer.alloc(Math.min(st.size, limits.maxFileBytes));
      let off = 0;
      while (off < buf.length) {
        const n = readSync(fd, buf, off, buf.length - off, off);
        if (n === 0) break;
        off += n;
      }
    } finally {
      closeSync(fd);
    }
  } catch (err) {
    if (err instanceof Refusal) throw err;
    refuse('invalid-pack', `pack file "${relPosix}" cannot be read: ${err instanceof Error ? err.message : String(err)}`);
  }
  const text = buf.toString('utf8');
  if (text.includes('\0')) refuse('binary-content', `pack file "${relPosix}" is binary`);
  if (text.startsWith('#!')) refuse('executable-content', `pack file "${relPosix}" is a script (shebang)`);
  return text;
}

const MAX_PACK_DEPTH = 32;

/** lstat-walk the whole pack tree: symlinks and executables refuse anywhere. */
function walkPackTree(rootAbs: string, relPosix: string, limits: MissionLoadLimits, budget: { total: number }, depth = 0): void {
  if (depth > MAX_PACK_DEPTH) refuse('invalid-pack', `pack nesting exceeds ${MAX_PACK_DEPTH} levels at "${relPosix}"`);
  const absDir = relPosix === '' ? rootAbs : (resolveInside(rootAbs, relPosix) as string);
  let names: string[];
  try {
    names = readdirSync(absDir);
  } catch (err) {
    refuse('invalid-pack', `pack directory "${relPosix || '.'}" cannot be read: ${err instanceof Error ? err.message : String(err)}`);
  }
  for (const name of names.sort()) {
    const rel = relPosix === '' ? name : `${relPosix}/${name}`;
    const abs = join(absDir, name);
    let st;
    try {
      st = lstatSync(abs);
    } catch {
      refuse('invalid-pack', `pack entry "${rel}" cannot be stat'ed`);
    }
    if (st.isSymbolicLink()) refuse('symlink-refused', `pack entry "${rel}" is a symlink`);
    if (st.isDirectory()) {
      walkPackTree(rootAbs, rel, limits, budget, depth + 1);
      continue;
    }
    if (!st.isFile()) refuse('invalid-pack', `pack entry "${rel}" is not a regular file or directory`);
    budget.total += st.size;
    if (budget.total > limits.maxTotalBytes) {
      refuse('oversized-file', `pack exceeds the total size limit (${limits.maxTotalBytes} bytes)`);
    }
    if (st.size > limits.maxFileBytes) {
      refuse('oversized-file', `pack file "${rel}" is ${st.size} bytes (limit ${limits.maxFileBytes})`);
    }
    if ((st.mode & 0o111) !== 0 || hasExecutableExtension(rel)) {
      refuse('executable-content', `pack file "${rel}" is executable content`);
    }
  }
}

// --- manifest parsing --------------------------------------------------------

function parseStringList(decl: unknown, what: string): string[] {
  if (decl === undefined) return [];
  if (!Array.isArray(decl) || decl.some((x) => typeof x !== 'string' || x.length === 0 || x.length > MAX_TEXT)) {
    refuse('invalid-pack', `${what} must be an array of non-empty strings`);
  }
  return decl as string[];
}

function parseConstraints(decl: unknown): MissionConstraints {
  if (decl === undefined) return { ...DEFAULT_MISSION_CONSTRAINTS };
  if (!isPlainObject(decl)) refuse('invalid-pack', 'constraints must be an object');
  for (const key of Object.keys(decl)) {
    if (!CONSTRAINT_KEYS.has(key)) refuse('invalid-pack', `unknown constraint "${key}"`);
  }
  const out: MissionConstraints = { ...DEFAULT_MISSION_CONSTRAINTS };
  if (decl.synthetic_data_default !== undefined) {
    if (typeof decl.synthetic_data_default !== 'boolean') refuse('invalid-pack', 'constraints.synthetic_data_default must be a boolean');
    out.synthetic_data_default = decl.synthetic_data_default;
  }
  if (decl.incremental_budget !== undefined) {
    if (typeof decl.incremental_budget !== 'number' || !Number.isFinite(decl.incremental_budget) || decl.incremental_budget < 0) {
      refuse('invalid-pack', 'constraints.incremental_budget must be a non-negative number');
    }
    out.incremental_budget = decl.incremental_budget;
  }
  if (decl.external_actions_require_approval !== undefined) {
    if (typeof decl.external_actions_require_approval !== 'boolean') {
      refuse('invalid-pack', 'constraints.external_actions_require_approval must be a boolean');
    }
    out.external_actions_require_approval = decl.external_actions_require_approval;
  }
  return out;
}

function parseCompletionPaths(decl: unknown): MissionCompletionPath[] {
  if (decl === undefined) return ['local'];
  if (!Array.isArray(decl) || decl.length === 0) refuse('invalid-pack', 'completionPaths must be a non-empty array');
  for (const p of decl) {
    if (typeof p !== 'string' || !(COMPLETION_PATHS as readonly string[]).includes(p)) {
      refuse('invalid-pack', `unknown completion path "${String(p)}"`);
    }
  }
  if (new Set(decl as string[]).size !== decl.length) refuse('invalid-pack', 'completionPaths contains duplicates');
  if (!decl.includes('local')) refuse('invalid-pack', 'completionPaths must include "local" — local completion is always possible');
  return decl as MissionCompletionPath[];
}

function parseChapters(decl: unknown): MissionChapter[] {
  if (!Array.isArray(decl) || decl.length === 0) refuse('invalid-pack', 'chapters must be a non-empty array');
  const ids = new Set<string>();
  const chapters: MissionChapter[] = [];
  decl.forEach((raw, i) => {
    const where = `chapters[${i}]`;
    if (!isPlainObject(raw)) refuse('invalid-pack', `${where} must be an object`);
    for (const key of Object.keys(raw)) {
      if (!CHAPTER_KEYS.has(key)) refuse('invalid-pack', `${where} has unknown field "${key}"`);
    }
    const id = raw.id;
    if (typeof id !== 'string' || id.length > MAX_ID || !ID_RE.test(id)) {
      refuse('invalid-pack', `${where}.id must be a kebab-case slug`);
    }
    if (ids.has(id)) refuse('invalid-pack', `duplicate chapter id "${id}"`);
    ids.add(id);
    const title = raw.title;
    if (typeof title !== 'string' || title.trim().length === 0 || title.length > MAX_TITLE) {
      refuse('invalid-pack', `${where}.title must be a non-empty string`);
    }
    const contentNorm = normalisePackPath(raw.content, `${where}.content`);
    if (!contentNorm.ok) refuse(contentNorm.reason, contentNorm.detail);
    const evidence = parseStringList(raw.evidence, `${where}.evidence`);
    if (new Set(evidence).size !== evidence.length) refuse('invalid-pack', `${where}.evidence contains duplicates`);
    const prerequisites = parseStringList(raw.prerequisites, `${where}.prerequisites`);
    if (new Set(prerequisites).size !== prerequisites.length) {
      refuse('invalid-pack', `${where}.prerequisites contains duplicates`);
    }
    if (!Array.isArray(raw.checks) || raw.checks.length === 0) {
      refuse('invalid-pack', `${where}.checks must name at least one registered check`);
    }
    const checks: MissionCheckId[] = [];
    for (const c of raw.checks as unknown[]) {
      if (typeof c !== 'string' || !CHECK_SET.has(c)) {
        refuse('unknown-check', `${where} names unregistered check "${String(c)}"`);
      }
      if (checks.includes(c as MissionCheckId)) refuse('invalid-pack', `${where}.checks contains duplicates`);
      checks.push(c as MissionCheckId);
    }
    chapters.push({ id, title, content: contentNorm.rel, evidence, prerequisites, checks });
  });
  // Prerequisites must name earlier chapters (no self, unknown or cycle).
  const index = new Map(chapters.map((c, i) => [c.id, i] as const));
  for (const c of chapters) {
    for (const p of c.prerequisites) {
      const at = index.get(p);
      if (at === undefined) refuse('invalid-pack', `chapter "${c.id}" prerequisite "${p}" is not a chapter`);
      if (p === c.id) refuse('invalid-pack', `chapter "${c.id}" prerequisites itself`);
      if (at >= (index.get(c.id) as number)) {
        refuse('invalid-pack', `chapter "${c.id}" prerequisite "${p}" is not an earlier chapter`);
      }
    }
  }
  return chapters;
}

function parseManifest(text: string): Mission {
  let raw: unknown;
  try {
    raw = JSON.parse(text) as unknown;
  } catch (err) {
    refuse('invalid-json', `mission.json is not valid JSON: ${err instanceof Error ? err.message : String(err)}`);
  }
  if (!isPlainObject(raw)) refuse('invalid-pack', 'mission.json must be a JSON object');
  if (raw.schemaVersion !== MISSION_PACK_SCHEMA_VERSION) {
    refuse('unsupported-schema', `unsupported mission pack schemaVersion ${JSON.stringify(raw.schemaVersion)} (this loader reads ${MISSION_PACK_SCHEMA_VERSION})`);
  }
  for (const key of Object.keys(raw)) {
    if (!TOP_LEVEL_KEYS.has(key)) refuse('invalid-pack', `mission.json has unknown field "${key}"`);
  }
  const id = raw.id;
  if (typeof id !== 'string' || id.length > MAX_ID || !ID_RE.test(id)) {
    refuse('invalid-pack', 'mission id must be a kebab-case slug');
  }
  const version = raw.version;
  if (typeof version !== 'string' || version.length === 0 || version.length > MAX_VERSION || !VERSION_RE.test(version)) {
    refuse('invalid-pack', 'mission version must be a non-empty version string');
  }
  const title = raw.title;
  if (typeof title !== 'string' || title.trim().length === 0 || title.length > MAX_TITLE) {
    refuse('invalid-pack', 'mission title must be a non-empty string');
  }
  let level: string | null = null;
  if (raw.level !== undefined) {
    if (typeof raw.level !== 'string' || raw.level.length === 0 || raw.level.length > MAX_TEXT) {
      refuse('invalid-pack', 'level must be a non-empty string');
    }
    level = raw.level;
  }
  return {
    schemaVersion: MISSION_PACK_SCHEMA_VERSION,
    id,
    version,
    title,
    level,
    objectives: parseStringList(raw.objectives, 'objectives'),
    completionPaths: parseCompletionPaths(raw.completionPaths),
    constraints: parseConstraints(raw.constraints),
    chapters: parseChapters(raw.chapters),
  };
}

// --- loader ------------------------------------------------------------------

/**
 * Load and validate a mission pack at `packDir` (`mission.json` + chapter
 * files). Reads only; writes nothing. A refusal never partly loads.
 * Limits default to `DEFAULT_MISSION_LOAD_LIMITS`; callers may tighten them
 * only (a loosened cap throws `RangeError` — a programming error, not data).
 */
export function loadMissionPack(packDir: string, options: LoadMissionOptions = {}): LoadMissionOutcome {
  const limits: MissionLoadLimits = {
    maxFileBytes: options.limits?.maxFileBytes ?? DEFAULT_MISSION_LOAD_LIMITS.maxFileBytes,
    maxTotalBytes: options.limits?.maxTotalBytes ?? DEFAULT_MISSION_LOAD_LIMITS.maxTotalBytes,
  };
  checkLimits(limits);
  try {
    let st;
    try {
      st = lstatSync(packDir);
    } catch {
      refuse('invalid-pack', `mission pack "${packDir}" does not exist`);
    }
    if (st.isSymbolicLink()) refuse('symlink-refused', 'mission pack directory is a symlink');
    if (!st.isDirectory()) refuse('invalid-pack', `mission pack "${packDir}" is not a directory`);
    const rootAbs = realpathSync(packDir);

    // The whole tree is vetted first: symlink/exec/oversize anywhere refuses.
    walkPackTree(rootAbs, '', limits, { total: 0 });

    const manifestAbs = resolveInside(rootAbs, 'mission.json');
    if (manifestAbs === null) refuse('path-escape', 'mission.json escapes the pack');
    const manifestText = readBoundedFile(manifestAbs, 'mission.json', limits);
    const mission = parseManifest(manifestText);

    // Every chapter content must exist and be clean text inside the pack.
    const seen = new Set<string>();
    for (const chapter of mission.chapters) {
      if (seen.has(chapter.content)) continue;
      seen.add(chapter.content);
      const abs = resolveInside(rootAbs, chapter.content);
      if (abs === null) refuse('path-escape', `chapter "${chapter.id}" content escapes the pack`);
      readBoundedFile(abs, chapter.content, limits);
    }
    return { status: 'loaded', mission };
  } catch (err) {
    if (err instanceof Refusal) return { status: 'refused', reason: err.reason, detail: err.message };
    return {
      status: 'refused',
      reason: 'invalid-pack',
      detail: `mission pack cannot be loaded: ${err instanceof Error ? err.message : String(err)}`,
    };
  }
}

/** Absolute content path for a loaded chapter, or `null` for an unknown id. */
export function chapterContentPath(mission: Mission, packDir: string, chapterId: string): string | null {
  const chapter = mission.chapters.find((c) => c.id === chapterId);
  if (!chapter) return null;
  const abs = resolve(packDir, ...chapter.content.split('/'));
  return abs.startsWith(resolve(packDir) + sep) || abs === resolve(packDir) ? abs : null;
}
