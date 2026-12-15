// Per-project FTS5 index file (ADR-025, ADR-017): one rebuildable SQLite
// file per project under `<dataRoot>/projects/<segment>/knowledge.db`,
// integrity-checked on open. The index is disposable — corruption is
// rebuilt, never repaired — and it is separate from the main store so the
// single store writer is never contended.
import { DatabaseSync } from 'node:sqlite';
import { chmodSync, existsSync, mkdirSync, rmSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { KnowledgeError } from './types.ts';

/**
 * Layout version for the index file's own `PRAGMA user_version`. This is the
 * knowledge index's private versioning, unrelated to the main store's
 * `LATEST_SCHEMA_VERSION`; tests read it back instead of pinning a number.
 */
export const INDEX_LAYOUT_VERSION = 1;

const INDEX_FILE_NAME = 'knowledge.db';

export interface OpenIndexFileOptions {
  dataRoot: string;
  projectId: string;
  trigram: boolean;
  onCorrupt?: ((projectId: string, message: string) => void) | undefined;
}

export interface IndexFileHandle {
  /** Absolute path of the index file. */
  filePath: string;
  db: DatabaseSync;
  /** True when an existing corrupt/incompatible file was discarded and recreated. */
  rebuilt: boolean;
  close(): void;
}

/**
 * Directory segment for a project id: filesystem-safe, collision-free.
 * Unsafe characters (separators, `..`, control chars) are replaced and a
 * short hash suffix distinguishes ids that sanitise to the same base, so a
 * project id can never escape the data root.
 */
export function projectSegment(projectId: string): string {
  if (typeof projectId !== 'string' || projectId === '') {
    throw new KnowledgeError('projectId must be a non-empty string');
  }
  const base = projectId.replace(/[^A-Za-z0-9._-]/g, '_').replace(/^\.+/, '_').slice(0, 48) || '_';
  const suffix = createHash('sha256').update(projectId).digest('hex').slice(0, 8);
  return `${base}-${suffix}`;
}

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS files (
  path TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  hash TEXT NOT NULL
) STRICT;
CREATE VIRTUAL TABLE IF NOT EXISTS words USING fts5(path UNINDEXED, body, tokenize='porter unicode61');
CREATE TABLE IF NOT EXISTS meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
) STRICT;
CREATE TABLE IF NOT EXISTS research (
  path TEXT NOT NULL,
  hash TEXT NOT NULL,
  kind TEXT NOT NULL,
  labels TEXT NOT NULL,
  PRIMARY KEY (path, hash)
) STRICT;
CREATE INDEX IF NOT EXISTS research_hash_idx ON research(hash);
CREATE TABLE IF NOT EXISTS research_links (
  hash TEXT NOT NULL,
  kind TEXT NOT NULL,
  target_id TEXT NOT NULL,
  mission_id TEXT,
  chapter_id TEXT,
  UNIQUE (hash, kind, target_id, mission_id, chapter_id)
) STRICT;
CREATE INDEX IF NOT EXISTS research_links_target_idx ON research_links(kind, target_id, mission_id, chapter_id);
`;

const GRAMS_SQL = `CREATE VIRTUAL TABLE IF NOT EXISTS grams USING fts5(path UNINDEXED, body, tokenize='trigram');`;

/**
 * Open (creating if needed) the index file for a project. A file that fails
 * `quick_check`, has a newer layout version, or is not readable as SQLite is
 * deleted, reported via `onCorrupt`, and recreated empty (`rebuilt: true`).
 */
export function openIndexFile(options: OpenIndexFileOptions): IndexFileHandle {
  const { dataRoot, projectId, trigram } = options;
  const dir = join(dataRoot, 'projects', projectSegment(projectId));
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const filePath = join(dir, INDEX_FILE_NAME);

  let rebuilt = false;
  const existed = existsSync(filePath);
  if (existed) {
    const problem = checkHealthy(filePath);
    if (problem !== null) {
      removeIndexFiles(filePath);
      options.onCorrupt?.(projectId, problem);
      rebuilt = true;
    }
  }

  if (!existsSync(filePath)) {
    // Create with 0600 so the file is never world-readable, even briefly.
    const probe = new DatabaseSync(filePath, { open: true });
    probe.close();
    if (process.platform !== 'win32') chmodSync(filePath, 0o600);
  } else if (process.platform !== 'win32' && (statSync(filePath).mode & 0o777) !== 0o600) {
    chmodSync(filePath, 0o600);
  }

  const db = new DatabaseSync(filePath, { timeout: 5000 });
  let closed = false;
  try {
    db.exec('PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;');
    migrateResearchLedger(db);
    db.exec(SCHEMA_SQL);
  } catch (err) {
    db.close();
    throw new KnowledgeError(
      `failed to open knowledge index for project ${projectId}: ${err instanceof Error ? err.message : String(err)}`,
    );
  }
  reconcileTrigram(db, trigram);
  db.exec(`PRAGMA user_version = ${INDEX_LAYOUT_VERSION};`);

  return {
    filePath,
    db,
    rebuilt,
    close(): void {
      if (closed) return;
      closed = true;
      db.close();
    },
  };
}

/**
 * Migrate a pre-3.1 research ledger (keyed by path alone, one version)
 * to the version-retaining ledger keyed by (path, hash): every recorded
 * version is carried over, so existing artefacts stay addressable by
 * their exact hash (project-research-artifacts 3.1). Idempotent: a
 * ledger that already has the composite key is left untouched.
 */
function migrateResearchLedger(db: DatabaseSync): void {
  const hasTable = db
    .prepare("SELECT count(*) n FROM sqlite_master WHERE type='table' AND name='research'")
    .get() as { n?: unknown } | undefined;
  if (Number(hasTable?.n ?? 0) === 0) return;
  const pkColumns = (db.prepare('PRAGMA table_info(research)').all() as unknown as Array<{
    name: string;
    pk: number;
  }>).filter((c) => c.pk > 0);
  if (pkColumns.length > 1) return; // already (path, hash)-keyed
  db.exec('BEGIN');
  try {
    db.exec(`
      CREATE TABLE research_new (
        path TEXT NOT NULL,
        hash TEXT NOT NULL,
        kind TEXT NOT NULL,
        labels TEXT NOT NULL,
        PRIMARY KEY (path, hash)
      ) STRICT;
      INSERT INTO research_new(path, hash, kind, labels) SELECT path, hash, kind, labels FROM research;
      DROP TABLE research;
      ALTER TABLE research_new RENAME TO research;
    `);
    db.exec('COMMIT');
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // no transaction active; the original error below is the real failure
    }
    throw err;
  }
}

/** Discard an index file and its WAL sidecars (rebuild/corruption recovery only). */
export function discardIndexFile(dataRoot: string, projectId: string): void {
  const filePath = join(dataRoot, 'projects', projectSegment(projectId), INDEX_FILE_NAME);
  removeIndexFiles(filePath);
}

function removeIndexFiles(filePath: string): void {
  for (const suffix of ['', '-wal', '-shm']) {
    try {
      rmSync(`${filePath}${suffix}`, { force: true });
    } catch {
      // Best effort: a locked sidecar is cleared by the next open's WAL recovery.
    }
  }
}

/** Return a problem description when the file is not a usable index, else null. */
function checkHealthy(filePath: string): string | null {
  let db: DatabaseSync;
  try {
    db = new DatabaseSync(filePath, { readOnly: true });
  } catch (err) {
    return `index file could not be opened as SQLite: ${err instanceof Error ? err.message : String(err)}`;
  }
  try {
    const check = db.prepare('PRAGMA quick_check').get() as { quick_check?: unknown } | undefined;
    if (check?.quick_check !== 'ok') {
      return `index file failed quick_check (${String(check?.quick_check ?? 'no result')})`;
    }
    const version = db.prepare('PRAGMA user_version').get() as { user_version?: unknown } | undefined;
    const v = Number(version?.user_version ?? 0);
    if (v > INDEX_LAYOUT_VERSION) {
      return `index layout version ${v} is newer than supported ${INDEX_LAYOUT_VERSION}`;
    }
    return null;
  } catch (err) {
    return `index file failed integrity check: ${err instanceof Error ? err.message : String(err)}`;
  } finally {
    db.close();
  }
}

/** Create/drop the trigram table to match the requested setting; backfill on enable. */
function reconcileTrigram(db: DatabaseSync, trigram: boolean): void {
  const row = db.prepare("SELECT value FROM meta WHERE key = 'trigram'").get() as { value?: unknown } | undefined;
  const wasOn = row?.value === '1';
  if (trigram) {
    db.exec(GRAMS_SQL);
    if (!wasOn) {
      // Backfill from the always-on word index (FTS5 content is stored).
      db.exec('DELETE FROM grams;');
      db.exec('INSERT INTO grams(path, body) SELECT path, body FROM words;');
    }
  } else if (wasOn) {
    db.exec('DROP TABLE IF EXISTS grams;');
  }
  db.prepare("INSERT INTO meta(key, value) VALUES('trigram', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value")
    .run(trigram ? '1' : '0');
}

/** Whether the trigram table currently exists in an open index database. */
export function hasTrigramTable(db: DatabaseSync): boolean {
  const row = db
    .prepare("SELECT count(*) n FROM sqlite_master WHERE type='table' AND name='grams'")
    .get() as { n?: unknown } | undefined;
  return Number(row?.n ?? 0) > 0;
}
