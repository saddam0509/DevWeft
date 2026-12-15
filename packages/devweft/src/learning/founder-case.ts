// Founder-case records (learning-career-and-specialist tasks 3.1+3.2,
// DW-026; EDU-20, EDU-04; ADR-026/041; design D3): customer discovery,
// competition, MVP, business model, cost, feedback, metrics, privacy and
// pitch as checkable claims whose status is `evidence` only when linked
// recorded evidence exists, else an explicit `assumption` — rendered
// distinctly, never as a market fact. The MVP completes as a *local*
// prototype record distinct from any launch, customer or revenue figure,
// and the pitch is rehearsal only: this port has no posting path and makes
// no network call (the optional counting seam proves zero egress).
//
// Storage is an injected record store (the in-memory store below is the
// test/dev default, mirroring sign-off.ts); the Store-backed binding lands
// with the rest of the career surface. Outcomes are values, never throws.
import { createCountingNetworkSeam } from './no-upload.ts';
import type { CountingNetworkSeam } from './no-upload.ts';

/** Invariant label on every assumption rendering (design D3). */
export const FOUNDER_ASSUMPTION_LABEL = 'assumption (unverified — no linked evidence)' as const;

/** Invariant label on every evidence-backed rendering (design D3). */
export const FOUNDER_EVIDENCE_LABEL = 'evidence-backed' as const;

/** Invariant label on the local-prototype record: never a launch (D3). */
export const LOCAL_PROTOTYPE_LABEL =
  'local prototype — not launched; no customers or revenue claimed' as const;

/** The closed founder-claim vocabulary (design D3). */
export const FOUNDER_CLAIM_KINDS = [
  'discovery',
  'competition',
  'mvp',
  'business-model',
  'cost',
  'feedback',
  'metrics',
  'privacy',
  'pitch',
] as const;

export type FounderClaimKind = (typeof FOUNDER_CLAIM_KINDS)[number];

const KIND_SET: ReadonlySet<string> = new Set(FOUNDER_CLAIM_KINDS);

/** Where a claim's support comes from: linked evidence, or nothing. */
export type FounderClaimStatus = 'evidence' | 'assumption';

/** Why an operation refused — closed set, stable for callers. */
export type FounderCaseRefusalReason =
  | 'invalid-input'
  | 'no-claim'
  | 'evidence-required'
  | 'invalid-transition';

/** Outcome of a founder-case operation: a value, or a refusal. */
export type FounderCaseOutcome<T> =
  | { status: 'ok'; value: T }
  | { status: 'refused'; reason: FounderCaseRefusalReason; detail: string };

/** One stored founder claim: text plus its support status, derived. */
export interface FounderClaim {
  caseId: string;
  claimId: string;
  kind: FounderClaimKind;
  text: string;
  status: FounderClaimStatus;
  statusLabel: typeof FOUNDER_ASSUMPTION_LABEL | typeof FOUNDER_EVIDENCE_LABEL;
  evidenceRefs: string[];
  recordedAt: number;
}

/** The local-prototype record: a build, never a launch (task 3.2). */
export interface LocalPrototypeRecord {
  caseId: string;
  kind: 'local-prototype';
  label: typeof LOCAL_PROTOTYPE_LABEL;
  buildRef: string;
  testRef: string;
  deployed: false;
  launched: false;
  /** Unknown by construction: a local build claims no customers. */
  customers: null;
  /** Unknown by construction: a local build claims no revenue. */
  revenue: null;
  recordedAt: number;
}

/** The pitch rehearsal record: rehearsal only, no posting path (D3). */
export interface PitchRehearsalRecord {
  caseId: string;
  pitchRef: string;
  rehearsal: true;
  postingPath: false;
  label: 'pitch rehearsal — not posted, sold or submitted';
  recordedAt: number;
}

/** Distinct rendering of one claim — assumption vs evidence never merge. */
export interface FounderClaimView {
  caseId: string;
  claimId: string;
  kind: FounderClaimKind;
  status: FounderClaimStatus;
  statusLabel: FounderClaim['statusLabel'];
  render: string;
}

/** Persistence port: the Store-backed binding binds the same shape. */
export interface FounderCaseStore {
  load(caseId: string, claimId: string): FounderClaim | null;
  save(claim: FounderClaim): void;
  listForCase(caseId: string): FounderClaim[];
}

export interface FounderCaseOptions {
  /** Counting egress seam; every founder operation must keep it at zero. */
  network?: CountingNetworkSeam;
  /** Injectable clock (epoch ms); default `Date.now`. */
  now?: () => number;
  store?: FounderCaseStore;
}

