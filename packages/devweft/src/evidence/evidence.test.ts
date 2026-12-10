import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore } from '../store/index.ts';
import type { Store } from '../store/index.ts';
import { createRedactor } from '../log/index.ts';
import { createEvidenceStore, EvidenceError } from './index.ts';
import type { EvidenceStore } from './index.ts';

const SHA256_RE = /^[0-9a-f]{64}$/;

function sha256Hex(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex');
}

interface Fixture {
  dir: string;
  dataRoot: string;
  store: Store;
  evidence: EvidenceStore;
  cleanup(): void;
}

/**
 * One task/attempt world: an open store with task t1 leased to worker w and
 * attempt 1 recorded, plus an evidence store rooted at a temp data dir.
 * `options.redactor === null` injects no redactor (module default applies).
 */
function makeFixture(options: { redactor?: ReturnType<typeof createRedactor> | null; fileBacked?: boolean } = {}): Fixture {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-evidence-'));
  const dataRoot = join(dir, 'data');
  const store = options.fileBacked ? openStore(join(dir, 'devweft.db')) : openStore(':memory:');
  store.insertTask({ id: 't1', projectId: 'p1', status: 'ready' });
  const lease = store.acquireLease({ taskId: 't1', owner: 'w', ttlMs: 60_000 });
  assert.ok(lease, 'fixture lease');
  store.recordAttempt({ taskId: 't1', owner: 'w', token: lease.token, attempt: 1 });
  const evidence = createEvidenceStore({
    store,
    dataRoot,
    ...(options.redactor === null ? {} : { redactor: options.redactor }),
  });
  return {
    dir,
    dataRoot,
    store,
    evidence,
    cleanup() {
      store.close();
      rmSync(dir, { recursive: true, force: true });
    },
  };
}

function evidenceFile(f: Fixture, sha256: string): string {
  return join(f.dataRoot, 'evidence', sha256);
}

function storedBlobNames(f: Fixture): string[] {
  return readdirSync(join(f.dataRoot, 'evidence')).filter((n) => SHA256_RE.test(n));
}

// ---------------------------------------------------------------------------
// Requirement: Evidence stored by content hash
// ---------------------------------------------------------------------------

test('recording evidence returns its hash (scenario: Recording evidence returns its hash)', () => {
  const f = makeFixture();
  try {
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);
    const rec = f.evidence.record({ taskId: 't1', attempt: 1, kind: 'screenshot', content: png });
    assert.match(rec.sha256, SHA256_RE);
    assert.equal(rec.sha256, sha256Hex(png));
    assert.equal(rec.kind, 'screenshot');
    assert.equal(rec.taskId, 't1');
    assert.equal(rec.attempt, 1);
    assert.equal(rec.size, png.length);
    assert.equal(readFileSync(evidenceFile(f, rec.sha256)).equals(png), true);
  } finally {
    f.cleanup();
  }
});

test('identical content is stored once (scenario: Identical content is stored once)', () => {
  const f = makeFixture();
  try {
    const bytes = Buffer.from('same log line\nanother\n', 'utf8');
    const a = f.evidence.record({ taskId: 't1', attempt: 1, kind: 'log', content: bytes });
    const b = f.evidence.record({ taskId: 't1', attempt: 1, kind: 'log', content: Buffer.from(bytes) });
    assert.equal(a.sha256, b.sha256);
    assert.equal(a.sha256, sha256Hex(bytes));
    assert.deepEqual(storedBlobNames(f), [a.sha256]);
    assert.equal(f.evidence.listForAttempt('t1', 1).length, 2);
  } finally {
    f.cleanup();
  }
});

// ---------------------------------------------------------------------------
// Requirement: Evidence linked to task and attempt
// ---------------------------------------------------------------------------

