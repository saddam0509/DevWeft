// Dashboard fixture derivation (M9-06): until `GET /v1/dashboard` lands
// (M9-03), the agents/providers panes derive from the existing task list
// and stream. Unknown values stay null — never guessed (UX-API-CONTRACTS).
//
// project-files-and-overview task 4.1: the shared server-computed
// `overview` is consumed VERBATIM — the TUI derives nothing client-side.
// When the payload carries no `overview` (older controllers), the KPI
// rows are absent (honest absence); the 404 task-derived fallback stays
// labelled `derived` and carries no KPI values at all.

import type { TuiAgentRow, TuiFilePreview, TuiFileRow, TuiOverview, TuiProviderRow, TuiTaskCounts, TuiTaskRow, UpdateInfo } from './model.ts';
import { statusDot } from './model.ts';

const RUNNING_STATES = new Set(['running', 'leased']);

/** Derive agents/providers rows from persisted task rows + recent lines. */
export function dashboardFromTasks(
  tasks: readonly TuiTaskRow[],
): { agents: TuiAgentRow[]; providers: TuiProviderRow[] } {
  const agents: TuiAgentRow[] = tasks
    .filter((t) => RUNNING_STATES.has(t.status))
    .map((t) => ({
      taskId: t.id,
      title: t.title ?? t.id,
      model: t.model ?? '',
      role: t.role ?? null,
      state: t.agentState ?? t.status,
      startedAt: t.startedAt !== undefined && t.startedAt !== null
        ? t.startedAt
        : (typeof t.createdAt === 'number' ? new Date(t.createdAt).toISOString() : null),
      attempt: t.attempt,
      quotaUsedPct: t.quotaUsedPct ?? null,
    }));
  // Provider rows carry no signal in the fixtures yet; they stay unknown.
  void statusDot;
  const providers: TuiProviderRow[] = [];
  return { agents, providers };
}

/** Mark a derived fixture set as such (the header shows it). */
export function isFixtureDashboard(state: { dashboardUnavailable: boolean }): boolean {
  return state.dashboardUnavailable;
}

/**
 * Verbatim overview-KPI rows from a dashboard payload (task 4.1). Reads
 * `value.overview` only — never derives a KPI from task rows. A missing
 * or malformed member yields `null` rows (rendered `—`), and a payload
 * without `overview` yields `overview: null` (honest absence).
 */
export function overviewKpiRowsFromDashboard(value: unknown): { overview: TuiOverview | null } {
  if (value === null || typeof value !== 'object') return { overview: null };
  const ov = (value as { overview?: unknown }).overview;
  if (ov === null || typeof ov !== 'object') return { overview: null };
  const o = ov as Record<string, unknown>;
  const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
  const text = (v: unknown): string | null => (typeof v === 'string' && v !== '' ? v : null);

  const reviewQueue = o.reviewQueue !== null && typeof o.reviewQueue === 'object'
    ? (() => {
        const r = o.reviewQueue as Record<string, unknown>;
        const count = num(r.count);
        return count === null ? null : { count, oldestAgeMs: num(r.oldestAgeMs) };
      })()
    : null;

  const firstPassRate = o.firstPassRate !== null && typeof o.firstPassRate === 'object'
    ? (() => {
        const r = o.firstPassRate as Record<string, unknown>;
        const passed = num(r.passed);
        const decided = num(r.decided);
        return passed === null || decided === null ? null : { passed, decided };
      })()
    : null;

  const workerUtilisation = o.workerUtilisation !== null && typeof o.workerUtilisation === 'object'
    ? (() => {
        const r = o.workerUtilisation as Record<string, unknown>;
        const active = num(r.active);
        return active === null ? null : { active, capacity: num(r.capacity) };
      })()
    : null;

  const freeQuotaHeadroom = Array.isArray(o.freeQuotaHeadroom)
    ? o.freeQuotaHeadroom
        .filter((row): row is Record<string, unknown> => row !== null && typeof row === 'object')
        .map((row) => ({
          accountId: text(row.accountId) ?? '',
          remaining: num(row.remaining),
          unit: text(row.unit),
        }))
        .filter((row) => row.accountId !== '')
    : null;

  const integrations = o.integrations !== null && typeof o.integrations === 'object'
    ? (() => {
        const r = o.integrations as Record<string, unknown>;
        const trend = Array.isArray(r.trend)
          ? r.trend
              .filter((t): t is Record<string, unknown> => t !== null && typeof t === 'object')
              .map((t) => ({ day: text(t.day) ?? '', count: num(t.count) ?? 0 }))
              .filter((t) => t.day !== '')
          : [];
        return { today: num(r.today), trend };
      })()
    : null;

  return {
    overview: { reviewQueue, firstPassRate, workerUtilisation, freeQuotaHeadroom, integrations },
  };
}

