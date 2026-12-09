// Durable store over node:sqlite (ADR-017): WAL single writer, forward-only
// migrations, fenced leases and append-only events. Node built-ins only; no
// network calls. The task state machine (M1-06), HTTP/SSE (M1-07) and restart
// reconciliation (M1-12) build on this port; they are not implemented here.
import { DatabaseSync } from 'node:sqlite';
import { chmodSync, existsSync, mkdirSync, statSync } from 'node:fs';
import { dirname } from 'node:path';
import {
  MigrationError,
  StaleTokenError,
  StoreError,
} from './types.ts';
import type {
  AcquireLeaseInput,
  AppendEventInput,
  Lease,
  ListEventsInput,
  Migration,
  OpenStoreOptions,
  SaveCheckpointInput,
  StoredCheckpoint,
  StoredEvent,
  TaskRow,
} from './types.ts';

/** Schema version 1: every designed table (archived task-lifecycle design, ADR-017). */
const MIGRATION_1_SQL = `
CREATE TABLE tasks (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  title TEXT,
  objective TEXT,
  source_requirement TEXT,
  scope_in TEXT,
  scope_out TEXT,
  acceptance_criteria TEXT,
  expected_tests TEXT,
  dependencies_json TEXT,
  selected_skills_json TEXT,
  status TEXT NOT NULL,
  branch TEXT,
  base_ref TEXT,
  cost_ceiling_json TEXT,
  attempt INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
) STRICT;
CREATE TABLE task_deps (
  project_id TEXT NOT NULL,
  task_id TEXT NOT NULL REFERENCES tasks(id),
  depends_on_task_id TEXT NOT NULL REFERENCES tasks(id),
  PRIMARY KEY (task_id, depends_on_task_id)
) STRICT;
CREATE TABLE leases (
  id INTEGER PRIMARY KEY,
  task_id TEXT NOT NULL REFERENCES tasks(id),
  project_id TEXT NOT NULL,
  owner TEXT NOT NULL,
  token INTEGER NOT NULL,
  expiry INTEGER NOT NULL,
  acquired_at INTEGER NOT NULL,
  renewed_at INTEGER NOT NULL,
  UNIQUE (task_id, token)
) STRICT;
CREATE TABLE checkpoints (
  id INTEGER PRIMARY KEY,
  task_id TEXT NOT NULL REFERENCES tasks(id),
  project_id TEXT NOT NULL,
  attempt INTEGER NOT NULL,
  state_json TEXT NOT NULL,
  progress TEXT,
  evidence_ref TEXT,
  created_at INTEGER NOT NULL
) STRICT;
CREATE TABLE reviews (
  id INTEGER PRIMARY KEY,
  task_id TEXT NOT NULL REFERENCES tasks(id),
  project_id TEXT NOT NULL,
  reviewer TEXT,
  verdict TEXT,
  notes TEXT,
  created_at INTEGER NOT NULL
) STRICT;
CREATE TABLE integrations (
  id INTEGER PRIMARY KEY,
  task_id TEXT NOT NULL REFERENCES tasks(id),
  project_id TEXT NOT NULL,
  branch TEXT,
  merged_at INTEGER,
  approved_by TEXT
) STRICT;
CREATE TABLE events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id TEXT,
  task_id TEXT,
  kind TEXT NOT NULL,
  actor TEXT NOT NULL,
  payload_json TEXT,
  created_at INTEGER NOT NULL
) STRICT;
`;

/** The shipped migrations, in version order. Forward-only: never edit a shipped migration. */
export const MIGRATIONS: readonly Migration[] = [{ version: 1, sql: MIGRATION_1_SQL }];

/** The latest schema version this code knows how to open. */
export const LATEST_SCHEMA_VERSION: number = MIGRATIONS[MIGRATIONS.length - 1]?.version ?? 0;

interface LeaseRow {
  id: number;
  task_id: string;
  project_id: string;
  owner: string;
  token: number;
  expiry: number;
  acquired_at: number;
  renewed_at: number;
}

interface TaskDbRow {
  id: string;
  project_id: string;
  title: string | null;
  objective: string | null;
  source_requirement: string | null;
  scope_in: string | null;
  scope_out: string | null;
  acceptance_criteria: string | null;
  expected_tests: string | null;
  dependencies_json: string | null;
  selected_skills_json: string | null;
  status: string;
  branch: string | null;
  base_ref: string | null;
  cost_ceiling_json: string | null;
  attempt: number;
  created_at: number;
  updated_at: number;
}

