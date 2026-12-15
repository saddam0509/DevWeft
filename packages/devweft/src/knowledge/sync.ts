// Incremental sync (ADR-025): content-hash compare per file, exclusions in
// order (secrets → noise dirs → .gitignore → classification → size cap →
// unreadable), removal sweep for vanished or newly-excluded files. One
// transaction per sync so a crash cannot leave a half-indexed file. Bodies
// pass through the shared redactor before storage; secret-pattern files are
// never opened.

import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { isAbsolute, join, relative, sep } from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import type { KnowledgeDocument, SyncCounts } from './types.ts';
import { classifyPath, isExcludedDirName, isSecretPath } from './classify.ts';
import { GitignoreMatcher, parseGitignore } from './gitignore.ts';
import type { GitignoreRule } from './gitignore.ts';

/** 512 KB per-file cap (knowledge-index spec, ADR-025). */
export const MAX_FILE_BYTES = 512 * 1024;

export interface SyncOptions {
  /** Resolve a project's source root; undefined = unknown project. */
  projectRoot: (projectId: string) => string | undefined;
  /** Virtual documents for the project (task history, run summaries). */
  documents: (projectId: string) => KnowledgeDocument[];
  /** Redactor used for bodies before storage. */
  redact: (text: string) => string;
  /** File read seam (tests inject failures); default fs.readFileSync. */
  readFileBytes: (absolutePath: string) => Buffer;
  /** Whether the trigram table exists in the open database. */
  trigramEnabled: boolean;
}

/**
 * Run one incremental sync of an open index database for a project.
 * `db` is the project's own index file (per-project isolation is structural).
 */
export function syncIndex(
  db: DatabaseSync,
  projectId: string,
  options: SyncOptions,
): SyncCounts {
  const root = options.projectRoot(projectId);
  // Root resolution is validated by the caller (openSyncContext); a missing
  // root directory here means an empty tree (everything removed).
  const counts: SyncCounts = { added: 0, updated: 0, removed: 0, skipped: 0 };
  const seen = new Set<string>();

  const ledger = new Map<string, string>();
  for (const row of db.prepare('SELECT path, hash FROM files').all() as unknown as Array<{ path: string; hash: string }>) {
    ledger.set(row.path, row.hash);
  }

  // Research-imported artefacts (R-P03b 2.1): imported files live under the
  // project root and are also visited by the walk. Their index rows must
  // survive re-index sweeps and their labels must not be dropped: a path
  // present in the research ledger is treated as seen, so the removal
  // sweep below never deletes its rows, and an unchanged imported file
  // keeps its (already correct) row untouched. Image imports have no
  // `files` row at all, so the sweep never sees them.
  const researchPaths = new Set<string>();
  try {
    for (const row of db.prepare('SELECT path FROM research').all() as unknown as Array<{ path: string }>) {
      researchPaths.add(row.path);
    }
  } catch {
    // Older index file without the research table: no imports to preserve.
  }

  const insertStmt = db.prepare('INSERT INTO words(path, body) VALUES(?, ?)');
  const insertGram = options.trigramEnabled
    ? db.prepare('INSERT INTO grams(path, body) VALUES(?, ?)')
    : null;
  const insertFile = db.prepare('INSERT INTO files(path, kind, hash) VALUES(?, ?, ?)');
  const deleteWords = db.prepare('DELETE FROM words WHERE path = ?');
  const deleteGrams = options.trigramEnabled ? db.prepare('DELETE FROM grams WHERE path = ?') : null;
  const deleteFile = db.prepare('DELETE FROM files WHERE path = ?');

  const deletePath = (path: string): void => {
    deleteWords.run(path);
    deleteGrams?.run(path);
    deleteFile.run(path);
  };

  const indexCandidate = (path: string, kind: string, buf: Buffer): void => {
    seen.add(path);
    const hash = createHash('sha256').update(buf).digest('hex');
    const prior = ledger.get(path);
    if (prior === hash) return; // unchanged: skip, row untouched
    if (prior !== undefined) {
      deletePath(path);
      counts.updated += 1;
    } else {
      counts.added += 1;
    }
    const body = options.redact(buf.toString('utf8'));
    insertStmt.run(path, body);
    insertGram?.run(path, body);
    insertFile.run(path, kind, hash);
  };

  db.exec('BEGIN');
  try {
    if (root !== undefined) {
      let rootReal: string;
      try {
        rootReal = realpathSync(root);
      } catch {
        rootReal = root;
      }
      walk(root, rootReal, '', new GitignoreMatcher(), {
        onFile: (rel, abs) => {
          if (isSecretPath(rel)) {
            counts.skipped += 1;
            return;
          }
          const kind = classifyPath(rel);
          if (kind === null) {
            counts.skipped += 1;
            return;
          }
          let buf: Buffer;
          try {
            buf = options.readFileBytes(abs);
          } catch {
            counts.skipped += 1; // unreadable: skipped and reported, never fatal
            return;
          }
          if (buf.length > MAX_FILE_BYTES) {
            counts.skipped += 1;
            return;
          }
          indexCandidate(rel, kind, buf);
        },
        onSkippedFile: () => {
          counts.skipped += 1;
        },
      });
    }

    // Virtual documents (task history, run summaries): same hash/size/redact
    // treatment; secret-path rules do not apply to trusted internal content.
    for (const doc of options.documents(projectId)) {
      const buf = Buffer.from(doc.content, 'utf8');
      if (buf.length > MAX_FILE_BYTES) {
        counts.skipped += 1;
        continue;
      }
      indexCandidate(doc.path, doc.kind, buf);
    }

    // Removal sweep: every ledger path not seen this sync leaves the index.
    // Files that became excluded count as removed, never skipped (spec).
    // Research-imported paths are exempt (R-P03b 2.1): their rows were
    // written by importResearch, and a later classification/size skip must
    // not drop the labels or the already-indexed body.
    for (const path of ledger.keys()) {
      if (!seen.has(path) && !researchPaths.has(path)) {
        deletePath(path);
        counts.removed += 1;
      }
    }
    // R-K20 F5: durable last-sync marker (additive meta key, no layout
    // bump) so `synced()`/`documentCount()` can report honestly.
    db.prepare('INSERT INTO meta(key, value) VALUES(?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
      .run('last-sync-at', String(Date.now()));
    db.exec('COMMIT');
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // no transaction active; the original error below is the real failure
    }
    throw err;
  }
  return counts;
}

