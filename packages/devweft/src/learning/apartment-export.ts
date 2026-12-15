// Encrypted, checksummed backup export and proven restore for the flagship
// reference store (apartment-maintenance-mission task 2.4; DW-026, DW-023;
// design D6): the backup is proven by restoring it, not by copying a file.
// The export envelope carries a SHA-256 checksum over the ciphertext plus
// the record counts; encryption reuses the vault's AES-256-GCM + scrypt
// primitives (node:crypto only — no new dependency) through the vault port.
//
// Fail-closed contract (AM-07): the checksum is verified before any restore
// write and before decryption; a checksum, counts, passphrase, shape or
// malformed-export failure refuses the restore without creating or touching
// any target store, and the live store is never read for writing here. A
// restore only ever targets a fresh, isolated (absent or empty) store file.
import { createHash, timingSafeEqual } from 'node:crypto';
import { existsSync, mkdirSync, rmSync, statSync } from 'node:fs';
import { dirname } from 'node:path';
import { decryptWithPassphrase, encryptWithPassphrase } from '../vault/index.ts';
import {
  createApartmentReferenceService,
  type ApartmentReferenceService,
  type ApartmentStoreSnapshot,
  type ReferenceClock,
} from './apartment-reference.ts';
import { addExpense, type ExpensesOutcome } from './apartment-expenses.ts';
import { apartmentFixtureActors, type FixtureActor } from './apartment-fixtures.ts';

/** Export envelope kind marker; anything else is refused as malformed. */
export const APARTMENT_EXPORT_KIND = 'devweft-apartment-export' as const;

/** Supported export envelope version; anything else is refused as malformed. */
export const APARTMENT_EXPORT_VERSION = 1 as const;

/** Record counts carried in the envelope header and re-checked after decrypt. */
export interface ApartmentExportCounts {
  complaints: number;
  followUps: number;
  attachments: number;
  expenses: number;
  auditEntries: number;
}

/**
 * The encrypted export envelope: JSON with ciphertext (base64), its SHA-256
 * checksum and the plaintext record counts. No plaintext story data and no
 * passphrase are ever present in the envelope.
 */
export interface ApartmentExportEnvelope {
  kind: typeof APARTMENT_EXPORT_KIND;
  version: typeof APARTMENT_EXPORT_VERSION;
  exportedAt: string;
  checksum: string;
  counts: ApartmentExportCounts;
  ciphertext: string;
}

/** Verified restore result: integrity checked, counts matched, workflows ran. */
export interface ApartmentRestoreResult {
  integrity: 'ok';
  verified: true;
  counts: ApartmentExportCounts;
  targetDatabasePath: string;
}

const REFUSAL_DETAILS: Record<string, string> = {
  'passphrase-required': 'an export/restore passphrase is required',
  'exported-at-required': 'an export timestamp is required',
  'malformed-export': 'the export is not a well-formed apartment export envelope',
  'checksum-mismatch': 'export checksum mismatch; restore refused before any write',
  'counts-mismatch': 'export record counts do not match the decrypted payload; restore refused',
  'decrypt-failed': 'export could not be decrypted with the supplied passphrase',
  'payload-invalid': 'decrypted export payload is not a valid store snapshot; restore refused',
  'target-not-empty': 'restore target store is not empty; a fresh isolated store is required',
  'target-invalid': 'restore target database path is invalid',
};

/** Outcome of an export/restore operation: the value, or a fail-closed refusal. */
export type ApartmentExportOutcome<T> =
  | { ok: true; value: T }
  | { ok: false; reason: string; detail: string };

function refusal(reason: string): ApartmentExportOutcome<never> {
  return { ok: false, reason, detail: REFUSAL_DETAILS[reason] ?? reason };
}

function checksumOf(ciphertextBase64: string): string {
  return createHash('sha256').update(ciphertextBase64, 'utf8').digest('hex');
}

function countsOf(snapshot: ApartmentStoreSnapshot): ApartmentExportCounts {
  return {
    complaints: snapshot.complaints.length,
    followUps: snapshot.followUps.length,
    attachments: snapshot.attachments.length,
    expenses: snapshot.expenses.length,
    auditEntries: snapshot.auditEntries.length,
  };
}

