// Project registry client (M9-01 correction 1 + 2/3): the header
// switcher lists `GET /v1/projects` (read scope, store-backed —
// api.ts `project-list`). Selecting a project re-points the task
// views at its id; "Add project…" opens the registration form
// (m12-web-project-registration task 1.1) which POSTs to the existing
// local-scope route and selects only the controller-confirmed id.
// Pure shape guards plus the fetch, so the test stubs fetch exactly
// like dashboard.test.ts does.
//
// Correction 3 (first-run defect): the selected project is resolved
// against the registry — never an unregistered id. The remembered
// choice (localStorage) wins only while still registered; otherwise
// the first registered project; with no projects at all there is no
// selection (''), and the switcher says so. Resolution is pure so
// the test pins remembered-valid / remembered-stale / no-projects.

import { classifyFailure, type FailureState } from './failure.ts';
import { getJsonShared } from './http-get.ts';

export interface ProjectSummary {
  id: string;
  repositoryPath: string | null;
  targetBranch: string | null;
  createdAt: string | null;
}

export type ProjectsLoadResult =
  | { ok: true; projects: ProjectSummary[] }
  | { ok: false; failure: FailureState };

export const projectStorageKey = 'devweft-project';

/** Label the switcher shows when no project is registered/selected. */
export const NO_PROJECT_LABEL = 'No projects yet';

/**
 * The project to select for a registry (correction 3): the remembered
 * id while it is still registered, else the first registered project,
 * else '' (nothing to select — the switcher shows NO_PROJECT_LABEL).
 * Never returns an id that is not in `projects`.
 */
export function resolveProjectSelection(
  remembered: string | null | undefined,
  projects: readonly ProjectSummary[],
): string {
  if (remembered && projects.some((p) => p.id === remembered)) return remembered;
  return projects[0]?.id ?? '';
}

/** The remembered project id from localStorage (null when absent/unavailable). */
export function readStoredProject(): string | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage.getItem(projectStorageKey);
  } catch {
    return null;
  }
}

/** Persist the user's project choice (private mode: the in-page choice still applies). */
export function rememberProject(id: string): void {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(projectStorageKey, id);
  } catch {
    // Storage unavailable: selection still applies for this session.
  }
}

function isProject(value: unknown): value is ProjectSummary {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  return typeof v.id === 'string' && v.id !== '';
}

/** Fields the registration form collects (m12 task 1.1); the server validates. */
export interface ProjectRegistrationInput {
  id: string;
  repositoryPath: string;
  targetBranch: string;
  /** Start a new project: the controller makes the folder and first commit. */
  create?: boolean | undefined;
  autoIntegrate?: boolean | undefined;
}

/**
 * The `POST /v1/projects` body (m12 task 1.1): trimmed id/path sent
 * as entered; an empty target branch means "server default" and is
 * omitted — the controller defaults it to `main` and returns the
 * canonical row. No client-side validation beyond trimming (callers
 * guard the empty id/path case locally — WD-19/RD-07): the server is
 * authoritative (slug, existing absolute git work tree, duplicate
 * refusal), and its refusals must reach the user verbatim.
 */
/** A picked folder replaces the fields but keeps the auto-integrate choice. */
export function keepAutoChoice(picked: ProjectRegistrationInput, current: ProjectRegistrationInput): ProjectRegistrationInput {
  return current.autoIntegrate === true ? { ...picked, autoIntegrate: true } : picked;
}

export function registrationBody(input: ProjectRegistrationInput): Record<string, string | boolean> {
  const targetBranch = input.targetBranch.trim();
  return {
    id: input.id.trim(),
    repositoryPath: input.repositoryPath.trim(),
    ...(targetBranch === '' ? {} : { targetBranch }),
    ...(input.create === true ? { create: true } : {}),
    ...(input.autoIntegrate === true ? { autoIntegrate: true } : {}),
  };
}

/**
 * Exact validation of the controller-confirmed project row (m12 task
 * 1.1): `POST /v1/projects` answers `{ project }` with the stored row
 * — non-empty string id, canonical absolute `repositoryPath`, string
 * `targetBranch`, numeric `createdAt`. Anything else is malformed and
 * the caller must not select it. Mirrors the stored-row shape the
 * list route serialises. A finite `createdAt` outside the ECMAScript
 * Date range (±8.64e15 ms) makes `toISOString()` throw RangeError,
 * so the Date is validated before serialising — a malformed 2xx
 * always yields null (explicit failure upstream), never an exception.
 */
