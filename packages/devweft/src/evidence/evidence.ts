// Test evidence (DW-017, DW-022, DW-023, DW-024; ADR-017, ADR-026, ADR-033):
// artefacts stored by SHA-256 content hash under <data>/evidence/, linked to
// the task attempt that produced them, tamper-evident, with textual kinds
// redacted through the shared redactor (capability `logging`) before hashing
// and storage. The store is opened only by the running controller (ADR-017
// single writer): this module takes an already-open Store and never calls
// openStore. Node built-ins only; no network calls; no credentials accepted.
import { createHash, randomBytes } from 'node:crypto';
import {
  chmodSync,
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { createRedactor } from '../log/index.ts';
import type { Redactor } from '../log/index.ts';
import type { Store, StoredEvidence } from '../store/index.ts';

/** Error for evidence validation and storage failures. */
export class EvidenceError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'EvidenceError';
  }
}

/** Artefact kinds (living `test-evidence` spec). `screenshot`/`other` are binary. */
export type EvidenceKind = 'screenshot' | 'trace' | 'har' | 'log' | 'other';

/** Kinds whose bytes are text and pass through the redactor before storage (ADR-033). */
const TEXTUAL_KINDS: ReadonlySet<string> = new Set(['log', 'har', 'trace']);

const KINDS: ReadonlySet<string> = new Set(['screenshot', 'trace', 'har', 'log', 'other']);

/** A stored evidence hash: lowercase SHA-256 hex (64 chars). */
const HASH_RE = /^[0-9a-f]{64}$/;

/** The three exhaustive check outcomes (living `test-evidence` spec). */
export type CheckStatus = 'passed' | 'failed' | 'unsupported';

const CHECK_STATUSES: ReadonlySet<string> = new Set(['passed', 'failed', 'unsupported']);

/** Input for `EvidenceStore.record`. */
export interface RecordEvidenceInput {
  taskId: string;
  attempt: number;
  kind: EvidenceKind;
  /** Raw producer bytes. Textual kinds are redacted before hashing/storage. */
  content: Buffer | Uint8Array;
  /** Engine that produced the artefact, when known. */
  engine?: string | null;
  /** Fencing identity; when given, the recording is lease-fenced (ADR-017). */
  owner?: string;
  /** Fencing token; required with `owner`. */
  token?: number;
}

/** The recorded evidence as returned by `record` (a `StoredEvidence` row). */
export type RecordedEvidence = StoredEvidence;

/** Verification outcome: the stored bytes still hash to the recorded hash. */
export interface VerifyOk {
  status: 'ok';
  sha256: string;
}

/** Verification outcome: the file exists but its content no longer matches. */
export interface VerifyTampered {
  status: 'tampered';
  expected: string;
  actual: string;
}

/** Verification outcome: the recorded file is gone. */
export interface VerifyMissing {
  status: 'missing';
  expected: string;
}

export type VerifyResult = VerifyOk | VerifyTampered | VerifyMissing;

/** Input for `EvidenceStore.checkResult`. */
export interface CheckResultInput {
  /** Stable check name/identifier the result is about. */
  check: string;
  status: CheckStatus;
  /** Required unless `passed`; refused on `passed`. */
  reason?: string | null;
  /** Evidence hashes the result relied on; each must be recorded evidence. */
  evidence?: readonly string[];
}

/** A validated check result (living `test-evidence` spec, archived contract). */
export interface CheckResult {
  check: string;
  status: CheckStatus;
  reason: string | null;
  evidence: string[];
}

/** Dependencies for `createEvidenceStore`. */
export interface EvidenceStoreOptions {
  /** Already-open store (opened only by `devweft serve`, ADR-017). */
  store: Store;
  /** Data root; artefacts live under `<dataRoot>/evidence/<sha256>`. */
  dataRoot: string;
  /** Shared redactor (ADR-033). Defaults to a fresh `createRedactor()`. */
  redactor?: Redactor;
}

