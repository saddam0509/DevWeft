// Optional sign-off record (learning-assessment-portfolio task 3.3,
// DW-022/DW-026; ADR-026; design D6): instructor/mentor sign-off stored with
// the signer's identity and date, plus an optional note, displayed beside —
// never merged into — deterministic check results.
//
// Structurally incapable of mutating check outcomes or assessment levels:
// this module is a separate record type with its own store seam and no
// import of, or write path into, the assessment records port
// (`./assessment.ts`), the check engines, or the EvidenceStore. The stored
// shape carries no level, no check status and no authority flag, so there
// is nothing for a sign-off to raise or override (QA-13: a sign-off recorded
// while a check failed leaves the failing check failed and the level
// unchanged — proven in sign-off.test.ts against real assessment records).
//
// A sign-off over zero evidence is recorded evidence-free explicitly
// (`hasEvidence: false`, hashes empty, note naming the absence): the human
// judgement is visible for what it is and can never certify an evidence-free
// level, because no level is ever written from here.
//
// Self-contained store seam mirroring explain-back.ts: records persist
// through the injected `SignOffStore` port (the in-memory store below is
// the test/dev default); the Store-backed binding lands with the rest of
// the portfolio surface without this module knowing about tiers or levels.
// Outcomes are values, never throws, mirroring assessment.ts/explain-back.ts.

/** Display label for sign-off surfaces: human judgement, kept apart from
 *  deterministic check results by construction (design D6). */
export const SIGN_OFF_LABEL = 'sign-off (human judgement, not a deterministic check)' as const;

/** Why a sign-off operation refused — closed set, stable for callers. */
export type SignOffRefusalReason = 'invalid-input';

/** Outcome of a sign-off operation: a value, or a refusal with its reason. */
export type SignOffOutcome<T> =
  | { status: 'ok'; value: T }
  | { status: 'refused'; reason: SignOffRefusalReason; detail: string };

/**
 * The stored sign-off record. Deliberately carries **no** rubric level, no
 * check status and no authority field: there is no field a caller could
 * read as "this sign-off raises the level" or "this sign-off passes the
 * check". `subjectId` is the record the sign-off attaches to (an assessment
 * or portfolio id) — a label, never a write handle.
 */
export interface SignOff {
  signOffId: string;
  /** The assessed subject this sign-off attaches to (label only). */
  subjectId: string;
  /** Signer identity: free text or a local account name (design D6). */
  signer: string;
  /** Date signed, ISO `YYYY-MM-DD`. */
  signedAt: string;
  /** Optional free-text note; blank input is stored as `null`. */
  note: string | null;
  /** SHA-256 evidence hashes the subject rests on, when known. */
  evidenceHashes: string[];
  /** `false` when the sign-off rests on zero evidence — recorded
   *  explicitly so an evidence-free sign-off is visible as such. */
  hasEvidence: boolean;
  /** Always `sign-off`: human judgement, never a deterministic result. */
  label: typeof SIGN_OFF_LABEL;
  /** Epoch ms the record was stored (injected clock). */
  recordedAt: number;
}

/** Input for recording one sign-off (task 3.3). */
export interface RecordSignOffInput {
  signOffId: string;
  subjectId: string;
  signer: string;
  /** ISO `YYYY-MM-DD` date the signer signed. */
  signedAt: string;
  note?: string | null;
  /** Evidence hashes the subject rests on; absent/empty = evidence-free,
   *  recorded explicitly rather than refused (sign-off is optional human
   *  judgement; it certifies nothing by itself). */
  evidenceHashes?: readonly string[] | null;
}

/** Persistence port: the Store-backed binding binds the same shape. */
export interface SignOffStore {
  load(id: string): SignOff | null;
  save(record: SignOff): void;
  loadForSubject(subjectId: string): SignOff[];
}

/** The sign-off records port the learning runtime consumes. */
export interface SignOffs {
  record(input: RecordSignOffInput): SignOffOutcome<SignOff>;
  get(signOffId: string): SignOffOutcome<SignOff | null>;
  listForSubject(subjectId: string): SignOff[];
}

/**
 * The display surface for a sign-off: signer, date and the non-authority
 * note, labelled apart from deterministic check results. It exposes no
 * check status and no level — those live on their own records.
 */
export interface SignOffDisplayView {
  label: typeof SIGN_OFF_LABEL;
  signer: string;
  signedAt: string;
  note: string;
  hasEvidence: boolean;
}

const HASH_RE = /^[0-9a-f]{64}$/;
const DETAIL_MAX = 2000;
const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

function ok<T>(value: T): SignOffOutcome<T> {
  return { status: 'ok', value };
}

function refused<T>(reason: SignOffRefusalReason, detail: string): SignOffOutcome<T> {
  return { status: 'refused', reason, detail };
}

