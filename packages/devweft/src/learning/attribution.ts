// Contribution attribution per artefact (learning-assessment-portfolio task
// 2.3, DW-026/DW-023; ADR-026/022; design D4): every assessed artefact keeps
// three disjoint origin sets apart — learner-authored work, AI-generated work
// and tool results — from task and evidence provenance records, never from
// filename heuristics. A purely AI-authored artefact the learner never edited
// attributes with learner contribution `none`; a part whose provenance is
// missing or conflicting stays `unattributed` and is never guessed as learner
// work. The assessment view and the portfolio export manifest both carry the
// same three sets verbatim (design D4/D5): the manifest copy is a detached,
// field-stable projection, so later mutation of either side cannot rewrite
// the other.

/** The three attribution kinds, closed set (spec contract). */
export const CONTRIBUTION_KINDS = ['learner', 'ai-generated', 'tool-result'] as const;

export type ContributionKind = (typeof CONTRIBUTION_KINDS)[number];

/** Honest fallback kind for provenance that proves no origin. */
export type AttributionKind = ContributionKind | 'unattributed';

/** The learner's overall contribution to one artefact. `none` is proven by AI
 *  or tool provenance with no learner part; `unknown` means the provenance on
 *  record does not prove either way — never upgraded to learner work. */
export type LearnerContribution = 'some' | 'none' | 'unknown';

/**
 * One provenance record for a part of an artefact: a task/evidence row's
 * worth of facts. Exactly one origin signal decides its kind (see
 * `attributePart`); `source` is the human-readable provenance label shown in
 * the assessment view. Fields are read-only facts about who/what produced the
 * part — the artefact's own name is deliberately never an input.
 */
export interface ProvenancePart {
  /** Provenance label shown with the part, e.g. `learner commit abc123`. */
  source: string;
  /** Task/evidence actor that produced the part, when recorded. */
  actor?: string | null;
  /** Task that produced the part, when recorded (AI worker tasks link here). */
  taskId?: string | null;
  /** Role of that task (`worker`/`architect`/`reviewer`), when recorded. */
  taskRole?: string | null;
  /** Tool that produced the part (test runner, checker, …), when recorded. */
  tool?: string | null;
  /** Evidence engine that produced the part, when recorded. */
  engine?: string | null;
  /** Model that generated the part, when recorded. */
  modelId?: string | null;
  /** Evidence-store hash the part relies on, when recorded. */
  evidenceHash?: string | null;
}

/** One attributed part of an artefact, with the provenance it rests on. */
export interface AttributedPart {
  kind: AttributionKind;
  /** The provenance label the part carries out of `ProvenancePart.source`. */
  source: string;
  actor: string | null;
  taskId: string | null;
  taskRole: string | null;
  tool: string | null;
  engine: string | null;
  modelId: string | null;
  evidenceHash: string | null;
}

/** The contribution attribution for one assessed artefact (design D4). */
export interface ArtefactAttribution {
  artefactId: string;
  learnerContribution: LearnerContribution;
  learner: AttributedPart[];
  aiGenerated: AttributedPart[];
  toolResult: AttributedPart[];
  unattributed: AttributedPart[];
}

/** Input for `attributeArtefacts`: an artefact id plus its provenance parts. */
export interface ArtefactProvenanceInput {
  artefactId: string;
  parts: readonly ProvenancePart[];
}

/** The assessment view model's attribution rows: sources only, kinds kept
 *  separate so a summary can never merge them into one "work done" claim. */
export interface AssessmentAttributionRow {
  artefactId: string;
  learnerContribution: LearnerContribution;
  learner: string[];
  aiGenerated: string[];
  toolResult: string[];
  unattributed: string[];
}

export interface AssessmentAttributionView {
  attributions: AssessmentAttributionRow[];
}

/** One portfolio-manifest attribution entry: the detached, field-stable copy
 *  of an `ArtefactAttribution` (same fields, same order, every run). */
export interface ExportManifestAttribution {
  artefactId: string;
  learnerContribution: LearnerContribution;
  learner: AttributedPart[];
  aiGenerated: AttributedPart[];
  toolResult: AttributedPart[];
  unattributed: AttributedPart[];
}

export interface ExportManifest {
  attributions: ExportManifestAttribution[];
}

/** Actors that name the learner in existing provenance (mentor labels,
 *  conversation `actorLabel`: owner steering is the learner's own input). */
const LEARNER_ACTORS: ReadonlySet<string> = new Set(['learner', 'owner']);

/** System actors that record/store but do not author an artefact part: the
 *  evidence store records with `actor: owner ?? 'controller'` and the
 *  scheduler/controller write lifecycle events — neither proves authorship. */
const SYSTEM_ACTORS: ReadonlySet<string> = new Set(['controller', 'scheduler']);

function blank(part: ProvenancePart, kind: AttributionKind): AttributedPart {
  return Object.freeze({
    kind,
    source: part.source,
    actor: part.actor ?? null,
    taskId: part.taskId ?? null,
    taskRole: part.taskRole ?? null,
    tool: part.tool ?? null,
    engine: part.engine ?? null,
    modelId: part.modelId ?? null,
    evidenceHash: part.evidenceHash ?? null,
  });
}

