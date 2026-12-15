// Learn area view-model (learning-paths task 5.1, DW-026; ADR-041
// amendment 1, ADR-017/021/028): pure helpers over the settled
// mission-progress seam (`/v1/learning/projects/:projectId/missions/
// :missionId/...`, task 1.4). This module fetches nothing and invents
// nothing: chapter states come from the server snapshot verbatim
// (unknown values render as-is), progress counts count only what the
// snapshot carries, and the interview / mentor / import seams — which
// have no HTTP route yet — are named honestly as not connected rather
// than dressed up with fake buttons. The API client in api.ts owns the
// calls; this file owns the wording.

import type { FailureState } from './failure.ts';
import type { ApiResult } from './api.ts';

/** One chapter's settled progress, as the progress route returns it. */
export interface MissionChapterProgressView {
  chapterId: string;
  /** Closed server set: not-started | in-progress | needs-revision |
   *  blocked | verified | completed. Kept a string so unknown values
   *  render verbatim, never guessed into a state. */
  state: string;
  evidence: string[];
  /** Latest fail-closed detail (check failure / revision source). */
  detail: string | null;
}

/** The `{snapshot}` body `GET .../progress` returns (task 1.4). */
export interface MissionProgressSnapshotView {
  enrolment: {
    projectId: string;
    missionId: string;
    /** Pinned pack version at enrolment; never silently moves. */
    missionVersion: string;
    completionPath: string;
    decisions: Record<string, string>;
  };
  chapters: MissionChapterProgressView[];
  /** First chapter (pack order) not yet verified/completed, or null. */
  nextChapterId: string | null;
}

/** One chapter of the catalogue entry the Learn view lists. */
export interface MissionCatalogueChapter {
  id: string;
  title: string;
  checks: string[];
}

/**
 * The flagship catalogue entry (spec scenario "Flagship listed first").
 * The web client holds no pack loader and there is no mission-list
 * route, so the Learn view lists this one known pack by id; the server
 * stays the authority — an id it has not loaded answers 404 and the
 * view says so, never a fabricated chapter list. Chapter titles/checks
 * here are the catalogue display copy from learning-paths design D3;
 * progress state itself only ever comes from the server snapshot.
 */
export interface MissionCatalogueEntry {
  id: string;
  title: string;
  /** Honest cost line: synthetic data, zero incremental spend. */
  costLine: string;
  objectives: string[];
  chapters: MissionCatalogueChapter[];
}

export const FLAGSHIP_MISSION: MissionCatalogueEntry = {
  id: 'apartment-maintenance-001',
  title: 'A Better Place to Live',
  costLine: 'Synthetic data · Zero incremental cost · Local route, no account needed',
  objectives: [
    'Discover the maintenance problems in a simulated group chat',
    'Plan a role-based maintenance workflow with explicit exclusions',
    'Specify, design and build a local-first maintenance app',
    'Test roles, costs and failures, then prove a backup restore',
  ],
  chapters: [
    { id: 'problem-discovery', title: 'Problem discovery', checks: ['learner-confirms'] },
    { id: 'research', title: 'R&D', checks: ['learner-confirms'] },
    { id: 'product-planning', title: 'Product planning', checks: ['file-exists'] },
    { id: 'specification', title: 'Specification', checks: ['openspec-valid'] },
    { id: 'design', title: 'Design', checks: ['file-exists'] },
    { id: 'architecture-and-resources', title: 'Architecture and resources', checks: ['file-exists'] },
    { id: 'git-and-implementation', title: 'Git and implementation', checks: ['git-has-commit'] },
    { id: 'test-and-secure', title: 'Test and secure', checks: ['tests-pass'] },
    { id: 'run-or-deploy', title: 'Run or deploy', checks: ['file-exists'] },
    { id: 'operate', title: 'Operate', checks: ['learner-confirms'] },
  ],
};

/** Chapter-state words (design D2 closed set); unknown values verbatim. */
const CHAPTER_STATE_LABELS: Record<string, string> = {
  'not-started': 'Not started',
  'in-progress': 'In progress',
  'needs-revision': 'Needs revision',
  blocked: 'Blocked',
  verified: 'Verified',
  completed: 'Completed',
};

