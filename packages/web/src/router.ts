// Hash router (web-premium-shell, WUX-09; ADR-019): pure parse/format
// between `location.hash` and a Route. No router library (owner
// instruction). Navigation is `location.hash = formatRoute(r)`, so the
// browser owns Back, refresh and deep links. The internal view key
// stays the SectionId every view already uses.
import type { SectionId } from './sections.ts';

export type TaskTab = 'overview' | 'changes' | 'activity' | 'evidence';
export const TASK_TABS: readonly TaskTab[] = ['overview', 'changes', 'activity', 'evidence'];

export interface Route {
  section: SectionId;
  /** Project in the URL (`#/p/:project/…`); '' for workspace routes. */
  projectId: string;
  /** Task page (`#/p/:project/tasks/:id/:tab`). */
  taskId?: string;
  taskTab?: TaskTab;
  /** Open Learn mission (`#/learn/:missionId`). */
  missionId?: string;
  /** Live session id (`#/agents/sessions/:id` or `#/p/:project/chat/:session`). */
  sessionId?: string;
  /** Query string values (`?state=&q=` on tasks, `?kind=` on activity). */
  query: Record<string, string>;
}

/** Project-scoped sections: their URL lives under `#/p/:project`. */
const PROJECT_SEGMENTS: Record<string, SectionId> = {
  '': 'dashboard',
  tasks: 'tasks',
  reviews: 'approvals',
  chat: 'idea',
  activity: 'logs',
};

/** Workspace routes: first segment → (second segment → section). */
const WORKSPACE: Record<string, Record<string, SectionId>> = {
  projects: { '': 'projects' },
  agents: { '': 'agents', workers: 'agents', roles: 'roles', sessions: 'sessions' },
  connections: { '': 'providers', providers: 'providers', accounts: 'accounts', models: 'models', keys: 'vault', 'free-router': 'router' },
  knowledge: { '': 'knowledge', search: 'knowledge', skills: 'skills', plugins: 'plugins', recipes: 'recipes' },
  learn: { '': 'learn' },
  activity: { '': 'logs' },
  settings: {
    '': 'settings', general: 'settings', security: 'security', device: 'device',
    'local-models': 'local', integrations: 'integrations', about: 'about',
  },
  setup: { '': 'setup' },
};

function decode(part: string): string {
  try { return decodeURIComponent(part); } catch { return part; }
}

function parseQuery(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  if (text === '') return out;
  for (const [k, v] of new URLSearchParams(text)) if (v !== '') out[k] = v;
  return out;
}

/**
 * Parse a location hash (`#/p/demo/tasks?q=x`). `fallbackProject` is
 * the remembered project for routes that carry none; an unknown route
 * resolves to that project's overview (never an error page).
 */
export function parseRoute(hash: string, fallbackProject = ''): Route {
  const raw = hash.replace(/^#/, '');
  const qAt = raw.indexOf('?');
  const path = qAt >= 0 ? raw.slice(0, qAt) : raw;
  const query = parseQuery(qAt >= 0 ? raw.slice(qAt + 1) : '');
  const parts = path.split('/').filter((p) => p !== '').map(decode);
  const home: Route = { section: 'dashboard', projectId: fallbackProject, query: {} };
  if (parts.length === 0) return home;
  if (parts[0] === 'p') {
    const projectId = parts[1] ?? '';
    if (projectId === '') return home;
    const seg = parts[2] ?? '';
    const section = PROJECT_SEGMENTS[seg];
    if (section === undefined) return { ...home, projectId };
    if (section === 'tasks' && parts[3]) {
      const tab = TASK_TABS.includes(parts[4] as TaskTab) ? (parts[4] as TaskTab) : 'overview';
      return { section, projectId, taskId: parts[3], taskTab: tab, query };
    }
    if (section === 'idea' && parts[3]) return { section, projectId, sessionId: parts[3], query };
    return { section, projectId, query };
  }
  if (parts[0] === 'learn' && parts[1]) return { section: 'learn', projectId: fallbackProject, missionId: parts[1], query };
  const area = WORKSPACE[parts[0] ?? ''];
  const section = area?.[parts[1] ?? ''];
  if (section === undefined) return home;
  if (section === 'sessions' && parts[2]) return { section, projectId: fallbackProject, sessionId: parts[2], query };
  return { section, projectId: fallbackProject, query };
}

/** Workspace URL for each non-project section. */
const SECTION_PATH: Partial<Record<SectionId, string>> = {
  projects: '/projects',
  agents: '/agents',
  roles: '/agents/roles',
  sessions: '/agents/sessions',
  providers: '/connections/providers',
  accounts: '/connections/accounts',
  models: '/connections/models',
  vault: '/connections/keys',
  router: '/connections/free-router',
  knowledge: '/knowledge/search',
  skills: '/knowledge/skills',
  plugins: '/knowledge/plugins',
  recipes: '/knowledge/recipes',
  learn: '/learn',
  settings: '/settings/general',
  security: '/settings/security',
  device: '/settings/device',
  local: '/settings/local-models',
  integrations: '/settings/integrations',
  about: '/settings/about',
  setup: '/setup',
};

const PROJECT_PATH: Partial<Record<SectionId, string>> = {
  dashboard: '',
  tasks: '/tasks',
  approvals: '/reviews',
  idea: '/chat',
  logs: '/activity',
};

function formatQuery(query: Record<string, string> | undefined): string {
  if (!query) return '';
  const entries = Object.entries(query).filter(([, v]) => v !== '' && v !== undefined);
  if (entries.length === 0) return '';
  return `?${new URLSearchParams(entries).toString()}`;
}

/** Format a route as a hash (`#/p/demo/tasks/alpha-05/changes`). */
export function formatRoute(route: Partial<Route> & { section: SectionId }): string {
  const project = route.projectId ?? '';
  const projectBase = PROJECT_PATH[route.section];
  if (projectBase !== undefined) {
    // Project-scoped page without a project: the workspace activity log
    // still has a URL; the others fall back to the overview root.
    if (project === '') return route.section === 'logs' ? `#/activity${formatQuery(route.query)}` : '#/';
    const base = `#/p/${encodeURIComponent(project)}${projectBase}`;
    if (route.section === 'tasks' && route.taskId) {
      return `${base}/${encodeURIComponent(route.taskId)}/${route.taskTab ?? 'overview'}`;
    }
    if (route.section === 'idea' && route.sessionId) return `${base}/${encodeURIComponent(route.sessionId)}`;
    return `${base}${formatQuery(route.query)}`;
  }
  if (route.section === 'sessions' && route.sessionId) return `#${SECTION_PATH.sessions}/${encodeURIComponent(route.sessionId)}`;
  if (route.section === 'learn' && route.missionId) return `#${SECTION_PATH.learn}/${encodeURIComponent(route.missionId)}`;
  return `#${SECTION_PATH[route.section] ?? '/'}${formatQuery(route.query)}`;
}

/** True when two routes render the same page (query ignored). */
export function samePage(a: Route, b: Route): boolean {
  return a.section === b.section && a.projectId === b.projectId && a.taskId === b.taskId
    && a.taskTab === b.taskTab && a.sessionId === b.sessionId && a.missionId === b.missionId;
}