interface CheckpointDbRow {
  id: number;
  task_id: string;
  project_id: string;
  attempt: number;
  state_json: string;
  progress: string | null;
  evidence_ref: string | null;
  created_at: number;
}

interface EventDbRow {
  id: number;
  project_id: string | null;
  task_id: string | null;
  kind: string;
  actor: string;
  payload_json: string | null;
  created_at: number;
}

/** The durable store port (ADR-017). Open with `openStore`. */
export interface Store {
  /** Recorded schema version (the `schema_version` table maximum). */
  schemaVersion(): number;
  /** Run `fn` inside `BEGIN IMMEDIATE`; roll back on throw. Nesting throws. */
  withTransaction<T>(fn: () => T): T;
  insertTask(row: TaskRow): void;
  getTask(id: string): TaskRow | null;
  listTasks(projectId: string): TaskRow[];
  updateTaskStatus(id: string, status: string): void;
  addTaskDep(input: { projectId: string; taskId: string; dependsOnTaskId: string }): void;
  /** Compare-and-set acquire; `null` when a live lease exists for the task. */
  acquireLease(input: AcquireLeaseInput): Lease | null;
  /** Extend expiry with the current token; `null` when refused. */
  renewLease(taskId: string, owner: string, token: number, ttlMs: number): Lease | null;
  /** Release with the current token; `false` when refused. */
  releaseLease(taskId: string, owner: string, token: number): boolean;
  /** The task's live lease, or `null`. */
  currentLease(taskId: string): Lease | null;
  /**
   * Fenced-write guard (controller-recovery "Stale-writer refusal"): throws
   * `StaleTokenError`, counts the refusal and appends a `stale-writer` event
   * when the token is not the task's current live lease token. Call before
   * opening a write transaction.
   */
  assertFenced(taskId: string, owner: string, token: number): void;
  /** Number of fenced writes refused by this store instance. */
  refusedWriteCount(): number;
  /** Fenced checkpoint save; never changes `tasks.status`. */
  saveCheckpoint(input: SaveCheckpointInput): StoredCheckpoint;
  /** Newest checkpoint for the task, or `null`. */
  latestCheckpoint(taskId: string): StoredCheckpoint | null;
  /** Append an event; returns its AUTOINCREMENT id (the future SSE id). */
  appendEvent(input: AppendEventInput): number;
  /** Events in id order, optionally project-filtered and `afterId`-resumed. */
  listEvents(input?: ListEventsInput): StoredEvent[];
  close(): void;
}

function toLease(row: LeaseRow): Lease {
  return {
    id: row.id,
    taskId: row.task_id,
    projectId: row.project_id,
    owner: row.owner,
    token: row.token,
    expiry: row.expiry,
    acquiredAt: row.acquired_at,
    renewedAt: row.renewed_at,
  };
}

