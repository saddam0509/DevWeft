// Project detail client (R-N03; DW-004, DW-014, DW-015; ADR-018/028):
// the remote/push/GitHub/onboarding/removal writes the controller
// already exposes. Bodies come from project-detail-model.ts (pure,
// credential-free); writes reuse api.ts `sendJson` so envelope
// refusals ride along verbatim. Push and GitHub refusals are HTTP 200
// domain outcomes (`ok:false`) — mapped to values, not failures.
import { withReconfirm } from './phone.ts';
import { classifyFailure } from './failure.ts';
import { sendJson, type ApiResult } from './api.ts';
import {
  connectBody,
  onboardingBody,
  parseRemote,
  scopesBody,
  type ConnectFormInput,
  type GithubOutcomeView,
  type OnboardingChoiceView,
  type ImportSourceView,
  type PushOutcomeView,
  type RemoteView,
} from './project-detail-model.ts';

export type { GithubOutcomeView, PushOutcomeView, RemoteView } from './project-detail-model.ts';

/**
 * Detail writes prefer the controller's verbatim envelope text: a
 * domain refusal (e.g. the onboarding issue-import scope gate, HTTP
 * 403 with a `refused` body) must read as that refusal, not as the
 * generic not-admitted state the app-wide classifier maps 403s to.
 */
function withServerMessage<T extends { ok: boolean }>(
  result: T & { serverMessage?: string | undefined },
): T & { serverMessage?: string | undefined } {
  if (!result.ok && result.serverMessage) {
    const failure = (result as unknown as { failure: { kind: string } }).failure;
    if (failure.kind === 'not-admitted') {
      return { ...result, failure: { kind: 'error', message: result.serverMessage, retryable: false } } as T & { serverMessage?: string | undefined };
    }
  }
  return result;
}

