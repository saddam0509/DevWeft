// Portable store export and import: a plain, open format so a user is never
// locked in to the SQLite file. Every table is written as JSON Lines beside a
// small manifest; import restores the same rows into a fresh store built by
// the current migrations. Local only: no network, no new dependency.
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { LATEST_SCHEMA_VERSION, MIGRATIONS, openStore } from './store.ts';

export const EXPORT_FORMAT = 'devweft-store-export';
export const EXPORT_FORMAT_VERSION = 1;

interface ExportTable {
  name: string;
  file: string;
  rows: number;
}

interface ExportManifest {
  format: string;
  formatVersion: number;
  schemaVersion: number;
  exportedAt: number;
  tables: ExportTable[];
}

/** A BLOB is encoded this way so the JSON Lines file stays text-only. */
interface EncodedBlob {
  $blob: string;
}

function encodeValue(value: unknown): unknown {
  if (value instanceof Uint8Array) return { $blob: Buffer.from(value).toString('base64') } satisfies EncodedBlob;
  return value;
}

function decodeValue(value: unknown): unknown {
  if (value !== null && typeof value === 'object' && '$blob' in (value as Record<string, unknown>)) {
    const encoded = (value as EncodedBlob).$blob;
    if (typeof encoded !== 'string') throw new Error('export has a malformed $blob value');
    return Buffer.from(encoded, 'base64');
  }
  return value;
}

function quoteIdent(name: string): string {
  return `"${name.replace(/"/g, '""')}"`;
}

function assertSafeTableName(name: string): void {
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)) throw new Error(`refusing unsafe table name: ${name}`);
}

function listTables(db: DatabaseSync): string[] {
  const rows = db
    .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name <> 'schema_version' ORDER BY name")
    .all() as Array<{ name: string }>;
  return rows.map((r) => r.name);
}

export interface ExportResult {
  dir: string;
  schemaVersion: number;
  tables: ExportTable[];
  totalRows: number;
}

/**
 * Export every table of the store into `outDir` as JSON Lines plus
 * `manifest.json`. Deterministic for a given store and export time. Refuses a
 * non-empty directory so an export never mixes with other files.
 */
