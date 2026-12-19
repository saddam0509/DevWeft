// Parallel-worker guard port: declared file-scope claims and worker state
// classification. Pure and deterministic; other modules import only this file.
export {
  findScopeConflicts,
  normaliseScopePath,
  parseFileScope,
  scopePathsOverlap,
} from './scope.ts';
export type { ScopeClaim, ScopeConflict } from './scope.ts';
export { classifyWorkerOutput } from './states.ts';
export type { WorkerState, WorkerStateVerdict } from './states.ts';
