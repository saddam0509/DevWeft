// Milestone derivation (learning-retention-and-knowledge task 3.4 CORE,
// DW-022/DW-026; EDU-23; AC-42/AC-31; ADR-022/026/041; design D8): a
// milestone is a derived, read-only view over settled records — a
// *verified checkpoint* primitive with linked evidence, the rubric
// assessment(s) linked to it by criterion, and the contribution
// attribution for that artefact. Derivation creates no evidence and
// raises no rubric level: the linked level is copied verbatim and the
// record carries `raisesLevel: false` with no writable level field, so
// a milestone alone can never move a competency (AC-42). Unverified or
// evidence-free checkpoints derive no milestone at all.
//
// Origin labels (`simulated` / `assisted (<level>)` / `independent`)
// derive only from recorded provenance, never from guessing:
//   - `simulated` when the verified checkpoint evidence references are
//     explicitly simulated (a `simulated:` ref) — synthetic runs are
//     labelled as such and never presented as real independent work;
//   - `unattributed` (honest fallback, not a fourth claim) when the
//     attribution proves AI-generated work with no learner part, or
//     when neither an attempt nor the instance pin records an
//     assistance mode;
//   - otherwise the latest attempt's recorded assistance mode for the
//     primitive (falling back to the instance pin): `independent`
//     labels `independent`, any other settled level labels
//     `assisted (<level>)` — the spec's own scenario shape.
//
// Portfolio reuse is structural, not a second exporter: each milestone
// renders as one settled `PortfolioExportItem` (selected, local,
// redacted by the settled export path) and `milestoneExportManifest`
// reuses the settled field-stable attribution entries. The
// keyboard-only reduced-motion retention flow is fixed here as a
// view-model seam (`retentionFlowView`): the settled focus order
// (save → retrieve → answer variation → export → milestones), a text
// alternative per step, state in words never colour alone, and a
// motion duration that collapses to zero under reduced motion. The
// Web UI and TUI consume this seam; full screens are a separate
// presentation tail.
import { buildExportManifest, toExportManifestEntry } from './attribution.ts';
import type {
  ArtefactAttribution,
  AttributedPart,
  ExportManifest,
} from './attribution.ts';
import { RUBRIC_LEVELS } from './assessment.ts';
import type { RubricLevel } from './assessment.ts';
import { LEARNING_ASSISTANCE_MODES } from './instances.ts';
import type { LearningAssistance } from './instances.ts';
import type { PortfolioExportItem } from './portfolio-export.ts';

/** Milestone origin kinds, closed set (spec contract) plus the honest
 *  `unattributed` fallback for provenance that proves no origin. */
export const MILESTONE_ORIGIN_KINDS = ['simulated', 'assisted', 'independent', 'unattributed'] as const;

export type MilestoneOriginKind = (typeof MILESTONE_ORIGIN_KINDS)[number];

/** The origin of one milestone, derived from provenance only. */
export type MilestoneOrigin =
  | { kind: 'simulated' }
  | { kind: 'assisted'; assistanceLevel: LearningAssistance }
  | { kind: 'independent' }
  | { kind: 'unattributed' };

/** One derived milestone: a read-only view, never a write handle. */
export interface LearningMilestone {
  milestoneId: string;
  /** Evidence-linked name: names the verified checkpoint primitive. */
  name: string;
  /** The checkpoint primitive the milestone rests on (label). */
  checkpointPrimitiveId: string;
  instanceId: string | null;
  /** Every linked evidence ref/hash, checkpoint refs first, de-duplicated. */
  evidenceRefs: string[];
  /** Assessment records linked by criterion, copied verbatim (ids only here). */
  assessmentIds: string[];
  /** The first linked assessment's level verbatim, or null when none link.
   *  Copied, never raised: `raisesLevel` is always false. */
  rubricLevel: string | null;
  /** Always false: derivation raises no level and creates no evidence. */
  raisesLevel: false;
  origin: MilestoneOrigin;
  /** Display label: `simulated`, `assisted (<level>)`, `independent`,
   *  or `origin unattributed`. */
  originLabel: string;
  /** Contribution attribution for the checkpoint artefact, when recorded
   *  (detached copy; the settled manifest entry derives from it). */
  attribution: ArtefactAttribution | null;
  /** Text alternative naming the step and its outcome (design D7). */
  textAlternative: string;
}

