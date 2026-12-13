import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, readdirSync, existsSync, rmSync, utimesSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createLogger } from './logger.ts';
import type { LogFileSystem } from './logger.ts';

const DAY = 24 * 60 * 60 * 1000;

function tmpRoot(): string {
  return mkdtempSync(join(tmpdir(), 'devweft-log-'));
}

function cleanup(dir: string): void {
  rmSync(dir, { recursive: true, force: true });
}

test('controller record has the required fields (scenario: Controller record has the required fields)', () => {
  const dir = tmpRoot();
  try {
    const file = join(dir, 'devweft.log');
    const log = createLogger({ filePath: file, now: () => new Date('2026-12-09T10:00:00.000Z') });
    log.log('info', 'controller', 'started');
    const lines = readFileSync(file, 'utf8').trim().split('\n');
    assert.equal(lines.length, 1);
    const rec = JSON.parse(lines[0] as string);
    assert.equal(rec.ts, '2026-12-09T10:00:00.000Z');
    assert.equal(rec.level, 'info');
    assert.equal(rec.module, 'controller');
    assert.equal(rec.msg, 'started');
  } finally {
    cleanup(dir);
  }
});

test('optional fields appear when set (scenario: Optional fields appear when set)', () => {
  const dir = tmpRoot();
  try {
    const file = join(dir, 'devweft.log');
    const log = createLogger({ filePath: file });
    log.log('warn', 'worker', 'retrying', { project: 'p1', task: 't1', attempt: 2, extra: 42 });
    const rec = JSON.parse(readFileSync(file, 'utf8').trim());
    assert.equal(rec.project, 'p1');
    assert.equal(rec.task, 't1');
    assert.equal(rec.attempt, 2);
    assert.equal(rec.extra, 42);
  } finally {
    cleanup(dir);
  }
});

test('below-level messages are not written (scenario: Below-level messages are not written)', () => {
  const dir = tmpRoot();
  try {
    const file = join(dir, 'devweft.log');
    const log = createLogger({ filePath: file, level: 'warn' });
    log.log('debug', 'm', 'hidden');
    log.log('warn', 'm', 'shown');
    const lines = readFileSync(file, 'utf8').trim().split('\n');
    assert.equal(lines.length, 1);
    assert.equal(JSON.parse(lines[0] as string).msg, 'shown');
  } finally {
    cleanup(dir);
  }
});

test('controller writes to the passed-in file (scenario: Controller writes to devweft.log)', () => {
  const dir = tmpRoot();
  try {
    const file = join(dir, 'devweft.log');
    const log = createLogger({ filePath: file });
    log.log('info', 'm', 'one');
    log.log('info', 'm', 'two');
    const lines = readFileSync(file, 'utf8').trim().split('\n');
    assert.equal(lines.length, 2);
  } finally {
    cleanup(dir);
  }
});

test('worker output is wrapped per attempt (scenario: Worker output is wrapped per attempt)', () => {
  const dir = tmpRoot();
  try {
    const log = createLogger({ filePath: join(dir, 'devweft.log'), tasksRoot: join(dir, 'tasks') });
    log.writeWorkerLine('stdout', 'hello\n', { task: 't1', attempt: 2 });
    const file = join(dir, 'tasks', 't1', '2.log');
    assert.ok(existsSync(file));
    const rec = JSON.parse(readFileSync(file, 'utf8').trim());
    assert.equal(rec.stream, 'stdout');
    assert.equal(rec.text, 'hello');
    assert.ok(typeof rec.ts === 'string' && rec.ts.endsWith('Z'));
  } finally {
    cleanup(dir);
  }
});

