// Same-origin client for the consumed /v1 contract (M5-01, ADR-018).

// Every failure is classified into an explicit UI state (failure.ts);

// the session cookie is HttpOnly — this code never reads it.

import type { MissionCatalogueEntry } from './learn-mission.ts';
import { parseInstalledMissions } from './learning-paths-view.ts';
import { classifyFailure, type FailureState } from './failure.ts';

import { getJsonShared, type GetResult } from './http-get.ts';



export { getJsonShared };

import type { LearningAidsView, LearningExplanationView } from './learning.ts';

import type { PluginCommandBody, PluginDetailView, PluginIntakeView } from './plugins.ts';

import type { KnowledgeSearchRow } from './knowledge-search.ts';

import type { RegistryEntryView, SkillPathView } from './skill-registry.ts';

import type { OverlayRowView, ModelVerdictView } from './models-catalogue.ts';



export type { KnowledgeSearchRow } from './knowledge-search.ts';

export type { RegistryEntryView, RegistryIntakeView, SkillPathView } from './skill-registry.ts';

export type { CatalogueModelView, CatalogueRow, CatalogueFilter, OverlayFormInput, OverlayFormIssues, OverlayRowView } from './models-catalogue.ts';



export type { LearningAidsView, LearningExplanationView, LearningChecklistView, LearningGitAidView } from './learning.ts';



export type { PluginCommandBody, PluginDetailView, PluginIntakeView } from './plugins.ts';



import type {

  AgentPluginInstallResult,

  AgentPluginOffer,

  ConnectionTestResult,

  DiscoveryReport,

  OverlayEntryView,

  Recipe,

  RecipePlan,

  RecipeSummary,

  RolesPreview,

} from './setup-model.ts';

import type { UpdateInfo } from './update-banner.ts';




export type {

  AgentPluginInstallResult,

  AgentPluginOffer,

  ConnectionTestResult,

  DiscoveryReport,

  OverlayEntryView,

  RecipePlan,

  RolesPreview,

} from './setup-model.ts';



// Shared recipe reads below return the setup-model shapes (the

// narrower, wizard-canonical types). The M10-04 recipes surface

// (recipes-view.ts) accepts them structurally: its view-model types

// widen audience/costClass and do not read `roles` beyond presence.



// M10-04 roles/recipes shapes (roles.ts / recipes.ts): the same wire

// payloads the setup wizard reads through setup-model.ts above.

import type {

  DiscoveryModelsView as DiscoveryModelsForRoles,

  OverlayRowsView as OverlayRowsForRoles,

  RolesConfig,

} from './roles.ts';



export type {

  DiscoveryModelsView,

  OverlayRowsView,

  RoleModelCandidate,

  RolesConfig,

} from './roles.ts';

export type { Recipe, RecipeSummary } from './recipes.ts';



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

  /** R-N01: the task this one was retried/requested from, when any. */

  retryOf?: string | null;

  /** R-N01: dependency task ids (same project). */

  dependencies?: string[];

  /** R-N01: latest blocked-transition reason while blocked, else null. */

  blockedReason?: string | null;

  /** integration-conflict-redo: the last refused integration, cleared by a later integration or redo. */

  lastIntegrationConflict?: { at: number; paths: string[] } | null;

  /** Current attempt lease owner while leased/running, else null (R-H05). */

  owner?: string | null;

  /**

   * OpenSpec link (R-U03b; migration 17): the change this task belongs

   * to and its `tasks.md` line id. Absent/null ⇒ a legacy standalone

   * row — views show the "belongs to no OpenSpec change" warning.

   */

  changeName?: string | null;

  specItemId?: string | null;

  /** Epoch ms from the store row (`created_at`/`updated_at`). */

  createdAt?: number;

  updatedAt?: number;

}



export interface TaskDetail extends TaskSummary {

  /** R-H10 task contract (null when not recorded). */

  scopeIn?: string | null;

  scopeOut?: string | null;

  acceptanceCriteria?: string | null;

  expectedTests?: string | null;

  branch?: string | null;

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



/** Shared paginated-list contract (web-ui-consistency 1.1, UF-05): every

 *  list endpoint returns `{ rows, total }` — `total` is the filtered

 *  count before slicing. Views receive both so the `Pager` can render

 *  the true total. */

export interface PageResult<T> {

  rows: T[];

  total: number;

}



/** Parse a page envelope defensively: malformed rows ⇒ empty page, never a throw. */

export function pageFrom<T>(value: unknown): PageResult<T> {

  const body = value as { rows?: unknown; total?: unknown } | null;

  if (body === null || typeof body !== 'object') return { rows: [], total: 0 };

  const rows = Array.isArray(body.rows) ? (body.rows as T[]) : [];

  const total = typeof body.total === 'number' && Number.isFinite(body.total) && body.total >= 0

    ? body.total

    : rows.length;

  return { rows, total };

}



/** Bounded page-through for full-list reads (opus review fix 2): walks

 *  `{rows,total}` pages of 100 until `total` is reached (max 20 pages),

 *  so account/quota/model/overlay joins never silently truncate at the

 *  default 25-row first page. A failure on any page is an explicit

 *  failure — never a partial list presented as complete. When the

 *  caller supplies an explicit page, that single page is returned. */

const ALL_PAGES_MAX_PAGES = 20;



export async function getAllPages<T>(

  basePath: string,

  page?: { limit?: number; offset?: number },

): Promise<ApiResult<PageResult<T>>> {

  if (page !== undefined) {

    const result = await getJson(pageQuery(basePath, page));

    if (!result.ok) return result;

    return { ok: true, value: pageFrom<T>(result.value) };

  }

  const all: T[] = [];

  let total = Number.POSITIVE_INFINITY;

  const sep = basePath.includes('?') ? '&' : '?';

  for (let p = 0; p < ALL_PAGES_MAX_PAGES && all.length < total; p += 1) {

    const result = await getJson(`${basePath}${sep}limit=100&offset=${all.length}`);

    if (!result.ok) return result;

    const parsed = pageFrom<T>(result.value);

    total = parsed.total;

    all.push(...parsed.rows);

    if (parsed.rows.length === 0) break;

  }

  return { ok: true, value: { rows: all, total } };

}



/** Append paging params (default page size 25, server clamps to 100). */

export function pageQuery(path: string, page?: { limit?: number; offset?: number }): string {

  const params: string[] = [];

  if (page?.limit !== undefined) params.push(`limit=${page.limit}`);

  if (page?.offset !== undefined && page.offset > 0) params.push(`offset=${page.offset}`);

  if (params.length === 0) return path;

  return `${path}${path.includes('?') ? '&' : '?'}${params.join('&')}`;

}



// Correction 3: an empty collection is a VALID result, not a failure —

// each view renders its own contextual empty state (project name +

// CLI hint). The generic 'empty' failure classification stays for

// views that have no contextual copy, but list endpoints no longer

// force every view through "Empty / Nothing here yet".



// WD-19: every GET rides the shared, de-duplicated fetch in http-get.ts.

async function getJson(path: string, signal?: AbortSignal): Promise<ApiResult<unknown>> {

  const result: GetResult = await getJsonShared(path, signal);

  return result.ok ? result : { ok: false, failure: result.failure };

}



export interface TaskListParams {

  limit?: number;

  offset?: number;

  /** Exact task status filter (`all`/absent = unfiltered). */

  status?: string;

  /** Case-insensitive substring over id/title/objective/status/model/role/owner. */

  q?: string;

}



export async function listTasks(projectId: string, page?: TaskListParams): Promise<ApiResult<PageResult<TaskSummary>>> {

  // WD-19 (R-N12): with no project selected there is nothing to list —

  // never send `?project=` empty, which the server answers 400

  // "project query parameter is required" during fast navigation

  // before the registry resolves the selection.

  if (projectId === '') return { ok: true, value: { rows: [], total: 0 } };

  const params: string[] = [`project=${encodeURIComponent(projectId)}`];

  if (page?.status !== undefined && page.status !== '' && page.status !== 'all') params.push(`status=${encodeURIComponent(page.status)}`);

  if (page?.q !== undefined && page.q.trim() !== '') params.push(`q=${encodeURIComponent(page.q.trim())}`);

  if (page?.limit !== undefined) params.push(`limit=${page.limit}`);

  if (page?.offset !== undefined && page.offset > 0) params.push(`offset=${page.offset}`);

  const result = await getJson(`/v1/tasks?${params.join('&')}`);

  if (!result.ok) return result;

  return { ok: true, value: pageFrom<TaskSummary>(result.value) };

}



export async function getTask(id: string): Promise<ApiResult<TaskDetail>> {

  const result = await getJson(`/v1/tasks/${encodeURIComponent(id)}`);

  if (!result.ok) return result;

  return { ok: true, value: result.value as TaskDetail };

}



// --- Bundled task templates + draft create (M11-04, DW-009/DW-024;

// ADR-018): the read-scope catalogue fills draft fields; the create

// is the only store write and is local-scope, controller-side.



export interface TaskTemplate {

  id: string;

  title: string;

  description: string;

  objective: string;

  acceptanceCriteria: string;

  scopeIn?: string | undefined;

  scopeOut?: string | undefined;

