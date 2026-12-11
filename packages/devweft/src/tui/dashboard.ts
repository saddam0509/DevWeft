// Dashboard fixture derivation (M9-06): until `GET /v1/dashboard` lands
// (M9-03), the agents/providers panes derive from the existing task list
// and stream. Unknown values stay null — never guessed (UX-API-CONTRACTS).

import type { TuiAgentRow, TuiProviderRow, TuiTaskRow } from './model.ts';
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
