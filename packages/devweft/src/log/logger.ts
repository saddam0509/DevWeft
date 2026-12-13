// JSON-lines writer (ADR-033): controller records, wrapped worker lines,
// size rotation, retention, and best-effort writes that never throw.
import { appendFileSync, mkdirSync, renameSync, statSync, unlinkSync, rmdirSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { createRedactor } from './redactor.ts';
import type { Redactor } from './redactor.ts';

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';
export type WorkerStream = 'stdout' | 'stderr';

export interface LogFileSystem {
  appendFile(path: string, data: string): void;
  mkdir(path: string): void;
  statSize(path: string): number;
  rename(from: string, to: string): void;
  unlink(path: string): void;
  rmdir(path: string): void;
  readdir(path: string): string[];
  statMtime(path: string): Date | null;
}

export interface FailureReport {
  count: number;
  lastError: string;
}

export interface LoggerOptions {
  filePath: string;
  tasksRoot?: string;
  level?: LogLevel;
  maxBytes?: number;
  maxFiles?: number;
  retentionDays?: number;
  workerRetentionDays?: number;
  now?: () => Date;
  fs?: LogFileSystem;
}

export interface LogFields {
  project?: string;
  task?: string;
  attempt?: number;
  [key: string]: unknown;
}

export interface Logger {
  log(level: LogLevel, module: string, msg: string, fields?: LogFields): void;
  writeWorkerLine(stream: WorkerStream, text: string, where: { task: string; attempt: number }): void;
  redactText(text: string): string;
  registerSecret(value: string): void;
  runRetentionPass(): void;
  deleteWorkerLogs(task: string): void;
  takeFailureReport(): FailureReport | null;
}

const LEVEL_ORDER: Record<LogLevel, number> = { debug: 0, info: 1, warn: 2, error: 3 };
const DAY_MS = 24 * 60 * 60 * 1000;
const DEFAULT_MAX_BYTES = 10 * 1024 * 1024;
const DEFAULT_MAX_FILES = 5;
const DEFAULT_RETENTION_DAYS = 14;
const DEFAULT_WORKER_RETENTION_DAYS = 30;

const nodeFs: LogFileSystem = {
  // shortcut: mode applies only when the file is created; a pre-existing wider log keeps its mode until rotation.
  appendFile(path, data) { appendFileSync(path, data, { encoding: 'utf8', mode: 0o600 }); },
  mkdir(path) { mkdirSync(path, { recursive: true, mode: 0o700 }); }, // user-only, like the platform roots
  statSize(path) {
    try { return statSync(path).size; } catch { return 0; }
  },
  rename(from, to) { renameSync(from, to); },
  unlink(path) { unlinkSync(path); },
  rmdir(path) { rmdirSync(path); },
  readdir(path) {
    try { return readdirSync(path); } catch { return []; }
  },
  statMtime(path) {
    try { return statSync(path).mtime; } catch { return null; }
  },
};

function safeSegment(value: string): string {
  // Task/attempt path segments never contain separators.
  return value.replace(/[/\\]/g, '_');
}

export function createLogger(options: LoggerOptions): Logger {
  const fs = options.fs ?? nodeFs;
  const now = options.now ?? (() => new Date());
  const level = options.level ?? 'info';
  const maxBytes = options.maxBytes ?? DEFAULT_MAX_BYTES;
  const maxFiles = Math.max(0, options.maxFiles ?? DEFAULT_MAX_FILES);
  const retentionDays = options.retentionDays ?? DEFAULT_RETENTION_DAYS;
  const workerRetentionDays = options.workerRetentionDays ?? DEFAULT_WORKER_RETENTION_DAYS;
  const redactor: Redactor = createRedactor();

  let failureCount = 0;
  let lastError = '';

  function noteFailure(err: unknown): void {
    failureCount += 1;
    lastError = err instanceof Error ? err.message : String(err);
  }

  function redactValue(value: unknown): unknown {
    if (typeof value === 'string') return redactor.redact(value);
    if (Array.isArray(value)) return value.map(redactValue);
    if (value !== null && typeof value === 'object') {
      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
        out[redactor.redact(k)] = redactValue(v);
      }
      return out;
    }
    return value;
  }

  function rotatedPath(index: number): string {
    return `${options.filePath}.${index}`;
  }

  function maybeRotate(incomingBytes: number): void {
    const size = fs.statSize(options.filePath);
    if (size === 0 || size + incomingBytes <= maxBytes) return;
    // Shift older rotated files up, dropping the oldest beyond maxFiles.
    for (let i = maxFiles; i >= 1; i--) {
      const from = i === 1 ? options.filePath : rotatedPath(i - 1);
      const to = rotatedPath(i);
      try {
        if (fs.statSize(from) > 0 || i === 1) {
          if (i === maxFiles && maxFiles > 0) {
            try { fs.unlink(to); } catch { /* oldest may not exist */ }
          }
          fs.rename(from, to);
        }
      } catch (err) {
        noteFailure(err);
      }
    }
  }

  function appendLine(path: string, line: string, rotate: boolean): void {
    try {
      const dir = dirname(path);
      if (dir && dir !== '.') fs.mkdir(dir);
      if (rotate) maybeRotate(Buffer.byteLength(line, 'utf8'));
      fs.appendFile(path, line);
    } catch (err) {
      noteFailure(err);
    }
  }

  function deleteAged(path: string, retentionMs: number, at: Date): void {
    try {
      const mtime = fs.statMtime(path);
      if (mtime !== null && at.getTime() - mtime.getTime() > retentionMs) {
        fs.unlink(path);
      }
    } catch (err) {
      noteFailure(err);
    }
  }

  const logger: Logger = {
    log(lvl, module, msg, fields) {
      if (LEVEL_ORDER[lvl] < LEVEL_ORDER[level]) return;
      try {
        const record: Record<string, unknown> = {
          ts: now().toISOString(),
          level: lvl,
          module: redactor.redact(module),
          msg: redactor.redact(msg),
        };
        if (fields) {
          for (const [k, v] of Object.entries(fields)) {
            if (v !== undefined) record[k] = redactValue(v);
          }
        }
        // Keys of structured fields are redacted too (secret-as-key must not leak).
        const safe: Record<string, unknown> = {};
        for (const [k, v] of Object.entries(record)) safe[redactor.redact(k)] = v;
        appendLine(options.filePath, `${JSON.stringify(safe)}\n`, true);
      } catch (err) {
        noteFailure(err);
      }
    },

    writeWorkerLine(stream, text, where) {
      if (!options.tasksRoot) {
        noteFailure(new Error('tasksRoot not configured'));
        return;
      }
      try {
        const clean = redactor.redact(text.replace(/\r?\n$/, ''));
        const record = { ts: now().toISOString(), stream, text: clean };
        const path = join(options.tasksRoot, safeSegment(where.task), `${where.attempt}.log`);
        appendLine(path, `${JSON.stringify(record)}\n`, false);
      } catch (err) {
        noteFailure(err);
      }
    },

    redactText(text) {
      return redactor.redact(text);
    },

    registerSecret(value) {
      redactor.registerSecret(value);
    },

    runRetentionPass() {
      const at = now();
      const controllerRetentionMs = retentionDays * DAY_MS;
      deleteAged(options.filePath, controllerRetentionMs, at);
      for (let i = 1; i <= maxFiles; i++) {
        deleteAged(rotatedPath(i), controllerRetentionMs, at);
      }
      if (options.tasksRoot) {
        const workerRetentionMs = workerRetentionDays * DAY_MS;
        let tasks: string[] = [];
        try { tasks = fs.readdir(options.tasksRoot); } catch (err) { noteFailure(err); }
        for (const task of tasks) {
          const taskDir = join(options.tasksRoot, task);
          let files: string[] = [];
          try { files = fs.readdir(taskDir); } catch { files = []; }
          for (const f of files) {
            if (f.endsWith('.log')) deleteAged(join(taskDir, f), workerRetentionMs, at);
          }
        }
      }
    },

    deleteWorkerLogs(task) {
      if (!options.tasksRoot) return;
      const taskDir = join(options.tasksRoot, safeSegment(task));
      let files: string[] = [];
      try { files = fs.readdir(taskDir); } catch { files = []; }
      for (const f of files) {
        try { fs.unlink(join(taskDir, f)); } catch (err) { noteFailure(err); }
      }
      try { fs.rmdir(taskDir); } catch { /* already gone or non-empty */ }
    },

    takeFailureReport() {
      if (failureCount === 0) return null;
      const report: FailureReport = { count: failureCount, lastError };
      failureCount = 0;
      lastError = '';
      return report;
    },
  };

  return logger;
}
