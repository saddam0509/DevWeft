// Learning support (DW-021; VISION principle 11; ADR-021/025/031): the
// student preset's layer — labelled diff explanations gated by `eligible()`
// under the effective spend policy, the structure view from the knowledge
// index, Git command equivalents, debugging checklists, and free-first,
// paid-labelled option ordering. Configuration behaviour, not a parallel
// system: every input is an injected seam (`config`, `knowledge`,
// `explanation`), nothing is stored here, and no task-state transition is ever
// produced — serve stores the labelled record as an event (ADR-017).
import { eligible, priceClass, type Candidate, type EligibilityContext } from '../models/index.ts';
import type { Config } from '../config/index.ts';
import type { KnowledgeIndex } from '../knowledge/index.ts';
import { gitAidsFor, debugChecklistFor, type GitAid, type DebugChecklist } from './aids.ts';
import { presentExplanation, type PresentationSink } from './present.ts';

export { gitAidsFor, debugChecklistFor } from './aids.ts';
export type { GitAid, GitAction, DebugChecklist, ChecklistStep } from './aids.ts';
export { presentExplanation, presentAids } from './present.ts';
export type { PresentedExplanation, PresentedAids, PresentationSink } from './present.ts';

/** One model-calling seam for explanations (ADR-021): serve supplies a real
 * caller; tests supply a stub that records calls. The learning module calls
 * it only for the first candidate `eligible()` approves. */
export interface ExplanationModel {
  generate(input: { provider: string; model: string; prompt: string }): Promise<string>;
}

/** Options: injected ports only — the module opens no store and no index. */
export interface LearningOptions {
  config: Config;
  knowledge: KnowledgeIndex;
  explanation?: ExplanationModel;
  /** Injectable clock (epoch ms); default `Date.now`. */
  now?: () => number;
  /** Minimum context for an explanation model; default 32000. */
  minContext?: number;
}

/** The labelled explanation record (spec contract, verbatim fields). */
export interface ExplanationRecord {
  taskId: string;
  diffRef: string;
  model: string;
  generatedAt: number;
  text: string;
  label: 'generated';
}

export type ExplainOutcome =
  | { status: 'generated'; record: ExplanationRecord }
  // `quota-exhausted` (task 2.4, QA-08): every otherwise-usable candidate is
  // limit-paused, or the chosen provider rejected generation — the AI work
  // pauses at its checkpoint with the labelled scripted fallback; nothing
  // fails open to a paid route and progress is untouched.
  | { status: 'skipped'; reason: 'layer-off' | 'no-diff' | 'no-eligible-model' | 'spend-excluded' | 'quota-exhausted'; detail: string };

export interface ExplainInput {
  taskId: string;
  /** Diff reference (e.g. a checkpoint evidence ref); empty/null = no diff. */
  diffRef: string | null;
  diff?: string;
  candidates: readonly Candidate[];
  presentation?: PresentationSink;
}

export interface StructureView {
  projectId: string;
  state: 'indexed' | 'not-indexed';
  entries: Array<{ path: string; kind: string }>;
}

export interface LearningAids {
  learningOn: boolean;
  structure: StructureView | null;
  git: GitAid[];
  checklistEntryPoint: { id: string; label: string } | null;
}

/** What an action needs in order to run (task 2.4, QA-19). */
export type LearningActionRequires = 'model' | 'network' | 'local';

export interface LearningAction {
  id: string;
  requires: LearningActionRequires;
}

/** One action's availability under the current online/model state. */
export interface LearningActionAvailability {
  id: string;
  available: boolean;
  label: 'available' | 'unavailable: no network' | 'unavailable: no model';
  reason: 'no network' | 'no model' | null;
}

/** Offline/quota availability view (task 2.4, DW-026; QA-08/QA-19). */
export interface LearningAvailabilityView {
  online: boolean;
  actions: LearningActionAvailability[];
}