/** Shape-check a value as a store snapshot; returns the typed snapshot or null. */
function asSnapshot(value: unknown): ApartmentStoreSnapshot | null {
  if (typeof value !== 'object' || value === null) return null;
  const raw = value as Record<string, unknown>;
  const complaints = raw['complaints'];
  const followUps = raw['followUps'];
  const attachments = raw['attachments'];
  const expenses = raw['expenses'];
  const auditEntries = raw['auditEntries'];
  if (!Array.isArray(complaints) || !Array.isArray(followUps) || !Array.isArray(attachments) || !Array.isArray(expenses) || !Array.isArray(auditEntries)) {
    return null;
  }
  const str = (v: unknown): string | undefined => (typeof v === 'string' ? v : undefined);
  const rows: ApartmentStoreSnapshot['complaints'] = [];
  for (const c of complaints as Array<Record<string, unknown>>) {
    if (typeof c !== 'object' || c === null) return null;
    const ref = str(c['ref']); const title = str(c['title']); const description = str(c['description']);
    const apartment = str(c['apartment']); const residentId = str(c['residentId']); const status = str(c['status']);
    const createdAt = str(c['createdAt']); const updatedAt = str(c['updatedAt']);
    if (!ref || !title || !description || !apartment || !residentId || !status || !createdAt || !updatedAt) return null;
    const row: ApartmentStoreSnapshot['complaints'][number] = {
      ref, title, description, apartment, residentId,
      status: status as ApartmentStoreSnapshot['complaints'][number]['status'],
      createdAt, updatedAt,
    };
    const technicianName = str(c['technicianName']);
    if (technicianName !== undefined) row.technicianName = technicianName;
    const technicianTrade = str(c['technicianTrade']);
    if (technicianTrade !== undefined) row.technicianTrade = technicianTrade;
    const scheduledFor = str(c['scheduledFor']);
    if (scheduledFor !== undefined) row.scheduledFor = scheduledFor;
    const followUpDeadline = str(c['followUpDeadline']);
    if (followUpDeadline !== undefined) row.followUpDeadline = followUpDeadline;
    const resolvedOutcome = str(c['resolvedOutcome']);
    if (resolvedOutcome !== undefined) row.resolvedOutcome = resolvedOutcome;
    const reopenReason = str(c['reopenReason']);
    if (reopenReason !== undefined) row.reopenReason = reopenReason;
    const idempotencyKey = str(c['idempotencyKey']);
    if (idempotencyKey !== undefined) row.idempotencyKey = idempotencyKey;
    rows.push(row);
  }
  const followUpRows: ApartmentStoreSnapshot['followUps'] = [];
  for (const f of followUps as Array<Record<string, unknown>>) {
    if (typeof f !== 'object' || f === null) return null;
    const complaintRef = str(f['complaintRef']); const at = str(f['at']); const note = str(f['note']); const actorId = str(f['actorId']);
    if (!complaintRef || !at || !note || !actorId) return null;
    followUpRows.push({ complaintRef, at, note, actorId });
  }
  const attachmentRows: ApartmentStoreSnapshot['attachments'] = [];
  for (const a of attachments as Array<Record<string, unknown>>) {
    if (typeof a !== 'object' || a === null) return null;
    const id = str(a['id']); const complaintRef = str(a['complaintRef']); const name = str(a['name']);
    const contentType = str(a['contentType']); const sizeBytes = a['sizeBytes']; const uploadedBy = str(a['uploadedBy']);
    if (!id || !complaintRef || !name || !contentType || !uploadedBy || typeof sizeBytes !== 'number' || !Number.isInteger(sizeBytes)) return null;
    attachmentRows.push({ id, complaintRef, name, contentType, sizeBytes, uploadedBy });
  }
  // Expenses are re-validated through the integer-minor-unit ledger rules:
  // a fractional or otherwise invalid row refuses the payload fail-closed.
  let expenseRows: ApartmentStoreSnapshot['expenses'] = [];
  for (const e of expenses as Array<Record<string, unknown>>) {
    if (typeof e !== 'object' || e === null) return null;
    const id = str(e['id']); const description = str(e['description']);
    const amountMinor = e['amountMinor']; const currency = str(e['currency']); const apartment = str(e['apartment']);
    if (!id || !description || !currency || !apartment || typeof amountMinor !== 'number') return null;
    const outcome: ExpensesOutcome<typeof expenseRows> = addExpense(expenseRows, { id, description, amountMinor, currency, apartment });
    if (!outcome.ok) return null;
    expenseRows = outcome.value;
  }
  const auditRows: ApartmentStoreSnapshot['auditEntries'] = [];
  for (const a of auditEntries as Array<Record<string, unknown>>) {
    if (typeof a !== 'object' || a === null) return null;
    const seq = a['seq']; const at = str(a['at']); const actorId = str(a['actorId']);
    const actorRole = str(a['actorRole']); const action = str(a['action']);
    if (typeof seq !== 'number' || !Number.isInteger(seq) || !at || !actorId || !actorRole || !action) return null;
    const entry: ApartmentStoreSnapshot['auditEntries'][number] = { seq, at, actorId, actorRole, action };
    const apartment = str(a['apartment']);
    if (apartment !== undefined) entry.apartment = apartment;
    const complaintRef = str(a['complaintRef']);
    if (complaintRef !== undefined) entry.complaintRef = complaintRef;
    const previousValue = str(a['previousValue']);
    if (previousValue !== undefined) entry.previousValue = previousValue;
    const newValue = str(a['newValue']);
    if (newValue !== undefined) entry.newValue = newValue;
    const reason = str(a['reason']);
    if (reason !== undefined) entry.reason = reason;
    auditRows.push(entry);
  }
  return { complaints: rows, followUps: followUpRows, attachments: attachmentRows, expenses: expenseRows, auditEntries: auditRows };
}

