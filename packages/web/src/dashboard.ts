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
import { KNOWN_STATUSES, statusToneOf } from './status-tone.ts';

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

/** Shared server-computed overview KPIs (project-files-and-overview D1/D2). */
export interface OverviewView {
  projectId: string | null;
  reviewQueue: { count: number; oldestAgeMs: number | null } | null;
  firstPassRate: { passed: number; decided: number } | null;
  workerUtilisation: { active: number; capacity: number | null } | null;
  freeQuotaHeadroom: Array<{ accountId: string; remaining: number | null; unit: string | null }> | null;
  integrations: { today: number | null; trend: Array<{ day: string; count: number }> } | null;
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
  /** Shared overview KPIs; absent on older controllers (honest absence). */
  overview?: OverviewView | undefined;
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
export async function loadDashboard(projectId = ''): Promise<DashboardLoadResult> {
  let res: Response;
  try {
    const query = projectId === '' ? '' : `?projectId=${encodeURIComponent(projectId)}`;
    res = await fetch(`/v1/dashboard${query}`, { headers: { accept: 'application/json' } });
  } catch {
    return { ok: false, failure: classifyFailure({ kind: 'network' }) };
  }
  // With a projectId, 404 means an unknown project: an error, never fixtures.
  if ((res.status === 404 && projectId === '') || res.status === 501) {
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

/**
 * Human words for lifecycle states — state is never colour alone.
 * Derived from the single status-tone authority (R-H20) so labels
 * can never drift from the tone/symbol mapping; wording is identical
 * to the pre-R-H20 table for every previously known status.
 */
export const STATE_LABELS: Record<string, string> = Object.fromEntries(
  KNOWN_STATUSES.map((key) => [key, statusToneOf(key).label]),
);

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

export interface StateMeta {
  className: string;
  label: string;
}

/**
 * Overview metrics (R-H17, brand guide §03 mock; DESIGN §06): exactly
 * three tiles — Verified (verified/total), Running, Review — every
 * value from `taskCounts` (the authoritative per-state counts the
 * server builds over ALL projects). taskCounts groups real rows, so
 * once it has any key a missing state is a true 0; an EMPTY taskCounts
 * is unknown (`null`, shown `—`), never a guessed zero. Blocked is not
 * a tile: it is a Needs attention entry (`attentionItems`).
 */
export type OverviewMetricKey = 'verified' | 'running' | 'review';

export interface OverviewMetric {
  key: OverviewMetricKey;
  label: string;
  /** Real count, or null when the payload carries no task data. */
  value: number | null;
  /** Verified only: all tasks counted, or null when unknown. */
  total?: number | null;
  /** Text the tile shows: `—` when unknown. */
  display: string;
  /** Tasks-view state filter the tile drills into. */
  drillState: string;
}

const VERIFIED_STATES = ['done', 'completed', 'reviewed', 'integrated', 'approved-merge'] as const;

function countOf(data: Dashboard, states: readonly string[]): number | null {
  // The server builds taskCounts by grouping real task rows, so a state with no
  // tasks has no key: once any count exists, a missing state is a true 0. Only an
  // empty taskCounts (no task data at all) is unknown.
  if (Object.keys(data.taskCounts).length === 0) return null;
  let total = 0;
  for (const s of states) total += data.taskCounts[s] ?? 0;
  return total;
}

/** One stage of the Overview's dependency flow (R-H17; brand guide §03). */
export interface FlowStage {
  key: 'plan' | 'implement' | 'review';
  label: string;
  /** Real count from taskCounts (accessible name only), or null when unknown. */
  value: number | null;
  /** True for the single stage that has work in flight now. */
  active: boolean;
  drillState: string;
}

/**
 * Plan -> Implement -> Review. Only work in flight highlights a stage:
 * Implement while anything is leased/running, else Review while
 * anything awaits review, else nothing (queued plans are not in flight).
 */
export function flowStages(data: Dashboard): FlowStage[] {
  const implement = countOf(data, ['leased', 'running']);
  const review = countOf(data, ['awaiting-review']);
  const active = (implement ?? 0) > 0 ? 'implement' : (review ?? 0) > 0 ? 'review' : null;
  return [
    { key: 'plan', label: 'Plan', value: countOf(data, ['draft', 'ready']), active: false, drillState: 'ready' },
    { key: 'implement', label: 'Implement', value: implement, active: active === 'implement', drillState: 'running' },
    { key: 'review', label: 'Review', value: review, active: active === 'review', drillState: 'awaiting-review' },
  ];
}

/** One shared-overview KPI tile, rendered verbatim from `data.overview`. */
export interface OverviewKpiTile {
  key: 'review-age' | 'first-pass' | 'utilisation' | 'quota' | 'integrations';
  label: string;
  display: string;
  detail: string | null;
  drillState: string | null;
}

function formatAge(ms: number | null): string {
  if (ms === null) return '—';
  if (ms < 60_000) return `${Math.round(ms / 1000)}s`;
  if (ms < 3_600_000) return `${Math.round(ms / 60_000)}m`;
  if (ms < 86_400_000) return `${(ms / 3_600_000).toFixed(1)}h`;
  return `${(ms / 86_400_000).toFixed(1)}d`;
}

/**
 * KPI tiles from the server-computed `overview` (D7): rendered verbatim,
 * never derived client-side. A null KPI renders `—`; utilisation stays
 * visible as the active count with capacity `—` when no probe reports.
 * Absent `overview` (older controller) yields no tiles — honest absence.
 */
export function overviewKpiTiles(data: Dashboard): OverviewKpiTile[] {
  const ov = data.overview;
  if (!ov) return [];
  const tiles: OverviewKpiTile[] = [];

  if (ov.reviewQueue) {
    tiles.push({
      key: 'review-age',
      label: 'Oldest review',
      display: formatAge(ov.reviewQueue.oldestAgeMs),
      detail: `${ov.reviewQueue.count} waiting`,
      drillState: 'awaiting-review',
    });
  } else {
    tiles.push({ key: 'review-age', label: 'Oldest review', display: '—', detail: null, drillState: 'awaiting-review' });
  }

  if (ov.firstPassRate) {
    tiles.push({
      key: 'first-pass',
      label: 'First-pass',
      display: `${ov.firstPassRate.passed}/${ov.firstPassRate.decided}`,
      detail: 'first verdict decides',
      drillState: 'reviewed',
    });
  } else {
    tiles.push({ key: 'first-pass', label: 'First-pass', display: '—', detail: null, drillState: 'reviewed' });
  }

  if (ov.workerUtilisation) {
    const cap = ov.workerUtilisation.capacity;
    tiles.push({
      key: 'utilisation',
      label: 'Workers',
      display: `${ov.workerUtilisation.active}`,
      detail: cap === null ? 'capacity —' : `capacity ${cap}`,
      drillState: 'running',
    });
  } else {
    tiles.push({ key: 'utilisation', label: 'Workers', display: '—', detail: null, drillState: 'running' });
  }

  if (ov.freeQuotaHeadroom && ov.freeQuotaHeadroom.length > 0) {
    const reported = ov.freeQuotaHeadroom.filter((r) => r.remaining !== null);
    const first = reported[0];
    tiles.push({
      key: 'quota',
      label: 'Free quota',
      display: first ? `${first.remaining} ${first.unit ?? ''}`.trim() : '—',
      detail: `${ov.freeQuotaHeadroom.length} account${ov.freeQuotaHeadroom.length === 1 ? '' : 's'}`,
      drillState: null,
    });
  } else {
    tiles.push({ key: 'quota', label: 'Free quota', display: '—', detail: null, drillState: null });
  }

  if (ov.integrations) {
    const today = ov.integrations.today;
    tiles.push({
      key: 'integrations',
      label: 'Integrated today',
      display: today === null ? '—' : String(today),
      detail: '14-day trend below',
      drillState: 'integrated',
    });
  } else {
    tiles.push({ key: 'integrations', label: 'Integrated today', display: '—', detail: null, drillState: 'integrated' });
  }

  return tiles;
}

export function overviewMetrics(data: Dashboard): OverviewMetric[] {
  const show = (n: number | null): string => (n === null ? '—' : String(n));
  const verified = countOf(data, VERIFIED_STATES);
  const total = Object.keys(data.taskCounts).length === 0
    ? null
    : Object.values(data.taskCounts).reduce((sum, n) => sum + n, 0);
  const running = countOf(data, ['leased', 'running']);
  const review = countOf(data, ['awaiting-review', 'review']);
  return [
    { key: 'verified', label: 'Verified', value: verified, total, display: verified === null ? '—' : `${verified}/${total}`, drillState: 'done' },
    { key: 'running', label: 'Running', value: running, display: show(running), drillState: 'running' },
    { key: 'review', label: 'Review', value: review, display: show(review), drillState: 'awaiting-review' },
  ];
}

/** One Needs attention entry (R-H17, guide inspector): a mono chip plus one sentence. */
export interface AttentionItem {
  key: 'review' | 'blocked' | 'failed';
  chip: string;
  text: string;
  /** Tasks-view state filter the chip drills into. */
  drillState: string;
  tone: 'rev' | 'wait' | 'fail';
}

/**
 * Needs attention from the dashboard counts only: ready reviews,
 * blocked and failed tasks. Empty result renders the honest
 * "Nothing needs you right now." line in the view.
 */
export function attentionItems(data: Dashboard): AttentionItem[] {
  const items: AttentionItem[] = [];
  const review = countOf(data, ['awaiting-review', 'review']) ?? 0;
  if (review > 0) {
    items.push({ key: 'review', chip: `${review} review${review === 1 ? '' : 's'} ready`, text: 'Inspect evidence and changes before integration.', drillState: 'awaiting-review', tone: 'rev' });
  }
  const blocked = countOf(data, ['blocked']) ?? 0;
  if (blocked > 0) {
    items.push({ key: 'blocked', chip: `${blocked} blocked`, text: 'Resolve the missing dependency or input so work can continue.', drillState: 'blocked', tone: 'wait' });
  }
  const failed = countOf(data, ['failed']) ?? 0;
  if (failed > 0) {
    items.push({ key: 'failed', chip: `${failed} failed`, text: 'Read the failure evidence, then retry or reassign.', drillState: 'failed', tone: 'fail' });
  }
  return items;
}

/**
 * Guide status colour for a lifecycle state (.run .rev .wait .ok …),
 * used as coloured text. Legacy vocabulary kept for existing
 * consumers; delegates to the status-tone authority (R-H20):
 * verified -> 'ok', unknown -> 'idle'.
 */
export type StateTone = 'running' | 'review' | 'waiting' | 'ok' | 'ready' | 'failed' | 'idle';

export function stateTone(state: string): StateTone {
  switch (statusToneOf(state).tone) {
    case 'running': return 'running';
    case 'review': return 'review';
    case 'waiting': return 'waiting';
    case 'verified': return 'ok';
    case 'ready': return 'ready';
    case 'failed': return 'failed';
    default: return 'idle';
  }
}

/** The earliest provider quota recovery: a future limit-pause reset. */
export interface Recovery {
  provider: string;
  /** Epoch ms the pause ends (reset time reported by the controller). */
  at: number;
}

/**
 * Next recovery from `GET /v1/quota` rows (M2-09 quota view): the
 * earliest `limit-paused` account whose `pausedUntil` is still ahead.
 * Malformed rows are ignored; nothing paused is null, never a guess.
 */
export function nextRecovery(rows: unknown, now: number): Recovery | null {
  if (!Array.isArray(rows)) return null;
  let best: Recovery | null = null;
  for (const row of rows) {
    const r = row as { provider?: unknown; availability?: { state?: unknown; pausedUntil?: unknown } } | null;
    const until = r?.availability?.pausedUntil;
    if (r?.availability?.state !== 'limit-paused' || typeof until !== 'number' || typeof r.provider !== 'string') continue;
    if (until > now && (best === null || until < best.at)) best = { provider: r.provider, at: until };
  }
  return best;
}

/** Load the quota rows (read scope, paginated contract). Any failure is "no recovery known" (null). */
export async function loadQuotaRows(): Promise<unknown[] | null> {
  try {
    const res = await fetch('/v1/quota', { headers: { accept: 'application/json' } });
    if (!res.ok) return null;
    const body = (await res.json()) as { rows?: unknown };
    return Array.isArray(body?.rows) ? body.rows : null;
  } catch {
    return null;
  }
}

/** Compact provider line for the rail (same honesty as providerHealthCopy). */
export function providerStatus(p: DashboardProvider): { label: string; tone: 'ok' | 'wait' | 'idle' } {
  if (p.healthy === true) return { label: 'signed in', tone: 'ok' };
  if (p.healthy === false) return { label: 'paused', tone: 'wait' };
  return { label: 'unknown', tone: 'idle' };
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

/**
 * Blocked-state label (R-N01, design §6): an owner hold reads
 * "On hold", any other block reads plain "Blocked". The chip
 * renders the status-tone symbol ("!"), so the label must not repeat it.
 */
export function blockedLabel(reason: string | null | undefined): string {
  return typeof reason === 'string' && reason.startsWith('owner-hold') ? 'On hold' : 'Blocked';
}

/**
 * CSS class + label for a lifecycle state (symbol is added by the
 * view from status-tone). Delegates to the authority (R-H20);
 * class names are byte-identical to the pre-R-H20 mapping.
 */
export function stateMeta(state: string): StateMeta {
  const { tone, label } = statusToneOf(state);
  switch (tone) {
    case 'running':
      return { className: 'state-running', label };
    case 'review':
      return { className: 'state-review', label };
    case 'failed':
      return { className: 'state-failed', label };
    case 'verified':
      return { className: 'state-done', label };
    default:
      return { className: 'state-neutral', label };
  }
}
