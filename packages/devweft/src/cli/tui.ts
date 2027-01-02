// `devweft tui` (M5-03, ADR-020 as amended by ADR-038; DW-003, DW-021,
// DW-022, DW-024): the Ink 8 bounded live view as a loopback client only.
// The running controller (`devweft serve`) owns the store (ADR-017); this
// command connects through `LoopbackClient`, follows the consumed SSE
// stream resumed by Last-Event-ID, and never opens the store itself.
//
// A non-TTY stdout (pipe, redirect, CI) degrades to a bounded one-shot
// plain-lines replay of the stored events and exits 0 — the same
// degradation `status --project` applies to its replay
// (app-e2e-tui-non-tty-oneshot, D4) — so scripts can snapshot the feed
// without a live follow that never ends. Non-interactive stdin with a TTY
// stdout (and an Ink initialisation failure on a TTY) degrades to the
// plain CLI line streaming of the same feed — no box-drawing, no ANSI
// full-screen control, no keyboard block — the `logs -f` shape. Plain CLI
// commands and `logs -f` stay first-class; the TUI is one more client.

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { statfs } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { loadavg, totalmem, freemem, cpus as hostCpus } from 'node:os';
import { detectDeviceProfile, createLiveProbe, memorySampler } from '../device/index.ts';
import type { DataRoots } from '../platform/index.ts';
import { LoopbackClient, EXIT_OK, EXIT_USAGE, EXIT_FAILURE } from './client.ts';
import type { ClientOutcome } from './client.ts';
import { sanitize, jsonLine } from './render.ts';
import type { CliIo } from './index.ts';
import { VERSION } from '../index.ts';
import type { TuiApprovalItem, TuiCompanionRow, TuiMachineReading, TuiSetupStep, TuiTaskRow, TuiLearnMissionReading, TuiLearnMissionSnapshot, TuiLearnChapterVerify } from '../tui/pure.ts';
import type { LearningPathCatalogue } from '../learning/index.ts';
import { BUILT_IN_MERMAID, companionLabel } from '../companions/index.ts';
import type { CompanionDetection, CompanionView } from '../companions/index.ts';
import { colorDepthFromEnv, parseReviewDiff, reducedMotionFromEnv, wizardLine, wizardStepsToTuiState, classifyMissionReading, learnCatalogueFrom, learnMissionPlainLines, recoveryLines, architectureLines, enableMouseMode, installMouseInputFilter } from '../tui/pure.ts';
import type { TuiMouseEvent } from '../tui/pure.ts';
import { LEARN_EXIT, installFnKeyFilter } from './tui-workspace.ts';

/**
 * One degraded (non-TTY) output line: kind, id and sanitised payload, no
 * ANSI or box-drawing. The formatter is duplicated from the tui model's
 * `formatPlainLine` on purpose: this module must not statically import
 * the tui port, whose Ink renderer is loaded lazily below (and must stay
 * absent for installs without ink — and for the `about` scratch copies,
 * which copy `src/` with no node_modules at all).
 */
function formatPlainLine(event: Record<string, unknown>): string {
  const id = typeof event.id === 'number' ? event.id : 0;
  const kind = typeof event.kind === 'string' ? sanitize(event.kind) : 'event';
  // Sanitise payload strings before JSON-encoding (see the tui model):
  // after encoding, a raw ESC is the visible text `\u001b` and inert to a
  // post-encoding strip.
  const payload = event.payload !== undefined ? JSON.stringify(sanitizeValue(event.payload)) : '';
  return payload === '' ? `${kind} ${id}` : `${kind} ${id} ${payload}`;
}

function sanitizeValue(value: unknown): unknown {
  if (typeof value === 'string') return sanitize(value);
  if (Array.isArray(value)) return value.map(sanitizeValue);
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = sanitizeValue(v);
    }
    return out;
  }
  return value;
}

/** Structural slice of LoopbackClient the tui command needs (test seam). */
export interface TuiApiClient {
  request<T>(method: string, path: string, body?: unknown): Promise<ClientOutcome<T>>;
  followEvents(opts: {
    lastId: number;
    onEvent: (event: Record<string, unknown>) => void;
    /** CORRECTION 3 item 1: stream opened (HTTP 200), before any event. */
    onOpen?: (() => void) | undefined;
    signal: AbortSignal;
    retryWindowMs?: number;
    roots?: DataRoots;
    tail?: number | undefined;
  }): Promise<{ lastId: number; interrupted: boolean; message?: string }>;
  /**
   * Bounded one-shot replay (the `status --project` shape): stored events
   * after `afterId`, ending deterministically on the server's
   * `replay-complete` marker. The non-TTY `tui` branch reads through this
   * and never follows live events (app-e2e-tui-non-tty-oneshot, D4).
   */
  readEventsOnce(opts: {
    afterId: number;
    onEvent: (event: Record<string, unknown>) => void;
    signal?: AbortSignal | undefined;
    roots?: DataRoots | undefined;
  }): Promise<{ lastId: number; interrupted: boolean; message?: string }>;
}

/** Project-list seam (CORRECTION 2 item 1): `GET /v1/projects` ids, in order.
 *  Paginated contract (web-ui-consistency 1.1): `{ rows, total }`.
 *  Pages through until `total` (bounded at 20 pages × 100) so a
 *  >25-project registry never truncates silently (opus review fix 2). */
export async function listProjectIds(client: TuiApiClient): Promise<string[]> {
  const ids: string[] = [];
  let total = Number.POSITIVE_INFINITY;
  for (let page = 0; page < 20 && ids.length < total; page += 1) {
    const res = await client.request<{ rows: ProjectRowBody[]; total?: number }>(
      'GET',
      `/v1/projects?limit=100&offset=${ids.length}`,
    );
    if (!res.ok) return page === 0 ? [] : ids;
    const rows = res.value.rows ?? [];
    total = typeof res.value.total === 'number' && Number.isFinite(res.value.total)
      ? res.value.total
      : ids.length + rows.length;
    for (const p of rows) if (typeof p.id === 'string' && p.id !== '') ids.push(p.id);
    if (rows.length === 0) break;
  }
  return ids;
}

/**
 * All-projects task load (CORRECTION 2 item 1): list `GET /v1/projects`,
 * then load each project's tasks through the same per-project
 * `GET /v1/tasks?project=<id>` calls the `--project` path uses. Exported
 * for the wiring tests (two projects, no `--project`).
 */
export async function loadAllProjectTasks(client: TuiApiClient): Promise<TuiTaskRow[]> {
  const ids = await listProjectIds(client);
  const rows: TuiTaskRow[] = [];
  for (const id of ids) rows.push(...(await loadProjectTasks(client, id)));
  return rows;
}

/** One project's tasks page (the `--project` path's read), checkout probe included.
 *  Paginated contract (web-ui-consistency 1.1/5.2): `{ rows, total }`. */
export async function loadProjectTasksPage(
  client: TuiApiClient,
  projectId: string,
  page: { limit: number; offset: number },
): Promise<{ rows: TuiTaskRow[]; total: number }> {
  const listed = await client.request<{ rows: TaskRowBody[]; total: number }>(
    'GET',
    `/v1/tasks?project=${encodeURIComponent(projectId)}&limit=${page.limit}&offset=${page.offset}`,
  );
  if (!listed.ok) return { rows: [], total: 0 };
  const rows = toTaskRows(listed.value.rows ?? []);
  const total = typeof listed.value.total === 'number' && Number.isFinite(listed.value.total) ? listed.value.total : rows.length;
  return { rows, total };
}

/** One project's tasks (the `--project` path's read), checkout probe included.
 *  Pages through until `total` (bounded at 20 pages × 100) so the
 *  all-projects load never sees a silent first page (opus review fix 2). */
export async function loadProjectTasks(client: TuiApiClient, projectId: string): Promise<TuiTaskRow[]> {
  const bodies: TaskRowBody[] = [];
  let total = Number.POSITIVE_INFINITY;
  for (let page = 0; page < 20 && bodies.length < total; page += 1) {
    const listed = await client.request<{ rows: TaskRowBody[]; total?: number }>(
      'GET',
      `/v1/tasks?project=${encodeURIComponent(projectId)}&limit=100&offset=${bodies.length}`,
    );
    if (!listed.ok) return page === 0 ? [] : toTaskRows(bodies);
    const rows = listed.value.rows ?? [];
    total = typeof listed.value.total === 'number' && Number.isFinite(listed.value.total)
      ? listed.value.total
      : bodies.length + rows.length;
    bodies.push(...rows);
    if (rows.length === 0) break;
  }
  const rows = toTaskRows(bodies);
  // Detail metadata (addendum): the checkout POST is the only read
  // carrying the checkout path; probe the selected task only (the
  // detail column asks for one at a time), best-effort.
  const first = rows[0];
  if (first) {
    const res = await client.request<{ checkoutPath?: string }>('POST', `/v1/tasks/${encodeURIComponent(first.id)}/commands`, { command: 'checkout' }).catch(() => null);
    if (res !== null && res.ok && typeof res.value.checkoutPath === 'string') first.checkoutPath = res.value.checkoutPath;
  }
  return rows;
}

