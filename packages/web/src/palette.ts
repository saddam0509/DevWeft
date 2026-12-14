// Command-palette model (M9-01, DW-003/DW-021; ADR-041/019): pure
// result-building over the shell sections, already-loaded task
// summaries, and shell actions. The radix dialog component stays thin
// (focus, keys); everything testable lives here and in `shell.tsx`'s
// section table.

import type { TaskSummary } from './api.ts';
import { SECTION_IDS, areaOf, type SectionId } from './sections.ts';

export { SECTION_IDS, type SectionId };

export type PaletteItemKind = 'section' | 'task' | 'action';

export interface PaletteItem {
  id: string;
  kind: PaletteItemKind;
  label: string;
  detail: string;
}

export type PaletteActionId = 'toggle-theme' | 'retry-view' | 'open-palette' | 'new-task';

const ACTION_LABELS: Record<PaletteActionId, string> = {
  'toggle-theme': 'Toggle theme (dark / light)',
  'retry-view': 'Retry current view',
  'open-palette': 'Open command palette',
  'new-task': 'New task',
};

/** Section labels as shown in the sidebar (kept in sync by test). */
export const SECTION_LABELS: Record<SectionId, string> = {
  dashboard: 'Overview',
  projects: 'Projects',
  agents: 'Agents',
  tasks: 'Tasks',
  providers: 'Providers',
  accounts: 'Accounts',
  models: 'Models',
  setup: 'Setup',
  roles: 'Roles',
  vault: 'Vault',
  recipes: 'Recipes',
  logs: 'Logs',
  approvals: 'Approvals',
  knowledge: 'Knowledge',
  skills: 'Skills',
  plugins: 'Plugins',
  settings: 'Settings',
  security: 'Security',
  device: 'Device',
  local: 'Local models',
  about: 'About',
};

/** Tabs renamed so no tab repeats its area (R-H16, R-H19). */
const TAB_RENAMES: Partial<Record<SectionId, string>> = {
  agents: 'Workers',
  providers: 'Connections',
  vault: 'Keys',
  settings: 'General',
  knowledge: 'Search',
};

/** Tab label inside an area: the section label unless renamed above. */
export function tabLabel(id: SectionId): string {
  return TAB_RENAMES[id] ?? SECTION_LABELS[id];
}

/**
 * Brand-guide "AREA / TAB" eyebrow (R-H12, R-H16, R-H19). Only a
 * single-page area whose page shares its name (Projects) reads
 * "Workspace / Projects", as in the guide's nav.
 */
export function sectionEyebrow(id: SectionId): string {
  if (id === 'dashboard') return 'Project / Overview';
  const area = areaOf(id).label;
  const page = tabLabel(id);
  return `${area === page ? 'Workspace' : area} / ${page}`;
}

function sectionItems(): PaletteItem[] {
  return SECTION_IDS.map((id) => ({
    id,
    kind: 'section' as const,
    label: SECTION_LABELS[id],
    // Area / tab, so "keys" finds Vault and the user sees where it opens.
    detail: `${areaOf(id).label} / ${tabLabel(id)}`,
  }));
}

function actionItems(): PaletteItem[] {
  return (Object.keys(ACTION_LABELS) as PaletteActionId[]).map((id) => ({
    id,
    kind: 'action' as const,
    label: ACTION_LABELS[id],
    detail: 'Action',
  }));
}

function taskItem(task: TaskSummary): PaletteItem {
  const title = task.title ?? task.objective ?? '';
  return {
    id: task.id,
    kind: 'task',
    label: title ? `${task.id} — ${title}` : task.id,
    detail: task.status,
  };
}

const MAX_TASK_RESULTS = 8;

/**
 * Substring filter, case-insensitive, over label + detail. An empty
 * query returns everything (the palette's resting list).
 */
export function filterPaletteItems(items: readonly PaletteItem[], query: string): PaletteItem[] {
  const needle = query.trim().toLowerCase();
  if (needle === '') return [...items];
  return items.filter((item) =>
    item.label.toLowerCase().includes(needle) || item.detail.toLowerCase().includes(needle),
  );
}

export interface BuildPaletteInput {
  query?: string;
  /** Loaded task summaries, or null while the list has never loaded. */
  tasks: readonly TaskSummary[] | null;
  /** Active project id, echoed into task details for context. */
  projectId?: string;
}

/**
 * The palette's result list for a query: matching sections, matching
 * tasks (capped), and matching actions, in that order. With no query
 * the resting list is sections + actions, plus recent tasks when
 * loaded. Tasks never appear (and no fetch is made) before the list
 * has loaded — the caller shows the Tasks section hint instead.
 */
export function buildPaletteResults(input: BuildPaletteInput): PaletteItem[] {
  const query = input.query ?? '';
  const needle = query.trim().toLowerCase();

  const sections = filterPaletteItems(sectionItems(), query);
  const actions = filterPaletteItems(actionItems(), query);

  let tasks: PaletteItem[] = [];
  if (input.tasks !== null) {
    const all = input.tasks.map(taskItem);
    tasks = needle === ''
      ? all.slice(0, MAX_TASK_RESULTS)
      : filterPaletteItems(all, query).slice(0, MAX_TASK_RESULTS);
  } else if (needle !== '') {
    // Tasks have not loaded yet: say so instead of going silent, so the
    // user knows the Tasks view must load first (no fetch from here).
    tasks = [{
      id: '__tasks-not-loaded__',
      kind: 'task',
      label: 'Open Tasks to load the task list, then search here',
      detail: 'hint',
    }];
  }

  return [...sections, ...tasks, ...actions];
}

export function isSectionId(id: string): id is SectionId {
  return (SECTION_IDS as readonly string[]).includes(id);
}
