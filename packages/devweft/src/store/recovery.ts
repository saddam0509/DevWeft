// Store recovery and health checks (follow-up to the pre-migration snapshot):
// list and prune snapshots, rehearse a migration on a throwaway copy, fall
// back to the newest verified snapshot when the live store is damaged, check
// integrity and evidence files, and compact the database. Local only: no
// network, no new dependency, and reads never change the live store.
import { copyFileSync, existsSync, readdirSync, rmSync, statSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import {
  createBackup,
  inspectStoreFile,
  preMigrationSnapshotPath,
  restoreBackup,
  sidecarPath,
  verifyBackup,
  verifyStoreFile,
} from './backup.ts';
import type { BackupCounts } from './backup.ts';
import { LATEST_SCHEMA_VERSION, MIGRATIONS, openStore } from './store.ts';
import type { Migration } from './types.ts';

/** One pre-migration snapshot found beside the store. */
export interface SnapshotEntry {
  file: string;
  /** Schema version the snapshot was taken at (the version left behind). */
  version: number;
  bytes: number;
  /** File modification time, epoch ms. */
  createdAt: number;
  verified: boolean;
  problems: string[];
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * List the pre-migration snapshots beside `storeFile`, newest schema version
 * first. Each entry carries a verification verdict (integrity + checksum) so a
 * caller can offer only restorable copies.
 */
export function listPreMigrationSnapshots(storeFile: string): SnapshotEntry[] {
  const dir = dirname(storeFile);
  if (!existsSync(dir)) return [];
  const pattern = new RegExp(`^${escapeRegExp(basename(storeFile))}\\.pre-migration-v(\\d+)\\.db$`);
  const entries: SnapshotEntry[] = [];
  for (const name of readdirSync(dir)) {
    const match = pattern.exec(name);
    if (!match) continue;
    const file = join(dir, name);
    let bytes = 0;
    let createdAt = 0;
    try {
      const st = statSync(file);
      if (!st.isFile()) continue;
      bytes = st.size;
      createdAt = st.mtimeMs;
    } catch {
      continue;
    }
    const problems = verifyBackup(file);
    entries.push({ file, version: Number(match[1]), bytes, createdAt, verified: problems.length === 0, problems });
  }
  entries.sort((a, b) => b.version - a.version || b.createdAt - a.createdAt);
  return entries;
}

/**
 * Keep the newest `keep` snapshots by schema version and delete the rest,
 * with their `.sha256` sidecars. `keep` below 1 is refused: this command must
 * never leave an upgraded store with no recovery copy.
 */
export function prunePreMigrationSnapshots(
  storeFile: string,
  keep: number,
): { kept: SnapshotEntry[]; removed: string[] } {
  if (!Number.isInteger(keep) || keep < 1) {
    throw new Error(`keep must be a whole number of 1 or more; got ${String(keep)}`);
  }
  const all = listPreMigrationSnapshots(storeFile);
  const kept = all.slice(0, keep);
  const removed: string[] = [];
  for (const entry of all.slice(keep)) {
    rmSync(entry.file, { force: true });
    rmSync(sidecarPath(entry.file), { force: true });
    removed.push(entry.file);
  }
  return { kept, removed };
}

export interface MigrationRehearsal {
  storeFile: string;
  fromVersion: number;
  toVersion: number;
  ok: boolean;
  problems: string[];
  counts: BackupCounts;
  durationMs: number;
}

/**
 * Rehearse the pending migrations on a throwaway copy of the store. The live
 * file is opened read-only for the copy (`VACUUM INTO`) and never migrated.
 * Nothing is left behind: the temporary copy is removed in every case.
 */
export function rehearseMigration(
  storeFile: string,
  options: { migrations?: readonly Migration[]; tmpDir?: string } = {},
): MigrationRehearsal {
  const started = Date.now();
  if (!existsSync(storeFile)) throw new Error(`store file not found: ${storeFile}`);
  const migrations = options.migrations ?? MIGRATIONS;
  const from = inspectStoreFile(storeFile).schemaVersion;
  const to = migrations[migrations.length - 1]?.version ?? 0;
  const tmpRoot = options.tmpDir ?? join(dirname(storeFile), `.rehearse-${process.pid}-${started}`);
  const copy = join(tmpRoot, 'rehearsal.db');
  const problems: string[] = [];
  let counts: BackupCounts = { tasks: 0, events: 0, evidence: 0, projects: 0, schemaVersion: from };
  try {
    createBackup(storeFile, copy);
    const store = openStore(copy, { migrations, preMigrationSnapshot: false });
    try {
      counts = inspectStoreFile(copy);
      const after = store.schemaVersion();
      if (after !== to) problems.push(`rehearsal reached schema v${after}, expected v${to}`);
    } finally {
      store.close();
    }
    problems.push(...verifyStoreFile(copy));
  } catch (err) {
    problems.push(err instanceof Error ? err.message : String(err));
  } finally {
    rmSync(tmpRoot, { recursive: true, force: true });
  }
  return {
    storeFile,
    fromVersion: from,
    toVersion: to,
    ok: problems.length === 0,
    problems,
    counts,
    durationMs: Date.now() - started,
  };
}

export interface OpenWithRecoveryResult {
  store: ReturnType<typeof openStore>;
  /** Set when the open failed and a snapshot restored the store. */
  recovered: StoreRecoveryResult | null;
}

/**
 * Open the store; if it cannot be opened and a verified pre-migration
 * snapshot exists, restore it (keeping the damaged file) and open again.
 * `autoRecover: false` disables the fallback. A missing store is created
 * normally, and a failed open without a usable snapshot rethrows the original
 * error, so nothing is hidden.
 */
export function openStoreWithRecovery(
  storeFile: string,
  options: { autoRecover?: boolean; migrations?: readonly Migration[]; now?: () => number } = {},
): OpenWithRecoveryResult {
  const open = (): ReturnType<typeof openStore> =>
    openStore(storeFile, {
      ...(options.migrations ? { migrations: options.migrations } : {}),
      ...(options.now ? { now: options.now } : {}),
    });
  if (!existsSync(storeFile)) return { store: open(), recovered: null };
  try {
    return { store: open(), recovered: null };
  } catch (err) {
    if (options.autoRecover === false) throw err;
    const verified = listPreMigrationSnapshots(storeFile).some((s) => s.verified);
    if (!verified) throw err;
    let recovered: StoreRecoveryResult;
    try {
      recovered = recoverStoreFromSnapshot(storeFile, options.now ? { now: options.now } : {});
    } catch {
      // Recovery itself failed: surface the original open error.
      throw err;
    }
    return { store: open(), recovered };
  }
}

export interface StoreRecoveryResult {
  usedSnapshot: string;
  preservedDamagedFile: string;
  counts: BackupCounts;
}

/**
 * Recover a damaged store from the newest verified pre-migration snapshot.
 * The damaged file is copied aside first (never deleted), then the snapshot is
 * restored in place. Throws when no verified snapshot exists.
 */
export function recoverStoreFromSnapshot(
  storeFile: string,
  options: { now?: () => number } = {},
): StoreRecoveryResult {
  const candidates = listPreMigrationSnapshots(storeFile).filter((s) => s.verified);
  // A damaged WAL beside a store can make the copy look fine while the file
  // will not open; restore always clears the stale side files.
  const newest = candidates[0];
  if (!newest) {
    throw new Error(`no verified pre-migration snapshot found beside ${storeFile}`);
  }
  const now = options.now ?? Date.now;
  const stamp = new Date(now()).toISOString().replace(/[:.]/g, '-');
  const preserved = `${storeFile}.damaged-${stamp}.db`;
  if (existsSync(storeFile)) copyFileSync(storeFile, preserved);
  const counts = restoreBackup(newest.file, storeFile, { force: true });
  return { usedSnapshot: newest.file, preservedDamagedFile: preserved, counts };
}

/** Sizes of the store file and its WAL side files, in bytes. */
function storeSizes(storeFile: string): { bytes: number; walBytes: number; shmBytes: number } {
  const size = (file: string): number => {
    try {
      return statSync(file).size;
    } catch {
      return 0;
    }
  };
  return { bytes: size(storeFile), walBytes: size(`${storeFile}-wal`), shmBytes: size(`${storeFile}-shm`) };
}

export interface EvidenceHealth {
  /** Evidence rows in the store. */
  rows: number;
  /** Evidence files found in the evidence directory. */
  files: number;
  /** Hashes named by a row whose file is missing (first 20, plus the total). */
  missingFiles: string[];
  missingTotal: number;
  /** Files on disk with no row (first 20, plus the total). */
  untrackedFiles: string[];
  untrackedTotal: number;
  /** The directory that was checked, or null when none was given. */
  checkedDir: string | null;
}

function evidenceHealth(storeFile: string, evidenceDir: string | null): EvidenceHealth {
  const db = new DatabaseSync(storeFile, { readOnly: true });
  let hashes: string[] = [];
  try {
    const present = db.prepare("SELECT count(*) n FROM sqlite_master WHERE type='table' AND name='evidence'").get() as {
      n: number;
    };
    if (Number(present?.n ?? 0) > 0) {
      hashes = (db.prepare('SELECT DISTINCT sha256 FROM evidence').all() as Array<{ sha256: string }>).map((r) => r.sha256);
    }
  } finally {
    db.close();
  }
  if (evidenceDir === null) {
    return {
      rows: hashes.length,
      files: 0,
      missingFiles: [],
      missingTotal: 0,
      untrackedFiles: [],
      untrackedTotal: 0,
      checkedDir: null,
    };
  }
  const names = new Set<string>(existsSync(evidenceDir) ? readdirSync(evidenceDir) : []);
  const missing = hashes.filter((h) => !names.has(h));
  const untracked = [...names].filter((n) => !hashes.includes(n));
  return {
    rows: hashes.length,
    files: names.size,
    missingFiles: missing.slice(0, 20),
    missingTotal: missing.length,
    untrackedFiles: untracked.slice(0, 20),
    untrackedTotal: untracked.length,
    checkedDir: evidenceDir,
  };
}

export interface StoreHealthReport {
  ok: boolean;
  storeFile: string;
  schemaVersion: number;
  latestSchemaVersion: number;
  counts: BackupCounts;
  integrity: string[];
  foreignKeyViolations: number;
  sizes: { bytes: number; walBytes: number; shmBytes: number };
  evidence: EvidenceHealth;
  snapshots: SnapshotEntry[];
  /** Plain-language problems; empty means healthy. */
  problems: string[];
}

/**
 * Read-only health report for the store: schema version, integrity, foreign
 * keys, sizes, evidence files, and the pre-migration snapshots beside it.
 * Never writes to the store.
 */
export function checkStore(
  storeFile: string,
  options: { evidenceDir?: string | null; latestSchemaVersion?: number } = {},
): StoreHealthReport {
  if (!existsSync(storeFile)) throw new Error(`store file not found: ${storeFile}`);
  const latest = options.latestSchemaVersion ?? LATEST_SCHEMA_VERSION;
  const integrity = verifyStoreFile(storeFile);
  const counts = inspectStoreFile(storeFile);
  const db = new DatabaseSync(storeFile, { readOnly: true });
  let foreignKeyViolations = 0;
  try {
    const rows = db.prepare('PRAGMA foreign_key_check').all() as unknown[];
    foreignKeyViolations = rows.length;
  } finally {
    db.close();
  }
  const evidence = evidenceHealth(storeFile, options.evidenceDir ?? null);
  const snapshots = listPreMigrationSnapshots(storeFile);
  const problems: string[] = [...integrity];
  if (counts.schemaVersion > latest) {
    problems.push(`store schema v${counts.schemaVersion} is newer than this build knows (v${latest})`);
  }
  if (foreignKeyViolations > 0) problems.push(`${foreignKeyViolations} foreign-key violation(s)`);
  if (evidence.missingTotal > 0) problems.push(`${evidence.missingTotal} evidence row(s) point at a missing file`);
  if (evidence.untrackedTotal > 0) problems.push(`${evidence.untrackedTotal} evidence file(s) have no store row`);
  return {
    ok: problems.length === 0,
    storeFile,
    schemaVersion: counts.schemaVersion,
    latestSchemaVersion: latest,
    counts,
    integrity,
    foreignKeyViolations,
    sizes: storeSizes(storeFile),
    evidence,
    snapshots,
    problems,
  };
}

/** Compact the store: truncate the WAL, then rebuild the file with `VACUUM`. */
export function compactStore(storeFile: string): { before: number; after: number; saved: number } {
  if (!existsSync(storeFile)) throw new Error(`store file not found: ${storeFile}`);
  const before = statSync(storeFile).size;
  const db = new DatabaseSync(storeFile, { timeout: 5000 });
  try {
    db.exec('PRAGMA busy_timeout = 5000;');
    db.exec('PRAGMA wal_checkpoint(TRUNCATE);');
    db.exec('VACUUM;');
  } finally {
    db.close();
  }
  const after = statSync(storeFile).size;
  return { before, after, saved: Math.max(0, before - after) };
}

/** Path a rehearsal would use, exported for messages and tests. */
export function rehearsalPath(storeFile: string): string {
  return join(dirname(storeFile), '.rehearsal.db');
}

/** Snapshot path for a version, re-exported so callers need one import. */
export { preMigrationSnapshotPath };
