// Same-origin client for the consumed /v1 contract (M5-01, ADR-018).
// Every failure is classified into an explicit UI state (failure.ts);
// the session cookie is HttpOnly — this code never reads it.
import { classifyFailure, type FailureState } from './failure.ts';
import type { PluginCommandBody, PluginDetailView, PluginIntakeView } from './plugins.ts';

export type { PluginCommandBody, PluginDetailView, PluginIntakeView } from './plugins.ts';

export interface TaskSummary {
  id: string;
  projectId: string;
  status: string;
  title?: string | null;
  objective?: string | null;
  /**
   * Model/role chips for the Tasks table (M9-01 correction 1). The
   * task routes do not carry these yet (store `TaskRow` has no model
   * or role field), so they are absent on real responses and the
   * table shows "unknown" instead of guessing.
   */
  model?: string | null;
  role?: string | null;
  attempt?: number;
  /** Epoch ms from the store row (`created_at`/`updated_at`). */
  createdAt?: number;
  updatedAt?: number;
}

export interface TaskDetail extends TaskSummary {
  leaseToken?: number | null;
  expiry?: number | null;
}

export interface StoredEventView {
  id: number;
  projectId: string | null;
  taskId: string | null;
  kind: string;
  actor: string;
  payload: unknown;
  createdAt: number;
}

export type ApiResult<T> = { ok: true; value: T } | { ok: false; failure: FailureState };

// Correction 3: an empty collection is a VALID result, not a failure —
// each view renders its own contextual empty state (project name +
// CLI hint). The generic 'empty' failure classification stays for
// views that have no contextual copy, but list endpoints no longer
// force every view through "Empty / Nothing here yet".

async function getJson(path: string): Promise<ApiResult<unknown>> {
  let res: Response;
  try {
    res = await fetch(path, { headers: { accept: 'application/json' } });
  } catch {
    return { ok: false, failure: classifyFailure({ kind: 'network' }) };
  }
  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    body = null;
  }
  const envelope = body as { error?: { code?: string; message?: string } } | null;
  if (!res.ok || envelope?.error) {
    const code = envelope?.error?.code ?? 'unknown';
    const message = envelope?.error?.message ?? `request failed (${res.status})`;
    return { ok: false, failure: classifyFailure({ kind: 'envelope', status: res.status, code, message }) };
  }
  return { ok: true, value: body };
}

export async function listTasks(projectId: string): Promise<ApiResult<TaskSummary[]>> {
  const result = await getJson(`/v1/tasks?project=${encodeURIComponent(projectId)}`);
  if (!result.ok) return result;
  const body = result.value as { tasks?: TaskSummary[] };
  return { ok: true, value: body.tasks ?? [] };
}

export async function getTask(id: string): Promise<ApiResult<TaskDetail>> {
  const result = await getJson(`/v1/tasks/${encodeURIComponent(id)}`);
  if (!result.ok) return result;
  return { ok: true, value: result.value as TaskDetail };
}

/** The session's granted scopes. Cookie sessions are local today (admit.ts). */
export async function sessionScopes(): Promise<readonly string[]> {
  const result = await getJson('/v1/version');
  return result.ok ? ['local'] : [];
}

/** The recorded diff text for a task (M5-02): '' when none is recorded. */
export async function getTaskDiff(taskId: string): Promise<ApiResult<string>> {
  const result = await getJson(`/v1/tasks/${encodeURIComponent(taskId)}/diff`);
  if (!result.ok) return result;
  const body = result.value as { diff?: unknown };
  return { ok: true, value: typeof body.diff === 'string' ? body.diff : '' };
}

export interface SkillIntakeView {
  id: string;
  sourceName: string;
  origin: string;
  licence: string;
  status: string;
}

/** Skill intakes awaiting review (M5-02): existing read route, ?status=review. */
export async function listReviewSkills(): Promise<ApiResult<SkillIntakeView[]>> {
  const result = await getJson('/v1/skills?status=review');
  if (!result.ok) return result;
  const body = result.value as { skills?: SkillIntakeView[] };
  return { ok: true, value: body.skills ?? [] };
}