export function chapterStateLabel(state: string): string {
  return CHAPTER_STATE_LABELS[state] ?? state;
}

/** Chapter verbs the settled routes accept (task 1.4), per state. */
export type MissionChapterAction = 'start' | 'verify' | 'block' | 'complete' | 'reopen';

const CHAPTER_ACTIONS: Record<string, readonly MissionChapterAction[]> = {
  'not-started': ['start'],
  blocked: ['start'],
  'needs-revision': ['start'],
  'in-progress': ['verify', 'block'],
  verified: ['complete', 'reopen'],
  completed: ['reopen'],
};

/**
 * The verbs offered for one chapter state (mirrors the progress state
 * machine in progress.ts). The server re-checks every transition and
 * its refusal renders verbatim — these buttons only shape the offer.
 */
export function chapterActions(state: string): MissionChapterAction[] {
  return [...(CHAPTER_ACTIONS[state] ?? [])];
}

export const CHAPTER_ACTION_LABELS: Record<MissionChapterAction, string> = {
  start: 'Start',
  verify: 'Verify checks',
  block: 'Block',
  complete: 'Complete',
  reopen: 'Reopen',
};

export interface MissionProgressSummary {
  totalChapters: number;
  completedCount: number;
  verifiedCount: number;
  /** verified + completed — the chapters whose checks have passed. */
  doneCount: number;
  nextChapterId: string | null;
  missionVersion: string;
  completionPath: string;
}

/** Counts over the server snapshot only — invents no progress. */
export function missionProgressSummary(snapshot: MissionProgressSnapshotView): MissionProgressSummary {
  let completedCount = 0;
  let verifiedCount = 0;
  for (const chapter of snapshot.chapters) {
    if (chapter.state === 'completed') completedCount += 1;
    else if (chapter.state === 'verified') verifiedCount += 1;
  }
  return {
    totalChapters: snapshot.chapters.length,
    completedCount,
    verifiedCount,
    doneCount: completedCount + verifiedCount,
    nextChapterId: snapshot.nextChapterId,
    missionVersion: snapshot.enrolment.missionVersion,
    completionPath: snapshot.enrolment.completionPath,
  };
}

/** Title of the next chapter from the catalogue, or null when unknown/done. */
export function nextChapterTitle(
  chapters: readonly MissionCatalogueChapter[],
  nextChapterId: string | null,
): string | null {
  if (nextChapterId === null) return null;
  return chapters.find((c) => c.id === nextChapterId)?.title ?? null;
}

/**
 * What the progress read answered, classified for display:
 * - enrolled: a real snapshot (render its states verbatim);
 * - not-enrolled: the server's 404 "no enrolment" for this project +
 *   mission (an honest empty state — offers enrol, invents nothing);
 * - unavailable: 501 (seam unwired), 503 (seam failing), a generic 404
 *   (unknown mission/project), or unreachable — message verbatim.
 */
export type MissionOutcome =
  | { kind: 'enrolled'; snapshot: MissionProgressSnapshotView }
  | { kind: 'not-enrolled' }
  | { kind: 'unavailable'; message: string };

const NO_ENROLMENT_RE = /no enrolment/i;

/** One derived milestone as the Learn view displays it (task 3.4 CORE,
 *  EDU-23; design D8): a read-only view over verified checkpoint
 *  evidence — the server derivation is authoritative; this shape only
 *  carries its words into the view. State is always in words, never
 *  colour alone, and the level (when linked) is copied verbatim. */
export interface MissionMilestoneView {
  milestoneId: string;
  /** Evidence-linked milestone name (names the checkpoint primitive). */
  name: string;
  /** Linked evidence refs/hashes, verbatim. */
  evidenceRefs: string[];
  /** `simulated` | `assisted (<level>)` | `independent` |
   *  `origin unattributed` — derived from recorded provenance only. */
  originLabel: string;
  /** Linked rubric level verbatim, or null when none links. A milestone
   *  never raises it from this surface. */
  rubricLevel: string | null;
  /** Text alternative for the milestone step (design D7). */
  textAlternative: string;
}