/** The evidence port (ADR-026). Open with `createEvidenceStore`. */
export interface EvidenceStore {
  /**
   * Store `content` by SHA-256 (identical content is one file), insert the
   * `evidence` row and append the `evidence-recorded` event in one store
   * transaction. Textual kinds are redacted first, so the returned hash is
   * always of the stored bytes. With `owner`/`token`, the lease fence is
   * asserted inside the same transaction (stale writers are refused and
   * counted by the store). Returns the stored row.
   */
  record(input: RecordEvidenceInput): RecordedEvidence;
  /**
   * Recompute the content hash of the stored file for a recorded row (or row
   * id): `ok`, `tampered` (with the actual hash) or `missing`. A mismatch is
   * a result, never an exception; an unknown row id throws `EvidenceError`.
   */
  verify(target: StoredEvidence | number): VerifyResult;
  /** Every artefact recorded for one task attempt, in recording order. */
  listForAttempt(taskId: string, attempt: number): StoredEvidence[];
  /**
   * Build a validated check result: exactly `passed` | `failed` |
   * `unsupported`, a reason required when not passed (and refused when
   * passed), and only recorded-evidence hashes. Construction refuses any
   * other shape — a reasonless unsupported result cannot exist.
   */
  checkResult(input: CheckResultInput): CheckResult;
}

function sha256Hex(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex');
}

/**
 * Create the evidence store over an open `Store` and a data root (ADR-026,
 * ADR-017). The caller owns the store's lifecycle (`devweft serve`).
 */
