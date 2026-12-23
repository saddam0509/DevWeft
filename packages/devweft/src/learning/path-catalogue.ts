// Built-in learning-path catalogue (learning-path-catalogue task 1.1; DW-026,
// DW-025; EDU-21, EDU-26; AC-21; ADR-013). Five named paths compose over
// shared packs and skills through the career-paths reference graph: a path
// never copies a pack body, never grants permissions and never downloads.
// Availability is derived only from whatever is installed locally; a pack
// that ships with DevWeft (packages/devweft/packs/<packId>/) but is not
// installed reads `bundled`, and nothing installs without the person asking.
import type { LearningInstances } from './instances.ts';
import {
  createCareerPaths,
  createMemoryPackRegistry,
  type CareerPathGoalRecord,
  type CareerPaths,
  type PathReference,
  type SharedPackRecord,
} from './career-paths.ts';

/** Pack facts the controller already knows locally (read-only input). */
export interface InstalledPackFact {
  id: string;
  version: string;
  digest?: string;
  state?: string;
}

export type PathPackAvailability = 'installed' | 'bundled';
export type PathAvailability = 'installed' | 'partial' | 'bundled';

interface CataloguePackDefinition extends SharedPackRecord {
  title: string;
  /** Id of the hands-on mission the pack folder ships under `mission/`. */
  missionId: string;
}

/** Shared pack registry entries; every one is bundled with DevWeft. */
export const CATALOGUE_PACKS: readonly CataloguePackDefinition[] = [
  {
    packId: 'pack.local-projects',
    version: '1.0.0',
    digest: 'builtin:pack.local-projects@1.0.0',
    title: 'Local project starter',
    missionId: 'local-projects-001',
    skills: ['git-basics', 'project-setup'],
  },
  {
    packId: 'pack.web-foundations',
    version: '1.0.0',
    digest: 'builtin:pack.web-foundations@1.0.0',
    title: 'Web application foundations',
    missionId: 'web-foundations-001',
    skills: ['html-css', 'javascript', 'web-accessibility'],
  },
  {
    packId: 'pack.data-sql',
    version: '1.0.0',
    digest: 'builtin:pack.data-sql@1.0.0',
    title: 'Data and SQL foundations',
    missionId: 'data-sql-001',
    skills: ['sql-queries', 'schema-design', 'data-quality'],
  },
  {
    packId: 'pack.testing-release',
    version: '1.0.0',
    digest: 'builtin:pack.testing-release@1.0.0',
    title: 'Testing and release basics',
    missionId: 'testing-release-001',
    skills: ['automated-tests', 'backup-restore', 'safe-release'],
  },
  {
    packId: 'pack.security-foundations',
    version: '1.0.0',
    digest: 'builtin:pack.security-foundations@1.0.0',
    title: 'Security foundations',
    missionId: 'security-foundations-001',
    skills: ['authentication', 'roles-and-access', 'safe-file-uploads'],
  },
  {
    packId: 'pack.ai-engineering',
    version: '1.0.0',
    digest: 'builtin:pack.ai-engineering@1.0.0',
    title: 'AI engineering basics',
    missionId: 'ai-engineering-001',
    skills: ['prompt-design', 'mcp-tools', 'model-evaluation'],
  },
];

export const LEARNING_PATHS = [
  {
    pathId: 'web-foundations',
    title: 'Web application foundations',
    focus: 'Build a small local web application with clean structure, data and accessibility.',
    skills: ['html-css', 'javascript', 'web-accessibility', 'project-setup'],
    references: [
      { packId: 'pack.web-foundations', version: '1.0.0' },
      { packId: 'pack.local-projects', version: '1.0.0', skillId: 'project-setup' },
    ],
  },
  {
    pathId: 'data-and-sql',
    title: 'Data and SQL',
    focus: 'Model data, write clear queries and keep data quality visible.',
    skills: ['sql-queries', 'schema-design', 'data-quality', 'project-setup'],
    references: [
      { packId: 'pack.data-sql', version: '1.0.0' },
      { packId: 'pack.local-projects', version: '1.0.0', skillId: 'project-setup' },
    ],
  },
  {
    pathId: 'testing-and-release',
    title: 'Testing and release',
    focus: 'Add automated tests, protect backups and release changes safely.',
    skills: ['automated-tests', 'backup-restore', 'safe-release', 'git-basics'],
    references: [
      { packId: 'pack.testing-release', version: '1.0.0' },
      { packId: 'pack.local-projects', version: '1.0.0', skillId: 'git-basics' },
    ],
  },
  {
    pathId: 'security-foundations',
    title: 'Security foundations',
    focus: 'Learn authentication, roles and safe file handling in isolated labs.',
    skills: ['authentication', 'roles-and-access', 'safe-file-uploads', 'project-setup'],
    references: [
      { packId: 'pack.security-foundations', version: '1.0.0' },
      { packId: 'pack.local-projects', version: '1.0.0', skillId: 'project-setup' },
    ],
  },
  {
    pathId: 'ai-engineering',
    title: 'AI engineering',
    focus: 'Use eligible models, prompts, MCP tools and evaluation with clear limits.',
    skills: ['prompt-design', 'mcp-tools', 'model-evaluation', 'git-basics'],
    references: [
      { packId: 'pack.ai-engineering', version: '1.0.0' },
      { packId: 'pack.local-projects', version: '1.0.0', skillId: 'git-basics' },
    ],
  },
] as const satisfies readonly {
  pathId: string;
  title: string;
  focus: string;
  skills: readonly string[];
  references: readonly PathReference[];
}[];

