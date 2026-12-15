// Leadership model (R-N02, DW-007/DW-010/DW-024; ADR-018/019): pure
// read-model over GET /v1/projects/:id/leadership plus the roles
// preview architect row. Fields the API does not provide (role,
// last probe, handover refusal reason) stay NOT_REPORTED — never
// invented. Editor ops are pure list transforms; the container owns
// fetches and the confirm-then-save POST.

import { statusToneOf } from './status-tone.ts';

/** The honest placeholder for a field the API does not report. */
export const NOT_REPORTED = '— not reported';

/** Plain event label for a stored leadership event kind. */
export function leadershipEventLabel(event: string): string {
  switch (event) {
    case 'leadership.acquired': return 'Acquired';
    case 'leadership.transferred': return 'Transferred';
    case 'leadership.vacant': return 'Vacant';
    default: return event;
  }
}

/**
 * History entry (architect constraint 2026-12-14): `{at, event,
 * holder, epoch, reason}` plus additive `fromHolder`/`toHolder` for
 * the brief's from→to column. `event` is the stored event kind;
 * `epoch` is the fencing token number carried by the event.
 */
export interface LeadershipHistoryWire {
  event: string;
  at: number;
  holder: string | null;
  epoch: number | null;
  reason: string | null;
  fromHolder?: string | null;
  toHolder?: string | null;
}

export interface LeadershipWire {
  projectId: string;
  candidateIds: string[] | null;
  minHoldMs: number;
  leaseTtlMs: number;
  holder: string | null;
  token: number | null;
  expiry: number | null;
  acquiredAt: number | null;
  renewedAt: number | null;
  history: LeadershipHistoryWire[];
  /** web-ui-consistency 3.15: filtered handover count before slicing. */
  historyTotal?: number;
}

/** The preview architect row leadership reads (roles.ts / setup-model.ts shape). */
export interface ArchitectPreviewWire {
  role: 'architect';
  active: string | null;
  reason: string;
  fallbacks: Array<{ model: string; eligible: boolean; reasons: string[] }>;
}

export type LeadershipState = 'live' | 'expired' | 'vacant';

export interface LeadershipHistoryRow {
  event: string;
  at: number;
  holder: string | null;
  epoch: number | null;
  reason: string | null;
  fromHolder: string | null;
  toHolder: string | null;
}

export interface LeadershipView {
  projectId: string;
  holder: string;
  epoch: number | null;
  state: LeadershipState;
  stateLabel: string;
  toneClass: string;
  acquiredAt: number | null;
  renewedAt: number | null;
  expiresAt: number | null;
  /**
   * Field label for the acquired time. `Acquired` while a lease is
   * live/expired-held; `Last acquired` when the state is vacant but
   * an acquiredAt exists, so "Vacant" next to a recent time does not
   * read contradictory (architect review R-N02).
   */
  acquiredLabel: 'Acquired' | 'Last acquired';
  role: string;
  nextCandidate: string;
  lastProbe: string;
  lastRefusal: string;
  automatic: boolean;
  candidateIds: string[] | null;
  history: LeadershipHistoryRow[];
}

/**
 * Derive the display model. Lease state re-derived from expiry at
 * `nowMs` (never trusting a stale flag, mirroring dashboard's
 * architectCopy): holder null → vacant; expiry in the future → live;
 * otherwise expired. Next candidate: first saved candidate ≠ holder,
 * else the preview architect when it differs, else NOT_REPORTED.
 */