/**
 * Stakeholder interviews (task 2.1, DW-026; ADR-021/029; design D4): an
 * interview runs only on a model `eligible()` approves under the effective
 * spend policy. With no eligible model (or no model seam configured, the
 * layer off, or the chosen provider rejecting generation) the learner gets
 * the persona's bundled scripted answers instead — labelled exactly
 * `scripted (no free model available)`, with zero provider calls on the
 * fallback path and never a silent retry on an ineligible/paid route.
 */
export const SCRIPTED_INTERVIEW_LABEL = 'scripted (no free model available)' as const;

/** One bundled scripted answer for a stakeholder persona (data only). */
export interface ScriptedAnswer {
  question: string;
  answer: string;
}

export interface InterviewInput {
  /** Stable persona id (e.g. `building-manager`). */
  personaId: string;
  /** Display name used in the model prompt (e.g. `Tomasz Nowak (Manager)`). */
  personaName: string;
  /** Interview topic handed to the model and answered by the script. */
  topic: string;
  /** The persona's scripted topic answers, shown on the fallback path. */
  scriptedAnswers: readonly ScriptedAnswer[];
  candidates: readonly Candidate[];
}

export type InterviewOutcome =
  | { status: 'generated'; personaId: string; model: string; generatedAt: number; text: string; label: 'generated' }
  | { status: 'scripted'; personaId: string; label: typeof SCRIPTED_INTERVIEW_LABEL; answers: ScriptedAnswer[] };

export interface Learning {
  explainDiff(input: ExplainInput): Promise<ExplainOutcome>;
  interview(input: InterviewInput): Promise<InterviewOutcome>;
  structureView(projectId: string): StructureView;
  aidsFor(projectId: string): LearningAids;
  gitAids(action?: string): GitAid[] | null;
  debugChecklist(checkId: string, outcome: 'failed' | 'passed'): DebugChecklist | null;
  orderedOptions(candidates: readonly Candidate[]): Array<{ provider: string; model: string; label: 'free' | 'paid' | 'unknown-price' }>;
  isOn(): boolean;
  /** The config-derived eligibility context `explainDiff` uses (spend policy
   *  included), so `learningAvailability` answers match generation. */
  eligibilityContext(): EligibilityContext;
}

const DEFAULT_MIN_CONTEXT = 32000;

/** Broad terms whose union approximates the indexed structure (search-only
 * port, ADR-025). High-frequency words of code and docs; an empty union is
 * the explicit not-yet-indexed state. */
const STRUCTURE_TERMS = ['the', 'project', 'import', 'export', 'function', 'class', 'const', 'return', 'text', 'a'] as const;

function spendLabel(c: Candidate): string {
  // `priceClass` (ADR-021 catalogue price classes): local access is free even
  // with no price data; missing/partial cost is unknown, never free.
  const p = priceClass(c.entry, c.overlay?.access);
  return p === 'free' ? 'free' : p === 'paid' ? 'paid' : 'unknown-price';
}

/**
 * Offline and quota-exhausted availability (task 2.4, QA-19): which mission
 * actions can run when the network is down or no model is usable. Pure over
 * the injected seams — `online` is supplied by the caller (the module never
 * probes a network itself), and model-backed actions check eligibility
 * through the same `eligible()` gate as `explainDiff`. Offline, nothing
 * egresses: a network or model action reports unavailable with its reason
 * instead of trying, and nothing fails open to a paid route. The report is
 * read-only: it makes no model call, so cached aids, bundled content and
 * local progress stay reachable regardless of the result (QA-08/QA-19).
 */
