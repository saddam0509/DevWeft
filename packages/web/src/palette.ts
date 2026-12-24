// Command-palette model (M9-01, DW-003/DW-021; ADR-041/019): pure
// result-building over the shell sections, already-loaded task
// summaries, and shell actions. The radix dialog component stays thin
// (focus, keys); everything testable lives here and in `shell.tsx`'s
// section table.

import type { GlobalSearchKind, GlobalSearchResult, TaskSummary } from './api.ts';
import { SECTION_IDS, areaOf, type SectionId, type AreaGroup, AREAS, type Area } from './sections.ts';

export { SECTION_IDS, type SectionId };

export type PaletteItemKind = 'section' | 'task' | 'action' | 'search';

export interface PaletteItem {
  id: string;
  kind: PaletteItemKind;
  label: string;
  detail: string;
  /** Set for search-kind rows so activation routes by kind (§4.2). */
  searchKind?: GlobalSearchKind;
  /** Repository-relative path for file/spec rows (Files-view navigation). */
  path?: string;
  /** Group label for 'section' kind rows (Project / Workspace / System). */
  group?: string;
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
  idea: 'Chat & spec',
  agents: 'Agents',
  tasks: 'Tasks',
  providers: 'Providers',
  accounts: 'Accounts',
  models: 'Models',
  setup: 'Setup',
  roles: 'Roles',
  vault: 'Keys',
  router: 'Free router',
  recipes: 'Recipes',
  logs: 'Activity',
  approvals: 'Reviews',
  knowledge: 'Knowledge search',
  learn: 'Learn',
  skills: 'Skills',
  plugins: 'Plugins',
  settings: 'General settings',
  security: 'Security',
  device: 'Device',
  local: 'Local models',
  integrations: 'Integrations',
  sessions: 'Live sessions',
  about: 'About',
};

/** Tab labels inside a multi-section area (no tab repeats its area). */
const TAB_RENAMES: Partial<Record<SectionId, string>> = {
  agents: 'Workers',
  sessions: 'Sessions',
  knowledge: 'Search',
  settings: 'General',
};

export function tabLabel(id: SectionId): string {
  return TAB_RENAMES[id] ?? SECTION_LABELS[id];
}

/**
 * Brand-guide "AREA / TAB" eyebrow (R-H12, R-H16, R-H19). Only a
 * single-page area whose page shares its name (Learn) reads
 * "Workspace / Learn", as in the guide's nav.
 */
export function sectionEyebrow(id: SectionId): string {
  const area = areaOf(id);
  const page = tabLabel(id);
  const group = area.group === 'project' ? 'Project' : area.group === 'workspace' ? 'Workspace' : 'System';
  return area.sections.length > 1 ? `${area.label} / ${page}` : `${group} / ${page}`;
}

/**
 * Grouped section items: an area heading (Project / Workspace / System)
 * leads each group's sections, mirroring the sidebar's three groups
 * (nav.ts). A section carries its group so callers can keep a heading
 * only when its group has a match.
 */
export function groupedSectionItems(): PaletteItem[] {
  const items: PaletteItem[] = [];
  const groups: AreaGroup[] = ['project', 'workspace', 'system'];
  for (const group of groups) {
    for (const area of AREAS.filter((a: Area) => a.group === group)) {
      for (const id of area.sections) {
        items.push({
          id,
          kind: 'section',
          label: SECTION_LABELS[id as SectionId],
          group,
          // Area / tab, so \"keys\" finds Vault and the user sees where it opens.
          detail: `${area.label} / ${tabLabel(id)}`,
        });
      }
    }
  }
  return items;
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
  // Section ids are the old names ("vault", "approvals", "logs"): keep them searchable.
  return items.filter((item) =>
    item.label.toLowerCase().includes(needle) || item.detail.toLowerCase().includes(needle)
    || (item.kind === 'section' && item.id.includes(needle)),
  );
}