export function leadershipViewModel(
  wire: LeadershipWire,
  nowMs: number,
  preview: ArchitectPreviewWire | null,
): LeadershipView {
  const holder = wire.holder;
  const state: LeadershipState = holder === null
    ? 'vacant'
    : wire.expiry !== null && wire.expiry > nowMs
      ? 'live'
      : 'expired';
  const toneKey = state === 'live' ? 'leased' : state === 'expired' ? 'blocked' : 'draft';
  const tone = statusToneOf(toneKey);

  let nextCandidate = NOT_REPORTED;
  const saved = wire.candidateIds ?? [];
  const firstOther = saved.find((id) => id !== holder);
  if (firstOther !== undefined) {
    nextCandidate = firstOther;
  } else if (preview !== null && preview.active !== null && preview.active !== holder) {
    nextCandidate = preview.active;
  }

  return {
    projectId: wire.projectId,
    holder: holder ?? 'No holder',
    epoch: wire.token,
    state,
    stateLabel: state === 'live' ? 'Live lease' : state === 'expired' ? 'Lease expired' : 'Vacant',
    toneClass: `br-state-${tone.tone}`,
    acquiredAt: wire.acquiredAt,
    renewedAt: wire.renewedAt,
    expiresAt: wire.expiry,
    acquiredLabel: state === 'vacant' && wire.acquiredAt !== null ? 'Last acquired' : 'Acquired',
    role: NOT_REPORTED,
    nextCandidate,
    lastProbe: NOT_REPORTED,
    // No handover-refusal field exists on the API and no history kind
    // records one — honest empty copy, never a fabricated reason.
    lastRefusal: 'No handover refusal recorded.',
    automatic: wire.candidateIds === null,
    candidateIds: wire.candidateIds,
    // The POST save response may omit history (serve serializer); the
    // next GET read fills it. Default defensively — never crash on it;
    // fromHolder/toHolder default to null (additive entry fields).
    history: (wire.history ?? []).map((hrow) => ({
      event: hrow.event,
      at: hrow.at,
      holder: hrow.holder,
      epoch: hrow.epoch,
      reason: hrow.reason,
      fromHolder: hrow.fromHolder ?? null,
      toHolder: hrow.toHolder ?? null,
    })),
  };
}

// --- Editor ops (pure) ---------------------------------------------------

/** Move the entry at `index` by delta (-1 up / +1 down); ends are no-ops. */
export function moveCandidate(list: readonly string[], index: number, delta: -1 | 1): string[] {
  const target = index + delta;
  if (index < 0 || index >= list.length || target < 0 || target >= list.length) return [...list];
  const next = [...list];
  const [moved] = next.splice(index, 1);
  next.splice(target, 0, moved!);
  return next;
}

/** Append a candidate not already present (dedup, trim blanks). */
export function addCandidate(list: readonly string[], candidateId: string): string[] {
  const id = candidateId.trim();
  if (id === '' || list.includes(id)) return [...list];
  return [...list, id];
}

/** Remove the entry at `index`; out-of-range is a no-op. */
export function removeCandidate(list: readonly string[], index: number): string[] {
  if (index < 0 || index >= list.length) return [...list];
  return list.filter((_, i) => i !== index);
}

export interface ModelWireRow {
  provider: string;
  model: string;
}

/**
 * The editor's candidate pool: saved order first, then models
 * (provider/model), then the preview architect active + fallbacks —
 * unioned, deduped, blanks dropped.
 */
export function candidatePool(
  saved: readonly string[],
  models: readonly ModelWireRow[],
  preview: ArchitectPreviewWire | null,
): string[] {
  const seen = new Set<string>();
  const pool: string[] = [];
  const push = (id: string | null | undefined): void => {
    if (id === null || id === undefined) return;
    const trimmed = id.trim();
    if (trimmed === '' || seen.has(trimmed)) return;
    seen.add(trimmed);
    pool.push(trimmed);
  };
  for (const id of saved) push(id);
  for (const m of models) push(`${m.provider}/${m.model}`);
  if (preview !== null) {
    push(preview.active);
    for (const f of preview.fallbacks) push(f.model);
  }
  return pool;
}

/** History "from → to" cell: transfer carries both; other kinds fall back to holder. */
export function historyFromTo(row: LeadershipHistoryRow): string {
  if (row.fromHolder !== null || row.toHolder !== null) {
    return `${row.fromHolder ?? '—'} → ${row.toHolder ?? '—'}`;
  }
  return row.holder ?? '—';
}
