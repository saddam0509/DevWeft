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

export type IdeationResult<T> = { ok: true; value: T } | { ok: false; message: string };

async function postIdeation<T>(path: string, body: unknown): Promise<IdeationResult<T>> {
  const res = await sendJson(path, 'POST', body);
  if (!res.ok) return { ok: false, message: res.serverMessage ?? res.failure.message };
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

export function exportIdeationBrs(id: string, slug: string, overwrite = false): Promise<IdeationResult<{ path: string }>> {
  return postIdeation<{ path: string }>(`/v1/ideation/sessions/${encodeURIComponent(id)}/export`, { slug, overwrite });
}

export function draftIdeationOpenSpec(
  id: string,
  slug: string,
  sync: boolean,
): Promise<IdeationResult<{ change: string; validation?: { ok: boolean; output?: string }; sync?: unknown; synced?: boolean; tasks?: { created: Array<{ id: string; specItemId: string; title: string }>; updated: Array<{ id: string; specItemId: string; title: string }> } }>> {
  return postIdeation(`/v1/ideation/sessions/${encodeURIComponent(id)}/draft-openspec`, { slug, sync });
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