/** The keyboard-only retention-flow focus order (task 3.4 seam):
 *  save → retrieve → answer variation → export → one stop per
 *  milestone, in derivation order. `tabIndex` is always 0 (every stop
 *  keyboard-reachable); reduced motion collapses animation to instant
 *  via `motionDurationMs: 0` for the TUI/Web consumers of this seam. */
export interface RetentionFlowViewModel {
  steps: readonly { stepId: string; label: string; textAlternative: string }[];
  focusOrder: readonly string[];
  reducedMotion: boolean;
  motionDurationMs: number;
  announce: string;
}

/**
 * The settled retention-flow view-model (task 3.4 CORE): every step
 * keyboard-reachable in one focus order, each with a text alternative,
 * state in words never colour alone, and a live-region announcement
 * that never moves focus by itself (design D7). Reduced motion makes
 * the flow instant (`motionDurationMs: 0`); full screens consuming
 * this seam are a separate presentation tail.
 */
export function retentionFlowViewModel(
  milestones: readonly MissionMilestoneView[],
  reducedMotion: boolean,
): RetentionFlowViewModel {
  const steps: { stepId: string; label: string; textAlternative: string }[] = [
    {
      stepId: 'save-note',
      label: 'Save a knowledge note',
      textAlternative: 'Save a knowledge note: write the lesson text, then confirm it is stored locally with its provenance.',
    },
    {
      stepId: 'retrieve-note',
      label: 'Retrieve the note offline',
      textAlternative: 'Retrieve the note offline: search finds the saved entry with its provenance, no network or model call.',
    },
    {
      stepId: 'answer-variation',
      label: 'Answer a revision variation',
      textAlternative: 'Answer a revision variation: a new challenge at comparable difficulty; answering records an ordinary attempt.',
    },
    {
      stepId: 'export-knowledge',
      label: 'Export knowledge locally',
      textAlternative: 'Export knowledge locally: selected entries only, after review and redaction, written as local files.',
    },
  ];
  for (const m of milestones) {
    steps.push({
      stepId: `milestone:${m.milestoneId}`,
      label: m.name,
      textAlternative: m.textAlternative,
    });
  }
  const origins = milestones.map((m) => `${m.name} — ${m.originLabel}`).join('; ');
  return {
    steps,
    focusOrder: steps.map((s) => s.stepId),
    reducedMotion,
    motionDurationMs: reducedMotion ? 0 : 240,
    announce: milestones.length === 0
      ? 'Retention flow ready. No milestones yet: no verified checkpoint evidence is linked.'
      : `Retention flow ready. Milestones: ${origins}.`,
  };
}

/** Move focus along the settled order by keyboard (clamped, never
 *  wraps); unknown current focus resets to the first stop. */
export function nextFlowFocus(order: readonly string[], current: string, delta: number): string | null {
  if (order.length === 0) return null;
  const index = order.indexOf(current);
  if (index < 0) return order[0]!;
  const next = Math.min(order.length - 1, Math.max(0, index + Math.trunc(delta)));
  return order[next]!;
}

/**
 * Playground surface presentation (learning-playgrounds tasks 5.1/5.2,
 * DW-026/DW-021; EDU-03; AC-23/AC-20; ADR-026/041): the Web mirror of the
 * canonical `playgroundSurfaceView` seam in the learning package — the
 * same authored text equivalents, settled keyboard focus order, closed
 * key map, seeded/fallback labelling and reduced-motion collapse. The
 * web client holds no simulation loader, so the caller supplies the
 * authored shape (id, seed, per-step text equivalents); this module
 * derives only presentation and invents no playground state.
 */
export type MissionPlaygroundAction = 'step' | 'predict' | 'modify' | 'reset' | 'observe';

/** Display labels for the closed five-action loop, in words. */
export const PLAYGROUND_ACTION_LABELS: Record<MissionPlaygroundAction, string> = {
  step: 'Step',
  predict: 'Predict',
  modify: 'Modify',
  reset: 'Reset',
  observe: 'Observe',
};

/** The closed keyboard map: one stable key per action (task 5.1). */
export const PLAYGROUND_ACTION_KEYS: readonly { key: string; action: MissionPlaygroundAction }[] = [
  { key: 's', action: 'step' },
  { key: 'p', action: 'predict' },
  { key: 'm', action: 'modify' },
  { key: 'r', action: 'reset' },
  { key: 'o', action: 'observe' },
];

