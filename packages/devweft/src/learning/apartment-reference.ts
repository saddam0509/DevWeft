// Reference solution core (apartment-maintenance-mission task 2.2; DW-026,
// DW-022; design D2/D3/D5): the local-first reference server's domain layer —
// a loopback-only HTTP adapter over a service that enforces resident /
// manager / committee roles server-side, a six-state complaint lifecycle
// with explicit cancelled/reopened transitions, follow-up deadlines kept
// separate from status, manager-recorded technicians (no technician account)
// and an append-only audit log in SQLite (node:sqlite, the existing store
// technology; ADR-017). Every role decision resolves the caller's id against
// the server-held directory and fails closed: unknown callers are refused,
// a caller-supplied role can never widen access, and denied access is itself
// audited without leaking the protected resource (AM-02). All timestamps and
// overdue/no-show surfacing read an injected synthetic clock, so AM-01/02/04
// and AM-09 (transition) are deterministic offline. Expenses reuse the 2.3
// integer-minor-unit module; this layer adds only the server-side denial the
// 2.3 note deferred here. No new dependencies, no network beyond loopback.
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import type { AddressInfo } from 'node:net';
import type { FixtureActor, FixtureExpense } from './apartment-fixtures.ts';
import {
  addExpense,
  buildCommitteeMonthSummary,
  type CommitteeMonthSummary,
  type ExpensesOutcome,
} from './apartment-expenses.ts';

/** Complaint lifecycle states (design D3): six main states plus explicit cancelled/reopened. */
export const COMPLAINT_STATUSES = [
  'submitted',
  'acknowledged',
  'assigned',
  'in-progress',
  'resolved',
  'closed',
  'cancelled',
  'reopened',
] as const;
export type ComplaintStatus = (typeof COMPLAINT_STATUSES)[number];

/** Explicit transition graph (D3): anything not listed here is refused (AM-09). */
const ALLOWED_TRANSITIONS: Readonly<Record<ComplaintStatus, readonly ComplaintStatus[]>> = {
  submitted: ['acknowledged', 'cancelled'],
  acknowledged: ['assigned', 'cancelled'],
  assigned: ['in-progress', 'cancelled'],
  'in-progress': ['resolved', 'cancelled'],
  resolved: ['closed', 'reopened'],
  closed: [],
  cancelled: [],
  reopened: ['acknowledged', 'assigned', 'cancelled'],
};

/** Caller claim presented to the service; only `id` is trusted, role comes from the server directory. */
export interface ReferenceCaller {
  id: string;
  name?: string;
  role?: string;
  apartment?: string;
}

type ResolvedActor = FixtureActor;

const REFUSAL_DETAILS: Record<string, string> = {
  'unknown-actor': 'caller is not in the server actor directory',
  forbidden: 'the caller role is not permitted for this operation or resource',
  'not-found': 'complaint not found',
  'illegal-transition': 'transition is not allowed from the current status',
  'technician-required': 'assignment requires a manager-recorded technician',
  'schedule-required': 'assignment requires a scheduled visit time',
  'reason-required': 'reopening requires a reason',
  'title-required': 'a complaint title is required',
  'description-required': 'a complaint description is required',
  'apartment-required': 'a complaint apartment is required',
  'attachment-invalid': 'attachment has an invalid name or size',
  'attachment-type-not-allowed':
    'attachment type is not allowed; upload a photo (JPEG/PNG) or PDF instead',
  'followup-note-required': 'a follow-up note is required',
  'expense-invalid': 'expense refused by the integer-minor-unit ledger rules',
};

/** Closed refusal reasons for the reference service. */
export type ReferenceRefusalReason = keyof typeof REFUSAL_DETAILS | 'forbidden' | 'not-found';

/**
 * Attachment upload policy (AM-09): evidence attachments are photos
 * (JPEG/PNG) and PDF documents only, and only with a
 * matching allowed filename extension, so an executable cannot be smuggled
 * in under an allowed content type.
 */
export const ALLOWED_ATTACHMENT_CONTENT_TYPES = [
  'image/jpeg',
  'image/png',
  'application/pdf',
] as const;

export type AllowedAttachmentContentType = (typeof ALLOWED_ATTACHMENT_CONTENT_TYPES)[number];

const ALLOWED_ATTACHMENT_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.pdf']);

/** Maximum attachment size in bytes (10 MiB); larger evidence is refused (AM-09 size rule). */
export const MAX_ATTACHMENT_SIZE_BYTES = 10 * 1024 * 1024;

function hasAllowedAttachmentExtension(name: string): boolean {
  const dot = name.lastIndexOf('.');
  if (dot < 0) return false;
  return ALLOWED_ATTACHMENT_EXTENSIONS.has(name.slice(dot).toLowerCase());
}

/** Outcome of a service operation: the value, or a fail-closed refusal. */
export type ReferenceOutcome<T> =
  | { ok: true; value: T }
  | { ok: false; reason: string; detail: string; allowedNextStatuses?: ComplaintStatus[] };

function refusal(
  reason: string,
  detail?: string,
  allowedNextStatuses?: ComplaintStatus[],
): ReferenceOutcome<never> {
  const base = { ok: false as const, reason, detail: detail ?? REFUSAL_DETAILS[reason] ?? reason };
  return allowedNextStatuses ? { ...base, allowedNextStatuses } : base;
}