export interface CataloguePathPack {
  packId: string;
  version: string;
  title: string;
  skills: string[];
  skillId?: string;
  availability: PathPackAvailability;
  note: string;
  missionId: string;
  installedVersion?: string;
  sharedWith: string[];
}

export interface CataloguePath {
  pathId: string;
  title: string;
  focus: string;
  skills: string[];
  packs: CataloguePathPack[];
  availability: PathAvailability;
  installedCount: number;
  totalPacks: number;
  networkDownloads: 0;
}

export interface LearningPathCatalogue {
  paths: CataloguePath[];
  sharedPacks: Array<{ packId: string; version: string; title: string; paths: string[] }>;
  totals: {
    paths: number;
    packs: number;
    sharedPacks: number;
    installedPacks: number;
    bundledPacks: number;
  };
  networkDownloads: 0;
  note: string;
}

function packKey(packId: string, version: string): string {
  return `${packId}@${version}`;
}

function packDefinition(packId: string, version: string): CataloguePackDefinition {
  const found = CATALOGUE_PACKS.find((p) => p.packId === packId && p.version === version);
  if (!found) throw new Error(`catalogue pack ${packKey(packId, version)} is not defined`);
  return found;
}

/** Build the career-paths port with every built-in path defined over the
 *  shared registry. Used by the read-only catalogue and the goal service. */
function createCatalogueCareer(goalRecord?: CareerPathGoalRecord): {
  career: CareerPaths;
  resolved: Map<string, ReturnType<CareerPaths['resolvePath']>>;
} {
  const registry = createMemoryPackRegistry();
  for (const pack of CATALOGUE_PACKS) registry.register({ ...pack });
  const instances = { getInstance: () => { throw new Error('catalogue reads no learning instance'); } } as unknown as Pick<LearningInstances, 'getInstance'>;
  const career = createCareerPaths({
    instances,
    registry,
    ...(goalRecord !== undefined ? { goalRecord } : {}),
  });
  const resolved = new Map<string, ReturnType<CareerPaths['resolvePath']>>();
  for (const path of LEARNING_PATHS) {
    const defined = career.definePath({
      pathId: path.pathId,
      title: path.title,
      references: path.references,
    });
    if (defined.status !== 'ok') throw new Error(`catalogue path ${path.pathId} is invalid: ${defined.detail}`);
    resolved.set(path.pathId, defined);
  }
  return { career, resolved };
}

/** Build the read-only catalogue from locally installed pack facts. Pure:
 *  no store write, no filesystem access, no network. */
