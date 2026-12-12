// Shell sections (M9-01, ADR-041): the thirteen sidebar entries in
// order. Every section now has a live backend (m12-tui-setup-web-
// settings-doctor promoted Settings); settings renders the live
// doctor-backed view. The wave-9 placeholder path is retired
// (M12 #104 removed the section fixtures). Pure data — the palette
// and shell import it.

export type SectionId =
  | 'dashboard'
  | 'tasks'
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
  'tasks',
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
];

export function isLiveSection(id: SectionId): boolean {
  return LIVE_SECTION_IDS.includes(id);
}