export function learningAvailability(input: {
  online: boolean;
  learning: Learning;
  /** The module's own eligibility context (config-derived spend policy), so
   *  the availability answer matches what `explainDiff` would do. */
  eligibility: EligibilityContext;
  candidates: readonly Candidate[];
  actions: readonly LearningAction[];
}): LearningAvailabilityView {
  const hasUsableModel =
    input.candidates.length > 0 && input.candidates.some((c) => eligible(c, input.eligibility).eligible);
  const actions: LearningActionAvailability[] = input.actions.map((action) => {
    if (action.requires === 'local') {
      return { id: action.id, available: true, label: 'available', reason: null };
    }
    if (!input.online) {
      return { id: action.id, available: false, label: 'unavailable: no network', reason: 'no network' };
    }
    if (action.requires === 'model' && (!input.learning.isOn() || !hasUsableModel)) {
      return { id: action.id, available: false, label: 'unavailable: no model', reason: 'no model' };
    }
    return { id: action.id, available: true, label: 'available', reason: null };
  });
  return { online: input.online, actions };
}

export function createLearning(options: LearningOptions): Learning {
  const now = options.now ?? Date.now;
  const minContext = options.minContext ?? DEFAULT_MIN_CONTEXT;

  const isOn = (): boolean => options.config.get('learning') === true;

  const eligibilityContext = (): EligibilityContext => {
    const spend = options.config.get('spendPolicy') as 'budget' | 'free-only';
    return {
      role: 'worker',
      minContext,
      now: now(),
      policy: { spend, approvedUnknown: new Set<string>() },
      project: { trainingConsent: false },
    };
  };

  const explainDiff = async (input: ExplainInput): Promise<ExplainOutcome> => {
    if (!isOn()) {
      return { status: 'skipped', reason: 'layer-off', detail: 'the learning layer is off' };
    }
    if (!input.diffRef) {
      return { status: 'skipped', reason: 'no-diff', detail: 'there is no diff to explain' };
    }
    const ctx = eligibilityContext();
    const model = options.explanation;
    if (model === undefined) {
      return { status: 'skipped', reason: 'no-eligible-model', detail: 'no eligible model is available for explanations (scripted fallback applies)' };
    }
    let chosen: Candidate | undefined;
    let sawSpendOnly = false;
    let sawQuotaOnly = true;
    for (const c of input.candidates) {
      const r = eligible(c, ctx);
      if (r.eligible) { chosen = c; break; }
      if (r.reasons.some((x) => x === 'spend-paid' || x === 'spend-unknown')) sawSpendOnly = true;
      // A candidate counts toward "quota only" when its sole ineligibility is
      // the limit pause: it was usable, and its capacity ran out (QA-08).
      if (!(r.reasons.length === 1 && r.reasons[0] === 'limit-paused')) sawQuotaOnly = false;
    }
    if (!chosen) {
      if (input.candidates.length > 0 && sawQuotaOnly) {
        return { status: 'skipped', reason: 'quota-exhausted', detail: 'model quota exhausted (limit paused); this explanation is paused at its checkpoint — scripted fallback applies' };
      }
      if (ctx.policy.spend === 'free-only' && sawSpendOnly) {
        return { status: 'skipped', reason: 'spend-excluded', detail: 'all candidate models are paid or unknown-price under the free-only spend policy' };
      }
      return { status: 'skipped', reason: 'no-eligible-model', detail: 'no model is eligible under the effective spend policy (scripted fallback applies)' };
    }
    const key = `${chosen.provider}/${chosen.model}`;
    const diffText = input.diff ?? '';
    const prompt = `Explain this diff for task ${input.taskId} (${input.diffRef}) in plain language:\n${diffText}`;
    let text: string;
    try {
      text = await model.generate({ provider: chosen.provider, model: chosen.model, prompt });
    } catch (err) {
      // Fail-closed (ADR-021, QA-08): a provider rejection pauses the AI work
      // with the labelled scripted fallback — never a throw to the learner,
      // never a silent retry on another (paid) route.
      const message = err instanceof Error ? err.message : String(err);
      return {
        status: 'skipped',
        reason: 'quota-exhausted',
        detail: `model generation failed (${message}); this explanation is paused at its checkpoint — scripted fallback applies`,
      };
    }
    const record: ExplanationRecord = {
      taskId: input.taskId,
      diffRef: input.diffRef,
      model: key,
      generatedAt: now(),
      text,
      label: 'generated',
    };
    if (input.presentation) {
      presentExplanation(record, input.presentation);
    }
    return { status: 'generated', record };
  };

  const interview = async (input: InterviewInput): Promise<InterviewOutcome> => {
    const scripted = (): InterviewOutcome => ({
      status: 'scripted',
      personaId: input.personaId,
      label: SCRIPTED_INTERVIEW_LABEL,
      answers: input.scriptedAnswers.map((a) => ({ question: a.question, answer: a.answer })),
    });
    // The scripted fallback is bundled content: it serves offline regardless
    // of the learning layer, and the fallback path makes no provider call.
    if (!isOn()) return scripted();
    const model = options.explanation;
    if (model === undefined) return scripted();
    const ctx = eligibilityContext();
    let chosen: Candidate | undefined;
    for (const c of input.candidates) {
      if (eligible(c, ctx).eligible) { chosen = c; break; }
    }
    if (!chosen) return scripted();
    const prompt = `You are ${input.personaName} answering a learner's stakeholder interview question.\nTopic: ${input.topic}\nAnswer in character, briefly and concretely.`;
    let text: string;
    try {
      text = await model.generate({ provider: chosen.provider, model: chosen.model, prompt });
    } catch {
      // Fail-closed (ADR-021): a provider rejection serves the labelled
      // scripted fallback — never a throw, never a retry on another route.
      return scripted();
    }
    return {
      status: 'generated',
      personaId: input.personaId,
      model: `${chosen.provider}/${chosen.model}`,
      generatedAt: now(),
      text,
      label: 'generated',
    };
  };

  const structureView = (projectId: string): StructureView => {
    if (!isOn()) {
      return { projectId, state: 'not-indexed', entries: [] };
    }
    // The port is search-only (ADR-025): union broad-term searches scoped to
    // this project (per-project index files never mix projects). An empty
    // union means the project was never synced — the explicit empty state.
    const byPath = new Map<string, { path: string; kind: string }>();
    for (const term of STRUCTURE_TERMS) {
      for (const h of options.knowledge.search({ projectId, query: term, limit: 100 })) {
        if (!byPath.has(h.path)) byPath.set(h.path, { path: h.path, kind: h.kind });
      }
    }
    const entries = [...byPath.values()].sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
    if (entries.length === 0) {
      return { projectId, state: 'not-indexed', entries: [] };
    }
    return { projectId, state: 'indexed', entries };
  };

  const aidsFor = (projectId: string): LearningAids => {
    if (!isOn()) {
      return { learningOn: false, structure: null, git: [], checklistEntryPoint: null };
    }
    return {
      learningOn: true,
      structure: structureView(projectId),
      git: gitAidsFor(),
      checklistEntryPoint: { id: 'debug-checklist', label: 'Guided debugging checklist' },
    };
  };

  const orderedOptions = (candidates: readonly Candidate[]) => {
    const rank = (l: string): number => (l === 'free' ? 0 : 1);
    const rows = candidates.map((c) => ({
      provider: c.provider,
      model: c.model,
      label: spendLabel(c) as 'free' | 'paid' | 'unknown-price',
    }));
    rows.sort((a, b) => {
      const ra = rank(a.label);
      const rb = rank(b.label);
      if (ra !== rb) return ra - rb;
      if (a.provider !== b.provider) return a.provider < b.provider ? -1 : 1;
      return a.model < b.model ? -1 : a.model > b.model ? 1 : 0;
    });
    return rows;
  };

  return {
    explainDiff,
    interview,
    structureView,
    aidsFor,
    gitAids: (action?: string) => (isOn() ? gitAidsFor(action) : null),
    debugChecklist: (checkId: string, outcome: 'failed' | 'passed') =>
      isOn() && outcome === 'failed' ? debugChecklistFor(checkId) : null,
    orderedOptions,
    isOn,
    eligibilityContext,
  };
}
