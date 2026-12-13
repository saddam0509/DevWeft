// Shell sections (M9-01, ADR-041): the fifteen sidebar entries in
// order. Every section now has a live backend (m12-tui-setup-web-
// settings-doctor promoted Settings); settings renders the live
// doctor-backed view. The wave-9 placeholder path is retired
// (M12 #104 removed the section fixtures). Pure data — the palette
// and shell import it.

export type SectionId =
  | 'dashboard'
  | 'projects'
  | 'tasks'
  | 'agents'
  | 'providers'
  | 'setup'
  | 'roles'
  | 'vault'
  | 'recipes'
  | 'logs'
  | 'approvals'
  | 'skills'
  | 'plugins'
  | 'settings'
  | 'about';

export const SECTION_IDS: readonly SectionId[] = [
  'dashboard',
  'projects',
  'tasks',
  'agents',
  'providers',
  'setup',
  'roles',
  'vault',
  'recipes',
  'logs',
  'approvals',
  'skills',
  'plugins',
  'settings',
  'about',
];

/**
 * Sidebar groups (R-H01 / MM-14, DESIGN §06): progressive grouping of
 * the SAME thirteen sections — no id, route or order changes, and
 * groups never hide content (every section stays keyboard reachable
 * in the expanded sidebar, the phone More sheet and the palette).
 * `dashboard` (Overview) is pinned first and `about` last, ungrouped.
 */
export interface SectionGroup {
  id: string;
  label: string;
  sections: readonly SectionId[];
}

export const SECTION_GROUPS: readonly SectionGroup[] = [
  { id: 'work', label: 'Work', sections: ['projects', 'tasks', 'approvals'] },
  { id: 'agents-providers', label: 'Agents & providers', sections: ['agents', 'providers', 'roles'] },
  { id: 'knowledge', label: 'Knowledge', sections: ['vault', 'recipes', 'skills', 'plugins'] },
  { id: 'activity', label: 'Activity', sections: ['logs'] },
  { id: 'settings', label: 'Settings', sections: ['setup', 'settings'] },
];

/** Sections pinned outside the groups (first/last in the sidebar). */
export const SECTION_PINNED_FIRST: readonly SectionId[] = ['dashboard'];
export const SECTION_PINNED_LAST: readonly SectionId[] = ['about'];

/** Sections shown in the phone bottom bar (the six primary views). */
export const BOTTOM_BAR_SECTION_IDS: readonly SectionId[] = [
  'dashboard',
  'tasks',
  'logs',
  'approvals',
  'skills',
  'plugins',
];

/**
 * Five primary items in the phone bottom bar (M9-01 correction 1);
 * the sixth slot is the "More" button, whose sheet lists every other
 * section. Kept in sync with BOTTOM_BAR_SECTION_IDS by the shell:
 * primary = the first five, More opens the rest.
 */
export const BOTTOM_BAR_PRIMARY: readonly SectionId[] = [
  'dashboard',
  'tasks',
  'logs',
  'approvals',
  'skills',
];

/** Sections reachable only through the More sheet / palette on phones. */
export const BOTTOM_BAR_REST: readonly SectionId[] = SECTION_IDS.filter(
  (id) => !(BOTTOM_BAR_PRIMARY as readonly SectionId[]).includes(id),
);

/**
 * Every shipped SectionId is live (M12 #104): a future section added
 * without a backend MUST first land a deliberate non-live entry
 * (with its own fixture) — until then no placeholder view ships.
 */
export const LIVE_SECTION_IDS: readonly SectionId[] = [
  'dashboard',
  'tasks',
  'providers',
  'setup',
  'roles',
  'recipes',
  'logs',
  'approvals',
  'skills',
  'plugins',
  'about',
  'vault',
  'settings',
  'projects',
  'agents',
];

export function isLiveSection(id: SectionId): boolean {
  return LIVE_SECTION_IDS.includes(id);
}