test('evidence is findable by task and attempt (scenario: Evidence is findable by task and attempt)', () => {
  const f = makeFixture();
  try {
    const shot = f.evidence.record({ taskId: 't1', attempt: 1, kind: 'screenshot', content: Buffer.from('PNGDATA') });
    const log = f.evidence.record({ taskId: 't1', attempt: 1, kind: 'log', content: Buffer.from('boot ok\n') });
    const listed = f.evidence.listForAttempt('t1', 1);
    assert.deepEqual(listed.map((r) => r.sha256), [shot.sha256, log.sha256]);
    assert.deepEqual(listed.map((r) => r.kind), ['screenshot', 'log']);
    // The events table (capability task-lifecycle) records the linkage too.
    const events = f.store.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'evidence-recorded');
    assert.equal(events.length, 2);
    const payload = events[0]?.payload as { taskId?: unknown; attempt?: unknown; sha256?: unknown } | null;
    assert.equal(payload?.taskId, 't1');
    assert.equal(payload?.attempt, 1);
    assert.equal(payload?.sha256, shot.sha256);
    assert.equal(events[0]?.taskId, 't1');
    // A different attempt lists nothing.
    assert.deepEqual(f.evidence.listForAttempt('t1', 2), []);
  } finally {
    f.cleanup();
  }
});

test('unrecorded file is not claimed (scenario: Evidence not linked to the attempt is not claimed)', () => {
  const f = makeFixture();
  try {
    const rec = f.evidence.record({ taskId: 't1', attempt: 1, kind: 'screenshot', content: Buffer.from('PNGDATA') });
    // A file sitting in the evidence dir (or anywhere) that was never recorded.
    const orphanBytes = Buffer.from('never recorded');
    const orphanPath = join(f.dataRoot, 'evidence', sha256Hex(orphanBytes));
    writeFileSync(orphanPath, orphanBytes);
    const listed = f.evidence.listForAttempt('t1', 1);
    assert.deepEqual(listed.map((r) => r.sha256), [rec.sha256]);
  } finally {
    f.cleanup();
  }
});

// ---------------------------------------------------------------------------
// Requirement: Evidence verification detects tampering
// ---------------------------------------------------------------------------

test('unchanged file verifies (scenario: Unchanged file verifies)', () => {
  const f = makeFixture();
  try {
    const rec = f.evidence.record({ taskId: 't1', attempt: 1, kind: 'screenshot', content: Buffer.from('PNGDATA') });
    const verdict = f.evidence.verify(rec);
    assert.deepEqual(verdict, { status: 'ok', sha256: rec.sha256 });
  } finally {
    f.cleanup();
  }
});

test('changed file fails verification (scenario: Changed file fails verification)', () => {
  const f = makeFixture();
  try {
    const rec = f.evidence.record({ taskId: 't1', attempt: 1, kind: 'screenshot', content: Buffer.from('PNGDATA') });
    const tampered = Buffer.from('TAMPERED');
    writeFileSync(evidenceFile(f, rec.sha256), tampered);
    const verdict = f.evidence.verify(rec);
    assert.equal(verdict.status, 'tampered');
    assert.equal(verdict.expected, rec.sha256);
    assert.equal(verdict.actual, sha256Hex(tampered));
    // Never accepted as the recorded evidence: the stored row is unchanged.
    const listed = f.evidence.listForAttempt('t1', 1);
    assert.equal(listed[0]?.sha256, rec.sha256);
  } finally {
    f.cleanup();
  }
});

test('missing file fails verification (scenario: Missing file fails verification)', () => {
  const f = makeFixture();
  try {
    const rec = f.evidence.record({ taskId: 't1', attempt: 1, kind: 'screenshot', content: Buffer.from('PNGDATA') });
    unlinkSync(evidenceFile(f, rec.sha256));
    const verdict = f.evidence.verify(rec);
    assert.equal(verdict.status, 'missing');
    assert.equal(verdict.expected, rec.sha256);
  } finally {
    f.cleanup();
  }
});

// ---------------------------------------------------------------------------
// Requirement: Check results are passed, failed or unsupported
// ---------------------------------------------------------------------------

test('passing check result lists evidence (scenario: Passing visual check)', () => {
  const f = makeFixture();
  try {
    const shot = f.evidence.record({ taskId: 't1', attempt: 1, kind: 'screenshot', content: Buffer.from('PNGDATA') });
    const result = f.evidence.checkResult({ check: 'visual/homepage', status: 'passed', evidence: [shot.sha256] });
    assert.equal(result.status, 'passed');
    assert.equal(result.reason, null);
    assert.deepEqual(result.evidence, [shot.sha256]);
    assert.equal(result.check, 'visual/homepage');
  } finally {
    f.cleanup();
  }
});