test('worker stderr is distinguished from stdout (scenario: Worker stderr is distinguished from stdout)', () => {
  const dir = tmpRoot();
  try {
    const log = createLogger({ filePath: join(dir, 'devweft.log'), tasksRoot: join(dir, 'tasks') });
    log.writeWorkerLine('stderr', 'boom\n', { task: 't1', attempt: 1 });
    const rec = JSON.parse(readFileSync(join(dir, 'tasks', 't1', '1.log'), 'utf8').trim());
    assert.equal(rec.stream, 'stderr');
    assert.equal(rec.text, 'boom');
  } finally {
    cleanup(dir);
  }
});

test('registered exact secret is redacted on disk (scenario: Registered exact secret is redacted on disk)', () => {
  const dir = tmpRoot();
  try {
    const file = join(dir, 'devweft.log');
    const log = createLogger({ filePath: file });
    log.registerSecret('topsecret123');
    log.log('info', 'm', 'leaked topsecret123 here');
    const content = readFileSync(file, 'utf8');
    assert.ok(content.includes('[REDACTED:secret]'));
    assert.ok(!content.includes('topsecret123'));
  } finally {
    cleanup(dir);
  }
});

test('redaction applies to structured fields and keys (scenario: Redaction applies to structured fields and keys)', () => {
  const dir = tmpRoot();
  try {
    const file = join(dir, 'devweft.log');
    const log = createLogger({ filePath: file });
    log.registerSecret('fieldsecret');
    log.log('info', 'm', 'msg', { 'k-fieldsecret': 'v fieldsecret', plain: 'ok' });
    const content = readFileSync(file, 'utf8');
    assert.ok(!content.includes('fieldsecret'));
    const rec = JSON.parse(content.trim());
    assert.ok(rec['k-[REDACTED:secret]'] === 'v [REDACTED:secret]');
    assert.equal(rec.plain, 'ok');
  } finally {
    cleanup(dir);
  }
});

test('redactText output is safe for evidence and client streams (scenarios: Redaction applies to evidence / client streams)', () => {
  const dir = tmpRoot();
  try {
    const log = createLogger({ filePath: join(dir, 'devweft.log'), tasksRoot: join(dir, 'tasks') });
    log.registerSecret('streamsecret');
    // Evidence / stream callers use the same redactor the logger uses.
    assert.equal(log.redactText('token streamsecret'), 'token [REDACTED:secret]');
    const evidenced = log.redactText('ghp_abcdefghij1234567890ABCDEF');
    assert.ok(!evidenced.includes('ghp_'));
    log.writeWorkerLine('stdout', 'streamsecret\n', { task: 't1', attempt: 1 });
    const content = readFileSync(join(dir, 'tasks', 't1', '1.log'), 'utf8');
    assert.ok(content.includes('[REDACTED:secret]'));
    assert.ok(!content.includes('streamsecret'));
  } finally {
    cleanup(dir);
  }
});

test('controller log rotates at the size limit (scenario: Controller log rotates at the size limit)', () => {
  const dir = tmpRoot();
  try {
    const file = join(dir, 'devweft.log');
    const log = createLogger({ filePath: file, maxBytes: 200, maxFiles: 2 });
    for (let i = 0; i < 20; i++) {
      log.log('info', 'm', `message-${i}-${'x'.repeat(40)}`);
    }
    const names = readdirSync(dir).sort();
    assert.ok(names.includes('devweft.log'));
    const rotated = names.filter((n) => n.startsWith('devweft.log.'));
    assert.ok(rotated.length >= 1 && rotated.length <= 2, `rotated files: ${names.join(',')}`);
  } finally {
    cleanup(dir);
  }
});

test('aged controller files are deleted (scenario: Aged controller files are deleted)', () => {
  const dir = tmpRoot();
  try {
    const file = join(dir, 'devweft.log');
    const now = new Date('2026-12-09T00:00:00.000Z');
    const log = createLogger({ filePath: file, now: () => now });
    log.log('info', 'm', 'old');
    log.log('info', 'm', 'still here');
    const aged = new Date(now.getTime() - 20 * DAY);
    utimesSync(file, aged, aged);
    log.runRetentionPass();
    assert.ok(!existsSync(file), 'file older than 14 days deleted');
  } finally {
    cleanup(dir);
  }
});