/** Create the encrypted, checksummed export envelope for a live reference service. */
export function createApartmentExport(input: {
  service: ApartmentReferenceService;
  passphrase: string;
  exportedAt: string;
}): ApartmentExportOutcome<ApartmentExportEnvelope> {
  if (!input.passphrase) return refusal('passphrase-required');
  if (!input.exportedAt || input.exportedAt.trim().length === 0) return refusal('exported-at-required');
  const snapshot = input.service.snapshotStore();
  const plaintext = JSON.stringify(snapshot);
  const ciphertext = encryptWithPassphrase(plaintext, input.passphrase).toString('base64');
  return {
    ok: true,
    value: {
      kind: APARTMENT_EXPORT_KIND,
      version: APARTMENT_EXPORT_VERSION,
      exportedAt: input.exportedAt,
      checksum: checksumOf(ciphertext),
      counts: countsOf(snapshot),
      ciphertext,
    },
  };
}

/** Serialise an export envelope to its portable text form. */
export function serializeApartmentExport(envelope: ApartmentExportEnvelope): string {
  return JSON.stringify(envelope);
}

/** Parse and shape-check export text; refuses anything malformed fail-closed. */
export function parseApartmentExport(exportText: string): ApartmentExportOutcome<ApartmentExportEnvelope> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(exportText);
  } catch {
    return refusal('malformed-export');
  }
  if (typeof parsed !== 'object' || parsed === null) return refusal('malformed-export');
  const raw = parsed as Record<string, unknown>;
  const kind = raw['kind'];
  const version = raw['version'];
  const exportedAt = raw['exportedAt'];
  const checksum = raw['checksum'];
  const counts = raw['counts'];
  const ciphertext = raw['ciphertext'];
  if (
    kind !== APARTMENT_EXPORT_KIND ||
    version !== APARTMENT_EXPORT_VERSION ||
    typeof exportedAt !== 'string' || exportedAt.length === 0 ||
    typeof checksum !== 'string' || !/^[0-9a-f]{64}$/.test(checksum) ||
    typeof ciphertext !== 'string' || ciphertext.length === 0 ||
    typeof counts !== 'object' || counts === null
  ) {
    return refusal('malformed-export');
  }
  const c = counts as Record<string, unknown>;
  for (const key of ['complaints', 'followUps', 'attachments', 'expenses', 'auditEntries'] as const) {
    if (typeof c[key] !== 'number' || !Number.isInteger(c[key]) || (c[key] as number) < 0) {
      return refusal('malformed-export');
    }
  }
  return {
    ok: true,
    value: {
      kind: APARTMENT_EXPORT_KIND,
      version: APARTMENT_EXPORT_VERSION,
      exportedAt,
      checksum,
      counts: {
        complaints: c['complaints'] as number,
        followUps: c['followUps'] as number,
        attachments: c['attachments'] as number,
        expenses: c['expenses'] as number,
        auditEntries: c['auditEntries'] as number,
      },
      ciphertext,
    },
  };
}

export interface RestoreApartmentExportInput {
  exportText: string;
  passphrase: string;
  /** Fresh isolated store file to restore into; must be absent or empty. */
  targetDatabasePath: string;
  /** Actor directory for the restored service; defaults to the fixture directory. */
  actors?: readonly FixtureActor[];
  /** Clock for the restored service; required for deterministic workflow checks. */
  clock?: ReferenceClock;
}

