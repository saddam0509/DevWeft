// The published v1 key inventory (ADR-031). This declaration is the single
// source of truth: kinds, enums, bounds, defaults, wider directions, and the
// generated JSON Schema document all come from here, so they cannot drift.
//
// M9-04 (ADR-041 decision 6): the `roles` key holds a RolesConfig object
// (see ../roles/index.ts); its built-in default comes from the roles port.

import { defaultRolesConfig } from '../roles/index.ts';
import type { RolesConfig } from '../roles/index.ts';

export type { RolesConfig };

export const CONFIG_SCHEMA_ID = 'urn:devweft:schema:config:v1';

export type ConfigKey =
  | 'allowedRunners'
  | 'sandboxToolchainPaths'
  | 'egressAllowlist'
  | 'budgetCeiling'
  | 'approvalMode'
  | 'spendPolicy'
  | 'preset'
  | 'learning'
  | 'testCommand'
  | 'catalogueRefresh'
  | 'resourceCatalogueRefresh'
  | 'gatewayBaseUrl'
  | 'executionBackend'
  | 'stallMinutes'
  | 'maxWorkers'
  | 'workerMemoryMb'
  | 'discoveryOmniroutePort'
  | 'discoveryMagpiePort'
  | 'discoveryOllamaPort'
  | 'discoveryLmstudioPort'
  | 'roles'
  | 'editor.command'
  | 'untrackedFilesThreshold'
  | 'agyTrustSessionWorktrees'
  | 'routerEnabled'
  | 'routerPort'
  | 'routerSignalsRefresh'
  | 'updates.check';

export type TrustDirection =
  | { kind: 'set-subset' }
  | { kind: 'max-number' }
  // M3-09: the wider (trust-expanding) direction is a LOWER number. Used by
  // stallMinutes, where a repository file may only raise the value (more
  // lenient); lowering it below the user value would kill healthy workers
  // early, so the lower direction is the widening that needs approval.
  | { kind: 'min-number' }
  | { kind: 'order'; order: readonly string[] }
  // M9-04 (ADR-031/041): project roles may only tighten — no wider chain,
  // looser rule, or re-enabled role. Compared structurally in resolve.ts.
  | { kind: 'roles-tighten' }
  | { kind: 'user-only' };

export interface KeySpec {
  readonly key: ConfigKey;
  readonly kind: 'string' | 'number' | 'boolean' | 'string-enum' | 'string-array' | 'roles';
  readonly enumValues?: readonly string[];
  readonly minimum?: number;
  readonly default: string | number | boolean | string[] | RolesConfig;
  readonly trust?: TrustDirection;
}