test('failing check carries a reason and evidence (scenario: Failing check with evidence)', () => {
  const f = makeFixture();
  try {
    const shot = f.evidence.record({ taskId: 't1', attempt: 1, kind: 'screenshot', content: Buffer.from('PNGDATA') });
    const result = f.evidence.checkResult({
      check: 'visual/homepage',
      status: 'failed',
      reason: 'hero heading differs from snapshot',
      evidence: [shot.sha256],
    });
    assert.equal(result.status, 'failed');
    assert.equal(result.reason, 'hero heading differs from snapshot');
    assert.deepEqual(result.evidence, [shot.sha256]);
  } finally {
    f.cleanup();
  }
});

test('unsupported check carries a reason (scenario: Unsupported check with reason)', () => {
  const f = makeFixture();
  try {
    const result = f.evidence.checkResult({
      check: 'visual/homepage',
      status: 'unsupported',
      reason: 'no engine with a faithful screenshot capability is installed',
    });
    assert.equal(result.status, 'unsupported');
    assert.match(result.reason ?? '', /faithful screenshot/);
    assert.deepEqual(result.evidence, []);
    // Any other status is refused: the three classes are exhaustive.
    assert.throws(
      () => f.evidence.checkResult({ check: 'visual/homepage', status: 'skipped' as never, reason: 'n/a' }),
      EvidenceError,
    );
    // A failed/unsupported result without a reason cannot be constructed.
    assert.throws(() => f.evidence.checkResult({ check: 'x', status: 'failed' }), EvidenceError);
    assert.throws(() => f.evidence.checkResult({ check: 'x', status: 'unsupported' }), EvidenceError);
    // A passed result carrying a reason is contradictory and refused.
    assert.throws(() => f.evidence.checkResult({ check: 'x', status: 'passed', reason: 'why' }), EvidenceError);
  } finally {
    f.cleanup();
  }
});

test('check result refuses evidence that was never recorded', () => {
  const f = makeFixture();
  try {
    const phantom = sha256Hex(Buffer.from('never recorded'));
    assert.throws(
      () => f.evidence.checkResult({ check: 'visual/homepage', status: 'passed', evidence: [phantom] }),
      EvidenceError,
    );
    assert.throws(
      () => f.evidence.checkResult({ check: 'visual/homepage', status: 'passed', evidence: ['not-a-hash'] }),
      EvidenceError,
    );
  } finally {
    f.cleanup();
  }
});

// ---------------------------------------------------------------------------
// Requirement: Textual evidence passes through the redactor
// ---------------------------------------------------------------------------

test('secret in a log is redacted before storage (scenario: Secret in a log is redacted before storage)', () => {
  const redactor = createRedactor();
  redactor.registerSecret('s3cr3t-value');
  const f = makeFixture({ redactor });
  try {
    const rec = f.evidence.record({
      taskId: 't1', attempt: 1, kind: 'log',
      content: Buffer.from('starting\ntoken=s3cr3t-value\nready\n'),
    });
    const stored = readFileSync(evidenceFile(f, rec.sha256), 'utf8');
    assert.equal(stored, 'starting\ntoken=[REDACTED:secret]\nready\n');
    assert.ok(!stored.includes('s3cr3t-value'));
    assert.equal(rec.sha256, sha256Hex(Buffer.from(stored, 'utf8')));
    assert.equal(f.evidence.verify(rec).status, 'ok');
  } finally {
    f.cleanup();
  }
});

test('textual evidence is redacted even without an injected redactor (default redactor)', () => {
  const f = makeFixture({ redactor: null });
  try {
    const rec = f.evidence.record({
      taskId: 't1', attempt: 1, kind: 'log',
      content: Buffer.from('Authorization: Bearer abcDEF1234567890 done\n'),
    });
    const stored = readFileSync(evidenceFile(f, rec.sha256), 'utf8');
    assert.equal(stored, '[REDACTED:bearer] done\n');
    assert.equal(rec.sha256, sha256Hex(Buffer.from(stored, 'utf8')));
  } finally {
    f.cleanup();
  }
});