/** Minimal structural shapes of the settled records derivation reads.
 *  The Store/instance/assessment shapes satisfy these structurally. */
export interface MilestonePrimitiveInput {
  primitiveId: string;
  kind: string;
  isCheckpoint: boolean;
  isRequired: boolean;
  position: number;
}

export interface MilestoneEvidenceInput {
  instanceId: string;
  primitiveId: string;
  verified: boolean;
  awaitingEvidence: boolean;
  evidenceRefs: readonly string[];
  detail: string | null;
  updatedAt: number;
}

export interface MilestoneAttemptInput {
  id?: number;
  instanceId: string;
  primitiveId: string;
  assistanceMode: string;
  outcome: string;
  evidenceRefs: readonly string[];
  detail: string | null;
  createdAt: number;
}

export interface MilestoneAssessmentInput {
  assessmentId: string;
  competencyId: string;
  criterionId: string;
  level: string;
  evidenceHashes: readonly string[];
}

export interface MilestoneInstanceInput {
  instanceId: string;
  assistanceMode: string;
}

export interface MilestoneDerivationInput {
  /** Instance pin (assistance mode fallback), or null when unknown. */
  instance: MilestoneInstanceInput | null;
  primitives: readonly MilestonePrimitiveInput[];
  evidence: readonly MilestoneEvidenceInput[];
  attempts: readonly MilestoneAttemptInput[];
  assessments: readonly MilestoneAssessmentInput[];
  attributions: readonly ArtefactAttribution[];
}

export interface MilestoneDerivationResult {
  milestones: LearningMilestone[];
}

const ASSISTANCE_SET: ReadonlySet<string> = new Set<string>(LEARNING_ASSISTANCE_MODES);
const RUBRIC_SET: ReadonlySet<string> = new Set<string>(RUBRIC_LEVELS);
const SIMULATED_REF_RE = /^simulated[:/]/i;

function isAssistanceLevel(value: unknown): value is LearningAssistance {
  return typeof value === 'string' && ASSISTANCE_SET.has(value);
}

function originLabel(origin: MilestoneOrigin): string {
  switch (origin.kind) {
    case 'simulated':
      return 'simulated';
    case 'assisted':
      return `assisted (${origin.assistanceLevel})`;
    case 'independent':
      return 'independent';
    case 'unattributed':
      return 'origin unattributed';
  }
}

function copyAttribution(attribution: ArtefactAttribution): ArtefactAttribution {
  const copyPart = (part: AttributedPart): AttributedPart => ({ ...part });
  return Object.freeze({
    artefactId: attribution.artefactId,
    learnerContribution: attribution.learnerContribution,
    learner: Object.freeze(attribution.learner.map(copyPart)) as AttributedPart[],
    aiGenerated: Object.freeze(attribution.aiGenerated.map(copyPart)) as AttributedPart[],
    toolResult: Object.freeze(attribution.toolResult.map(copyPart)) as AttributedPart[],
    unattributed: Object.freeze(attribution.unattributed.map(copyPart)) as AttributedPart[],
  });
}

/**
 * Decide a checkpoint's origin from provenance only:
 * simulated evidence refs win (explicit), then an attribution proving
 * AI-generated work with no learner part stays unattributed (never
 * guessed as independent/assisted), then the latest attempt's recorded
 * mode, then the instance pin. Unknown modes stay unattributed.
 */