const PLAYGROUND_ACTION_BY_KEY: ReadonlyMap<string, MissionPlaygroundAction> = new Map(
  PLAYGROUND_ACTION_KEYS.map((e) => [e.key, e.action] as const),
);

/** The action a key press invokes, or null when the key is unmapped. */
export function playgroundActionForKey(key: string): MissionPlaygroundAction | null {
  if (typeof key !== 'string' || key.length !== 1) return null;
  return PLAYGROUND_ACTION_BY_KEY.get(key.toLowerCase()) ?? null;
}

/** One authored step as the Web surface displays it (text equivalent only;
 *  the server/instance seam stays the authority for state). */
export interface MissionPlaygroundStepView {
  id: string;
  textEquivalent: string;
}

/** The authored playground shape the Learn area presents (tasks 5.1/5.2). */
export interface MissionPlaygroundView {
  playgroundId: string;
  domainProfile: string;
  seed: number;
  initialTextEquivalent: string;
  steps: MissionPlaygroundStepView[];
}

export interface PlaygroundSurfaceStepView {
  stepId: string;
  label: string;
  textEquivalent: string;
  /** State in words (pattern/label, never colour alone). */
  stateLabel: string;
}

export interface PlaygroundSurfaceViewModel {
  playgroundId: string;
  domainProfile: string;
  seed: number;
  seededLabel: string;
  fallbackLabel: string | null;
  reducedMotion: boolean;
  motionDurationMs: number;
  focusOrder: string[];
  steps: PlaygroundSurfaceStepView[];
  currentStepId: string;
  currentTextEquivalent: string;
  stateLabel: string;
  announce: string;
  announceStepId: string;
}

function playgroundStateWords(index: number, totalSteps: number, stepId: string): string {
  if (index === 0) return 'Seeded initial state';
  if (index >= totalSteps) return `End of authored steps — ${stepId}`;
  return `Authored step ${index} of ${totalSteps} — ${stepId}`;
}

/**
 * The settled playground surface view-model (tasks 5.1/5.2): every visual
 * step focusable in one order, each labelled with its authored text
 * equivalent, state in words never colour alone, a live-region
 * announcement that never moves focus, motion collapsed to instant under
 * reduced motion, and seeded/fallback labelling naming the live seed and
 * any missing browser runtime. stepIndex clamps into the authored table.
 */
export function playgroundSurfaceViewModel(
  playground: MissionPlaygroundView,
  stepIndex: number,
  reducedMotion: boolean,
  fallbackRuntime?: string | null,
): PlaygroundSurfaceViewModel {
  const total = playground.steps.length;
  const index = !Number.isSafeInteger(stepIndex) || stepIndex < 0
    ? 0
    : Math.min(stepIndex, total);
  const steps: PlaygroundSurfaceStepView[] = [
    {
      stepId: 'initial',
      label: 'Initial (seeded)',
      textEquivalent: playground.initialTextEquivalent,
      stateLabel: playgroundStateWords(0, total, 'initial'),
    },
  ];
  playground.steps.forEach((step, i) => {
    steps.push({
      stepId: `step:${step.id}`,
      label: step.id,
      textEquivalent: step.textEquivalent,
      stateLabel: playgroundStateWords(i + 1, total, step.id),
    });
  });
  const current = steps[index]!;
  const seededLabel = `Seeded state (seed ${playground.seed}) — deterministic, replays identically`;
  const fallback = fallbackRuntime !== undefined && fallbackRuntime !== null && fallbackRuntime.trim() !== ''
    ? `Browser runtime "${fallbackRuntime}" unavailable — showing the deterministic text alternative for the same exercise`
    : null;
  const announce = `Playground currently at ${current.stepId}. ${current.textEquivalent} ${fallback ?? seededLabel}${fallback !== null ? '' : '.'}`;
  return {
    playgroundId: playground.playgroundId,
    domainProfile: playground.domainProfile,
    seed: playground.seed,
    seededLabel,
    fallbackLabel: fallback,
    reducedMotion,
    motionDurationMs: reducedMotion ? 0 : 240,
    focusOrder: steps.map((s) => s.stepId),
    steps,
    currentStepId: current.stepId,
    currentTextEquivalent: current.textEquivalent,
    stateLabel: `${current.stateLabel}. ${current.textEquivalent}`,
    announce,
    announceStepId: current.stepId,
  };
}