/** A complaint as stored and returned by the reference service. */
export interface ComplaintRecord {
  ref: string;
  title: string;
  description: string;
  apartment: string;
  residentId: string;
  status: ComplaintStatus;
  createdAt: string;
  updatedAt: string;
  /** Client-supplied idempotency key, returned for a deduplicated retry (AM-06). */
  idempotencyKey?: string;
  technician?: { name: string; trade: string };
  scheduledFor?: string;
  /** Follow-up deadline, stored apart from status (D3): passing it never rewrites status. */
  followUpDeadline?: string;
  /** Derived at read time from the (synthetic) clock — never a stored status. */
  isOverdue: boolean;
  isNoShow: boolean;
  resolvedOutcome?: string;
  reopenReason?: string;
  followUps: { at: string; note: string; actorId: string }[];
}

/** An attachment owned by a complaint; served only to owner/manager/committee. */
export interface AttachmentRecord {
  id: string;
  complaintRef: string;
  name: string;
  contentType: string;
  sizeBytes: number;
  uploadedBy: string;
}

/** One append-only audit entry (D3): actor, role, previous/new values, timestamp. */
export interface AuditEntry {
  seq: number;
  at: string;
  actorId: string;
  actorRole: string;
  apartment?: string;
  action: string;
  complaintRef?: string;
  previousValue?: string;
  newValue?: string;
  reason?: string;
}

/** Injected clock: `now()` is the only time source the service reads. */
export interface ReferenceClock {
  now(): string;
  advanceMs(ms: number): void;
}

/** Deterministic synthetic clock for tests and the acceptance suite (AM-01..04). */
export function createSyntheticClock(startIso: string): ReferenceClock & { nowMs(): number } {
  let ms = Date.parse(startIso);
  if (!Number.isFinite(ms)) throw new Error(`invalid synthetic clock start: ${startIso}`);
  return {
    now: () => new Date(ms).toISOString(),
    nowMs: () => ms,
    advanceMs(delta: number) {
      ms += delta;
    },
  };
}

/** Wall clock for a real local run; tests always inject the synthetic clock instead. */
export function createSystemClock(): ReferenceClock {
  return { now: () => new Date().toISOString(), advanceMs: () => undefined };
}

export interface ApartmentReferenceOptions {
  /** Server-held actor directory (fixture directory in tests). */
  actors: readonly FixtureActor[];
  clock: ReferenceClock;
  /** SQLite file path; defaults to an in-memory database. */
  databasePath?: string;
}

export interface SubmitComplaintInput {
  title: string;
  description: string;
  apartment: string;
  /**
   * Idempotency key for one submission attempt (AM-06): a retry by the same
   * resident under the same key returns the original complaint and creates
   * no duplicate. Omitted keys keep the original one-complaint-per-call
   * behaviour.
   */
  idempotencyKey?: string;
}

export interface TransitionInput {
  to: ComplaintStatus;
  technician?: { name: string; trade: string } | undefined;
  scheduledFor?: string | undefined;
  reason?: string | undefined;
  outcome?: string | undefined;
  note?: string | undefined;
}

/**
 * Complete store snapshot for the encrypted backup/restore proof (task 2.4,
 * design D6): every stored row, in stable order, with the append-only audit
 * sequence preserved. Snapshot rows are the storage shape, not API records —
 * derived fields (overdue/no-show) are recomputed from the injected clock.
 */
export interface ApartmentStoreSnapshot {
  complaints: Array<{
    ref: string;
    title: string;
    description: string;
    apartment: string;
    residentId: string;
    status: ComplaintStatus;
    createdAt: string;
    updatedAt: string;
    technicianName?: string;
    technicianTrade?: string;
    scheduledFor?: string;
    followUpDeadline?: string;
    resolvedOutcome?: string;
    reopenReason?: string;
    idempotencyKey?: string;
  }>;
  followUps: Array<{ complaintRef: string; at: string; note: string; actorId: string }>;
  attachments: Array<{
    id: string;
    complaintRef: string;
    name: string;
    contentType: string;
    sizeBytes: number;
    uploadedBy: string;
  }>;
  expenses: FixtureExpense[];
  auditEntries: AuditEntry[];
}

export interface ApartmentReferenceService {
  /** Read the complete store snapshot (stable order; audit sequence preserved). */
  snapshotStore(): ApartmentStoreSnapshot;
  /**
   * Load a snapshot into this (empty) store. Refuses — by throwing before any
   * write — when the store already holds rows, so a restore can never merge
   * into or overwrite a live store (task 2.4 / D6).
   */
  restoreStoreSnapshot(snapshot: ApartmentStoreSnapshot): void;
  submitComplaint(caller: ReferenceCaller, input: SubmitComplaintInput): ReferenceOutcome<ComplaintRecord>;
  listComplaints(caller: ReferenceCaller): ReferenceOutcome<ComplaintRecord[]>;
  getComplaint(caller: ReferenceCaller, ref: string): ReferenceOutcome<ComplaintRecord>;
  transitionComplaint(caller: ReferenceCaller, ref: string, input: TransitionInput): ReferenceOutcome<ComplaintRecord>;
  recordFollowUp(
    caller: ReferenceCaller,
    ref: string,
    input: { at: string; note: string },
  ): ReferenceOutcome<ComplaintRecord>;
  addAttachment(
    caller: ReferenceCaller,
    ref: string,
    input: { name: string; contentType: string; sizeBytes: number },
  ): ReferenceOutcome<AttachmentRecord>;
  getAttachment(caller: ReferenceCaller, attachmentId: string): ReferenceOutcome<AttachmentRecord>;
  recordExpense(caller: ReferenceCaller, expense: FixtureExpense): ReferenceOutcome<FixtureExpense[]>;
  committeeMonthSummary(caller: ReferenceCaller, month: string): ReferenceOutcome<CommitteeMonthSummary>;
  listAudit(caller: ReferenceCaller, complaintRef?: string): ReferenceOutcome<AuditEntry[]>;
  close(): void;
}