function deriveOrigin(
  primitiveId: string,
  checkpointRefs: readonly string[],
  attempts: readonly MilestoneAttemptInput[],
  attributions: readonly ArtefactAttribution[],
  instance: MilestoneInstanceInput | null,
): MilestoneOrigin {
  if (checkpointRefs.some((ref) => SIMULATED_REF_RE.test(ref))) return { kind: 'simulated' };
  const attribution = attributions.find((a) => a.artefactId === primitiveId);
  if (attribution && attribution.aiGenerated.length > 0 && attribution.learner.length === 0) {
    return { kind: 'unattributed' };
  }
  const own = attempts
    .filter((a) => a.primitiveId === primitiveId)
    .sort((a, b) => (a.createdAt - b.createdAt) || ((a.id ?? 0) - (b.id ?? 0)));
  const latest = own[own.length - 1];
  const mode = latest ? latest.assistanceMode : instance?.assistanceMode;
  if (mode === 'independent') return { kind: 'independent' };
  if (isAssistanceLevel(mode)) return { kind: 'assisted', assistanceLevel: mode };
  return { kind: 'unattributed' };
}

/**
 * Derive milestones over verified checkpoint evidence (design D8).
 * Pure: reads the settled records handed in, mutates nothing, writes
 * nothing. A checkpoint derives a milestone only when its evidence row
 * is verified *and* carries at least one evidence ref; assessments
 * link by criterion (`criterionId === primitiveId`) and their hashes
 * join the milestone's evidence list, their level copied verbatim.
 */
export function deriveMilestones(input: MilestoneDerivationInput): MilestoneDerivationResult {
  if (!input || typeof input !== 'object') return { milestones: [] };
  const evidenceByPrimitive = new Map<string, MilestoneEvidenceInput>();
  for (const row of input.evidence ?? []) {
    if (row && typeof row.primitiveId === 'string' && !evidenceByPrimitive.has(row.primitiveId)) {
      evidenceByPrimitive.set(row.primitiveId, row);
    }
  }
  const checkpoints = [...(input.primitives ?? [])]
    .filter((p) => p && p.isCheckpoint === true && typeof p.primitiveId === 'string' && p.primitiveId.trim() !== '')
    .sort((a, b) => (a.position - b.position) || (a.primitiveId < b.primitiveId ? -1 : 1));

  const milestones: LearningMilestone[] = [];
  const seen = new Set<string>();
  for (const primitive of checkpoints) {
    const row = evidenceByPrimitive.get(primitive.primitiveId);
    if (!row || row.verified !== true) continue;
    const checkpointRefs = (row.evidenceRefs ?? []).filter((r) => typeof r === 'string' && r.trim() !== '');
    if (checkpointRefs.length === 0) continue;

    const linked = (input.assessments ?? []).filter(
      (a) => a && a.criterionId === primitive.primitiveId,
    );
    const evidenceRefs: string[] = [];
    for (const ref of [...checkpointRefs, ...linked.flatMap((a) => a.evidenceHashes ?? [])]) {
      if (!evidenceRefs.includes(ref)) evidenceRefs.push(ref);
    }

    const instanceId = input.instance?.instanceId ?? row.instanceId ?? null;
    const milestoneId = `${instanceId ?? 'unassigned'}::${primitive.primitiveId}`;
    if (seen.has(milestoneId)) continue;
    seen.add(milestoneId);

    const origin = deriveOrigin(
      primitive.primitiveId,
      checkpointRefs,
      input.attempts ?? [],
      input.attributions ?? [],
      input.instance ?? null,
    );
    const label = originLabel(origin);
    const rubricLevel = linked.length > 0 ? (linked[0]!.level ?? null) : null;
    const attribution = (input.attributions ?? []).find((a) => a.artefactId === primitive.primitiveId);
    const name = `Checkpoint verified: ${primitive.primitiveId}`;

    milestones.push(Object.freeze({
      milestoneId,
      name,
      checkpointPrimitiveId: primitive.primitiveId,
      instanceId,
      evidenceRefs: Object.freeze([...evidenceRefs]) as string[],
      assessmentIds: Object.freeze(linked.map((a) => a.assessmentId)) as string[],
      rubricLevel,
      raisesLevel: false as const,
      origin: Object.freeze(origin),
      originLabel: label,
      attribution: attribution ? copyAttribution(attribution) : null,
      textAlternative:
        `Milestone ${name}: verified checkpoint ${primitive.primitiveId} with evidence ` +
        `${evidenceRefs.join(', ')}; origin ${label}; rubric level ` +
        `${rubricLevel ?? 'none linked'} (the milestone does not change the level).`,
    }));
  }
  return { milestones };
}