/** Verbatim server `taskCounts` beside the overview (R-U04b): per-status
 * totals the KPI strip reads Running/Waiting/Failed from. Malformed
 * values (non-finite/non-number) are dropped, never coerced; a missing
 * map yields `null` (honest absence). */
export function taskCountsFromDashboard(value: unknown): { taskCounts: TuiTaskCounts | null } {
  if (value === null || typeof value !== 'object') return { taskCounts: null };
  const raw = (value as { taskCounts?: unknown }).taskCounts;
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return { taskCounts: null };
  const counts: Record<string, number> = {};
  for (const [status, n] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof n === 'number' && Number.isFinite(n)) counts[status] = n;
  }
  return { taskCounts: counts };
}

/**
 * Search seam over the loopback client (R-U01b merged;
 * tui-mission-control-v2 D7): `GET /v1/search?q=…` → grouped results
 * (`tasks`/`specs`/`files`/`agents`/`providers`). The live TUI rides
 * `runGlobalSearch` in `cli/tui.ts`; this source stays for tests and
 * any caller without a project scope. Server groups pass through
 * verbatim (status/total included); a kind the server does not serve
 * carries its own notice — never fabricated rows. A failed read
 * reports `search failed`, no longer the stale "R-U01 seam not wired".
 */
export function searchSourceFrom(
  request: (method: string, path: string) => Promise<{ ok: true; value: unknown } | { ok: false; message: string }>,
): { search(query: string): Promise<readonly { kind: string; unavailable?: boolean | undefined; notice?: string | undefined; rows: ReadonlyArray<{ id: string; title?: string | null; meta?: string | null }> }[]> } {
  return {
    search: async (query) => {
      const res = await request('GET', `/v1/search?q=${encodeURIComponent(query)}`);
      if (!res.ok) {
        return [{ kind: 'search', unavailable: true, notice: 'search failed — check the connection and retry', rows: [] }];
      }
      const value = res.value as { groups?: unknown } | null;
      const groups = value !== null && typeof value === 'object' && Array.isArray(value.groups) ? value.groups : [];
      return (groups as Array<Record<string, unknown>>)
        .filter((g) => g !== null && typeof g === 'object' && typeof g['kind'] === 'string')
        .map((g) => {
          const rows = Array.isArray(g['rows']) ? g['rows'] : Array.isArray(g['items']) ? g['items'] : [];
          return {
            kind: g['kind'] as string,
            ...(g['unavailable'] === true ? { unavailable: true } : {}),
            ...(typeof g['notice'] === 'string' ? { notice: g['notice'] as string } : {}),
            rows: (rows as Array<Record<string, unknown>>)
              .filter((it) => it !== null && typeof it === 'object' && typeof it['id'] === 'string')
              .map((it) => ({
                id: it['id'] as string,
                label: typeof it['label'] === 'string' ? it['label'] : null,
                detail: typeof it['detail'] === 'string' ? it['detail'] : null,
                title: typeof it['title'] === 'string' ? (it['title'] as string) : null,
                meta: typeof it['meta'] === 'string' ? (it['meta'] as string) : null,
              })),
          };
        });
    },
  };
}

/**
 * Changes seam over the loopback client (R-U03, tui-mission-control-v2 D7;
 * R-U03b task 4.2): `GET /v1/spec/changes?project=…` → OpenSpec change rows
 * for the left pane + the `n` picker (active first; archived rows ride
 * along labelled and are disabled in the picker — UF-14). A 404 (older
 * controller) resolves `null` so the pane keeps its honest unwired state;
 * any other failure throws so the app keeps last-known rows.
 */
