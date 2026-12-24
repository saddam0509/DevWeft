// Projects page model (R-H06): pure rows over the registry and the
// per-project task lists. Unknown values stay "—"; a project whose
// task list has not loaded has `tasks: null`, never a made-up 0.
import type { TaskSummary } from './api.ts';
import type { ProjectSummary } from './projects.ts';
import { STATE_LABELS } from './dashboard.ts';

export interface TaskSummaryLine {
  total: number;
  /** e.g. "3 running · 2 awaiting review"; '' when no tasks. */
  summary: string;
  /** The same counts, largest first (absent on older callers). */
  counts?: Array<{ status: string; count: number }>;
}

export function summarizeTasks(tasks: readonly TaskSummary[] | null | undefined): TaskSummaryLine | null {
  if (!tasks) return null;
  const counts = new Map<string, number>();
  for (const t of tasks) counts.set(t.status, (counts.get(t.status) ?? 0) + 1);
  const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1]);
  const summary = sorted.map(([state, n]) => `${n} ${(STATE_LABELS[state] ?? state).toLowerCase()}`).join(' · ');
  return { total: tasks.length, summary, counts: sorted.map(([status, count]) => ({ status, count })) };
}

export interface ProjectRow {
  id: string;
  repositoryPath: string;
  targetBranch: string;
  createdAt: string | null;
  active: boolean;
  tasks: TaskSummaryLine | null;
}

/** Middle-truncate a path, keeping the start and the last folder.
 *
 * Returns `path` unchanged when it fits within `max`. Never cuts the last
 * segment: if even `start + … + last` exceeds `max`, the whole path is
 * returned so callers can fall back to full text (or the full `title`).
 */
export function middleTruncatePath(path: string, max: number): string {
  if (path.length <= max) return path;
  const slash = path.lastIndexOf('/');
  const last = slash < 0 ? path : path.slice(slash + 1);
  if (last.length + 4 > max) return path; // can't fit even the last segment
  const startMax = max - last.length - 4;
  if (startMax < 1) return path;
  return `${path.slice(0, startMax)}…/${last}`;
}

export function projectRowsModel(
  projects: readonly ProjectSummary[],
  activeId: string,
  taskLists: Readonly<Record<string, readonly TaskSummary[] | null>>,
): ProjectRow[] {
  return projects.map((p) => ({
    id: p.id,
    repositoryPath: p.repositoryPath || '—',
    targetBranch: p.targetBranch || '—',
    createdAt: p.createdAt,
    active: p.id === activeId,
    tasks: summarizeTasks(taskLists[p.id]),
  }));
}
