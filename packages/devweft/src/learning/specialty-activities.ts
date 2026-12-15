// Specialist tracks (learning-career-and-specialist tasks 4.1 + 4.2,
// DW-025/DW-026; EDU-21; OA-33 owner 2026-12-14; R-N19; ADR-013/026/028/041;
// design D4): one reviewed reference activity per approved specialty as
// data over shared packs, and OA-33 tool handling for specialty labs.
//
// 4.1 — Each approved specialty (the brief §8 list as enumerated in the
// change: IoT, robotics, games, networking, GIS, CV, scientific computing,
// data science, blockchain fundamentals, accessibility, media, green
// computing — plus electronics from the brief row) ships at least one
// reviewed reference activity (`lab`/`simulation`/`playground` kinds) built
// on free simulators, synthetic data or disclosed optional hardware, with
// no paid service. Activities are REFERENCE GRAPHS over the settled shared
// pack registry (career-paths, R-Q01 envelope inherited): an activity
// stores pack references (packId + version, optionally narrowed to one
// skill) — never duplicated pack bodies — so two specialties pinning the
// same pack version share one immutable registry record. Candidate
// content without a review record cannot activate (the missing review is
// named) and no simulator runs for it; recording the review activates it
// through the R-Q03 admission path unchanged (this module adds only the
// review-record gate on top). The default path needs no purchased or
// installed third-party tool: a deterministic seeded simulator reading
// stage produces the same run for the same seed, offline. Optional
// hardware is a disclosed string recorded before use. Every activity
// carries the six-stage automation ladder (instruct → simulate → practice
// → assess → feedback → report) at a named level per stage and a shortest
// path ending at report, mirroring the playgrounds-primm / career-rehearsal
// precedents (ADR-041).
//
// 4.2 — Specialty lab tools follow OA-33 exactly through the settled
// `admitOa33Runtime` seam (runtime-admission.ts; one OA-33 grouping, no
// drift): Group A optional packs are admitted for fetch only when a
// selected profile needs them and only after the R-N19 licence gate — a
// clean Essential install fetches nothing, and adjudication decides only
// (the injected fetcher is never invoked here). Group B tools (QEMU,
// containerlab, Mininet, Renode, Godot, OpenTofu) are detect-only: a
// missing tool shows "install X to unlock" and the simulator activity
// stays usable; there is no installer seam, and a detected tool runs only
// on explicit learner action under the settled sandbox floor (shared
// `LabAdmissionLevels`/`SandboxLevel` plumbing; below-floor refusal
// naming L1, no L0 fallback — AC-19). Group C stays sandbox-only for
// intentionally vulnerable variants. Group D hosted references are refused
// by name before any probe, gate or fetch runs; nothing is sent. Rendering
// the catalogue/canvas is pure local data: it fetches and probes nothing.
//
// Node built-ins only; no network in this module. Outcomes are values,
// never throws.
import type { SandboxLevel } from '../sandbox/index.ts';
import {
  createCareerPaths,
  type SharedPackRecord,
} from './career-paths.ts';
import {
  admitOa33Runtime,
  type Oa33RuntimeDeps,
  type Oa33RuntimeOutcome,
} from './runtime-admission.ts';
import type { LabAdmissionLevels } from './primitives-exec.ts';

/** Why an operation refused — closed set, stable for callers. */
export type SpecialtyActivitiesRefusalReason =
  | 'invalid-input'
  | 'unknown-specialty'
  | 'unknown-activity'
  | 'unknown-pack-version'
  | 'unreviewed'
  | 'invalid-automation'
  | 'invalid-shortest-path'
  | 'invalid-review'
  | 'runtime-refused'
  | 'learner-action-required'
  | 'below-sandbox-floor';

/** Outcome of a specialty-activities operation: a value, or a refusal. */
export type SpecialtyActivitiesOutcome<T> =
  | { status: 'ok'; value: T }
  | { status: 'refused'; reason: SpecialtyActivitiesRefusalReason; detail: string };

/** The approved specialty list (brief §8 row EDU-21; tasks.md 4.1 enumeration). */
export const APPROVED_SPECIALTIES: readonly { id: string; title: string }[] = [
  { id: 'iot', title: 'Internet of Things' },
  { id: 'robotics', title: 'Robotics' },
  { id: 'games', title: 'Games' },
  { id: 'networking', title: 'Networking' },
  { id: 'gis', title: 'Geographic information systems' },
  { id: 'cv', title: 'Computer vision' },
  { id: 'scientific-computing', title: 'Scientific computing' },
  { id: 'data-science', title: 'Data science' },
  { id: 'blockchain', title: 'Blockchain fundamentals' },
  { id: 'accessibility', title: 'Accessibility' },
  { id: 'media', title: 'Media' },
  { id: 'green-computing', title: 'Green computing' },
  { id: 'electronics', title: 'Electronics' },
];