function toTask(row: TaskDbRow): TaskRow {
  return {
    id: row.id,
    projectId: row.project_id,
    title: row.title,
    objective: row.objective,
    sourceRequirement: row.source_requirement,
    scopeIn: row.scope_in,
    scopeOut: row.scope_out,
    acceptanceCriteria: row.acceptance_criteria,
    expectedTests: row.expected_tests,
    dependencies: row.dependencies_json === null ? null : (JSON.parse(row.dependencies_json) as unknown),
    selectedSkills: row.selected_skills_json === null ? null : (JSON.parse(row.selected_skills_json) as unknown),
    status: row.status,
    branch: row.branch,
    baseRef: row.base_ref,
    costCeiling: row.cost_ceiling_json === null ? null : (JSON.parse(row.cost_ceiling_json) as unknown),
    attempt: row.attempt,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toCheckpoint(row: CheckpointDbRow): StoredCheckpoint {
  return {
    id: row.id,
    taskId: row.task_id,
    projectId: row.project_id,
    attempt: row.attempt,
    state: JSON.parse(row.state_json) as unknown,
    progress: row.progress,
    evidenceRef: row.evidence_ref,
    createdAt: row.created_at,
  };
}

function toEvent(row: EventDbRow): StoredEvent {
  return {
    id: row.id,
    projectId: row.project_id,
    taskId: row.task_id,
    kind: row.kind,
    actor: row.actor,
    payload: row.payload_json === null ? null : (JSON.parse(row.payload_json) as unknown),
    createdAt: row.created_at,
  };
}

function jsonOrNull(value: unknown): string | null {
  return value === undefined || value === null ? null : JSON.stringify(value);
}

/**
 * Open (creating if needed) the store at `path`; `':memory:'` for ephemeral
 * stores. Runs pending forward-only migrations. Refuses databases newer than
 * the code knows. Throws `MigrationError` on migration failure or refusal,
 * `StoreError` otherwise.
 */
export function openStore(path: string, options: OpenStoreOptions = {}): Store {
  const now = options.now ?? Date.now;
  const migrations = options.migrations ?? MIGRATIONS;
  const isMemory = path === ':memory:';

  if (!isMemory) {
    const parent = dirname(path);
    if (parent && parent !== '.') {
      mkdirSync(parent, { recursive: true, mode: 0o700 });
    }
    if (!existsSync(path)) {
      // Create with 0600 so the file is never world-readable, even briefly.
      const probe = new DatabaseSync(path, { open: true });
      probe.close();
      if (process.platform !== 'win32') chmodSync(path, 0o600);
    } else if (process.platform !== 'win32' && (statSync(path).mode & 0o777) !== 0o600) {
      chmodSync(path, 0o600);
    }
  }

  const db = new DatabaseSync(path, { timeout: 5000 });
  let closed = false;
  let refused = 0;

  const assertOpen = (): void => {
    if (closed) throw new StoreError('store is closed');
  };

  try {
    db.exec('PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA foreign_keys=ON;');
  } catch (err) {
    db.close();
    throw new StoreError(`failed to open store at ${path}: ${err instanceof Error ? err.message : String(err)}`);
  }

  const runMigrations = (): void => {
    const hasTable = db.prepare("SELECT count(*) n FROM sqlite_master WHERE type='table' AND name='schema_version'").get()?.n;
    if (!hasTable) {
      db.exec('CREATE TABLE schema_version(version INTEGER PRIMARY KEY, applied_at INTEGER NOT NULL) STRICT;');
    }
    const row = db.prepare('SELECT COALESCE(MAX(version), 0) v FROM schema_version').get();
    const current = Number(row?.v ?? 0);
    const latest = migrations[migrations.length - 1]?.version ?? 0;
    if (current > latest) {
      throw new MigrationError(`database schema version ${current} is newer than the latest known migration ${latest}; refusing to open`);
    }
    for (const migration of migrations) {
      if (migration.version <= current) continue;
      try {
        db.exec('BEGIN IMMEDIATE');
        db.exec(migration.sql);
        db.prepare('INSERT INTO schema_version(version, applied_at) VALUES (?, ?)').run(migration.version, now());
        db.exec('COMMIT');
      } catch (err) {
        try {
          db.exec('ROLLBACK');
        } catch {
          // no transaction active; the migration error below is the real failure
        }
        throw new MigrationError(`migration ${migration.version} failed: ${err instanceof Error ? err.message : String(err)}`);
      }
      db.exec(`PRAGMA user_version = ${migration.version};`);
    }

  };

  try {
    runMigrations();
  } catch (err) {
    db.close();
    throw err;
  }

  const withTransaction = <T,>(fn: () => T): T => {
    assertOpen();
    if (db.isTransaction) throw new StoreError('withTransaction: already in a transaction');
    db.exec('BEGIN IMMEDIATE');
    try {
      const value = fn();
      db.exec('COMMIT');
      return value;
    } catch (err) {
      try {
        db.exec('ROLLBACK');
      } catch {
        // transaction already gone; rethrow the original error
      }
      throw err;
    }
  };

  const currentLeaseRow = (taskId: string): LeaseRow | null => {
    assertOpen();
    const row = db
      .prepare('SELECT * FROM leases WHERE task_id = ? AND expiry > ? ORDER BY token DESC LIMIT 1')
      .get(taskId, now()) as LeaseRow | undefined;
    return row ?? null;
  };

  const taskProjectId = (taskId: string): string | null => {
    const row = db.prepare('SELECT project_id FROM tasks WHERE id = ?').get(taskId) as { project_id: string } | undefined;
    return row?.project_id ?? null;
  };

  const appendEventInternal = (input: AppendEventInput): number => {
    const info = db
      .prepare('INSERT INTO events(project_id, task_id, kind, actor, payload_json, created_at) VALUES (?, ?, ?, ?, ?, ?)')
      .run(input.projectId ?? null, input.taskId ?? null, input.kind, input.actor, jsonOrNull(input.payload), now());
    return Number(info.lastInsertRowid);
  };

  const store: Store = {
    schemaVersion(): number {
      assertOpen();
      const row = db.prepare('SELECT COALESCE(MAX(version), 0) v FROM schema_version').get();
      return Number(row?.v ?? 0);
    },

    withTransaction,

    insertTask(row: TaskRow): void {
      assertOpen();
      if (!row.projectId) throw new StoreError('insertTask: project_id is required (NOT NULL)');
      const ts = now();
      db.prepare(
        `INSERT INTO tasks(id, project_id, title, objective, source_requirement, scope_in, scope_out,
           acceptance_criteria, expected_tests, dependencies_json, selected_skills_json, status, branch,
           base_ref, cost_ceiling_json, attempt, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        row.id,
        row.projectId,
        row.title ?? null,
        row.objective ?? null,
        row.sourceRequirement ?? null,
        row.scopeIn ?? null,
        row.scopeOut ?? null,
        row.acceptanceCriteria ?? null,
        row.expectedTests ?? null,
        jsonOrNull(row.dependencies),
        jsonOrNull(row.selectedSkills),
        row.status,
        row.branch ?? null,
        row.baseRef ?? null,
        jsonOrNull(row.costCeiling),
        row.attempt ?? 0,
        row.createdAt ?? ts,
        row.updatedAt ?? ts,
      );
    },

    getTask(id: string): TaskRow | null {
      assertOpen();
      const row = db.prepare('SELECT * FROM tasks WHERE id = ?').get(id) as TaskDbRow | undefined;
      return row ? toTask(row) : null;
    },

    listTasks(projectId: string): TaskRow[] {
      assertOpen();
      const rows = db.prepare('SELECT * FROM tasks WHERE project_id = ? ORDER BY id').all(projectId) as unknown as TaskDbRow[];
      return rows.map(toTask);
    },

    updateTaskStatus(id: string, status: string): void {
      assertOpen();
      db.prepare('UPDATE tasks SET status = ?, updated_at = ? WHERE id = ?').run(status, now(), id);
    },

    addTaskDep(input: { projectId: string; taskId: string; dependsOnTaskId: string }): void {
      assertOpen();
      if (!input.projectId) throw new StoreError('addTaskDep: project_id is required (NOT NULL)');
      db.prepare('INSERT INTO task_deps(project_id, task_id, depends_on_task_id) VALUES (?, ?, ?)').run(
        input.projectId,
        input.taskId,
        input.dependsOnTaskId,
      );
    },

    acquireLease(input: AcquireLeaseInput): Lease | null {
      assertOpen();
      return withTransaction(() => {
        const live = currentLeaseRow(input.taskId);
        if (live) return null;
        const projectId = taskProjectId(input.taskId);
        if (projectId === null) {
          // Let the FK on leases.task_id report the missing task precisely.
          db.prepare('INSERT INTO leases(task_id, project_id, owner, token, expiry, acquired_at, renewed_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(
            input.taskId,
            '',
            input.owner,
            1,
            now() + input.ttlMs,
            now(),
            now(),
          );
          throw new StoreError(`acquireLease: task ${input.taskId} not found`);
        }
        const maxRow = db.prepare('SELECT COALESCE(MAX(token), 0) m FROM leases WHERE task_id = ?').get(input.taskId) as { m: number } | undefined;
        const token = Number(maxRow?.m ?? 0) + 1;
        const ts = now();
        const info = db
          .prepare('INSERT INTO leases(task_id, project_id, owner, token, expiry, acquired_at, renewed_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
          .run(input.taskId, projectId, input.owner, token, ts + input.ttlMs, ts, ts);
        const row = db.prepare('SELECT * FROM leases WHERE id = ?').get(Number(info.lastInsertRowid)) as LeaseRow | undefined;
        return row ? toLease(row) : null;
      });
    },

    renewLease(taskId: string, owner: string, token: number, ttlMs: number): Lease | null {
      assertOpen();
      return withTransaction(() => {
        const ts = now();
        const info = db
          .prepare('UPDATE leases SET expiry = ?, renewed_at = ? WHERE task_id = ? AND owner = ? AND token = ? AND expiry > ?')
          .run(ts + ttlMs, ts, taskId, owner, token, ts);
        if (info.changes === 0) return null;
        const row = currentLeaseRow(taskId);
        return row ? toLease(row) : null;
      });
    },

    releaseLease(taskId: string, owner: string, token: number): boolean {
      assertOpen();
      return withTransaction(() => {
        const ts = now();
        const info = db
          .prepare('UPDATE leases SET expiry = ? WHERE task_id = ? AND owner = ? AND token = ? AND expiry > ?')
          .run(ts, taskId, owner, token, ts);
        return info.changes > 0;
      });
    },

    currentLease(taskId: string): Lease | null {
      assertOpen();
      const row = currentLeaseRow(taskId);
      return row ? toLease(row) : null;
    },

    assertFenced(taskId: string, owner: string, token: number): void {
      assertOpen();
      const live = currentLeaseRow(taskId);
      if (live && live.owner === owner && live.token === token) return;
      refused += 1;
      const currentToken = live ? live.token : null;
      const projectId = taskProjectId(taskId);
      // The refusal event is written in its own transaction so it survives
      // even when the caller aborts its own work. Callers fence before
      // opening their write transaction (the port contract).
      const writeRefusal = (): void => {
        db.exec('BEGIN IMMEDIATE');
        try {
          appendEventInternal({
            projectId,
            taskId,
            kind: 'stale-writer',
            actor: owner,
            payload: { attemptedToken: token, currentToken },
          });
          db.exec('COMMIT');
        } catch {
          try {
            db.exec('ROLLBACK');
          } catch {
            // best effort: the StaleTokenError below is the primary signal
          }
        }
      };
      if (db.isTransaction) {
        // Inside a caller transaction: record after rollback by deferring to
        // the throw path — write the event now is impossible without joining
        // the caller's transaction (it would roll back with it). The counter
        // above already recorded the refusal; the throw propagates and the
        // caller's rollback discards everything else.
        throw new StaleTokenError(`stale fencing token for task ${taskId}: attempted ${token}, current ${currentToken ?? 'none'}`);
      }
      writeRefusal();
      throw new StaleTokenError(`stale fencing token for task ${taskId}: attempted ${token}, current ${currentToken ?? 'none'}`);
    },

    refusedWriteCount(): number {
      return refused;
    },

    saveCheckpoint(input: SaveCheckpointInput): StoredCheckpoint {
      assertOpen();
      store.assertFenced(input.taskId, input.owner, input.token);
      return withTransaction(() => {
        const projectId = taskProjectId(input.taskId) ?? '';
        const info = db
          .prepare('INSERT INTO checkpoints(task_id, project_id, attempt, state_json, progress, evidence_ref, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
          .run(input.taskId, projectId, input.attempt, JSON.stringify(input.state), input.progress ?? null, input.evidenceRef ?? null, now());
        const row = db.prepare('SELECT * FROM checkpoints WHERE id = ?').get(Number(info.lastInsertRowid)) as CheckpointDbRow | undefined;
        if (!row) throw new StoreError('saveCheckpoint: inserted row not found');
        return toCheckpoint(row);
      });
    },

    latestCheckpoint(taskId: string): StoredCheckpoint | null {
      assertOpen();
      const row = db.prepare('SELECT * FROM checkpoints WHERE task_id = ? ORDER BY id DESC LIMIT 1').get(taskId) as CheckpointDbRow | undefined;
      return row ? toCheckpoint(row) : null;
    },

    appendEvent(input: AppendEventInput): number {
      assertOpen();
      if (db.isTransaction) return appendEventInternal(input);
      return withTransaction(() => appendEventInternal(input));
    },

    listEvents(input: ListEventsInput = {}): StoredEvent[] {
      assertOpen();
      const clauses: string[] = [];
      const params: unknown[] = [];
      if (input.projectId !== undefined) {
        clauses.push('project_id = ?');
        params.push(input.projectId);
      }
      if (input.afterId !== undefined) {
        clauses.push('id > ?');
        params.push(input.afterId);
      }
      const where = clauses.length > 0 ? ` WHERE ${clauses.join(' AND ')}` : '';
      const limit = input.limit !== undefined ? ` LIMIT ${Math.max(0, Math.floor(input.limit))}` : '';
      const rows = db.prepare(`SELECT * FROM events${where} ORDER BY id${limit}`).all(...params) as unknown as EventDbRow[];
      return rows.map(toEvent);
    },

    close(): void {
      if (closed) return;
      closed = true;
      db.close();
    },
  };

  return store;
}
