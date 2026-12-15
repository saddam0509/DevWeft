// Pack manifest validation (R-Q01b task 1.1; DW-025, DW-026; ADR-028,
// ADR-034 precedent): the `pack.json` envelope is checked as data before any
// use. Pure functions over `unknown` input; no I/O except the folder loader
// at the bottom. Closed fields, every issue collected with its field path,
// and nothing partially registers on failure. Bounds are design D6 values,
// kept in one block so the OA-32 review can tighten them in one place.

import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { Buffer } from 'node:buffer';
import { isPackRange as isStrictPackRange, isPackVersion } from './semver.ts';

/** Host-supported pack schema major: `schemaVersion: 1` packs are read; anything else is refused unread. */
export const SUPPORTED_PACK_SCHEMA_MAJOR = 1;

/** Manifest file at a pack root. Import is folder-only until OA-32 freezes a container. */
export const PACK_MANIFEST_FILE = 'pack.json';

/** Manifest size ceiling in bytes (design D6: 256 KiB). */
export const MAX_PACK_MANIFEST_BYTES = 262144;

/** Closed pack-kind enum (design D2; brief §3.1). Extending it is a schema-major bump. */
export const PACK_KINDS = [
  'mission',
  'course',
  'path',
  'curriculum',
  'challenge',
  'question-bank',
  'lab',
  'playground',
  'simulation',
  'incident',
  'assessment',
  'locale',
  'template',
  'dataset',
  'asset',
  'design',
  'skill',
  'integration',
  'tool',
] as const;

export type PackKind = (typeof PACK_KINDS)[number];

export const PACK_LEVELS = ['beginner', 'intermediate', 'advanced'] as const;

export type PackLevel = (typeof PACK_LEVELS)[number];

export type PackModelUse = 'none' | 'eligible-only';

/** Closed `permissionsRequested` keys (design D5). An unknown key is a validation error at that key path. */
export const PACK_PERMISSION_KEYS = ['network', 'shell', 'externalWrite', 'modelUse'] as const;

export type PackPermissionKey = (typeof PACK_PERMISSION_KEYS)[number];

/**
 * Install-hook-like field names refused at validation in v1 (design D5, AC-18):
 * v1 supports no executable hooks at all. Checked at the manifest root and
 * inside `permissionsRequested`.
 */
export const PACK_HOOK_FIELDS = [
  'onInstall',
  'preInstall',
  'postInstall',
  'install',
  'installHook',
  'setup',
  'hooks',
  'lifecycle',
] as const;

export type PackHookField = (typeof PACK_HOOK_FIELDS)[number];

export interface PackDependency {
  id: string;
  /** Bounded semver range (design D4 grammar, semver.ts); satisfaction is checked by the resolver (task 2.1). */
  version: string;
  optional: boolean;
}

export interface PackConflict {
  id: string;
  /** Optional bounded range; absent means any version of `id` conflicts. */
  version?: string;
}

export interface PackResource {
  id: string;
  /** Pack-relative path (no absolute path, no `..`, no backslash). */
  path: string;
}

export interface PackCompatibility {
  /** Bounded range of DevWeft core versions (design D4). */
  core: string;
  /** Bounded range for the optional learning runtime; enforced from R-Q04/R-Q05. */
  learningRuntime?: string;
}

export interface PackPermissionsRequested {
  network: boolean;
  shell: boolean;
  externalWrite: boolean;
  modelUse: PackModelUse;
}

/**
 * AC-03 display facts for a validated pack (design D5): the declared requests
 * verbatim, plus the plain-language facts an install plan shows before
 * approval. These are requests only — they grant nothing.
 */
export interface PackPermissionFacts {
  packId: string;
  packType: PackKind;
  network: boolean;
  shell: boolean;
  externalWrite: boolean;
  modelUse: PackModelUse;
  /** True when the pack declares model use (`eligible-only`): activity then fails closed without an eligible free model (AC-40). */
  modelActivityRequiresEligibleModel: boolean;
  /** Declared permissions never create the access they name; granting stays with the host policy path. */
  grantsNothing: true;
}