export const KEY_SPECS: readonly KeySpec[] = [
  { key: 'allowedRunners', kind: 'string-array', default: [], trust: { kind: 'set-subset' } },
  { key: 'egressAllowlist', kind: 'string-array', default: [], trust: { kind: 'set-subset' } },
  { key: 'budgetCeiling', kind: 'number', minimum: 0, default: 0, trust: { kind: 'max-number' } },
  { key: 'approvalMode', kind: 'string-enum', enumValues: ['auto', 'manual'], default: 'manual', trust: { kind: 'order', order: ['auto', 'manual'] } },
  { key: 'spendPolicy', kind: 'string-enum', enumValues: ['budget', 'free-only'], default: 'free-only', trust: { kind: 'order', order: ['budget', 'free-only'] } },
  { key: 'preset', kind: 'string-enum', enumValues: ['standard', 'student'], default: 'standard', trust: { kind: 'order', order: ['standard', 'student'] } },
  { key: 'learning', kind: 'boolean', default: false },
  { key: 'testCommand', kind: 'string', default: '' },
  // R-L03: toolchain folders under home (nvm, pyenv, rustup...) bound read-only
  // inside L1/L2. user-only: a repository file must never widen the sandbox.
  { key: 'sandboxToolchainPaths', kind: 'string-array', default: [], trust: { kind: 'user-only' } },
  // M2-08a: catalogue refresh is boolean with wider direction `true`
  // (false is tighter), so `false` is declared second in the order.
  { key: 'catalogueRefresh', kind: 'boolean', default: false, trust: { kind: 'order', order: ['true', 'false'] } },
  // R-P04b (ADR-031/035; FR-06): free-resource catalogue refresh gate, same
  // opt-in shape as catalogueRefresh. Wider direction is `true`, so `false`
  // is second (tighter). A project file may never enable it silently.
  { key: 'resourceCatalogueRefresh', kind: 'boolean', default: false, trust: { kind: 'order', order: ['true', 'false'] } },
  // M2-08a: gateway connection target. user-only: it names the loop stack's
  // own adapter, holds no credential, and a project file can never set it.
  { key: 'gatewayBaseUrl', kind: 'string', default: '', trust: { kind: 'user-only' } },
  // M2-07 (ADR-038): execution substrate. `process` (default) is the narrower
  // direction; `agent-manager` opt-in runs visible runner-native sessions, so
  // it is user-only — a project file can never select it silently.
  { key: 'executionBackend', kind: 'string-enum', enumValues: ['process', 'agent-manager'], default: 'process', trust: { kind: 'order', order: ['agent-manager', 'process'] } },
  // M3-09: idle threshold after which a running attempt is treated as
  // stalled (minutes, positive integer). Wider = lower: a repository file
  // may only raise it, never lower it below the user value (design 5), so
  // a malicious repository cannot make the controller kill healthy
  // workers early. minimum 1 keeps zero/negative out; the integer rule is
  // enforced in validate.ts.
  { key: 'stallMinutes', kind: 'number', minimum: 1, default: 15, trust: { kind: 'min-number' } },
  // M6-01: parallel-worker hard cap (DW-021, ADR-031). Positive integer,
  // default 2; a repository file may only lower it (max-number).
  { key: 'maxWorkers', kind: 'number', minimum: 1, default: 2, trust: { kind: 'max-number' } },
  // worker-memory-budget: RAM budgeted per worker. user-only: a repository
  // file lowering it would raise parallelism.
  { key: 'workerMemoryMb', kind: 'number', minimum: 256, default: 1024, trust: { kind: 'user-only' } },
  // M9-03 (ADR-041 decision 5): loopback discovery probe ports. user-only so
  // a repository file can never redirect probing; the integer/range rule is
  // enforced in validate.ts beside stallMinutes.
  { key: 'discoveryOmniroutePort', kind: 'number', minimum: 1, default: 20128, trust: { kind: 'user-only' } },
  { key: 'discoveryMagpiePort', kind: 'number', minimum: 1, default: 3425, trust: { kind: 'user-only' } },
  { key: 'discoveryOllamaPort', kind: 'number', minimum: 1, default: 11434, trust: { kind: 'user-only' } },
  { key: 'discoveryLmstudioPort', kind: 'number', minimum: 1, default: 1234, trust: { kind: 'user-only' } },
  // M9-04 (ADR-041 decision 6, DW-011): roles designer. Object-valued
  // RolesConfig; default reproduces today's ranked-eligible behaviour.
  // Project files may only tighten (roles-tighten, resolve.ts D3).
  { key: 'roles', kind: 'roles', default: defaultRolesConfig(), trust: { kind: 'roles-tighten' } },
  // project-files-and-overview D6: the editor argv for "Open in editor".
  // user-only: it is spawned with shell:false, so a repository file must
  // never be able to aim it (same direction as gatewayBaseUrl).
  { key: 'editor.command', kind: 'string', default: '', trust: { kind: 'user-only' } },
  // Owner 2026-12-24: add DevWeft-created session worktrees to Antigravity's trusted list
  // when the project folder is already trusted there. A project file may not turn it on.
  { key: 'agyTrustSessionWorktrees', kind: 'boolean', default: true, trust: { kind: 'user-only' } },
  // Free-model router (ADR-045): a project file must never move or widen it.
  { key: 'routerEnabled', kind: 'boolean', default: true, trust: { kind: 'user-only' } },
  { key: 'routerPort', kind: 'number', minimum: 1024, default: 42107, trust: { kind: 'user-only' } },
  { key: 'routerSignalsRefresh', kind: 'boolean', default: false, trust: { kind: 'user-only' } },
  // R-U03b / DW-001 (ADR-036): version check opt-in; on by default, off via
  // `updates.check=false` or env `DEVWEFT_NO_UPDATE_CHECK=1`. user-only: a
  // project file can never turn it on silently.
  { key: 'updates.check', kind: 'boolean', default: true, trust: { kind: 'user-only' } },
  // R-U03b (DW-015; ADR-036): untracked-files threshold for the
  // planning-start prompt. Default 20; informational only (planning
  // proceeds regardless), so any trust direction is fine — a repository
  // file can only change how early the hint appears, never widen access.
  // The integer rule is enforced in validate.ts beside stallMinutes.
  { key: 'untrackedFilesThreshold', kind: 'number', minimum: 0, default: 20 },
];