interface ComplaintRow {
  ref: string;
  title: string;
  description: string;
  apartment: string;
  resident_id: string;
  status: ComplaintStatus;
  created_at: string;
  updated_at: string;
  technician_name: string | null;
  technician_trade: string | null;
  scheduled_for: string | null;
  follow_up_deadline: string | null;
  resolved_outcome: string | null;
  reopen_reason: string | null;
  // Absent on pre-AM-06 databases (column added by the idempotent migration).
  idempotency_key?: string | null;
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS complaints (
  ref TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  apartment TEXT NOT NULL,
  resident_id TEXT NOT NULL,
  status TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  technician_name TEXT,
  technician_trade TEXT,
  scheduled_for TEXT,
  follow_up_deadline TEXT,
  resolved_outcome TEXT,
  reopen_reason TEXT,
  idempotency_key TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS complaints_resident_idempotency
  ON complaints (resident_id, idempotency_key) WHERE idempotency_key IS NOT NULL;
CREATE TABLE IF NOT EXISTS complaint_follow_ups (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  complaint_ref TEXT NOT NULL,
  at TEXT NOT NULL,
  note TEXT NOT NULL,
  actor_id TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS attachments (
  id TEXT PRIMARY KEY,
  complaint_ref TEXT NOT NULL,
  name TEXT NOT NULL,
  content_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  uploaded_by TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS expenses (
  id TEXT PRIMARY KEY,
  description TEXT NOT NULL,
  amount_minor INTEGER NOT NULL,
  currency TEXT NOT NULL,
  apartment TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS audit_log (
  seq INTEGER PRIMARY KEY AUTOINCREMENT,
  at TEXT NOT NULL,
  actor_id TEXT NOT NULL,
  actor_role TEXT NOT NULL,
  apartment TEXT,
  action TEXT NOT NULL,
  complaint_ref TEXT,
  previous_value TEXT,
  new_value TEXT,
  reason TEXT
);
CREATE TRIGGER IF NOT EXISTS audit_log_no_update
BEFORE UPDATE ON audit_log
BEGIN SELECT RAISE(ABORT, 'audit_log is append-only'); END;
CREATE TRIGGER IF NOT EXISTS audit_log_no_delete
BEFORE DELETE ON audit_log
BEGIN SELECT RAISE(ABORT, 'audit_log is append-only'); END;
`;

/** Create the reference service over SQLite (in-memory by default). */
export function createApartmentReferenceService(
  options: ApartmentReferenceOptions,
): ApartmentReferenceService {
  const db = new DatabaseSync(options.databasePath ?? ':memory:', { timeout: 5000 });
  db.exec(SCHEMA);
  // Forward-only, idempotent column migration for stores created before the
  // AM-06 idempotency key existed; the unique partial index in SCHEMA then
  // enforces one complaint per (resident, key).
  const complaintColumns = db.prepare('PRAGMA table_info(complaints)').all() as unknown as Array<{ name: string }>;
  if (!complaintColumns.some((c) => c.name === 'idempotency_key')) {
    db.exec('ALTER TABLE complaints ADD COLUMN idempotency_key TEXT');
  }
  const directory = new Map(options.actors.map((a) => [a.id, a]));
  const clock = options.clock;
  let expenseLedger: FixtureExpense[] = (
    db.prepare('SELECT id, description, amount_minor, currency, apartment FROM expenses ORDER BY id').all() as unknown as Array<{
      id: string; description: string; amount_minor: number; currency: string; apartment: string;
    }>
  ).map((r) => ({ id: r.id, description: r.description, amountMinor: r.amount_minor, currency: r.currency, apartment: r.apartment }));
  const maxSeq = (prefix: string, table: string, column: string): number => {
    const row = db.prepare(`SELECT count(*) AS n FROM ${table}`).get() as { n: number } | undefined;
    void prefix; void column;
    return Number(row?.n ?? 0);
  };
  let complaintSeq = maxSeq('APT', 'complaints', 'ref');
  let attachmentSeq = maxSeq('ATT', 'attachments', 'id');

  function resolveActor(caller: ReferenceCaller): ResolvedActor | null {
    return directory.get(caller.id) ?? null;
  }

  function audit(
    actor: ResolvedActor,
    action: string,
    fields: {
      apartment?: string | undefined;
      complaintRef?: string | undefined;
      previousValue?: string | undefined;
      newValue?: string | undefined;
      reason?: string | undefined;
    } = {},
  ): void {
    db.prepare(
      `INSERT INTO audit_log (at, actor_id, actor_role, apartment, action, complaint_ref, previous_value, new_value, reason)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      clock.now(),
      actor.id,
      actor.role,
      fields.apartment ?? actor.apartment ?? null,
      action,
      fields.complaintRef ?? null,
      fields.previousValue ?? null,
      fields.newValue ?? null,
      fields.reason ?? null,
    );
  }

  function denyAccess(actor: ResolvedActor, complaintRef?: string, apartment?: string): ReferenceOutcome<never> {
    audit(actor, 'access-denied', { complaintRef, apartment });
    return refusal('forbidden');
  }

  function canReadComplaint(actor: ResolvedActor, row: ComplaintRow): boolean {
    if (actor.role === 'manager' || actor.role === 'committee') return true;
    return actor.role === 'resident' && actor.apartment === row.apartment;
  }

  function toRecord(row: ComplaintRow): ComplaintRecord {
    const followUps = db
      .prepare('SELECT at, note, actor_id FROM complaint_follow_ups WHERE complaint_ref = ? ORDER BY id')
      .all(row.ref)
      .map((r) => {
        const f = r as { at: string; note: string; actor_id: string };
        return { at: f.at, note: f.note, actorId: f.actor_id };
      });
    const nowMs = Date.parse(clock.now());
    const deadlineMs = row.follow_up_deadline ? Date.parse(row.follow_up_deadline) : Number.NaN;
    const visitDone = row.status === 'resolved' || row.status === 'closed' || row.status === 'in-progress';
    const isOverdue = Number.isFinite(deadlineMs) && !visitDone && nowMs > deadlineMs;
    const record: ComplaintRecord = {
      ref: row.ref,
      title: row.title,
      description: row.description,
      apartment: row.apartment,
      residentId: row.resident_id,
      status: row.status,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      isOverdue,
      isNoShow: isOverdue && row.status === 'assigned',
      followUps,
    };
    if (row.technician_name) record.technician = { name: row.technician_name, trade: row.technician_trade ?? '' };
    if (row.scheduled_for) record.scheduledFor = row.scheduled_for;
    if (row.follow_up_deadline) record.followUpDeadline = row.follow_up_deadline;
    if (row.resolved_outcome) record.resolvedOutcome = row.resolved_outcome;
    if (row.reopen_reason) record.reopenReason = row.reopen_reason;
    if (row.idempotency_key) record.idempotencyKey = row.idempotency_key;
    return record;
  }

  function loadComplaint(ref: string): ComplaintRow | null {
    const row = db.prepare('SELECT * FROM complaints WHERE ref = ?').get(ref);
    return (row as ComplaintRow | undefined) ?? null;
  }

  function submitComplaint(caller: ReferenceCaller, input: SubmitComplaintInput): ReferenceOutcome<ComplaintRecord> {
    const actor = resolveActor(caller);
    if (!actor) return refusal('unknown-actor');
    if (actor.role !== 'resident') return denyAccess(actor);
    if (input.title.trim().length === 0) return refusal('title-required');
    if (input.description.trim().length === 0) return refusal('description-required');
    if (input.apartment.trim().length === 0) return refusal('apartment-required');
    // AM-06 idempotency: a keyed retry by the same resident returns the
    // original complaint (audited) instead of creating a duplicate row.
    const idempotencyKey =
      typeof input.idempotencyKey === 'string' && input.idempotencyKey.trim().length > 0
        ? input.idempotencyKey.trim()
        : null;
    if (idempotencyKey !== null) {
      const existing = db
        .prepare('SELECT ref FROM complaints WHERE resident_id = ? AND idempotency_key = ?')
        .get(actor.id, idempotencyKey) as { ref: string } | undefined;
      if (existing) {
        audit(actor, 'complaint-submission-deduplicated', {
          complaintRef: existing.ref,
          apartment: input.apartment.trim(),
          newValue: 'submitted',
          reason: 'duplicate submission under idempotency key; original complaint returned',
        });
        return { ok: true, value: toRecord(loadComplaint(existing.ref)!) };
      }
    }
    const ref = `APT-${String(++complaintSeq).padStart(4, '0')}`;
    const now = clock.now();
    db.prepare(
      `INSERT INTO complaints (ref, title, description, apartment, resident_id, status, created_at, updated_at, idempotency_key)
       VALUES (?, ?, ?, ?, ?, 'submitted', ?, ?, ?)`,
    ).run(ref, input.title.trim(), input.description.trim(), input.apartment.trim(), actor.id, now, now, idempotencyKey);
    audit(actor, 'complaint-submitted', {
      complaintRef: ref,
      apartment: input.apartment.trim(),
      newValue: 'submitted',
    });
    return { ok: true, value: toRecord(loadComplaint(ref)!) };
  }

  function listComplaints(caller: ReferenceCaller): ReferenceOutcome<ComplaintRecord[]> {
    const actor = resolveActor(caller);
    if (!actor) return refusal('unknown-actor');
    let rows = db.prepare('SELECT * FROM complaints ORDER BY ref').all() as unknown as ComplaintRow[];
    if (actor.role === 'resident') {
      rows = rows.filter((r) => r.apartment === actor.apartment);
    }
    return { ok: true, value: rows.map(toRecord) };
  }

  function getComplaint(caller: ReferenceCaller, ref: string): ReferenceOutcome<ComplaintRecord> {
    const actor = resolveActor(caller);
    if (!actor) return refusal('unknown-actor');
    const row = loadComplaint(ref);
    if (!row) return refusal('not-found');
    if (!canReadComplaint(actor, row)) return denyAccess(actor, ref, row.apartment);
    return { ok: true, value: toRecord(row) };
  }

  function transitionComplaint(
    caller: ReferenceCaller,
    ref: string,
    input: TransitionInput,
  ): ReferenceOutcome<ComplaintRecord> {
    const actor = resolveActor(caller);
    if (!actor) return refusal('unknown-actor');
    const row = loadComplaint(ref);
    if (!row) return refusal('not-found');
    const allowed = ALLOWED_TRANSITIONS[row.status];
    if (!allowed.includes(input.to)) {
      // Feedback explains the allowed next states; nothing changes (AM-09).
      return refusal('illegal-transition', undefined, [...allowed]);
    }
    // Role per transition (server-side, fail-closed): lifecycle progression is
    // the manager's; reopening is the owning resident's; cancelling is either.
    if (input.to === 'reopened') {
      if (actor.role !== 'resident' || actor.apartment !== row.apartment) {
        return denyAccess(actor, ref, row.apartment);
      }
      if (!input.reason || input.reason.trim().length === 0) return refusal('reason-required');
    } else if (input.to === 'cancelled') {
      const ownResident = actor.role === 'resident' && actor.apartment === row.apartment;
      if (actor.role !== 'manager' && !ownResident) return denyAccess(actor, ref, row.apartment);
    } else if (actor.role !== 'manager') {
      return denyAccess(actor, ref, row.apartment);
    }
    if (input.to === 'assigned') {
      if (!input.technician || input.technician.name.trim().length === 0) return refusal('technician-required');
      if (!input.scheduledFor || input.scheduledFor.trim().length === 0) return refusal('schedule-required');
    }
    const now = clock.now();
    const updates: string[] = ['status = ?', 'updated_at = ?'];
    const params: (string | null)[] = [input.to, now];
    if (input.to === 'assigned') {
      updates.push('technician_name = ?', 'technician_trade = ?', 'scheduled_for = ?', 'follow_up_deadline = ?');
      params.push(input.technician!.name.trim(), input.technician!.trade.trim(), input.scheduledFor!, input.scheduledFor!);
    }
    if (input.to === 'resolved' && input.outcome) {
      updates.push('resolved_outcome = ?');
      params.push(input.outcome);
    }
    if (input.to === 'reopened') {
      updates.push('reopen_reason = ?');
      params.push(input.reason!.trim());
    }
    params.push(ref);
    db.prepare(`UPDATE complaints SET ${updates.join(', ')} WHERE ref = ?`).run(...params);
    audit(actor, input.to === 'reopened' ? 'complaint-reopened' : 'status-changed', {
      complaintRef: ref,
      apartment: row.apartment,
      previousValue: row.status,
      newValue: input.to,
      reason: input.reason?.trim() || input.outcome || input.note,
    });
    return { ok: true, value: toRecord(loadComplaint(ref)!) };
  }

  function recordFollowUp(
    caller: ReferenceCaller,
    ref: string,
    input: { at: string; note: string },
  ): ReferenceOutcome<ComplaintRecord> {
    const actor = resolveActor(caller);
    if (!actor) return refusal('unknown-actor');
    const row = loadComplaint(ref);
    if (!row) return refusal('not-found');
    if (actor.role !== 'manager') return denyAccess(actor, ref, row.apartment);
    if (input.note.trim().length === 0) return refusal('followup-note-required');
    db.prepare('INSERT INTO complaint_follow_ups (complaint_ref, at, note, actor_id) VALUES (?, ?, ?, ?)').run(
      ref,
      input.at,
      input.note.trim(),
      actor.id,
    );
    audit(actor, 'follow-up-recorded', { complaintRef: ref, apartment: row.apartment, reason: input.note.trim() });
    return { ok: true, value: toRecord(row) };
  }

  function addAttachment(
    caller: ReferenceCaller,
    ref: string,
    input: { name: string; contentType: string; sizeBytes: number },
  ): ReferenceOutcome<AttachmentRecord> {
    const actor = resolveActor(caller);
    if (!actor) return refusal('unknown-actor');
    const row = loadComplaint(ref);
    if (!row) return refusal('not-found');
    if (!canReadComplaint(actor, row)) return denyAccess(actor, ref, row.apartment);
    if (input.name.trim().length === 0 || !Number.isInteger(input.sizeBytes) || input.sizeBytes < 0 || input.sizeBytes > MAX_ATTACHMENT_SIZE_BYTES) {
      return refusal('attachment-invalid');
    }
    // AM-09 type rule (server-side, fail-closed): only photo/PDF evidence
    // content types with a matching allowed extension are stored; an
    // executable or web-page upload is refused with feedback, no row written.
    const contentType = input.contentType.trim().toLowerCase();
    if (
      !(ALLOWED_ATTACHMENT_CONTENT_TYPES as readonly string[]).includes(contentType) ||
      !hasAllowedAttachmentExtension(input.name.trim())
    ) {
      return refusal('attachment-type-not-allowed');
    }
    const id = `ATT-${String(++attachmentSeq).padStart(4, '0')}`;
    db.prepare('INSERT INTO attachments (id, complaint_ref, name, content_type, size_bytes, uploaded_by) VALUES (?, ?, ?, ?, ?, ?)').run(
      id,
      ref,
      input.name.trim(),
      input.contentType,
      input.sizeBytes,
      actor.id,
    );
    audit(actor, 'attachment-added', { complaintRef: ref, apartment: row.apartment, newValue: id });
    return {
      ok: true,
      value: { id, complaintRef: ref, name: input.name.trim(), contentType: input.contentType, sizeBytes: input.sizeBytes, uploadedBy: actor.id },
    };
  }

  function getAttachment(caller: ReferenceCaller, attachmentId: string): ReferenceOutcome<AttachmentRecord> {
    const actor = resolveActor(caller);
    if (!actor) return refusal('unknown-actor');
    const raw = db.prepare('SELECT * FROM attachments WHERE id = ?').get(attachmentId) as
      | { id: string; complaint_ref: string; name: string; content_type: string; size_bytes: number; uploaded_by: string }
      | undefined;
    if (!raw) return refusal('not-found');
    const row = loadComplaint(raw.complaint_ref);
    if (!row || !canReadComplaint(actor, row)) return denyAccess(actor, raw.complaint_ref, row?.apartment);
    return {
      ok: true,
      value: {
        id: raw.id,
        complaintRef: raw.complaint_ref,
        name: raw.name,
        contentType: raw.content_type,
        sizeBytes: raw.size_bytes,
        uploadedBy: raw.uploaded_by,
      },
    };
  }

  function recordExpense(caller: ReferenceCaller, expense: FixtureExpense): ReferenceOutcome<FixtureExpense[]> {
    const actor = resolveActor(caller);
    if (!actor) return refusal('unknown-actor');
    // Server-side role denial deferred from 2.3: only the manager records expenses.
    if (actor.role !== 'manager') return denyAccess(actor);
    const outcome: ExpensesOutcome<FixtureExpense[]> = addExpense(expenseLedger, expense);
    if (!outcome.ok) return refusal('expense-invalid', outcome.detail);
    expenseLedger = outcome.value;
    db.prepare('INSERT INTO expenses (id, description, amount_minor, currency, apartment) VALUES (?, ?, ?, ?, ?)').run(
      expense.id,
      expense.description,
      expense.amountMinor,
      expense.currency,
      expense.apartment,
    );
    audit(actor, 'expense-recorded', { newValue: expense.id, reason: `${expense.amountMinor} ${expense.currency}` });
    return { ok: true, value: [...expenseLedger] };
  }

  function committeeMonthSummary(caller: ReferenceCaller, month: string): ReferenceOutcome<CommitteeMonthSummary> {
    const actor = resolveActor(caller);
    if (!actor) return refusal('unknown-actor');
    if (actor.role !== 'committee' && actor.role !== 'manager') return denyAccess(actor);
    return { ok: true, value: buildCommitteeMonthSummary(expenseLedger, month) };
  }

  function listAudit(caller: ReferenceCaller, complaintRef?: string): ReferenceOutcome<AuditEntry[]> {
    const actor = resolveActor(caller);
    if (!actor) return refusal('unknown-actor');
    if (actor.role !== 'committee' && actor.role !== 'manager') return denyAccess(actor);
    const rows = (
      complaintRef
        ? db.prepare('SELECT * FROM audit_log WHERE complaint_ref = ? ORDER BY seq').all(complaintRef)
        : db.prepare('SELECT * FROM audit_log ORDER BY seq').all()
    ) as unknown as Array<Record<string, string | number | null>>;
    return {
      ok: true,
      value: rows.map((r) => {
        const entry: AuditEntry = {
          seq: Number(r['seq']),
          at: String(r['at']),
          actorId: String(r['actor_id']),
          actorRole: String(r['actor_role']),
          action: String(r['action']),
        };
        if (r['apartment']) entry.apartment = String(r['apartment']);
        if (r['complaint_ref']) entry.complaintRef = String(r['complaint_ref']);
        if (r['previous_value']) entry.previousValue = String(r['previous_value']);
        if (r['new_value']) entry.newValue = String(r['new_value']);
        if (r['reason']) entry.reason = String(r['reason']);
        return entry;
      }),
    };
  }

  function snapshotStore(): ApartmentStoreSnapshot {
    const complaints = (
      db.prepare('SELECT * FROM complaints ORDER BY ref').all() as unknown as ComplaintRow[]
    ).map((row) => {
      const entry: ApartmentStoreSnapshot['complaints'][number] = {
        ref: row.ref,
        title: row.title,
        description: row.description,
        apartment: row.apartment,
        residentId: row.resident_id,
        status: row.status,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      };
      if (row.technician_name !== null) entry.technicianName = row.technician_name;
      if (row.technician_trade !== null) entry.technicianTrade = row.technician_trade;
      if (row.scheduled_for !== null) entry.scheduledFor = row.scheduled_for;
      if (row.follow_up_deadline !== null) entry.followUpDeadline = row.follow_up_deadline;
      if (row.resolved_outcome !== null) entry.resolvedOutcome = row.resolved_outcome;
      if (row.reopen_reason !== null) entry.reopenReason = row.reopen_reason;
      if (row.idempotency_key) entry.idempotencyKey = row.idempotency_key;
      return entry;
    });
    const followUps = (
      db.prepare('SELECT complaint_ref, at, note, actor_id FROM complaint_follow_ups ORDER BY id').all() as unknown as Array<{
        complaint_ref: string; at: string; note: string; actor_id: string;
      }>
    ).map((r) => ({ complaintRef: r.complaint_ref, at: r.at, note: r.note, actorId: r.actor_id }));
    const attachments = (
      db.prepare('SELECT id, complaint_ref, name, content_type, size_bytes, uploaded_by FROM attachments ORDER BY id').all() as unknown as Array<{
        id: string; complaint_ref: string; name: string; content_type: string; size_bytes: number; uploaded_by: string;
      }>
    ).map((r) => ({
      id: r.id,
      complaintRef: r.complaint_ref,
      name: r.name,
      contentType: r.content_type,
      sizeBytes: r.size_bytes,
      uploadedBy: r.uploaded_by,
    }));
    const auditRows = db.prepare('SELECT * FROM audit_log ORDER BY seq').all() as unknown as Array<Record<string, string | number | null>>;
    const auditEntries: AuditEntry[] = auditRows.map((r) => {
      const entry: AuditEntry = {
        seq: Number(r['seq']),
        at: String(r['at']),
        actorId: String(r['actor_id']),
        actorRole: String(r['actor_role']),
        action: String(r['action']),
      };
      if (r['apartment']) entry.apartment = String(r['apartment']);
      if (r['complaint_ref']) entry.complaintRef = String(r['complaint_ref']);
      if (r['previous_value']) entry.previousValue = String(r['previous_value']);
      if (r['new_value']) entry.newValue = String(r['new_value']);
      if (r['reason']) entry.reason = String(r['reason']);
      return entry;
    });
    return { complaints, followUps, attachments, expenses: [...expenseLedger], auditEntries };
  }

  function restoreStoreSnapshot(snapshot: ApartmentStoreSnapshot): void {
    // Fail closed before any write: a restore targets a fresh, empty store.
    const existing = snapshotStore();
    if (
      existing.complaints.length > 0 ||
      existing.followUps.length > 0 ||
      existing.attachments.length > 0 ||
      existing.expenses.length > 0 ||
      existing.auditEntries.length > 0
    ) {
      throw new Error('restore target store is not empty');
    }
    db.exec('BEGIN');
    try {
      const insertComplaint = db.prepare(
        `INSERT INTO complaints (ref, title, description, apartment, resident_id, status, created_at, updated_at,
           technician_name, technician_trade, scheduled_for, follow_up_deadline, resolved_outcome, reopen_reason, idempotency_key)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      );
      for (const c of snapshot.complaints) {
        insertComplaint.run(
          c.ref, c.title, c.description, c.apartment, c.residentId, c.status, c.createdAt, c.updatedAt,
          c.technicianName ?? null, c.technicianTrade ?? null, c.scheduledFor ?? null,
          c.followUpDeadline ?? null, c.resolvedOutcome ?? null, c.reopenReason ?? null,
          c.idempotencyKey ?? null,
        );
      }
      const insertFollowUp = db.prepare(
        'INSERT INTO complaint_follow_ups (complaint_ref, at, note, actor_id) VALUES (?, ?, ?, ?)',
      );
      for (const f of snapshot.followUps) insertFollowUp.run(f.complaintRef, f.at, f.note, f.actorId);
      const insertAttachment = db.prepare(
        'INSERT INTO attachments (id, complaint_ref, name, content_type, size_bytes, uploaded_by) VALUES (?, ?, ?, ?, ?, ?)',
      );
      for (const a of snapshot.attachments) {
        insertAttachment.run(a.id, a.complaintRef, a.name, a.contentType, a.sizeBytes, a.uploadedBy);
      }
      const insertExpense = db.prepare(
        'INSERT INTO expenses (id, description, amount_minor, currency, apartment) VALUES (?, ?, ?, ?, ?)',
      );
      for (const e of snapshot.expenses) insertExpense.run(e.id, e.description, e.amountMinor, e.currency, e.apartment);
      const insertAudit = db.prepare(
        `INSERT INTO audit_log (seq, at, actor_id, actor_role, apartment, action, complaint_ref, previous_value, new_value, reason)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      );
      for (const a of snapshot.auditEntries) {
        insertAudit.run(
          a.seq, a.at, a.actorId, a.actorRole, a.apartment ?? null, a.action,
          a.complaintRef ?? null, a.previousValue ?? null, a.newValue ?? null, a.reason ?? null,
        );
      }
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
    expenseLedger = [...snapshot.expenses];
    // Continue reference/attachment sequences after the restored rows.
    complaintSeq = Math.max(complaintSeq, snapshot.complaints.length);
    attachmentSeq = Math.max(attachmentSeq, snapshot.attachments.length);
  }

  return {
    snapshotStore,
    restoreStoreSnapshot,
    submitComplaint,
    listComplaints,
    getComplaint,
    transitionComplaint,
    recordFollowUp,
    addAttachment,
    getAttachment,
    recordExpense,
    committeeMonthSummary,
    listAudit,
    close: () => db.close(),
  };
}

// --- loopback-only HTTP adapter (design D5: local server, no hosting) --------

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  const payload = JSON.stringify(body);
  res.writeHead(status, { 'content-type': 'application/json', 'content-length': Buffer.byteLength(payload) });
  res.end(payload);
}

function sendOutcome<T>(res: ServerResponse, outcome: ReferenceOutcome<T>, successStatus = 200): void {
  if (outcome.ok) {
    sendJson(res, successStatus, outcome.value);
    return;
  }
  const status = outcome.reason === 'not-found' ? 404 : outcome.reason === 'forbidden' || outcome.reason === 'unknown-actor' ? 403 : 422;
  const body: Record<string, unknown> = { error: outcome.reason, detail: outcome.detail };
  if (outcome.allowedNextStatuses) body['allowedNextStatuses'] = outcome.allowedNextStatuses;
  sendJson(res, status, body);
}

async function readJsonBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  const text = Buffer.concat(chunks).toString('utf8');
  if (!text) return {};
  const parsed: unknown = JSON.parse(text);
  return typeof parsed === 'object' && parsed !== null ? (parsed as Record<string, unknown>) : {};
}

function str(body: Record<string, unknown>, key: string): string {
  const value = body[key];
  return typeof value === 'string' ? value : '';
}

/**
 * HTTP handler for the reference service. The caller identity header
 * (`x-apartment-actor`) names an actor id only; the service resolves the role
 * from its server-held directory, so a client can never claim a wider role.
 */
export function createApartmentReferenceHttpHandler(
  service: ApartmentReferenceService,
): (req: IncomingMessage, res: ServerResponse) => void {
  return (req, res) => {
    void (async () => {
      const url = new URL(req.url ?? '/', 'http://127.0.0.1');
      const actorId = req.headers['x-apartment-actor'];
      const caller: ReferenceCaller = { id: typeof actorId === 'string' ? actorId : '' };
      const parts = url.pathname.split('/').filter(Boolean);
      const method = req.method ?? 'GET';
      try {
        if (method === 'POST' && parts.length === 1 && parts[0] === 'complaints') {
          const body = await readJsonBody(req);
          sendOutcome(res, service.submitComplaint(caller, {
            title: str(body, 'title'),
            description: str(body, 'description'),
            apartment: str(body, 'apartment'),
          }), 201);
          return;
        }
        if (method === 'GET' && parts.length === 1 && parts[0] === 'complaints') {
          sendOutcome(res, service.listComplaints(caller));
          return;
        }
        if (method === 'GET' && parts.length === 2 && parts[0] === 'complaints') {
          sendOutcome(res, service.getComplaint(caller, decodeURIComponent(parts[1]!)));
          return;
        }
        if (method === 'POST' && parts.length === 3 && parts[0] === 'complaints' && parts[2] === 'transitions') {
          const body = await readJsonBody(req);
          const technicianRaw = body['technician'] as { name?: unknown; trade?: unknown } | undefined;
          sendOutcome(res, service.transitionComplaint(caller, decodeURIComponent(parts[1]!), {
            to: str(body, 'to') as ComplaintStatus,
            technician: technicianRaw ? { name: String(technicianRaw.name ?? ''), trade: String(technicianRaw.trade ?? '') } : undefined,
            scheduledFor: str(body, 'scheduledFor') || undefined,
            reason: str(body, 'reason') || undefined,
            outcome: str(body, 'outcome') || undefined,
            note: str(body, 'note') || undefined,
          }));
          return;
        }
        if (method === 'POST' && parts.length === 1 && parts[0] === 'expenses') {
          const body = await readJsonBody(req);
          sendOutcome(res, service.recordExpense(caller, {
            id: str(body, 'id'),
            description: str(body, 'description'),
            amountMinor: typeof body['amountMinor'] === 'number' ? body['amountMinor'] : Number.NaN,
            currency: str(body, 'currency'),
            apartment: str(body, 'apartment'),
          }), 201);
          return;
        }
        if (method === 'GET' && parts.length === 1 && parts[0] === 'committee-summary') {
          sendOutcome(res, service.committeeMonthSummary(caller, url.searchParams.get('month') ?? ''));
          return;
        }
        sendJson(res, 404, { error: 'not-found', detail: 'no such reference route' });
      } catch {
        sendJson(res, 400, { error: 'bad-request', detail: 'request could not be read' });
      }
    })();
  };
}

export interface StartApartmentReferenceServerOptions {
  service: ApartmentReferenceService;
  /** Loopback host only — the reference server never binds a public interface. */
  host?: string;
  port?: number;
}

/** Start the reference HTTP server on loopback (127.0.0.1) only. */
export function startApartmentReferenceServer(options: StartApartmentReferenceServerOptions): Server & { address(): AddressInfo | string | null } {
  const host = options.host ?? '127.0.0.1';
  if (host !== '127.0.0.1' && host !== 'localhost' && host !== '::1') {
    throw new Error(`reference server binds loopback only, refused host: ${host}`);
  }
  const server = createServer(createApartmentReferenceHttpHandler(options.service));
  server.listen(options.port ?? 0, host);
  return server as Server & { address(): AddressInfo | string | null };
}
