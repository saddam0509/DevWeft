// EGM review port (M10-02, ADR-042; DW-005, DW-011): a fresh-context
// Elephant-Goldfish Model review of a task's plan/specification in
// the reviewer role, using the pinned local clone and the proven
// headless argv through the sandbox backend. Other modules import
// only this file.

export { parseConsolidatedReport } from './parse.ts';
export type { ConsolidatedCounts } from './parse.ts';
export {
  EGM_REVIEW_TIMEOUT_MS,
  changeNameForTask,
  defaultReviewerAgentResolver,
  locateEgmPluginRoot,
  prepareReviewFolder,
  resolveReviewerAgent,
  runEgmReview,
} from './runner.ts';
export { EGM_REPORT_FILES } from './types.ts';
export type {
  EgmReportFile,
  EgmReviewDeps,
  EgmReviewFileSystem,
  EgmReviewInput,
  EgmReviewOutcome,
  EgmReviewResult,
  PreparedReviewFolder,
  ReviewerAgentResolver,
  ReviewerResolution,
  ReviewerResolutionInput,
} from './types.ts';
