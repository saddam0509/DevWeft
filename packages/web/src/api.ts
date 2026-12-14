// Same-origin client for the consumed /v1 contract (M5-01, ADR-018).
// Every failure is classified into an explicit UI state (failure.ts);
// the session cookie is HttpOnly — this code never reads it.
import { classifyFailure, type FailureState } from './failure.ts';
import { getJsonShared, type GetResult } from './http-get.ts';

export { getJsonShared };
import type { LearningAidsView, LearningExplanationView } from './learning.ts';
import type { PluginCommandBody, PluginDetailView, PluginIntakeView } from './plugins.ts';
import type { KnowledgeSearchRow } from './knowledge-search.ts';
import type { RegistryEntryView, SkillPathView } from './skill-registry.ts';
import type { OverlayRowView } from './models-catalogue.ts';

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

export async function listTasks(projectId: string): Promise<ApiResult<TaskSummary[]>> {
  // WD-19 (R-N12): with no project selected there is nothing to list —
  // never send `?project=` empty, which the server answers 400
  // "project query parameter is required" during fast navigation
  // before the registry resolves the selection.
  if (projectId === '') return { ok: true, value: [] };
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

/** `GET /v1/task-templates` (read scope): the bundled catalogue. */
export async function listTaskTemplates(): Promise<ApiResult<TaskTemplate[]>> {
  const result = await getJson('/v1/task-templates');
  if (!result.ok) return result;
  const body = result.value as { templates?: TaskTemplate[] };
  return { ok: true, value: body.templates ?? [] };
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

/** Every skill intake (R-N04): the read route without a status filter. */
export async function listSkillIntakes(): Promise<ApiResult<SkillIntakeView[]>> {
  const result = await getJson('/v1/skills');
  if (!result.ok) return result;
  const body = result.value as { skills?: SkillIntakeView[] };
  return { ok: true, value: body.skills ?? [] };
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
): Promise<ApiResult<unknown> & { serverMessage?: string | undefined }> {
  let res: Response;
  try {
    res = await fetch(path, {
      method,
      headers: { accept: 'application/json', 'content-type': 'application/json' },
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
): Promise<ApiResult<unknown> & { serverMessage?: string | undefined }> {
  return sendJson(path, 'POST', body);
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
  | { command: 'review'; verdict: TaskReviewVerdict }
  | { command: 'integrate' }
  // R-N01 owner lifecycle commands (design.md §5).
  | { command: 'cancel'; reason?: string }
  | { command: 'hold'; reason?: string }
  | { command: 'release-hold' }
  // R-K20 F6: held-draft marker commands (draft only, server-authoritative).
  | { command: 'hold-draft' }
  | { command: 'mark-ready' }
  | { command: 'pause' }
  | { command: 'resume' }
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
): Promise<ApiResult<TaskSummary & LifecycleCommandResult> & { serverMessage?: string | undefined }> {
  const result = await sendJson(`/v1/tasks/${encodeURIComponent(taskId)}/commands`, 'POST', body);
  if (!result.ok) return result;
  const rawPayload = result.value as {
    task?: TaskSummary;
    followUp?: TaskSummary;
    retryOf?: string | null;
    taskId?: string;
    deleted?: boolean;
    mergeSha?: string;
  };
  const payload: LifecycleCommandResult = {
    ...(rawPayload.task !== undefined ? { task: rawPayload.task } : {}),
    ...(rawPayload.followUp !== undefined ? { followUp: rawPayload.followUp } : {}),
    ...(typeof rawPayload.retryOf === 'string' ? { retryOf: rawPayload.retryOf } : {}),
    ...(rawPayload.taskId !== undefined ? { taskId: rawPayload.taskId } : {}),
    ...(rawPayload.deleted !== undefined ? { deleted: rawPayload.deleted } : {}),
    ...(typeof rawPayload.mergeSha === 'string' ? { mergeSha: rawPayload.mergeSha } : {}),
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

/** `GET /v1/vault/keys` (read scope): metadata rows only, never secrets. */
export async function listVaultKeys(): Promise<ApiResult<VaultKeyView[]>> {
  const result = await getJson('/v1/vault/keys');
  if (!result.ok) return result;
  const body = result.value as { keys?: VaultKeyView[] };
  return { ok: true, value: body.keys ?? [] };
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

/** `GET /v1/accounts` + `GET /v1/quota`; the pure join lives in accounts-model.ts. */
export async function listAccountsWithQuota(): Promise<
  ApiResult<AccountsWithQuotaView> & { serverMessage?: string | undefined }
> {
  const [accountsResult, quotaResult] = await Promise.all([getJson('/v1/accounts'), getJson('/v1/quota')]);
  if (!accountsResult.ok) return accountsResult as unknown as ApiResult<AccountsWithQuotaView> & { serverMessage?: string | undefined };
  let quota: QuotaWireRow[] = [];
  let quotaStale = false;
  if (quotaResult.ok) {
    const body = quotaResult.value as { quota?: QuotaWireRow[] };
    quota = body.quota ?? [];
  } else {
    // Quota is additive: unwired (501) or failed degrades gracefully, never
    // turning an accounts read into a failure.
    quotaStale = true;
  }
  const accountsRaw = accountsResult.value as { accounts?: AccountWire[] };
  const accounts = accountsRaw.accounts ?? [];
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

/** `GET /v1/projects/:id/leadership` (read): holder, epoch, lease times, history (additive fields). */
export async function getLeadership(
  projectId: string,
): Promise<ApiResult<LeadershipWire> & { serverMessage?: string | undefined }> {
  const result = await getJson(`/v1/projects/${encodeURIComponent(projectId)}/leadership`);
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

/** `GET /v1/models` (read): provider/model catalogue rows for the architect editor pool. */
export async function listModels(): Promise<ApiResult<{ provider: string; model: string }[]>> {
  const result = await getJson('/v1/models');
  if (!result.ok) return result;
  const body = result.value as { models?: Array<{ provider?: unknown; model?: unknown }> };
  const models = (body.models ?? [])
    .filter((m): m is { provider: string; model: string } =>
      typeof m.provider === 'string' && typeof m.model === 'string');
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

/** Reviewed overlay rows narrowed for the chain picker (M10-04). */
export async function getOverlayEntries(): Promise<ApiResult<OverlayRowsForRoles[]>> {
  const result = await getJson('/v1/overlay');
  if (!result.ok) return result;
  const body = result.value as { overlay?: OverlayRowsForRoles[] };
  return { ok: true, value: body.overlay ?? [] };
}

/** Recipe summaries (M10-04): `GET /v1/recipes` → `{ recipes }`. */
export async function listRecipes(): Promise<ApiResult<RecipeSummary[]>> {
  const result = await getJson('/v1/recipes');
  if (!result.ok) return result;
  const body = result.value as { recipes?: RecipeSummary[] };
  return { ok: true, value: body.recipes ?? [] };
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

/** Agent plugin offers with disclosed changes (M10-03, ADR-042). */
export async function listAgentPlugins(): Promise<ApiResult<AgentPluginOffer[]>> {
  const result = await getJson('/v1/setup/plugins');
  if (!result.ok) return result;
  const body = result.value as { plugins?: AgentPluginOffer[] };
  return { ok: true, value: body.plugins ?? [] };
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

/** Reviewed overlay entries (M10-03): provider/model/access rows. */
export async function listOverlay(): Promise<ApiResult<OverlayEntryView[]>> {
  const result = await getJson('/v1/overlay');
  if (!result.ok) return result;
  const body = result.value as { overlay?: OverlayEntryView[] };
  return { ok: true, value: body.overlay ?? [] };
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

/** `GET /v1/learning/explanations?taskId=` (M11-01): labelled stored records only. */
export async function getLearningExplanations(taskId: string): Promise<ApiResult<LearningExplanationView[]>> {
  const result = await getJson(`/v1/learning/explanations?taskId=${encodeURIComponent(taskId)}`);
  if (!result.ok) return result;
  const body = result.value as { explanations?: LearningExplanationView[] };
  return { ok: true, value: body.explanations ?? [] };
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
export async function getConversation(taskId: string): Promise<ApiResult<ConversationEntry[]>> {
  const result = await getJson(`/v1/tasks/${encodeURIComponent(taskId)}/conversation`);
  if (!result.ok) return result;
  return { ok: true, value: (result.value as { entries?: ConversationEntry[] }).entries ?? [] };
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
): Promise<ApiResult<{ rows: KnowledgeSearchRow[]; synced: boolean }>> {
  const result = await getJson(path);
  if (!result.ok) return result;
  const body = result.value as { results?: KnowledgeSearchRow[]; synced?: boolean };
  return { ok: true, value: { rows: body.results ?? [], synced: body.synced ?? true } };
}

/** `GET /v1/skills/registry` (read scope): every pinned registry entry. */
export async function listSkillRegistry(): Promise<ApiResult<RegistryEntryView[]>> {
  const result = await getJson('/v1/skills/registry');
  if (!result.ok) return result;
  const body = result.value as { skills?: RegistryEntryView[] };
  return { ok: true, value: body.skills ?? [] };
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

/** `GET /v1/skills/paths` (read scope): per-agent skill paths + verification. */
export async function listSkillPaths(): Promise<ApiResult<SkillPathView[]>> {
  const result = await getJson('/v1/skills/paths');
  if (!result.ok) return result;
  const body = result.value as { paths?: SkillPathView[] };
  return { ok: true, value: body.paths ?? [] };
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

/** `GET /v1/models` (read scope): `{ models: [{ provider, model, entry }] }`. */
export async function listCatalogueModels(): Promise<ApiResult<CatalogueModelEntryView[]>> {
  const result = await getJson('/v1/models');
  if (!result.ok) return result;
  const body = result.value as { models?: CatalogueModelEntryView[] };
  return { ok: true, value: body.models ?? [] };
}

/** Reviewed overlay rows narrowed for the catalogue join (R-N04). */
export async function listOverlayRowsCatalogue(): Promise<ApiResult<OverlayRowView[]>> {
  const result = await getJson('/v1/overlay');
  if (!result.ok) return result;
  const body = result.value as { overlay?: OverlayRowView[] };
  return { ok: true, value: body.overlay ?? [] };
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