test('HAR header secrets are redacted and the hash verifies (scenario: HAR header secrets are redacted and the hash verifies)', () => {
  const redactor = createRedactor();
  redactor.registerSecret('s3cr3t-value');
  const f = makeFixture({ redactor });
  try {
    const har = JSON.stringify({
      log: {
        version: '1.2',
        entries: [
          {
            request: {
              method: 'GET',
              url: 'http://127.0.0.1/',
              headers: [
                { name: 'Authorization', value: 'Bearer s3cr3t-value' },
                { name: 'Cookie', value: 'session=s3cr3t-value' },
              ],
            },
          },
        ],
      },
    });
    const rec = f.evidence.record({ taskId: 't1', attempt: 1, kind: 'har', content: Buffer.from(har) });
    const stored = readFileSync(evidenceFile(f, rec.sha256), 'utf8');
    assert.ok(!stored.includes('s3cr3t-value'), 'no registered secret survives in the stored HAR');
    // Exact-match registered secrets redact first (redactor order), so both
    // header values carry the secret marker; neither header leaks its value.
    const auth = stored.match(/"name":"Authorization","value":"([^"]*)"/)?.[1] ?? '';
    const cookie = stored.match(/"name":"Cookie","value":"([^"]*)"/)?.[1] ?? '';
    assert.ok(auth.includes('[REDACTED:'), `Authorization value redacted, got: ${auth}`);
    assert.ok(cookie.includes('[REDACTED:'), `Cookie value redacted, got: ${cookie}`);
    assert.equal(rec.sha256, sha256Hex(Buffer.from(stored, 'utf8')));
    assert.equal(f.evidence.verify(rec).status, 'ok');
  } finally {
    f.cleanup();
  }
});

test('binary screenshot is stored unchanged (scenario: Binary screenshot is stored unchanged)', () => {
  const f = makeFixture();
  try {
    // Bytes that look like a token but are binary evidence: never redacted.
    const png = Buffer.concat([
      Buffer.from([0x89, 0x50, 0x4e, 0x47]),
      Buffer.from('ghp_abcdefghij1234567890ABCDEF', 'utf8'),
      Buffer.from([0x00, 0xff, 0xfe]),
    ]);
    const rec = f.evidence.record({ taskId: 't1', attempt: 1, kind: 'screenshot', content: png });
    assert.equal(rec.sha256, sha256Hex(png));
    assert.equal(readFileSync(evidenceFile(f, rec.sha256)).equals(png), true);
    assert.equal(f.evidence.verify(rec).status, 'ok');
  } finally {
    f.cleanup();
  }
});

// ---------------------------------------------------------------------------
// Requirement: Evidence survives attempt failure
// ---------------------------------------------------------------------------

test('evidence kept after a failed check (scenario: Evidence kept after a failed check)', () => {
  const f = makeFixture();
  try {
    const shot = f.evidence.record({ taskId: 't1', attempt: 1, kind: 'screenshot', content: Buffer.from('PNGDATA') });
    const result = f.evidence.checkResult({
      check: 'visual/homepage', status: 'failed', reason: 'assertion failed', evidence: [shot.sha256],
    });
    assert.equal(result.status, 'failed');
    // The screenshot remains stored and linked to the (failed) attempt.
    assert.equal(existsSync(evidenceFile(f, shot.sha256)), true);
    assert.deepEqual(f.evidence.listForAttempt('t1', 1).map((r) => r.sha256), [shot.sha256]);
    assert.equal(f.evidence.verify(shot).status, 'ok');
  } finally {
    f.cleanup();
  }
});