/** The automation ladder stages every activity declares (ADR-041). */
export const SPECIALTY_AUTOMATION_STAGES = [
  'instruct',
  'simulate',
  'practice',
  'assess',
  'feedback',
  'report',
] as const;

export type SpecialtyAutomationStage = (typeof SPECIALTY_AUTOMATION_STAGES)[number];

/** Named automation level per stage. */
export const SPECIALTY_AUTOMATION_LEVELS = ['L0', 'L1', 'L2', 'L3'] as const;

export type SpecialtyAutomationLevel = (typeof SPECIALTY_AUTOMATION_LEVELS)[number];

export type SpecialtyAutomation = Record<SpecialtyAutomationStage, SpecialtyAutomationLevel>;

/** One shared-pack reference: identity (+ optional skill narrowing) only. */
export interface SpecialtyPackReference {
  packId: string;
  version: string;
  skillId?: string;
}

/** The review record required before a candidate activity may activate. */
export interface SpecialtyReviewRecord {
  reviewer: string;
  reviewedAt: string;
  evidenceRef: string;
}

/** Input for defining one specialty reference activity (candidate content). */
export interface SpecialtyActivityInput {
  activityId: string;
  specialty: string;
  title: string;
  kind: 'lab' | 'simulation' | 'playground';
  mode: 'simulator' | 'synthetic-data' | 'playground';
  packRefs: readonly SpecialtyPackReference[];
  runtimes: readonly string[];
  optionalHardware: string | null;
  automation: SpecialtyAutomation;
  shortestPath: readonly SpecialtyAutomationStage[];
  review: SpecialtyReviewRecord | null;
}

/** The resolved view of one activity: references plus shared pack records. */
export interface SpecialtyActivity {
  activityId: string;
  specialty: string;
  title: string;
  kind: SpecialtyActivityInput['kind'];
  mode: SpecialtyActivityInput['mode'];
  packRefs: SpecialtyPackReference[];
  runtimes: string[];
  optionalHardware: string | null;
  automation: SpecialtyAutomation;
  shortestPath: SpecialtyAutomationStage[];
  review: SpecialtyReviewRecord | null;
  packs: { packId: string; version: string; digest: string }[];
}

/** One stage reading of a deterministic simulator run (seeded, offline). */
export interface SpecialtySimulationStep {
  stage: SpecialtyAutomationStage;
  reading: number;
}

/** The result of running the free simulator/synthetic path offline. */
export interface SpecialtySimulationRun {
  activityId: string;
  mode: SpecialtyActivityInput['mode'];
  seed: number;
  steps: SpecialtySimulationStep[];
}

/** The result of starting a detected Group B lab tool on learner action. */
export interface SpecialtyLabRun {
  status: 'running';
  activityId: string;
  runtime: string;
  level: SandboxLevel;
  detail: string;
}

/** The specialty-activities port the learning runtime consumes. */
export interface SpecialtyActivities {
  listSpecialties(): SpecialtyActivitiesOutcome<{ id: string; title: string }[]>;
  listActivities(): SpecialtyActivitiesOutcome<SpecialtyActivity[]>;
  defineActivity(input: SpecialtyActivityInput): SpecialtyActivitiesOutcome<SpecialtyActivity>;
  reviewActivity(input: {
    activityId: string;
    reviewer: string;
    reviewedAt: string;
    evidenceRef: string;
  }): SpecialtyActivitiesOutcome<SpecialtyActivity>;
  activateActivity(input: { activityId: string }): SpecialtyActivitiesOutcome<SpecialtyActivity>;
  runSimulator(input: { activityId: string; seed?: number }): SpecialtyActivitiesOutcome<SpecialtySimulationRun>;
  adjudicateLabTools(
    input: {
      activityId: string;
      profileNeedsRuntime?: boolean | undefined;
      intentionallyVulnerable?: boolean | undefined;
    },
    deps: Oa33RuntimeDeps,
  ): Promise<SpecialtyActivitiesOutcome<Oa33RuntimeOutcome[]>>;
  startLabRun(
    input: { activityId: string; runtime: string; learnerInitiated: boolean },
    deps: Oa33RuntimeDeps & { levels?: LabAdmissionLevels | undefined },
  ): Promise<SpecialtyActivitiesOutcome<SpecialtyLabRun>>;
  renderActivityCard(input: {
    activityId: string;
    adjudications?: readonly Oa33RuntimeOutcome[] | undefined;
  }): SpecialtyActivitiesOutcome<string>;
  renderSpecialtyCanvas(): string;
}

const DETAIL_MAX = 2000;
const SANDBOX_LEVELS: readonly SandboxLevel[] = ['L0', 'L1', 'L2'];
const levelRank = (level: SandboxLevel): number => SANDBOX_LEVELS.indexOf(level);

/** Group B runs (and Group C) never go below the settled sandbox floor. */
const SPECIALTY_LAB_FLOOR: SandboxLevel = 'L1';

function ok<T>(value: T): SpecialtyActivitiesOutcome<T> {
  return { status: 'ok', value };
}

