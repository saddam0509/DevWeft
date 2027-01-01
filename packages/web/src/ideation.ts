// Idea & Spec chat client (ai-requirements-chat-and-spec-pipeline): typed
// wrappers over the local-scope /v1/ideation/* routes. Refusals carry the
// controller message verbatim; nothing here calls a provider directly.
import { getJsonShared } from './http-get.ts';
import { sendJson } from './api.ts';

export interface IdeationSessionView {
  id: string;
  projectId: string | null;
  title: string;
  adapter: string;
  model: string;
  baseUrl: string | null;
  command: string | null;
  costClass: string;
  policy: string;
  createdAt: number;
  updatedAt: number;
}

export interface IdeationMessageView {
  id: number;
  sessionId: string;
  role: string;
  content: string;
  createdAt: number;
}

export interface IdeationDetailView {
  session: IdeationSessionView;
  messages: IdeationMessageView[];
}

export type IdeationResult<T> = {
  ok: true; value: T;
} | {
  ok: false; message: string; detail?: string;
};

/** The first lines of openspec's validation output from a failed draft/sync body, for the panel. */
export function failureDetail(body: unknown, max = 10): string | undefined {
  const b = body as { error?: { issues?: unknown }; validation?: { output?: unknown } } | null | undefined;
  const raw = typeof b?.error?.issues === 'string' ? b.error.issues : typeof b?.validation?.output === 'string' ? b.validation.output : '';
  const lines = raw.split('\n').map((l) => l.trim()).filter(Boolean).slice(0, max);
  return lines.length > 0 ? lines.join('\n') : undefined;
}

async function postIdeation<T>(path: string, body: unknown): Promise<IdeationResult<T>> {
  const res = await sendJson(path, 'POST', body);
  if (!res.ok) {
    const detail = failureDetail(res.value);
    return { ok: false, message: res.serverMessage ?? res.failure.message, ...(detail ? { detail } : {}) };
  }
  return { ok: true, value: res.value as T };
}

async function getIdeation<T>(path: string): Promise<IdeationResult<T>> {
  const res = await getJsonShared(path);
  if (!res.ok) return { ok: false, message: res.failure.message };
  return { ok: true, value: res.value as T };
}

export async function listIdeationSessions(): Promise<IdeationResult<IdeationSessionView[]>> {
  const res = await getIdeation<{ sessions?: IdeationSessionView[] }>('/v1/ideation/sessions');
  if (!res.ok) return res;
  return { ok: true, value: Array.isArray(res.value.sessions) ? res.value.sessions : [] };
}

export interface CreateIdeationSessionInput {
  title?: string;
  projectId?: string;
  adapter: 'http-openai' | 'http-anthropic' | 'native-cli';
  model: string;
  baseUrl?: string;
  command?: string;
  costClass: 'free' | 'paid' | 'unknown';
  policy: 'free-only' | 'any';
}

export function createIdeationSession(input: CreateIdeationSessionInput): Promise<IdeationResult<IdeationDetailView>> {
  return postIdeation<IdeationDetailView>('/v1/ideation/sessions', input);
}

export function getIdeationSession(id: string): Promise<IdeationResult<IdeationDetailView>> {
  return getIdeation<IdeationDetailView>(`/v1/ideation/sessions/${encodeURIComponent(id)}`);
}

export type IdeationRouteInput = Omit<CreateIdeationSessionInput, 'title' | 'projectId'>;

/** Switch an existing chat to another provider/model (web-chat-workspace); policy-gated server-side. */
export function updateIdeationRoute(id: string, input: IdeationRouteInput): Promise<IdeationResult<IdeationDetailView>> {
  return postIdeation<IdeationDetailView>(`/v1/ideation/sessions/${encodeURIComponent(id)}/route`, input);
}

/** Rename a chat (web-chat-manage): 1–120 characters after trim, checked server-side. */
export function renameIdeationSession(id: string, title: string): Promise<IdeationResult<{ session: IdeationSessionView }>> {
  return postIdeation<{ session: IdeationSessionView }>(`/v1/ideation/sessions/${encodeURIComponent(id)}/title`, { title });
}

/** Delete a chat and its messages (web-chat-manage); saved BRS/OpenSpec files stay in the project. */
export async function deleteIdeationSession(id: string): Promise<IdeationResult<{ deleted: string }>> {
  const res = await sendJson(`/v1/ideation/sessions/${encodeURIComponent(id)}`, 'DELETE');
  if (!res.ok) return { ok: false, message: res.serverMessage ?? res.failure.message };
  return { ok: true, value: res.value as { deleted: string } };
}

export function sendIdeationMessage(id: string, content: string): Promise<IdeationResult<IdeationDetailView>> {
  return postIdeation<IdeationDetailView>(`/v1/ideation/sessions/${encodeURIComponent(id)}/messages`, { content });
}

export type IdeationStreamResult = IdeationResult<IdeationDetailView> | { ok: false; aborted: true; message: string };

/**
 * chat-streaming: send a message with `?stream=1` and report reply text as it
 * arrives. Same same-origin request as sendJson (no token in the URL). A
 * controller that answers JSON (older build, or a failure before any text)
 * is handled like sendIdeationMessage; 404/501 retries the plain route.
 */