/**
 * Move focus along the settled playground order by keyboard (clamped,
 * never wraps); unknown current focus resets to the first stop; an empty
 * order has no stop. Selection only — navigating advances nothing.
 */
export function nextPlaygroundFocus(order: readonly string[], current: string, delta: number): string | null {
  if (order.length === 0) return null;
  const index = order.indexOf(current);
  if (index < 0) return order[0]!;
  const next = Math.min(order.length - 1, Math.max(0, index + Math.trunc(delta)));
  return order[next]!;
}

/**
 * Debug/Failure lab surface presentation (learning-debug-and-failure-labs
 * task 5.2, DW-026; EDU-05/EDU-08; AC-19/AC-24/AC-26; ADR-041): the Web
 * mirror of the canonical debug-surface seam in the learning package —
 * the same seeded/simulated provenance labelling, snapshot reset state,
 * recovery state, settled keyboard focus order and reduced-motion
 * collapse, rendered inside the existing Learn/mission surface (no new
 * route family). The web client holds no lab loader, so the caller
 * supplies the settled record shape; this module derives only
 * presentation and invents no lab state. Labels come from provenance
 * values only: a forged record label never renders. Viewing advances
 * nothing.
 */

/** Standing provenance label for every debug-lab surface. */
export const DEBUG_LAB_SURFACE_LABEL = 'seeded defect (simulated)' as const;

/** Standing provenance label for every failure-lab surface. */
export const FAILURE_LAB_SURFACE_LABEL = 'simulated fault (Failure Academy)' as const;

/** One settled debug-lab record as the Learn area presents it (task 5.2). */
export interface MissionDebugLabView {
  instanceId: string;
  defectId: string;
  /** Closed step set; unknown values render verbatim, never guessed. */
  step: string;
  snapshotSha256: string;
  verified: boolean;
  isolatedRootCause?: string | null;
  regression?: { testId: string; failedBefore: boolean; passedAfter: boolean } | null;
  missingEvidence: string[];
  /** Self-declared label if a caller carries one — never rendered. */
  label?: string;
}

/** One settled failure-lab record as the Learn area presents it (task 5.2). */
export interface MissionFailureLabView {
  instanceId: string;
  family: string;
  /** Closed status set; unknown values render verbatim, never guessed. */
  status: string;
  snapshotSha256: string;
  verified: boolean;
  recovery?: { kind: string; check: string } | null;
  leak?: { patternKind: string; file: string; line: number; rotationRecordId?: string | null } | null;
  missingEvidence: string[];
  /** Self-declared label if a caller carries one — never rendered. */
  label?: string;
}

export interface DebugLabSurfaceStepView {
  stepId: string;
  label: string;
  textEquivalent: string;
  keyboardReachable: boolean;
  stateLabel: string;
}

export interface FailureLabSurfaceStopView {
  stopId: string;
  label: string;
  textEquivalent: string;
  keyboardReachable: boolean;
  stateLabel: string;
}

export interface DebugLabSurfaceViewModel {
  instanceId: string;
  defectId: string;
  label: typeof DEBUG_LAB_SURFACE_LABEL;
  seededLabel: string;
  reducedMotion: boolean;
  motionDurationMs: number;
  focusOrder: string[];
  steps: DebugLabSurfaceStepView[];
  currentStepId: string;
  stateLabel: string;
  reset: { available: boolean; label: string; scope: string };
  recovery: { verified: boolean; label: string; missingEvidence: string[] };
  announce: string;
  announceStepId: string;
}

export interface FailureLabSurfaceViewModel {
  instanceId: string;
  family: string;
  label: typeof FAILURE_LAB_SURFACE_LABEL;
  simulatedLabel: string;
  reducedMotion: boolean;
  motionDurationMs: number;
  focusOrder: string[];
  stops: FailureLabSurfaceStopView[];
  currentStatusId: string;
  stateLabel: string;
  reset: { available: boolean; label: string; scope: string };
  recovery: { verified: boolean; label: string; missingEvidence: string[] };
  announce: string;
  announceStepId: string;
}