/** `GET /v1/remotes/:projectId` — 404 means "no remote", a null value. */
export async function getRemote(projectId: string): Promise<ApiResult<RemoteView | null>> {
  let res: Response;
  try {
    res = await fetch(`/v1/remotes/${encodeURIComponent(projectId)}`, { headers: { accept: 'application/json' } });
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
  if (res.status === 404 && envelope?.error?.code === 'not-found') return { ok: true, value: null };
  const remote = res.ok && !envelope?.error ? parseRemote(body) : null;
  if (remote === null) {
    const code = envelope?.error?.code ?? 'unknown';
    const message = envelope?.error?.message ?? `request failed (${res.status})`;
    return { ok: false, failure: classifyFailure({ kind: 'envelope', status: res.status, code, message }) };
  }
  return { ok: true, value: remote };
}

/** `POST /v1/remotes` (local scope): connect or replace the remote record. */
export async function connectRemote(
  input: ConnectFormInput,
): Promise<ApiResult<RemoteView> & { serverMessage?: string | undefined }> {
  const result = await sendJson('/v1/remotes', 'POST', connectBody(input));
  if (!result.ok) return withServerMessage(result);
  const remote = parseRemote(result.value);
  if (remote === null) {
    return {
      ok: false,
      failure: classifyFailure({ kind: 'envelope', status: 502, code: 'malformed-response', message: 'The controller responded without a confirmed remote; reload the page and try again.' }),
    };
  }
  return { ok: true, value: remote };
}

/** `POST /v1/remotes/:projectId/commands` { command:'scopes' } (local scope). */
export async function setRemoteScopes(
  projectId: string,
  scopes: readonly string[],
): Promise<ApiResult<RemoteView> & { serverMessage?: string | undefined }> {
  const result = await sendJson(`/v1/remotes/${encodeURIComponent(projectId)}/commands`, 'POST', scopesBody(scopes));
  if (!result.ok) return withServerMessage(result);
  const remote = parseRemote(result.value);
  if (remote === null) {
    return {
      ok: false,
      failure: classifyFailure({ kind: 'envelope', status: 502, code: 'malformed-response', message: 'The controller responded without a confirmed remote; reload the page and try again.' }),
    };
  }
  return { ok: true, value: remote };
}

/** `POST /v1/remotes/:projectId/commands` { command:'disconnect' } (local scope). */
export async function disconnectRemote(
  projectId: string,
): Promise<ApiResult<boolean> & { serverMessage?: string | undefined }> {
  const result = await sendJson(`/v1/remotes/${encodeURIComponent(projectId)}/commands`, 'POST', { command: 'disconnect' });
  if (!result.ok) return withServerMessage(result);
  return { ok: true, value: (result.value as { disconnected?: unknown }).disconnected === true };
}

function asPushOutcome(body: unknown): PushOutcomeView {
  const b = (typeof body === 'object' && body !== null ? body : {}) as Record<string, unknown>;
  if (b.ok === true) {
    return {
      ok: true,
      ref: typeof b.ref === 'string' ? b.ref : '',
      commit: typeof b.commit === 'string' ? b.commit : '',
    };
  }
  if (typeof b.reason === 'string') return { ok: false, reason: b.reason };
  return {
    ok: false,
    kind: typeof b.kind === 'string' ? b.kind : 'network',
    detail: typeof b.detail === 'string' ? b.detail : 'push failed',
  };
}

/** `POST /v1/projects/:id/push` (local scope): one branch, one attempt. */
export async function pushProjectBranch(
  projectId: string,
  repositoryPath: string,
  ref: string,
): Promise<ApiResult<PushOutcomeView> & { serverMessage?: string | undefined }> {
  const result = await sendJson(`/v1/projects/${encodeURIComponent(projectId)}/push`, 'POST', { ref, repositoryPath });
  if (!result.ok) return withServerMessage(result);
  return { ok: true, value: asPushOutcome(result.value) };
}

export type GithubOpInput =
  | { op: 'open-pr'; branch: string }
  | { op: 'read-issues' }
  | { op: 'comment-issues'; issue: number; body: string };

function asGithubOutcome(body: unknown): GithubOutcomeView {
  const b = (typeof body === 'object' && body !== null ? body : {}) as Record<string, unknown>;
  if (b.ok === true) {
    if (typeof b.url === 'string') return { ok: true, url: b.url };
    if (Array.isArray(b.issues)) return { ok: true, issues: b.issues };
    if (typeof b.issue === 'number') return { ok: true, issue: b.issue };
  }
  return {
    ok: false,
    reason: typeof b.reason === 'string' ? b.reason : 'unexpected-op',
    ...(typeof b.detail === 'string' ? { detail: b.detail } : {}),
  };
}

/** `POST /v1/projects/:id/github` (local scope): scope-gated gh operations. */
export async function runGithubOp(
  projectId: string,
  input: GithubOpInput,
): Promise<ApiResult<GithubOutcomeView> & { serverMessage?: string | undefined }> {
  const result = await sendJson(`/v1/projects/${encodeURIComponent(projectId)}/github`, 'POST', input);
  if (!result.ok) return withServerMessage(result);
  return { ok: true, value: asGithubOutcome(result.value) };
}

export interface OnboardingOutcomeView {
  choice: string;
  imported: { source: string; sourceRef: string; taskId: string; created: boolean }[];
  tasks: string[];
  sync?: { added: number; updated: number; removed: number; skipped: number };
}

function asOnboardingOutcome(body: unknown): OnboardingOutcomeView {
  const b = (typeof body === 'object' && body !== null ? body : {}) as Record<string, unknown>;
  const imported = Array.isArray(b.imported)
    ? b.imported.filter((i): i is OnboardingOutcomeView['imported'][number] =>
        typeof i === 'object' && i !== null && typeof (i as { taskId?: unknown }).taskId === 'string')
    : [];
  const syncRaw = (typeof b.sync === 'object' && b.sync !== null ? b.sync : {}) as Record<string, unknown>;
  const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
  return {
    choice: typeof b.choice === 'string' ? b.choice : '',
    imported,
    tasks: Array.isArray(b.tasks) ? b.tasks.filter((t): t is string => typeof t === 'string') : [],
    ...(b.sync !== undefined
      ? { sync: { added: num(syncRaw.added), updated: num(syncRaw.updated), removed: num(syncRaw.removed), skipped: num(syncRaw.skipped) } }
      : {}),
  };
}

/** `POST /v1/projects/:id/onboarding` (local + human principal; DW-015). */
export async function runOnboarding(
  projectId: string,
  input: { choice: OnboardingChoiceView; source?: ImportSourceView; path?: string },
): Promise<ApiResult<OnboardingOutcomeView> & { serverMessage?: string | undefined }> {
  const result = await sendJson(
    `/v1/projects/${encodeURIComponent(projectId)}/onboarding`,
    'POST',
    onboardingBody(input),
  );
  if (!result.ok) return withServerMessage(result);
  return { ok: true, value: asOnboardingOutcome(result.value) };
}

/** `DELETE /v1/projects/:id` (local + human principal; DW-004). */
export async function removeProject(
  projectId: string,
): Promise<ApiResult<{ id: string }> & { serverMessage?: string | undefined }> {
  const result = await withReconfirm('project-remove', (h) => sendJson(`/v1/projects/${encodeURIComponent(projectId)}`, 'DELETE', undefined, h));
  if (!result.ok) return withServerMessage(result);
  const project = (result.value as { project?: { id?: unknown } }).project;
  return { ok: true, value: { id: typeof project?.id === 'string' ? project.id : projectId } };
}