export async function streamIdeationMessage(
  id: string,
  content: string,
  onDelta: (text: string) => void,
  signal?: AbortSignal,
): Promise<IdeationStreamResult> {
  const path = `/v1/ideation/sessions/${encodeURIComponent(id)}/messages`;
  let res: Response;
  try {
    res = await fetch(`${path}?stream=1`, {
      method: 'POST',
      headers: { accept: 'text/event-stream, application/json', 'content-type': 'application/json' },
      body: JSON.stringify({ content }),
      ...(signal ? { signal } : {}),
    });
  } catch {
    if (signal?.aborted) return { ok: false, aborted: true, message: 'Stopped.' };
    return { ok: false, message: 'Could not reach the DevWeft controller.' };
  }
  if (res.status === 404 || res.status === 501) return sendIdeationMessage(id, content);
  if (!(res.headers.get('content-type') ?? '').includes('text/event-stream') || res.body === null) {
    let parsed: { error?: { message?: string } } | null = null;
    try { parsed = await res.json() as { error?: { message?: string } }; } catch { parsed = null; }
    if (!res.ok || parsed?.error) return { ok: false, message: parsed?.error?.message ?? `request failed (${res.status})` };
    return { ok: true, value: parsed as unknown as IdeationDetailView };
  }
  let outcome: IdeationStreamResult = { ok: false, message: 'The reply ended before it finished.' };
  try {
    await readSse(res.body, (event, data) => {
      if (event === 'delta' && typeof data.text === 'string') onDelta(data.text);
      else if (event === 'done') outcome = { ok: true, value: data as unknown as IdeationDetailView };
      else if (event === 'error') outcome = { ok: false, message: typeof data.message === 'string' ? data.message : 'The reply failed.' };
    });
  } catch {
    if (signal?.aborted) return { ok: false, aborted: true, message: 'Stopped.' };
  }
  return outcome;
}

/** Parse a `text/event-stream` body into (event, JSON data) pairs; comments and bad frames are skipped. */
export async function readSse(body: ReadableStream<Uint8Array>, onEvent: (event: string, data: Record<string, unknown>) => void): Promise<void> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  const flush = (block: string): void => {
    let event = 'message';
    let data = '';
    for (const line of block.split(/\r?\n/)) {
      if (line.startsWith('event:')) event = line.slice(6).trim();
      else if (line.startsWith('data:')) data += line.slice(5).trim();
    }
    if (data === '') return;
    try { onEvent(event, JSON.parse(data) as Record<string, unknown>); } catch { /* skip a malformed frame */ }
  };
  for (;;) {
    const { done, value } = await reader.read();
    buffer += decoder.decode(value, { stream: !done });
    const blocks = buffer.split(/\r?\n\r?\n/);
    buffer = blocks.pop() ?? '';
    blocks.forEach(flush);
    if (done) break;
  }
  flush(buffer);
}

export function exportIdeationBrs(id: string, slug: string, overwrite = false): Promise<IdeationResult<{ path: string }>> {
  return postIdeation<{ path: string }>(`/v1/ideation/sessions/${encodeURIComponent(id)}/export`, { slug, overwrite });
}

export function draftIdeationOpenSpec(
  id: string,
  slug: string,
  sync: boolean,
  overwrite = false,
): Promise<IdeationResult<{ change: string; validation?: { ok: boolean; output?: string }; sync?: unknown; synced?: boolean; tasks?: { created: Array<{ id: string; specItemId: string; title: string }>; updated: Array<{ id: string; specItemId: string; title: string }> }; drafted?: 'model' | 'template'; draftReason?: string }>> {
  return postIdeation(`/v1/ideation/sessions/${encodeURIComponent(id)}/draft-openspec`, { slug, sync, overwrite });
}

// --- Release / deploy readiness (default-quality-stack-and-deploy-lifecycle) ---

export interface ReadinessGateView {
  id: string;
  label: string;
  status: string;
  detail: string;
}

export interface ReadinessView {
  projectId: string;
  ready: boolean;
  summary: string;
  counts: {
    total: number;
    running: number;
    awaitingReview: number;
    ready: number;
    blocked: number;
    failed: number;
    integrated: number;
  };
  gates: ReadinessGateView[];
  openspecChanges: Array<{ name: string; ticked: number; total: number; archived: boolean }>;
  facts: {
    hasGit: boolean;
    hasOpenSpec: boolean;
    hasGraphify: boolean;
    branch: string | null;
    buildCommand: string | null;
    testCommand: string | null;
  };
  autoDeploy: false;
}

export async function getProjectReadiness(projectId: string): Promise<IdeationResult<ReadinessView>> {
  return getIdeation<ReadinessView>(`/v1/projects/${encodeURIComponent(projectId)}/readiness`);
}

/** The open chat changed on another surface (TUI, another tab): its list entry is newer than what is shown. */
export function activeChangedElsewhere(list: readonly IdeationSessionView[], active: { session: { id: string; updatedAt: number } } | null): boolean {
  if (active === null) return false;
  const fresh = list.find((s) => s.id === active.session.id);
  return fresh !== undefined && fresh.updatedAt > active.session.updatedAt;
}