const DEBUG_SURFACE_STEP_LABELS: Record<string, string> = {
  seeded: 'Seeded',
  investigating: 'Investigating',
  reproduced: 'Reproduced',
  isolated: 'Isolated',
  fixed: 'Fixed',
  'regression-verified': 'Regression verified',
};

const DEBUG_SURFACE_STEPS = Object.keys(DEBUG_SURFACE_STEP_LABELS);

const FAIL_SURFACE_STATUS_LABELS: Record<string, string> = {
  seeded: 'Seeded — fault not yet injected',
  injected: 'Fault injected — recovery still to run',
  recovered: 'Recovered — verification still to run',
  verified: 'Verified',
};

const FAIL_SURFACE_STATUSES = Object.keys(FAIL_SURFACE_STATUS_LABELS);

const LAB_RESET_SCOPE =
  'Reset restores the lab copy only — the lab snapshot copy is restored; the real project, other instances and shared evidence are untouched';

function debugSurfaceStateWords(idx: number, currentIdx: number, label: string): string {
  if (idx === currentIdx) return `${label} (current)`;
  if (idx < currentIdx) return `${label} (recorded)`;
  return `${label} (not yet recorded)`;
}

function failSurfaceStateWords(idx: number, currentIdx: number, label: string): string {
  if (idx === currentIdx) return `${label} (current)`;
  if (idx < currentIdx) return `${label} (recorded)`;
  return `${label} (not yet reached)`;
}

function debugLineFor(step: string, lab: MissionDebugLabView): string {
  const defect = lab.defectId || 'defect';
  switch (step) {
    case 'seeded':
      return `the defect "${defect}" is seeded in the disposable lab copy (snapshot ${lab.snapshotSha256 || 'unknown'}), labelled ${DEBUG_LAB_SURFACE_LABEL}`;
    case 'investigating':
      return 'the learner examines the lab logs and records what was found';
    case 'reproduced':
      return lab.regression?.failedBefore
        ? `the failure reproduced: regression test "${lab.regression.testId}" recorded failed on the seeded code`
        : 'the failure is reproduced against the seeded code';
    case 'isolated':
      return lab.isolatedRootCause
        ? `the learner stated the root cause: ${lab.isolatedRootCause}`
        : 'the learner states the isolated root cause in the lab copy';
    case 'fixed':
      return 'the fix is applied in the disposable lab copy only; the real project is untouched';
    case 'regression-verified':
      return lab.regression?.passedAfter
        ? `regression test "${lab.regression.testId}" recorded passed after the fix — failure-before, pass-after completes the lab`
        : 'the regression test passes after the fix (a pass first seen only after the fix never completes the lab alone)';
    default:
      return `step ${step} as recorded`;
  }
}

function failLineFor(status: string, lab: MissionFailureLabView): string {
  switch (status) {
    case 'seeded':
      return `the "${lab.family}" lab is seeded in the disposable copy, labelled ${FAILURE_LAB_SURFACE_LABEL}; nothing is injected yet`;
    case 'injected':
      return 'the labelled fault was injected into the disposable lab copy only, at a safe checkpoint';
    case 'recovered':
      return 'recovery was performed in the lab copy; verification has not yet run — a claim never substitutes for it';
    case 'verified':
      return lab.recovery
        ? `recovery verified (${lab.recovery.kind}): ${lab.recovery.check}`
        : 'recovery verified by the per-family check against the pinned snapshot';
    default:
      return `status ${status} as recorded`;
  }
}

/**
 * The settled debug-lab surface view-model (task 5.2): every evidence-order
 * step a keyboard stop with its text equivalent, state in words, the
 * seeded label from provenance, snapshot reset scope, and recovery
 * state — verified only on the failed-before/passed-after record.
 */
