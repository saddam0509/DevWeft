// Exercise workspace copies (learning-scales-and-comprehension task 2.3,
// DW-026/DW-025; EDU-06; AC-22; ADR-013/017/026; design D4): the host copies
// chosen project code into a disposable exercise workspace under the
// instance/scratch root; predict/investigate/modify steps happen there and
// the real project is never mutated. A variation reaches the project only
// through an explicit learner apply, which writes back only the variation
// diff and refuses fail-closed when a source file changed since the copy
// (a learner's newer real edit is never clobbered). Reset discards the
// workspace dir and its record only — project and sibling workspaces are
// untouched (reset isolation).
//
// Every copied file carries a source-linked evidence link (source path +
// SHA-256 at copy time), emitted through the injected `onEvidence` seam and
// returned on apply, so comprehension/assessment evidence can link back to
// the copied source (design D4 / spec scenario "Context comes from real
// project code"). Paths are confined to the workspace root: traversal,
// absolute paths, symlinked sources and `..` segments are refused, and no
// write ever lands outside the disposable workspace without an apply.
// Node built-ins only; outcomes are values, never throws, mirroring
// sign-off.ts/instances.ts.
import { createHash } from 'node:crypto';
import {
  copyFileSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';

/** Refusal reasons for workspace operations — closed set, stable for callers. */
export type WorkspaceRefusalReason =
  | 'invalid-input'
  | 'no-workspace'
  | 'source-missing'
  | 'source-changed'
  | 'outside-workspace'
  | 'limit-exceeded';

/** Outcome of a workspace operation: a value, or a refusal with its reason. */
export type ExerciseWorkspaceOutcome<T> =
  | { status: 'ok'; value: T }
  | { status: 'refused'; reason: WorkspaceRefusalReason; detail: string };

/** One copied source file and its hash link back to the real project. */
export interface WorkspaceFileLink {
  /** Workspace-relative path of the copy (POSIX separators). */
  relPath: string;
  /** Project-relative path the copy came from. */
  sourceRelPath: string;
  /** SHA-256 of the source bytes at copy time. */
  sourceSha256: string;
  /** SHA-256 of the copied bytes (identical at copy time). */
  copiedSha256: string;
}

/** Source-linked evidence emitted for a copy/apply step. */
export interface WorkspaceEvidenceLink {
  kind: 'copy' | 'apply';
  workspaceId: string;
  sourceRelPath: string;
  sourceSha256: string;
  /** Hash written by an apply (the variation hash); equals source on copy. */
  resultSha256: string;
}

/** The durable workspace record: pin of source hashes the copies came from. */
export interface ExerciseWorkspaceRecord {
  workspaceId: string;
  /** Absolute disposable workspace directory. */
  workspaceDir: string;
  /** Absolute project directory the copies came from. */
  sourceDir: string;
  files: WorkspaceFileLink[];
  createdAt: number;
}

/** Persistence port for workspace records (memory store below is the default). */
export interface ExerciseWorkspaceStore {
  load(id: string): ExerciseWorkspaceRecord | null;
  save(record: ExerciseWorkspaceRecord): void;
  delete(id: string): boolean;
}

/** Bounds for one copy: fail-closed refusal beyond either limit. */
export interface ExerciseWorkspaceLimits {
  maxFiles: number;
  maxTotalBytes: number;
}

export const DEFAULT_WORKSPACE_LIMITS: ExerciseWorkspaceLimits = {
  maxFiles: 512,
  maxTotalBytes: 64 * 1024 * 1024,
};

export interface CreateWorkspaceInput {
  workspaceId: string;
  /** Project directory to copy from (never written by copy/modify steps). */
  sourceDir: string;
  /** Project-relative files to copy (regular files only; no symlinks). */
  paths: readonly string[];
}

export interface WorkspaceDiff {
  modified: WorkspaceFileLink[];
  added: WorkspaceFileLink[];
  deleted: WorkspaceFileLink[];
}

export interface ApplyVariationResult {
  written: WorkspaceFileLink[];
  evidence: WorkspaceEvidenceLink[];
}

export interface ExerciseWorkspacesOptions {
  /** Disposable root; each workspace lives at `<root>/<workspaceId>`. */
  workspaceRoot: string;
  store: ExerciseWorkspaceStore;
  /** Source-linked evidence sink (copy + apply). Optional. */
  onEvidence?: (link: WorkspaceEvidenceLink) => void;
  limits?: Partial<ExerciseWorkspaceLimits>;
  /** Injectable clock (epoch ms); default `Date.now`. */
  now?: () => number;
}

/** The exercise-workspace port the learning runtime consumes. */
export interface ExerciseWorkspaces {
  createWorkspace(input: CreateWorkspaceInput): ExerciseWorkspaceOutcome<ExerciseWorkspaceRecord>;
  getWorkspace(workspaceId: string): ExerciseWorkspaceOutcome<ExerciseWorkspaceRecord | null>;
  readWorkspaceFile(workspaceId: string, relPath: string): ExerciseWorkspaceOutcome<{ content: string }>;
  writeWorkspaceFile(workspaceId: string, relPath: string, content: string): ExerciseWorkspaceOutcome<WorkspaceFileLink>;
  variationDiff(workspaceId: string): ExerciseWorkspaceOutcome<WorkspaceDiff>;
  applyVariation(workspaceId: string): ExerciseWorkspaceOutcome<ApplyVariationResult>;
  resetWorkspace(workspaceId: string): ExerciseWorkspaceOutcome<boolean>;
}

const DETAIL_MAX = 2000;

function ok<T>(value: T): ExerciseWorkspaceOutcome<T> {
  return { status: 'ok', value };
}

function refused<T>(reason: WorkspaceRefusalReason, detail: string): ExerciseWorkspaceOutcome<T> {
  return { status: 'refused', reason, detail };
}

function errText(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

function truncate(text: string): string {
  return text.length > DETAIL_MAX ? `…${text.slice(-DETAIL_MAX)}` : text;
}

function nonEmpty(v: unknown): v is string {
  return typeof v === 'string' && v.trim() !== '';
}

function sha256Hex(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex');
}

/** Workspace ids are single path segments — never traversal. */
function validWorkspaceId(v: unknown): v is string {
  return typeof v === 'string' && /^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(v) && !v.includes('..');
}

/**
 * Normalise a project/workspace-relative path to POSIX form, or refuse.
 * Refuses absolute paths, `..` escapes, empty segments and backslash tricks.
 */
function safeRelPath(v: unknown): string | null {
  if (typeof v !== 'string' || v.length === 0) return null;
  if (v.includes('\\') || v.includes('\0')) return null;
  if (isAbsolute(v)) return null;
  const parts = v.split('/');
  for (const part of parts) {
    if (part === '' || part === '.' || part === '..') return null;
  }
  return parts.join('/');
}

/** Resolve `rel` under `base`, refusing anything that escapes `base`. */
function resolveInside(base: string, rel: string): string | null {
  const target = resolve(join(base, ...rel.split('/')));
  const relToBase = relative(resolve(base), target);
  if (relToBase === '' || relToBase.startsWith(`..${sep}`) || relToBase === '..' || isAbsolute(relToBase)) {
    return null;
  }
  return target;
}

function copyRecord(record: ExerciseWorkspaceRecord): ExerciseWorkspaceRecord {
  return { ...record, files: record.files.map((f) => ({ ...f })) };
}

/** In-memory record store: deep copies both ways, like sign-off's store. */
export function createMemoryWorkspaceStore(): ExerciseWorkspaceStore {
  const records = new Map<string, ExerciseWorkspaceRecord>();
  return {
    load(id) {
      const found = records.get(id);
      return found ? copyRecord(found) : null;
    },
    save(record) {
      records.set(record.workspaceId, copyRecord(record));
    },
    delete(id) {
      return records.delete(id);
    },
  };
}

/**
 * SHA-256 fingerprint of a whole directory tree (relative paths + per-file
 * hashes, sorted) — the byte-identical proof used by containment tests.
 * Returns a 64-hex digest; an empty/missing dir fingerprints as the hash of
 * empty input. Symlinks are hashed by their target bytes' absence marker
 * (link text), never followed.
 */
export function treeFingerprint(dir: string): string {
  const hash = createHash('sha256');
  const walk = (current: string, prefix: string): void => {
    let entries: string[];
    try {
      entries = readdirSync(current).sort();
    } catch {
      return;
    }
    for (const name of entries) {
      const rel = prefix === '' ? name : `${prefix}/${name}`;
      const full = join(current, name);
      const st = lstatSync(full);
      if (st.isSymbolicLink()) {
        hash.update(`link\0${rel}\0`);
        continue;
      }
      if (st.isDirectory()) {
        walk(full, rel);
        continue;
      }
      if (st.isFile()) {
        hash.update(`file\0${rel}\0`);
        hash.update(readFileSync(full));
        hash.update('\0');
      }
    }
  };
  walk(dir, '');
  return hash.digest('hex');
}

/** Create the exercise-workspace port over one disposable root (design D4). */
export function createExerciseWorkspaces(options: ExerciseWorkspacesOptions): ExerciseWorkspaces {
  if (!options?.workspaceRoot || !options.store) {
    throw new Error('createExerciseWorkspaces: workspaceRoot and store are required');
  }
  const root = resolve(options.workspaceRoot);
  const limits: ExerciseWorkspaceLimits = { ...DEFAULT_WORKSPACE_LIMITS, ...(options.limits ?? {}) };
  const now = options.now ?? Date.now;
  const emit = (link: WorkspaceEvidenceLink): void => {
    try {
      options.onEvidence?.(link);
    } catch {
      // Evidence sinks are observers; a sink failure must not break the copy.
    }
  };

  function loadRecord(workspaceId: string): ExerciseWorkspaceRecord | null {
    try {
      return options.store.load(workspaceId);
    } catch {
      return null;
    }
  }

  function createWorkspace(input: CreateWorkspaceInput): ExerciseWorkspaceOutcome<ExerciseWorkspaceRecord> {
    if (!input || typeof input !== 'object') return refused('invalid-input', 'createWorkspace needs an input');
    if (!validWorkspaceId(input.workspaceId)) {
      return refused('invalid-input', `createWorkspace: unsafe workspace id "${String(input.workspaceId)}"`);
    }
    if (!nonEmpty(input.sourceDir)) return refused('invalid-input', 'createWorkspace needs a sourceDir');
    if (!Array.isArray(input.paths) || input.paths.length === 0) {
      return refused('invalid-input', 'createWorkspace needs at least one path to copy');
    }
    if (input.paths.length > limits.maxFiles) {
      return refused('limit-exceeded', `createWorkspace: ${input.paths.length} files exceeds the ${limits.maxFiles}-file limit`);
    }
    const sourceDir = resolve(input.sourceDir);
    let sourceStat;
    try {
      sourceStat = statSync(sourceDir);
    } catch {
      return refused('source-missing', `createWorkspace: source dir "${input.sourceDir}" does not exist`);
    }
    if (!sourceStat.isDirectory()) {
      return refused('source-missing', `createWorkspace: source dir "${input.sourceDir}" is not a directory`);
    }

    const relPaths: string[] = [];
    const seen = new Set<string>();
    for (const raw of input.paths) {
      const rel = safeRelPath(raw);
      if (rel === null) return refused('outside-workspace', `createWorkspace: unsafe source path "${String(raw)}"`);
      if (seen.has(rel)) return refused('invalid-input', `createWorkspace: duplicate path "${rel}"`);
      seen.add(rel);
      relPaths.push(rel);
    }

    // Validate every source before writing anything: regular files only,
    // symlinks refused (never followed), under the byte limit.
    const planned: { rel: string; sourcePath: string; bytes: Buffer }[] = [];
    let totalBytes = 0;
    for (const rel of relPaths) {
      const sourcePath = resolveInside(sourceDir, rel);
      if (sourcePath === null) return refused('outside-workspace', `createWorkspace: "${rel}" escapes the source dir`);
      let st;
      try {
        st = lstatSync(sourcePath);
      } catch {
        return refused('source-missing', `createWorkspace: source file "${rel}" does not exist`);
      }
      if (st.isSymbolicLink()) return refused('invalid-input', `createWorkspace: source "${rel}" is a symlink; refusing to follow it`);
      if (!st.isFile()) return refused('invalid-input', `createWorkspace: source "${rel}" is not a regular file`);
      totalBytes += st.size;
      if (totalBytes > limits.maxTotalBytes) {
        return refused('limit-exceeded', `createWorkspace: copy exceeds the ${limits.maxTotalBytes}-byte limit`);
      }
      planned.push({ rel, sourcePath, bytes: readFileSync(sourcePath) });
    }

    const workspaceDir = join(root, input.workspaceId);
    try {
      mkdirSync(workspaceDir, { recursive: true, mode: 0o700 });
      const files: WorkspaceFileLink[] = [];
      for (const item of planned) {
        const dest = resolveInside(workspaceDir, item.rel);
        if (dest === null) return refused('outside-workspace', `createWorkspace: "${item.rel}" escapes the workspace`);
        mkdirSync(dirname(dest), { recursive: true, mode: 0o700 });
        // Owner-only bytes: a copied project file may carry secrets.
        writeFileSync(dest, item.bytes, { mode: 0o600 });
        const digest = sha256Hex(item.bytes);
        files.push({ relPath: item.rel, sourceRelPath: item.rel, sourceSha256: digest, copiedSha256: digest });
        emit({ kind: 'copy', workspaceId: input.workspaceId, sourceRelPath: item.rel, sourceSha256: digest, resultSha256: digest });
      }
      const record: ExerciseWorkspaceRecord = {
        workspaceId: input.workspaceId,
        workspaceDir,
        sourceDir,
        files,
        createdAt: now(),
      };
      options.store.save(record);
      return ok(copyRecord(record));
    } catch (err) {
      return refused('invalid-input', `createWorkspace failed: ${truncate(errText(err))}`);
    }
  }

  function getWorkspace(workspaceId: string): ExerciseWorkspaceOutcome<ExerciseWorkspaceRecord | null> {
    if (!validWorkspaceId(workspaceId)) return refused('invalid-input', `getWorkspace: unsafe workspace id "${String(workspaceId)}"`);
    const record = loadRecord(workspaceId);
    return ok(record ? copyRecord(record) : null);
  }

  function workspaceFilePath(record: ExerciseWorkspaceRecord, relPath: string): string | null {
    const rel = safeRelPath(relPath);
    if (rel === null) return null;
    return resolveInside(record.workspaceDir, rel);
  }

  function readWorkspaceFile(workspaceId: string, relPath: string): ExerciseWorkspaceOutcome<{ content: string }> {
    if (!validWorkspaceId(workspaceId)) return refused('invalid-input', `readWorkspaceFile: unsafe workspace id "${String(workspaceId)}"`);
    const record = loadRecord(workspaceId);
    if (!record) return refused('no-workspace', `no exercise workspace "${workspaceId}"`);
    const target = workspaceFilePath(record, relPath);
    if (target === null) return refused('outside-workspace', `readWorkspaceFile: unsafe path "${String(relPath)}"`);
    try {
      return ok({ content: readFileSync(target, 'utf8') });
    } catch (err) {
      return refused('source-missing', `readWorkspaceFile failed: ${truncate(errText(err))}`);
    }
  }

  function writeWorkspaceFile(
    workspaceId: string,
    relPath: string,
    content: string,
  ): ExerciseWorkspaceOutcome<WorkspaceFileLink> {
    if (!validWorkspaceId(workspaceId)) return refused('invalid-input', `writeWorkspaceFile: unsafe workspace id "${String(workspaceId)}"`);
    if (typeof content !== 'string') return refused('invalid-input', 'writeWorkspaceFile needs string content');
    const record = loadRecord(workspaceId);
    if (!record) return refused('no-workspace', `no exercise workspace "${workspaceId}"`);
    const target = workspaceFilePath(record, relPath);
    if (target === null) return refused('outside-workspace', `writeWorkspaceFile: unsafe path "${String(relPath)}"`);
    try {
      mkdirSync(dirname(target), { recursive: true, mode: 0o700 });
      writeFileSync(target, Buffer.from(content, 'utf8'), { mode: 0o600 });
      const rel = safeRelPath(relPath) as string;
      const pinned = record.files.find((f) => f.relPath === rel);
      const digest = sha256Hex(Buffer.from(content, 'utf8'));
      const link: WorkspaceFileLink = pinned
        ? { ...pinned, copiedSha256: digest }
        : { relPath: rel, sourceRelPath: rel, sourceSha256: digest, copiedSha256: digest };
      return ok(link);
    } catch (err) {
      return refused('invalid-input', `writeWorkspaceFile failed: ${truncate(errText(err))}`);
    }
  }

  /** Current workspace bytes vs the copy-time hashes (variation diff). */
  function diffOf(record: ExerciseWorkspaceRecord): WorkspaceDiff {
    const modified: WorkspaceFileLink[] = [];
    const deleted: WorkspaceFileLink[] = [];
    const seen = new Set<string>();
    for (const pinned of record.files) {
      seen.add(pinned.relPath);
      const target = resolveInside(record.workspaceDir, pinned.relPath);
      if (target === null || !existsSync(target)) {
        deleted.push(pinned);
        continue;
      }
      const digest = sha256Hex(readFileSync(target));
      if (digest !== pinned.copiedSha256) modified.push({ ...pinned, copiedSha256: digest });
    }
    const added: WorkspaceFileLink[] = [];
    const walk = (dir: string, prefix: string): void => {
      for (const name of readdirSync(dir).sort()) {
        const rel = prefix === '' ? name : `${prefix}/${name}`;
        const full = join(dir, name);
        const st = lstatSync(full);
        if (st.isDirectory()) walk(full, rel);
        else if (st.isFile() && !seen.has(rel)) {
          const digest = sha256Hex(readFileSync(full));
          added.push({ relPath: rel, sourceRelPath: rel, sourceSha256: digest, copiedSha256: digest });
        }
      }
    };
    if (existsSync(record.workspaceDir)) walk(record.workspaceDir, '');
    return { modified, added, deleted };
  }

  function variationDiff(workspaceId: string): ExerciseWorkspaceOutcome<WorkspaceDiff> {
    if (!validWorkspaceId(workspaceId)) return refused('invalid-input', `variationDiff: unsafe workspace id "${String(workspaceId)}"`);
    const record = loadRecord(workspaceId);
    if (!record) return refused('no-workspace', `no exercise workspace "${workspaceId}"`);
    try {
      return ok(diffOf(record));
    } catch (err) {
      return refused('invalid-input', `variationDiff failed: ${truncate(errText(err))}`);
    }
  }

  function applyVariation(workspaceId: string): ExerciseWorkspaceOutcome<ApplyVariationResult> {
    if (!validWorkspaceId(workspaceId)) return refused('invalid-input', `applyVariation: unsafe workspace id "${String(workspaceId)}"`);
    const record = loadRecord(workspaceId);
    if (!record) return refused('no-workspace', `no exercise workspace "${workspaceId}"`);
    try {
      const diff = diffOf(record);
      // Fail closed: every modified/deleted source must still hash to its
      // copy-time hash in the real project — a newer real edit wins and the
      // apply refuses without writing anything.
      for (const file of [...diff.modified, ...diff.deleted]) {
        const sourcePath = resolveInside(record.sourceDir, file.sourceRelPath);
        if (sourcePath === null) return refused('outside-workspace', `applyVariation: "${file.sourceRelPath}" escapes the project`);
        let current: string | null = null;
        try {
          if (lstatSync(sourcePath).isFile()) current = sha256Hex(readFileSync(sourcePath));
        } catch {
          current = null;
        }
        if (current !== file.sourceSha256) {
          return refused(
            'source-changed',
            `applyVariation: project file "${file.sourceRelPath}" changed since the copy; refusing to overwrite it (reset or re-copy to continue)`,
          );
        }
      }
      const written: WorkspaceFileLink[] = [];
      const evidence: WorkspaceEvidenceLink[] = [];
      for (const file of [...diff.modified, ...diff.added]) {
        const sourcePath = resolveInside(record.sourceDir, file.sourceRelPath);
        const workPath = resolveInside(record.workspaceDir, file.relPath);
        if (sourcePath === null || workPath === null) {
          return refused('outside-workspace', `applyVariation: "${file.relPath}" escapes its root`);
        }
        mkdirSync(dirname(sourcePath), { recursive: true });
        copyFileSync(workPath, sourcePath);
        const digest = sha256Hex(readFileSync(workPath));
        const appliedLink: WorkspaceFileLink = { ...file, copiedSha256: digest, sourceSha256: digest };
        written.push(appliedLink);
        const link: WorkspaceEvidenceLink = {
          kind: 'apply',
          workspaceId,
          sourceRelPath: file.sourceRelPath,
          sourceSha256: file.sourceSha256,
          resultSha256: digest,
        };
        evidence.push(link);
        emit(link);
      }
      for (const file of diff.deleted) {
        const sourcePath = resolveInside(record.sourceDir, file.sourceRelPath);
        if (sourcePath !== null && existsSync(sourcePath)) rmSync(sourcePath);
      }
      // Re-pin the record to the applied state so a second apply is a no-op
      // diff rather than a stale-hash refusal.
      const refreshed: ExerciseWorkspaceRecord = {
        ...record,
        files: record.files
          .filter((f) => !diff.deleted.some((d) => d.relPath === f.relPath))
          .map((f) => {
            const hit = written.find((w) => w.relPath === f.relPath);
            return hit ? { ...f, sourceSha256: hit.sourceSha256, copiedSha256: hit.copiedSha256 } : f;
          })
          .concat(diff.added.map((a) => ({ relPath: a.relPath, sourceRelPath: a.sourceRelPath, sourceSha256: a.copiedSha256, copiedSha256: a.copiedSha256 }))),
      };
      options.store.save(refreshed);
      return ok({ written, evidence });
    } catch (err) {
      return refused('invalid-input', `applyVariation failed: ${truncate(errText(err))}`);
    }
  }

  function resetWorkspace(workspaceId: string): ExerciseWorkspaceOutcome<boolean> {
    if (!validWorkspaceId(workspaceId)) return refused('invalid-input', `resetWorkspace: unsafe workspace id "${String(workspaceId)}"`);
    const record = loadRecord(workspaceId);
    if (!record) return refused('no-workspace', `no exercise workspace "${workspaceId}"`);
    try {
      // Discard the workspace only: the dir under the disposable root and
      // its record. The project and sibling workspaces are never touched.
      const dir = resolve(record.workspaceDir);
      const relToRoot = relative(root, dir);
      if (relToRoot.startsWith(`..${sep}`) || relToRoot === '..' || isAbsolute(relToRoot) || relToRoot === '') {
        return refused('outside-workspace', `resetWorkspace: workspace "${workspaceId}" is not inside the disposable root`);
      }
      rmSync(dir, { recursive: true, force: true });
      options.store.delete(workspaceId);
      return ok(true);
    } catch (err) {
      return refused('invalid-input', `resetWorkspace failed: ${truncate(errText(err))}`);
    }
  }

  return {
    createWorkspace,
    getWorkspace,
    readWorkspaceFile,
    writeWorkspaceFile,
    variationDiff,
    applyVariation,
    resetWorkspace,
  };
}
