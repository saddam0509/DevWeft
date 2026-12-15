// Pack port (R-Q01b/R-Q01c/R-Q01d/R-Q01e; DW-025, DW-026; ADR-028): other modules
// import only this file. v1 slice: the `pack.json` envelope validator
// (manifest.ts, task 2.3 declared-permissions checks included), the strict
// semver/range module (semver.ts, task 1.3), and the bounded resolver +
// canonical lock record (resolve.ts, tasks 2.1/2.2).
export {
  MAX_PACK_MANIFEST_BYTES,
  PACK_HOOK_FIELDS,
  PACK_KINDS,
  PACK_LEVELS,
  PACK_MANIFEST_FILE,
  PACK_PERMISSION_KEYS,
  SUPPORTED_PACK_SCHEMA_MAJOR,
  checkPackModelUse,
  checkPackSchema,
  loadPackManifest,
  packPermissionFacts,
  shellPermittedForKind,
  validatePackManifest,
} from './manifest.ts';
export type {
  PackCompatibility,
  PackConflict,
  PackDependency,
  PackHookField,
  PackIssue,
  PackKind,
  PackLevel,
  PackManifest,
  PackModelUse,
  PackOffline,
  PackPermissionFacts,
  PackPermissionKey,
  PackPermissionsRequested,
  PackResource,
  PackSchemaCheck,
  PackValidation,
  ValidatePackManifestOptions,
} from './manifest.ts';
export {
  VERSION,
  checkCoreCompatibility,
  comparePackVersions,
  isPackRange,
  isPackVersion,
  packVersionInRange,
  parsePackRange,
  parsePackVersion,
} from './semver.ts';
export type {
  CoreCompatibilityCheck,
  PackRange,
  PackRangeComparator,
  PackRangeOp,
  PackVersion,
} from './semver.ts';
export {
  MAX_PACK_RESOLUTION_DEPTH,
  MAX_PACK_RESOLUTION_NODES,
  SUPPORTED_PACK_LOCK_SCHEMA_MAJOR,
  exportPackLock,
  importPackLock,
  resolvePacks,
  validatePackLock,
} from './resolve.ts';
export type {
  PackLock,
  PackLockEntry,
  PackLockIssue,
  PackLockValidation,
  PackResolution,
  PackResolutionIssue,
  PackResolutionIssueCode,
  ResolvePacksOptions,
} from './resolve.ts';
