// Dashboard data (M9-01, DW-003/DW-024; ADR-041/018): the
// `GET /v1/dashboard` shape from UX-API-CONTRACTS.md, loaded with
// feature detection — while the backend route is absent (404 or
// unreachable) the view renders contract fixtures behind a visible
// banner; a live 200 renders real data with no banner. Failures
// classify through failure.ts like every other route; fixtures are
// never presented as live.

import { classifyFailure, type FailureState } from './failure.ts';

export type RoleId = 'architect' | 'planner' | 'coder' | 'reviewer' | 'tester' | 'docs';

export interface DashboardAgent {
  taskId: string;
  title: string;
  model: string;
  role: RoleId | null;
  state: string;
  startedAt: string | null;
  attempt: number;
}

export interface DashboardProvider {
  id: string;
  healthy: boolean | null;
  quotaUsedPct: number | null;
}

export interface DashboardEscalation {
  taskId: string;
  at: string;
  reason: string;
}

export interface Dashboard {
  agents: DashboardAgent[];
  taskCounts: Record<string, number>;
  providers: DashboardProvider[];
  recentEscalations: DashboardEscalation[];
  freeRuns: number;
  paidRuns: number;
}

/** Contract fixture (UX-API-CONTRACTS.md): used only until the live route lands. */
export const DASHBOARD_FIXTURE: Dashboard = {
  agents: [
    { taskId: 't-314', title: 'Premium web foundation', model: 'omniroute/coding-free-fallback', role: 'coder', state: 'running', startedAt: '2026-12-11T11:15:00Z', attempt: 1 },
    { taskId: 't-315', title: 'Guided setup wizard', model: 'omniroute/coding-free-fallback', role: 'planner', state: 'running', startedAt: '2026-12-11T11:20:00Z', attempt: 1 },
    { taskId: 't-290', title: 'Key vault status endpoint', model: 'local/llama3.1', role: 'reviewer', state: 'awaiting-review', startedAt: '2026-12-11T10:40:00Z', attempt: 2 },
  ],
  taskCounts: { running: 2, 'awaiting-review': 1, done: 128, failed: 3 },
  providers: [
    { id: 'omniroute', healthy: true, quotaUsedPct: 18 },
    { id: 'magpie', healthy: null, quotaUsedPct: null },
  ],
  recentEscalations: [
    { taskId: 't-288', at: '2026-12-11T09:12:00Z', reason: 'Provider quota exhausted; reassigned to the next eligible model.' },
    { taskId: 't-301', at: '2026-12-11T08:03:00Z', reason: 'Worker exited twice; held for architect review.' },
  ],
  freeRuns: 128,
  paidRuns: 4,
};

export type DashboardLoadResult =
  | { ok: true; source: 'live' | 'fixture'; data: Dashboard }
  | { ok: false; failure: FailureState };

function isDashboard(value: unknown): value is Dashboard {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  return Array.isArray(v.agents)
    && typeof v.taskCounts === 'object' && v.taskCounts !== null
    && Array.isArray(v.providers)
    && Array.isArray(v.recentEscalations)
    && typeof v.freeRuns === 'number'
    && typeof v.paidRuns === 'number';
}

/**
 * Load the dashboard. A 404 or a network failure means the route is
 * not there yet → fixtures (the caller shows the banner). A 200 with
 * a well-formed body is live. Anything else is an explicit failure.
 */
export async function loadDashboard(): Promise<DashboardLoadResult> {
  let res: Response;
  try {
    res = await fetch('/v1/dashboard', { headers: { accept: 'application/json' } });
  } catch {
    return { ok: true, source: 'fixture', data: DASHBOARD_FIXTURE };
  }
  if (res.status === 404) {
    return { ok: true, source: 'fixture', data: DASHBOARD_FIXTURE };
  }
  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    body = null;
  }
  const envelope = body as { error?: { code?: string; message?: string } } | null;
  if (!res.ok || envelope?.error || !isDashboard(body)) {
    const code = envelope?.error?.code ?? 'unknown';
    const message = envelope?.error?.message ?? `request failed (${res.status})`;
    return {
      ok: false,
      failure: classifyFailure({ kind: 'envelope', status: res.status, code, message }),
    };
  }
  return { ok: true, source: 'live', data: body };
}

/** Human words for lifecycle states — state is never colour alone. */
export const STATE_LABELS: Record<string, string> = {
  running: 'Running',
  'awaiting-review': 'Awaiting review',
  review: 'In review',
  failed: 'Failed',
  done: 'Done',
  completed: 'Done',
  queued: 'Queued',
  pending: 'Pending',
};

export interface StateMeta {
  className: string;
  label: string;
}

/** CSS class + label for a lifecycle state (icon is added by the view). */
export function stateMeta(state: string): StateMeta {
  const label = STATE_LABELS[state] ?? state;
  switch (state) {
    case 'running':
      return { className: 'state-running', label };
    case 'awaiting-review':
    case 'review':
      return { className: 'state-review', label };
    case 'failed':
      return { className: 'state-failed', label };
    case 'done':
    case 'completed':
      return { className: 'state-done', label };
    default:
      return { className: 'state-neutral', label };
  }
}