/** The founder-case port the career surface consumes. */
export interface FounderCase {
  recordClaim(input: {
    caseId: string;
    claimId: string;
    kind: FounderClaimKind;
    text: string;
    evidenceRefs?: readonly string[];
  }): FounderCaseOutcome<FounderClaim>;
  linkEvidence(input: {
    caseId: string;
    claimId: string;
    evidenceRefs: readonly string[];
  }): FounderCaseOutcome<FounderClaim>;
  getClaim(input: { caseId: string; claimId: string }): FounderCaseOutcome<FounderClaim>;
  listClaims(input: { caseId: string }): FounderCaseOutcome<FounderClaim[]>;
  presentClaim(input: { caseId: string; claimId: string }): FounderCaseOutcome<FounderClaimView>;
  completeLocalPrototype(input: {
    caseId: string;
    buildRef: string;
    testRef?: string;
  }): FounderCaseOutcome<LocalPrototypeRecord>;
  recordPitch(input: { caseId: string; pitchRef: string }): FounderCaseOutcome<PitchRehearsalRecord>;
}

const DETAIL_MAX = 2000;
const MAX_TEXT_CHARS = 2000;

function ok<T>(value: T): FounderCaseOutcome<T> {
  return { status: 'ok', value };
}

function refused<T>(reason: FounderCaseRefusalReason, detail: string): FounderCaseOutcome<T> {
  return { status: 'refused', reason, detail };
}

function truncate(text: string): string {
  return text.length > DETAIL_MAX ? `${text.slice(0, DETAIL_MAX)}…` : text;
}

function nonEmpty(v: unknown): v is string {
  return typeof v === 'string' && v.trim() !== '';
}

function labelFor(status: FounderClaimStatus): FounderClaim['statusLabel'] {
  return status === 'evidence' ? FOUNDER_EVIDENCE_LABEL : FOUNDER_ASSUMPTION_LABEL;
}

function withStatus(claim: FounderClaim): FounderClaim {
  const status: FounderClaimStatus = claim.evidenceRefs.length > 0 ? 'evidence' : 'assumption';
  return { ...claim, status, statusLabel: labelFor(status) };
}

/** In-memory store default (tests/dev), mirroring sign-off.ts. */
export function createMemoryFounderCaseStore(): FounderCaseStore {
  const records = new Map<string, FounderClaim>();
  const keyOf = (caseId: string, claimId: string) => `${caseId}/${claimId}`;
  return {
    load(caseId, claimId) {
      const found = records.get(keyOf(caseId, claimId));
      return found ? { ...found, evidenceRefs: [...found.evidenceRefs] } : null;
    },
    save(claim) {
      records.set(keyOf(claim.caseId, claim.claimId), { ...claim, evidenceRefs: [...claim.evidenceRefs] });
    },
    listForCase(caseId) {
      return [...records.values()]
        .filter((c) => c.caseId === caseId)
        .map((c) => ({ ...c, evidenceRefs: [...c.evidenceRefs] }));
    },
  };
}

/** Present one claim distinctly (design D3): an assumption reads as an
 *  assumption, an evidence-backed claim names its refs — never merged. */
export function presentFounderClaim(claim: FounderClaim): FounderClaimView {
  const c = withStatus(claim);
  const render = c.status === 'assumption'
    ? `ASSUMPTION — unverified (${c.statusLabel}): ${c.text}`
    : `[evidence] (${c.statusLabel}; refs: ${c.evidenceRefs.join(', ')}): ${c.text}`;
  return {
    caseId: c.caseId,
    claimId: c.claimId,
    kind: c.kind,
    status: c.status,
    statusLabel: c.statusLabel,
    render: truncate(render),
  };
}