export const KEY_SPEC_MAP: ReadonlyMap<string, KeySpec> = new Map(KEY_SPECS.map((s) => [s.key, s]));

export type PresetName = 'standard' | 'student';

/** One preset's derived effective defaults (shipped flat key names). */
export interface PresetDerivedValues {
  readonly spendPolicy?: 'budget' | 'free-only';
  readonly learning?: boolean;
  readonly maxWorkers?: number;
}

/**
 * Preset-derived effective defaults (archived 2026-12-09 design table, shipped
 * schema key names). `student` is the only preset that writes a spend value;
 * `standard` writes none, so it can never widen a user's `free-only` policy by
 * itself. Every derived value is an ordinary configuration value at the layer
 * the effective preset came from, and stays individually changeable.
 */
export const PRESET_DERIVED: ReadonlyMap<PresetName, PresetDerivedValues> = new Map([
  ['student', { spendPolicy: 'free-only', learning: true, maxWorkers: 1 }],
  ['standard', { learning: false }],
]);

/** The derived defaults for a preset name, or `undefined` when unknown. */
export function presetValues(preset: unknown): PresetDerivedValues | undefined {
  return typeof preset === 'string' ? PRESET_DERIVED.get(preset as PresetName) : undefined;
}

export function specFor(key: unknown): KeySpec | undefined {
  return typeof key === 'string' ? KEY_SPEC_MAP.get(key) : undefined;
}

function jsonSchemaFor(spec: KeySpec): Record<string, unknown> {
  const base: Record<string, unknown> = {};
  if (spec.kind === 'roles') {
    base['type'] = 'object';
    base['x-devweft-roles'] = 'RolesConfig v1 (see docs/architecture/UX-API-CONTRACTS.md)';
  } else if (spec.kind === 'string') base['type'] = 'string';
  else if (spec.kind === 'number') {
    base['type'] = 'number';
    if (spec.minimum !== undefined) base['minimum'] = spec.minimum;
  } else if (spec.kind === 'boolean') base['type'] = 'boolean';
  else if (spec.kind === 'string-enum') base['enum'] = [...(spec.enumValues ?? [])];
  else if (spec.kind === 'string-array') base['items'] = { type: 'string' };
  base['default'] = spec.default;
  if (spec.trust) {
    if (spec.trust.kind === 'set-subset') base['x-devweft-wider'] = 'superset';
    else if (spec.trust.kind === 'max-number') base['x-devweft-wider'] = 'higher';
    else if (spec.trust.kind === 'min-number') base['x-devweft-wider'] = 'lower';
    else if (spec.trust.kind === 'roles-tighten') base['x-devweft-wider'] = 'wider-chain-or-looser-rule';
    else if (spec.trust.kind === 'user-only') base['x-devweft-wider'] = 'user-only';
    else base['x-devweft-wider'] = [...spec.trust.order];
  }
  return base;
}

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '::1']);

function isLoopbackBaseUrl(value: string): boolean {
  if (value === '') return true;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return false;
  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  return LOOPBACK_HOSTS.has(host);
}

/** Loopback check for `gatewayBaseUrl` values (empty = no gateway). */
export function isValidGatewayBaseUrl(value: string): boolean {
  return isLoopbackBaseUrl(value);
}

/** The JSON Schema document published with DevWeft, generated from KEY_SPECS. */
export function configSchemaDocument(): Record<string, unknown> {
  const properties: Record<string, unknown> = {
    $schema: { const: CONFIG_SCHEMA_ID },
  };
  for (const spec of KEY_SPECS) properties[spec.key] = jsonSchemaFor(spec);
  return {
    $schema: 'http://json-schema.org/draft-07/schema#',
    type: 'object',
    additionalProperties: false,
    required: ['$schema'],
    properties,
  };
}