export function parseRegisteredProject(body: unknown): ProjectSummary | null {
  if (typeof body !== 'object' || body === null) return null;
  const project = (body as { project?: unknown }).project;
  if (typeof project !== 'object' || project === null) return null;
  const p = project as Record<string, unknown>;
  if (typeof p.id !== 'string' || p.id === '') return null;
  if (typeof p.repositoryPath !== 'string' || p.repositoryPath === '') return null;
  if (typeof p.targetBranch !== 'string' || p.targetBranch === '') return null;
  if (typeof p.createdAt !== 'number' || !Number.isFinite(p.createdAt)) return null;
  const created = new Date(p.createdAt);
  if (Number.isNaN(created.getTime())) return null;
  return {
    id: p.id,
    repositoryPath: p.repositoryPath,
    targetBranch: p.targetBranch,
    createdAt: created.toISOString(),
  };
}

export function parseProjects(body: unknown): ProjectSummary[] | null {
  if (typeof body !== 'object' || body === null) return null;
  const list = (body as { rows?: unknown }).rows;
  if (!Array.isArray(list)) return null;
  const out: ProjectSummary[] = [];
  for (const item of list) {
    if (!isProject(item)) continue;
    out.push({
      id: item.id,
      repositoryPath: typeof item.repositoryPath === 'string' ? item.repositoryPath : null,
      targetBranch: typeof item.targetBranch === 'string' ? item.targetBranch : null,
      // R-H07: the list route sends epoch ms (store createdAt); strings stay accepted.
      createdAt: typeof item.createdAt === 'string'
        ? item.createdAt
        : typeof item.createdAt === 'number' && Number.isFinite(new Date(item.createdAt).getTime())
          ? new Date(item.createdAt).toISOString()
          : null,
    });
  }
  return out;
}

/** Bounded page-through for the header switcher / dashboard: the
 *  registry is small, but a >25-project registry must page through
 *  until `total` (bounded at 20 pages × 100) instead of silently
 *  showing only the first server page (opus review fix 2). */
const PROJECTS_PAGE_THROUGH_MAX_PAGES = 20;

/** Load the registry (all pages, bounded). A network failure or a
 *  malformed body on any page is an explicit failure state (the
 *  switcher then offers only the current project plus Add) — never a
 *  fabricated or partial list presented as complete. */
export async function loadProjects(signal?: AbortSignal): Promise<ProjectsLoadResult> {
  const all: ProjectSummary[] = [];
  let total = Number.POSITIVE_INFINITY;
  for (let page = 0; page < PROJECTS_PAGE_THROUGH_MAX_PAGES && all.length < total; page += 1) {
    const offset = all.length;
    const result = await getJsonShared(
      `/v1/projects?limit=100&offset=${offset}`,
      signal,
    );
    if (!result.ok) return result;
    const projects = parseProjects(result.value);
    if (projects === null) {
      return {
        ok: false,
        failure: classifyFailure({
          kind: 'envelope',
          status: 502,
          code: 'malformed-response',
          message: 'The controller responded without a project registry; nothing was fabricated.',
        }),
      };
    }
    const totalRaw = (result.value as { total?: unknown }).total;
    total = typeof totalRaw === 'number' && Number.isFinite(totalRaw) && totalRaw >= 0
      ? totalRaw
      : all.length + projects.length;
    all.push(...projects);
    if (projects.length === 0) break;
  }
  return { ok: true, projects: all };
}

/** Page-aware registry load (default server page): `total` flows to the
 *  switcher so a >25-project registry pages honestly instead of hiding. */
export async function loadProjectsPage(
  signal?: AbortSignal,
  page?: { limit?: number; offset?: number },
): Promise<ProjectsLoadResult & { total?: number }> {
  // WD-19: ride the shared de-duplicated GET so rapid tab switching
  // never issues racing /v1/projects requests.
  const qs = page === undefined ? '' : `?${[
    ...(page.limit !== undefined ? [`limit=${page.limit}`] : []),
    ...(page.offset !== undefined && page.offset > 0 ? [`offset=${page.offset}`] : []),
  ].join('&')}`;
  const result = await getJsonShared(`/v1/projects${qs === '?' ? '' : qs}`, signal);
  if (!result.ok) return result;
  const projects = parseProjects(result.value);
  if (projects === null) {
    return {
      ok: false,
      failure: classifyFailure({
        kind: 'envelope',
        status: 502,
        code: 'malformed-response',
        message: 'The controller responded without a project registry; nothing was fabricated.',
      }),
    };
  }
  const totalRaw = (result.value as { total?: unknown }).total;
  const total = typeof totalRaw === 'number' && Number.isFinite(totalRaw) ? totalRaw : projects.length;
  return { ok: true, projects, total };
}