export function createEvidenceStore(options: EvidenceStoreOptions): EvidenceStore {
  const { store, dataRoot } = options;
  if (!options.store) throw new EvidenceError('createEvidenceStore: store is required');
  if (!dataRoot) throw new EvidenceError('createEvidenceStore: dataRoot is required');
  // Textual evidence is never stored unredacted by omission: without an
  // injected (shared) redactor, a default one guards every textual byte.
  const redactor: Redactor = options.redactor ?? createRedactor();
  const evidenceDir = join(dataRoot, 'evidence');

  const ensureDir = (): void => {
    mkdirSync(evidenceDir, { recursive: true, mode: 0o700 });
    if (process.platform !== 'win32') {
      try {
        chmodSync(evidenceDir, 0o700);
      } catch {
        // Best effort: a pre-existing directory owned differently must not
        // block recording; the file itself is still created owner-only.
      }
    }
  };

  const storedPath = (sha256: string): string => join(evidenceDir, sha256);

  /**
   * Publish `bytes` at `<dir>/<sha256>` atomically (temp file + rename in the
   * same directory), skipping the write when the content is already stored.
   * A crash leaves at most a `.tmp-` file, never a truncated blob.
   */
  const publish = (sha256: string, bytes: Buffer): void => {
    ensureDir();
    const target = storedPath(sha256);
    if (existsSync(target)) return;
    const tmp = join(evidenceDir, `.tmp-${sha256}-${randomBytes(8).toString('hex')}`);
    writeFileSync(tmp, bytes, { mode: 0o600 });
    try {
      renameSync(tmp, target);
    } catch (err) {
      // Windows: rename onto an existing destination fails — a concurrent
      // recording of identical content won the race; the blob is stored.
      if (existsSync(target)) return;
      throw err;
    }
    if (process.platform !== 'win32') chmodSync(target, 0o600);
  };

  const record: EvidenceStore['record'] = (input) => {
    if (!input.taskId || !input.taskId.trim()) throw new EvidenceError('record: taskId is required');
    if (!Number.isFinite(input.attempt) || input.attempt < 0) {
      throw new EvidenceError('record: attempt must be a non-negative number');
    }
    if (!KINDS.has(input.kind)) throw new EvidenceError(`record: unknown evidence kind "${input.kind}"`);
    if (!(input.content instanceof Uint8Array)) {
      throw new EvidenceError('record: content must be bytes (Buffer/Uint8Array)');
    }
    const fenced = input.owner !== undefined || input.token !== undefined;
    if (fenced && (input.owner === undefined || input.token === undefined)) {
      throw new EvidenceError('record: owner and token must be given together for a fenced recording');
    }

    // Textual kinds pass through the shared redactor BEFORE hashing/storage,
    // so the recorded SHA-256 is of the stored (redacted) bytes (ADR-033).
    const storedBytes = TEXTUAL_KINDS.has(input.kind)
      ? Buffer.from(redactor.redact(Buffer.from(input.content).toString('utf8')), 'utf8')
      : Buffer.from(input.content);
    const sha256 = sha256Hex(storedBytes);

    // File first, then row + event in one transaction: a failed write records
    // nothing; a failed transaction leaves an unreferenced, never-listed blob.
    publish(sha256, storedBytes);

    return store.withTransaction(() => {
      if (fenced) store.assertFenced(input.taskId, input.owner as string, input.token as number);
      const row = store.insertEvidence({
        taskId: input.taskId,
        attempt: input.attempt,
        kind: input.kind,
        sha256,
        size: storedBytes.length,
        engine: input.engine ?? null,
      });
      store.appendEvent({
        projectId: row.projectId,
        taskId: input.taskId,
        kind: 'evidence-recorded',
        actor: input.owner ?? 'controller',
        payload: {
          taskId: input.taskId,
          attempt: input.attempt,
          kind: input.kind,
          sha256,
          size: storedBytes.length,
          ...(input.engine ? { engine: input.engine } : {}),
        },
      });
      return row;
    });
  };

  const verify: EvidenceStore['verify'] = (target) => {
    const row = typeof target === 'number' ? store.getEvidence(target) : target;
    if (row === null || row === undefined) {
      throw new EvidenceError(`verify: unknown evidence row ${typeof target === 'number' ? target : '(row)'}`);
    }
    if (!HASH_RE.test(row.sha256)) {
      throw new EvidenceError(`verify: evidence row ${row.id} carries a malformed hash`);
    }
    const path = storedPath(row.sha256);
    if (!existsSync(path)) return { status: 'missing', expected: row.sha256 };
    const actual = sha256Hex(readFileSync(path));
    if (actual !== row.sha256) return { status: 'tampered', expected: row.sha256, actual };
    return { status: 'ok', sha256: row.sha256 };
  };

  const listForAttempt: EvidenceStore['listForAttempt'] = (taskId, attempt) =>
    store.listEvidenceForAttempt(taskId, attempt);

  const checkResult: EvidenceStore['checkResult'] = (input) => {
    if (!input.check || !input.check.trim()) throw new EvidenceError('checkResult: check is required');
    if (!CHECK_STATUSES.has(input.status)) {
      throw new EvidenceError(`checkResult: status must be passed, failed or unsupported (got "${String(input.status)}")`);
    }
    const reason = input.reason ?? null;
    if (input.status === 'passed' && reason !== null && reason.trim() !== '') {
      throw new EvidenceError('checkResult: a passed result carries no reason');
    }
    if (input.status !== 'passed' && (reason === null || reason.trim() === '')) {
      throw new EvidenceError(`checkResult: a ${input.status} result requires a reason`);
    }
    const hashes = [...(input.evidence ?? [])];
    for (const hash of hashes) {
      if (!HASH_RE.test(hash)) throw new EvidenceError(`checkResult: malformed evidence hash "${hash}"`);
      // A result may only rely on evidence that was actually recorded.
      if (store.evidenceByHash(hash).length === 0) {
        throw new EvidenceError(`checkResult: evidence ${hash} was never recorded`);
      }
    }
    return Object.freeze({
      check: input.check,
      status: input.status,
      // Reasons routinely quote log lines; redact them like any text (ADR-033).
      reason: reason === null ? null : redactor.redact(reason),
      evidence: Object.freeze(hashes),
    }) as CheckResult;
  };

  return { record, verify, listForAttempt, checkResult };
}
