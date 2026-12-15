// Pack port (R-Q01b/R-Q01c; DW-025, DW-026; ADR-028): other modules import
// only this file. v1 slice: the `pack.json` envelope validator
// (manifest.ts) and the strict semver/range module (semver.ts, task 1.3).
// The resolver and lock record (tasks 2.1/2.2) join this port when built.
export {
  MAX_PACK_MANIFEST_BYTES,
  PACK_KINDS,
  PACK_LEVELS,
  PACK_MANIFEST_FILE,
  SUPPORTED_PACK_SCHEMA_MAJOR,
  checkPackSchema,
  loadPackManifest,
  validatePackManifest,
} from './manifest.ts';
export type {
  PackCompatibility,
  PackConflict,
  PackDependency,
  PackIssue,
  PackKind,
  PackLevel,
  PackManifest,
  PackModelUse,
  PackOffline,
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