export interface BuildPaletteInput {
  query?: string;
  /** Loaded task summaries, or null while the list has never loaded. */
  tasks: readonly TaskSummary[] | null;
  /** Active project id, echoed into task details for context. */
  projectId?: string;
  /** Server global-search groups (§4.2), merged after sections/actions. */
  search?: GlobalSearchResult | null;
  /** When true the palette is in global-search mode (`/` pressed). */
  searchMode?: boolean;
}

export const SEARCH_KIND_LABELS: Record<GlobalSearchKind, string> = {
  tasks: 'Tasks',
  specs: 'Specs & changes',
  files: 'Files',
  agents: 'Agents',
  providers: 'Providers',
};

/**
 * Flatten grouped server results into palette items (grouped order
 * preserved). A 501 group contributes one non-activatable detail row —
 * never fabricated hits. Snippets stay inert plain text (detail).
 */
export function searchPaletteItems(result: GlobalSearchResult | null | undefined): PaletteItem[] {
  if (result === null || result === undefined) return [];
  const items: PaletteItem[] = [];
  for (const group of result.groups) {
    if (group.status === 501) {
      items.push({
        id: `__search-501-${group.kind}__`,
        kind: 'search',
        searchKind: group.kind,
        label: group.detail ?? `${SEARCH_KIND_LABELS[group.kind]} search is unavailable`,
        detail: 'unavailable',
      });
      continue;
    }
    if (group.rows.length === 0) {
      items.push({
        id: `__search-empty-${group.kind}__`,
        kind: 'search',
        searchKind: group.kind,
        label: `No ${SEARCH_KIND_LABELS[group.kind].toLowerCase()} results`,
        detail: 'no results',
      });
      continue;
    }
    for (const row of group.rows) {
      items.push({
        id: row.id,
        kind: 'search',
        searchKind: group.kind,
        label: row.label,
        detail: row.detail,
        ...(row.path !== undefined ? { path: row.path } : {}),
      });
    }
    // True count beyond the returned rows (opus fix 5): one honest,
    // non-activatable note — mirrors the TUI's "(more matches not shown)".
    if (group.truncated === true) {
      items.push({
        id: `__search-truncated-${group.kind}__`,
        kind: 'search',
        searchKind: group.kind,
        label: `${group.total - group.rows.length} more ${SEARCH_KIND_LABELS[group.kind].toLowerCase()} match${group.total - group.rows.length === 1 ? '' : 'es'} not shown`,
        detail: 'truncated',
      });
    }
  }
  return items;
}

/**
 * The palette's result list for a query: matching sections, matching
 * tasks (capped), and matching actions, in that order. With no query
 * the resting list is sections + actions, plus recent tasks when
 * loaded. Tasks never appear (and no fetch is made) before the list
 * has loaded — the caller shows the Tasks section hint instead.
 * Server groups (§4.2) merge after sections/actions in search mode;
 * in palette mode they still appear when a query is present so
 * Ctrl/Cmd-K searches as well as jumps.
 */
export function buildPaletteResults(input: BuildPaletteInput): PaletteItem[] {
  const query = input.query ?? '';
  const needle = query.trim().toLowerCase();

  const sections = filterPaletteItems(groupedSectionItems(), query);
  const actions = filterPaletteItems(actionItems(), query);
  const serverItems = searchPaletteItems(input.search);

  let tasks: PaletteItem[] = [];
  if (input.tasks !== null) {
    const all = input.tasks.map(taskItem);
    tasks = needle === ''
      ? all.slice(0, MAX_TASK_RESULTS)
      : filterPaletteItems(all, query).slice(0, MAX_TASK_RESULTS);
  } else if (needle !== '' && input.searchMode !== true) {
    // Tasks have not loaded yet: say so instead of going silent, so the
    // user knows the Tasks view must load first (no fetch from here).
    // In search mode the server groups already cover tasks honestly.
    tasks = [{
      id: '__tasks-not-loaded__',
      kind: 'task',
      label: 'Open Tasks to load the task list, then search here',
      detail: 'hint',
    }];
  }

  return [...sections, ...tasks, ...actions, ...serverItems];
}

export function isSectionId(id: string): id is SectionId {
  return (SECTION_IDS as readonly string[]).includes(id);
}