/** Create the founder-case port. Pure over its store: no network, no model. */
export function createFounderCase(options: FounderCaseOptions = {}): FounderCase {
  const store = options.store ?? createMemoryFounderCaseStore();
  const now = options.now ?? Date.now;
  // The egress seam is accepted so callers/tests can prove zero traffic;
  // this port never calls it (building the seam here only constructs it).
  void (options.network ?? createCountingNetworkSeam(now));

  function recordClaim(input: FounderCase['recordClaim'] extends (i: infer I) => unknown ? I : never): FounderCaseOutcome<FounderClaim> {
    if (!input || !nonEmpty(input.caseId) || !nonEmpty(input.claimId)) {
      return refused('invalid-input', 'recordClaim needs a case id and a claim id');
    }
    if (typeof input.kind !== 'string' || !KIND_SET.has(input.kind)) {
      return refused(
        'invalid-input',
        `recordClaim: unknown kind "${String(input.kind)}" (closed set: ${FOUNDER_CLAIM_KINDS.join(', ')}); a launch is not a founder primitive`,
      );
    }
    if (!nonEmpty(input.text)) {
      return refused('invalid-input', 'recordClaim needs non-empty claim text');
    }
    if (input.text.length > MAX_TEXT_CHARS) {
      return refused('invalid-input', `recordClaim text exceeds ${MAX_TEXT_CHARS} chars; refused rather than truncated`);
    }
    const refs = (input.evidenceRefs ?? []).filter(nonEmpty);
    const claim: FounderClaim = {
      caseId: input.caseId,
      claimId: input.claimId,
      kind: input.kind as FounderClaimKind,
      text: input.text,
      status: refs.length > 0 ? 'evidence' : 'assumption',
      statusLabel: labelFor(refs.length > 0 ? 'evidence' : 'assumption'),
      evidenceRefs: [...new Set(refs)],
      recordedAt: now(),
    };
    store.save(claim);
    return ok({ ...claim, evidenceRefs: [...claim.evidenceRefs] });
  }

  function linkEvidence(input: { caseId: string; claimId: string; evidenceRefs: readonly string[] }): FounderCaseOutcome<FounderClaim> {
    if (!input || !nonEmpty(input.caseId) || !nonEmpty(input.claimId)) {
      return refused('invalid-input', 'linkEvidence needs a case id and a claim id');
    }
    const existing = store.load(input.caseId, input.claimId);
    if (!existing) {
      return refused('no-claim', `no founder claim "${input.claimId}" in case "${input.caseId}"; nothing was linked`);
    }
    const refs = (input.evidenceRefs ?? []).filter(nonEmpty);
    if (refs.length === 0) {
      return refused('evidence-required', `claim "${input.claimId}" cannot gain evidence status without evidence refs; refusing to link nothing`);
    }
    const merged = [...new Set([...existing.evidenceRefs, ...refs])];
    const updated = withStatus({ ...existing, evidenceRefs: merged });
    store.save(updated);
    return ok({ ...updated, evidenceRefs: [...updated.evidenceRefs] });
  }

  function getClaim(input: { caseId: string; claimId: string }): FounderCaseOutcome<FounderClaim> {
    if (!input || !nonEmpty(input.caseId) || !nonEmpty(input.claimId)) {
      return refused('invalid-input', 'getClaim needs a case id and a claim id');
    }
    const found = store.load(input.caseId, input.claimId);
    if (!found) return refused('no-claim', `no founder claim "${input.claimId}" in case "${input.caseId}"`);
    return ok({ ...withStatus(found), evidenceRefs: [...found.evidenceRefs] });
  }

  function listClaims(input: { caseId: string }): FounderCaseOutcome<FounderClaim[]> {
    if (!input || !nonEmpty(input.caseId)) {
      return refused('invalid-input', 'listClaims needs a case id');
    }
    const claims = store
      .listForCase(input.caseId)
      .map((claim) => ({ ...withStatus(claim), evidenceRefs: [...claim.evidenceRefs] }));
    return ok(claims);
  }

  function presentClaim(input: { caseId: string; claimId: string }): FounderCaseOutcome<FounderClaimView> {
    const got = getClaim(input);
    if (got.status !== 'ok') return got as FounderCaseOutcome<FounderClaimView>;
    return ok(presentFounderClaim(got.value));
  }

  function completeLocalPrototype(input: { caseId: string; buildRef: string; testRef?: string }): FounderCaseOutcome<LocalPrototypeRecord> {
    if (!input || !nonEmpty(input.caseId) || !nonEmpty(input.buildRef)) {
      return refused('invalid-input', 'completeLocalPrototype needs a case id and a local build ref');
    }
    if (!nonEmpty(input.testRef)) {
      return refused(
        'evidence-required',
        `local prototype for case "${input.caseId}" needs a local test record (testRef): a build alone is no evidence it works, and no launch is claimed either way`,
      );
    }
    return ok({
      caseId: input.caseId,
      kind: 'local-prototype',
      label: LOCAL_PROTOTYPE_LABEL,
      buildRef: input.buildRef,
      testRef: input.testRef,
      deployed: false,
      launched: false,
      customers: null,
      revenue: null,
      recordedAt: now(),
    });
  }

  function recordPitch(input: { caseId: string; pitchRef: string }): FounderCaseOutcome<PitchRehearsalRecord> {
    if (!input || !nonEmpty(input.caseId) || !nonEmpty(input.pitchRef)) {
      return refused('invalid-input', 'recordPitch needs a case id and a pitch rehearsal ref');
    }
    return ok({
      caseId: input.caseId,
      pitchRef: input.pitchRef,
      rehearsal: true,
      postingPath: false,
      label: 'pitch rehearsal — not posted, sold or submitted',
      recordedAt: now(),
    });
  }

  return { recordClaim, linkEvidence, getClaim, listClaims, presentClaim, completeLocalPrototype, recordPitch };
}
