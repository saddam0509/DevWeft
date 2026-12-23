// Web UI learning-path catalogue view model (learning-path-catalogue task 2.1):
// pure projection over GET /v1/learning/paths. Availability stays honest and
// nothing is downloaded; selecting a path is a goal only, and Install copies
// the packs bundled with DevWeft.
import type { MissionCatalogueEntry } from './learn-mission.ts';

export type PathPackAvailability = 'installed' | 'bundled';
export type PathAvailability = 'installed' | 'partial' | 'bundled';

export interface LearningPathPackView {
  packId: string;
  version: string;
  title: string;
  skills: string[];
  skillId?: string;
  availability: PathPackAvailability;
  note: string;
  installedVersion?: string;
  /** Present once the pack is installed: its hands-on mission outline. */
  mission?: MissionCatalogueEntry;
  sharedWith: string[];
}

export interface LearningPathView {
  pathId: string;
  title: string;
  focus: string;
  skills: string[];
  packs: LearningPathPackView[];
  availability: PathAvailability;
  installedCount: number;
  totalPacks: number;
}

export interface LearningPathsView {
  paths: LearningPathView[];
  sharedPacks: Array<{ packId: string; version: string; title: string; paths: string[] }>;
  totals: { paths: number; packs: number; sharedPacks: number; installedPacks: number; bundledPacks: number };
  note: string;
}

const PACK_LABEL: Record<PathPackAvailability, string> = {
  installed: 'Installed',
  bundled: 'Not installed',
};

const PATH_LABEL: Record<PathAvailability, string> = {
  installed: 'Installed',
  partial: 'Partly installed',
  bundled: 'Not installed',
};

export function packAvailabilityLabel(value: PathPackAvailability): string {
  return PACK_LABEL[value] ?? 'Not installed';
}

export function pathAvailabilityLabel(value: PathAvailability): string {
  return PATH_LABEL[value] ?? 'Not installed';
}

/** Parse `GET /v1/learning/goal` (or the POST answer) into the goal path id.
 *  An absent or malformed goal reads null — never an invented selection. */
export function parseLearningGoal(payload: unknown): string | null {
  if (typeof payload !== 'object' || payload === null) return null;
  const goal = (payload as Record<string, unknown>).goal;
  if (goal === null || goal === undefined || typeof goal !== 'object') return null;
  const pathId = (goal as Record<string, unknown>).pathId;
  return typeof pathId === 'string' && pathId !== '' ? pathId : null;
}

function asAvailability(v: unknown): PathPackAvailability {
  return v === 'installed' ? v : 'bundled';
}

function asPathAvailability(v: unknown): PathAvailability {
  return v === 'installed' || v === 'partial' ? v : 'bundled';
}

function strArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((x): x is string => typeof x === 'string') : [];
}

/** The served mission manifest narrowed to what the Learn view renders. */
function asMission(value: unknown): MissionCatalogueEntry | null {
  if (typeof value !== 'object' || value === null) return null;
  const m = value as Record<string, unknown>;
  if (typeof m.id !== 'string' || typeof m.title !== 'string' || !Array.isArray(m.chapters)) return null;
  return {
    id: m.id,
    title: m.title,
    costLine: 'Synthetic data · Zero incremental cost · Local route, no account needed',
    objectives: strArray(m.objectives),
    chapters: m.chapters
      .filter((c): c is Record<string, unknown> => typeof c === 'object' && c !== null)
      .map((c) => ({ id: String(c.id ?? ''), title: String(c.title ?? ''), checks: strArray(c.checks) })),
  };
}

/** `GET /v1/learning/missions`: the installed missions, narrowed like a pack's outline. */
export function parseInstalledMissions(payload: unknown): MissionCatalogueEntry[] {
  const raw = (payload as { missions?: unknown } | null)?.missions;
  return (Array.isArray(raw) ? raw : []).map(asMission).filter((m): m is MissionCatalogueEntry => m !== null);
}

export function buildLearningPathsView(payload: unknown): LearningPathsView {
  const root = (typeof payload === 'object' && payload !== null ? payload : {}) as Record<string, unknown>;
  const rawPaths = Array.isArray(root.paths) ? root.paths : [];
  const paths: LearningPathView[] = rawPaths
    .filter((p): p is Record<string, unknown> => typeof p === 'object' && p !== null)
    .map((p) => {
      const packs: LearningPathPackView[] = (Array.isArray(p.packs) ? p.packs : [])
        .filter((x): x is Record<string, unknown> => typeof x === 'object' && x !== null)
        .map((x) => {
          const row: LearningPathPackView = {
            packId: String(x.packId ?? ''),
            version: String(x.version ?? ''),
            title: String(x.title ?? ''),
            skills: strArray(x.skills),
            availability: asAvailability(x.availability),
            note: String(x.note ?? ''),
            sharedWith: strArray(x.sharedWith),
          };
          if (typeof x.skillId === 'string') row.skillId = x.skillId;
          if (typeof x.installedVersion === 'string') row.installedVersion = x.installedVersion;
          const mission = asMission(x.mission);
          if (mission !== null) row.mission = mission;
          return row;
        });
      return {
        pathId: String(p.pathId ?? ''),
        title: String(p.title ?? ''),
        focus: String(p.focus ?? ''),
        skills: strArray(p.skills),
        packs,
        availability: asPathAvailability(p.availability),
        installedCount: typeof p.installedCount === 'number' ? p.installedCount : packs.filter((x) => x.availability === 'installed').length,
        totalPacks: typeof p.totalPacks === 'number' ? p.totalPacks : packs.length,
      };
    })
    .filter((p) => p.pathId !== '');
  const totalsRaw = (typeof root.totals === 'object' && root.totals !== null ? root.totals : {}) as Record<string, unknown>;
  const num = (v: unknown, fallback: number) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);
  return {
    paths,
    sharedPacks: (Array.isArray(root.sharedPacks) ? root.sharedPacks : [])
      .filter((x): x is Record<string, unknown> => typeof x === 'object' && x !== null)
      .map((x) => ({
        packId: String(x.packId ?? ''),
        version: String(x.version ?? ''),
        title: String(x.title ?? ''),
        paths: strArray(x.paths),
      })),
    totals: {
      paths: num(totalsRaw.paths, paths.length),
      packs: num(totalsRaw.packs, 0),
      sharedPacks: num(totalsRaw.sharedPacks, 0),
      installedPacks: num(totalsRaw.installedPacks, 0),
      bundledPacks: num(totalsRaw.bundledPacks, 0),
    },
    note: typeof root.note === 'string' ? root.note : 'Selecting a path sets a goal only. Bundled packs install from this machine; nothing is downloaded.',
  };
}

/** Packs used by several paths, once each, so cards need not repeat them. */
export function sharedPackRows(paths: readonly LearningPathView[]): LearningPathPackView[] {
  const rows = new Map<string, LearningPathPackView>();
  for (const pack of paths.flatMap((p) => p.packs)) {
    if (pack.sharedWith.length > 0) rows.set(`${pack.packId}@${pack.version}`, pack);
  }
  return [...rows.values()];
}

/** Every path id that uses a shared pack (each row's `sharedWith` omits its own path). */
export function packUsers(paths: readonly LearningPathView[], pack: LearningPathPackView): string[] {
  return paths.filter((p) => p.packs.some((x) => x.packId === pack.packId && x.version === pack.version)).map((p) => p.pathId);
}