  version?: number | undefined;

}



/** `GET /v1/task-templates` (read scope): the bundled catalogue. Without an

 *  explicit page the full list is paged through (bounded) (opus fix 2). */

export async function listTaskTemplates(page?: { limit?: number; offset?: number }): Promise<ApiResult<PageResult<TaskTemplate>>> {

  return getAllPages<TaskTemplate>('/v1/task-templates', page);

}



/** One bundled template by id (read scope); unknown id ⇒ failure state. */

export async function getTaskTemplate(id: string): Promise<ApiResult<TaskTemplate>> {

  const result = await getJson(`/v1/task-templates/${encodeURIComponent(id)}`);

  if (!result.ok) return result;

  return { ok: true, value: (result.value as { template: TaskTemplate }).template };

}



/**

 * `POST /v1/tasks` (local scope): create one draft. The refusal

 * message rides along verbatim ({@link sendJson} `serverMessage`) so

 * the dialog can show exactly what the controller said while keeping

 * the user's edits.

 */

export async function createTask(

  body: Record<string, unknown>,

): Promise<ApiResult<TaskSummary> & { serverMessage?: string | undefined }> {

  const result = await sendJson('/v1/tasks', 'POST', body);

  if (!result.ok) return result;

  return { ok: true, value: (result.value as { task: TaskSummary }).task };

}



/** `GET /v1/spec/changes` (read scope): change metadata from the tree. */

export async function listSpecChanges(

  projectId: string,

): Promise<ApiResult<Array<{ name: string; archived: boolean; ticked: number; total: number }>>> {

  if (projectId === '') return { ok: true, value: [] };

  const result = await getJson(`/v1/spec/changes?project=${encodeURIComponent(projectId)}`);

  if (!result.ok) return result;

  const body = result.value as { changes?: Array<{ name: string; archived: boolean; ticked: number; total: number }> };

  return { ok: true, value: body.changes ?? [] };

}



/** The session's granted scopes. Cookie sessions are local today (admit.ts). */

export async function sessionScopes(): Promise<readonly string[]> {

  const result = await getJson('/v1/version');

  return result.ok ? ['local'] : [];

}



// --- Project registration (m12-web-project-registration task 1.1;

// DW-003, ADR-019/041): the existing local-scope `POST /v1/projects`

// route (api.ts route table, kind `command`) — the server validates

// slug, absolute existing git work tree and duplicates, canonicalises

// the path, and returns `{ project }`. The shell selects only that

// confirmed row; refusals ride along verbatim so entered fields stay.



import { parseRegisteredProject, registrationBody, type ProjectRegistrationInput, type ProjectSummary } from './projects.ts';



export type { ProjectRegistrationInput, ProjectSummary } from './projects.ts';



/**

 * Register one project (`POST /v1/projects`, local scope). A 2xx with a

 * malformed body is a failure, never a selection — `{ project }` must

 * pass the exact row validation in projects.ts. The refusal message

 * rides along verbatim (`serverMessage`) so the form can show exactly

 * what the controller said while keeping the user's edits.

 */

export async function registerProject(

  input: ProjectRegistrationInput,

): Promise<ApiResult<ProjectSummary> & { serverMessage?: string | undefined }> {

  // WD-19/RD-07 (R-N12): an empty id/path is never a real registration;

  // POSTing it only earns the server's 400 "invalid project id \"\"",

  // which shows up as a console HTTP error during fast navigation when

  // the audit sweeps the (empty) register form. Fail locally instead —

  // the form keeps every field and shows this message.

  const body = registrationBody(input);

  if (body.id === '') {

    return { ok: false, serverMessage: 'Project id is required.', failure: classifyFailure({ kind: 'envelope', status: 400, code: 'bad-request', message: 'Project id is required.' }) };

  }

  if (body.repositoryPath === '') {

    return { ok: false, serverMessage: 'Repository path is required.', failure: classifyFailure({ kind: 'envelope', status: 400, code: 'bad-request', message: 'Repository path is required.' }) };

  }

  const result = await sendJson('/v1/projects', 'POST', body);

  if (!result.ok) return result;

  const project = parseRegisteredProject(result.value);

  if (project === null) {

    return {

      ok: false,

      failure: classifyFailure({

        kind: 'envelope',

        status: 502,

        code: 'malformed-response',

        message: 'The controller responded without a confirmed project; nothing was selected. Reload the project list and try again.',

      }),

    };

  }

  return { ok: true, value: project };

}



/** The recorded diff text for a task (M5-02): '' when none is recorded. */

export async function getTaskDiff(taskId: string): Promise<ApiResult<string>> {

  const result = await getJson(`/v1/tasks/${encodeURIComponent(taskId)}/diff`);

  if (!result.ok) return result;

  const body = result.value as { diff?: unknown };

  return { ok: true, value: typeof body.diff === 'string' ? body.diff : '' };

}



export type DiffSource = 'checkpoint' | 'git' | 'none';



/** Diff text with where it came from (R-H10); source defaults to 'none' when empty. */

export async function getTaskDiffWithSource(taskId: string): Promise<ApiResult<{ diff: string; source: DiffSource }>> {

  const result = await getJson(`/v1/tasks/${encodeURIComponent(taskId)}/diff`);

  if (!result.ok) return result;

  const body = result.value as { diff?: unknown; source?: unknown };

  const diff = typeof body.diff === 'string' ? body.diff : '';

  const source: DiffSource = diff === '' ? 'none' : body.source === 'git' ? 'git' : 'checkpoint';

  return { ok: true, value: { diff, source } };

}



export interface SkillIntakeView {

  id: string;

  sourceName: string;

  origin: string;

  licence: string;