function refused<T>(reason: SpecialtyActivitiesRefusalReason, detail: string): SpecialtyActivitiesOutcome<T> {
  return { status: 'refused', reason, detail: truncate(detail) };
}

function truncate(text: string): string {
  return text.length > DETAIL_MAX ? `${text.slice(0, DETAIL_MAX)}…` : text;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function nonEmptyString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() !== '' ? value : null;
}

function packKey(packId: string, version: string): string {
  return `${packId}@${version}`;
}

function validateAutomation(value: unknown): SpecialtyAutomation | null {
  if (!isRecord(value)) return null;
  const keys = Object.keys(value);
  if (keys.length !== SPECIALTY_AUTOMATION_STAGES.length) return null;
  const out = {} as Record<string, SpecialtyAutomationLevel>;
  for (const stage of SPECIALTY_AUTOMATION_STAGES) {
    const level = value[stage];
    if (typeof level !== 'string' || !(SPECIALTY_AUTOMATION_LEVELS as readonly string[]).includes(level)) {
      return null;
    }
    out[stage] = level as SpecialtyAutomationLevel;
  }
  return out as SpecialtyAutomation;
}

function validateShortestPath(value: unknown): SpecialtyAutomationStage[] | null {
  if (!Array.isArray(value) || value.length === 0) return null;
  for (const stage of value) {
    if (typeof stage !== 'string' || !(SPECIALTY_AUTOMATION_STAGES as readonly string[]).includes(stage)) {
      return null;
    }
  }
  if (value[value.length - 1] !== 'report') return null;
  return [...(value as SpecialtyAutomationStage[])];
}

/** Deterministic per-stage reading from (activityId, seed, stage) — offline
 *  simulator data, identical on every host for the same seed. */
function stageReading(activityId: string, seed: number, stage: SpecialtyAutomationStage): number {
  const text = `${activityId}|${seed}|${stage}`;
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return ((hash >>> 0) % 1000) / 100;
}

/** Shared packs every specialty activity may pin by reference. One record
 *  per (packId, version) — specialties referencing the same version share
 *  it; bodies are never duplicated into activities. */
const SHARED_PACKS: readonly SharedPackRecord[] = [
  { packId: 'embedded-basics', version: '1.0.0', digest: 'sha256:embedded-basics-1.0.0', skills: ['sensors', 'signals'] },
  { packId: 'control-basics', version: '1.0.0', digest: 'sha256:control-basics-1.0.0', skills: ['path-planning', 'feedback-loops'] },
  { packId: 'game-loop-basics', version: '1.0.0', digest: 'sha256:game-loop-basics-1.0.0', skills: ['game-loop', 'rendering'] },
  { packId: 'network-topology', version: '1.0.0', digest: 'sha256:network-topology-1.0.0', skills: ['topology', 'routing'] },
  { packId: 'geo-data-basics', version: '1.0.0', digest: 'sha256:geo-data-basics-1.0.0', skills: ['layers', 'projections'] },
  { packId: 'vision-dataset-basics', version: '1.0.0', digest: 'sha256:vision-dataset-basics-1.0.0', skills: ['synthetic-images', 'features'] },
  { packId: 'numeric-methods', version: '1.0.0', digest: 'sha256:numeric-methods-1.0.0', skills: ['integration', 'error'] },
  { packId: 'data-pipelines', version: '1.0.0', digest: 'sha256:data-pipelines-1.0.0', skills: ['cleaning', 'statistics'] },
  { packId: 'ledger-fundamentals', version: '1.0.0', digest: 'sha256:ledger-fundamentals-1.0.0', skills: ['hashing', 'consensus-model'] },
  { packId: 'inclusive-design', version: '1.0.0', digest: 'sha256:inclusive-design-1.0.0', skills: ['screen-readers', 'contrast'] },
  { packId: 'media-pipeline', version: '1.0.0', digest: 'sha256:media-pipeline-1.0.0', skills: ['codecs', 'timelines'] },
  { packId: 'efficiency-metrics', version: '1.0.0', digest: 'sha256:efficiency-metrics-1.0.0', skills: ['energy-measurement', 'budgets'] },
  { packId: 'circuit-simulation', version: '1.0.0', digest: 'sha256:circuit-simulation-1.0.0', skills: ['circuits', 'signals'] },
  { packId: 'testing-fundamentals', version: '1.2.0', digest: 'sha256:testing-fundamentals-1.2.0', skills: ['testing', 'verification'] },
];

const FULL_AUTOMATION: SpecialtyAutomation = {
  instruct: 'L1',
  simulate: 'L1',
  practice: 'L1',
  assess: 'L2',
  feedback: 'L1',
  report: 'L1',
};

const FULL_PATH: readonly SpecialtyAutomationStage[] = [
  'instruct',
  'simulate',
  'practice',
  'assess',
  'feedback',
  'report',
];