export function debugLabSurfaceViewModel(
  lab: MissionDebugLabView,
  reducedMotion: boolean,
): DebugLabSurfaceViewModel {
  const current = DEBUG_SURFACE_STEPS.includes(lab.step) ? lab.step : String(lab.step ?? 'seeded');
  const currentIdx = Math.max(0, DEBUG_SURFACE_STEPS.indexOf(current));
  const verified = lab.verified === true;
  const missingEvidence = verified ? [] : [...(lab.missingEvidence ?? [])];
  const steps: DebugLabSurfaceStepView[] = DEBUG_SURFACE_STEPS.map((step, i) => {
    const label = DEBUG_SURFACE_STEP_LABELS[step]!;
    return {
      stepId: `step:${step}`,
      label,
      textEquivalent: `Debug Lab step ${label}: ${debugLineFor(step, lab)}`,
      keyboardReachable: true,
      stateLabel: debugSurfaceStateWords(i, currentIdx, label),
    };
  });
  const seededLabel =
    `${DEBUG_LAB_SURFACE_LABEL} — defect "${lab.defectId || 'defect'}" in a disposable lab copy; ` +
    `snapshot ${lab.snapshotSha256 || 'unknown'} is the reset point (clean Essential state, nothing fetched)`;
  const rootCause = typeof lab.isolatedRootCause === 'string' ? lab.isolatedRootCause.trim() : '';
  const announce = [
    `Debug Lab ${lab.instanceId || 'instance'} currently at step:${current} (${DEBUG_SURFACE_STEP_LABELS[current] ?? current}). ${DEBUG_LAB_SURFACE_LABEL}.`,
    rootCause !== '' ? `root cause isolated: ${rootCause}.` : 'Root cause not yet isolated.',
    verified
      ? 'Regression verified: the test failed on the seeded code and passed after the fix.'
      : `Not verified — missing evidence: ${missingEvidence.join(', ') || 'verification'}.`,
    LAB_RESET_SCOPE + '.',
  ].join(' ');
  return {
    instanceId: lab.instanceId || 'instance',
    defectId: lab.defectId || 'defect',
    label: DEBUG_LAB_SURFACE_LABEL,
    seededLabel,
    reducedMotion: reducedMotion === true,
    motionDurationMs: reducedMotion === true ? 0 : 240,
    focusOrder: steps.map((s) => s.stepId),
    steps,
    currentStepId: `step:${current}`,
    stateLabel: DEBUG_SURFACE_STEP_LABELS[current] ?? current,
    reset: { available: true, label: 'Reset lab snapshot', scope: LAB_RESET_SCOPE },
    recovery: {
      verified,
      label: verified
        ? 'Verified — regression test failed on the seeded code and passed after the fix'
        : 'Not verified — a fix alone never verifies; the failed-before/passed-after regression order decides',
      missingEvidence,
    },
    announce,
    announceStepId: `step:${current}`,
  };
}

/**
 * The settled failure-lab surface view-model (task 5.2): the simulated
 * label from provenance, seeded → injected → recovered → verified stops
 * as keyboard stops, snapshot reset scope, and recovery state — a
 * claimed recovery reads not verified; only recorded verification
 * verifies.
 */
