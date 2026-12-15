// Worker state history model (R-H11): pure segments from controller
// 'transition' events. Time with no evidence is "unknown", never
// interpolated.
import { classifyFailure, type FailureState } from './failure.ts';
import { getJsonShared } from './http-get.ts';

export interface HistoryTransition {
  id: number;
  taskId: string;
  from: string | null;
  to: string | null;
  at: number;
  attempt: number | null;
  reason: string | null;
}

export type Band = 'running' | 'review' | 'waiting' | 'verified' | 'failed' | 'unknown';

export const BAND_LABELS: Record<Band, string> = {
  running: 'Running', review: 'Review', waiting: 'Waiting', verified: 'Verified', failed: 'Failed', unknown: 'Unknown (no evidence)',
};

const BANDS: Record<string, Band> = {
  leased: 'running', running: 'running',
  'awaiting-review': 'review',
  ready: 'waiting', draft: 'waiting', blocked: 'waiting', retryable: 'waiting', checkpointed: 'waiting',
  reviewed: 'verified', integrated: 'verified', 'approved-merge': 'verified', done: 'verified',
  failed: 'failed', rejected: 'failed',
};

export const bandOf = (state: string | null): Band => (state !== null && BANDS[state]) || 'unknown';

export interface Segment { state: string; start: number; end: number; open: boolean }
export interface HistoryRow { taskId: string; lastAt: number; segments: Segment[] }

export function stateSegments(transitions: readonly HistoryTransition[], nowMs: number, windowStartMs: number, maxRows = 12): HistoryRow[] {
  const byTask = new Map<string, HistoryTransition[]>();
  for (const t of [...transitions].sort((a, b) => a.at - b.at || a.id - b.id)) {
    const list = byTask.get(t.taskId) ?? [];
    list.push(t);
    byTask.set(t.taskId, list);
  }
  const rows: HistoryRow[] = [];
  for (const [taskId, list] of byTask) {
    const segments: Segment[] = [];
    const push = (state: string, start: number, end: number, open = false): void => {
      const s = Math.max(start, windowStartMs);
      const e = Math.min(end, nowMs);
      if (e <= s && !open) return;
      const prev = segments[segments.length - 1];
      if (prev && prev.state === state && prev.end === s) { prev.end = Math.max(e, s); prev.open = open; } else segments.push({ state, start: s, end: Math.max(e, s), open });
    };
    let state = 'unknown';
    let cursor = windowStartMs;
    for (const t of list) {
      // A `from` that contradicts the known state means a transition was missed: the span is unknown.
      push(state === 'unknown' || (t.from ?? 'unknown') === state ? state : 'unknown', cursor, t.at);
      state = t.to ?? 'unknown';
      cursor = Math.max(t.at, windowStartMs);
    }
    push(state, cursor, nowMs, true);
    rows.push({ taskId, lastAt: list[list.length - 1]!.at, segments });
  }
  return rows.sort((a, b) => b.lastAt - a.lastAt).slice(0, maxRows);
}

export type HistoryLoadResult =
  | { ok: true; transitions: HistoryTransition[]; generatedAt: number; total: number }
  | { ok: false; failure: FailureState };

export async function loadHistory(projectId: string, sinceMs: number, limit = 2000, offset?: number): Promise<HistoryLoadResult> {
  // WD-19 (R-N12): an empty project id would 400 server-side
  // ("project query parameter is required"); report it locally and
  // never put the malformed query on the wire. A valid load rides
  // the shared de-duplicated GET like every other read.
  if (projectId === '') {
    return { ok: false, failure: classifyFailure({ kind: 'envelope', status: 400, code: 'bad-request', message: 'project query parameter is required' }) };
  }
  // An explicit offset (including 0) is a page request: the server
  // pages oldest-first deterministically. Omitted ⇒ the legacy
  // newest-N window the Agents panel's full-window load relies on.
  const offsetQs = offset !== undefined ? `&offset=${offset}` : '';
  const shared = await getJsonShared(`/v1/history?project=${encodeURIComponent(projectId)}&since=${sinceMs}&limit=${limit}${offsetQs}`);
  if (!shared.ok) return shared;
  const v = shared.value as { rows?: unknown; generatedAt?: unknown; total?: unknown } | null;
  if (v === null || !Array.isArray(v.rows)) {
    return { ok: false, failure: classifyFailure({ kind: 'envelope', status: 502, code: 'malformed-response', message: 'the controller responded without a transition list' }) };
  }
  const total = typeof v.total === 'number' && Number.isFinite(v.total) ? v.total : (v.rows as HistoryTransition[]).length;
  return { ok: true, transitions: v.rows as HistoryTransition[], generatedAt: typeof v.generatedAt === 'number' ? v.generatedAt : Date.now(), total };
}