test('evidence kept after an engine crash (scenario: Evidence kept after an engine crash)', () => {
  const f = makeFixture({ fileBacked: true });
  try {
    const shot = f.evidence.record({ taskId: 't1', attempt: 1, kind: 'screenshot', content: Buffer.from('PNGDATA') });
    // Engine crash: the attempt is interrupted and the controller restarts
    // (store close/reopen). Recorded evidence stays stored, verifiable, linked.
    f.store.updateTaskStatus('t1', 'running');
    const lease = f.store.currentLease('t1');
    assert.ok(lease);
    assert.equal(
      f.store.interruptAttempt({ taskId: 't1', owner: 'w', token: lease.token, reason: 'engine-crashed' }),
      true,
    );
    f.store.close();
    const reopened = openStore(join(f.dir, 'devweft.db'));
    try {
      const evidence2 = createEvidenceStore({ store: reopened, dataRoot: f.dataRoot });
      const listed = evidence2.listForAttempt('t1', 1);
      assert.deepEqual(listed.map((r) => r.sha256), [shot.sha256]);
      assert.equal(evidence2.verify(listed[0] as never).status, 'ok');
      assert.equal(existsSync(evidenceFile(f, shot.sha256)), true);
    } finally {
      reopened.close();
    }
    // Re-close of the fixture store is idempotent-safe: mark fixture closed by
    // pointing cleanup at the already-closed handle (close() is a no-op twice).
  } finally {
    f.cleanup();
  }
});

// ---------------------------------------------------------------------------
// Validation and fencing edges
// ---------------------------------------------------------------------------

test('unknown evidence kind is refused', () => {
  const f = makeFixture();
  try {
    assert.throws(
      () => f.evidence.record({ taskId: 't1', attempt: 1, kind: 'video' as never, content: Buffer.from('x') }),
      EvidenceError,
    );
    assert.deepEqual(f.evidence.listForAttempt('t1', 1), []);
  } finally {
    f.cleanup();
  }
});

test('recording for an unknown task is refused and stores nothing listed', () => {
  const f = makeFixture();
  try {
    assert.throws(
      () => f.evidence.record({ taskId: 'nope', attempt: 1, kind: 'log', content: Buffer.from('x') }),
      /FOREIGN KEY/,
    );
    assert.deepEqual(f.evidence.listForAttempt('nope', 1), []);
    assert.deepEqual(f.evidence.listForAttempt('t1', 1), []);
  } finally {
    f.cleanup();
  }
});

test('fenced recording with a stale token is refused, counted and evented', () => {
  const f = makeFixture();
  try {
    const lease = f.store.currentLease('t1');
    assert.ok(lease);
    const before = f.store.refusedWriteCount();
    assert.throws(
      () => f.evidence.record({
        taskId: 't1', attempt: 1, kind: 'log', content: Buffer.from('x\n'),
        owner: 'w', token: lease.token + 99,
      }),
      /stale fencing token/,
    );
    assert.equal(f.store.refusedWriteCount(), before + 1);
    assert.equal(
      f.store.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'stale-writer').length,
      1,
    );
    // The refused recording left no evidence row (file may exist as an
    // unreferenced, content-addressed orphan; it is never claimed).
    assert.deepEqual(f.evidence.listForAttempt('t1', 1), []);
    // The current token records fine.
    const rec = f.evidence.record({
      taskId: 't1', attempt: 1, kind: 'log', content: Buffer.from('x\n'),
      owner: 'w', token: lease.token,
    });
    assert.equal(rec.sha256, sha256Hex(Buffer.from('x\n')));
    assert.equal(f.evidence.listForAttempt('t1', 1).length, 1);
  } finally {
    f.cleanup();
  }
});

test('engine name is carried on the record when given', () => {
  const f = makeFixture();
  try {
    const rec = f.evidence.record({
      taskId: 't1', attempt: 1, kind: 'screenshot', content: Buffer.from('PNG'),
      engine: 'chromium-1.65',
    });
    assert.equal(rec.engine, 'chromium-1.65');
    assert.equal(f.evidence.listForAttempt('t1', 1)[0]?.engine, 'chromium-1.65');
  } finally {
    f.cleanup();
  }
});

test('verify of an unknown evidence row is refused', () => {
  const f = makeFixture();
  try {
    assert.throws(() => f.evidence.verify(999_999), EvidenceError);
  } finally {
    f.cleanup();
  }
});
