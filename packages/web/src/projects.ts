// Project registry client (M9-01 correction 1 + 2/3): the header
// switcher lists `GET /v1/projects` (read scope, store-backed —
// api.ts `project-list`). Selecting a project re-points the task
// views at its id; "Add project…" keeps the existing free-id form
// (no new write route here). Pure shape guards plus the fetch, so
// the test stubs fetch exactly like dashboard.test.ts does.
//
// Correction 3 (first-run defect): the selected project is resolved
// against the registry — never an unregistered id. The remembered
// choice (localStorage) wins only while still registered; otherwise
// the first registered project; with no projects at all there is no
// selection (''), and the switcher says so. Resolution is pure so
// the test pins remembered-valid / remembered-stale / no-projects.

import { classifyFailure, type FailureState } from './failure.ts';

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

export function parseProjects(body: unknown): ProjectSummary[] | null {
  if (typeof body !== 'object' || body === null) return null;
  const list = (body as { projects?: unknown }).projects;
  if (!Array.isArray(list)) return null;
  const out: ProjectSummary[] = [];
  for (const item of list) {
    if (!isProject(item)) continue;
    out.push({
      id: item.id,
      repositoryPath: typeof item.repositoryPath === 'string' ? item.repositoryPath : null,
      targetBranch: typeof item.targetBranch === 'string' ? item.targetBranch : null,
      createdAt: typeof item.createdAt === 'string' ? item.createdAt : null,
    });
  }
  return out;
}

/**
 * Load the registry. A network failure or a malformed body is an
 * explicit failure state (the switcher then offers only the current
 * project plus Add) — never a fabricated list.
 */
export async function loadProjects(): Promise<ProjectsLoadResult> {
  let res: Response;
  try {
    res = await fetch('/v1/projects', { headers: { accept: 'application/json' } });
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
  const projects = res.ok && !envelope?.error ? parseProjects(body) : null;
  if (projects === null) {
    const code = envelope?.error?.code ?? 'unknown';
    const message = envelope?.error?.message ?? `request failed (${res.status})`;
    return {
      ok: false,
      failure: classifyFailure({ kind: 'envelope', status: res.status, code, message }),
    };
  }
  return { ok: true, projects };
}
