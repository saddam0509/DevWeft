// Shell sections (M9-01, ADR-041): the twenty-two section ids, shown
// through the nine areas below (R-H16; accounts by R-N02;
// knowledge + models by R-N04, web-knowledge-catalogue; security,
// device and local models by R-N05, web-security-device; Learn as
// the ninth area by ADR-041 amendment 1, owner decision 2026-12-14).
// Every section now has a live backend (m12-tui-setup-web-
// settings-doctor promoted Settings); settings renders the live
// doctor-backed view. The wave-9 placeholder path is retired
// (M12 #104 removed the section fixtures). Pure data — the palette
// and shell import it.

export type SectionId =
  | 'dashboard'
  | 'projects'
  | 'idea'
  | 'tasks'
  | 'agents'
  | 'providers'
  | 'accounts'
  | 'models'
  | 'setup'
  | 'roles'
  | 'vault'
  | 'recipes'
  | 'logs'
  | 'approvals'
  | 'knowledge'
  | 'learn'
  | 'skills'
  | 'plugins'
  | 'settings'
  | 'security'
  | 'device'
  | 'local'
  | 'about';

export const SECTION_IDS: readonly SectionId[] = [
  'dashboard',
  'projects',
  'idea',
  'tasks',
  'agents',
  'providers',
  'accounts',
  'models',
  'setup',
  'roles',
  'vault',
  'recipes',
  'logs',
  'approvals',
  'knowledge',
  'learn',
  'skills',
  'plugins',
  'settings',
  'security',
  'device',
  'local',
  'about',
];

/**
 * The nine navigation areas (R-H16, DESIGN §06; brand guide §03 Web
 * UI mock; Learn added as the ninth by ADR-041 amendment 1): the
 * sidebar lists exactly these, in this order. Every SectionId
 * belongs to exactly one area; an area with several sections shows
 * them as tabs (first section = the area's landing tab). No endpoint
 * changes — areas are the presentation of the shell sections (the
 * Settings area gained real security, device and local-models
 * sections in R-N05; Learn sits after Knowledge per amendment 1).
 */
export type AreaId =
  | 'overview'
  | 'projects'
  | 'tasks-reviews'
  | 'agents'
  | 'providers'
  | 'knowledge'
  | 'learn'
  | 'activity'
  | 'settings';

export interface Area {
  id: AreaId;
  label: string;
  sections: readonly SectionId[];
}

export const AREAS: readonly Area[] = [
  { id: 'overview', label: 'Overview', sections: ['dashboard'] },
  { id: 'projects', label: 'Projects', sections: ['projects', 'idea'] },
  { id: 'tasks-reviews', label: 'Tasks & reviews', sections: ['tasks', 'approvals'] },
  { id: 'agents', label: 'Agents', sections: ['agents', 'roles'] },
  { id: 'providers', label: 'Providers', sections: ['providers', 'accounts', 'models', 'vault'] },
  { id: 'knowledge', label: 'Knowledge', sections: ['knowledge', 'skills', 'plugins', 'recipes'] },
  { id: 'learn', label: 'Learn', sections: ['learn'] },
  { id: 'activity', label: 'Activity', sections: ['logs'] },
  { id: 'settings', label: 'Settings', sections: ['setup', 'settings', 'security', 'device', 'local', 'about'] },
];

/** The area a section lives in (every SectionId has exactly one). */
export function areaOf(id: SectionId): Area {
  return AREAS.find((a) => a.sections.includes(id)) ?? AREAS[0]!;
}

/** Phone bottom bar: the first four areas; More lists the rest. */
export const BOTTOM_BAR_PRIMARY: readonly AreaId[] = AREAS.slice(0, 4).map((a) => a.id);

/** Areas reachable through the More sheet / palette on phones. */
export const BOTTOM_BAR_REST: readonly AreaId[] = AREAS.slice(4).map((a) => a.id);

/**
 * Every shipped SectionId is live (M12 #104): a future section added
 * without a backend MUST first land a deliberate non-live entry
 * (with its own fixture) — until then no placeholder view ships.
 */
export const LIVE_SECTION_IDS: readonly SectionId[] = [
  'dashboard',
  'tasks',
  'providers',
  'accounts',
  'setup',
  'roles',
  'recipes',
  'logs',
  'approvals',
  'knowledge',
  'learn',
  'models',
  'skills',
  'plugins',
  'about',
  'vault',
  'settings',
  'projects',
  'idea',
  'agents',
  'security',
  'device',
  'local',
];

export function isLiveSection(id: SectionId): boolean {
  return LIVE_SECTION_IDS.includes(id);
}