function slugFor(id: string): string {
  const slug = id.replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/^-+|-+$/g, '');
  return slug === '' ? 'milestone' : slug;
}

/**
 * Render one milestone as a settled portfolio export item (design D5
 * of learning-assessment-portfolio via D8 here): the settled exporter
 * redacts/reviews it; this function adds no second export path. The
 * item's level is the copied rubric level when it is a settled rubric
 * level, else null — never a raised level.
 */
export function milestonePortfolioItem(milestone: LearningMilestone): PortfolioExportItem {
  const lines = [
    `# ${milestone.name}`,
    '',
    `Origin: ${milestone.originLabel}`,
    `Checkpoint: ${milestone.checkpointPrimitiveId}`,
    `Rubric level: ${milestone.rubricLevel ?? 'none linked'} (copied from the linked assessment; the milestone does not change it)`,
    '',
    'Linked evidence:',
    ...milestone.evidenceRefs.map((ref) => `- ${ref}`),
  ];
  if (milestone.attribution) {
    lines.push('', 'Contribution attribution:');
    for (const part of milestone.attribution.learner) lines.push(`- learner: ${part.source}`);
    for (const part of milestone.attribution.aiGenerated) lines.push(`- ai-generated: ${part.source}`);
    for (const part of milestone.attribution.toolResult) lines.push(`- tool-result: ${part.source}`);
    for (const part of milestone.attribution.unattributed) lines.push(`- unattributed: ${part.source}`);
  }
  return {
    id: `milestones/${slugFor(milestone.checkpointPrimitiveId)}.md`,
    content: `${lines.join('\n')}\n`,
    level: milestone.rubricLevel !== null && RUBRIC_SET.has(milestone.rubricLevel)
      ? (milestone.rubricLevel as RubricLevel)
      : null,
    attribution: milestone.attribution ? copyAttribution(milestone.attribution) : null,
  };
}

/** The export-manifest attribution section for derived milestones,
 *  reusing the settled field-stable entries (never a second copy rule). */
export function milestoneExportManifest(milestones: readonly LearningMilestone[]): ExportManifest {
  const withAttribution = milestones.filter((m) => m.attribution !== null);
  void toExportManifestEntry;
  return buildExportManifest(withAttribution.map((m) => m.attribution!));
}

/** Plain (non-colour) lines for one or more milestones, for the TUI
 *  plain surface and tests: name, origin label and evidence in words. */
export function milestonePlainLines(milestones: readonly LearningMilestone[]): string[] {
  if (milestones.length === 0) {
    return ['No milestones yet: no verified checkpoint evidence is linked.'];
  }
  const lines: string[] = [];
  for (const m of milestones) {
    lines.push(`Milestone: ${m.name} (${m.milestoneId})`);
    lines.push(`  origin: ${m.originLabel}`);
    lines.push(`  evidence: ${m.evidenceRefs.length > 0 ? m.evidenceRefs.join(', ') : 'none linked'}`);
    lines.push(`  rubric level: ${m.rubricLevel ?? 'none linked'} (milestone does not change the level)`);
  }
  return lines;
}

// ---------------------------------------------------------------------------
// Keyboard-only reduced-motion retention flow (view-model seam, spec
// scenario "Accessibility of retention flows" at the seam level)
// ---------------------------------------------------------------------------