/**
 * May a pack of `kind` declare `shell: true`? Only the metadata-only kinds
 * (`skill`, `integration`, `tool`, design D2) may declare a shell request —
 * their activation stays with the existing plugin/skill policy (ADR-021/022,
 * ADR-034) and grants are decided there. Every data-oriented kind is refused
 * in v1: no executable hooks exist (design D5, AC-18). Fail closed: an unknown
 * kind may not declare a shell.
 */
export function shellPermittedForKind(kind: unknown): boolean {
  return typeof kind === 'string' && PACK_KINDS.includes(kind as PackKind) && METADATA_ONLY_KINDS.has(kind as PackKind);
}

/**
 * Display facts (AC-03): the declared requests of a validated manifest,
 * verbatim, with the grant-nothing fact explicit. Pure projection — inputs are
 * the parsed fields of a `PackManifest`; no approval or grant is implied.
 */
export function packPermissionFacts(pack: Pick<PackManifest, 'id' | 'type' | 'permissionsRequested'>): PackPermissionFacts {
  const perms = pack.permissionsRequested;
  return {
    packId: pack.id,
    packType: pack.type,
    network: perms.network,
    shell: perms.shell,
    externalWrite: perms.externalWrite,
    modelUse: perms.modelUse,
    modelActivityRequiresEligibleModel: perms.modelUse === 'eligible-only',
    grantsNothing: true,
  };
}

/**
 * Fail-closed hook for `modelUse: eligible-only` (design D5, AC-40; ADR-021):
 * a pack that declares model use may proceed only with a model id the host's
 * eligibility check has already proved eligible under free-only policy. This
 * function takes that proof as data (`eligibleModel` naming the eligible
 * model ids) and never selects or substitutes one: no eligible id, unknown
 * price, or any modelUse other than `eligible-only` refuses. It grants no
 * model access by itself — the host still runs its own check before acting.
 */
export function checkPackModelUse(
  pack: Pick<PackManifest, 'id' | 'permissionsRequested'>,
  eligibleModel?: string | null,
): { ok: true; model: string } | { ok: false; reason: string } {
  const declared = pack.permissionsRequested?.modelUse;
  if (declared === 'none') {
    return { ok: false, reason: `pack "${pack.id}" declares modelUse "none": it may not use a model` };
  }
  if (declared !== 'eligible-only') {
    return { ok: false, reason: `pack "${pack.id}" declares an unsupported modelUse "${String(declared)}": fail closed (ADR-021)` };
  }
  if (typeof eligibleModel !== 'string' || eligibleModel.trim() === '') {
    return {
      ok: false,
      reason: `pack "${pack.id}" declares modelUse "eligible-only" but no eligible free model was supplied: fail closed, no paid fallback (AC-40, ADR-021)`,
    };
  }
  return { ok: true, model: eligibleModel };
}

export interface PackOffline {
  reading: boolean;
  deterministicExercises: boolean;
  remoteAI: boolean;
}

export interface PackManifest {
  schemaVersion: typeof SUPPORTED_PACK_SCHEMA_MAJOR;
  /** Namespaced stable id `<publisher>.<slug>`, lowercase. */
  id: string;
  /** Strict semver `x.y.z`. */
  version: string;
  name: string;
  type: PackKind;
  publisher: string;
  /** Non-empty SPDX-style string (OA-36 approves the license set; v1 has no closed list). */
  license: string;
  compatibility: PackCompatibility;
  locales: string[];
  level?: PackLevel;
  /** Positive integer minutes, at most one week (design D6). */
  estimatedMinutes?: number;
  /** Pack-relative path to the pack entry document. */
  entrypoint: string;
  dependencies: PackDependency[];
  conflicts: PackConflict[];
  requiresCapabilities: string[];
  permissionsRequested: PackPermissionsRequested;
  resources: PackResource[];
  offline: PackOffline;
  /** Locale-kind packs only: the pack this one localises. */
  baseId?: string;
  /** Locale-kind packs only: language tag of this overlay. */
  locale?: string;
}

