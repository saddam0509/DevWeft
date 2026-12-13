// Dashboard data (M9-01 + M10-05, DW-003/DW-024/DW-006; ADR-041/042/018):
// the `GET /v1/dashboard` shape from UX-API-CONTRACTS.md, loaded with
// feature detection — only a 404 or 501 (route absent / seam unwired)
// renders contract fixtures behind a visible banner; a live 200
// renders real data with no banner; a network failure is the honest
// unreachable state, never fixtures pretending to be live. Failures
// classify through failure.ts like every other route. The view
// refreshes on task events over `/v1/events` and every
// `DASHBOARD_POLL_MS` (M10-05).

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

/** One TokenEconomizer measurement row (ADR-042): the plugin's own
 * numbers, verbatim — DevWeft never estimates savings from them. */
export interface TokenEconomizerRow {
  projectId: string;
  host: string;
  sessions: number;
  effectiveTokens: number;
  overheadTokens: number;
  factsInjected: number;
  nudges: number;
  toolpruneProposal: string[];
}

/** One project's architect leadership lease (R-H04); epoch = fencing token. */
export interface DashboardArchitect {
  projectId: string;
  holder: string | null;
  epoch: number;
  expiresAt: string;
  renewedAt: string;
  live: boolean;
}

export interface Dashboard {
  agents: DashboardAgent[];
  taskCounts: Record<string, number>;
  providers: DashboardProvider[];
  recentEscalations: DashboardEscalation[];
  freeRuns: number;
  paidRuns: number;
  /** Architect leases; absent on older controllers. */
  architects?: DashboardArchitect[] | undefined;
  /** ADR-042 measurements; absent when the plugin reported nothing. */
  tokenEconomizer?: TokenEconomizerRow[] | undefined;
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
  architects: [
    { projectId: 'devweft', holder: 'claude/opus', epoch: 9, expiresAt: '2026-12-11T12:00:00Z', renewedAt: '2026-12-11T11:00:00Z', live: true },
  ],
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
 * Load the dashboard. A 404 or a 501 means the route/seam is absent
 * → fixtures (the caller shows the banner). A network failure is the
 * classified unreachable state — fixtures are never presented while
 * the controller cannot be reached (M10-05). A 200 with a
 * well-formed body is live. Anything else is an explicit failure.
 */
export async function loadDashboard(): Promise<DashboardLoadResult> {
  let res: Response;
  try {
    res = await fetch('/v1/dashboard', { headers: { accept: 'application/json' } });
  } catch {
    return { ok: false, failure: classifyFailure({ kind: 'network' }) };
  }
  if (res.status === 404 || res.status === 501) {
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
  leased: 'Leased',
  'awaiting-review': 'Awaiting review',
  review: 'In review',
  failed: 'Failed',
  done: 'Done',
  completed: 'Done',
  queued: 'Queued',
  pending: 'Pending',
  draft: 'Draft',
  blocked: 'Blocked',
  // Controller verified lifecycle (controller.ts ALLOWED): a pass
  // moves awaiting-review → reviewed → integrated; approved-merge
  // is the owner's final state. Labels say more than the raw key.
  reviewed: 'Reviewed',
  integrated: 'Integrated',
  'approved-merge': 'Approved for merge',
};

/** Dashboard auto-refresh cadence (M10-05): reload every 10 s, plus
 * immediately on task events over the existing SSE stream. */
export const DASHBOARD_POLL_MS = 10_000;

/**
 * Whether a parsed `/v1/events` message should refresh the dashboard
 * (M10-05): a task/attempt lifecycle event, or an event carrying a
 * taskId. Heartbeats, log lines and malformed values never refresh.
 * Pure so the wiring stays testable without an EventSource.
 */
export function isTaskEventRefresh(value: unknown): boolean {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const event = value as { kind?: unknown; taskId?: unknown; payload?: unknown };
  const kind = typeof event.kind === 'string' ? event.kind : '';
  if (kind.includes('task') || kind.includes('attempt')) return true;
  if (typeof event.taskId === 'string' && event.taskId !== '') return true;
  const payload = event.payload;
  if (typeof payload === 'object' && payload !== null && !Array.isArray(payload)) {
    const taskId = (payload as { taskId?: unknown }).taskId;
    if (typeof taskId === 'string' && taskId !== '') return true;
  }
  return false;
}

export type BoardColumnKind = 'cards' | 'link' | 'empty';

export interface BoardColumn {
  state: string;
  label: string;
  /** Total tasks in this state (`taskCounts[state]`, else the card count). */
  count: number;
  agents: DashboardAgent[];
  /**
   * `cards` — agent cards render; `link` — a positive count with no
   * cards (the live builder only cards leased/running tasks), so the
   * column shows the count with a "view in Tasks" link instead of
   * claiming the state is empty; `empty` — a genuine zero.
   */
  kind: BoardColumnKind;
}

/**
 * Board columns (M10-05 architect fix): one per state in `taskCounts`
 * (fixture/key order preserved), with any agent-only states appended.
 * Pure — the view only renders the model.
 */
export function boardColumnModel(data: Dashboard): BoardColumn[] {
  const byState = new Map<string, DashboardAgent[]>();
  for (const agent of data.agents) {
    const list = byState.get(agent.state) ?? [];
    list.push(agent);
    byState.set(agent.state, list);
  }
  const order = Object.keys(data.taskCounts);
  for (const s of byState.keys()) if (!order.includes(s)) order.push(s);
  return order.map((state) => {
    const agents = byState.get(state) ?? [];
    const count = data.taskCounts[state] ?? agents.length;
    const kind: BoardColumnKind = agents.length > 0 ? 'cards' : count > 0 ? 'link' : 'empty';
    return { state, label: STATE_LABELS[state] ?? state, count, agents, kind };
  });
}

export interface StateMeta {
  className: string;
  label: string;
}

/**
 * Overview metrics (R-H01 / MM-14, DESIGN §06): verified tasks,
 * running workers, ready reviews, blocked tasks — every value from
 * `taskCounts` (the authoritative per-state counts the server
 * builds over ALL projects) or, for running workers, additionally
 * the live agent list. taskCounts groups real rows, so once it has
 * any key a missing state is a true 0; an EMPTY taskCounts (no task
 * data) is unknown (`null`), never a guessed zero. Pure so the
 * view only renders the model and tests pin the honesty rules.
 */
export type OverviewMetricKey = 'verified' | 'running' | 'review' | 'blocked';

export interface OverviewMetric {
  key: OverviewMetricKey;
  label: string;
  /** Real count, or null when the payload carries no such state. */
  value: number | null;
  /** Tasks-view state filter the tile drills into (null = no drill). */
  drillState: string | null;
}

function countOf(data: Dashboard, states: readonly string[]): number | null {
  // The server builds taskCounts by grouping real task rows, so a state with no
  // tasks has no key: once any count exists, a missing state is a true 0. Only an
  // empty taskCounts (no task data at all) is unknown.
  if (Object.keys(data.taskCounts).length === 0) return null;
  let total = 0;
  for (const s of states) total += data.taskCounts[s] ?? 0;
  return total;
}

/** One stage of the Overview's orchestration flow (R-H03; DESIGN.md §06, brand guide §03). */
export interface FlowStage {
  key: 'plan' | 'implement' | 'review' | 'verified';
  label: string;
  /** Real count from taskCounts, or null when the controller reported none. */
  value: number | null;
  drillState: string;
}

/** Plan -> Implement -> Review -> Verified, counted from the controller's real task states. */
export function flowStages(data: Dashboard): FlowStage[] {
  return [
    { key: 'plan', label: 'Plan', value: countOf(data, ['draft', 'ready']), drillState: 'ready' },
    { key: 'implement', label: 'Implement', value: countOf(data, ['leased', 'running']), drillState: 'running' },
    { key: 'review', label: 'Review', value: countOf(data, ['awaiting-review']), drillState: 'awaiting-review' },
    { key: 'verified', label: 'Verified', value: countOf(data, ['done', 'completed', 'reviewed', 'integrated', 'approved-merge']), drillState: 'done' },
  ];
}

export function overviewMetrics(data: Dashboard): OverviewMetric[] {
  const runningAgents = data.agents.filter((a) => a.state === 'running' || a.state === 'leased').length;
  const runningFromCounts = countOf(data, ['leased', 'running']);
  return [
    {
      key: 'verified',
      label: 'Verified tasks',
      // The controller's verified lifecycle is
      // awaiting-review → reviewed → integrated → approved-merge
      // (controller.ts ALLOWED); `done`/`completed` are the tasks
      // view's display aliases for the same states. Count every real
      // key so a task that reached review-pass shows a number, while
      // an absent state stays unknown (null), never a guessed zero.
      value: countOf(data, ['done', 'completed', 'reviewed', 'integrated', 'approved-merge']),
      drillState: 'done',
    },
    {
      key: 'running',
      label: 'Running workers',
      // taskCounts is authoritative; the agent list is live truth for
      // leased/running only.taskCounts first, agents as fallback.
      value: runningFromCounts ?? (data.agents.length > 0 ? runningAgents : null),
      drillState: 'running',
    },
    {
      key: 'review',
      label: 'Ready for review',
      value: countOf(data, ['awaiting-review', 'review']),
      drillState: 'awaiting-review',
    },
    {
      key: 'blocked',
      label: 'Blocked tasks',
      value: countOf(data, ['blocked']),
      drillState: 'blocked',
    },
  ];
}

/** One persistent "needs attention" entry (DESIGN §06 L112). */
export interface AttentionItem {
  key: string;
  text: string;
  /** Task to open when activated (escalation), else undefined. */
  taskId?: string;
  /** Tasks-view state filter to open when activated. */
  drillState?: string;
}

/**
 * Needs-attention items from the dashboard payload only (R-H01):
 * ready reviews, blocked tasks, and the latest escalation. The
 * first-run setup banner stays the caller's separate concern
 * (discovery-driven). Empty result renders the honest
 * "Nothing needs attention right now" line in the view.
 */
export function attentionItems(data: Dashboard): AttentionItem[] {
  const items: AttentionItem[] = [];
  const review = countOf(data, ['awaiting-review', 'review']);
  if (review !== null && review > 0) {
    items.push({
      key: 'review',
      text: `${review} task${review === 1 ? '' : 's'} ready for review`,
      drillState: 'awaiting-review',
    });
  }
  const blocked = countOf(data, ['blocked']);
  if (blocked !== null && blocked > 0) {
    items.push({
      key: 'blocked',
      text: `${blocked} blocked task${blocked === 1 ? '' : 's'}`,
      drillState: 'blocked',
    });
  }
  const latest = data.recentEscalations[0];
  if (latest) {
    items.push({
      key: 'escalation',
      text: `Latest escalation on ${latest.taskId}: ${latest.reason}`,
      taskId: latest.taskId,
    });
  }
  return items;
}

/**
 * Honest provider health copy (DESIGN §03: never an optimistic
 * "Healthy" from thin telemetry; the seam's `healthy: true` means
 * only "signed in, no active limit pause reported" — serve.ts
 * dashboardView). Symbol + label, never colour alone. Quota percent
 * exists only when the seam reports one (live build: always null).
 */
export interface ProviderHealthCopy {
  label: string;
  symbol: string;
  className: string;
}

export function providerHealthCopy(p: DashboardProvider): ProviderHealthCopy {
  if (p.healthy === true) {
    return { label: 'Signed in — no limit pause reported', symbol: '✓', className: 'state-done' };
  }
  if (p.healthy === false) {
    return { label: 'Limit paused', symbol: '!', className: 'state-failed' };
  }
  return { label: 'Unknown', symbol: '?', className: 'state-neutral' };
}

export interface ArchitectCopy {
  holder: string;
  epochLabel: string;
  status: 'Live lease' | 'Lease expired' | 'Vacant';
  className: string;
}

/** Honest architect copy (R-H04): status is re-derived from `expiresAt` at `nowMs`, never trusted from a stale `live`. */
export function architectCopy(entry: DashboardArchitect, nowMs: number): ArchitectCopy {
  const epochLabel = `epoch ${entry.epoch}`;
  if (entry.holder === null) return { holder: 'No holder', epochLabel, status: 'Vacant', className: 'state-neutral' };
  const live = entry.live && Date.parse(entry.expiresAt) > nowMs;
  return live
    ? { holder: entry.holder, epochLabel, status: 'Live lease', className: 'state-done' }
    : { holder: entry.holder, epochLabel, status: 'Lease expired', className: 'state-waiting' };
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
    // Controller verified states share the done styling.
    case 'reviewed':
    case 'integrated':
    case 'approved-merge':
      return { className: 'state-done', label };
    default:
      return { className: 'state-neutral', label };
  }
}