/** POST one skill decision; the server envelope is authoritative. */
export async function postSkillDecision(
  intakeId: string,
  command: 'approve' | 'reject',
): Promise<ApiResult<unknown>> {
  let res: Response;
  try {
    res = await fetch(`/v1/skills/${encodeURIComponent(intakeId)}/commands`, {
      method: 'POST',
      headers: { accept: 'application/json', 'content-type': 'application/json' },
      body: JSON.stringify({ command }),
    });
  } catch {
    return { ok: false, failure: classifyFailure({ kind: 'network' }) };
  }
  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    body = null;
  }
  const envelope = body as { error?: { code?: string; message?: string } } | null;
  if (!res.ok || envelope?.error) {
    const code = envelope?.error?.code ?? 'unknown';
    const message = envelope?.error?.message ?? `request failed (${res.status})`;
    return { ok: false, failure: classifyFailure({ kind: 'envelope', status: res.status, code, message }) };
  }
  return { ok: true, value: body };
}

/** Plugin intakes (M8-03): every state — approve/reject need decidable rows, revoke needs approved ones. */
export async function listPlugins(): Promise<ApiResult<PluginIntakeView[]>> {
  const result = await getJson('/v1/plugins');
  if (!result.ok) return result;
  const body = result.value as { plugins?: PluginIntakeView[] };
  return { ok: true, value: body.plugins ?? [] };
}

/** One plugin's approval detail (M8-03): declared capabilities + findings. */
export async function getPlugin(id: string): Promise<ApiResult<PluginDetailView>> {
  const result = await getJson(`/v1/plugins/${encodeURIComponent(id)}`);
  if (!result.ok) return result;
  return { ok: true, value: (result.value as { plugin: PluginDetailView }).plugin };
}

/** POST one plugin decision; the server envelope is authoritative. */
export async function postPluginCommand(id: string, body: PluginCommandBody): Promise<ApiResult<unknown>> {
  let res: Response;
  try {
    res = await fetch(`/v1/plugins/${encodeURIComponent(id)}/commands`, {
      method: 'POST',
      headers: { accept: 'application/json', 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    return { ok: false, failure: classifyFailure({ kind: 'network' }) };
  }
  let parsed: unknown = null;
  try {
    parsed = await res.json();
  } catch {
    parsed = null;
  }
  const envelope = parsed as { error?: { code?: string; message?: string } } | null;
  if (!res.ok || envelope?.error) {
    const code = envelope?.error?.code ?? 'unknown';
    const message = envelope?.error?.message ?? `request failed (${res.status})`;
    return { ok: false, failure: classifyFailure({ kind: 'envelope', status: res.status, code, message }) };
  }
  return { ok: true, value: parsed };
}

export interface LicenceEntryView {
  name: string;
  version: string;
  license: string;
}

/** Third-party notices entries (M5-02): identical to the CLI's parser output. */
export async function getLicences(): Promise<ApiResult<LicenceEntryView[]>> {
  const result = await getJson('/v1/about/licences');
  if (!result.ok) return result;
  const body = result.value as { licences?: LicenceEntryView[] };
  return { ok: true, value: body.licences ?? [] };
}

/** POST an approval decision; the server envelope is authoritative. */
export async function postApproval(taskId: string, decision: 'merge' | 'reject'): Promise<ApiResult<unknown>> {
  let res: Response;
  try {
    res = await fetch(`/v1/tasks/${encodeURIComponent(taskId)}/approve-${decision}`, {
      method: 'POST',
      headers: { accept: 'application/json', 'content-type': 'application/json' },
      body: JSON.stringify({}),
    });
  } catch {
    return { ok: false, failure: classifyFailure({ kind: 'network' }) };
  }
  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    body = null;
  }
  const envelope = body as { error?: { code?: string; message?: string } } | null;
  if (!res.ok || envelope?.error) {
    const code = envelope?.error?.code ?? 'unknown';
    const message = envelope?.error?.message ?? `request failed (${res.status})`;
    return { ok: false, failure: classifyFailure({ kind: 'envelope', status: res.status, code, message }) };
  }
  return { ok: true, value: body };
}
