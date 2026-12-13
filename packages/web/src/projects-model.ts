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
}

export function summarizeTasks(tasks: readonly TaskSummary[] | null | undefined): TaskSummaryLine | null {
  if (!tasks) return null;
  const counts = new Map<string, number>();
  for (const t of tasks) counts.set(t.status, (counts.get(t.status) ?? 0) + 1);
  const summary = [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([state, n]) => `${n} ${(STATE_LABELS[state] ?? state).toLowerCase()}`)
    .join(' · ');
  return { total: tasks.length, summary };
}

export interface ProjectRow {
  id: string;
  repositoryPath: string;
  targetBranch: string;
  createdAt: string | null;
  active: boolean;
  tasks: TaskSummaryLine | null;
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
