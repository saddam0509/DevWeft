// Dashboard fixture derivation (M9-06): until `GET /v1/dashboard` lands
// (M9-03), the agents/providers panes derive from the existing task list
// and stream. Unknown values stay null — never guessed (UX-API-CONTRACTS).
//
// project-files-and-overview task 4.1: the shared server-computed
// `overview` is consumed VERBATIM — the TUI derives nothing client-side.
// When the payload carries no `overview` (older controllers), the KPI
// rows are absent (honest absence); the 404 task-derived fallback stays
// labelled `derived` and carries no KPI values at all.

import type { TuiAgentRow, TuiOverviewReading, TuiProviderRow, TuiTaskRow } from './model.ts';
import { statusDot } from './model.ts';

const RUNNING_STATES = new Set(['running', 'leased']);

/** Derive agents/providers rows from persisted task rows + recent lines. */
export function dashboardFromTasks(
  tasks: readonly TuiTaskRow[],
): { agents: TuiAgentRow[]; providers: TuiProviderRow[] } {
  const agents: TuiAgentRow[] = tasks
    .filter((t) => RUNNING_STATES.has(t.status))
    .map((t) => ({
      taskId: t.id,
      title: t.title ?? t.id,
      model: t.model ?? '',
      role: t.role ?? null,
      state: t.agentState ?? t.status,
      startedAt: t.startedAt !== undefined && t.startedAt !== null
        ? t.startedAt
        : (typeof t.createdAt === 'number' ? new Date(t.createdAt).toISOString() : null),
      attempt: t.attempt,
      quotaUsedPct: t.quotaUsedPct ?? null,
    }));
  // Provider rows carry no signal in the fixtures yet; they stay unknown.
  void statusDot;
  const providers: TuiProviderRow[] = [];
  return { agents, providers };
}

/** Mark a derived fixture set as such (the header shows it). */
export function isFixtureDashboard(state: { dashboardUnavailable: boolean }): boolean {
  return state.dashboardUnavailable;
}

/**
 * Verbatim overview-KPI rows from a dashboard payload (task 4.1). Reads
 * `value.overview` only — never derives a KPI from task rows. A missing
 * or malformed member yields `null` rows (rendered `—`), and a payload
 * without `overview` yields `overview: null` (honest absence).
 */
export function overviewKpiRowsFromDashboard(value: unknown): { overview: TuiOverviewReading | null } {
  if (value === null || typeof value !== 'object') return { overview: null };
  const ov = (value as { overview?: unknown }).overview;
  if (ov === null || typeof ov !== 'object') return { overview: null };
  const o = ov as Record<string, unknown>;
  const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
  const text = (v: unknown): string | null => (typeof v === 'string' && v !== '' ? v : null);

  const reviewQueue = o.reviewQueue !== null && typeof o.reviewQueue === 'object'
    ? (() => {
        const r = o.reviewQueue as Record<string, unknown>;
        const count = num(r.count);
        return count === null ? null : { count, oldestAgeMs: num(r.oldestAgeMs) };
      })()
    : null;

  const firstPassRate = o.firstPassRate !== null && typeof o.firstPassRate === 'object'
    ? (() => {
        const r = o.firstPassRate as Record<string, unknown>;
        const passed = num(r.passed);
        const decided = num(r.decided);
        return passed === null || decided === null ? null : { passed, decided };
      })()
    : null;

  const workerUtilisation = o.workerUtilisation !== null && typeof o.workerUtilisation === 'object'
    ? (() => {
        const r = o.workerUtilisation as Record<string, unknown>;
        const active = num(r.active);
        return active === null ? null : { active, capacity: num(r.capacity) };
      })()
    : null;

  const freeQuotaHeadroom = Array.isArray(o.freeQuotaHeadroom)
    ? o.freeQuotaHeadroom
        .filter((row): row is Record<string, unknown> => row !== null && typeof row === 'object')
        .map((row) => ({
          accountId: text(row.accountId) ?? '',
          remaining: num(row.remaining),
          unit: text(row.unit),
        }))
        .filter((row) => row.accountId !== '')
    : null;

  const integrations = o.integrations !== null && typeof o.integrations === 'object'
    ? (() => {
        const r = o.integrations as Record<string, unknown>;
        const trend = Array.isArray(r.trend)
          ? r.trend
              .filter((t): t is Record<string, unknown> => t !== null && typeof t === 'object')
              .map((t) => ({ day: text(t.day) ?? '', count: num(t.count) ?? 0 }))
              .filter((t) => t.day !== '')
          : [];
        return { today: num(r.today), trend };
      })()
    : null;

  return {
    overview: { reviewQueue, firstPassRate, workerUtilisation, freeQuotaHeadroom, integrations },
  };
}

/**
 * Dashboard seam over the loopback client (R-I03): `GET /v1/dashboard`.
 * A 404 envelope ("not found", an older controller) resolves `null` so the
 * app keeps its task-derived fixtures; any other failure throws so the
 * app keeps the last-known values.
 */
export function dashboardSourceFrom(
  request: (method: string, path: string) => Promise<{ ok: true; value: unknown } | { ok: false; message: string }>,
): { getDashboard(): Promise<unknown> } {
  return {
    getDashboard: async () => {
      const res = await request('GET', '/v1/dashboard');
      if (res.ok) return res.value;
      // The API's canonical 404 text (api.ts errorMessageFor('not-found')).
      if (res.message === 'not found') return null;
      throw new Error(res.message);
    },
  };
}
