// Web UI learning-path catalogue view model (learning-path-catalogue task 2.1):
// pure projection over GET /v1/learning/paths. Availability stays honest and
// nothing is downloaded; selecting a path is a goal only.
export type PathPackAvailability = 'installed' | 'missing-local' | 'planned';
export type PathAvailability = 'installed' | 'partial' | 'planned' | 'missing-local';

export interface LearningPathPackView {
  packId: string;
  version: string;
  title: string;
  skills: string[];
  skillId?: string;
  availability: PathPackAvailability;
  note: string;
  installedVersion?: string;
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
  totals: { paths: number; packs: number; sharedPacks: number; installedPacks: number; plannedPacks: number; missingPacks: number };
  note: string;
}

const PACK_LABEL: Record<PathPackAvailability, string> = {
  installed: 'Installed',
  'missing-local': 'Missing locally',
  planned: 'Planned',
};

const PATH_LABEL: Record<PathAvailability, string> = {
  installed: 'Installed',
  partial: 'Partly installed',
  'missing-local': 'Missing locally',
  planned: 'Planned',
};

export function packAvailabilityLabel(value: PathPackAvailability): string {
  return PACK_LABEL[value] ?? 'Missing locally';
}

export function pathAvailabilityLabel(value: PathAvailability): string {
  return PATH_LABEL[value] ?? 'Missing locally';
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
  return v === 'installed' || v === 'planned' ? v : 'missing-local';
}

function asPathAvailability(v: unknown): PathAvailability {
  return v === 'installed' || v === 'partial' || v === 'planned' ? v : 'missing-local';
}

function strArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((x): x is string => typeof x === 'string') : [];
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
      plannedPacks: num(totalsRaw.plannedPacks, 0),
      missingPacks: num(totalsRaw.missingPacks, 0),
    },
    note: typeof root.note === 'string' ? root.note : 'Selecting a path sets a goal only. No pack is downloaded.',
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
