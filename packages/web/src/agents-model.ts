// Agents page model (R-H06): GET /v1/supervision client and labels.
// The route answers 501/404 when the supervision seam is absent; that
// is "not available on this controller", never an empty success.
import { classifyFailure, type FailureState } from './failure.ts';
import type { DashboardAgent } from './dashboard.ts';

export interface SupervisionRunning {
  taskId: string;
  attempt: number;
  owner: string | null;
  projectId: string;
  /** Epoch ms from the controller (ISO strings also accepted). */
  lastActivityAt: number | string | null;
  idleMs: number | null;
}

export interface SupervisionIncident {
  id: number | string;
  kind: string;
  taskId: string;
  projectId: string;
  /** Epoch ms from the controller. */
  at: number | string;
  attempt: number | null;
  reason: string | null;
  idleMs: number | null;
}

export interface Supervision {
  generatedAt: number | string;
  running: SupervisionRunning[];
  recent: SupervisionIncident[];
}

export type SupervisionLoadResult =
  | { ok: true; available: true; data: Supervision }
  | { ok: true; available: false }
  | { ok: false; failure: FailureState };

export function parseSupervision(body: unknown): Supervision | null {
  if (typeof body !== 'object' || body === null) return null;
  const v = body as Record<string, unknown>;
  if (!Array.isArray(v.running) || !Array.isArray(v.recent)) return null;
  return {
    generatedAt: typeof v.generatedAt === 'string' || typeof v.generatedAt === 'number' ? v.generatedAt : '',
    running: v.running as SupervisionRunning[],
    recent: v.recent as SupervisionIncident[],
  };
}

export async function loadSupervision(): Promise<SupervisionLoadResult> {
  let res: Response;
  try {
    res = await fetch('/v1/supervision', { headers: { accept: 'application/json' } });
  } catch {
    return { ok: false, failure: classifyFailure({ kind: 'network' }) };
  }
  if (res.status === 501 || res.status === 404) return { ok: true, available: false };
  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    body = null;
  }
  const envelope = body as { error?: { code?: string; message?: string } } | null;
  const data = res.ok && !envelope?.error ? parseSupervision(body) : null;
  if (data === null) {
    const code = envelope?.error?.code ?? 'unknown';
    const message = envelope?.error?.message ?? `request failed (${res.status})`;
    return { ok: false, failure: classifyFailure({ kind: 'envelope', status: res.status, code, message }) };
  }
  return { ok: true, available: true, data };
}

const INCIDENT_LABELS: Record<string, string> = {
  'attempt-stalled': 'Stalled',
  'attempt-exit': 'Exited',
  'supervision.escalated': 'Escalated',
};

export function incidentLabel(kind: string): string {
  return INCIDENT_LABELS[kind] ?? kind;
}

export function idleLabel(idleMs: number | null | undefined): string {
  if (typeof idleMs !== 'number' || !Number.isFinite(idleMs) || idleMs < 0) return '—';
  const s = Math.floor(idleMs / 1000);
  if (s < 60) return `idle ${s} s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `idle ${m} min`;
  return `idle ${Math.floor(m / 60)} h`;
}

/** Clean exits are not incidents (R-H07): the supervision feed also lists completed attempts. */
const CLEAN_EXIT_REASONS = new Set(['completed', 'exited']);

export function incidentsOf(recent: readonly SupervisionIncident[]): SupervisionIncident[] {
  return recent.filter((e) => !(e.kind === 'attempt-exit' && CLEAN_EXIT_REASONS.has(e.reason ?? '')));
}

export interface WorkerRow extends SupervisionRunning {
  role: string | null;
  model: string | null;
  startedAt: string | null;
}

/** Running attempts joined with the dashboard's role/model/start by task id (R-H19); unknown stays null. */
export function workerRows(running: readonly SupervisionRunning[], agents: readonly DashboardAgent[]): WorkerRow[] {
  return running.map((r) => {
    const a = agents.find((x) => x.taskId === r.taskId);
    return { ...r, role: a?.role ?? null, model: a?.model ?? null, startedAt: a?.startedAt ?? null };
  });
}