export function failureLabSurfaceViewModel(
  lab: MissionFailureLabView,
  reducedMotion: boolean,
): FailureLabSurfaceViewModel {
  const current = FAIL_SURFACE_STATUSES.includes(lab.status) ? lab.status : String(lab.status ?? 'seeded');
  const currentIdx = Math.max(0, FAIL_SURFACE_STATUSES.indexOf(current));
  const verified = lab.verified === true && lab.status === 'verified';
  const missingEvidence = verified ? [] : [...(lab.missingEvidence ?? [])];
  const stops: FailureLabSurfaceStopView[] = FAIL_SURFACE_STATUSES.map((status, i) => {
    const label = FAIL_SURFACE_STATUS_LABELS[status]!;
    return {
      stopId: `status:${status}`,
      label,
      textEquivalent: `Failure Academy ${label}: ${failLineFor(status, lab)}`,
      keyboardReachable: true,
      stateLabel: failSurfaceStateWords(i, currentIdx, label),
    };
  });
  const simulatedLabel =
    `${FAILURE_LAB_SURFACE_LABEL} — family "${lab.family || 'fault'}" in a disposable lab copy; ` +
    `snapshot ${lab.snapshotSha256 || 'unknown'} is the reset point; no real data, vault, backups or providers are touched`;
  const recovery = {
    verified,
    label: verified
      ? `Verified recovery (${lab.recovery?.kind ?? 'recorded'}) — ${lab.recovery?.check ?? 'verification recorded'}`
      : 'Not verified — a claimed recovery never verifies; the per-family verification check decides',
    missingEvidence,
  };
  const leakNote = lab.leak
    ? ` Leak at ${lab.leak.file}:${lab.leak.line} (pattern ${lab.leak.patternKind}); the value is never shown.`
    : '';
  const announce = [
    `Failure Academy ${lab.instanceId || 'instance'} (${lab.family || 'fault'}) currently at status:${current} (${FAIL_SURFACE_STATUS_LABELS[current] ?? current}). ${FAILURE_LAB_SURFACE_LABEL}.`,
    verified
      ? `Recovery verified (${lab.recovery?.kind ?? 'recorded'}): ${lab.recovery?.check ?? 'verification recorded'}.`
      : `Not verified — missing evidence: ${missingEvidence.join(', ') || 'recovery verification'}.`,
    LAB_RESET_SCOPE + '.',
    leakNote,
  ].join(' ');
  return {
    instanceId: lab.instanceId || 'instance',
    family: lab.family || 'fault',
    label: FAILURE_LAB_SURFACE_LABEL,
    simulatedLabel,
    reducedMotion: reducedMotion === true,
    motionDurationMs: reducedMotion === true ? 0 : 240,
    focusOrder: stops.map((s) => s.stopId),
    stops,
    currentStatusId: `status:${current}`,
    stateLabel: FAIL_SURFACE_STATUS_LABELS[current] ?? current,
    reset: { available: true, label: 'Reset lab snapshot', scope: LAB_RESET_SCOPE },
    recovery,
    announce: announce.trim(),
    announceStepId: `status:${current}`,
  };
}

/**
 * Move focus along a lab surface order by keyboard (clamped, never
 * wraps); unknown current focus resets to the first stop. Selection
 * only — navigating advances nothing.
 */
export function nextDebugSurfaceFocus(order: readonly string[], current: string, delta: number): string | null {
  if (order.length === 0) return null;
  const index = order.indexOf(current);
  if (index < 0) return order[0]!;
  const next = Math.min(order.length - 1, Math.max(0, index + Math.trunc(delta)));
  return order[next]!;
}

export function classifyMissionOutcome(
  result: ApiResult<MissionProgressSnapshotView>,
  _context: string,
): MissionOutcome {
  if (result.ok) return { kind: 'enrolled', snapshot: result.value };
  const failure: FailureState = result.failure;
  if (failure.kind === 'error' && NO_ENROLMENT_RE.test(failure.message)) {
    return { kind: 'not-enrolled' };
  }
  return { kind: 'unavailable', message: failure.message };
}

/** One registered-check result, as the verify route returns it. */
export interface MissionCheckResultView {
  check: string;
  passed: boolean;
  reason: string | null;
  detail: string;
}

/** The verify route's outcome for one chapter (task 1.4). */
export interface MissionVerifyOutcomeView {
  chapterId: string;
  passed: boolean;
  results: MissionCheckResultView[];
}

/** The chapter a mutation answered with (`{chapter}` bodies). */
export interface MissionChapterOutcomeView {
  chapter: MissionChapterProgressView;
}

/**
 * The settled seams with no HTTP route yet (tasks 2.1–2.3 shipped as
 * library ports only). The Learn view names each one as not connected
 * instead of offering a button that pretends to work.
 */
export const UNWIRED_SEAM_NOTES: readonly { id: string; label: string; note: string }[] = [
  {
    id: 'interviews',
    label: 'Stakeholder interviews',
    note: 'Interviews are not connected to the web yet — no interview route is wired, so nothing is sent to a model from here.',
  },
  {
    id: 'mentor',
    label: 'Mentor hints',
    note: 'Mentor hints are not connected to the web yet — hints stay in the terminal surface for now.',
  },
  {
    id: 'imports',
    label: 'Research imports',
    note: 'Research imports are not connected to the web yet — imported notes stay local and untrusted, and are never sent to a model from here.',
  },
];