interface SeedActivity {
  activityId: string;
  specialty: string;
  title: string;
  kind: SpecialtyActivityInput['kind'];
  mode: SpecialtyActivityInput['mode'];
  packRefs: readonly SpecialtyPackReference[];
  runtimes: readonly string[];
  optionalHardware: string | null;
}

const REVIEWED_SEEDS: readonly SeedActivity[] = [
  {
    activityId: 'iot-sensor-simulation',
    specialty: 'iot',
    title: 'Sensor readings in a free simulator (Renode unlocks the real runtime)',
    kind: 'simulation',
    mode: 'simulator',
    packRefs: [
      { packId: 'embedded-basics', version: '1.0.0' },
      { packId: 'testing-fundamentals', version: '1.2.0' },
    ],
    runtimes: ['renode'],
    optionalHardware: 'Optional real sensor board — disclosed separately; the simulator path needs none.',
  },
  {
    activityId: 'robotics-path-simulation',
    specialty: 'robotics',
    title: 'Path planning against a simulated robot (shared embedded pack)',
    kind: 'simulation',
    mode: 'simulator',
    packRefs: [
      { packId: 'control-basics', version: '1.0.0' },
      { packId: 'embedded-basics', version: '1.0.0' },
    ],
    runtimes: [],
    optionalHardware: null,
  },
  {
    activityId: 'games-loop-playground',
    specialty: 'games',
    title: 'Game loop on the deterministic playground (Godot unlocks the real runtime)',
    kind: 'playground',
    mode: 'playground',
    packRefs: [{ packId: 'game-loop-basics', version: '1.0.0' }],
    runtimes: ['godot'],
    optionalHardware: null,
  },
  {
    activityId: 'networking-topology-simulation',
    specialty: 'networking',
    title: 'Topology and routing on synthetic data (containerlab/Mininet unlock real runtimes)',
    kind: 'simulation',
    mode: 'simulator',
    packRefs: [{ packId: 'network-topology', version: '1.0.0' }],
    runtimes: ['containerlab', 'mininet'],
    optionalHardware: null,
  },
  {
    activityId: 'gis-layer-exploration',
    specialty: 'gis',
    title: 'Map layers over a synthetic dataset',
    kind: 'lab',
    mode: 'synthetic-data',
    packRefs: [{ packId: 'geo-data-basics', version: '1.0.0' }],
    runtimes: [],
    optionalHardware: null,
  },
  {
    activityId: 'cv-synthetic-dataset',
    specialty: 'cv',
    title: 'Features over synthetic images',
    kind: 'lab',
    mode: 'synthetic-data',
    packRefs: [{ packId: 'vision-dataset-basics', version: '1.0.0' }],
    runtimes: [],
    optionalHardware: null,
  },
  {
    activityId: 'scientific-numeric-lab',
    specialty: 'scientific-computing',
    title: 'Numerical integration with error checks',
    kind: 'lab',
    mode: 'simulator',
    packRefs: [{ packId: 'numeric-methods', version: '1.0.0' }],
    runtimes: [],
    optionalHardware: null,
  },
  {
    activityId: 'datascience-synthetic-dataset',
    specialty: 'data-science',
    title: 'Cleaning and statistics over a synthetic dataset (JupyterLite pack on profile need)',
    kind: 'lab',
    mode: 'synthetic-data',
    packRefs: [{ packId: 'data-pipelines', version: '1.0.0' }],
    runtimes: ['jupyterlite'],
    optionalHardware: null,
  },
  {
    activityId: 'blockchain-ledger-simulation',
    specialty: 'blockchain',
    title: 'Hash-chained ledger on a local simulator',
    kind: 'simulation',
    mode: 'simulator',
    packRefs: [{ packId: 'ledger-fundamentals', version: '1.0.0' }],
    runtimes: [],
    optionalHardware: null,
  },
  {
    activityId: 'accessibility-audit-lab',
    specialty: 'accessibility',
    title: 'Audit a page with a screen-reader transcript and contrast checks',
    kind: 'lab',
    mode: 'simulator',
    packRefs: [{ packId: 'inclusive-design', version: '1.0.0' }],
    runtimes: [],
    optionalHardware: null,
  },
  {
    activityId: 'media-pipeline-lab',
    specialty: 'media',
    title: 'Transcode timeline over synthetic clips',
    kind: 'lab',
    mode: 'synthetic-data',
    packRefs: [{ packId: 'media-pipeline', version: '1.0.0' }],
    runtimes: [],
    optionalHardware: null,
  },
  {
    activityId: 'green-computing-budget-lab',
    specialty: 'green-computing',
    title: 'Energy budgets from measured synthetic workloads',
    kind: 'lab',
    mode: 'simulator',
    packRefs: [{ packId: 'efficiency-metrics', version: '1.0.0' }],
    runtimes: [],
    optionalHardware: null,
  },
  {
    activityId: 'electronics-circuit-simulation',
    specialty: 'electronics',
    title: 'Circuit behaviour in a free simulator',
    kind: 'simulation',
    mode: 'simulator',
    packRefs: [{ packId: 'circuit-simulation', version: '1.0.0' }],
    runtimes: [],
    optionalHardware: null,
  },
];