export function changesSourceFrom(
  request: (method: string, path: string) => Promise<{ ok: true; value: unknown } | { ok: false; message: string }>,
): { listChanges(projectId?: string): Promise<readonly { name: string; done: number; total: number; archiveReady?: boolean | undefined; archived?: boolean | undefined }[] | null> } {
  return {
    listChanges: async (projectId?: string) => {
      const path = projectId !== undefined && projectId !== ''
        ? `/v1/spec/changes?project=${encodeURIComponent(projectId)}`
        : '/v1/spec/changes';
      const res = await request('GET', path);
      if (!res.ok) {
        if (res.message === 'not found') return null;
        throw new Error(res.message);
      }
      const value = res.value as { changes?: unknown } | null;
      const rows = value !== null && typeof value === 'object' && Array.isArray(value.changes) ? value.changes : [];
      const mapped = (rows as Array<Record<string, unknown>>)
        .filter((c) => c !== null && typeof c === 'object' && typeof c['name'] === 'string')
        .map((c) => ({
          name: c['name'] as string,
          // Server shape is `{name, archived, ticked, total}` (Web-parity);
          // `done` rides as a fallback for older rows.
          done: typeof c['ticked'] === 'number' ? (c['ticked'] as number) : typeof c['done'] === 'number' ? (c['done'] as number) : 0,
          total: typeof c['total'] === 'number' ? (c['total'] as number) : 0,
          archiveReady: c['archiveReady'] === true,
          archived: c['archived'] === true,
        }));
      // Active first (UF-14 picker order); stable within each class.
      return [...mapped.filter((c) => !c.archived), ...mapped.filter((c) => c.archived)];
    },
  };
}

/**
 * Create seam over the loopback client (R-U03b task 4.2): `POST /v1/tasks`
 * with the dialog body. A refusal resolves the server's message verbatim
 * so the dialog can show it while keeping the edits (UF-14 parity).
 */
export function createTaskFrom(
  request: (method: string, path: string, body?: unknown) => Promise<{ ok: true; value: unknown } | { ok: false; message: string }>,
): { createTask(body: Record<string, unknown>): Promise<{ ok: boolean; message?: string | undefined }> } {
  return {
    createTask: async (body) => {
      const res = await request('POST', '/v1/tasks', body);
      if (!res.ok) return { ok: false, message: res.message };
      return { ok: true };
    },
  };
}

/**
 * Dashboard seam over the loopback client (R-I03): `GET /v1/dashboard`.
 * A 404 envelope ("not found", an older controller) resolves `null` so the
 * app keeps its task-derived fixtures; any other failure throws so the
 * app keeps the last-known values. With a `projectId` the overview is that
 * project's, and a 404 is an unknown project (throws, never fixtures).
 */
export function dashboardSourceFrom(
  request: (method: string, path: string) => Promise<{ ok: true; value: unknown } | { ok: false; message: string }>,
): { getDashboard(projectId?: string): Promise<unknown> } {
  return {
    getDashboard: async (projectId) => {
      const res = await request('GET', `/v1/dashboard${projectId === undefined ? '' : `?projectId=${encodeURIComponent(projectId)}`}`);
      if (res.ok) return withRegisteredProviders(res.value, await request('GET', '/v1/providers?limit=100').catch(() => null));
      // The API's canonical 404 text (api.ts errorMessageFor('not-found')).
      if (res.message === 'not found' && projectId === undefined) return null;
      throw new Error(res.message);
    },
  };
}

/** Update-check seam (notices addendum): `GET /v1/update` → release info.
 * A 501 (older controller/seam absent) or any refusal resolves `{ ok: false }`;
 * transport-level failures inside `request` itself reject. */
export function updateSourceFrom(
  request: (method: string, path: string) => Promise<{ ok: true; value: unknown } | { ok: false; message: string }>,
): { getUpdate(): Promise<{ ok: true; value: UpdateInfo } | { ok: false; message: string }> } {
  return {
    getUpdate: async () => {
      const res = await request('GET', '/v1/update');
      if (!res.ok) return { ok: false, message: res.message };
      const value = res.value as { current?: unknown; latest?: unknown; updateAvailable?: unknown; url?: unknown };
      return {
        ok: true,
        value: {
          current: typeof value.current === 'string' ? value.current : '',
          latest: typeof value.latest === 'string' ? value.latest : '',
          updateAvailable: value.updateAvailable === true,
          url: typeof value.url === 'string' ? value.url : '',
        },
      };
    },
  };
}

/**
 * T08: the dashboard's `providers` carry only providers with a reading; the
 * registry (`GET /v1/providers`, `{rows}`) names every registered one. Merge
 * by id so view 4 lists each registered provider with its enabled state —
 * unread health stays `null` (unknown), never invented. A failed registry
 * read leaves the dashboard untouched.
 */
