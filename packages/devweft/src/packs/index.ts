// Pack port (R-Q01b; DW-025, DW-026; ADR-028): other modules import only
// this file. v1 slice: the `pack.json` envelope validator (manifest.ts).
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