function seedReview(specialty: string): SpecialtyReviewRecord {
  return {
    reviewer: 'specialty-content-board',
    reviewedAt: '2026-12-15',
    evidenceRef: `artefact:review-${specialty}-reference-activity`,
  };
}

/** Create the specialty-activities port over the settled shared-pack
 *  registry (career-paths) and OA-33 admission (runtime-admission). */
export function createSpecialtyActivities(): SpecialtyActivities {
  // The instance seam is deliberately not accepted: this port reads and
  // renders only — activation records no progress and the simulator run is
  // deterministic data, so there is no instance write handle to misuse
  // (the career-paths read-only precedent).
  const registry = createCareerPaths({
    instances: { getInstance: () => ({ status: 'refused' }) as never },
  });
  for (const pack of SHARED_PACKS) {
    const registered = registry.registerPack(pack);
    if (registered.status !== 'ok') throw new Error(`seed pack registration failed: ${registered.detail}`);
  }

  interface StoredActivity extends SpecialtyActivity {}
  const activities = new Map<string, StoredActivity>();

  function resolvedView(stored: StoredActivity): SpecialtyActivity {
    const packs: SpecialtyActivity['packs'] = [];
    const seen = new Set<string>();
    for (const ref of stored.packRefs) {
      const opened = registry.openTopic({ packId: ref.packId, version: ref.version });
      if (opened.status !== 'ok') continue; // validated at define time
      const key = packKey(opened.value.pack.packId, opened.value.pack.version);
      if (!seen.has(key)) {
        seen.add(key);
        packs.push({ ...opened.value.pack });
      }
    }
    return {
      ...stored,
      packRefs: stored.packRefs.map((r) => ({ ...r })),
      runtimes: [...stored.runtimes],
      automation: { ...stored.automation },
      shortestPath: [...stored.shortestPath],
      review: stored.review ? { ...stored.review } : null,
      packs,
    };
  }

  function unreviewedRefusal(activityId: string): SpecialtyActivitiesOutcome<never> {
    return refused(
      'unreviewed',
      `activity "${activityId}" has no review record (missing review); unreviewed specialty content stays unactivated and no simulator runs for it — record a review with reviewer, date and evidence reference first`,
    );
  }

  function seedReviewed(seed: SeedActivity): void {
    activities.set(seed.activityId, {
      activityId: seed.activityId,
      specialty: seed.specialty,
      title: seed.title,
      kind: seed.kind,
      mode: seed.mode,
      packRefs: seed.packRefs.map((r) => ({ ...r })),
      runtimes: [...seed.runtimes],
      optionalHardware: seed.optionalHardware,
      automation: { ...FULL_AUTOMATION },
      shortestPath: [...FULL_PATH],
      review: seedReview(seed.specialty),
      packs: [],
    });
  }
  for (const seed of REVIEWED_SEEDS) seedReviewed(seed);

  function listSpecialties(): SpecialtyActivitiesOutcome<{ id: string; title: string }[]> {
    return ok(APPROVED_SPECIALTIES.map((s) => ({ ...s })));
  }

  function listActivities(): SpecialtyActivitiesOutcome<SpecialtyActivity[]> {
    return ok([...activities.values()].map(resolvedView));
  }

  function defineActivity(input: SpecialtyActivityInput): SpecialtyActivitiesOutcome<SpecialtyActivity> {
    const raw: unknown = input;
    if (!isRecord(raw)) {
      return refused('invalid-input', 'defineActivity needs an activity record');
    }
    const activityId = nonEmptyString(raw['activityId']);
    const specialty = nonEmptyString(raw['specialty']);
    const title = nonEmptyString(raw['title']);
    const kind = raw['kind'];
    const mode = raw['mode'];
    if (!activityId || !specialty || !title || (kind !== 'lab' && kind !== 'simulation' && kind !== 'playground')
      || (mode !== 'simulator' && mode !== 'synthetic-data' && mode !== 'playground')) {
      return refused('invalid-input', 'defineActivity needs an activity id, specialty, title, a lab/simulation/playground kind and a simulator/synthetic-data/playground mode');
    }
    if (!APPROVED_SPECIALTIES.some((s) => s.id === specialty)) {
      return refused('unknown-specialty', `unknown specialty "${truncate(specialty)}" (approved: ${APPROVED_SPECIALTIES.map((s) => s.id).join(', ')})`);
    }
    const packRefsRaw = raw['packRefs'];
    if (!Array.isArray(packRefsRaw) || packRefsRaw.length === 0) {
      return refused('invalid-input', 'defineActivity needs at least one shared-pack reference (references only — never pack bodies)');
    }
    const packRefs: SpecialtyPackReference[] = [];
    for (const ref of packRefsRaw) {
      if (!isRecord(ref)) return refused('invalid-input', 'each pack reference needs a pack id and a version');
      const packId = nonEmptyString(ref['packId']);
      const version = nonEmptyString(ref['version']);
      if (!packId || !version) return refused('invalid-input', 'each pack reference needs a pack id and a version');
      const opened = registry.openTopic({ packId, version });
      if (opened.status !== 'ok') {
        return refused('unknown-pack-version', `activity "${activityId}" references ${packId}@${version}, which the shared registry does not serve; register that exact compatible version first`);
      }
      const skillId = nonEmptyString(ref['skillId']);
      packRefs.push(skillId ? { packId, version, skillId } : { packId, version });
    }
    const automation = validateAutomation(raw['automation']);
    if (!automation) {
      return refused('invalid-automation', `activity "${activityId}" needs an automation level for every stage (${SPECIALTY_AUTOMATION_STAGES.join(', ')}) from ${SPECIALTY_AUTOMATION_LEVELS.join(', ')}`);
    }
    const shortestPath = validateShortestPath(raw['shortestPath']);
    if (!shortestPath) {
      return refused('invalid-shortest-path', `activity "${activityId}" needs a non-empty shortest path over ${SPECIALTY_AUTOMATION_STAGES.join(', ')} ending at report`);
    }
    const runtimesRaw = raw['runtimes'];
    const runtimes = Array.isArray(runtimesRaw)
      ? runtimesRaw.filter((r): r is string => typeof r === 'string' && r.trim() !== '')
      : [];
    const optionalHardwareRaw = raw['optionalHardware'];
    const optionalHardware = typeof optionalHardwareRaw === 'string' && optionalHardwareRaw.trim() !== ''
      ? optionalHardwareRaw
      : null;
    const reviewRaw = raw['review'];
    let review: SpecialtyReviewRecord | null = null;
    if (isRecord(reviewRaw)) {
      const reviewer = nonEmptyString(reviewRaw['reviewer']);
      const reviewedAt = nonEmptyString(reviewRaw['reviewedAt']);
      const evidenceRef = nonEmptyString(reviewRaw['evidenceRef']);
      if (!reviewer || !reviewedAt || !evidenceRef) {
        return refused('invalid-review', 'a review record needs a reviewer, a review date and an evidence reference');
      }
      review = { reviewer, reviewedAt, evidenceRef };
    }
    const stored: StoredActivity = {
      activityId,
      specialty,
      title,
      kind,
      mode,
      packRefs,
      runtimes,
      optionalHardware,
      automation,
      shortestPath,
      review,
      packs: [],
    };
    activities.set(activityId, stored);
    return ok(resolvedView(stored));
  }

  function reviewActivity(input: {
    activityId: string;
    reviewer: string;
    reviewedAt: string;
    evidenceRef: string;
  }): SpecialtyActivitiesOutcome<SpecialtyActivity> {
    const raw: unknown = input;
    if (!isRecord(raw)) return refused('invalid-input', 'reviewActivity needs an activity id and a review record');
    const activityId = nonEmptyString(raw['activityId']);
    const reviewer = nonEmptyString(raw['reviewer']);
    const reviewedAt = nonEmptyString(raw['reviewedAt']);
    const evidenceRef = nonEmptyString(raw['evidenceRef']);
    if (!activityId) return refused('invalid-input', 'reviewActivity needs an activity id');
    const found = activities.get(activityId);
    if (!found) return refused('unknown-activity', `no specialty activity "${activityId}" is defined; nothing was reviewed`);
    if (!reviewer || !reviewedAt || !evidenceRef) {
      return refused('invalid-review', 'a review record needs a reviewer, a review date and an evidence reference');
    }
    found.review = { reviewer, reviewedAt, evidenceRef };
    return ok(resolvedView(found));
  }

  function activateActivity(input: { activityId: string }): SpecialtyActivitiesOutcome<SpecialtyActivity> {
    const raw: unknown = input;
    const activityId = isRecord(raw) ? nonEmptyString(raw['activityId']) : null;
    if (!activityId) return refused('invalid-input', 'activateActivity needs an activity id');
    const found = activities.get(activityId);
    if (!found) return refused('unknown-activity', `no specialty activity "${activityId}" is defined; nothing was activated`);
    if (!found.review) return unreviewedRefusal(activityId);
    return ok(resolvedView(found));
  }

  function runSimulator(input: { activityId: string; seed?: number }): SpecialtyActivitiesOutcome<SpecialtySimulationRun> {
    const raw: unknown = input;
    const activityId = isRecord(raw) ? nonEmptyString(raw['activityId']) : null;
    if (!activityId) return refused('invalid-input', 'runSimulator needs an activity id');
    const found = activities.get(activityId);
    if (!found) return refused('unknown-activity', `no specialty activity "${activityId}" is defined; no simulator runs`);
    if (!found.review) return unreviewedRefusal(activityId);
    const seedRaw = isRecord(raw) ? raw['seed'] : undefined;
    const seed = typeof seedRaw === 'number' && Number.isFinite(seedRaw) ? Math.trunc(seedRaw) : 0;
    return ok({
      activityId,
      mode: found.mode,
      seed,
      steps: SPECIALTY_AUTOMATION_STAGES.map((stage) => ({
        stage,
        reading: stageReading(activityId, seed, stage),
      })),
    });
  }

  async function adjudicateLabTools(
    input: {
      activityId: string;
      profileNeedsRuntime?: boolean | undefined;
      intentionallyVulnerable?: boolean | undefined;
    },
    deps: Oa33RuntimeDeps,
  ): Promise<SpecialtyActivitiesOutcome<Oa33RuntimeOutcome[]>> {
    const raw: unknown = input;
    const activityId = isRecord(raw) ? nonEmptyString(raw['activityId']) : null;
    if (!activityId) return refused('invalid-input', 'adjudicateLabTools needs an activity id');
    const found = activities.get(activityId);
    if (!found) return refused('unknown-activity', `no specialty activity "${activityId}" is defined; no tools were adjudicated`);
    if (!found.review) return unreviewedRefusal(activityId);
    const outcomes: Oa33RuntimeOutcome[] = [];
    for (const runtime of found.runtimes) {
      const outcome = await admitOa33Runtime(
        {
          labId: found.activityId,
          runtime,
          ...(isRecord(raw) && raw['profileNeedsRuntime'] === true
            ? { profileNeedsRuntime: true }
            : {}),
          ...(isRecord(raw) && raw['intentionallyVulnerable'] === true
            ? { intentionallyVulnerable: true }
            : {}),
        },
        deps ?? {},
      );
      if (outcome.status === 'refused') {
        return refused('runtime-refused', outcome.detail);
      }
      outcomes.push(outcome);
    }
    return ok(outcomes);
  }

  async function startLabRun(
    input: { activityId: string; runtime: string; learnerInitiated: boolean },
    deps: Oa33RuntimeDeps & { levels?: LabAdmissionLevels | undefined },
  ): Promise<SpecialtyActivitiesOutcome<SpecialtyLabRun>> {
    const raw: unknown = input;
    const activityId = isRecord(raw) ? nonEmptyString(raw['activityId']) : null;
    const runtime = isRecord(raw) ? nonEmptyString(raw['runtime']) : null;
    if (!activityId || !runtime) {
      return refused('invalid-input', 'startLabRun needs an activity id and a runtime name');
    }
    const found = activities.get(activityId);
    if (!found) return refused('unknown-activity', `no specialty activity "${activityId}" is defined; no tool runs`);
    if (!found.review) return unreviewedRefusal(activityId);
    // A detected tool runs only on explicit learner action — never
    // automatically on activation, rendering or detection.
    if (!isRecord(raw) || raw['learnerInitiated'] !== true) {
      return refused(
        'learner-action-required',
        `starting the "${runtime}" tool for activity "${activityId}" needs the learner's explicit action (start the lab); detection alone never runs a tool, and DevWeft installs nothing`,
      );
    }
    const adjudication = await admitOa33Runtime(
      { labId: activityId, runtime, profileNeedsRuntime: true, intentionallyVulnerable: true },
      deps ?? {},
    );
    if (adjudication.status === 'refused') {
      return refused('runtime-refused', adjudication.detail);
    }
    if (adjudication.status === 'locked') {
      return refused(
        'runtime-refused',
        `${adjudication.unlockHint}: the "${runtime}" tool is not installed; the simulator-based activity stays usable and DevWeft installs nothing`,
      );
    }
    if (adjudication.status === 'not-needed') {
      return refused(
        'runtime-refused',
        `runtime "${runtime}" is an OA-33 Group A optional pack; startLabRun runs detected Group B tools (Group A admission is fetch authorisation only, behind the R-N19 licence gate)`,
      );
    }
    // Group C admission already probed the floor; a Group B run still
    // needs the settled sandbox floor (AC-19) before anything starts.
    if (adjudication.group === 'B') {
      const levels = deps?.levels;
      if (!levels || typeof levels.levels !== 'function') {
        return refused(
          'below-sandbox-floor',
          `the "${runtime}" specialty lab requires sandbox level ${SPECIALTY_LAB_FLOOR}, but no sandbox levels probe is configured — refused naming ${SPECIALTY_LAB_FLOOR}, with no L0 fallback (reduced isolation); nothing starts`,
        );
      }
      let infos;
      try {
        infos = await levels.levels();
      } catch (err) {
        return refused(
          'below-sandbox-floor',
          `the "${runtime}" specialty lab requires sandbox level ${SPECIALTY_LAB_FLOOR}, which could not be probed (${err instanceof Error ? err.message : String(err)}) — refused naming ${SPECIALTY_LAB_FLOOR}, with no L0 fallback; nothing starts`,
        );
      }
      const admitted = Array.isArray(infos)
        ? infos
            .filter((l) => l.available === true && levelRank(l.level) >= levelRank(SPECIALTY_LAB_FLOOR))
            .sort((a, b) => levelRank(a.level) - levelRank(b.level))[0]
        : undefined;
      if (!admitted) {
        return refused(
          'below-sandbox-floor',
          `the "${runtime}" specialty lab requires sandbox level ${SPECIALTY_LAB_FLOOR}, which is unavailable on this host — refused naming ${SPECIALTY_LAB_FLOOR} with no L0 fallback (reduced isolation); nothing starts, and the simulator activity stays usable`,
        );
      }
      return ok({
        status: 'running',
        activityId,
        runtime,
        level: admitted.level,
        detail: `the detected "${runtime}" tool runs for activity "${activityId}" on the learner's explicit action under the sandbox floor at ${admitted.level} (required ${SPECIALTY_LAB_FLOOR}); DevWeft installed and fetched nothing`,
      });
    }
    // Group C: admission already established the floor level.
    return ok({
      status: 'running',
      activityId,
      runtime: adjudication.runtime,
      level: adjudication.level ?? SPECIALTY_LAB_FLOOR,
      detail: `the "${adjudication.runtime}" Group C runtime runs sandbox-only for activity "${activityId}" at ${adjudication.level ?? SPECIALTY_LAB_FLOOR} (required ${adjudication.requiredLevel ?? SPECIALTY_LAB_FLOOR}); nothing is fetched`,
    });
  }

  function adjudicationLine(outcome: Oa33RuntimeOutcome): string {
    if (outcome.status === 'locked') return outcome.unlockHint;
    if (outcome.status === 'detected') return `${outcome.runtime} detected — runs only on learner action`;
    if (outcome.status === 'not-needed') return `${outcome.runtime} (Group A pack, fetched only on profile need)`;
    if (outcome.status === 'admitted') return `${outcome.runtime} admitted (${outcome.group === 'A' ? 'fetch on profile need' : 'sandbox-only'})`;
    return `${outcome.runtime ?? 'runtime'} refused (${outcome.reason})`;
  }

  function activityCard(stored: StoredActivity, adjudications?: readonly Oa33RuntimeOutcome[]): string {
    const lines: string[] = [
      `${stored.activityId} — ${stored.title}`,
      `specialty: ${stored.specialty} | kind: ${stored.kind} | mode: ${stored.mode}`,
      `review: ${stored.review ? `${stored.review.reviewer} (${stored.review.reviewedAt}, ${stored.review.evidenceRef})` : 'missing review — candidate content, not activated'}`,
      `automation: ${SPECIALTY_AUTOMATION_STAGES.map((s) => `${s}=${stored.automation[s]}`).join(', ')}`,
      `shortest path: ${stored.shortestPath.join(' → ')}`,
      `packs (shared references): ${stored.packRefs.map((r) => packKey(r.packId, r.version)).join(', ')}`,
    ];
    if (stored.optionalHardware) lines.push(`optional hardware: ${stored.optionalHardware}`);
    if (stored.runtimes.length > 0) {
      if (adjudications && adjudications.length > 0) {
        lines.push(`tools: ${adjudications.map(adjudicationLine).join('; ')}`);
      } else {
        lines.push(`tools: ${stored.runtimes.join(', ')} — Group B tools are detect-only ("install X to unlock" when missing; detected tools run only on learner action), Group A packs fetch only on profile need behind the licence gate; open the lab to check availability — nothing is fetched or probed by rendering`);
      }
    }
    return lines.join('\n');
  }

  function renderActivityCard(input: {
    activityId: string;
    adjudications?: readonly Oa33RuntimeOutcome[] | undefined;
  }): SpecialtyActivitiesOutcome<string> {
    const raw: unknown = input;
    const activityId = isRecord(raw) ? nonEmptyString(raw['activityId']) : null;
    if (!activityId) return refused('invalid-input', 'renderActivityCard needs an activity id');
    const found = activities.get(activityId);
    if (!found) return refused('unknown-activity', `no specialty activity "${activityId}" is defined; no card renders`);
    const adjudications = isRecord(raw) && Array.isArray(raw['adjudications'])
      ? (raw['adjudications'] as readonly Oa33RuntimeOutcome[])
      : undefined;
    return ok(activityCard(found, adjudications));
  }

  function renderSpecialtyCanvas(): string {
    const lines: string[] = ['Specialty reference activities (reviewed; simulator/synthetic-data paths run offline)'];
    for (const specialty of APPROVED_SPECIALTIES) {
      const forSpecialty = [...activities.values()].filter((a) => a.specialty === specialty.id);
      lines.push(`## ${specialty.title} (${specialty.id})`);
      for (const activity of forSpecialty) {
        lines.push(activityCard(activity));
      }
      if (forSpecialty.length === 0) lines.push('(no reference activity yet)');
    }
    return lines.join('\n');
  }

  return {
    listSpecialties,
    listActivities,
    defineActivity,
    reviewActivity,
    activateActivity,
    runSimulator,
    adjudicateLabTools,
    startLabRun,
    renderActivityCard,
    renderSpecialtyCanvas,
  };
}