interface WalkHandlers {
  onFile: (relPath: string, absPath: string) => void;
  /** A file inside a pruned directory: counted skipped without being read. */
  onSkippedFile: (relPath: string) => void;
}

/**
 * Deterministic recursive walk. Exclusion directories and gitignored
 * directories are pruned (counted as skipped, never read). Each directory's
 * `.gitignore` rules apply to its subtree; deeper files override shallower.
 * Directory symlinks are not descended (loop safety); file symlinks are
 * followed only when the real target stays inside the project root.
 */
export function walk(
  absDir: string,
  rootReal: string,
  relDir: string,
  inherited: GitignoreMatcher,
  handlers: WalkHandlers,
): void {
  let rules: GitignoreRule[] = [];
  try {
    const giText = readFileSync(join(absDir, '.gitignore'), 'utf8');
    rules = parseGitignore(giText, relDir);
  } catch {
    rules = [];
  }
  const matcher = inherited.withRules(rules);

  let entries: Array<{ name: string }> & Array<{ isDirectory(): boolean; isFile(): boolean; isSymbolicLink(): boolean }>;
  try {
    entries = readdirSync(absDir, { withFileTypes: true }) as unknown as typeof entries;
  } catch {
    return; // unreadable directory: nothing to walk (files counted via sweep if indexed)
  }
  const sorted = [...entries].sort((a, b) => a.name.localeCompare(b.name));

  for (const entry of sorted) {
    const rel = relDir === '' ? entry.name : `${relDir}/${entry.name}`;
    const abs = join(absDir, entry.name);

    if (entry.isDirectory()) {
      if (isExcludedDirName(entry.name) || matcher.isIgnored(rel, true)) {
        countSkippedUnder(abs, rel, handlers);
        continue;
      }
      walk(abs, rootReal, rel, matcher, handlers);
      continue;
    }

    if (entry.isSymbolicLink()) {
      // Follow file symlinks only when the target stays inside the root.
      let st;
      try {
        st = statSync(abs);
      } catch {
        handlers.onSkippedFile(rel);
        continue;
      }
      if (!st.isFile()) {
        handlers.onSkippedFile(rel); // directory symlink: not descended
        continue;
      }
      let real: string;
      try {
        real = realpathSync(abs);
      } catch {
        handlers.onSkippedFile(rel);
        continue;
      }
      const realRel = relative(rootReal, real);
      if (realRel === '' || realRel.startsWith('..') || isAbsolute(realRel)) {
        handlers.onSkippedFile(rel);
        continue;
      }
      // A link's own name can hide a secret target (notes.md -> .env).
      if (isSecretPath(realRel.split(sep).join('/'))) {
        handlers.onSkippedFile(rel);
        continue;
      }
      if (matcher.isIgnored(rel, false)) {
        handlers.onSkippedFile(rel);
        continue;
      }
      handlers.onFile(rel, abs);
      continue;
    }

    if (!entry.isFile()) continue;
    if (matcher.isIgnored(rel, false)) {
      handlers.onSkippedFile(rel);
      continue;
    }
    handlers.onFile(rel, abs);
  }
}

/** Count files under a pruned directory as skipped, without reading any of them. */
function countSkippedUnder(absDir: string, relDir: string, handlers: WalkHandlers): void {
  let entries: Array<{ name: string; isDirectory(): boolean; isFile(): boolean }>;
  try {
    entries = readdirSync(absDir, { withFileTypes: true }) as unknown as typeof entries;
  } catch {
    return;
  }
  for (const entry of entries) {
    const rel = `${relDir}/${entry.name}`;
    if (entry.isDirectory()) {
      countSkippedUnder(join(absDir, entry.name), rel, handlers);
    } else if (entry.isFile()) {
      handlers.onSkippedFile(rel);
    }
  }
}