export function withRegisteredProviders(dashboard: unknown, registry: { ok: true; value: unknown } | { ok: false; message: string } | null): unknown {
  if (dashboard === null || typeof dashboard !== 'object' || registry === null || !registry.ok) return dashboard;
  const rows = (registry.value as { rows?: unknown } | null)?.rows;
  const providers = (dashboard as { providers?: unknown }).providers;
  if (!Array.isArray(rows) || !Array.isArray(providers)) return dashboard;
  const merged: Array<Record<string, unknown>> = providers.map((p) => ({ ...(p as Record<string, unknown>) }));
  for (const r of rows as Array<{ id?: unknown; enabled?: unknown }>) {
    if (typeof r?.id !== 'string') continue;
    const enabled = typeof r.enabled === 'boolean' ? r.enabled : null;
    const known = merged.find((p) => p['id'] === r.id);
    if (known !== undefined) known['enabled'] = enabled;
    else merged.push({ id: r.id, healthy: null, quotaUsedPct: null, enabled });
  }
  return { ...(dashboard as Record<string, unknown>), providers: merged };
}

/** Files-list reading: verbatim entries + cursor, or a refusal notice. */
export type TuiFilesReading =
  | { entries: TuiFileRow[]; nextCursor: string | null; truncated: boolean }
  | { notice: string };

const GIT_STATUSES: ReadonlySet<string> = new Set(['clean', 'modified', 'staged', 'untracked', 'conflicted']);

/**
 * Project-files seam over the loopback client (R-U04b `project-files`):
 * `GET /v1/projects/:id/files?after=…` → verbatim entries. A 404/501 (or
 * any refusal) resolves a `notice` (never fabricated rows); only a
 * transport-level failure inside `request` itself rejects.
 */
export function filesSourceFrom(
  request: (method: string, path: string, body?: unknown) => Promise<{ ok: true; value: unknown } | { ok: false; message: string }>,
): {
  listFiles(projectId: string, after?: string | null): Promise<TuiFilesReading>;
  previewFile(projectId: string, path: string): Promise<{ preview: TuiFilePreview } | { notice: string }>;
  openFile(projectId: string, path: string): Promise<{ ok: boolean; message?: string | undefined }>;
} {
  const base = (projectId: string): string => `/v1/projects/${encodeURIComponent(projectId)}/files`;
  const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
  const text = (v: unknown): string | null => (typeof v === 'string' && v !== '' ? v : null);
  return {
    listFiles: async (projectId, after) => {
      const qs = after ? `?after=${encodeURIComponent(after)}` : '';
      const res = await request('GET', `${base(projectId)}${qs}`);
      if (!res.ok) return { notice: `files unavailable — ${res.message}` };
      const value = res.value as { entries?: unknown; nextCursor?: unknown; truncated?: unknown } | null;
      if (value === null || typeof value !== 'object' || !Array.isArray(value.entries)) {
        return { notice: 'files unavailable — malformed response' };
      }
      const entries: TuiFileRow[] = (value.entries as Array<Record<string, unknown>>)
        .filter((e) => e !== null && typeof e === 'object' && typeof e['path'] === 'string')
        .map((e) => ({
          path: e['path'] as string,
          kind: e['kind'] === 'dir' ? 'dir' : 'file',
          sizeBytes: num(e['sizeBytes']),
          gitStatus: typeof e['gitStatus'] === 'string' && GIT_STATUSES.has(e['gitStatus'] as string)
            ? (e['gitStatus'] as TuiFileRow['gitStatus'])
            : null,
          touchedBy: Array.isArray(e['touchedBy'])
            ? (e['touchedBy'] as Array<Record<string, unknown>>)
              .filter((t) => t !== null && typeof t === 'object' && typeof t['taskId'] === 'string')
              .map((t) => ({ taskId: t['taskId'] as string, change: text(t['change']), at: num(t['at']) ?? 0 }))
            : [],
        }));
      return {
        entries,
        nextCursor: text(value.nextCursor),
        truncated: value.truncated === true,
      };
    },
    previewFile: async (projectId, path) => {
      const res = await request('GET', `${base(projectId)}/preview?path=${encodeURIComponent(path)}`);
      if (!res.ok) return { notice: `preview unavailable — ${res.message}` };
      const value = res.value as { kind?: unknown; content?: unknown; truncated?: unknown } | null;
      if (value === null || typeof value !== 'object') return { notice: 'preview unavailable — malformed response' };
      if (value.kind === 'text') {
        return { preview: { kind: 'text', content: typeof value.content === 'string' ? value.content : '', truncated: value.truncated === true } };
      }
      if (value.kind === 'binary') return { preview: { kind: 'binary', truncated: value.truncated === true } };
      if (value.kind === 'secret') return { preview: { kind: 'secret', truncated: value.truncated === true } };
      return { notice: 'preview unavailable — malformed response' };
    },
    openFile: async (projectId, path) => {
      const res = await request('POST', `${base(projectId)}/open`, { path });
      if (!res.ok) return { ok: false, message: res.message };
      return { ok: true };
    },
  };
}