/**
 * Restore an encrypted export into a fresh isolated store (AM-07).
 *
 * Order is the security contract: shape-check the envelope, verify the
 * SHA-256 checksum over the ciphertext, decrypt, re-check the record
 * counts, validate the payload shape and only then write — into a target
 * that did not exist (or was an empty file). Any refusal happens before
 * any write, so a corrupt export never creates or touches a store, and
 * the live store is never mutated by a restore.
 */
export function restoreApartmentExport(input: RestoreApartmentExportInput): ApartmentExportOutcome<ApartmentRestoreResult> {
  if (!input.passphrase) return refusal('passphrase-required');
  if (!input.targetDatabasePath || input.targetDatabasePath.trim().length === 0) return refusal('target-invalid');
  // A directory can never be a restore target; refuse before any parsing work.
  if (existsSync(input.targetDatabasePath) && statSync(input.targetDatabasePath).isDirectory()) {
    return refusal('target-not-empty');
  }

  const parsed = parseApartmentExport(input.exportText);
  if (!parsed.ok) return parsed;
  const envelope = parsed.value;

  // 1. Checksum verified before decryption and before any restore write.
  const expected = Buffer.from(envelope.checksum, 'hex');
  const actual = Buffer.from(checksumOf(envelope.ciphertext), 'hex');
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
    return refusal('checksum-mismatch');
  }

  // 2. Decrypt (GCM authentication also refuses a wrong passphrase).
  let plaintext: string;
  try {
    plaintext = decryptWithPassphrase(Buffer.from(envelope.ciphertext, 'base64'), input.passphrase);
  } catch {
    return refusal('decrypt-failed');
  }

  // 3. Payload shape and record counts re-checked against the envelope.
  let payload: unknown;
  try {
    payload = JSON.parse(plaintext);
  } catch {
    return refusal('payload-invalid');
  }
  const snapshot = asSnapshot(payload);
  if (!snapshot) return refusal('payload-invalid');
  const counts = countsOf(snapshot);
  const header = envelope.counts;
  if (
    counts.complaints !== header.complaints ||
    counts.followUps !== header.followUps ||
    counts.attachments !== header.attachments ||
    counts.expenses !== header.expenses ||
    counts.auditEntries !== header.auditEntries
  ) {
    return refusal('counts-mismatch');
  }

  // 4. Fresh-target check, then write only into the isolated store.
  if (existsSync(input.targetDatabasePath) && statSync(input.targetDatabasePath).size > 0) {
    return refusal('target-not-empty');
  }
  const targetDir = dirname(input.targetDatabasePath);
  mkdirSync(targetDir, { recursive: true });
  const clock: ReferenceClock = input.clock ?? { now: () => new Date().toISOString(), advanceMs: () => undefined };
  const service = createApartmentReferenceService({
    actors: input.actors ?? apartmentFixtureActors(),
    clock,
    databasePath: input.targetDatabasePath,
  });
  try {
    service.restoreStoreSnapshot(snapshot);
    // Integrity re-check: the restored store snapshots back identically.
    const restored = service.snapshotStore();
    const restoredCounts = countsOf(restored);
    if (
      restoredCounts.complaints !== header.complaints ||
      restoredCounts.followUps !== header.followUps ||
      restoredCounts.attachments !== header.attachments ||
      restoredCounts.expenses !== header.expenses ||
      restoredCounts.auditEntries !== header.auditEntries ||
      JSON.stringify(restored) !== JSON.stringify(snapshot)
    ) {
      service.close();
      // A failed integrity re-check must not leave a half-restored store.
      rmSync(input.targetDatabasePath, { force: true });
      rmSync(`${input.targetDatabasePath}-wal`, { force: true });
      rmSync(`${input.targetDatabasePath}-shm`, { force: true });
      return refusal('payload-invalid');
    }
  } catch {
    service.close();
    rmSync(input.targetDatabasePath, { force: true });
    rmSync(`${input.targetDatabasePath}-wal`, { force: true });
    rmSync(`${input.targetDatabasePath}-shm`, { force: true });
    return refusal('payload-invalid');
  }
  service.close();
  return {
    ok: true,
    value: { integrity: 'ok', verified: true, counts: header, targetDatabasePath: input.targetDatabasePath },
  };
}