  status: string;

}



/** Every skill intake (R-N04): the read route without a status filter. Without

 *  an explicit page the full list is paged through (bounded) (opus fix 2). */

export async function listSkillIntakes(page?: { limit?: number; offset?: number }): Promise<ApiResult<PageResult<SkillIntakeView>>> {

  return getAllPages<SkillIntakeView>('/v1/skills', page);

}



/** Skill intakes awaiting review (M5-02): existing read route, ?status=review.

 *  Without an explicit page the full list is paged through (bounded) (opus fix 2). */

export async function listReviewSkills(page?: { limit?: number; offset?: number }): Promise<ApiResult<PageResult<SkillIntakeView>>> {

  return getAllPages<SkillIntakeView>('/v1/skills?status=review', page);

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



/** Plugin intakes (M8-03): every state — approve/reject need decidable rows, revoke needs approved ones.

 *  Without an explicit page the full list is paged through (bounded) (opus fix 2). */

export async function listPlugins(page?: { limit?: number; offset?: number }): Promise<ApiResult<PageResult<PluginIntakeView>>> {

  return getAllPages<PluginIntakeView>('/v1/plugins', page);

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



/** Third-party notices entries (M5-02): identical to the CLI's parser output.

 *  Without an explicit page the full list is paged through (bounded) (opus fix 2). */

export async function getLicences(page?: { limit?: number; offset?: number }): Promise<ApiResult<PageResult<LicenceEntryView>>> {

  return getAllPages<LicenceEntryView>('/v1/about/licences', page);

}



// --- Key vault (M10-05, DW-006; ADR-041/018/033): same-origin calls

// to the existing /v1/vault routes. Secrets travel once, in POST

// bodies; responses carry metadata (last-4 fingerprint) only.



export type VaultBackendKindView =

  | 'secret-service' | 'keychain' | 'dpapi' | 'encrypted-file' | 'unavailable';



export interface VaultStatusView {

  backend: VaultBackendKindView;

  detail: string;

  locked: boolean;

}



export interface VaultKeyView {

  id: string;

  provider: string;

  label: string;

  account: string | null;

  fingerprint: string;

  createdAt: string;

  lastUsedAt: string | null;

  lastVerifiedAt: string | null;

  lastVerifiedOk: boolean | null;

  expiresAt: string | null;

  remindAt: string | null;

  usedBy: string[];

}



export interface VaultConnectionTestView {

  ok: boolean | null;

  latencyMs: number | null;

  detail: string;

  checkedAt: string;

}



export interface VaultCommandOutcomeView {

  key: VaultKeyView;

  result?: VaultConnectionTestView | undefined;

}



/**

 * One same-origin JSON send for every non-GET caller (vault POST/DELETE,

 * roles PUT, recipes POST): envelope failures ride along with the

 * verbatim server message so refusals reach the user unrewritten.

 */

export async function sendJson(

  path: string,

  method: string,

  body?: unknown,

  headers?: Record<string, string>,

): Promise<ApiResult<unknown> & { serverMessage?: string | undefined; status?: number | undefined; code?: string | undefined; value?: unknown }> {

  let res: Response;

  try {

    res = await fetch(path, {

      method,

      headers: { accept: 'application/json', 'content-type': 'application/json', ...headers },

      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),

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

    return {

      ok: false,

      failure: classifyFailure({ kind: 'envelope', status: res.status, code, message }),

      serverMessage: envelope?.error?.message,

      // the parsed body carries validation detail for the ideation panel
      value: parsed,

      // R-U02b: status/code ride along additively so the registry delete

      // flow can detect `409 provider-in-use` and offer reassignment.

      status: res.status,

      code,

    };

  }

  return { ok: true, value: parsed };

}



/** PUT one JSON body (roles save); the refusal message rides along verbatim (M10-04 D4). */

export async function putJson(

  path: string,

  body: unknown,

): Promise<ApiResult<unknown> & { serverMessage?: string | undefined }> {

  return sendJson(path, 'PUT', body);

}



/** POST one JSON command (recipes plan/apply/import); envelope is authoritative. */

export async function postJson(

  path: string,

  body: unknown,

headers?: Record<string, string>,

): Promise<ApiResult<unknown> & { serverMessage?: string | undefined }> {

  return sendJson(path, 'POST', body, headers);

}



// --- Local task review + integration (m12-review-workflow task 1.1,

// DW-003/DW-021/DW-024; ADR-019/028/041): the supported local workflow

// is the task command route below (local scope, server-side). A pass

// verdict moves awaiting-review -> reviewed, a fail verdict ->

// rejected, and integrate moves reviewed -> integrated. Protected-

// branch merge approval stays fenced on the server and is never sent

// from here; local integration is not protected approval.



export type TaskReviewVerdict = 'pass' | 'fail';



export type TaskCommandBody =

  | { command: 'review'; verdict: TaskReviewVerdict; headSha?: string }

  | { command: 'integrate' }

  // integration-conflict-redo: recovery for a conflicted reviewed task.

  // redo-with-note: a note redoes a task that never conflicted.

  | { command: 'redo-on-latest'; note?: string }

  | { command: 'conflict-reject' }

  // R-N01 owner lifecycle commands (design.md §5).

  | { command: 'cancel'; reason?: string }

  | { command: 'hold'; reason?: string }

  | { command: 'release-hold' }

  // R-K20 F6: held-draft marker commands (draft only, server-authoritative).

  | { command: 'hold-draft' }

  | { command: 'mark-ready' }

  | { command: 'pause' }

  | { command: 'resume'; note?: string }

  | { command: 'retry' }

  | { command: 'request-changes'; note: string }

  | {

      command: 'edit';

      title?: string;

      objective?: string;

      acceptance?: string;

      dependsOn?: string[];

      role?: string;

      priority?: string;

    }

  | { command: 'delete' };



/**

 * Lifecycle command result (R-N01): the primary task plus, for retry,

 * the follow-up link, and for request-changes the created follow-up.

 * Review/integrate callers keep reading `task` as before.

 */

export interface LifecycleCommandResult {

  task?: TaskSummary;

  followUp?: TaskSummary;

  /** Top-level retry link (string) or the task's own (`string | null`). */

  retryOf?: string | null;

  taskId?: string;

  deleted?: boolean;

  /** R-N20: full integration merge SHA from the integrate response ('' when no merge ran). */

  mergeSha?: string;
  autoIntegration?: AutoIntegration;

}



/**

 * POST one local task command (`POST /v1/tasks/:id/commands`, local

 * scope). The returned task is the server-confirmed row; a 2xx body

 * without one is a failure, never a success claim. Refusals ride

 * along verbatim (`serverMessage`) so the view can show exactly what

 * the controller said.

 */

export async function postTaskCommand(

  taskId: string,

  body: TaskCommandBody,

): Promise<ApiResult<TaskSummary & LifecycleCommandResult> & { serverMessage?: string | undefined; code?: string | undefined }> {

  const result = await sendJson(`/v1/tasks/${encodeURIComponent(taskId)}/commands`, 'POST', body);

  if (!result.ok) return result;

  const rawPayload = result.value as {

    task?: TaskSummary;

    followUp?: TaskSummary;

    retryOf?: string | null;

    taskId?: string;

    deleted?: boolean;

    mergeSha?: string;
    autoIntegration?: { status?: unknown; mergeSha?: unknown; message?: unknown };

  };

  const payload: LifecycleCommandResult = {

    ...(rawPayload.task !== undefined ? { task: rawPayload.task } : {}),

    ...(rawPayload.followUp !== undefined ? { followUp: rawPayload.followUp } : {}),

    ...(typeof rawPayload.retryOf === 'string' ? { retryOf: rawPayload.retryOf } : {}),

    ...(rawPayload.taskId !== undefined ? { taskId: rawPayload.taskId } : {}),

    ...(rawPayload.deleted !== undefined ? { deleted: rawPayload.deleted } : {}),

    ...(typeof rawPayload.mergeSha === 'string' ? { mergeSha: rawPayload.mergeSha } : {}),
    ...(rawPayload.autoIntegration?.status === 'integrated' ? { autoIntegration: { status: 'integrated' as const, mergeSha: String(rawPayload.autoIntegration.mergeSha ?? '') } } : {}),
    ...(rawPayload.autoIntegration?.status === 'refused' ? { autoIntegration: { status: 'refused' as const, message: String(rawPayload.autoIntegration.message ?? 'unknown reason') } } : {}),

  };

  // Delete answers `{ taskId, deleted: true }` with no task row.

  if (payload.task === undefined && payload.deleted === true && typeof payload.taskId === 'string') {

    return { ok: true, value: { id: payload.taskId, projectId: '', status: 'deleted', ...payload } };

  }

  const task = payload.task;

  if (!task || typeof task.id !== 'string' || typeof task.status !== 'string') {

    return {

      ok: false,

      failure: classifyFailure({

        kind: 'envelope',

        status: 502,

        code: 'malformed-response',

        message: 'The controller responded without a confirmed task; nothing was recorded. Reload the task list and try again.',

      }),

    };

  }

  return { ok: true, value: { ...task, ...payload } };

}



/** `GET /v1/vault/status` (read scope): backend kind + locked state. */

export async function getVaultStatus(): Promise<ApiResult<VaultStatusView>> {

  const result = await getJson('/v1/vault/status');

  if (!result.ok) return result;

  return { ok: true, value: result.value as VaultStatusView };

}



/** `GET /v1/vault/keys` (read scope): metadata rows only, never secrets. Without

 *  an explicit page the full list is paged through (bounded) (opus fix 2). */

export async function listVaultKeys(page?: { limit?: number; offset?: number }): Promise<ApiResult<PageResult<VaultKeyView>>> {

  return getAllPages<VaultKeyView>('/v1/vault/keys', page);

}



/** `POST /v1/vault/keys` (local): the secret is sent once, in the body. */

export async function postVaultKey(body: Record<string, string>): Promise<ApiResult<VaultKeyView>> {

  const result = await sendJson('/v1/vault/keys', 'POST', body);

  if (!result.ok) return result;

  return { ok: true, value: (result.value as { key: VaultKeyView }).key };

}



/** `POST /v1/vault/keys/:id/commands` (local): verify/rotate/set-reminder. */

export async function postVaultKeyCommand(

  id: string,

  body: { command: string; secret?: string | undefined; remindAt?: string | undefined },

): Promise<ApiResult<VaultCommandOutcomeView>> {

  const result = await sendJson(`/v1/vault/keys/${encodeURIComponent(id)}/commands`, 'POST', body);

  if (!result.ok) return result;

  return { ok: true, value: result.value as VaultCommandOutcomeView };

}



/** `DELETE /v1/vault/keys/:id` (local): removes the key and its secret. */

export async function deleteVaultKey(id: string): Promise<ApiResult<{ removed: boolean }>> {

  const result = await sendJson(`/v1/vault/keys/${encodeURIComponent(id)}`, 'DELETE');

  if (!result.ok) return result;

  return { ok: true, value: result.value as { removed: boolean } };

}



/** `POST /v1/vault/export` (local): returns the encrypted bundle text. */

export async function postVaultExport(passphrase: string): Promise<ApiResult<{ file: string }>> {

  const result = await sendJson('/v1/vault/export', 'POST', { passphrase });

  if (!result.ok) return result;

  return { ok: true, value: result.value as { file: string } };

}



/** `POST /v1/vault/import` (local): imports a bundle under its passphrase. */

export async function postVaultImport(

  file: string,

  passphrase: string,

): Promise<ApiResult<{ imported: number; skipped: number }>> {

  const result = await sendJson('/v1/vault/import', 'POST', { file, passphrase });

  if (!result.ok) return result;

  return { ok: true, value: result.value as { imported: number; skipped: number } };

}



// --- Provider accounts + architect leadership (R-N02, DW-006/DW-007/

// DW-010/DW-024; ADR-018): same-origin calls over the existing account

// command routes and the project leadership routes. Secrets never enter

// these calls (accounts store only id/provider); the controller gates

// writes on the human principal.



import type { AccountWire, QuotaWireRow } from './accounts-model.ts';

import type {

  ArchitectPreviewWire,

  LeadershipHistoryWire,

  LeadershipWire,

} from './leadership-model.ts';



export type {

  AccountWire,

  QuotaWireRow,

  ArchitectPreviewWire,

  LeadershipHistoryWire,

  LeadershipWire,

};



export interface AccountsWithQuotaView {

  /** Raw account wires (`GET /v1/accounts`); the hub joins them with quota. */

  accounts: AccountWire[];

  /** Raw quota rows (`GET /v1/quota`); empty when unwired (see quotaStale). */

  quota: QuotaWireRow[];

  /** True when quota could not be read (501 / unwired) and is degraded. */

  quotaStale: boolean;

}



/** `GET /v1/accounts` + `GET /v1/quota`; the pure join lives in accounts-model.ts.

 *  Both lists page through (bounded) — the join needs the full set, never

 *  a silent first page (opus review fix 2). */

export async function listAccountsWithQuota(): Promise<

  ApiResult<AccountsWithQuotaView> & { serverMessage?: string | undefined }

> {

  const [accountsResult, quotaResult] = await Promise.all([

    getAllPages<AccountWire>('/v1/accounts'),

    getAllPages<QuotaWireRow>('/v1/quota'),

  ]);

  if (!accountsResult.ok) return accountsResult as unknown as ApiResult<AccountsWithQuotaView> & { serverMessage?: string | undefined };

  let quota: QuotaWireRow[] = [];

  let quotaStale = false;

  if (quotaResult.ok) {

    quota = quotaResult.value.rows;

  } else {

    // Quota is additive: unwired (501) or failed degrades gracefully, never

    // turning an accounts read into a failure.

    quotaStale = true;

  }

  const accounts = accountsResult.value.rows;

  return {

    ok: true,

    value: { accounts, quota, quotaStale },

  };

}



/** `POST /v1/accounts` (local): add an account — id + provider only, never secrets. */

export async function postAccount(

  body: { id: string; provider: string },

): Promise<ApiResult<AccountWire> & { serverMessage?: string | undefined }> {

  const result = await sendJson('/v1/accounts', 'POST', body);

  if (!result.ok) return result;

  const account = (result.value as { account?: AccountWire }).account ?? (result.value as AccountWire);

  return { ok: true, value: account };

}



/** `POST /v1/accounts/:id/commands` (local): sign-in / sign-out / pause / clear-pause. */

export async function postAccountCommand(

  id: string,

  body: { command: string; pausedUntil?: number; resetSource?: string },

): Promise<ApiResult<AccountWire> & { serverMessage?: string | undefined }> {

  const result = await sendJson(`/v1/accounts/${encodeURIComponent(id)}/commands`, 'POST', body);

  if (!result.ok) return result;

  const account = (result.value as { account?: AccountWire }).account ?? (result.value as AccountWire);

  return { ok: true, value: account };

}



/** `GET /v1/projects/:id/leadership` (read): holder, epoch, lease times, history (additive fields).

 *  Optional `limit`/`offset` page the newest-first handover history

 *  (web-ui-consistency 3.15); omitted ⇒ the server's default window. */

export async function getLeadership(

  projectId: string,

  page?: { limit?: number; offset?: number },

): Promise<ApiResult<LeadershipWire> & { serverMessage?: string | undefined }> {

  const result = await getJson(pageQuery(`/v1/projects/${encodeURIComponent(projectId)}/leadership`, page));

  if (!result.ok) return result;

  return { ok: true, value: result.value as LeadershipWire };

}



/** `POST /v1/projects/:id/leadership` (local): save ordered architect candidates. */

export async function postLeadership(

  projectId: string,

  candidateIds: string[] | null,

): Promise<ApiResult<LeadershipWire> & { serverMessage?: string | undefined }> {

  const result = await sendJson(`/v1/projects/${encodeURIComponent(projectId)}/leadership`, 'POST', {

    candidateIds,

  });

  if (!result.ok) return result;

  const leadership = (result.value as { leadership?: LeadershipWire }).leadership ?? (result.value as LeadershipWire);

  return { ok: true, value: leadership };

}



/** `GET /v1/models` (read): provider/model catalogue rows for the architect editor pool.

 *  Without an explicit page the full catalogue is paged through (bounded) —

 *  the pool must not silently stop at 25 (opus review fix 2). */

export async function listModels(page?: { limit?: number; offset?: number }): Promise<ApiResult<{ provider: string; model: string }[]>> {

  const result = await getAllPages<{ provider?: unknown; model?: unknown }>('/v1/models', page);

  if (!result.ok) return result;

  const models = result.value.rows

    .filter((m): m is { provider: string; model: string } =>

      typeof m.provider === 'string' && typeof m.model === 'string');

  return { ok: true, value: models };

}

/** `GET /v1/router/models` (read): live model list from the DevWeft free router for the chat picker.

 *  Returns { provider: string; model: string }[] with `devweft/auto` and `devweft/coding` first, followed by source models.
 *  503 if the router is not running. */
export async function getRouterModels(): Promise<ApiResult<{ provider: string; model: string }[]>> {
  const result = await getJsonShared('/v1/router/models');
  if (!result.ok) return result;

  const models = (result.value as { models?: Array<{ provider: string; model: string }> }).models;
  if (!Array.isArray(models)) {
    return {
      ok: false,
      failure: { kind: 'error', message: 'The router responded without a proper model list.', retryable: false },
    };
  }

  return { ok: true, value: models };
}



// --- Setup wizard + providers hub (M10-03, DW-003/DW-006;

// ADR-041/042): same-origin calls to the existing setup/recipe/

// provider/vault routes. Secrets travel once, in POST bodies.



/** Cached discovery report (M10-03): scans once only when none exists. */

export async function getDiscovery(): Promise<ApiResult<DiscoveryReport>> {

  const result = await getJson('/v1/setup/discovery');

  if (!result.ok) return result;

  return { ok: true, value: result.value as DiscoveryReport };

}

/** Update check (notices addendum): GET /v1/update returns { current, latest, updateAvailable, url },
 * or { updateAvailable: false }; 501 when the seam is absent — never shown as a banner. */
export async function getUpdate(): Promise<ApiResult<UpdateInfo>> {

  const result = await getJsonShared('/v1/update');

  if (!result.ok) return result;

  return { ok: true, value: result.value as UpdateInfo };
}



/** Doctor report (m12-tui-setup-web-settings-doctor; DW-002/DW-023/

 * DW-024; ADR-018/032/035): the read-scope `GET /v1/doctor` report the

 * Settings view renders. A 404/501 (pre-update controller) classifies

 * as a normal failure so Settings shows its doctor-unavailable state. */

export async function getDoctor(): Promise<ApiResult<import('./settings.ts').DoctorReportView>> {

  const result = await getJson('/v1/doctor');

  if (!result.ok) return result;

  return { ok: true, value: result.value as import('./settings.ts').DoctorReportView };

}



/** Rescan discovery now (local scope; the server refuses otherwise). */

export async function refreshDiscovery(): Promise<ApiResult<DiscoveryReport>> {

  const result = await postJson('/v1/setup/discovery/refresh', {});

  if (!result.ok) return result;

  return { ok: true, value: result.value as DiscoveryReport };

}



// --- Roles designer + recipes gallery (M10-04, DW-003/DW-005;

// ADR-041 decisions 3–4/6): same routes; the roles view reads the

// narrow candidate/preview shapes in roles.ts and the recipes shapes

// in recipes.ts, while the setup wizard above uses setup-model.ts.

// Both type families describe the same wire payloads.



/** Saved roles config (M10-04): `GET /v1/roles` → `{ roles }`. */

export async function getRoles(): Promise<ApiResult<RolesConfig>> {

  const result = await getJson('/v1/roles');

  if (!result.ok) return result;

  return { ok: true, value: (result.value as { roles: RolesConfig }).roles };

}



/** Save the roles draft (M10-04): one PUT; the refusal message rides along verbatim. */

export async function putRoles(body: { roles: RolesConfig }): Promise<ApiResult<RolesConfig> & { serverMessage?: string | undefined }> {

  const result = await putJson('/v1/roles', body);

  if (!result.ok) return result;

  return { ok: true, value: (result.value as { roles: RolesConfig }).roles };

}



/** Discovery report narrowed for the chain picker (M10-04). */

export async function getDiscoveryModels(): Promise<ApiResult<DiscoveryModelsForRoles>> {

  const result = await getJson('/v1/setup/discovery');

  if (!result.ok) return result;

  return { ok: true, value: result.value as DiscoveryModelsForRoles };

}



/** Reviewed overlay rows narrowed for the chain picker (M10-04). Without an

 *  explicit page the full overlay is paged through (bounded) — never a

 *  silent first page (opus review fix 2). */

export async function getOverlayEntries(page?: { limit?: number; offset?: number }): Promise<ApiResult<OverlayRowsForRoles[]>> {

  const result = await getAllPages<OverlayRowsForRoles>('/v1/overlay', page);

  if (!result.ok) return result;

  return { ok: true, value: result.value.rows };

}



/** Recipe summaries (M10-04): `GET /v1/recipes` → `{ rows, total }`. Without an

 *  explicit page the full list is paged through (bounded) (opus fix 2). */

export async function listRecipes(page?: { limit?: number; offset?: number }): Promise<ApiResult<PageResult<RecipeSummary>>> {

  return getAllPages<RecipeSummary>('/v1/recipes', page);

}



/** One recipe's full detail (M10-03/M10-04): `GET /v1/recipes/:id` → `{ recipe }`. */

export async function getRecipe(id: string): Promise<ApiResult<Recipe>> {

  const result = await getJson(`/v1/recipes/${encodeURIComponent(id)}`);

  if (!result.ok) return result;

  return { ok: true, value: (result.value as { recipe: Recipe }).recipe };

}



/** Dry-run a recipe against this machine (M10-03/M10-04): writes nothing. */

export async function planRecipe(id: string): Promise<ApiResult<RecipePlan> & { serverMessage?: string | undefined }> {

  const result = await postJson(`/v1/recipes/${encodeURIComponent(id)}/plan`, {});

  if (!result.ok) return result;

  return { ok: true, value: (result.value as { plan: RecipePlan }).plan };

}



/** Apply a planned recipe (M10-03/M10-04): server requires a live planId. */

export async function applyRecipe(

  id: string,

  body: { planId: string; confirmOverlay: boolean },

): Promise<ApiResult<RecipePlan> & { serverMessage?: string | undefined }> {

  const result = await postJson(`/v1/recipes/${encodeURIComponent(id)}/apply`, body);

  if (!result.ok) return result;

  return { ok: true, value: (result.value as { applied: RecipePlan }).applied };

}



/**

 * Save a provider key to the vault (M10-03). The secret is sent once

 * in this POST body and never echoed back by the server — only the

 * last-4 fingerprint returns. Callers must not persist the secret.

 */

export async function addVaultKey(body: {

  provider: string;

  label: string;

  secret: string;

}): Promise<ApiResult<VaultKeyView>> {

  const result = await postJson('/v1/vault/keys', body);

  if (!result.ok) return result;

  return { ok: true, value: (result.value as { key: VaultKeyView }).key };

}



/** One minimal connection test (M10-03): never stores response content. */

export async function testProvider(

  id: string,

  body: { keyId?: string } = {},

): Promise<ApiResult<ConnectionTestResult>> {

  const result = await postJson(`/v1/providers/${encodeURIComponent(id)}/test`, body);

  if (!result.ok) return result;

  return { ok: true, value: result.value as ConnectionTestResult };

}



/** Agent plugin offers with disclosed changes (M10-03, ADR-042). Without an

 *  explicit page the full catalogue is paged through (bounded) (opus fix 2);

 *  callers needing a slice pass paging and read `PageResult`. */

export async function listAgentPluginsFull(page?: { limit?: number; offset?: number }): Promise<ApiResult<PageResult<AgentPluginOffer>>> {

  return getAllPages<AgentPluginOffer>('/v1/setup/plugins', page);

}



/** Agent plugin offers (M10-03, ADR-042): full list for the setup wizard.

 *  Pages through (bounded) — never a single 100-row page (opus fix 2). */

export async function listAgentPlugins(): Promise<ApiResult<AgentPluginOffer[]>> {

  const result = await listAgentPluginsFull();

  if (!result.ok) return result;

  return { ok: true, value: result.value.rows };

}



/** Install one agent plugin after consent (M10-03, ADR-042): body carries confirm:true. */

export async function installAgentPlugin(

  id: string,

  body: { agent: string; confirm: true },

): Promise<ApiResult<AgentPluginInstallResult>> {

  const result = await postJson(`/v1/setup/plugins/${encodeURIComponent(id)}/install`, body);

  if (!result.ok) return result;

  return { ok: true, value: result.value as AgentPluginInstallResult };

}



/**

 * Roles preview: which model each role will use now, and why not

 * (M10-03/M10-04). setup-model's shape is the richer wire type; the

 * roles designer's narrower shape (roles.ts) is structurally

 * compatible — one function serves both surfaces.

 */

export async function getRolesPreview(): Promise<ApiResult<RolesPreview>> {

  const result = await getJson('/v1/roles/preview');

  if (!result.ok) return result;

  return { ok: true, value: (result.value as { preview: RolesPreview }).preview };

}



/** Reviewed overlay entries (M10-03): provider/model/access rows. Without an

 *  explicit page the full overlay is paged through (bounded) — the hub's

 *  badge merge needs every entry, never a silent first page (opus fix 2). */

export async function listOverlay(page?: { limit?: number; offset?: number }): Promise<ApiResult<PageResult<OverlayEntryView>>> {

  return getAllPages<OverlayEntryView>('/v1/overlay', page);

}



/** Import a recipe (M10-04): `POST /v1/recipes/import` → `{ recipe }` summary. */

export async function importRecipe(recipe: unknown): Promise<ApiResult<RecipeSummary> & { serverMessage?: string | undefined }> {

  const result = await postJson('/v1/recipes/import', { recipe });

  if (!result.ok) return result;

  return { ok: true, value: (result.value as { recipe: RecipeSummary }).recipe };

}



/** `GET /v1/learning/project/:projectId/aids` (M11-01): structure, Git aids, checklist entry point. */

export async function getLearningAids(projectId: string): Promise<ApiResult<LearningAidsView>> {

  const result = await getJson(`/v1/learning/project/${encodeURIComponent(projectId)}/aids`);

  if (!result.ok) return result;

  return { ok: true, value: result.value as LearningAidsView };

}



/** `GET /v1/learning/explanations?taskId=` (M11-01): labelled stored records only.

 *  Without an explicit page every record for the task is paged through

 *  (bounded) (opus fix 2). */

export async function getLearningExplanations(taskId: string, page?: { limit?: number; offset?: number }): Promise<ApiResult<PageResult<LearningExplanationView>>> {

  return getAllPages<LearningExplanationView>(`/v1/learning/explanations?taskId=${encodeURIComponent(taskId)}`, page);

}



export interface LearningExplainOutcomeView {

  taskId: string;

  status: string;

  reason?: string;

  detail?: string;

}



/** `POST /v1/learning/tasks/:taskId/explain` (M11-01): explicit generate request. */

export async function postLearningExplain(taskId: string, projectId: string): Promise<ApiResult<LearningExplainOutcomeView>> {

  const result = await sendJson(`/v1/learning/tasks/${encodeURIComponent(taskId)}/explain`, 'POST', { projectId });

  if (!result.ok) return result;

  return { ok: true, value: result.value as LearningExplainOutcomeView };

}



// --- R-H13 task-scoped conversation: owner steering notes. Delivery is

// pull-based: the worker reads notes when it next calls the controller.



export interface ConversationEntry {

  at: number;

  kind: 'note' | 'progress' | 'transition' | 'checkpoint';

  actor: string;

  text: string;

  delivered?: boolean | undefined;

}



/** `GET /v1/tasks/:id/conversation` (read scope). */

export async function getConversation(taskId: string, page?: { limit?: number; offset?: number }): Promise<ApiResult<PageResult<ConversationEntry>>> {

  const result = await getJson(pageQuery(`/v1/tasks/${encodeURIComponent(taskId)}/conversation`, page));

  if (!result.ok) return result;

  return { ok: true, value: pageFrom<ConversationEntry>(result.value) };

}



// --- Knowledge search + skill registry + model catalogue (R-N04,

// DW-013/DW-012/DW-005; ADR-025/024/021): same-origin calls to the

// existing /v1 contract. Search is read scope; registry commands,

// catalogue refresh and overlay writes are local scope — the server

// stays the authority (human-principal gate + refusal text verbatim).



/**

 * `GET /v1/projects/:id/knowledge/search?q=&kind=&limit=` (read scope).

 * R-K20 F5: also returns the additive `synced` signal (default true for

 * older servers that omit it) so the view never claims "No matches"

 * for a never-indexed project.

 */

export async function searchKnowledge(

  path: string,

): Promise<ApiResult<{ rows: KnowledgeSearchRow[]; synced: boolean; total: number }>> {

  const result = await getJson(path);

  if (!result.ok) return result;

  const body = result.value as { rows?: KnowledgeSearchRow[]; results?: KnowledgeSearchRow[]; synced?: boolean; total?: number };

  // Prefer the shared `{rows, total}` contract; `results`/`rows` length

  // is the honest fallback for older servers (web-ui-consistency 3.15).

  const rows = body.rows ?? body.results ?? [];

  const total = typeof body.total === 'number' && Number.isFinite(body.total) && body.total >= 0 ? body.total : rows.length;

  return { ok: true, value: { rows, synced: body.synced ?? true, total } };

}



// --- Global search (web-ui-consistency 1.2, UF-09; ADR-018/025): one

// read-scope call grouped by kind, inert strings end to end. ----------



export type GlobalSearchKind = 'tasks' | 'specs' | 'files' | 'agents' | 'providers';



export interface GlobalSearchRow {

  id: string;

  kind: GlobalSearchKind;

  /** Primary label (task title/agent name/provider id/spec or file path). */

  label: string;

  /** Secondary inert text (status, model, snippet). Always plain text. */

  detail: string;

  /** File/spec hits carry their repository-relative path. */

  path?: string;

}



export interface GlobalSearchGroup {

  kind: GlobalSearchKind;

  rows: GlobalSearchRow[];

  total: number;

  /** 501 when the kind's seam is unwired — the group renders its detail verbatim. */

  status: 200 | 501;

  detail?: string;

  /** True match count exceeded the returned rows (opus review fix 5). */

  truncated?: boolean;

  /** `local-only` when the files source is local scope but the principal is remote (opus fix 1). */

  unavailable?: 'local-only';

}



export interface GlobalSearchResult {

  groups: GlobalSearchGroup[];

  counts: Record<string, number>;

}



/**

 * `GET /v1/search?q=&project=&limit=` (read scope). Groups are returned

 * in canonical kind order with only non-empty/501 groups present in

 * `counts` semantics — the palette renders each group that arrives.

 * Snippets are plain strings: callers must render them as text nodes.

 */

export async function searchGlobal(input: {

  query: string;

  projectId: string;

  limit?: number;

}): Promise<ApiResult<GlobalSearchResult>> {

  const params = new URLSearchParams({ q: input.query, project: input.projectId });

  if (input.limit !== undefined && Number.isFinite(input.limit) && input.limit > 0) {

    params.set('limit', String(Math.floor(input.limit)));

  }

  const result = await getJson(`/v1/search?${params.toString()}`);

  if (!result.ok) return result;

  return { ok: true, value: parseGlobalSearch(result.value) };

}



/** Normalise the server envelope into typed groups (unknown rows dropped). */

export function parseGlobalSearch(value: unknown): GlobalSearchResult {

  const body = value as {

    groups?: Record<string, { rows?: Array<Record<string, unknown>>; total?: unknown; status?: unknown; detail?: unknown; truncated?: unknown; unavailable?: unknown }>;

    counts?: Record<string, unknown>;

  } | null;

  const order: GlobalSearchKind[] = ['tasks', 'specs', 'files', 'agents', 'providers'];

  const groups: GlobalSearchGroup[] = [];

  const counts: Record<string, number> = {};

  const rawGroups = body?.groups ?? {};

  for (const kind of order) {

    const g = rawGroups[kind];

    if (g === undefined || g === null) continue;

    const status: 200 | 501 = g.status === 501 ? 501 : 200;

    const rows: GlobalSearchRow[] = [];

    for (const r of Array.isArray(g.rows) ? g.rows : []) {

      const row = toGlobalRow(kind, r as Record<string, unknown>);

      if (row !== null) rows.push(row);

    }

    const total = typeof g.total === 'number' && Number.isFinite(g.total) ? g.total : rows.length;

    counts[kind] = total;

    groups.push({

      kind,

      rows,

      total,

      status,

      ...(typeof g.detail === 'string' && g.detail !== '' ? { detail: g.detail } : {}),

      ...(g.truncated === true ? { truncated: true } : {}),

      ...(g.unavailable === 'local-only' ? { unavailable: 'local-only' as const } : {}),

    });

  }

  return { groups, counts };

}



function toGlobalRow(kind: GlobalSearchKind, r: Record<string, unknown>): GlobalSearchRow | null {

  const s = (v: unknown): string => (typeof v === 'string' ? v : '');

  if (kind === 'tasks') {

    const id = s(r.id);

    if (id === '') return null;

    return { id, kind, label: s(r.title) || id, detail: s(r.status) };

  }

  if (kind === 'specs') {

    const path = s(r.path);

    if (path === '') return null;

    return { id: path, kind, label: path, detail: s(r.kind) || 'spec', path };

  }

  if (kind === 'files') {

    const path = s(r.path);

    if (path === '') return null;

    return { id: path, kind, label: path, detail: s(r.snippet), path };

  }

  if (kind === 'agents') {

    const id = s(r.id);

    if (id === '') return null;

    return { id, kind, label: s(r.name) || id, detail: s(r.detail) };

  }

  const id = s(r.id);

  if (id === '') return null;

  return { id, kind, label: s(r.name) || id, detail: s(r.detail) };

}



/** `GET /v1/skills/registry` (read scope): every pinned registry entry. Without

 *  an explicit page the full list is paged through (bounded) (opus fix 2). */

export async function listSkillRegistry(page?: { limit?: number; offset?: number }): Promise<ApiResult<PageResult<RegistryEntryView>>> {

  return getAllPages<RegistryEntryView>('/v1/skills/registry', page);

}



/**

 * `POST /v1/skills/registry/:name/commands` (local scope). For

 * `mark-path-verified` the name segment is ignored by the server and

 * the caller passes 'opencode'; any other command scopes to the

 * entry's own skill name. Refusals ride along verbatim.

 */

export async function postSkillRegistryCommand(

  name: string,

  body: Record<string, unknown>,

): Promise<ApiResult<unknown> & { serverMessage?: string | undefined }> {

  return sendJson(`/v1/skills/registry/${encodeURIComponent(name)}/commands`, 'POST', body);

}



/** `GET /v1/skills/paths` (read scope): per-agent skill paths + verification.

 *  Without an explicit page the full list is paged through (bounded) (opus fix 2). */

export async function listSkillPaths(page?: { limit?: number; offset?: number }): Promise<ApiResult<PageResult<SkillPathView>>> {

  return getAllPages<SkillPathView>('/v1/skills/paths', page);

}



export interface CatalogueStatusView {

  status: string;

  snapshotAt: number | null;

  providers: string[];

  models: number;

}



/** `GET /v1/catalogue` (read scope): snapshot status + evidence age. */

export async function getCatalogueStatus(): Promise<ApiResult<CatalogueStatusView>> {

  const result = await getJson('/v1/catalogue');

  if (!result.ok) return result;

  return { ok: true, value: result.value as CatalogueStatusView };

}



export interface CatalogueModelEntryView {

  provider: string;

  model: string;

  entry: Record<string, unknown>;

}



/** `GET /v1/models` (read scope): `{ rows: [{ provider, model, entry }], total }`.

 *  Without an explicit page the full catalogue is paged through (bounded) —

 *  the Models page joins the whole set (opus review fix 2). */

export async function listCatalogueModels(page?: { limit?: number; offset?: number }): Promise<ApiResult<PageResult<CatalogueModelEntryView>>> {

  return getAllPages<CatalogueModelEntryView>('/v1/models', page);

}



/** `GET /v1/model-verdicts` (read scope): the scheduler's eligibility per allowed runner. */

export async function listModelVerdicts(): Promise<ApiResult<PageResult<ModelVerdictView>>> {

  return getAllPages<ModelVerdictView>('/v1/model-verdicts');

}



/** Reviewed overlay rows narrowed for the catalogue join (R-N04). Without an

 *  explicit page the full overlay is paged through (bounded) (opus fix 2). */

export async function listOverlayRowsCatalogue(page?: { limit?: number; offset?: number }): Promise<ApiResult<PageResult<OverlayRowView>>> {

  return getAllPages<OverlayRowView>('/v1/overlay', page);

}



/** `POST /v1/catalogue/refresh` (local scope): re-pull the snapshot. */

export async function refreshCatalogue(): Promise<ApiResult<unknown> & { serverMessage?: string | undefined }> {

  return sendJson('/v1/catalogue/refresh', 'POST', {});

}



/** `POST /v1/overlay/entries` (local scope): record one reviewed entry. */

export async function postOverlayEntry(

  body: unknown,

): Promise<ApiResult<unknown> & { serverMessage?: string | undefined }> {

  return sendJson('/v1/overlay/entries', 'POST', body);

}



/** `GET /v1/remote/access` (local scope): mode, hosts, hashed sessions (R-N05). */

export async function getRemoteAccess(): Promise<ApiResult<unknown>> {

  return getJson('/v1/remote/access');

}



/**

 * `POST /v1/remote/pairing` (local scope): issues a one-time pairing code.

 * The code is returned once, in memory only — callers must not persist,

 * log, or put it in a URL (ADR-027 proof surface, DW-019).

 */

export async function issuePairingCode(): Promise<ApiResult<{ code: string; expiresAt: number }> & { serverMessage?: string | undefined }> {

  const result = await sendJson('/v1/remote/pairing', 'POST', {});

  if (!result.ok) return result;

  const body = result.value as { code?: unknown; expiresAt?: unknown } | null;

  if (body === null || typeof body.code !== 'string' || body.code === '' || typeof body.expiresAt !== 'number' || !Number.isFinite(body.expiresAt)) {

    return {

      ok: false,

      failure: classifyFailure({

        kind: 'envelope',

        status: 502,

        code: 'malformed-response',

        message: 'The controller responded without a pairing code; none was shown.',

      }),

    };

  }

  return { ok: true, value: { code: body.code, expiresAt: body.expiresAt } };

}



/** `POST /v1/remote/revoke` (local scope): revoke one session by idHash (R-N05). */

export async function revokeRemoteSession(idHash: string): Promise<ApiResult<{ revoked: number }> & { serverMessage?: string | undefined }> {

  const result = await sendJson('/v1/remote/revoke', 'POST', { idHash });

  if (!result.ok) return result;

  const revoked = (result.value as { revoked?: unknown } | null)?.revoked;

  return { ok: true, value: { revoked: typeof revoked === 'number' && Number.isFinite(revoked) ? revoked : 0 } };

}



// --- Design companions (R-P01j, DW-025; ADR-021/028; design-companions

// task 4.1): read-only GETs over the existing seam — catalogue, per-id

// probe, owner-run guidance. The panel never launches, installs or

// connects; those stay behind their explicit-action / specialist gates.



import type {

  CompanionCatalogueRow,

  CompanionDetectionView,

  CompanionGuidanceView,

} from './companions.ts';



export type { CompanionCatalogueRow, CompanionDetectionView, CompanionGuidanceView } from './companions.ts';



/** `GET /v1/design-companions` (read scope): the catalogue in server order. */

export async function listDesignCompanions(): Promise<ApiResult<PageResult<CompanionCatalogueRow>>> {

  return getAllPages<CompanionCatalogueRow>('/v1/design-companions');

}



/** `GET /v1/design-companions/:id/detect` (read scope): one probe verdict. */

export async function getCompanionDetection(id: string): Promise<ApiResult<CompanionDetectionView>> {

  const result = await getJson(`/v1/design-companions/${encodeURIComponent(id)}/detect`);

  if (!result.ok) return result;

  const body = result.value as CompanionDetectionView;

  const evidence = Array.isArray(body?.evidence) ? body.evidence : [];

  return { ok: true, value: { ...body, evidence } };

}



/** `GET /v1/design-companions/:id/guidance` (read scope): owner-run text. */

export async function getCompanionGuidance(id: string): Promise<ApiResult<CompanionGuidanceView>> {

  const result = await getJson(`/v1/design-companions/${encodeURIComponent(id)}/guidance`);

  if (!result.ok) return result;

  return { ok: true, value: result.value as CompanionGuidanceView };

}



// --- Learn missions (learning-paths task 5.1, DW-026; ADR-041

// amendment 1, ADR-017/021/028): the settled mission-progress seam

// (task 1.4) — read is read-scope, enrol/start/block/verify/complete/

// reopen/reset are local-scope POSTs. Failures classify through the

// shared failure mapping (501 unwired / 503 failing / 404 unknown or

// no-enrolment surface verbatim; the view-model sorts them honestly).



import type {

  MissionChapterOutcomeView,

  MissionChapterProgressView,

  MissionChatKind,

  MissionContentView,

  MissionNoteView,

  MissionProgressSnapshotView,

  MissionVerifyOutcomeView,

} from './learn-mission.ts';



export type {

  MissionChapterAction,

  MissionChapterOutcomeView,

  MissionChapterProgressView,

  MissionCheckResultView,

  MissionProgressSnapshotView,

  MissionVerifyOutcomeView,

} from './learn-mission.ts';



function missionBase(projectId: string, missionId: string): string {

  return `/v1/learning/projects/${encodeURIComponent(projectId)}/missions/${encodeURIComponent(missionId)}`;

}



/**

 * `GET .../progress` (read scope): the enrolment snapshot. An empty

 * project id never sends a request (there is no project to read for);

 * a 404 no-enrolment / unknown id and a 501 unwired seam surface as

 * classified failures — never a fabricated snapshot.

 */

export async function getMissionProgress(

  projectId: string,

  missionId: string,

): Promise<ApiResult<MissionProgressSnapshotView>> {

  if (projectId === '') {

    return {

      ok: false,

      failure: classifyFailure({ kind: 'envelope', status: 400, code: 'bad-request', message: 'Select a project first.' }),

    };

  }

  // optional=1: "not enrolled" answers 200, so the browser logs no 404.

  const result = await getJson(`${missionBase(projectId, missionId)}/progress?optional=1`);

  if (!result.ok) return result;

  if ((result.value as { snapshot?: unknown } | null)?.snapshot === null) {

    return { ok: false, failure: { kind: 'error', message: 'no enrolment', retryable: false } };

  }

  const snapshot = (result.value as { snapshot?: MissionProgressSnapshotView } | null)?.snapshot;

  if (snapshot === undefined || snapshot === null || typeof snapshot !== 'object') {

    return {

      ok: false,

      failure: classifyFailure({

        kind: 'envelope', status: 502, code: 'malformed-response',

        message: 'The controller responded without a mission snapshot; nothing was shown as progress.',

      }),

    };

  }

  return { ok: true, value: snapshot };

}



/** `POST .../enrol` (local scope): pin the pack version, seed chapters. */

export async function enrolMission(

  projectId: string,

  missionId: string,

  completionPath: string,

): Promise<ApiResult<MissionProgressSnapshotView> & { serverMessage?: string | undefined }> {

  const result = await sendJson(`${missionBase(projectId, missionId)}/enrol`, 'POST', { completionPath });

  if (!result.ok) return result;

  const snapshot = (result.value as { snapshot?: MissionProgressSnapshotView } | null)?.snapshot;

  if (snapshot === undefined || snapshot === null || typeof snapshot !== 'object') {

    return {

      ok: false,

      failure: classifyFailure({

        kind: 'envelope', status: 502, code: 'malformed-response',

        message: 'The controller responded without a mission snapshot; enrolment was not confirmed.',

      }),

    };

  }

  return { ok: true, value: snapshot };

}



/**

 * `POST .../chapters/:chapterId/<action>` (local scope): start / block /

 * complete / reopen answer `{chapter}`; verify answers

 * `{chapter, passed, results}`. Refusal text rides along verbatim.

 */

export async function postMissionChapterAction(

  projectId: string,

  missionId: string,

  chapterId: string,

  action: string,

  body?: Record<string, unknown>,

): Promise<ApiResult<MissionChapterOutcomeView & { passed?: unknown; results?: unknown }> & { serverMessage?: string | undefined }> {

  const result = await sendJson(

    `${missionBase(projectId, missionId)}/chapters/${encodeURIComponent(chapterId)}/${encodeURIComponent(action)}`,

    'POST',

    body ?? {},

  );

  if (!result.ok) return result;

  const v = (result.value ?? {}) as { chapter?: MissionChapterProgressView; passed?: unknown; results?: unknown };

  // verify also answers passed + results (the per-check rows); keep them for missionVerifyOutcome.

  return { ok: true, value: { chapter: v.chapter as MissionChapterProgressView, ...(v.passed !== undefined ? { passed: v.passed } : {}), ...(v.results !== undefined ? { results: v.results } : {}) } };

}



/** Shape a verify response for the mission view (chapter + check rows). */

export function missionVerifyOutcome(

  value: MissionChapterOutcomeView & { passed?: unknown; results?: unknown },

  chapterId: string,

): MissionVerifyOutcomeView {

  const results = Array.isArray(value.results)

    ? (value.results as MissionVerifyOutcomeView['results'])

    : [];

  return { chapterId, passed: value.passed === true, results };

}



/** `POST .../reset` (local scope): remove stored progress only. */

export async function resetMission(

  projectId: string,

  missionId: string,

): Promise<ApiResult<{ reset: boolean }> & { serverMessage?: string | undefined }> {

  const result = await sendJson(`${missionBase(projectId, missionId)}/reset`, 'POST', {});

  if (!result.ok) return result;

  return { ok: true, value: { reset: true } };

}



/** `GET .../content` (read scope): lesson, brief and glossary text of the installed pack. */

export async function getMissionContent(projectId: string, missionId: string): Promise<ApiResult<MissionContentView>> {

  const result = await getJson(`${missionBase(projectId, missionId)}/content`);

  if (!result.ok) return result;

  const v = result.value as Partial<MissionContentView> | null;

  return { ok: true, value: { chapters: Array.isArray(v?.chapters) ? v.chapters : [], briefs: Array.isArray(v?.briefs) ? v.briefs : [], glossary: typeof v?.glossary === 'string' ? v.glossary : null } };

}



/** Every installed mission (`GET /v1/learning/missions`). */
export async function getInstalledMissions(): Promise<ApiResult<MissionCatalogueEntry[]>> {
  const result = await getJson('/v1/learning/missions');
  return result.ok ? { ok: true, value: parseInstalledMissions(result.value) } : result;
}

/** The learner's local research notes for one mission. */

export async function getMissionNotes(projectId: string, missionId: string): Promise<ApiResult<MissionNoteView[]>> {

  const result = await getJson(`${missionBase(projectId, missionId)}/notes`);

  if (!result.ok) return result;

  const notes = (result.value as { notes?: MissionNoteView[] } | null)?.notes;

  return { ok: true, value: Array.isArray(notes) ? notes : [] };

}



export async function addMissionNote(projectId: string, missionId: string, text: string): Promise<ApiResult<MissionNoteView[]> & { serverMessage?: string | undefined }> {

  const result = await sendJson(`${missionBase(projectId, missionId)}/notes`, 'POST', { text });

  if (!result.ok) return result;

  const notes = (result.value as { notes?: MissionNoteView[] } | null)?.notes;

  return { ok: true, value: Array.isArray(notes) ? notes : [] };

}



/** `POST .../chat` (local scope): a seeded interview or mentor chat; `route` is used only when no chat exists yet. */

export async function createMissionChat(

  projectId: string,

  missionId: string,

  kind: MissionChatKind,

  id: string,

  route?: Record<string, unknown>,

): Promise<ApiResult<{ sessionId: string }> & { serverMessage?: string | undefined }> {

  const result = await sendJson(`${missionBase(projectId, missionId)}/chat`, 'POST', { kind, id, ...(route ? { route } : {}) });

  if (!result.ok) return result;

  const sessionId = (result.value as { session?: { id?: unknown } } | null)?.session?.id;

  if (typeof sessionId !== 'string') return { ok: false, failure: classifyFailure({ kind: 'envelope', status: 502, code: 'malformed-response', message: 'The controller did not confirm the chat.' }) };

  return { ok: true, value: { sessionId } };

}



/** `GET /v1/device` (read scope): profile + worker recommendation (R-N05). */

export async function getDeviceSnapshot(): Promise<ApiResult<unknown>> {

  return getJson('/v1/device');

}



/** `GET /v1/local-models` (read scope): recommendations + policy (R-N05). */

export async function getLocalModels(): Promise<ApiResult<unknown>> {

  return getJson('/v1/local-models');

}



/** `POST /v1/tasks/:id/notes` (local scope); the server's refusal text rides along. */

export async function postTaskNote(taskId: string, text: string): Promise<ApiResult<{ noteId: string }> & { serverMessage?: string | undefined }> {

  const result = await sendJson(`/v1/tasks/${encodeURIComponent(taskId)}/notes`, 'POST', { text });

  if (!result.ok) return result;

  const noteId = (result.value as { noteId?: unknown } | null)?.noteId;

  if (typeof noteId !== 'string') return { ok: false, failure: classifyFailure({ kind: 'envelope', status: 502, code: 'malformed-response', message: 'The controller did not confirm the note; nothing was recorded.' }) };

  return { ok: true, value: { noteId } };

}



// --- Provider/agent registry (R-U02b, UF-07/UF-08, DW-003/DW-006/DW-022;

// ADR-017/018/041): same-origin calls over the new registry routes.

// Records are metadata only — no key material ever travels back; a key

// is posted once to the vault and only its returned id/fingerprint is

// held. Human-gate refusals ride along verbatim (`serverMessage`); the

// delete flow reads `status`/`code` for the `409 provider-in-use`

// reassignment branch.



/** One registered provider record as the API returns it (metadata only). */

export interface ProviderRecordView {

  id: string;

  kind: 'known' | 'custom' | 'local';

  displayName: string | null;

  baseUrl?: string | undefined;

  keyId?: string | undefined;

  keyOrigin?: string | undefined;

  models?: string[] | undefined;

  enabled: boolean;

  /** Live leases still running on a disabled provider (beside the state word). */

  runningOnDisabledCount?: number | undefined;

  createdAt: number;

  updatedAt: number;

}



/** One registered agent record as the API returns it (metadata only). */

export interface AgentRecordView {

  id: string;

  kind: 'discovered' | 'custom-cli';

  displayName: string | null;

  command?: string[] | undefined;

  sandboxLevel?: string | undefined;

  enabled: boolean;

  createdAt: number;

  updatedAt: number;

}



export interface ProviderCreateBody {

  id: string;

  kind: 'known' | 'custom' | 'local';

  displayName?: string | undefined;

  baseUrl?: string | undefined;

  keyId?: string | undefined;

  models?: string[] | undefined;

}



export interface ProviderUpdateBody {

  displayName?: string | undefined;

  baseUrl?: string | undefined;

  keyId?: string | undefined;

  models?: string[] | undefined;

}



export interface AgentCreateBody {

  id: string;

  displayName?: string | undefined;

  command: string[];

  sandboxLevel?: string | undefined;

}



export interface AgentUpdateBody {

  displayName?: string | undefined;

  command?: string[] | undefined;

  sandboxLevel?: string | undefined;

}



/** Parse a provider envelope row defensively; null ⇒ malformed, never a guess. */

export function parseProviderRecord(raw: unknown): ProviderRecordView | null {

  if (typeof raw !== 'object' || raw === null) return null;

  const v = raw as Record<string, unknown>;

  if (typeof v.id !== 'string' || v.id === '' || typeof v.enabled !== 'boolean') return null;

  const kind = v.kind === 'known' || v.kind === 'custom' || v.kind === 'local' ? v.kind : 'custom';

  return {

    id: v.id,

    kind,

    displayName: typeof v.displayName === 'string' ? v.displayName : null,

    ...(typeof v.baseUrl === 'string' && v.baseUrl !== '' ? { baseUrl: v.baseUrl } : {}),

    ...(typeof v.keyId === 'string' && v.keyId !== '' ? { keyId: v.keyId } : {}),

    ...(typeof v.keyOrigin === 'string' && v.keyOrigin !== '' ? { keyOrigin: v.keyOrigin } : {}),

    ...(Array.isArray(v.models) ? { models: v.models.filter((m): m is string => typeof m === 'string') } : {}),

    enabled: v.enabled,

    ...(typeof v.runningOnDisabledCount === 'number' && Number.isFinite(v.runningOnDisabledCount) && v.runningOnDisabledCount > 0

      ? { runningOnDisabledCount: v.runningOnDisabledCount }

      : {}),

    createdAt: typeof v.createdAt === 'number' ? v.createdAt : 0,

    updatedAt: typeof v.updatedAt === 'number' ? v.updatedAt : 0,

  };

}



/** Parse an agent envelope row defensively; null ⇒ malformed, never a guess. */

export function parseAgentRecord(raw: unknown): AgentRecordView | null {

  if (typeof raw !== 'object' || raw === null) return null;

  const v = raw as Record<string, unknown>;

  if (typeof v.id !== 'string' || v.id === '' || typeof v.enabled !== 'boolean') return null;

  const kind = v.kind === 'discovered' ? 'discovered' : 'custom-cli';

  return {

    id: v.id,

    kind,

    displayName: typeof v.displayName === 'string' ? v.displayName : null,

    ...(Array.isArray(v.command) ? { command: v.command.filter((c): c is string => typeof c === 'string') } : {}),

    ...(typeof v.sandboxLevel === 'string' && v.sandboxLevel !== '' ? { sandboxLevel: v.sandboxLevel } : {}),

    enabled: v.enabled,

    createdAt: typeof v.createdAt === 'number' ? v.createdAt : 0,

    updatedAt: typeof v.updatedAt === 'number' ? v.updatedAt : 0,

  };

}



type MutationResult<T> = ApiResult<T> & { serverMessage?: string | undefined; status?: number | undefined; code?: string | undefined };



function malformedRow<T>(message: string): MutationResult<T> {

  return {

    ok: false,

    failure: classifyFailure({ kind: 'envelope', status: 502, code: 'malformed-response', message }),

  };

}



/** `GET /v1/providers` (read scope): every registered provider record.

 *  R-U01b contract: the route returns `{rows,total}`; page through all

 *  pages (100/page) so a >25-row registry is never truncated. */

export async function listProviders(): Promise<ApiResult<ProviderRecordView[]>> {

  const result = await getAllPages<unknown>('/v1/providers');

  if (!result.ok) return result;

  const rows = result.value.rows.map(parseProviderRecord).filter((r): r is ProviderRecordView => r !== null);

  return { ok: true, value: rows };

}



/** `GET /v1/agents` (read scope): every registered agent record.

 *  R-U01b contract: the route returns `{rows,total}`; page through all

 *  pages (100/page) so a >25-row registry is never truncated. */

export async function listAgents(): Promise<ApiResult<AgentRecordView[]>> {

  const result = await getAllPages<unknown>('/v1/agents');

  if (!result.ok) return result;

  const rows = result.value.rows.map(parseAgentRecord).filter((r): r is AgentRecordView => r !== null);

  return { ok: true, value: rows };

}



/** `POST /v1/providers` (local + human): register one provider record. */

export async function createProviderRecord(body: ProviderCreateBody): Promise<MutationResult<ProviderRecordView>> {

  const result = await sendJson('/v1/providers', 'POST', body);

  if (!result.ok) return result;

  const row = parseProviderRecord((result.value as { provider?: unknown }).provider);

  return row !== null ? { ok: true, value: row } : malformedRow('The controller responded without a confirmed provider; reload the list and try again.');

}



/** `PUT /v1/providers/:id` (local + human): update mutable provider fields. */

export async function updateProviderRecord(id: string, body: ProviderUpdateBody): Promise<MutationResult<ProviderRecordView>> {

  const result = await sendJson(`/v1/providers/${encodeURIComponent(id)}`, 'PUT', body);

  if (!result.ok) return result;

  const row = parseProviderRecord((result.value as { provider?: unknown }).provider);

  return row !== null ? { ok: true, value: row } : malformedRow('The controller responded without a confirmed provider; reload the list and try again.');

}



/** `POST /v1/providers/:id/enable|disable`: enable needs a human; disable needs local scope. */

export async function setProviderEnabled(id: string, enabled: boolean): Promise<MutationResult<ProviderRecordView>> {

  const result = await sendJson(`/v1/providers/${encodeURIComponent(id)}/${enabled ? 'enable' : 'disable'}`, 'POST', {});

  if (!result.ok) return result;

  const row = parseProviderRecord((result.value as { provider?: unknown }).provider);

  return row !== null ? { ok: true, value: row } : malformedRow('The controller responded without a confirmed provider; reload the list and try again.');

}



/**

 * `DELETE /v1/providers/:id` (local + human). With `reassignTo`, routing

 * references move to that enabled provider in the same call. A

 * `409 provider-in-use` refusal carries `status`/`code` so the dialog

 * can offer reassignment; the server detail rides verbatim.

 */

export async function deleteProviderRecord(

  id: string,

  reassignTo?: string | undefined,

): Promise<MutationResult<{ reassignedTo?: string | undefined; warning?: string | undefined }>> {

  const path = reassignTo !== undefined && reassignTo !== ''

    ? `/v1/providers/${encodeURIComponent(id)}?reassignTo=${encodeURIComponent(reassignTo)}`

    : `/v1/providers/${encodeURIComponent(id)}`;

  const result = await sendJson(path, 'DELETE');

  if (!result.ok) return result;

  const body = result.value as { reassignedTo?: unknown; warning?: unknown };

  return {

    ok: true,

    value: {

      ...(typeof body.reassignedTo === 'string' ? { reassignedTo: body.reassignedTo } : {}),

      ...(typeof body.warning === 'string' && body.warning !== '' ? { warning: body.warning } : {}),

    },

  };

}



/** `POST /v1/agents` (local + human): register one custom-cli agent. */

export async function createAgentRecord(body: AgentCreateBody): Promise<MutationResult<AgentRecordView>> {

  const result = await sendJson('/v1/agents', 'POST', body);

  if (!result.ok) return result;

  const row = parseAgentRecord((result.value as { agent?: unknown }).agent);

  return row !== null ? { ok: true, value: row } : malformedRow('The controller responded without a confirmed agent; reload the list and try again.');

}



/** `PUT /v1/agents/:id` (local + human, custom-cli only): update mutable fields. */

export async function updateAgentRecord(id: string, body: AgentUpdateBody): Promise<MutationResult<AgentRecordView>> {

  const result = await sendJson(`/v1/agents/${encodeURIComponent(id)}`, 'PUT', body);

  if (!result.ok) return result;

  const row = parseAgentRecord((result.value as { agent?: unknown }).agent);

  return row !== null ? { ok: true, value: row } : malformedRow('The controller responded without a confirmed agent; reload the list and try again.');

}



/** `POST /v1/agents/:id/enable|disable` (local scope, any kind). */

export async function setAgentEnabled(id: string, enabled: boolean): Promise<MutationResult<AgentRecordView>> {

  const result = await sendJson(`/v1/agents/${encodeURIComponent(id)}/${enabled ? 'enable' : 'disable'}`, 'POST', {});

  if (!result.ok) return result;

  const row = parseAgentRecord((result.value as { agent?: unknown }).agent);

  return row !== null ? { ok: true, value: row } : malformedRow('The controller responded without a confirmed agent; reload the list and try again.');

}



/** `DELETE /v1/agents/:id` (local scope, custom-cli only; refused while leased). */

export async function deleteAgentRecord(id: string): Promise<MutationResult<{ deleted: boolean }>> {

  const result = await sendJson(`/v1/agents/${encodeURIComponent(id)}`, 'DELETE');

  if (!result.ok) return result;

  const body = result.value as { deleted?: unknown };

  return { ok: true, value: { deleted: body.deleted !== false } };

}



export interface BrowseEntryView {

  name: string;

  path: string;

  hasGit: boolean;

  hasOpenSpec: boolean;

  hasPackageJson: boolean;

  hasDocs: boolean;

  suggestedId: string | null;

  defaultBranch: string | null;

  alreadyRegistered: boolean;

}



export interface BrowseResultView {

  path: string | null;

  parent: string | null;

  roots: Array<{ label: string; path: string }>;

  entries: BrowseEntryView[];

  truncated: boolean;

}



/** `GET /v1/fs/browse` (local scope): browse folders to open an existing project. */

export async function browseDirectories(path?: string | null): Promise<ApiResult<BrowseResultView>> {
  const qs = path && path.trim() !== '' ? `?path=${encodeURIComponent(path)}` : '';
  const result = await getJson(`/v1/fs/browse${qs}`);
  if (!result.ok) return result;
  return { ok: true, value: result.value as BrowseResultView };
}


// --- Agent transcript (web-premium-shell; backend route pending). The
// route may not exist yet: 404/501 is "not available", never an error.
export interface TranscriptLine {
  at: string | number | null;
  role: string;
  text: string;
}

export type TranscriptResult =
  | { ok: true; lines: TranscriptLine[] }
  | { ok: false; missing: true }
  | { ok: false; missing: false; message: string };

/** Normalise the (not yet frozen) transcript payload into lines. Pure. */
export function parseTranscript(value: unknown): TranscriptLine[] {
  const obj = (typeof value === 'object' && value !== null ? value : {}) as Record<string, unknown>;
  // The controller parses the agent's JSON stream into `turns`; `lines` is that raw stream, unreadable as prose.
  if (Array.isArray(obj.turns) && obj.turns.length > 0) return obj.turns.flatMap(transcriptTurn);
  const text = typeof value === 'string' ? value : typeof obj.transcript === 'string' ? obj.transcript : typeof obj.text === 'string' ? obj.text : null;
  if (text !== null) return text.split('\n').map((t) => ({ at: null, role: '', text: t }));
  const rows = Array.isArray(value) ? value : Array.isArray(obj.rows) ? obj.rows : Array.isArray(obj.entries) ? obj.entries : Array.isArray(obj.lines) ? obj.lines : [];
  return rows.flatMap((r): TranscriptLine[] => {
    if (typeof r === 'string') return [{ at: null, role: '', text: r }];
    if (typeof r !== 'object' || r === null) return [];
    const e = r as Record<string, unknown>;
    const t = typeof e.text === 'string' ? e.text : typeof e.content === 'string' ? e.content : typeof e.line === 'string' ? e.line : null;
    if (t === null) return [];
    const at = typeof e.at === 'string' || typeof e.at === 'number' ? e.at : typeof e.createdAt === 'string' || typeof e.createdAt === 'number' ? e.createdAt : null;
    const role = typeof e.role === 'string' ? e.role : typeof e.stream === 'string' ? e.stream : '';
    return [{ at, role, text: t }];
  });
}

/** One parsed turn as a readable line: a tool turn names the tool and what it touched (as the TUI does). */
function transcriptTurn(raw: unknown): TranscriptLine[] {
  if (typeof raw !== 'object' || raw === null) return [];
  const t = raw as Record<string, unknown>;
  const at = typeof t.ts === 'string' ? t.ts : null;
  const role = typeof t.role === 'string' ? t.role : '';
  if (role !== 'tool') return typeof t.text === 'string' && t.text.trim() !== '' ? [{ at, role: role === 'assistant' ? 'agent' : role, text: t.text }] : [];
  const a = (typeof t.args === 'object' && t.args !== null ? t.args : {}) as Record<string, unknown>;
  const s = (k: string): string | undefined => (typeof a[k] === 'string' && a[k] !== '' ? a[k] as string : undefined);
  const code = s('code');
  const call = code ? /tools\.devweft\.([a-z_]+)/i.exec(code)?.[1] : undefined;
  const arg = s('file_path') ?? s('filePath') ?? s('path') ?? s('command') ?? s('pattern') ?? s('query') ?? s('url') ?? s('description')
    ?? (call ? `devweft ${call.replace(/_/g, ' ')}` : code?.split('\n')[0]) ?? '';
  // Paths inside the task checkout read relative to it (./convert.py), as in the TUI.
  const shown = arg.replace(/\/[^\s]*?\/checkouts\/[^/\s]+\/[^/\s]+(?=\/|\s|$)/g, '.');
  return [{ at, role: 'tool', text: `${typeof t.tool === 'string' ? t.tool : 'tool'} ${shown.slice(0, 200)}`.trim() }];
}

/** `GET /v1/tasks/:id/transcript` (read scope, when the controller has it). */
export async function getTaskTranscript(taskId: string): Promise<TranscriptResult> {
  try {
    const res = await fetch(`/v1/tasks/${encodeURIComponent(taskId)}/transcript`, { headers: { accept: 'application/json' } });
    if (res.status === 404 || res.status === 501) return { ok: false, missing: true };
    if (!res.ok) return { ok: false, missing: false, message: `Transcript request failed (${res.status}).` };
    const type = res.headers.get('content-type') ?? '';
    const body: unknown = type.includes('json') ? await res.json() : await res.text();
    return { ok: true, lines: parseTranscript(body) };
  } catch {
    return { ok: false, missing: false, message: 'Controller unreachable.' };
  }
}

// --- Automatic integration (auto-integrate) --------------------------------

export type AutoIntegration = { status: 'integrated'; mergeSha: string } | { status: 'refused'; message: string };
const autoPath = (projectId: string): string => `/v1/projects/${encodeURIComponent(projectId)}/auto-integrate`;
export function getAutoIntegrate(projectId: string) { return sendJson(autoPath(projectId), 'GET'); }
export function setAutoIntegrate(projectId: string, enabled: boolean, headers?: Record<string, string>) {
  return sendJson(`${autoPath(projectId)}/${enabled ? 'enable' : 'disable'}`, 'POST', {}, headers);
}

export async function getPinnedDiff(taskId: string): Promise<{ diff: string; headSha: string } | null> {
  const r = await sendJson(`/v1/tasks/${encodeURIComponent(taskId)}/diff?pinned=1`, 'GET');
  const b = (r.ok ? r.value : null) as { diff?: unknown; headSha?: unknown } | null;
  return typeof b?.diff === 'string' && typeof b.headSha === 'string' && b.headSha !== '' ? { diff: b.diff, headSha: b.headSha } : null;
}
export interface MergePreview { sha: string | null; target: string; tasks: Array<{ id: string; title: string | null; mergeSha: string; auto: boolean; reviewer: string | null }> }
export async function getMergePreview(projectId: string): Promise<MergePreview | null> {
  const r = await sendJson(`/v1/projects/${encodeURIComponent(projectId)}/merge-preview`, 'GET');
  const b = (r.ok ? r.value : null) as MergePreview | null;
  return b && Array.isArray(b.tasks) ? b : null;
}
export function undoIntegration(taskId: string, reason: string, headers?: Record<string, string>) {
  return sendJson(`/v1/tasks/${encodeURIComponent(taskId)}/undo-integration`, 'POST', { reason }, headers);
}

// --- Automatic checks (task-acceptance-gate) --------------------------------

export interface ProjectCheck { name: string; command: string[] }
export interface ProjectChecksState { checks: ProjectCheck[]; confirmedAt: number | null; timeoutMs: number; aiReview: boolean }
export interface TaskRunCheckView { name: string; outcome: 'passed' | 'failed' | 'timed-out' | 'not-started'; exitCode: number | null; ms: number; tail: string }
export interface TaskRunReviewView { status: 'done' | 'skipped' | 'failed'; model: string | null; text?: string; reason?: string }
export interface TaskRunView { id: number; passed: boolean; level: string | null; failures: number; createdAt: number; results: TaskRunCheckView[]; review?: TaskRunReviewView | null }
type Served<T> = ApiResult<T> & { serverMessage?: string | undefined };
const checksPath = (projectId: string): string => `/v1/projects/${encodeURIComponent(projectId)}/checks`;

export async function getProjectChecks(projectId: string): Promise<Served<ProjectChecksState>> {
  return sendJson(checksPath(projectId), 'GET') as Promise<Served<ProjectChecksState>>;
}

export async function putProjectChecks(projectId: string, body: Omit<ProjectChecksState, 'confirmedAt'>): Promise<Served<ProjectChecksState>> {
  return sendJson(checksPath(projectId), 'PUT', body) as Promise<Served<ProjectChecksState>>;
}

export async function detectProjectChecks(projectId: string): Promise<Served<{ proposed: Array<ProjectCheck & { source: string }> }>> {
  return sendJson(`${checksPath(projectId)}/detect`, 'GET') as Promise<Served<{ proposed: Array<ProjectCheck & { source: string }> }>>;
}

export async function getTaskRuns(taskId: string): Promise<Served<{ runs: TaskRunView[] }>> {
  return sendJson(`/v1/tasks/${encodeURIComponent(taskId)}/runs`, 'GET') as Promise<Served<{ runs: TaskRunView[] }>>;
}

export interface ModelReportRowView { model: string; role: string; tasks: number; firstTryPassed: number; avgRetries: number }

export async function getModelReport(): Promise<Served<{ rows: ModelReportRowView[] }>> {
  return sendJson('/v1/models/report', 'GET') as Promise<Served<{ rows: ModelReportRowView[] }>>;
}

// --- Quality stack (default-quality-stack) ---------------------------------

export interface QualityStatus {
  openspec: { installed: boolean; version: string | null; initialised: boolean };
  graphify: { installed: boolean; version: string | null; graphAgeMs: number | null };
  ponytail: { level: string; installed: boolean };
  /** Absent from controllers older than migration 34. */
  trainingConsent?: boolean;
}
export type QualityChange = { ponytail?: string; openspec?: 'init'; graphify?: 'build'; trainingConsent?: boolean };
type QualityResult = ApiResult<QualityStatus> & { serverMessage?: string | undefined };

const qualityPath = (projectId: string): string => `/v1/projects/${encodeURIComponent(projectId)}/quality`;

export async function getQualityStack(projectId: string): Promise<QualityResult> {
  return sendJson(qualityPath(projectId), 'GET') as Promise<QualityResult>;
}

export async function putQualityStack(projectId: string, change: QualityChange): Promise<QualityResult> {
  return sendJson(qualityPath(projectId), 'PUT', change) as Promise<QualityResult>;
}

export async function installGraphify(): Promise<ApiResult<unknown> & { serverMessage?: string | undefined }> {
  return sendJson('/v1/setup/quality/graphify/install', 'POST', {});
}

export async function installOpenSpec(): Promise<ApiResult<unknown> & { serverMessage?: string | undefined }> {
  return sendJson('/v1/setup/quality/openspec/install', 'POST', {});
}