export function buildLearningPathCatalogue(
  installed: readonly InstalledPackFact[] = [],
): LearningPathCatalogue {
  const facts = installed.map((p) => ({ id: p.id, version: p.version }));

  // Validate the reference graph through career-paths: every path pins exact
  // registered versions, and two paths pinning the same version share one
  // immutable record (never a copy).
  const { resolved } = createCatalogueCareer();

  const pathsUsingPack = (packId: string, version: string): string[] =>
    LEARNING_PATHS.filter((p) => p.references.some((r) => r.packId === packId && r.version === version)).map(
      (p) => p.pathId,
    );

  const factFor = (packId: string, version: string) =>
    facts.find((f) => f.id === packId && f.version === version);
  const anyVersionOf = (packId: string) =>
    facts.filter((f) => f.id === packId).map((f) => f.version);

  const pathRows: CataloguePath[] = [];
  for (const path of LEARNING_PATHS) {
    const packs: CataloguePathPack[] = path.references.map((ref) => {
      const def = packDefinition(ref.packId, ref.version);
      const sharedWith = pathsUsingPack(ref.packId, ref.version).filter((id) => id !== path.pathId);
      const pinned = factFor(ref.packId, ref.version);
      const otherVersions = anyVersionOf(ref.packId).filter((v) => v !== ref.version);
      const availability: PathPackAvailability = pinned ? 'installed' : 'bundled';
      const note = pinned
        ? 'installed locally; counted once even when several paths pin it'
        : otherVersions.length > 0
          ? `local version ${otherVersions.join(', ')} is installed, but this path pins ${ref.version}; the bundled copy can be installed`
          : 'ships with DevWeft; install copies it from this machine, nothing is downloaded';
      const row: CataloguePathPack = {
        packId: ref.packId,
        version: ref.version,
        title: def.title,
        skills: [...def.skills],
        availability,
        note,
        missionId: def.missionId,
        sharedWith,
      };
      if ('skillId' in ref && ref.skillId !== undefined) row.skillId = ref.skillId;
      if (otherVersions.length > 0) row.installedVersion = otherVersions.join(', ');
      return row;
    });
    // Trust the career-paths resolution for path identity, while each path
    // keeps its own narrowed skill list (a shared pack serves one topic here).
    const graph = resolved.get(path.pathId);
    if (graph === undefined || graph.status !== 'ok') {
      throw new Error(`catalogue path ${path.pathId} did not resolve`);
    }
    const installedCount = packs.filter((p) => p.availability === 'installed').length;
    const availability: PathAvailability =
      installedCount === packs.length && packs.length > 0
        ? 'installed'
        : installedCount > 0
          ? 'partial'
          : 'bundled';
    pathRows.push({
      pathId: path.pathId,
      title: path.title,
      focus: path.focus,
      skills: [...path.skills],
      packs,
      availability,
      installedCount,
      totalPacks: packs.length,
      networkDownloads: 0,
    });
  }

  const sharedPacks = CATALOGUE_PACKS.map((pack) => ({
    packId: pack.packId,
    version: pack.version,
    title: pack.title,
    paths: pathsUsingPack(pack.packId, pack.version),
  })).filter((row) => row.paths.length > 1);

  const uniquePacks = new Map<string, PathPackAvailability>();
  for (const path of pathRows) {
    for (const pack of path.packs) {
      const key = packKey(pack.packId, pack.version);
      const has = factFor(pack.packId, pack.version) !== undefined;
      const status: PathPackAvailability = has ? 'installed' : pack.availability;
      const prev = uniquePacks.get(key);
      if (prev === undefined || (prev !== 'installed' && status === 'installed')) uniquePacks.set(key, status);
    }
  }
  const statuses = [...uniquePacks.values()];
  return {
    paths: pathRows,
    sharedPacks,
    totals: {
      paths: pathRows.length,
      packs: uniquePacks.size,
      sharedPacks: sharedPacks.length,
      installedPacks: statuses.filter((s) => s === 'installed').length,
      bundledPacks: statuses.filter((s) => s === 'bundled').length,
    },
    networkDownloads: 0,
    note: 'Selecting a path sets a goal only. Instances, evidence and progress stay unchanged. Install copies bundled packs; nothing is downloaded.',
  };
}

/** Goal-only selection: returns a new goal and never touches packs or progress. */
export function selectLearningPath(
  catalogue: LearningPathCatalogue,
  pathId: string,
): { ok: true; goal: { pathId: string }; catalogue: LearningPathCatalogue } | { ok: false; reason: 'no-path'; detail: string } {
  if (!catalogue.paths.some((p) => p.pathId === pathId)) {
    return { ok: false, reason: 'no-path', detail: `no learning path "${pathId}" is in the catalogue; the goal was not changed` };
  }
  return { ok: true, goal: { pathId }, catalogue };
}

/** The learner goal record port (goal only; no progress, evidence or packs). */
export type LearningPathGoalStore = CareerPathGoalRecord;

export interface LearningPathServiceOptions {
  /** Local installed-pack facts read on each list call (no network). */
  installed?: () => readonly InstalledPackFact[];
  /** Durable learner-owned goal record; absent keeps the goal in memory. */
  goalRecord?: LearningPathGoalStore;
}

export type LearningPathSetGoalOutcome =
  | { ok: true; goal: { pathId: string } }
  | { ok: false; reason: 'no-path' | 'invalid-input'; detail: string };

/** The controller-owned learning-path service: read-only list plus the
 *  goal-only career-paths selection record. */
export interface LearningPathService {
  list(): LearningPathCatalogue;
  goal(): { pathId: string } | null;
  setGoal(input: { pathId: string }): LearningPathSetGoalOutcome;
}

/** Create the learning-path service over local pack facts and an optional
 *  durable goal record. Selecting a path writes only the goal record. */
export function createLearningPathService(options: LearningPathServiceOptions = {}): LearningPathService {
  const { career } = createCatalogueCareer(options.goalRecord);
  return {
    list: () => buildLearningPathCatalogue(options.installed !== undefined ? options.installed() : []),
    goal: () => {
      const outcome = career.getGoal();
      return outcome.status === 'ok' ? outcome.value : null;
    },
    setGoal: (input) => {
      const outcome = career.setGoal(input);
      if (outcome.status === 'refused') {
        return {
          ok: false,
          reason: outcome.reason === 'invalid-input' ? 'invalid-input' : 'no-path',
          detail: outcome.detail,
        };
      }
      return { ok: true, goal: outcome.value };
    },
  };
}
