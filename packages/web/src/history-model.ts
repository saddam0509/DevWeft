// Worker state history model (R-H11): pure segments from controller
// 'transition' events. Time with no evidence is "unknown", never
// interpolated.
import { classifyFailure, type FailureState } from './failure.ts';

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
  | { ok: true; transitions: HistoryTransition[]; generatedAt: number }
  | { ok: false; failure: FailureState };

export async function loadHistory(projectId: string, sinceMs: number, limit = 2000): Promise<HistoryLoadResult> {
  let res: Response;
  try {
    res = await fetch(`/v1/history?project=${encodeURIComponent(projectId)}&since=${sinceMs}&limit=${limit}`, { headers: { accept: 'application/json' } });
  } catch {
    return { ok: false, failure: classifyFailure({ kind: 'network' }) };
  }
  let body: unknown = null;
  try { body = await res.json(); } catch { body = null; }
  const v = body as { transitions?: unknown; generatedAt?: unknown; error?: { code?: string; message?: string } } | null;
  if (!res.ok || v === null || !Array.isArray(v.transitions)) {
    return { ok: false, failure: classifyFailure({ kind: 'envelope', status: res.status, code: v?.error?.code ?? 'unknown', message: v?.error?.message ?? `request failed (${res.status})` }) };
  }
  return { ok: true, transitions: v.transitions as HistoryTransition[], generatedAt: typeof v.generatedAt === 'number' ? v.generatedAt : Date.now() };
}