export interface PackIssue {
  path: string;
  reason: string;
}

export type PackValidation =
  | { ok: true; pack: PackManifest }
  | { ok: false; issues: PackIssue[] };

export type PackSchemaCheck =
  | { ok: true }
  | { ok: false; declaredMajor: number | null; reason: string };

export interface ValidatePackManifestOptions {
  /** Override the manifest size ceiling in bytes (tests). Defaults to {@link MAX_PACK_MANIFEST_BYTES}. */
  manifestBytes?: number;
}

// Design D6 bounds (starting values for OA-32 review).
const MAX_STRING_CHARS = 512;
const MAX_PATH_CHARS = 512;
const MAX_ARRAY_ENTRIES = 256;
const MAX_ESTIMATED_MINUTES = 100800;

const ALLOWED_FIELDS = new Set([
  'schemaVersion',
  'id',
  'version',
  'name',
  'type',
  'publisher',
  'license',
  'compatibility',
  'locales',
  'level',
  'estimatedMinutes',
  'entrypoint',
  'dependencies',
  'conflicts',
  'requiresCapabilities',
  'permissionsRequested',
  'resources',
  'offline',
  'baseId',
  'locale',
]);

/** Kinds whose activation stays with the existing plugin/skill contracts (design D2); v1 packs of these kinds are metadata only. */
const METADATA_ONLY_KINDS = new Set<PackKind>(['skill', 'integration', 'tool']);

const ID_SEGMENT_RE = /^[a-z0-9][a-z0-9_-]*$/;
const LANGUAGE_TAG_RE = /^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isBoundedNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim() !== '' && value.length <= MAX_STRING_CHARS;
}

/** Namespaced `<publisher>.<slug>` id: at least two lowercase segments (design D1). */
function isNamespacedId(value: unknown): value is string {
  if (typeof value !== 'string' || value.length === 0 || value.length > MAX_STRING_CHARS) return false;
  const parts = value.split('.');
  return parts.length >= 2 && parts.every((seg) => ID_SEGMENT_RE.test(seg));
}

/**
 * Bounded range grammar (design D4): delegated to the strict semver module
 * (task 1.3), which also owns satisfaction; the validator checks syntax here.
 */
function isValidRange(value: unknown): value is string {
  return isStrictPackRange(value);
}

/** Pack-relative path: no absolute path, no `..` segment, no backslash, bounded length (design D6). */
function isPackRelativePath(value: unknown): value is string {
  if (typeof value !== 'string' || value === '' || value.length > MAX_PATH_CHARS) return false;
  if (value.includes('\\') || value.startsWith('/') || /^[A-Za-z]:/.test(value)) return false;
  if (value === '.') return false;
  return value.split('/').every((seg) => seg !== '..' && seg !== '');
}

/**
 * Refuse an unsupported schema major before any other field is interpreted
 * (design D3; mirrors `checkProtocol`, ADR-034).
 */
export function checkPackSchema(input: unknown): PackSchemaCheck {
  if (!isRecord(input)) {
    return { ok: false, declaredMajor: null, reason: 'pack manifest must be a JSON object' };
  }
  const declared = input['schemaVersion'];
  if (typeof declared !== 'number' || !Number.isInteger(declared)) {
    return {
      ok: false,
      declaredMajor: null,
      reason: 'schemaVersion is missing or not an integer (host supports 1)',
    };
  }
  if (declared !== SUPPORTED_PACK_SCHEMA_MAJOR) {
    return {
      ok: false,
      declaredMajor: declared,
      reason: `unsupported pack schema major ${declared} (host supports ${SUPPORTED_PACK_SCHEMA_MAJOR})`,
    };
  }
  return { ok: true };
}

