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
  | 'integrations'
  | 'sessions'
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
  'integrations',
  'sessions',
  'about',
];

/**
 * Navigation areas (web-premium-shell; WEB-UX-REVIEW §4): the sidebar
 * shows them in three groups — Project (scoped to the selected
 * project), Workspace, and the bottom System group. Every SectionId
 * belongs to exactly one area; an area with several sections shows
 * them as underline tabs below the page header (first = landing tab).
 */
export type AreaId =
  | 'overview'
  | 'tasks'
  | 'reviews'
  | 'chat'
  | 'activity'
  | 'agents'
  | 'connections'
  | 'knowledge'
  | 'learn'
  | 'projects'
  | 'settings'
  | 'setup';

export type AreaGroup = 'project' | 'workspace' | 'system';

export interface Area {
  id: AreaId;
  label: string;
  group: AreaGroup;
  sections: readonly SectionId[];
}

export const AREAS: readonly Area[] = [
  { id: 'overview', label: 'Overview', group: 'project', sections: ['dashboard'] },
  { id: 'tasks', label: 'Tasks', group: 'project', sections: ['tasks'] },
  { id: 'reviews', label: 'Reviews', group: 'project', sections: ['approvals'] },
  { id: 'chat', label: 'Chat & spec', group: 'project', sections: ['idea'] },
  { id: 'activity', label: 'Activity', group: 'project', sections: ['logs'] },
  { id: 'agents', label: 'Agents', group: 'workspace', sections: ['agents', 'roles', 'sessions'] },
  { id: 'connections', label: 'Connections', group: 'workspace', sections: ['providers', 'accounts', 'models', 'vault'] },
  { id: 'knowledge', label: 'Knowledge', group: 'workspace', sections: ['knowledge', 'skills', 'plugins', 'recipes'] },
  { id: 'learn', label: 'Learn', group: 'workspace', sections: ['learn'] },
  { id: 'projects', label: 'Projects', group: 'workspace', sections: ['projects'] },
  { id: 'settings', label: 'Settings', group: 'system', sections: ['settings', 'security', 'device', 'local', 'integrations', 'about'] },
  { id: 'setup', label: 'Setup', group: 'system', sections: ['setup'] },
];

export const AREA_GROUP_LABELS: Record<AreaGroup, string> = {
  project: 'Project',
  workspace: 'Workspace',
  system: 'System',
};

/** The area a section lives in (every SectionId has exactly one). */
export function areaOf(id: SectionId): Area {
  return AREAS.find((a) => a.sections.includes(id)) ?? AREAS[0]!;
}

/** Phone bottom bar: four primary areas; More lists the rest. */
export const BOTTOM_BAR_PRIMARY: readonly AreaId[] = ['overview', 'tasks', 'reviews', 'agents'];

/** Areas reachable through the More sheet / palette on phones. */
export const BOTTOM_BAR_REST: readonly AreaId[] = AREAS.map((a) => a.id).filter((id) => !BOTTOM_BAR_PRIMARY.includes(id));

/**
 * Every shipped SectionId is live (M12 #104): a future section added
 * without a backend MUST first land a deliberate non-live entry
 * (with its own fixture) — until then no placeholder view ships.
 */
export const LIVE_SECTION_IDS: readonly SectionId[] = [
  'integrations',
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

/**
 * Deliberate non-live sections (ADR-044): `sessions` mounts the
 * SessionTerminal placeholder until the sessions API lands.
 */
export const PLACEHOLDER_SECTION_IDS: readonly SectionId[] = ['sessions'];

export function isLiveSection(id: SectionId): boolean {
  return LIVE_SECTION_IDS.includes(id);
}
