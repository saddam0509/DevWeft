// Local models port (DW-018; ADR-021, ADR-023, ADR-028): memory-fit estimate,
// catalogue compatibility display, eligibility-filtered recommendation, and a
// download offer that never downloads. Pure module: no I/O, no network, no
// store. Other modules import only this file.
export {
  DEFAULT_KV_BYTES_PER_TOKEN,
  DEFAULT_OVERHEAD_MB,
  KV_DEFAULT_ASSUMPTION,
  OVERHEAD_DEFAULT_ASSUMPTION,
  LocalModelInputError,
  UNKNOWN_DEVICE_PROBE,
  estimateFit,
  classifyFit,
  profileFromProbe,
} from './fit.ts';
export type { DeviceProfile, DeviceProbe, FitEstimate, FitInput } from './fit.ts';

export { buildLocalCandidate, downloadOffer, estimateCandidateFit, weightsDownloadSizeMb } from './catalogue.ts';
export type {
  LocalCandidateView,
  LocalModelCandidateInput,
  LocalModelDownloadOffer,
  ToolSupport,
} from './catalogue.ts';

export { recommendLocalModels } from './recommend.ts';
export type { LocalRecommendation, RecommendLocalModelsOptions } from './recommend.ts';
