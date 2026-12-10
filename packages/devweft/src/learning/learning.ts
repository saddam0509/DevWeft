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
import { presentExplanation, presentAids, type PresentationSink } from './present.ts';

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
  | { status: 'skipped'; reason: 'layer-off' | 'no-diff' | 'no-eligible-model' | 'spend-excluded'; detail: string };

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

export interface Learning {
  explainDiff(input: ExplainInput): Promise<ExplainOutcome>;
  structureView(projectId: string): StructureView;
  aidsFor(projectId: string): LearningAids;
  gitAids(action?: string): GitAid[] | null;
  debugChecklist(checkId: string, outcome: 'failed' | 'passed'): DebugChecklist | null;
  orderedOptions(candidates: readonly Candidate[]): Array<{ provider: string; model: string; label: 'free' | 'paid' | 'unknown-price' }>;
  isOn(): boolean;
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
      return { status: 'skipped', reason: 'no-eligible-model', detail: 'no eligible model is available for explanations' };
    }
    let chosen: Candidate | undefined;
    let sawSpendOnly = false;
    for (const c of input.candidates) {
      const r = eligible(c, ctx);
      if (r.eligible) { chosen = c; break; }
      if (r.reasons.some((x) => x === 'spend-paid' || x === 'spend-unknown')) sawSpendOnly = true;
    }
    if (!chosen) {
      if (ctx.policy.spend === 'free-only' && sawSpendOnly) {
        return { status: 'skipped', reason: 'spend-excluded', detail: 'all candidate models are paid or unknown-price under the free-only spend policy' };
      }
      return { status: 'skipped', reason: 'no-eligible-model', detail: 'no model is eligible under the effective spend policy' };
    }
    const key = `${chosen.provider}/${chosen.model}`;
    const diffText = input.diff ?? '';
    const prompt = `Explain this diff for task ${input.taskId} (${input.diffRef}) in plain language:\n${diffText}`;
    const text = await model.generate({ provider: chosen.provider, model: chosen.model, prompt });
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
    structureView,
    aidsFor,
    gitAids: (action?: string) => (isOn() ? gitAidsFor(action) : null),
    debugChecklist: (checkId: string, outcome: 'failed' | 'passed') =>
      isOn() && outcome === 'failed' ? debugChecklistFor(checkId) : null,
    orderedOptions,
    isOn,
  };
}