function manifestByteLimit(options?: ValidatePackManifestOptions): number {
  const override = options?.manifestBytes;
  return override !== undefined && Number.isInteger(override) && override > 0
    ? override
    : MAX_PACK_MANIFEST_BYTES;
}

/**
 * Validate a parsed `pack.json` object against the v1 envelope (design D1–D8).
 * Collects every issue as `{ path, reason }`; on any failure nothing is
 * registered. An unsupported schema major short-circuits: no other field of
 * such a pack is interpreted.
 */
export function validatePackManifest(
  input: unknown,
  options?: ValidatePackManifestOptions,
): PackValidation {
  const fail = (issues: PackIssue[], path: string, reason: string) => {
    issues.push({ path, reason });
  };

  if (!isRecord(input)) {
    return { ok: false, issues: [{ path: '$', reason: 'pack manifest must be a JSON object' }] };
  }

  // Hostile-size guard before any field work (design D6/D7).
  const limit = manifestByteLimit(options);
  let serialized: string | undefined;
  try {
    serialized = JSON.stringify(input);
  } catch {
    return { ok: false, issues: [{ path: '$', reason: 'pack manifest must be a JSON object' }] };
  }
  if (serialized !== undefined && Buffer.byteLength(serialized, 'utf8') > limit) {
    return {
      ok: false,
      issues: [
        {
          path: '$',
          reason: `pack manifest exceeds ${limit} bytes (256 KiB limit); refusing to parse fields`,
        },
      ],
    };
  }

  // Schema-major refusal first: interpret no other field of a future schema.
  const schema = checkPackSchema(input);
  if (!schema.ok) {
    return { ok: false, issues: [{ path: 'schemaVersion', reason: schema.reason }] };
  }

  const issues: PackIssue[] = [];

  for (const key of Object.keys(input)) {
    if ((PACK_HOOK_FIELDS as readonly string[]).includes(key)) {
      fail(
        issues,
        key,
        `install-hook field "${key}" is refused in v1: no executable hooks exist (design D5, AC-18)`,
      );
    } else if (!ALLOWED_FIELDS.has(key)) {
      fail(
        issues,
        key,
        `unknown field "${key}" (host-measured or registry metadata is never declared in pack.json)`,
      );
    }
  }

  const id = input['id'];
  if (!isNamespacedId(id)) {
    fail(issues, 'id', 'id must be a namespaced lowercase id "<publisher>.<slug>"');
  }

  const version = input['version'];
  if (!isBoundedNonEmptyString(version) || !isPackVersion(version)) {
    fail(issues, 'version', 'version must be semver "x.y.z"');
  }

  const name = input['name'];
  if (!isBoundedNonEmptyString(name)) {
    fail(issues, 'name', `name must be a non-empty string of at most ${MAX_STRING_CHARS} characters`);
  }

  const type = input['type'];
  const kindValid =
    typeof type === 'string' && (PACK_KINDS as readonly string[]).includes(type);
  if (!kindValid) {
    fail(issues, 'type', `type must be one of ${PACK_KINDS.join('|')}`);
  }

  const publisher = input['publisher'];
  if (!isBoundedNonEmptyString(publisher)) {
    fail(issues, 'publisher', 'publisher is required (non-empty string)');
  }

  const license = input['license'];
  if (!isBoundedNonEmptyString(license)) {
    fail(issues, 'license', 'license is required (non-empty SPDX-style string)');
  }

  // Compatibility (syntax check; host satisfaction is task 1.3).
  let compatibility: PackCompatibility | undefined;
  const compatibilityInput = input['compatibility'];
  if (!isRecord(compatibilityInput)) {
    fail(issues, 'compatibility', 'compatibility object with a "core" range is required');
  } else {
    for (const key of Object.keys(compatibilityInput)) {
      if (key !== 'core' && key !== 'learningRuntime') {
        fail(issues, `compatibility.${key}`, `unknown field "compatibility.${key}"`);
      }
    }
    const core = compatibilityInput['core'];
    const coreOk = isValidRange(core);
    if (!coreOk) {
      fail(issues, 'compatibility.core', 'compatibility.core must be a bounded semver range (e.g. ">=0.1.0 <1.0.0")');
    }
    const learningRuntime = compatibilityInput['learningRuntime'];
    const runtimeOk = learningRuntime === undefined || isValidRange(learningRuntime);
    if (!runtimeOk) {
      fail(issues, 'compatibility.learningRuntime', 'compatibility.learningRuntime must be a bounded semver range');
    }
    if (coreOk && runtimeOk) {
      compatibility = {
        core: core as string,
        ...(learningRuntime !== undefined ? { learningRuntime: learningRuntime as string } : {}),
      };
    }
  }

  const localesInput = input['locales'];
  let locales: string[] | undefined;
  if (!Array.isArray(localesInput)) {
    fail(issues, 'locales', 'locales must be an array of language tags (may be empty)');
  } else if (localesInput.length > MAX_ARRAY_ENTRIES) {
    fail(issues, 'locales', `locales must have at most ${MAX_ARRAY_ENTRIES} entries`);
  } else if (!localesInput.every((v) => typeof v === 'string' && v.length <= MAX_STRING_CHARS && LANGUAGE_TAG_RE.test(v))) {
    fail(issues, 'locales', 'each locale must be a language tag (e.g. "en", "bn", "en-US")');
  } else {
    locales = [...(localesInput as string[])];
  }

  const levelInput = input['level'];
  let level: PackLevel | undefined;
  if (levelInput !== undefined) {
    if (typeof levelInput === 'string' && (PACK_LEVELS as readonly string[]).includes(levelInput)) {
      level = levelInput as PackLevel;
    } else {
      fail(issues, 'level', `level must be one of ${PACK_LEVELS.join('|')}`);
    }
  }

  const minutesInput = input['estimatedMinutes'];
  let estimatedMinutes: number | undefined;
  if (minutesInput !== undefined) {
    if (
      typeof minutesInput === 'number' &&
      Number.isInteger(minutesInput) &&
      minutesInput >= 1 &&
      minutesInput <= MAX_ESTIMATED_MINUTES
    ) {
      estimatedMinutes = minutesInput;
    } else {
      fail(
        issues,
        'estimatedMinutes',
        `estimatedMinutes must be a positive integer of at most ${MAX_ESTIMATED_MINUTES} (one week)`,
      );
    }
  }

  const entrypoint = input['entrypoint'];
  if (!isPackRelativePath(entrypoint)) {
    fail(issues, 'entrypoint', 'entrypoint must be a pack-relative path without ".." or absolute segments');
  }

  // Dependencies: closed entries; ranges are syntax-checked here, resolved in task 2.1.
  let dependencies: PackDependency[] | undefined;
  const dependenciesInput = input['dependencies'];
  if (!Array.isArray(dependenciesInput)) {
    fail(issues, 'dependencies', 'dependencies must be an array (may be empty)');
  } else if (dependenciesInput.length > MAX_ARRAY_ENTRIES) {
    fail(issues, 'dependencies', `dependencies must have at most ${MAX_ARRAY_ENTRIES} entries`);
  } else {
    const parsed: PackDependency[] = [];
    let allOk = true;
    dependenciesInput.forEach((entry, i) => {
      const base = `dependencies[${i}]`;
      if (!isRecord(entry)) {
        fail(issues, base, 'dependency must be an object { id, version, optional }');
        allOk = false;
        return;
      }
      for (const key of Object.keys(entry)) {
        if (key !== 'id' && key !== 'version' && key !== 'optional') {
          fail(issues, `${base}.${key}`, `unknown field "${base}.${key}"`);
          allOk = false;
        }
      }
      const depId = entry['id'];
      const depVersion = entry['version'];
      const depOptional = entry['optional'];
      if (!isNamespacedId(depId)) {
        fail(issues, `${base}.id`, 'dependency id must be a namespaced lowercase id "<publisher>.<slug>"');
        allOk = false;
      }
      if (!isValidRange(depVersion)) {
        fail(issues, `${base}.version`, 'dependency version must be a bounded semver range');
        allOk = false;
      }
      if (typeof depOptional !== 'boolean') {
        fail(issues, `${base}.optional`, 'dependency optional must be a boolean');
        allOk = false;
      }
      if (isNamespacedId(depId) && isValidRange(depVersion) && typeof depOptional === 'boolean') {
        parsed.push({ id: depId, version: depVersion, optional: depOptional });
      }
    });
    if (allOk) dependencies = parsed;
  }

  let conflicts: PackConflict[] | undefined;
  const conflictsInput = input['conflicts'];
  if (!Array.isArray(conflictsInput)) {
    fail(issues, 'conflicts', 'conflicts must be an array (may be empty)');
  } else if (conflictsInput.length > MAX_ARRAY_ENTRIES) {
    fail(issues, 'conflicts', `conflicts must have at most ${MAX_ARRAY_ENTRIES} entries`);
  } else {
    const parsed: PackConflict[] = [];
    let allOk = true;
    conflictsInput.forEach((entry, i) => {
      const base = `conflicts[${i}]`;
      if (!isRecord(entry)) {
        fail(issues, base, 'conflict must be an object { id, version? }');
        allOk = false;
        return;
      }
      for (const key of Object.keys(entry)) {
        if (key !== 'id' && key !== 'version') {
          fail(issues, `${base}.${key}`, `unknown field "${base}.${key}"`);
          allOk = false;
        }
      }
      const conflictId = entry['id'];
      const conflictVersion = entry['version'];
      if (!isNamespacedId(conflictId)) {
        fail(issues, `${base}.id`, 'conflict id must be a namespaced lowercase id "<publisher>.<slug>"');
        allOk = false;
      }
      if (conflictVersion !== undefined && !isValidRange(conflictVersion)) {
        fail(issues, `${base}.version`, 'conflict version must be a bounded semver range');
        allOk = false;
      }
      if (isNamespacedId(conflictId) && (conflictVersion === undefined || isValidRange(conflictVersion))) {
        parsed.push({
          id: conflictId,
          ...(conflictVersion !== undefined ? { version: conflictVersion as string } : {}),
        });
      }
    });
    if (allOk) conflicts = parsed;
  }

  const capsInput = input['requiresCapabilities'];
  let requiresCapabilities: string[] | undefined;
  if (!Array.isArray(capsInput)) {
    fail(issues, 'requiresCapabilities', 'requiresCapabilities must be an array of capability ids (may be empty)');
  } else if (capsInput.length > MAX_ARRAY_ENTRIES) {
    fail(issues, 'requiresCapabilities', `requiresCapabilities must have at most ${MAX_ARRAY_ENTRIES} entries`);
  } else if (!capsInput.every((v) => isBoundedNonEmptyString(v))) {
    fail(issues, 'requiresCapabilities', 'each required capability must be a non-empty string');
  } else {
    requiresCapabilities = [...(capsInput as string[])];
  }

  // Declared permissions: a request, never a grant (design D5, task 2.3).
  // Closed keys; fail closed (any unknown key, non-boolean flag, bad modelUse,
  // hook-like key, or kind-forbidden shell request refuses the whole pack).
  let permissionsRequested: PackPermissionsRequested | undefined;
  const permissionsInput = input['permissionsRequested'];
  if (!isRecord(permissionsInput)) {
    fail(issues, 'permissionsRequested', 'permissionsRequested object is required');
  } else {
    let flagsOk = true;
    for (const key of Object.keys(permissionsInput)) {
      if ((PACK_PERMISSION_KEYS as readonly string[]).includes(key)) continue;
      flagsOk = false;
      if ((PACK_HOOK_FIELDS as readonly string[]).includes(key)) {
        fail(
          issues,
          `permissionsRequested.${key}`,
          `install-hook field "permissionsRequested.${key}" is refused in v1: no executable hooks exist (design D5, AC-18)`,
        );
      } else {
        fail(issues, `permissionsRequested.${key}`, `unknown field "permissionsRequested.${key}"`);
      }
    }
    const flag = (key: 'network' | 'shell' | 'externalWrite'): boolean => {
      const value = permissionsInput[key];
      if (value === undefined) return false;
      if (typeof value !== 'boolean') {
        fail(issues, `permissionsRequested.${key}`, `permissionsRequested.${key} must be a boolean`);
        flagsOk = false;
        return false;
      }
      return value;
    };
    const network = flag('network');
    const shell = flag('shell');
    const externalWrite = flag('externalWrite');
    const modelUseInput = permissionsInput['modelUse'];
    let modelUse: PackModelUse = 'none';
    if (modelUseInput !== undefined) {
      if (modelUseInput === 'none' || modelUseInput === 'eligible-only') {
        modelUse = modelUseInput;
      } else {
        fail(issues, 'permissionsRequested.modelUse', 'modelUse must be "none" or "eligible-only" (no paid fallback, ADR-021)');
        flagsOk = false;
      }
    }
    // v1 supports no executable hooks at all: a data-oriented pack may not
    // request a shell. Metadata-only kinds declare requests the existing
    // plugin/skill policy evaluates; granting stays there (design D5).
    if (shell && !shellPermittedForKind(kindValid ? type : undefined)) {
      fail(
        issues,
        'permissionsRequested.shell',
        `a pack of kind "${String(type)}" cannot request shell access in v1 (shell may be declared only by skill, integration or tool packs; no executable hooks; ADR-021/ADR-022)`,
      );
      flagsOk = false;
    }
    if (flagsOk) {
      permissionsRequested = { network, shell, externalWrite, modelUse };
    }
  }

  let resources: PackResource[] | undefined;
  const resourcesInput = input['resources'];
  if (!Array.isArray(resourcesInput)) {
    fail(issues, 'resources', 'resources must be an array of { id, path } entries (may be empty)');
  } else if (resourcesInput.length > MAX_ARRAY_ENTRIES) {
    fail(issues, 'resources', `resources must have at most ${MAX_ARRAY_ENTRIES} entries`);
  } else {
    const parsed: PackResource[] = [];
    let allOk = true;
    resourcesInput.forEach((entry, i) => {
      const base = `resources[${i}]`;
      if (!isRecord(entry)) {
        fail(issues, base, 'resource must be an object { id, path }');
        allOk = false;
        return;
      }
      for (const key of Object.keys(entry)) {
        if (key !== 'id' && key !== 'path') {
          fail(issues, `${base}.${key}`, `unknown field "${base}.${key}"`);
          allOk = false;
        }
      }
      const resId = entry['id'];
      const resPath = entry['path'];
      if (!isBoundedNonEmptyString(resId)) {
        fail(issues, `${base}.id`, 'resource id must be a non-empty string');
        allOk = false;
      }
      if (!isPackRelativePath(resPath)) {
        fail(issues, `${base}.path`, 'resource path must be pack-relative without ".." or absolute segments');
        allOk = false;
      }
      if (isBoundedNonEmptyString(resId) && isPackRelativePath(resPath)) {
        parsed.push({ id: resId, path: resPath });
      }
    });
    if (allOk) resources = parsed;
  }

  let offline: PackOffline | undefined;
  const offlineInput = input['offline'];
  if (!isRecord(offlineInput)) {
    fail(issues, 'offline', 'offline object { reading, deterministicExercises, remoteAI } is required');
  } else {
    for (const key of Object.keys(offlineInput)) {
      if (key !== 'reading' && key !== 'deterministicExercises' && key !== 'remoteAI') {
        fail(issues, `offline.${key}`, `unknown field "offline.${key}"`);
      }
    }
    let flagsOk = true;
    const offFlag = (key: 'reading' | 'deterministicExercises' | 'remoteAI'): boolean => {
      const value = offlineInput[key];
      if (value === undefined) return false;
      if (typeof value !== 'boolean') {
        fail(issues, `offline.${key}`, `offline.${key} must be a boolean`);
        flagsOk = false;
        return false;
      }
      return value;
    };
    const reading = offFlag('reading');
    const deterministicExercises = offFlag('deterministicExercises');
    const remoteAI = offFlag('remoteAI');
    if (flagsOk) offline = { reading, deterministicExercises, remoteAI };
  }

  // Per-kind extras (design D2): locale overlays carry baseId + locale;
  // other kinds must not.
  let baseId: string | undefined;
  let locale: string | undefined;
  const baseIdInput = input['baseId'];
  const localeInput = input['locale'];
  if (kindValid && type === 'locale') {
    if (!isNamespacedId(baseIdInput)) {
      fail(issues, 'baseId', 'a locale pack must declare baseId (the namespaced id it localises)');
    } else {
      baseId = baseIdInput;
    }
    if (typeof localeInput !== 'string' || !LANGUAGE_TAG_RE.test(localeInput)) {
      fail(issues, 'locale', 'a locale pack must declare locale as a language tag (e.g. "bn")');
    } else {
      locale = localeInput;
    }
  } else if (kindValid) {
    if (baseIdInput !== undefined) {
      fail(issues, 'baseId', 'baseId is only valid on a locale pack');
    }
    if (localeInput !== undefined) {
      fail(issues, 'locale', 'locale is only valid on a locale pack');
    }
  }

  if (
    issues.length > 0 ||
    compatibility === undefined ||
    locales === undefined ||
    dependencies === undefined ||
    conflicts === undefined ||
    requiresCapabilities === undefined ||
    permissionsRequested === undefined ||
    resources === undefined ||
    offline === undefined
  ) {
    if (issues.length === 0) fail(issues, '$', 'pack manifest is invalid');
    return { ok: false, issues };
  }

  const pack: PackManifest = {
    schemaVersion: SUPPORTED_PACK_SCHEMA_MAJOR,
    id: id as string,
    version: version as string,
    name: name as string,
    type: type as PackKind,
    publisher: publisher as string,
    license: license as string,
    compatibility,
    locales,
    ...(level !== undefined ? { level } : {}),
    ...(estimatedMinutes !== undefined ? { estimatedMinutes } : {}),
    entrypoint: entrypoint as string,
    dependencies,
    conflicts,
    requiresCapabilities,
    permissionsRequested,
    resources,
    offline,
    ...(baseId !== undefined ? { baseId } : {}),
    ...(locale !== undefined ? { locale } : {}),
  };
  return { ok: true, pack };
}

/**
 * Load and validate `<dir>/pack.json` (folder import only; an archive file
 * passed as `dir` is refused until OA-32 freezes a container). The size
 * bound is enforced from the file stat before parsing.
 */
export function loadPackManifest(
  dir: string,
  options?: ValidatePackManifestOptions,
): PackValidation {
  const limit = manifestByteLimit(options);
  const file = join(dir, PACK_MANIFEST_FILE);
  let size: number;
  try {
    size = statSync(file).size;
  } catch {
    return {
      ok: false,
      issues: [
        {
          path: '$',
          reason: `pack.json is missing or unreadable (folder import only; an archive file is not an import form until OA-32)`,
        },
      ],
    };
  }
  if (size > limit) {
    return {
      ok: false,
      issues: [
        { path: '$', reason: `pack manifest exceeds ${limit} bytes (256 KiB limit); refusing to parse fields` },
      ],
    };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(file, 'utf8')) as unknown;
  } catch {
    return { ok: false, issues: [{ path: '$', reason: 'pack.json is not valid JSON' }] };
  }
  return validatePackManifest(parsed, options);
}