function errText(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

function truncate(text: string): string {
  return text.length > DETAIL_MAX ? `…${text.slice(-DETAIL_MAX)}` : text;
}

function nonEmpty(v: unknown): v is string {
  return typeof v === 'string' && v.trim() !== '';
}

/** Strict `YYYY-MM-DD` calendar date (rejects `2026-13-40`, `2026-2-3`, …). */
function validDate(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const m = DATE_RE.exec(value);
  if (!m) return false;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const d = new Date(Date.UTC(year, month - 1, day));
  return d.getUTCFullYear() === year && d.getUTCMonth() === month - 1 && d.getUTCDate() === day;
}

function copyRecord(record: SignOff): SignOff {
  return {
    signOffId: record.signOffId,
    subjectId: record.subjectId,
    signer: record.signer,
    signedAt: record.signedAt,
    note: record.note,
    evidenceHashes: [...record.evidenceHashes],
    hasEvidence: record.hasEvidence,
    label: record.label,
    recordedAt: record.recordedAt,
  };
}

/** In-memory store: deep copies both ways, so stored sign-offs can never be
 *  mutated through a returned record. */
export function createMemorySignOffStore(): SignOffStore {
  const records = new Map<string, SignOff>();
  return {
    load(id) {
      const found = records.get(id);
      return found ? copyRecord(found) : null;
    },
    save(record) {
      records.set(record.signOffId, copyRecord(record));
    },
    loadForSubject(subjectId) {
      const out: SignOff[] = [];
      for (const record of records.values()) {
        if (record.subjectId === subjectId) out.push(copyRecord(record));
      }
      return out;
    },
  };
}

export interface CreateSignOffOptions {
  store: SignOffStore;
  /** Injectable clock (epoch ms); default `Date.now`. */
  now?: () => number;
}

/** Create the sign-off records port over one injected store (design D6). */
export function createSignOff(options: CreateSignOffOptions): SignOffs {
  const now = options.now ?? Date.now;

  function record(input: RecordSignOffInput): SignOffOutcome<SignOff> {
    if (!input || typeof input !== 'object') return refused('invalid-input', 'record needs a sign-off');
    for (const field of ['signOffId', 'subjectId', 'signer'] as const) {
      if (!nonEmpty(input[field])) return refused('invalid-input', `record needs a non-empty ${field}`);
    }
    if (!validDate(input.signedAt)) {
      return refused('invalid-input', `record: signedAt "${String(input.signedAt)}" is not an ISO YYYY-MM-DD date`);
    }
    const evidenceHashes: readonly string[] = input.evidenceHashes ?? [];
    if (!Array.isArray(evidenceHashes)) {
      return refused('invalid-input', 'record needs evidence hashes as an array');
    }
    for (const hash of evidenceHashes) {
      if (typeof hash !== 'string' || !HASH_RE.test(hash)) {
        return refused('invalid-input', `record: evidence hash "${String(hash)}" is not a SHA-256 hex digest`);
      }
    }

    try {
      if (options.store.load(input.signOffId) !== null) {
        return refused('invalid-input', `record: sign-off "${input.signOffId}" already exists`);
      }
    } catch (err) {
      return refused('invalid-input', `record failed: ${errText(err)}`);
    }

    const hasEvidence = evidenceHashes.length > 0;
    let note = nonEmpty(input.note) ? truncate(input.note) : null;
    if (!hasEvidence) {
      // Evidence-free is named on the record itself: a sign-off over zero
      // evidence is human judgement with nothing behind it, and the record
      // says so rather than letting it read as certification.
      const flag = 'evidence-free: this sign-off rests on no evidence';
      note = note === null ? flag : `${flag}; ${note}`;
    }

    const stored: SignOff = {
      signOffId: input.signOffId,
      subjectId: input.subjectId,
      signer: input.signer,
      signedAt: input.signedAt,
      note,
      evidenceHashes: [...evidenceHashes],
      hasEvidence,
      label: SIGN_OFF_LABEL,
      recordedAt: now(),
    };
    try {
      options.store.save(stored);
    } catch (err) {
      return refused('invalid-input', `record failed: ${errText(err)}`);
    }
    return ok(copyRecord(stored));
  }

  function get(signOffId: string): SignOffOutcome<SignOff | null> {
    if (!nonEmpty(signOffId)) return refused('invalid-input', 'get needs a sign-off id');
    try {
      const found = options.store.load(signOffId);
      return ok(found ? copyRecord(found) : null);
    } catch (err) {
      return refused('invalid-input', errText(err));
    }
  }

  function listForSubject(subjectId: string): SignOff[] {
    if (!nonEmpty(subjectId)) return [];
    try {
      return options.store.loadForSubject(subjectId).map(copyRecord);
    } catch {
      return [];
    }
  }

  return { record, get, listForSubject };
}

/**
 * The display view for one sign-off: shown beside, and labelled apart from,
 * deterministic check results (design D6). The note states the
 * non-authority plainly so a reader can never mistake the sign-off for a
 * passing check or a raised level.
 */
export function signOffDisplayView(record: SignOff): SignOffDisplayView {
  const base = 'human sign-off only: it does not override a failing check or change a rubric level';
  return {
    label: SIGN_OFF_LABEL,
    signer: record.signer,
    signedAt: record.signedAt,
    note: record.hasEvidence ? base : `${base}; this sign-off is evidence-free`,
    hasEvidence: record.hasEvidence,
  };
}