/**
 * Decide one part's kind from its provenance signals. Conflicting signals
 * (e.g. a learner actor together with a model id) stay `unattributed` — an
 * honest unknown beats a guess, and guesses are never learner work.
 */
function attributePart(part: ProvenancePart): AttributedPart {
  const actor = (part.actor ?? '').trim().toLowerCase();
  const learnerActor = LEARNER_ACTORS.has(actor);
  const systemActor = SYSTEM_ACTORS.has(actor);
  // A worker-role task is the AI implementer even when the recording actor
  // was the controller (evidence recorded during a worker attempt); a bare
  // task id under a system recorder proves only that it was recorded.
  const aiSignal = Boolean(part.modelId?.trim()) || (Boolean(part.taskId?.trim()) && part.taskRole === 'worker');
  const toolSignal = Boolean(part.tool?.trim()) || Boolean(part.engine?.trim());

  if (learnerActor && (aiSignal || toolSignal)) return blank(part, 'unattributed');
  if (learnerActor) return blank(part, 'learner');
  // A worker-role task produced this part even when the recording actor was
  // the controller (evidence recorded during a worker attempt): task
  // provenance, not the recorder, decides — AI-generated, learner `none`.
  if (aiSignal && toolSignal) return blank(part, 'unattributed');
  if (aiSignal) return blank(part, 'ai-generated');
  // Generic task linkage without a worker role: still a task/attempt product,
  // and worker tasks are the AI implementers here — but link it only when the
  // actor is not a system recorder; system-recorded task rows prove nothing
  // about authorship on their own.
  if (!systemActor && Boolean(part.taskId?.trim())) return blank(part, 'ai-generated');
  if (toolSignal) return blank(part, 'tool-result');
  return blank(part, 'unattributed');
}

/**
 * Attribute one artefact from its provenance parts. The artefact id is a
 * label only — its name never influences the result.
 */
export function attributeArtefact(artefactId: string, parts: readonly ProvenancePart[]): ArtefactAttribution {
  if (!artefactId || !artefactId.trim()) throw new Error('attributeArtefact: artefactId is required');
  const learner: AttributedPart[] = [];
  const aiGenerated: AttributedPart[] = [];
  const toolResult: AttributedPart[] = [];
  const unattributed: AttributedPart[] = [];
  for (const part of parts) {
    const attributed = attributePart(part);
    if (attributed.kind === 'learner') learner.push(attributed);
    else if (attributed.kind === 'ai-generated') aiGenerated.push(attributed);
    else if (attributed.kind === 'tool-result') toolResult.push(attributed);
    else unattributed.push(attributed);
  }
  const learnerContribution: LearnerContribution =
    learner.length > 0 ? 'some' : aiGenerated.length > 0 || toolResult.length > 0 ? 'none' : 'unknown';
  return Object.freeze({
    artefactId,
    learnerContribution,
    learner: Object.freeze(learner) as AttributedPart[],
    aiGenerated: Object.freeze(aiGenerated) as AttributedPart[],
    toolResult: Object.freeze(toolResult) as AttributedPart[],
    unattributed: Object.freeze(unattributed) as AttributedPart[],
  });
}

/** Attribute several artefacts, in input order. */
export function attributeArtefacts(inputs: readonly ArtefactProvenanceInput[]): ArtefactAttribution[] {
  return inputs.map((input) => attributeArtefact(input.artefactId, input.parts));
}

/** The assessment view model: per-artefact source lists, kinds never merged. */
export function assessmentAttributionView(attributions: readonly ArtefactAttribution[]): AssessmentAttributionView {
  return {
    attributions: attributions.map((attribution) => ({
      artefactId: attribution.artefactId,
      learnerContribution: attribution.learnerContribution,
      learner: attribution.learner.map((part) => part.source),
      aiGenerated: attribution.aiGenerated.map((part) => part.source),
      toolResult: attribution.toolResult.map((part) => part.source),
      unattributed: attribution.unattributed.map((part) => part.source),
    })),
  };
}

function copyPart(part: AttributedPart): AttributedPart {
  return {
    kind: part.kind,
    source: part.source,
    actor: part.actor,
    taskId: part.taskId,
    taskRole: part.taskRole,
    tool: part.tool,
    engine: part.engine,
    modelId: part.modelId,
    evidenceHash: part.evidenceHash,
  };
}

/**
 * The portfolio-manifest copy of an attribution: identical fields in
 * identical order on every call, deep-copied so the manifest and the
 * assessment record can never rewrite each other (design D4).
 */
export function toExportManifestEntry(attribution: ArtefactAttribution): ExportManifestAttribution {
  return {
    artefactId: attribution.artefactId,
    learnerContribution: attribution.learnerContribution,
    learner: attribution.learner.map(copyPart),
    aiGenerated: attribution.aiGenerated.map(copyPart),
    toolResult: attribution.toolResult.map(copyPart),
    unattributed: attribution.unattributed.map(copyPart),
  };
}

/** Build the export manifest's attribution section from assessment records. */
export function buildExportManifest(attributions: readonly ArtefactAttribution[]): ExportManifest {
  return { attributions: attributions.map(toExportManifestEntry) };
}
