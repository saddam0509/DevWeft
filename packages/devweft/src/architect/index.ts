// Architect tiers port (architect-tiers change): provider stop detection,
// task-weight routing over model ladders, and architect failover planning.
// Pure and deterministic; other modules import only this file.
export {
  detectStopSignal,
  familyForProvider,
  parseResetTime,
  providerMatchesFamily,
} from './profiles.ts';
export type { DetectOptions, ProviderFamily, StopKind, StopSignal, StopWindow } from './profiles.ts';
export {
  coerceArchitecture,
  classifyTaskWeight,
  DEFAULT_WEIGHTS,
  defaultArchitecture,
  pickModelForStep,
  stepForWeight,
  tierById,
  validateArchitecture,
  WEIGHT_ORDER,
} from './tiers.ts';
export type {
  ArchitectureConfig,
  ModelLadder,
  ModelStep,
  TaskSignals,
  TaskWeight,
  TaskWeightVerdict,
  TierDefinition,
} from './tiers.ts';
export { chooseArchitectModel, planArchitecture } from './failover.ts';
export type {
  ArchitectChoice,
  ArchitectureInput,
  ArchitecturePlan,
  PauseState,
  TierReason,
  TierRole,
  TierStatus,
} from './failover.ts';