export function exportStore(storeFile: string, outDir: string, options: { now?: () => number } = {}): ExportResult {
  if (!existsSync(storeFile)) throw new Error(`store file not found: ${storeFile}`);
  if (existsSync(outDir)) {
    const names = readdirSync(outDir);
    if (names.length > 0) throw new Error(`export directory is not empty: ${outDir}`);
  }
  mkdirSync(join(outDir, 'data'), { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(storeFile, { readOnly: true });
  const tables: ExportTable[] = [];
  let schemaVersion = 0;
  try {
    const version = db.prepare('SELECT COALESCE(MAX(version), 0) v FROM schema_version').get() as { v: number };
    schemaVersion = Number(version?.v ?? 0);
    for (const name of listTables(db)) {
      assertSafeTableName(name);
      const rows = db.prepare(`SELECT * FROM ${quoteIdent(name)}`).all() as Array<Record<string, unknown>>;
      const text = rows.map((row) => JSON.stringify(Object.fromEntries(Object.entries(row).map(([k, v]) => [k, encodeValue(v)])))).join('\n');
      const file = join('data', `${name}.jsonl`);
      writeFileSync(join(outDir, file), text.length > 0 ? `${text}\n` : '');
      tables.push({ name, file, rows: rows.length });
    }
  } finally {
    db.close();
  }
  const manifest: ExportManifest = {
    format: EXPORT_FORMAT,
    formatVersion: EXPORT_FORMAT_VERSION,
    schemaVersion,
    exportedAt: (options.now ?? Date.now)(),
    tables,
  };
  writeFileSync(join(outDir, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
  return { dir: outDir, schemaVersion, tables, totalRows: tables.reduce((sum, t) => sum + t.rows, 0) };
}

/** Read and validate an export manifest. */
export function readExportManifest(dir: string): ExportManifest {
  const file = join(dir, 'manifest.json');
  if (!existsSync(file)) throw new Error(`not a DevWeft export (no manifest.json): ${dir}`);
  const parsed = JSON.parse(readFileSync(file, 'utf8')) as Partial<ExportManifest>;
  if (parsed.format !== EXPORT_FORMAT) throw new Error(`not a DevWeft export (format ${String(parsed.format)})`);
  if (parsed.formatVersion !== EXPORT_FORMAT_VERSION) {
    throw new Error(`unsupported export format version ${String(parsed.formatVersion)}; this build reads version ${EXPORT_FORMAT_VERSION}`);
  }
  if (!Array.isArray(parsed.tables)) throw new Error('export manifest has no table list');
  for (const table of parsed.tables) {
    if (typeof table.name !== 'string' || typeof table.file !== 'string') throw new Error('export manifest has a malformed table entry');
    assertSafeTableName(table.name);
  }
  return parsed as ExportManifest;
}

export interface ImportResult {
  target: string;
  tables: Array<{ name: string; rows: number }>;
  /** Exported tables the current schema does not have; their rows are not imported. */
  skippedTables: string[];
  /** Exported tables where only some columns fit; those columns were dropped. */
  skippedColumns: Array<{ table: string; columns: string[] }>;
  totalRows: number;
}

function columnsOf(db: DatabaseSync, table: string): string[] {
  const rows = db.prepare(`PRAGMA table_info(${quoteIdent(table)})`).all() as Array<{ name: string }>;
  return rows.map((r) => r.name);
}

/**
 * Import an export into `targetFile`. The target must not exist unless
 * `force` is set (then it is replaced). The schema is built by the current
 * migrations first, so an export from an older build still lands in a valid
 * store. Every row is inserted in one transaction: a failure leaves no
 * half-imported store.
 */
export function importStore(
  exportDir: string,
  targetFile: string,
  options: { force?: boolean; migrations?: typeof MIGRATIONS } = {},
): ImportResult {
  const manifest = readExportManifest(exportDir);
  if (existsSync(targetFile)) {
    if (options.force !== true) throw new Error(`target store already exists: ${targetFile} (use --force to replace it)`);
    rmSync(targetFile, { force: true });
    for (const suffix of ['-wal', '-shm']) rmSync(`${targetFile}${suffix}`, { force: true });
  }
  // Build the schema with the shipped migrations (or the test seam), then
  // close so the import can use one explicit transaction.
  openStore(targetFile, { migrations: options.migrations ?? MIGRATIONS, preMigrationSnapshot: false }).close();
  const db = new DatabaseSync(targetFile, { timeout: 5000 });
  const imported: Array<{ name: string; rows: number }> = [];
  const skippedTables: string[] = [];
  const skippedColumns: Array<{ table: string; columns: string[] }> = [];
  let ok = false;
  try {
    db.exec('PRAGMA foreign_keys=OFF;');
    db.exec('BEGIN IMMEDIATE');
    try {
      for (const table of manifest.tables) {
        const targetColumns = columnsOf(db, table.name);
        if (targetColumns.length === 0) {
          skippedTables.push(table.name);
          continue;
        }
        const file = join(exportDir, table.file);
        if (!existsSync(file)) throw new Error(`export is missing ${table.file}`);
        const lines = readFileSync(file, 'utf8').split('\n').filter((line) => line.trim().length > 0);
        let inserted = 0;
        const droppedColumns = new Set<string>();
        for (const line of lines) {
          const row = JSON.parse(line) as Record<string, unknown>;
          const columns = Object.keys(row).filter((c) => targetColumns.includes(c));
          for (const key of Object.keys(row)) if (!targetColumns.includes(key)) droppedColumns.add(key);
          if (columns.length === 0) throw new Error(`export row in ${table.name} has no column the schema knows`);
          // OR REPLACE: the export is authoritative for a restore, and a
          // fresh store already holds rows a migration seeded (for example
          // the built-in install profiles). Foreign keys are off for the
          // import, so a replace never cascades a delete into user rows.
          const sql = `INSERT OR REPLACE INTO ${quoteIdent(table.name)} (${columns.map(quoteIdent).join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`;
          db.prepare(sql).run(...columns.map((c) => decodeValue(row[c]) as string | number | null | Uint8Array));
          inserted += 1;
        }
        if (droppedColumns.size > 0) skippedColumns.push({ table: table.name, columns: [...droppedColumns] });
        imported.push({ name: table.name, rows: inserted });
      }
      db.exec('COMMIT');
      ok = true;
    } catch (err) {
      try {
        db.exec('ROLLBACK');
      } catch {
        // no transaction active; the original error is the failure
      }
      throw err;
    }
  } finally {
    db.close();
    // A failed import leaves no half-written store behind.
    if (!ok) {
      rmSync(targetFile, { force: true });
      for (const suffix of ['-wal', '-shm']) rmSync(`${targetFile}${suffix}`, { force: true });
    }
  }
  return {
    target: targetFile,
    tables: imported,
    skippedTables,
    skippedColumns,
    totalRows: imported.reduce((sum, t) => sum + t.rows, 0),
  };
}

/** Schema version this build writes for a fresh store. */
export function exportSchemaTarget(): number {
  return LATEST_SCHEMA_VERSION;
}