/** Global search (4.3): `GET /v1/search` grouped rows over the loopback
 *  client. Malformed/absent groups degrade to honest empty/501 rows —
 *  never fabricated hits. Snippets stay inert plain text. */
export async function runGlobalSearch(
  client: TuiApiClient,
  query: string,
  projectId: string | null,
): Promise<import('../tui/pure.ts').TuiSearchGroup[] | null> {
  if (projectId === null || projectId === '') return null;
  const params = new URLSearchParams({ q: query, project: projectId });
  const res = await client.request<{ groups?: Record<string, { rows?: Array<Record<string, unknown>>; total?: unknown; status?: unknown; detail?: unknown; truncated?: unknown; unavailable?: unknown }> }>(
    'GET',
    `/v1/search?${params.toString()}`,
  );
  if (!res.ok) return null;
  const raw = res.value.groups ?? {};
  const order = ['tasks', 'specs', 'files', 'agents', 'providers'] as const;
  const groups: import('../tui/pure.ts').TuiSearchGroup[] = [];
  for (const kind of order) {
    const g = raw[kind];
    if (g === undefined || g === null) continue;
    const status: 200 | 501 = g.status === 501 ? 501 : 200;
    const rows: import('../tui/pure.ts').TuiSearchRow[] = [];
    for (const r of Array.isArray(g.rows) ? g.rows : []) {
      const s = (v: unknown): string => (typeof v === 'string' ? v : '');
      let row: import('../tui/pure.ts').TuiSearchRow | null = null;
      if (kind === 'tasks') {
        const id = s(r.id);
        if (id !== '') row = { id, label: s(r.title) || id, detail: s(r.status) };
      } else if (kind === 'specs' || kind === 'files') {
        const path = s(r.path);
        if (path !== '') row = { id: path, label: path, detail: kind === 'files' ? s(r.snippet) : s(r.kind) || 'spec', path };
      } else {
        const id = s(r.id);
        if (id !== '') row = { id, label: s(r.name) || id, detail: s(r.detail) };
      }
      if (row !== null) rows.push(row);
    }
    const total = typeof g.total === 'number' && Number.isFinite(g.total) ? g.total : rows.length;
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
  return groups;
}

/**
 * Send one confirmed supported local command (m12-review-workflow):
 * review-pass and local integrate go through the `commands` endpoint
 * under the existing `local` scope. The protected `approve-merge` route
 * is never called from here — it stays fenced server-side (501) and the
 * client distinguishes it from local integration. Unsupported
 * task/command combinations send nothing and refuse locally.
 */
/** Editable task fields the `edit` command may patch (mirrors the Web UI
 * `TaskCommandBody.edit`: title/objective/acceptance/dependsOn/role). */
export interface TuiEditPatch {
  title?: string;
  objective?: string;
  acceptance?: string;
  dependsOn?: string[];
  role?: string;
}

/** Request body for one R-N08 lifecycle command: the same
 * `POST /v1/tasks/:id/commands` bodies the Web UI sends (R-N01).
 * `edit` carries an optional field patch; everything else carries no body
 * beyond `command` (request-changes carries its note). */
export function lifecycleCommandBody(
  action: 'cancel' | 'hold' | 'release-hold' | 'pause' | 'resume' | 'retry' | 'request-changes' | 'mark-ready' | 'hold-draft' | 'edit' | 'delete',
  note?: string,
  patch?: TuiEditPatch,
): { command: string; note?: string; title?: string; objective?: string; acceptance?: string; dependsOn?: string[]; role?: string } {
  switch (action) {
    case 'cancel': return { command: 'cancel' };
    case 'hold': return { command: 'hold' };
    case 'release-hold': return { command: 'release-hold' };
    case 'pause': return { command: 'pause' };
    case 'resume': return { command: 'resume' };
    case 'retry': return { command: 'retry' };
    case 'request-changes': return { command: 'request-changes', note: (note ?? '').trim() };
    case 'mark-ready': return { command: 'mark-ready' };
    case 'hold-draft': return { command: 'hold-draft' };
    case 'delete': return { command: 'delete' };
    case 'edit': {
      const body: { command: 'edit'; title?: string; objective?: string; acceptance?: string; dependsOn?: string[]; role?: string } = { command: 'edit' };
      if (patch?.title !== undefined) body.title = patch.title;
      if (patch?.objective !== undefined) body.objective = patch.objective;
      if (patch?.acceptance !== undefined) body.acceptance = patch.acceptance;
      if (patch?.dependsOn !== undefined) body.dependsOn = patch.dependsOn;
      if (patch?.role !== undefined) body.role = patch.role;
      return body;
    }
  }
}

/** Send one lifecycle command (R-N08) through the loopback seam. */
export async function runLifecycleCommand(
  client: TuiApiClient,
  taskId: string,
  action: 'cancel' | 'hold' | 'release-hold' | 'pause' | 'resume' | 'retry' | 'request-changes' | 'mark-ready' | 'hold-draft' | 'edit' | 'delete',
  note?: string,
  patch?: TuiEditPatch,
): Promise<{ ok: boolean; message?: string }> {
  const res = await client.request('POST', `/v1/tasks/${encodeURIComponent(taskId)}/commands`, lifecycleCommandBody(action, note, patch));
  return res.ok ? { ok: true } : { ok: false, message: res.message };
}

export async function runTuiCommandBody(
  client: TuiApiClient,
  item: TuiApprovalItem,
): Promise<{ ok: boolean; message?: string }> {
  const path = `/v1/tasks/${encodeURIComponent(item.taskId)}/commands`;
  if (item.command === 'pass') {
    if (item.status !== 'awaiting-review') {
      return { ok: false, message: `approval is not supported for task ${item.taskId} in status ${item.status}` };
    }
    const res = await client.request('POST', path, { command: 'review', verdict: 'pass', skipAutoIntegrate: true });
    return res.ok ? { ok: true } : { ok: false, message: res.message };
  }
  if (item.command === 'review') {
    if (item.status !== 'awaiting-review') {
      return { ok: false, message: `review is not supported for task ${item.taskId} in status ${item.status}` };
    }
    const res = await client.request('POST', path, { command: 'review', verdict: item.verdict ?? 'pass', skipAutoIntegrate: true });
    return res.ok ? { ok: true } : { ok: false, message: res.message };
  }
  if (item.status !== 'reviewed') {
    return { ok: false, message: `local integration is not supported for task ${item.taskId} in status ${item.status}` };
  }
  const res = await client.request('POST', path, { command: 'integrate' });
  return res.ok ? { ok: true } : { ok: false, message: res.message };
}

/**
 * R-N11 (D-7): the Review view's diff seam over the existing
 * `GET /v1/tasks/:id/diff` read route (checkpoint first, then git;
 * `api.ts` `task-diff`). The plain unified text is split into
 * files/hunks here; an empty/`none` answer yields no files and the
 * Review pane says no diff is recorded — never a silent placeholder.
 */
export async function runTaskDiff(
  client: TuiApiClient,
  taskId: string,
): Promise<{ files: readonly { path: string; hunks: readonly (readonly string[])[] }[] } | null> {
  const res = await client.request<{ taskId?: string; diff?: string; source?: string }>('GET', `/v1/tasks/${encodeURIComponent(taskId)}/diff`);
  if (!res.ok) return null;
  const diffText = typeof res.value.diff === 'string' ? res.value.diff : '';
  const source = typeof res.value.source === 'string' ? res.value.source : 'none';
  return { files: parseReviewDiff(diffText, source) };
}

/**
 * R-N11 (D-8): the Settings view's facts seam over the existing
 * `GET /v1/doctor` read route. Projects the doctor report's
 * `paths.config`/`paths.data`; anything else yields null and the
 * pane keeps its `--` placeholders.
 */
export async function runTuiSettings(
  client: TuiApiClient,
): Promise<{ configPath: string; dataPath: string } | null> {
  const res = await client.request<{ paths?: { config?: unknown; data?: unknown } }>('GET', '/v1/doctor');
  if (!res.ok) return null;
  const configPath = res.value.paths?.config;
  const dataPath = res.value.paths?.data;
  if (typeof configPath !== 'string' || configPath === '' || typeof dataPath !== 'string' || dataPath === '') return null;
  return { configPath, dataPath };
}

/**
 * design-companions task 4.2 (R-P01k; DW-025; ADR-021): the palette
 * `companions` rows over the existing loopback read routes —
 * `GET /v1/design-companions` (catalogue views: licence + honest
 * label) and one `GET /v1/design-companions/:id/detect` per companion
 * (read-only probe verdict). Detect/list never launch anything
 * (task 3.1). A refusal, failure or malformed answer degrades that
 * companion's row to honest `unknown` — never a fabricated `found`.
 * The built-in Mermaid row follows the catalogue rows (always
 * available, no probe).
 */
export async function runTuiCompanions(client: TuiApiClient): Promise<readonly TuiCompanionRow[]> {
  const catalogue = await client.request<CompanionView[]>('GET', '/v1/design-companions?limit=60&offset=0');
  if (!catalogue.ok || !Array.isArray(catalogue.value)) return [];
  const rows: TuiCompanionRow[] = [];
  for (const view of catalogue.value) {
    if (view === null || typeof view !== 'object' || typeof view.id !== 'string' || view.id === '') continue;
    const detected = await client.request<CompanionDetection>('GET', `/v1/design-companions/${encodeURIComponent(view.id)}/detect`);
    const status: TuiCompanionRow['status'] =
      detected.ok && (detected.value.verdict === 'found' || detected.value.verdict === 'not-found' || detected.value.verdict === 'unknown')
        ? detected.value.verdict
        : 'unknown';
    rows.push({
      id: view.id,
      name: typeof view.name === 'string' ? view.name : view.id,
      licence: typeof view.licence === 'string' ? view.licence : '',
      label: typeof view.label === 'string' && view.label !== '' ? view.label : typeof view.licence === 'string' ? view.licence : '',
      isDefault: view.isDefault === true,
      builtIn: view.builtIn === true,
      status,
    });
  }
  rows.push({
    id: BUILT_IN_MERMAID.id,
    name: BUILT_IN_MERMAID.name,
    licence: BUILT_IN_MERMAID.licence,
    label: companionLabel(BUILT_IN_MERMAID),
    isDefault: false,
    builtIn: true,
    status: 'found',
  });
  return rows;
}

/** learning-paths task 5.2 (R-P02ae; DW-026): the flagship mission id
 *  the TUI Learn view reads — the one known pack (design D3); the
 *  server stays the authority (unknown id ⇒ its honest 404). */
/**
 * Open-project folder browser (project-open-and-workspace-resume):
 * `GET /v1/fs/browse` through the loopback client, normalised to the
 * overlay's typed rows. Refusals carry the controller message verbatim.
 */
export async function runTuiBrowse(
  client: TuiApiClient,
  path: string | null,
): Promise<
  | { ok: true; value: import('../tui/pure.ts').TuiBrowseResult }
  | { ok: false; message: string }
> {
  const qs = path !== null && path.trim() !== '' ? `?path=${encodeURIComponent(path)}` : '';
  const res = await client.request<Record<string, unknown>>('GET', `/v1/fs/browse${qs}`);
  if (!res.ok) return { ok: false, message: res.message };
  const v = res.value ?? {};
  const str = (x: unknown): string | null => (typeof x === 'string' && x !== '' ? x : null);
  const entries: import('../tui/pure.ts').TuiBrowseEntry[] = [];
  if (Array.isArray(v.entries)) {
    for (const raw of v.entries as unknown[]) {
      if (raw === null || typeof raw !== 'object') continue;
      const e = raw as Record<string, unknown>;
      if (typeof e.name !== 'string' || typeof e.path !== 'string') continue;
      entries.push({
        name: e.name,
        path: e.path,
        hasGit: e.hasGit === true,
        hasOpenSpec: e.hasOpenSpec === true,
        hasPackageJson: e.hasPackageJson === true,
        hasDocs: e.hasDocs === true,
        suggestedId: str(e.suggestedId),
        defaultBranch: str(e.defaultBranch),
        alreadyRegistered: e.alreadyRegistered === true,
      });
    }
  }
  const roots: Array<{ label: string; path: string }> = [];
  if (Array.isArray(v.roots)) {
    for (const raw of v.roots as unknown[]) {
      if (raw === null || typeof raw !== 'object') continue;
      const r = raw as Record<string, unknown>;
      if (typeof r.label === 'string' && typeof r.path === 'string') roots.push({ label: r.label, path: r.path });
    }
  }
  return {
    ok: true,
    value: {
      path: str(v.path),
      parent: str(v.parent),
      roots,
      entries,
      truncated: v.truncated === true,
    },
  };
}

/** Normalise ideation messages from an API payload into overlay rows. */
function parseIdeationMessages(raw: unknown): Array<{ role: string; content: string }> {
  if (!Array.isArray(raw)) return [];
  const out: Array<{ role: string; content: string }> = [];
  for (const item of raw as unknown[]) {
    if (item === null || typeof item !== 'object') continue;
    const m = item as Record<string, unknown>;
    if (typeof m.content !== 'string') continue;
    out.push({ role: typeof m.role === 'string' ? m.role : 'assistant', content: m.content });
  }
  return out;
}

export const TUI_MISSION_ID = 'apartment-maintenance-001';

function missionBase(projectId: string, missionId: string): string {
  return `/v1/learning/projects/${encodeURIComponent(projectId)}/missions/${encodeURIComponent(missionId)}`;
}

/**
 * Learn-mission progress read (task 5.2) over the settled
 * mission-progress route: `GET .../progress` (read scope) through the
 * loopback client; classified by the pure model (enrolled /
 * not-enrolled / unavailable — verbatim, never fabricated progress).
 * An empty project id never sends a request (the web precedent).
 */
export async function runTuiMissionProgress(
  client: TuiApiClient,
  projectId: string,
  missionId: string = TUI_MISSION_ID,
): Promise<TuiLearnMissionReading> {
  if (projectId === '') {
    return { kind: 'unavailable', message: 'Select a project first.' };
  }
  const res = await client.request<unknown>('GET', `${missionBase(projectId, missionId)}/progress`);
  return classifyMissionReading(res);
}

/**
 * `--mission` one-shot (task 5.2): print the non-TTY mission lines for
 * one project and exit 0. A `--json` invocation prints one `reading`
 * line. Unavailable/not-enrolled still exit 0 with the honest lines —
 * the snapshot shape, not the exit code, carries the state.
 */
export interface TuiLearningPathsReading {
  catalogue: LearningPathCatalogue | null;
  goal: string | null;
  message?: string | undefined;
}

/**
 * Learning-path catalogue + saved goal over the settled read routes
 * (learning-path-catalogue): `GET /v1/learning/paths` and the goal-only
 * record `GET /v1/learning/goal`. A malformed or refused read returns a
 * null catalogue with the honest message — never fabricated paths.
 */
export async function runTuiPacks(
  client: TuiApiClient,
): Promise<import('../tui/index.ts').TuiPackStorageInput | null> {
  const res = await client.request<unknown>('GET', '/v1/packs');
  if (!res.ok) return null;
  const raw = res.value as unknown;
  if (raw === null || typeof raw !== 'object') return null;
  const root = raw as Record<string, unknown>;
  const rawPacks = Array.isArray(root.packs) ? root.packs : [];
  const packs = rawPacks
    .filter((p): p is Record<string, unknown> => typeof p === 'object' && p !== null)
    .map((p) => ({
      id: String(p.id ?? ''),
      version: String(p.version ?? ''),
      digest: String(p.digest ?? ''),
      state: String(p.visibleState ?? p.state ?? 'unknown'),
      tier: String(p.tier ?? 'local'),
      measuredBytes: typeof p.measuredBytes === 'number' && Number.isFinite(p.measuredBytes) ? (p.measuredBytes as number) : null,
    }));
  const totalsRaw = (typeof root.totals === 'object' && root.totals !== null ? root.totals : {}) as Record<string, unknown>;
  const storage = (typeof root.profileStorage === 'object' && root.profileStorage !== null ? root.profileStorage : {}) as Record<string, unknown>;
  const rawProfiles = Array.isArray(storage.profiles) ? storage.profiles : [];
  const profiles = rawProfiles
    .filter((p): p is Record<string, unknown> => typeof p === 'object' && p !== null)
    .map((p) => ({
      id: String(p.id ?? ''),
      name: String(p.name ?? ''),
      applied: p.applied === true,
      packs: (Array.isArray(p.packs) ? p.packs : [])
        .filter((x): x is Record<string, unknown> => typeof x === 'object' && x !== null)
        .map((x) => ({
          id: String(x.id ?? ''),
          versions: Array.isArray(x.versions) ? x.versions.map((v) => String(v)) : [],
          measuredBytes: typeof x.measuredBytes === 'number' && Number.isFinite(x.measuredBytes) ? (x.measuredBytes as number) : null,
          shared: x.shared === true,
          sharedWith: Array.isArray(x.sharedWith) ? x.sharedWith.map((v) => String(v)) : [],
        })),
    }));
  const storageTotals = (typeof storage.totals === 'object' && storage.totals !== null ? storage.totals : {}) as Record<string, unknown>;
  const input: import('../tui/index.ts').TuiPackStorageInput = {
    packs,
    totals: {
      packs: typeof totalsRaw.packs === 'number' ? totalsRaw.packs : packs.length,
      installedBytes: typeof totalsRaw.installedBytes === 'number' ? (totalsRaw.installedBytes as number) : null,
      stagingBytes: typeof totalsRaw.stagingBytes === 'number' ? (totalsRaw.stagingBytes as number) : null,
      cacheBytes: typeof totalsRaw.cacheBytes === 'number' ? (totalsRaw.cacheBytes as number) : null,
    },
    profiles: profiles.map((p) => ({ id: p.id, name: p.name, packIds: p.packs.map((x) => x.id), edited: false })),
    profileStorage: {
      appliedProfileId: typeof storage.appliedProfileId === 'string' ? storage.appliedProfileId : 'essential',
      profiles,
      totals: {
        installedBytes: typeof storageTotals.installedBytes === 'number' ? (storageTotals.installedBytes as number) : null,
        userOwnedBytes: typeof storageTotals.userOwnedBytes === 'number' ? (storageTotals.userOwnedBytes as number) : null,
        unknownCount: typeof storageTotals.unknownCount === 'number' ? (storageTotals.unknownCount as number) : 0,
      },
    },
  };
  return input;
}

export async function runTuiLearningPaths(client: TuiApiClient): Promise<TuiLearningPathsReading> {
  const [pathsRes, goalRes] = await Promise.all([
    client.request<LearningPathCatalogue>('GET', '/v1/learning/paths'),
    client.request<{ goal?: unknown }>('GET', '/v1/learning/goal'),
  ]);
  if (!pathsRes.ok) return { catalogue: null, goal: null, message: pathsRes.message };
  const raw = pathsRes.value as unknown;
  if (raw === null || typeof raw !== 'object' || !Array.isArray((raw as { paths?: unknown }).paths)) {
    return { catalogue: null, goal: null, message: 'controller answered without a learning-path catalogue' };
  }
  let goal: string | null = null;
  if (goalRes.ok) {
    const root = goalRes.value as unknown;
    const g = root !== null && typeof root === 'object' ? (root as { goal?: unknown }).goal : null;
    if (g !== null && typeof g === 'object' && typeof (g as { pathId?: unknown }).pathId === 'string' && (g as { pathId: string }).pathId !== '') {
      goal = (g as { pathId: string }).pathId;
    }
  }
  return { catalogue: raw as LearningPathCatalogue, goal };
}

/** Set the learner goal only through the career-paths record (POST). */
export async function runTuiSetLearningGoal(
  client: TuiApiClient,
  pathId: string,
): Promise<{ ok: true; goal: string } | { ok: false; message: string }> {
  if (pathId.trim() === '') return { ok: false, message: 'a path id is required to set a goal' };
  const res = await client.request<{ goal?: { pathId?: unknown } }>('POST', '/v1/learning/goal', { pathId });
  if (!res.ok) return { ok: false, message: res.message };
  const value = res.value as unknown;
  const g = value !== null && typeof value === 'object' ? (value as { goal?: unknown }).goal : null;
  const saved =
    g !== null && typeof g === 'object' && typeof (g as { pathId?: unknown }).pathId === 'string' && (g as { pathId: string }).pathId !== ''
      ? (g as { pathId: string }).pathId
      : pathId;
  return { ok: true, goal: saved };
}

/**
 * `--mission` one-shot (task 5.2 + learning-path-catalogue): print the
 * non-TTY Learn lines (mission progress + learning paths) for one project
 * and exit 0. `--json` prints one line carrying both readings. Unavailable
 * states still exit 0 with the honest lines.
 */
export async function runMissionOnce(
  options: TuiCommandOptions & { projectId?: string | undefined },
  io: CliIo,
  client: TuiApiClient,
): Promise<number> {
  const projectId = options.projectId
    ?? (options.args.find((a, i) => a === '--project' ? options.args[i + 1] : undefined)
      ?? (options.args.find((a) => a.startsWith('--project='))?.slice('--project='.length))
      ?? '');
  const [reading, paths, missions] = await Promise.all([
    projectId === ''
      ? Promise.resolve({ kind: 'unavailable' as const, message: 'Select a project first.' })
      : runTuiMissionProgress(client, projectId),
    runTuiLearningPaths(client),
    runTuiMissions(client),
  ]);
  if (options.json) {
    io.stdout(`${jsonLine({
      reading,
      learningPaths: paths.catalogue,
      goal: paths.goal,
      ...(paths.message !== undefined ? { learningPathsMessage: paths.message } : {}),
    })}\n`);
    return EXIT_OK;
  }
  for (const line of learnMissionPlainLines(reading, null, {
    catalogue: paths.catalogue,
    goal: paths.goal,
    ...(paths.message !== undefined ? { message: paths.message } : {}),
  }, missions ?? undefined)) io.stdout(`${sanitize(line)}\n`);
  return EXIT_OK;
}

/**
 * Enrol one project in the flagship mission (task 5.2):
 * `POST .../enrol` (local scope, `{completionPath:'local'}` — the web
 * precedent). A 2xx without a snapshot is refused locally (never
 * shown as progress); a refusal's message rides along verbatim.
 */
export async function runTuiMissionEnrol(
  client: TuiApiClient,
  projectId: string,
  missionId: string = TUI_MISSION_ID,
): Promise<{ ok: boolean; reading?: TuiLearnMissionReading; message?: string }> {
  if (projectId === '') return { ok: false, message: 'Select a project first.' };
  const res = await client.request<unknown>('POST', `${missionBase(projectId, missionId)}/enrol`, { completionPath: 'local' });
  if (!res.ok) return { ok: false, message: res.message };
  const reading = classifyMissionReading(res);
  if (reading.kind !== 'enrolled') return { ok: false, message: 'enrolment was not confirmed by the controller' };
  return { ok: true, reading };
}

/**
 * One chapter verb (task 5.2): `POST .../chapters/:id/<action>` with
 * an empty body (the web `postMissionChapterAction` precedent — no
 * check params are sent from either surface; verify that needs a
 * `path` refuses with the server's detail and the chapter stays open).
 * Verify answers `{chapter, passed, results}`; every other verb
 * answers `{chapter}`. A refusal rides along verbatim.
 */
export async function runTuiMissionChapterAction(
  client: TuiApiClient,
  projectId: string,
  missionId: string,
  chapterId: string,
  action: string,
  params: Record<string, unknown> = {},
): Promise<
  | { ok: true; chapterId: string; snapshot?: TuiLearnMissionSnapshot; verify?: TuiLearnChapterVerify }
  | { ok: false; message: string }
> {
  if (projectId === '') return { ok: false, message: 'Select a project first.' };
  const res = await client.request<unknown>(
    'POST',
    `${missionBase(projectId, missionId)}/chapters/${encodeURIComponent(chapterId)}/${encodeURIComponent(action)}`,
    params,
  );
  if (!res.ok) return { ok: false, message: res.message };
  const body = (res.value as { chapter?: unknown; passed?: unknown; results?: unknown } | null) ?? {};
  const chapter = body.chapter as { chapterId?: unknown; state?: unknown; evidence?: unknown; detail?: unknown } | undefined;
  const resolvedId = typeof chapter?.chapterId === 'string' && chapter.chapterId !== '' ? chapter.chapterId : chapterId;
  if (action === 'verify') {
    const results = Array.isArray(body.results)
      ? body.results.map((r) => {
          const row = (r ?? {}) as { check?: unknown; passed?: unknown; reason?: unknown; detail?: unknown };
          return {
            check: typeof row.check === 'string' ? row.check : '',
            passed: row.passed === true,
            reason: typeof row.reason === 'string' ? row.reason : null,
            detail: typeof row.detail === 'string' ? row.detail : '',
          };
        })
      : [];
    return {
      ok: true,
      chapterId: resolvedId,
      verify: { chapterId: resolvedId, passed: body.passed === true, results },
    };
  }
  return { ok: true, chapterId: resolvedId };
}

/** The chat route from the DEVWEFT_IDEATION_* variables (used when the person has no chat yet). */
function ideationRouteFromEnv(): Record<string, unknown> | null {
  const adapter = process.env.DEVWEFT_IDEATION_ADAPTER ?? 'http-openai';
  const model = process.env.DEVWEFT_IDEATION_MODEL ?? '';
  if (model === '') return null;
  return {
    adapter,
    model,
    costClass: process.env.DEVWEFT_IDEATION_COST ?? 'free',
    policy: process.env.DEVWEFT_IDEATION_POLICY ?? 'free-only',
    ...(adapter === 'native-cli'
      ? { command: process.env.DEVWEFT_IDEATION_COMMAND ?? 'opencode run' }
      : { baseUrl: process.env.DEVWEFT_IDEATION_BASE_URL ?? 'http://127.0.0.1:8080/v1' }),
  };
}

/** Installed missions over `GET /v1/learning/missions`; null when refused. */
export async function runTuiMissions(client: TuiApiClient): Promise<import('../tui/pure.ts').TuiLearnCatalogueEntry[] | null> {
  const res = await client.request<unknown>('GET', '/v1/learning/missions');
  return res.ok ? learnCatalogueFrom(res.value) : null;
}

/** The loopback `learn` seam the Ink renderer binds (task 5.2). */
export function learnSourceFrom(
  client: TuiApiClient,
): import('../tui/index.ts').TuiLearnSource {
  return {
    getMissions: () => runTuiMissions(client),
    getProgress: (projectId, missionId) => runTuiMissionProgress(client, projectId, missionId),
    enrol: (projectId, missionId) => runTuiMissionEnrol(client, projectId, missionId),
    chapterAction: (projectId, missionId, chapterId, action, params) =>
      runTuiMissionChapterAction(client, projectId, missionId, chapterId, action, params),
    getContent: async (projectId, missionId) => {
      const res = await client.request<Partial<import('../tui/pure.ts').TuiLearnContent>>('GET', `${missionBase(projectId, missionId)}/content`);
      if (!res.ok || !Array.isArray(res.value?.chapters) || !Array.isArray(res.value?.briefs)) return null;
      return { chapters: res.value.chapters, briefs: res.value.briefs, glossary: res.value.glossary ?? null };
    },
    createChat: async (projectId, missionId, kind, id) => {
      const route = ideationRouteFromEnv();
      const res = await client.request<{ session?: { id?: unknown; title?: unknown } }>('POST', `${missionBase(projectId, missionId)}/chat`, { kind, id, ...(route ? { route } : {}) });
      if (!res.ok) return { ok: false, message: res.message };
      const session = res.value?.session;
      return typeof session?.id === 'string'
        ? { ok: true, sessionId: session.id, title: String(session.title ?? session.id) }
        : { ok: false, message: 'controller returned no session id' };
    },
    getPaths: () => runTuiLearningPaths(client),
    setGoal: (pathId) => runTuiSetLearningGoal(client, pathId),
    installPath: async (pathId) => {
      const res = await client.request<unknown>('POST', '/v1/learning/paths/install', { pathId });
      return res.ok ? { ok: true } : { ok: false, message: res.message };
    },
  };
}

export interface TuiCommandOptions {
  roots: DataRoots;
  /** Full `tui …` argv after the command word. */
  args: string[];
  json: boolean;
  /** Endpoint override; the CLI defaults to livedata.json discovery. */
  host?: string | undefined;
  port?: number | undefined;
  /** Injected client seam for tests; defaults to a LoopbackClient connection. */
  client?: TuiApiClient | undefined;
  /** TTY probes (default: process stdio); injectable for degradation tests. */
  stdinIsTTY?: boolean | undefined;
  stdoutIsTTY?: boolean | undefined;
  /** Abort signal for the stream (tests / shutdown); default none. */
  signal?: AbortSignal | undefined;
}

const TUI_USAGE =
  'Usage: devweft tui [--project <id>] [--json] [--setup] [--mission] [--classic [--learn]] [--no-mouse] [--no-color]\n' +
  '  tui   workspace: projects, sessions and tasks on the left; terminal, chat, diff, logs and info on the right (a non-TTY stdout prints the bounded stored-event replay as plain lines and exits 0)\n' +
  '        --classic  the previous mission-control dashboard (learn, packs, companions, files views)\n' +
  '        --learn    with --classic: open on the Learn missions overlay\n' +
  '        --setup  walk the setup wizard once (discovery, vault, recipes, roles) and exit\n' +
  '        --mission  print the Learn mission progress and learning paths for --project as plain lines and exit (non-TTY one-shot)\n';

interface TaskRowBody {
  id: string;
  status: string;
  projectId: string;
  title?: string | null;
  objective?: string | null;
  branch?: string | null;
  attempt?: number;
  createdAt?: number;
  updatedAt?: number;
  blockedReason?: string | null;
}

interface ProjectRowBody {
  id: string;
  repositoryPath?: string;
  targetBranch?: string;
  createdAt?: number;
}

function toTaskRows(tasks: readonly TaskRowBody[]): TuiTaskRow[] {
  return tasks.map((t) => ({
    id: t.id,
    status: t.status,
    projectId: t.projectId,
    title: t.title ?? undefined,
    objective: t.objective ?? undefined,
    branch: t.branch ?? null,
    attempt: t.attempt ?? 0,
    ...(typeof t.createdAt === 'number' ? { createdAt: t.createdAt } : {}),
    ...(typeof t.updatedAt === 'number' ? { updatedAt: t.updatedAt } : {}),
    ...(typeof t.blockedReason === 'string' ? { blockedReason: t.blockedReason } : {}),
  }));
}

/**
 * Event kinds that may have changed a task list (CORRECTION 2 item 1): the
 * SSE handler reports the touched project so the all-projects view re-reads
 * exactly that project's tasks.
 */
const TASK_REFRESH_KINDS = new Set([
  'task-created', 'task-ready', 'transition', 'attempt-launched', 'attempt-exited',
  'attempt-stalled', 'attempt-refused', 'review-queue', 'task-complete',
]);

/** Window in which task-changing events share one list refresh per project. */
const TASK_REFRESH_COALESCE_MS = 150;

/**
 * Coalesce task-list refreshes: the first request for a project in a window
 * schedules ONE run; later requests in the same window ride on it. Timers
 * are unref'd, so a pending refresh never keeps the process alive.
 */
export function createRefreshCoalescer(
  windowMs: number,
  isStopped: () => boolean = () => false,
): { schedule: (projectId: string | null, run: (projectId: string | null) => void) => void; cancel: () => void } {
  const timers = new Map<string | null, NodeJS.Timeout>();
  return {
    schedule: (projectId, run) => {
      if (timers.has(projectId)) return;
      const timer = setTimeout(() => {
        timers.delete(projectId);
        if (!isStopped()) run(projectId);
      }, windowMs);
      timer.unref();
      timers.set(projectId, timer);
    },
    cancel: () => {
      for (const timer of timers.values()) clearTimeout(timer);
      timers.clear();
    },
  };
}

/** Project id an event belongs to (payload first, then the top level). */
function eventProjectId(event: Record<string, unknown>): string | null {
  const payload = (event.payload !== null && typeof event.payload === 'object')
    ? (event.payload as Record<string, unknown>)
    : {};
  for (const source of [payload, event]) {
    const pid = source.projectId;
    if (typeof pid === 'string' && pid !== '') return pid;
  }
  return null;
}

const MB = 1024 * 1024;
const GB = 1024 * MB;

/**
 * Machine sampler (CORRECTION 1 addendum): the device module's sourced
 * readings plus `os.loadavg`/`os.totalmem`/`os.freemem` and `statfs` on
 * the data root. Sampled at most once every 2 s by the app's seam; every
 * field stays null when unreadable — never a guessed number.
 */
export async function sampleMachine(dataRoot: string): Promise<TuiMachineReading> {
  let cpuPct: number | null = null;
  let memUsedPct: number | null = null;
  let memUsedMb: number | null = null;
  let memTotalMb: number | null = null;
  let swapPct: number | null = null;
  let diskUsedPct: number | null = null;
  let diskFreeMb: number | null = null;
  let diskTotalMb: number | null = null;
  const load1 = loadavg()[0] ?? null;
  const nCpu = hostCpus().length;
  if (load1 !== null && nCpu > 0) cpuPct = Math.min(100, (load1 / nCpu) * 100);
  const total = totalmem();
  const free = freemem();
  if (total > 0) {
    memTotalMb = Math.round(total / MB);
    memUsedMb = Math.round((total - free) / MB);
    memUsedPct = Math.min(100, Math.max(0, ((total - free) / total) * 100));
  }
  try {
    const profile = await detectDeviceProfile(createLiveProbe(dataRoot));
    if (profile.freeRamMb.value !== null && profile.totalRamMb.value !== null && profile.totalRamMb.value > 0) {
      memUsedMb = profile.totalRamMb.value - profile.freeRamMb.value;
      memUsedPct = Math.max(0, Math.min(100, (memUsedMb / profile.totalRamMb.value) * 100));
      memTotalMb = profile.totalRamMb.value;
    }
    if (profile.freeDiskMb.value !== null) {
      diskFreeMb = profile.freeDiskMb.value;
      try {
        const s = await statfs(dataRoot);
        const totBytes = s.blocks * s.bsize;
        if (totBytes > 0) {
          diskTotalMb = Math.round(totBytes / MB);
          diskUsedPct = Math.max(0, Math.min(100, ((totBytes - s.bavail * s.bsize) / totBytes) * 100));
        }
      } catch { /* disk total stays unknown */ }
    }
  } catch { /* readings stay null: the gauges read `—` */ }
  // memory-pressure-gate: swap and pressure from the shared background sampler.
  const mem = memorySampler().latest();
  if (mem.swapTotalMb !== null && mem.swapUsedMb !== null && mem.swapTotalMb > 0) {
    swapPct = Math.max(0, Math.min(100, (mem.swapUsedMb / mem.swapTotalMb) * 100));
  }
  void GB;
  return {
    cpuPct,
    load1,
    memUsedPct,
    memUsedMb,
    memTotalMb,
    swapPct,
    swapUsedMb: mem.swapUsedMb,
    swapTotalMb: mem.swapTotalMb,
    pressure: mem.pressure,
    diskUsedPct,
    diskFreeMb,
    diskTotalMb,
  };
}

/**
 * Selected-task worker-log seam (CORRECTION 1 item 6): the task's own log
 * files under `<logs>/tasks/<id>/` — the same surface `devweft logs --task`
 * reads — bounded to the last 200 lines. Missing log ⇒ empty (the events
 * stream is the fallback). No network, no store: local read-only files.
 */
export function readTaskLogLines(roots: DataRoots, taskId: string | null): string[] {
  if (taskId === null) return [];
  const dir = join(roots.logs, 'tasks', taskId.replace(/[/\\]/g, '_'));
  if (!existsSync(dir)) return [];
  let files: string[];
  try {
    files = readdirSync(dir)
      .filter((f) => f.endsWith('.log'))
      .sort((a, b) => {
        const na = Number.parseInt(a, 10);
        const nb = Number.parseInt(b, 10);
        if (!Number.isNaN(na) && !Number.isNaN(nb)) return na - nb;
        return a.localeCompare(b);
      });
  } catch {
    return [];
  }
  const lines: string[] = [];
  for (const file of files) {
    try {
      const text = readFileSync(join(dir, file), 'utf8');
      for (const raw of text.split('\n')) {
        const trimmed = raw.trim();
        if (trimmed === '') continue;
        try {
          const parsed = JSON.parse(trimmed) as Record<string, unknown>;
          const rendered = typeof parsed.text === 'string'
            ? parsed.text
            : typeof parsed.msg === 'string'
              ? parsed.msg
              : trimmed;
          lines.push(sanitize(rendered));
        } catch {
          lines.push(sanitize(trimmed));
        }
      }
    } catch { /* skip unreadable attempt file; keep what we have */ }
  }
  return lines.slice(-200);
}

/**
 * Non-TTY one-shot (app-e2e-tui-non-tty-oneshot, D4): print the bounded
 * stored-event replay as plain lines (one JSON object per event with
 * `--json`) and exit 0 without following live events — through
 * `readEventsOnce`, the same bounded replay `status --project` uses, which
 * ends on the server's `replay-complete` marker. A stream that drops before
 * the marker keeps the lines already printed, names the interruption on
 * stderr and exits 1 (the `logs --events` contract, #79): a partial replay
 * is never reported as a successful snapshot. A caller abort is a clean
 * stop, not an interruption.
 */
async function runNonTtyOnce(
  options: TuiCommandOptions,
  io: CliIo,
  client: TuiApiClient,
): Promise<number> {
  const controller = new AbortController();
  const signal = options.signal ?? controller.signal;
  const onSig = (): void => controller.abort();
  if (!options.signal) {
    process.once('SIGINT', onSig);
    process.once('SIGTERM', onSig);
  }
  try {
    const outcome = await client.readEventsOnce({
      afterId: 0,
      signal,
      roots: options.roots,
      onEvent: (event) => {
        if (options.json) io.stdout(`${jsonLine(event)}\n`);
        else io.stdout(`${formatPlainLine(event)}\n`);
      },
    });
    if (outcome.interrupted) {
      io.stderr(`devweft tui: ${outcome.message ?? 'event stream interrupted before replay completed'} (last event id ${outcome.lastId})\n`);
      return EXIT_FAILURE;
    }
    return EXIT_OK;
  } finally {
    if (!options.signal) {
      process.removeListener('SIGINT', onSig);
      process.removeListener('SIGTERM', onSig);
    }
  }
}

/**
 * Degraded plain streaming: print each event as one sanitised line (or one
 * JSON object with `--json`), following the same Last-Event-ID resume as
 * interactive `logs -f`. Never blocks on keyboard input. Reached only from
 * a TTY stdout (non-interactive stdin, or an Ink initialisation failure):
 * a non-TTY stdout takes the bounded one-shot above instead.
 */
async function runDegraded(
  options: TuiCommandOptions,
  io: CliIo,
  client: TuiApiClient,
): Promise<number> {
  const controller = new AbortController();
  const signal = options.signal ?? controller.signal;
  const onSig = (): void => controller.abort();
  if (!options.signal) {
    process.once('SIGINT', onSig);
    process.once('SIGTERM', onSig);
  }
  try {
    const outcome = await client.followEvents({
      lastId: 0,
      signal,
      roots: options.roots,
      retryWindowMs: 15_000,
      onEvent: (event) => {
        if (options.json) io.stdout(`${jsonLine(event)}\n`);
        else io.stdout(`${formatPlainLine(event)}\n`);
      },
    });
    if (outcome.interrupted) {
      io.stderr(`devweft tui: stream interrupted: ${outcome.message ?? 'could not resume'} (last event id ${outcome.lastId})\n`);
      return 1;
    }
    return EXIT_OK;
  } finally {
    if (!options.signal) {
      process.removeListener('SIGINT', onSig);
      process.removeListener('SIGTERM', onSig);
    }
  }
}

/**
 * Setup walk (m12-tui-setup-web-settings-doctor, DW-001/DW-003/DW-024;
 * ADR-020, ADR-041 decision 7): fetch discovery/vault/recipes/roles over
 * the loopback client, project them through the terminal setup wizard
 * model, and return the ordered steps. A route that answers 404 becomes
 * "available after update" (`wizardStepsToTuiState`) — the walk never
 * fails on a missing step. Secrets are never read or printed: only the
 * wizard's step fields (counts, backend name, locked flag) are shown.
 * Any failed route degrades the same way, so a pre-update controller
 * still reports every remaining step.
 */
export async function runSetupWalk(client: TuiApiClient): Promise<TuiSetupStep[]> {
  const [discovery, vault, recipes, roles] = await Promise.all([
    client.request<unknown>('GET', '/v1/setup/discovery'),
    client.request<unknown>('GET', '/v1/vault/status'),
    client.request<unknown>('GET', '/v1/recipes'),
    client.request<unknown>('GET', '/v1/roles'),
  ]);
  return wizardStepsToTuiState({
    discovery: discovery.ok ? discovery.value : null,
    discoveryNotFound: !discovery.ok,
    vault: vault.ok ? vault.value : null,
    vaultNotFound: !vault.ok,
    recipes: recipes.ok ? recipes.value : null,
    recipesNotFound: !recipes.ok,
    roles: roles.ok ? roles.value : null,
    rolesNotFound: !roles.ok,
  });
}

/**
 * `--setup` one-shot (m12-tui-setup-web-settings-doctor): print each step
 * result in order and exit 0 even when some steps are unavailable. With
 * `--json`, one JSON line per step; otherwise the sanitised wizard line.
 * Never prints secrets.
 */
export async function runSetupOnce(options: TuiCommandOptions, io: CliIo, client: TuiApiClient): Promise<number> {
  const steps = await runSetupWalk(client);
  if (options.json) {
    for (const step of steps) io.stdout(`${jsonLine({ id: step.id, label: step.label, status: step.status, detail: sanitize(step.detail) })}\n`);
  } else {
    io.stdout(`${sanitize(wizardLine(steps))}\n`);
  }
  return EXIT_OK;
}

export async function runTuiCommand(options: TuiCommandOptions, io: CliIo): Promise<number> {
  let values: Record<string, string | boolean>;
  let positionals: string[];
  try {
    const parsed = parseArgs({
      args: options.args,
      allowPositionals: true,
      options: {
        project: { type: 'string' },
        json: { type: 'boolean' },
        setup: { type: 'boolean' },
        mission: { type: 'boolean' },
        classic: { type: 'boolean' },
        learn: { type: 'boolean' },
        'no-color': { type: 'boolean' },
        'no-mouse': { type: 'boolean' },
        help: { type: 'boolean' },
        h: { type: 'boolean', short: 'h' },
      },
    });
    values = parsed.values as Record<string, string | boolean>;
    positionals = parsed.positionals;
  } catch (err) {
    io.stderr(`devweft tui: ${err instanceof Error ? err.message : String(err)}\n\n${TUI_USAGE}`);
    return EXIT_USAGE;
  }
  if (values.help === true || values.h === true) {
    io.stdout(TUI_USAGE);
    return EXIT_OK;
  }
  if (positionals.length > 0) {
    io.stderr(`devweft tui: unexpected argument "${sanitize(positionals[0] as string)}"\n\n${TUI_USAGE}`);
    return EXIT_USAGE;
  }
  const project = values.project as string | undefined;

  // Connect (or use the injected seam). With no live controller this is the
  // standard unreachable outcome (exit 4) — never a store fallback.
  let client: TuiApiClient;
  if (options.client) {
    client = options.client;
  } else {
    const connected = await LoopbackClient.connect({ roots: options.roots, host: options.host, port: options.port });
    if (!connected.ok) {
      io.stderr(`devweft tui: ${sanitize(connected.message)}\n`);
      return connected.exitCode;
    }
    client = connected.value;
  }

  // `--setup` (m12-tui-setup-web-settings-doctor): one-shot non-
  // interactive walk before any TTY check, so piped invocations work too.
  if (values.setup === true) {
    return runSetupOnce(options, io, client);
  }

  // `--mission` (learning-paths task 5.2): one-shot plain lines for
  // one project before any TTY check, so piped invocations work too.
  if (values.mission === true) {
    return runMissionOnce({ ...options, projectId: project }, io, client);
  }

  const stdinTTY = options.stdinIsTTY ?? process.stdin.isTTY === true;
  const stdoutTTY = options.stdoutIsTTY ?? io.isTTY ?? process.stdout.isTTY === true;

  if (!stdoutTTY) {
    // Non-TTY stdout (app-e2e-tui-non-tty-oneshot, D4): a bounded one-shot
    // plain-lines replay of the stored events, exiting 0 — never a live
    // follow, which streams forever into a pipe. Scripts and CI can use it
    // as a snapshot.
    return runNonTtyOnce(options, io, client);
  }
  if (!stdinTTY) {
    // TTY stdout but scripted stdin: degrade to plain streaming lines (the
    // no-keyboard-block path); there is no terminal to drive the Ink view.
    return runDegraded(options, io, client);
  }

  // Interactive: bind the seams to the loopback client. The stream source
  // reports status transitions for the status bar and replays from the
  // last received id on reconnect (Last-Event-ID resume — the client
  // re-discovers the endpoint each round, so a restarted controller on a
  // new ephemeral port is picked up with no gap or duplicate).
  const controller = new AbortController();
  const signal = options.signal ?? controller.signal;
  if (values.classic !== true) {
    // tui-lazygit-redesign: the workspace is the default interactive view.
    try {
      const { runWorkspace } = await import('./tui-workspace.ts');
      await runWorkspace({ roots: options.roots, client, project, noColor: values['no-color'] === true || process.env.NO_COLOR !== undefined, noMouse: values['no-mouse'] === true, signal });
      return EXIT_OK;
    } catch (err) {
      io.stderr(`devweft tui: full-screen view unavailable (${err instanceof Error ? err.message : String(err)}); streaming plain lines\n`);
      return runDegraded(options, io, client);
    } finally {
      controller.abort();
    }
  }
  // tui-mouse-support: enable SGR mouse tracking only on interactive TTYs and
  // filter mouse reports out of stdin before Ink's keyboard parser sees them.
  const mouseListeners = new Set<(event: TuiMouseEvent) => void>();
  const mouseMode = enableMouseMode({ stdout: process.stdout, enabled: values['no-mouse'] !== true });
  const removeMouseInput = mouseMode.active
    ? installMouseInputFilter(process.stdin, (event) => { for (const listener of mouseListeners) listener(event); })
    : () => {};
  // A replay of stored events (the stream starts at id 0) can carry
  // thousands of task-changing events. One list request per event opens
  // thousands of sockets at once and stalls start-up and quit. Coalesce:
  // the first event of a window schedules ONE refresh per project; the
  // rest of the window rides on it (it reads state after the last of them).
  const refreshes = createRefreshCoalescer(TASK_REFRESH_COALESCE_MS, () => signal.aborted);
  const disableMouseOnExit = (): void => { mouseMode.disable(); };
  if (mouseMode.active) process.once('exit', disableMouseOnExit);
  let removeLearnKeys = (): void => {};
  try {
    // Lazy Ink load: the degraded path (and every other command) must not
    // pay for — or fail on — the Ink/React import graph. A missing or
    // broken Ink install degrades to plain lines below.
    const ink = await import('../tui/index.ts').catch(() => null);
    if (ink === null) throw new Error('ink is not installed');
    // Learn opened from the workspace: F1–F5 and ctrl+c leave it, and the exit code tells the workspace where to go.
    let learnExit = 0;
    let learnUnmount = (): void => {};
    if (values.learn === true) {
      removeLearnKeys = installFnKeyFilter(process.stdin, (k) => { learnExit = LEARN_EXIT[k as 'f1']; learnUnmount(); });
      const onData = (d: Buffer | string): void => { if (String(d).includes('\x03')) learnExit = LEARN_EXIT.quit; };
      process.stdin.prependListener('data', onData);
      const prev = removeLearnKeys;
      removeLearnKeys = () => { prev(); process.stdin.removeListener('data', onData); };
    }
    const instance = ink.renderTui({
      ...(project ? { project } : {}),
      version: VERSION,
      ...(values.learn === true ? { startLearn: true, onLearnIntent: (i: 'help' | 'palette') => { learnExit = LEARN_EXIT[i]; } } : {}),
      // CORRECTION 1 + tui-mission-control-v2 (D3/D4): colour depth and
      // reduced motion from the environment (the model also consults the
      // config `tui.reducedMotion` flag via the doctor route — see the
      // settings seam). `--no-color` and NO_COLOR both force plain text.
      ...(values['no-color'] === true || process.env.NO_COLOR !== undefined ? { noColor: true } : {}),
      ...(reducedMotionFromEnv(process.env) ? { reducedMotion: true } : {}),
      colorDepth: values['no-color'] === true ? 'none' : colorDepthFromEnv(process.env),
      events: {
        follow: (handlers) => {
          handlers.onStatus('connecting');
          void client.followEvents({
            lastId: 0,
            // ORC-17: start from the recent window, not the whole history.
            tail: 200,
            signal,
            roots: options.roots,
            retryWindowMs: 15_000,
            // CORRECTION 3 item 1: an open stream (HTTP 200) proves the
            // controller is live — report `connected` immediately, without
            // waiting for the first event (an idle controller may emit
            // none for a long while; `received N` still counts events only).
            onOpen: () => handlers.onStatus('connected'),
            onEvent: (event) => {
              handlers.onEvents([event]);
              // CORRECTION 2 item 1: task-changing events re-read the touched
              // project's list, so the all-projects tree updates in place.
              const kind = typeof event.kind === 'string' ? event.kind : '';
              if (TASK_REFRESH_KINDS.has(kind) && handlers.onRefresh) refreshes.schedule(eventProjectId(event), handlers.onRefresh);
            },
          }).then((outcome) => {
            handlers.onStatus(outcome.interrupted ? 'unreachable' : 'connecting');
          });
          return () => controller.abort();
        },
      },
      projects: {
        listProjects: async () => (await listProjectIds(client)).map((id) => ({ id })),
      },
      ...(mouseMode.active
        ? {
            mouseEvents: {
              subscribe: (callback: (event: TuiMouseEvent) => void) => {
                mouseListeners.add(callback);
                return () => { mouseListeners.delete(callback); };
              },
            },
          }
        : {}),
      ideation: {
        listSessions: async () => {
          const res = await client.request<{ sessions?: unknown[] }>('GET', '/v1/ideation/sessions');
          if (!res.ok || !Array.isArray(res.value?.sessions)) return [];
          const out: Array<{ id: string; title: string; model: string; adapter: string }> = [];
          for (const raw of res.value.sessions as unknown[]) {
            if (raw === null || typeof raw !== 'object') continue;
            const s = raw as Record<string, unknown>;
            if (typeof s.id !== 'string') continue;
            out.push({
              id: s.id,
              title: typeof s.title === 'string' && s.title !== '' ? s.title : s.id,
              model: typeof s.model === 'string' ? s.model : '',
              adapter: typeof s.adapter === 'string' ? s.adapter : '',
            });
          }
          return out;
        },
        getSession: async (id) => {
          const res = await client.request<{ messages?: unknown[] }>('GET', `/v1/ideation/sessions/${encodeURIComponent(id)}`);
          if (!res.ok) return { ok: false, message: res.message, messages: [] };
          return { ok: true, messages: parseIdeationMessages(res.value?.messages) };
        },
        sendMessage: async (id, content) => {
          const res = await client.request<{ messages?: unknown[] }>('POST', `/v1/ideation/sessions/${encodeURIComponent(id)}/messages`, { content });
          if (!res.ok) return { ok: false, message: res.message, messages: [] };
          return { ok: true, messages: parseIdeationMessages(res.value?.messages) };
        },
        createSession: async (projectId) => {
          const body = ideationRouteFromEnv();
          if (body === null) {
            return { ok: false, message: 'set DEVWEFT_IDEATION_MODEL (plus DEVWEFT_IDEATION_ADAPTER / DEVWEFT_IDEATION_BASE_URL) or create a chat in the Web UI Idea & Spec panel' };
          }
          if (projectId !== null && projectId !== undefined && projectId !== '') body.projectId = projectId;
          const res = await client.request<{ session?: { id?: unknown } }>('POST', '/v1/ideation/sessions', body);
          if (!res.ok) return { ok: false, message: res.message };
          const id = typeof res.value?.session?.id === 'string' ? res.value.session.id : undefined;
          return id === undefined ? { ok: false, message: 'controller returned no session id' } : { ok: true, sessionId: id };
        },
      },
      openProject: {
        browse: (path) => runTuiBrowse(client, path),
        register: async (input) => {
          const targetBranch = input.targetBranch.trim();
          const res = await client.request('POST', '/v1/projects', {
            id: input.id.trim(),
            repositoryPath: input.repositoryPath.trim(),
            ...(targetBranch === '' ? {} : { targetBranch }),
          });
          return res.ok ? { ok: true } : { ok: false, message: res.message };
        },
      },
      tasks: {
        listTasks: async (pid) => {
          // CORRECTION 2 item 1: no `--project` lists every project and loads
          // each one's tasks (the same calls the --project path uses). The
          // tasks endpoint requires `?project=`, so a bare `/v1/tasks`
          // would 400 and strand the board on "(no tasks)".
          if (pid) return loadProjectTasks(client, pid);
          return loadAllProjectTasks(client);
        },
        // Server paging (5.2): one slice + filtered total per page turn.
        listTasksPage: async (pid, page) => loadProjectTasksPage(client, pid, page),
      },
      search: {
        searchGlobal: async (query: string, projectId: string | null) => runGlobalSearch(client, query, projectId),
      },
      machine: {
        sample: () => sampleMachine(options.roots.data),
      },
      dashboard: ink.dashboardSourceFrom((method, path) => client.request<unknown>(method, path)),
      update: ink.updateSourceFrom((method, path) => client.request<unknown>(method, path)),
      // tui-mission-control-v2 (D7) + R-U01b: global search now rides the
      // real `GET /v1/search` above (404/no-project still reads the honest
      // unavailable line — never fabricated rows); changes (R-U03) stays.
      changes: ink.changesSourceFrom((method, path) => client.request<unknown>(method, path)),
      // R-U04b project-files seam (tab 7): list / preview / open over the
      // LOCAL-scope files routes; refusals render their notice verbatim.
      files: ink.filesSourceFrom((method, path, body) => client.request<unknown>(method, path, body)),
      commands: {
        // R-U03b task 4.2 (UF-14): the `n` new-task dialog creates through
        // `POST /v1/tasks` with the same body the Web dialog sends.
        createTask: ink.createTaskFrom((method, path, body) => client.request<unknown>(method, path, body)).createTask,
        review: async (taskId, verdict) => {
          const res = await client.request('POST', `/v1/tasks/${encodeURIComponent(taskId)}/commands`, { command: 'review', verdict, skipAutoIntegrate: true });
          return res.ok ? { ok: true } : { ok: false, message: res.message };
        },
        integrate: async (taskId) => {
          const res = await client.request('POST', `/v1/tasks/${encodeURIComponent(taskId)}/commands`, { command: 'integrate' });
          return res.ok ? { ok: true } : { ok: false, message: res.message };
        },
        retry: async (taskId) => runLifecycleCommand(client, taskId, 'retry'),
        pause: async (taskId) => runLifecycleCommand(client, taskId, 'pause'),
        // R-N08 lifecycle keys (c/h/x + pause/resume pair): same
        // `POST /v1/tasks/:id/commands` route and bodies as the Web UI
        // (R-N01); the controller stays authoritative on every edge.
        cancel: async (taskId) => runLifecycleCommand(client, taskId, 'cancel'),
        hold: async (taskId) => runLifecycleCommand(client, taskId, 'hold'),
        releaseHold: async (taskId) => runLifecycleCommand(client, taskId, 'release-hold'),
        resume: async (taskId) => runLifecycleCommand(client, taskId, 'resume'),
        requestChanges: async (taskId, note) => runLifecycleCommand(client, taskId, 'request-changes', note),
        // tui-lifecycle-commands: the remaining owner lifecycle actions,
        // each confirmed through the shared two-step y/N confirmation
        // (delete is destructive: "This cannot be undone.").
        markReady: async (taskId) => runLifecycleCommand(client, taskId, 'mark-ready'),
        holdDraft: async (taskId) => runLifecycleCommand(client, taskId, 'hold-draft'),
        edit: async (taskId, patch) => runLifecycleCommand(client, taskId, 'edit', undefined, patch),
        delete: async (taskId) => runLifecycleCommand(client, taskId, 'delete'),
        // R-N11 (D-7): Review diff over the existing task-diff read route.
        getDiff: async (taskId) => runTaskDiff(client, taskId),
      },
      // R-N11 (D-8): Settings facts over the existing doctor read route
      // (real config/data paths instead of permanent `--`).
      settings: {
        getSettings: async () => runTuiSettings(client),
      },
      // design-companions task 4.2 (R-P01k; DW-025; ADR-021): palette
      // `companions` rows — catalogue licence/label plus the read-only
      // probe verdict per companion over the loopback read routes
      // (`GET /v1/design-companions`, `.../:id/detect`). Detection never
      // launches anything (task 3.1); a failing/unwired route degrades
      // its row to honest `unknown`, never a fabricated `found`.
      companions: {
        listCompanions: async () => runTuiCompanions(client),
      },
      // learning-paths task 5.2: palette `learn` overlay over the
      // settled mission-progress routes (empty-body chapter verbs;
      // the server re-checks every transition).
      learn: learnSourceFrom(client),
      // Store recovery: read-only health + snapshots rendered as plain
      // lines; the restore command is named, never run from here.
      recovery: {
        getRecovery: async () => {
          const res = await client.request<unknown>('GET', '/v1/recovery');
          if (!res.ok) return { lines: [], message: `recovery unavailable — ${res.message}` };
          return { lines: recoveryLines(res.value) };
        },
      },
      // Architect plan: read-only active architect, model step and hand-back.
      architecture: {
        getArchitecture: async (weight?: string) => {
          const path = weight === undefined ? '/v1/architecture' : `/v1/architecture?weight=${encodeURIComponent(weight)}`;
          const res = await client.request<unknown>('GET', path);
          if (!res.ok) return { lines: [], message: `architect plan unavailable — ${res.message}` };
          return { lines: architectureLines(res.value) };
        },
      },
      packs: {
        getPacks: async () => {
          const input = await runTuiPacks(client);
          return { input, message: input === null ? 'packs unavailable — request failed' : undefined };
        },
        applyProfile: async (id: string) => {
          const res = await client.request<unknown>('POST', '/v1/packs/profiles/apply', { id, approved: true });
          return res.ok ? { ok: true, message: `applied profile ${id}` } : { ok: false, message: res.message };
        },
      },
      // R-I05: GET /v1/tasks/<id>/conversation and POST .../notes through the
      // same client seam as the commands above.
      conversation: {
        getConversation: async (taskId) => {
          const res = await client.request<unknown>('GET', `/v1/tasks/${encodeURIComponent(taskId)}/conversation`);
          const entries = res.ok ? ink.parseConversation(res.value) : null;
          if (entries === null) throw new Error('conversation unavailable');
          return entries;
        },
        sendNote: async (taskId, text) => {
          const res = await client.request('POST', `/v1/tasks/${encodeURIComponent(taskId)}/notes`, { text });
          return res.ok ? { ok: true } : { ok: false, message: res.message };
        },
      },
      taskLog: {
        getTaskLog: async (taskId) => readTaskLogLines(options.roots, taskId),
      },
      // m12-tui-setup-web-settings-doctor: palette `setup` runs the same
      // live walk as `--setup`; the one-line wizard result is shown in the
      // status overlay. Secrets never reach the line (step fields only).
      setup: {
        // T09: one line per step for the palette Setup panel.
        runSetupWalk: async () => (await runSetupWalk(client)).map((step) => `${step.label}: ${step.detail}`),
      },
      approver: {
        // m12-review-workflow: the confirmed approval sends the supported
        // local review-pass command — never the fenced approve-merge
        // route (501 server-side; ADR-028 protected merges stay the
        // owner's job with git), and never an invalid command.
        approve: async (item: TuiApprovalItem) => runTuiCommandBody(client, item),
      },
      // The bearer principal admitted through admit() holds the local
      // scope (ADR-018); the approve/review/integrate controls are scoped
      // by it and the controller's admit() stays authoritative.
      scopes: ['local'],
    }, {});
    learnUnmount = () => instance.unmount();
    await instance.waitUntilExit();
    return values.learn === true ? learnExit : EXIT_OK;
  } catch (err) {
    // Ink failed to initialise: degrade to plain lines rather than dying
    // with a half-drawn screen (living spec: "the same degradation applies
    // when Ink fails to initialise").
    io.stderr(`devweft tui: full-screen view unavailable (${err instanceof Error ? err.message : String(err)}); streaming plain lines\n`);
    return runDegraded(options, io, client);
  } finally {
    controller.abort();
    refreshes.cancel();
    removeMouseInput();
    removeLearnKeys();
    mouseMode.disable();
    process.removeListener('exit', disableMouseOnExit);
  }
}

