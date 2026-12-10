// Learning port (DW-021; ADR-029): other modules import only this file. The
// student preset's layer — explanations gated by `eligible()`, the structure
// view, Git equivalents, checklists and free-first ordering — over injected
// config/knowledge/model seams. Pure of stores and networks (ADR-017/021).

export { createLearning } from './learning.ts';
export type {
  Learning,
  LearningOptions,
  ExplanationModel,
  ExplanationRecord,
  ExplainOutcome,
  ExplainInput,
  StructureView,
  LearningAids,
} from './learning.ts';
export { gitAidsFor, debugChecklistFor } from './aids.ts';
export type { GitAid, GitAction, DebugChecklist, ChecklistStep } from './aids.ts';
export { presentExplanation, presentAids } from './present.ts';
export type { PresentedExplanation, PresentedAids, PresentationSink } from './present.ts';