test('configured retention overrides the defaults (scenario: Configured retention overrides the defaults)', () => {
  const dir = tmpRoot();
  try {
    const file = join(dir, 'devweft.log');
    const now = new Date('2026-12-09T00:00:00.000Z');
    const log = createLogger({ filePath: file, now: () => now, retentionDays: 1 });
    log.log('info', 'm', 'two days old');
    const aged = new Date(now.getTime() - 2 * DAY);
    utimesSync(file, aged, aged);
    log.runRetentionPass();
    assert.ok(!existsSync(file), 'deleted at 2 days under 1-day retention');
  } finally {
    cleanup(dir);
  }
});

test('worker logs are deleted on archive (scenario: Worker logs are deleted on archive)', () => {
  const dir = tmpRoot();
  try {
    const log = createLogger({ filePath: join(dir, 'devweft.log'), tasksRoot: join(dir, 'tasks') });
    log.writeWorkerLine('stdout', 'hi\n', { task: 't9', attempt: 1 });
    const file = join(dir, 'tasks', 't9', '1.log');
    assert.ok(existsSync(file));
    log.deleteWorkerLogs('t9');
    assert.ok(!existsSync(file));
  } finally {
    cleanup(dir);
  }
});

test('worker logs are deleted after retention (scenario: Worker logs are deleted after retention)', () => {
  const dir = tmpRoot();
  try {
    const now = new Date('2026-12-09T00:00:00.000Z');
    const log = createLogger({ filePath: join(dir, 'devweft.log'), tasksRoot: join(dir, 'tasks'), now: () => now });
    log.writeWorkerLine('stdout', 'hi\n', { task: 't5', attempt: 3 });
    const file = join(dir, 'tasks', 't5', '3.log');
    const aged = new Date(now.getTime() - 40 * DAY);
    utimesSync(file, aged, aged);
    log.runRetentionPass();
    assert.ok(!existsSync(file), 'worker log older than 30 days deleted');
  } finally {
    cleanup(dir);
  }
});

test('unwritable log folder does not block the task (scenario: Unwritable log folder does not block the task)', () => {
  const dir = tmpRoot();
  try {
    const failing: LogFileSystem = {
      appendFile() { throw new Error('EACCES'); },
      mkdir() { throw new Error('EACCES'); },
      statSize() { return 0; },
      rename() { throw new Error('EACCES'); },
      unlink() { throw new Error('EACCES'); },
      rmdir() { throw new Error('EACCES'); },
      readdir() { return []; },
      statMtime() { return null; },
    };
    const log = createLogger({ filePath: join(dir, 'devweft.log'), fs: failing });
    assert.doesNotThrow(() => log.log('info', 'm', 'cannot write'));
    const report = log.takeFailureReport();
    assert.ok(report !== null && report.count >= 1);
    // Second consumption without a new failure returns nothing.
    assert.equal(log.takeFailureReport(), null);
  } finally {
    cleanup(dir);
  }
});

test('log files are created owner-only (scenario: Log files are owner-only)', { skip: process.platform === 'win32' }, () => {
  const root = tmpRoot();
  const prev = process.umask(0o002);
  try {
    const file = join(root, 'controller.jsonl');
    const log = createLogger({ filePath: file, tasksRoot: join(root, 'tasks') });
    log.log('info', 'test', 'hello');
    log.writeWorkerLine('stdout', 'out', { task: 't1', attempt: 1 });
    assert.equal(statSync(file).mode & 0o777, 0o600);
    const taskDir = join(root, 'tasks', 't1');
    for (const name of readdirSync(taskDir, { recursive: true }) as string[]) {
      const p = join(taskDir, name);
      if (statSync(p).isFile()) assert.equal(statSync(p).mode & 0o777, 0o600, name);
    }
  } finally {
    process.umask(prev);
    rmSync(root, { recursive: true, force: true });
  }
});
