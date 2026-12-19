// Store backup and restore (F3, production-pilot-readiness): safe copies of
// the primary SQLite store using `VACUUM INTO` (consistent while the
// controller writes), an integrity check, a SHA-256 sidecar, and restore
// into a fresh home. Node built-ins only; no network calls.
import { createHash } from 'node:crypto';
import {
  chmodSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export interface BackupCounts {
  tasks: number;
  events: number;
  evidence: number;
  projects: number;
  schemaVersion: number;
}

export interface BackupResult {
  file: string;
  sha256: string;
  counts: BackupCounts;
}

const COUNTED_TABLES = ['tasks', 'events', 'evidence', 'projects'] as const;

/** SHA-256 hex of a file's bytes. */
export function checksumFile(file: string): string {
  return createHash('sha256').update(readFileSync(file)).digest('hex');
}

export function sidecarPath(backupFile: string): string {
  return `${backupFile}.sha256`;
}

/**
 * Read row counts and the schema version from a store file without writing.
 * Throws when the file is missing, not readable or not a DevWeft store.
 */
export function inspectStoreFile(file: string): BackupCounts {
  if (!existsSync(file)) throw new Error(`store file not found: ${file}`);
  const db = new DatabaseSync(file, { readOnly: true });
  try {
    const has = db.prepare("SELECT count(*) n FROM sqlite_master WHERE type='table' AND name='schema_version'").get() as { n: number };
    if (!has || Number(has.n) === 0) throw new Error(`not a DevWeft store (no schema_version table): ${file}`);
    const version = db.prepare('SELECT COALESCE(MAX(version), 0) v FROM schema_version').get() as { v: number };
    const counts: BackupCounts = {
      tasks: 0,
      events: 0,
      evidence: 0,
      projects: 0,
      schemaVersion: Number(version?.v ?? 0),
    };
    for (const table of COUNTED_TABLES) {
      // Older schemas may lack a table (e.g. a v1 store before `events`);
      // a snapshot of such a store is still valid, so count it as zero.
      const present = db
        .prepare("SELECT count(*) n FROM sqlite_master WHERE type='table' AND name=?")
        .get(table) as { n: number };
      counts[table] =
        Number(present?.n ?? 0) === 0
          ? 0
          : Number((db.prepare(`SELECT count(*) n FROM ${table}`).get() as { n: number }).n);
    }
    return counts;
  } finally {
    db.close();
  }
}

/**
 * Run `PRAGMA integrity_check` on a store or backup file. Returns the problem
 * strings; empty means `ok`.
 */
export function verifyStoreFile(file: string): string[] {
  if (!existsSync(file)) return [`file not found: ${file}`];
  let db: DatabaseSync;
  try {
    db = new DatabaseSync(file, { readOnly: true });
  } catch (err) {
    return [`cannot open ${file}: ${err instanceof Error ? err.message : String(err)}`];
  }
  try {
    const rows = db.prepare('PRAGMA integrity_check').all() as Array<{ integrity_check: string }>;
    return rows.map((r) => r.integrity_check).filter((v) => v !== 'ok');
  } catch (err) {
    return [`integrity check failed: ${err instanceof Error ? err.message : String(err)}`];
  } finally {
    db.close();
  }
}

function assertFreshTarget(file: string, what: string): void {
  if (existsSync(file)) throw new Error(`${what} already exists: ${file}`);
}

/**
 * Create a consistent backup of the store at `sourceDb` into `targetFile`
 * (which must not exist). Uses `VACUUM INTO`, so a live controller can keep
 * writing. Writes a `<targetFile>.sha256` sidecar and returns counts, path and
 * checksum. The backup is mode 0600.
 */
export function createBackup(sourceDb: string, targetFile: string): BackupResult {
  if (!existsSync(sourceDb)) throw new Error(`store file not found: ${sourceDb}`);
  assertFreshTarget(targetFile, 'backup file');
  const parent = dirname(targetFile);
  if (parent && parent !== '.') mkdirSync(parent, { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(sourceDb, { timeout: 5000 });
  try {
    db.exec('PRAGMA busy_timeout = 5000;');
    const sqlPath = targetFile.replace(/'/g, "''");
    db.exec(`VACUUM INTO '${sqlPath}'`);
  } finally {
    db.close();
  }
  try {
    if (process.platform !== 'win32') chmodSync(targetFile, 0o600);
    const problems = verifyStoreFile(targetFile);
    if (problems.length > 0) throw new Error(`backup integrity check failed: ${problems.join('; ')}`);
    const counts = inspectStoreFile(targetFile);
    const sha256 = checksumFile(targetFile);
    writeFileSync(sidecarPath(targetFile), `${sha256}  ${basename(targetFile)}\n`, { mode: 0o600 });
    return { file: targetFile, sha256, counts };
  } catch (err) {
    rmSync(targetFile, { force: true });
    rmSync(sidecarPath(targetFile), { force: true });
    throw err;
  }
}

/**
 * Verify a backup file: integrity check plus the `.sha256` sidecar when it
 * exists. Returns problem strings; empty means healthy.
 */
export function verifyBackup(backupFile: string): string[] {
  const problems = verifyStoreFile(backupFile);
  const sidecar = sidecarPath(backupFile);
  if (existsSync(backupFile) && existsSync(sidecar)) {
    const recorded = (readFileSync(sidecar, 'utf8').trim().split(/\s+/)[0] ?? '').toLowerCase();
    const actual = checksumFile(backupFile).toLowerCase();
    if (!/^[0-9a-f]{64}$/.test(recorded) || recorded !== actual) {
      problems.push(`checksum mismatch: ${sidecar} does not match ${backupFile}`);
    }
  }
  if (problems.length === 0) {
    try {
      inspectStoreFile(backupFile);
    } catch (err) {
      problems.push(err instanceof Error ? err.message : String(err));
    }
  }
  return problems;
}

/**
 * Restore a verified backup into `targetDb`. Refuses an existing target
 * unless `force` (then removes the target and its stale WAL/SHM side files).
 * The restored file is mode 0600. Returns counts read back from the restored
 * file so callers can compare against the backup.
 */
export function restoreBackup(backupFile: string, targetDb: string, options: { force?: boolean } = {}): BackupCounts {
  const problems = verifyBackup(backupFile);
  if (problems.length > 0) throw new Error(`backup verification failed: ${problems.join('; ')}`);
  if (existsSync(targetDb)) {
    if (options.force !== true) {
      throw new Error(`target store already exists: ${targetDb} (use --force to replace it; stop the controller first)`);
    }
    const st = statSync(targetDb);
    if (!st.isFile()) throw new Error(`target store is not a file: ${targetDb}`);
    rmSync(targetDb, { force: true });
  }
  for (const suffix of ['-wal', '-shm']) rmSync(`${targetDb}${suffix}`, { force: true });
  const parent = dirname(targetDb);
  if (parent && parent !== '.') mkdirSync(parent, { recursive: true, mode: 0o700 });
  copyFileSync(backupFile, targetDb);
  if (process.platform !== 'win32') chmodSync(targetDb, 0o600);
  const restoredProblems = verifyStoreFile(targetDb);
  if (restoredProblems.length > 0) throw new Error(`restored store failed integrity check: ${restoredProblems.join('; ')}`);
  return inspectStoreFile(targetDb);
}

/** Path of the pre-migration snapshot for a store upgrading from `fromVersion`. */
export function preMigrationSnapshotPath(storeFile: string, fromVersion: number): string {
  return `${storeFile}.pre-migration-v${fromVersion}.db`;
}

/**
 * Snapshot a store before pending forward migrations run. The snapshot is
 * `<storeFile>.pre-migration-v<fromVersion>.db` plus its `.sha256` sidecar.
 * An intact snapshot for that version is reused, so repeated opens do not
 * multiply files. Returns null when an existing snapshot was reused, else
 * the new backup. Throws when the snapshot cannot be made or verified, so
 * the caller can refuse the upgrade instead of migrating without a copy.
 */
export function snapshotBeforeMigration(storeFile: string, fromVersion: number): BackupResult | null {
  const target = preMigrationSnapshotPath(storeFile, fromVersion);
  if (existsSync(target) && verifyBackup(target).length === 0) return null;
  if (existsSync(target)) {
    // Keep only verified copies: a damaged snapshot is replaced.
    rmSync(target, { force: true });
    rmSync(sidecarPath(target), { force: true });
  }
  try {
    const result = createBackup(storeFile, target);
    if (result.counts.schemaVersion !== fromVersion) {
      throw new Error(
        `snapshot schema version ${result.counts.schemaVersion} does not match the pre-migration version ${fromVersion}`,
      );
    }
    return result;
  } catch (err) {
    // A concurrent open may have written the same snapshot first.
    if (existsSync(target) && verifyBackup(target).length === 0) return null;
    throw err;
  }
}

/** Default backup file name under `<data>/backups/` for an epoch-ms time. */
export function defaultBackupFile(dataRoot: string, now: number = Date.now()): string {
  const stamp = new Date(now).toISOString().replace(/[:.]/g, '-');
  return join(dataRoot, 'backups', `devweft-${stamp}.db`);
}