/** The settled retention-flow steps before the milestone surface. */
export const RETENTION_FLOW_STEP_IDS = [
  'save-note',
  'retrieve-note',
  'answer-variation',
  'export-knowledge',
] as const;

export type RetentionFlowStepId = (typeof RETENTION_FLOW_STEP_IDS)[number];

const FLOW_STEP_TEXT: Record<RetentionFlowStepId, { label: string; textAlternative: string }> = {
  'save-note': {
    label: 'Save a knowledge note',
    textAlternative: 'Save a knowledge note: write the lesson text, then confirm it is stored locally with its provenance.',
  },
  'retrieve-note': {
    label: 'Retrieve the note offline',
    textAlternative: 'Retrieve the note offline: search finds the saved entry with its provenance, no network or model call.',
  },
  'answer-variation': {
    label: 'Answer a revision variation',
    textAlternative: 'Answer a revision variation: a new challenge at comparable difficulty; answering records an ordinary attempt.',
  },
  'export-knowledge': {
    label: 'Export knowledge locally',
    textAlternative: 'Export knowledge locally: selected entries only, after review and redaction, written as local files.',
  },
};

export interface RetentionFlowStep {
  stepId: string;
  label: string;
  /** Every step is reachable and operable by keyboard. */
  keyboardReachable: true;
  /** Text alternative naming the step and its outcome (no colour-only state). */
  textAlternative: string;
}

export interface RetentionFlowView {
  reducedMotion: boolean;
  /** 0 under reduced motion (instant); the settled panel duration otherwise. */
  motionDurationMs: number;
  /** Settled focus order: flow steps, then one stop per milestone. */
  focusOrder: string[];
  steps: RetentionFlowStep[];
  /** Live-region announcement text (never moves focus by itself). */
  announce: string;
}

/** Focus ids for the milestone surface, in derivation order. */
export function milestoneFocusOrder(milestones: readonly LearningMilestone[]): string[] {
  return milestones.map((m) => `milestone:${m.milestoneId}`);
}

/**
 * Build the retention-flow view-model both surfaces consume (design
 * D7 by reference): keyboard-reachable steps with text alternatives,
 * milestone stops in focus order, and motion collapsed to instant
 * under reduced motion. Announcing never moves focus.
 */
export function retentionFlowView(
  milestones: readonly LearningMilestone[],
  options: { reducedMotion: boolean },
): RetentionFlowView {
  const steps: RetentionFlowStep[] = RETENTION_FLOW_STEP_IDS.map((stepId) => ({
    stepId,
    label: FLOW_STEP_TEXT[stepId].label,
    keyboardReachable: true,
    textAlternative: FLOW_STEP_TEXT[stepId].textAlternative,
  }));
  for (const m of milestones) {
    steps.push({
      stepId: `milestone:${m.milestoneId}`,
      label: m.name,
      keyboardReachable: true,
      textAlternative: m.textAlternative,
    });
  }
  const origins = milestones.map((m) => `${m.name} — ${m.originLabel}`).join('; ');
  return {
    reducedMotion: options.reducedMotion,
    motionDurationMs: options.reducedMotion ? 0 : 240,
    focusOrder: steps.map((s) => s.stepId),
    steps,
    announce: milestones.length === 0
      ? 'Retention flow ready. No milestones yet: no verified checkpoint evidence is linked.'
      : `Retention flow ready. Milestones: ${origins}.`,
  };
}

/**
 * Move focus along a settled order by keyboard (delta ±1, clamped at
 * both ends — focus never wraps or escapes). Unknown current focus
 * resets to the first stop; an empty order has no stop.
 */
export function nextMilestoneFocus(order: readonly string[], current: string, delta: number): string | null {
  if (order.length === 0) return null;
  const index = order.indexOf(current);
  if (index < 0) return order[0]!;
  const next = Math.min(order.length - 1, Math.max(0, index + Math.trunc(delta)));
  return order[next]!;
}
