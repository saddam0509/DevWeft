// Resolution (ADR-031): defaults < user file < project file < flags, with
// the tighten-only rule for project trust settings. File paths are
// parameters; the platform module is wired in by M1-11. The widening
// approval lives in the main store: this module computes the (project,
// hash) binding and consults the injected approver, never storing anything.

import { readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { KEY_SPECS, presetValues, specFor, type ConfigKey } from './schema.ts';
import { validateConfigText, type ConfigIssue } from './validate.ts';
import { ROLE_IDS } from '../roles/index.ts';
import type { RolesConfig } from '../roles/index.ts';

export type { RolesConfig } from '../roles/index.ts';

export type ConfigValue = string | number | boolean | string[] | RolesConfig;
export type ConfigSource = 'default' | 'user' | 'project' | 'flag';

export interface WideningReport {
  readonly key: ConfigKey;
  readonly userValue: ConfigValue;
  readonly projectValue: ConfigValue;
  readonly hash: string;
  readonly approved: boolean;
}

export interface ConfigExplain {
  readonly value: ConfigValue;
  readonly source: ConfigSource;
  readonly ignoredWidening?: WideningReport;
}

export class ConfigError extends Error {
  readonly issues: readonly ConfigIssue[];
  constructor(issues: readonly ConfigIssue[]) {
    super(issues.map((i) => `${i.file}: ${i.code} at ${i.key || '(root)'} — ${i.message}`).join('; '));
    this.name = 'ConfigError';
    this.issues = issues;
  }
}

export interface LoadConfigOptions {
  readonly userFile: string;
  readonly projectFile?: string;
  readonly projectId?: string;
  readonly flags?: Partial<Record<ConfigKey, ConfigValue>>;
  readonly isWideningApproved?: (projectId: string, hash: string) => boolean;
}

function copyValue(v: ConfigValue): ConfigValue {
  if (Array.isArray(v)) return [...v];
  // M9-04: the roles object is copied structurally so callers can never
  // mutate the resolved layer (or the built-in default) through a get().
  if (typeof v === 'object' && v !== null) {
    return JSON.parse(JSON.stringify(v)) as ConfigValue;
  }
  return v;
}

function readLayer(file: string): Partial<Record<ConfigKey, ConfigValue>> {
  if (!existsSync(file)) return {};
  const text = readFileSync(file, 'utf8');
  const issues = validateConfigText(file, text);
  if (issues.length > 0) throw new ConfigError(issues);
  const parsed = JSON.parse(text) as Record<string, unknown>;
  const layer: Partial<Record<ConfigKey, ConfigValue>> = {};
  for (const spec of KEY_SPECS) {
    if (spec.key in parsed) layer[spec.key] = parsed[spec.key] as ConfigValue;
  }
  return layer;
}

function isWider(key: ConfigKey, userValue: ConfigValue, projectValue: ConfigValue): boolean {
  const spec = specFor(key);
  if (!spec?.trust) return false;
  const t = spec.trust;
  if (t.kind === 'roles-tighten') {
    // M9-04 D3: wider = any role whose project chain adds a key the user
    // chain lacks, whose rules are looser (freeOnly true→false, ceiling
    // null→value or higher, requireToolCalls true→false), or a role the
    // user disabled that the project enables.
    return rolesWider(userValue as RolesConfig, projectValue as RolesConfig);
  }
  if (t.kind === 'set-subset') {
    const user = new Set(userValue as string[]);
    return (projectValue as string[]).some((x) => !user.has(x));
  }
  if (t.kind === 'max-number') {
    return (projectValue as number) > (userValue as number);
  }
  if (t.kind === 'min-number') {
    // Wider = lower (M3-09 stallMinutes): a project value below the user
    // value tightens a safety threshold the user set, so it is the
    // widening direction and is refused/ignored without approval.
    return (projectValue as number) < (userValue as number);
  }
  if (t.kind === 'user-only') {
    // A project value may be present but never applies: any project value
    // that differs counts as widening that is ignored and reported.
    return String(projectValue) !== String(userValue);
  }
  // order: wider = earlier in the declared order (index 0 is widest)
  const ui = t.order.indexOf(String(userValue));
  const pi = t.order.indexOf(String(projectValue));
  return pi >= 0 && ui >= 0 && pi < ui;
}

function wideningHash(entries: ReadonlyArray<{ key: string; userValue: ConfigValue; projectValue: ConfigValue }>): string {
  const obj: Record<string, { from: ConfigValue; to: ConfigValue }> = {};
  for (const e of [...entries].sort((a, b) => a.key.localeCompare(b.key))) {
    obj[e.key] = {
      from: Array.isArray(e.userValue) ? [...new Set(e.userValue)].sort() : e.userValue,
      to: Array.isArray(e.projectValue) ? [...new Set(e.projectValue)].sort() : e.projectValue,
    };
  }
  return createHash('sha256').update(JSON.stringify(obj)).digest('hex');
}

/**
 * M9-04 D3 roles tighten-only comparison. Roles absent from a layer use
 * the permissive default (enabled, empty chain), matching
 * `assignmentFor` in the roles port.
 */
function rolesWider(userValue: RolesConfig, projectValue: RolesConfig): boolean {
  const byRole = (config: RolesConfig, role: string) =>
    config.assignments.find((a) => a.role === role);
  for (const role of ROLE_IDS) {
    const user = byRole(userValue, role);
    const project = byRole(projectValue, role);
    if (!project) continue;
    if (!user) {
      // Project sets a role the user left at the permissive default:
      // tightening means enabled=false or a narrower-than-empty chain —
      // an empty enabled chain equals the default, so only a disabled
      // role or a non-empty chain with rules that… an enabled non-empty
      // chain ADDS keys the default lacks: widening only if the user
      // default would have allowed more. Empty chain = default, so a
      // project chain here is a restriction (subset of all candidates):
      // not widening. Rules looser than permissive do not exist.
      continue;
    }
    if (!user.enabled && project.enabled) return true;
    const userChain = new Set(user.chain);
    if (project.chain.some((key) => !userChain.has(key))) return true;
    if (user.rules.freeOnly && !project.rules.freeOnly) return true;
    if (user.rules.requireToolCalls && !project.rules.requireToolCalls) return true;
    const userCeiling = user.rules.budgetCeiling;
    const projectCeiling = project.rules.budgetCeiling;
    if (userCeiling !== null && (projectCeiling === null || projectCeiling > userCeiling)) return true;
    if (userCeiling === null && projectCeiling !== null) {
      // null (unlimited) → finite is tightening, not widening.
    }
  }
  return false;
}

export class Config {
  readonly #effective = new Map<ConfigKey, ConfigExplain>();
  readonly widenings: readonly WideningReport[];

  constructor(effective: Map<ConfigKey, ConfigExplain>, widenings: readonly WideningReport[]) {
    this.#effective = effective;
    this.widenings = widenings;
  }

  get<K extends ConfigKey>(key: K): ConfigValue {
    const spec = specFor(key);
    if (!spec) throw new ConfigError([{ file: '', key: String(key), code: 'unknown-key', message: `unknown config key "${String(key)}"` }]);
    const entry = this.#effective.get(key);
    return copyValue(entry ? entry.value : (spec.default as ConfigValue));
  }

  explain(key: ConfigKey): ConfigExplain {
    const spec = specFor(key);
    if (!spec) throw new ConfigError([{ file: '', key: String(key), code: 'unknown-key', message: `unknown config key "${String(key)}"` }]);
    const entry = this.#effective.get(key);
    if (!entry) return { value: copyValue(spec.default as ConfigValue), source: 'default' };
    return {
      value: copyValue(entry.value),
      source: entry.source,
      ...(entry.ignoredWidening ? { ignoredWidening: entry.ignoredWidening } : {}),
    };
  }

  explainAll(): Record<ConfigKey, ConfigExplain> {
    const out = {} as Record<ConfigKey, ConfigExplain>;
    for (const spec of KEY_SPECS) out[spec.key] = this.explain(spec.key);
    return out;
  }
}

/** Loads and resolves the user and project layers plus one-invocation flags. */
export function loadConfig(options: LoadConfigOptions): Config {
  const user = readLayer(options.userFile);
  const project = options.projectFile ? readLayer(options.projectFile) : {};
  const projectId = options.projectId ?? '';
  const flags = options.flags ?? {};

  const userLayerValue = (key: ConfigKey): ConfigValue => {
    const spec = specFor(key) as NonNullable<ReturnType<typeof specFor>>;
    return user[key] ?? (spec.default as ConfigValue);
  };

  // First pass: find widening directly-set trust keys and their shared hash.
  const wideningEntries: Array<{ key: ConfigKey; userValue: ConfigValue; projectValue: ConfigValue; hash: string }> = [];
  for (const spec of KEY_SPECS) {
    const key = spec.key;
    const pv = project[key];
    if (pv === undefined || (flags[key] !== undefined)) continue;
    const uv = userLayerValue(key);
    if (isWider(key, uv, pv)) {
      wideningEntries.push({ key, userValue: copyValue(uv), projectValue: copyValue(pv), hash: '' });
    }
  }
  const hash = wideningEntries.length > 0 ? wideningHash(wideningEntries) : '';
  const approved = wideningEntries.length > 0 && options.isWideningApproved
    ? options.isWideningApproved(projectId, hash)
    : false;
  const wideningByKey = new Map<ConfigKey, WideningReport>();
  for (const e of wideningEntries) {
    wideningByKey.set(e.key, { key: e.key, userValue: e.userValue, projectValue: e.projectValue, hash, approved });
  }

  // Preset-derived defaults (M6-04, DW-021; ADR-031): the effective `preset`
  // is resolved with the same verdict as the `preset` key itself — a refused
  // project preset derives from the user's preset, an approved one from the
  // project preset — and its derived values apply at the layer the effective
  // preset came from. A directly-set value at a higher-or-equal layer always
  // wins; a derivation at the project layer still goes through the
  // tighten-only gate below (with the shipped table its derivations only
  // tighten or equal, so the gate is defensive).
  const presetFlag = flags['preset'];
  const presetProject = project['preset'];
  const presetUser = user['preset'];
  const presetSpec = specFor('preset') as NonNullable<ReturnType<typeof specFor>>;
  const presetDefault = presetSpec.default as ConfigValue;
  let effectivePreset: ConfigValue = presetDefault;
  let presetSource: ConfigSource = 'default';
  if (presetFlag !== undefined) {
    effectivePreset = copyValue(presetFlag);
    presetSource = 'flag';
  } else if (presetProject !== undefined) {
    const uv = userLayerValue('preset');
    if (isWider('preset', uv, presetProject) && !approved) {
      effectivePreset = copyValue(uv);
      presetSource = uv === presetDefault && presetUser === undefined ? 'default' : 'user';
    } else {
      effectivePreset = copyValue(presetProject);
      presetSource = 'project';
    }
  } else if (presetUser !== undefined) {
    effectivePreset = copyValue(presetUser);
    presetSource = 'user';
  }
  const derived = presetValues(effectivePreset);
  const derivedAt: ConfigSource = presetSource;
  const derivedValue = (key: ConfigKey): ConfigValue | undefined => {
    if (derived === undefined) return undefined;
    return derived[key as keyof typeof derived] as ConfigValue | undefined;
  };
  // Defensive tighten-only check for project-layer derivations (unreachable
  // with the shipped table: `student` derives only tightening-or-equal
  // values, `standard` derives only the trustless `learning` key).
  const derivedWidenings: Array<{ key: ConfigKey; userValue: ConfigValue; projectValue: ConfigValue; hash: string }> = [];
  let derivedApproved = approved;
  let derivedHash = hash;
  if (derivedAt === 'project' && derived !== undefined) {
    for (const spec of KEY_SPECS) {
      const key = spec.key;
      if (project[key] !== undefined || flags[key] !== undefined) continue;
      const dv = derivedValue(key);
      if (dv === undefined) continue;
      const uv = userLayerValue(key);
      if (isWider(key, uv, dv)) {
        derivedWidenings.push({ key, userValue: copyValue(uv), projectValue: copyValue(dv), hash: '' });
      }
    }
    if (derivedWidenings.length > 0) {
      const all = [...wideningEntries, ...derivedWidenings];
      derivedHash = wideningHash(all);
      derivedApproved = options.isWideningApproved
        ? options.isWideningApproved(projectId, derivedHash)
        : false;
      for (const e of derivedWidenings) {
        wideningByKey.set(e.key, { key: e.key, userValue: e.userValue, projectValue: e.projectValue, hash: derivedHash, approved: derivedApproved });
      }
    }
  }
  const derivedBlocked = (key: ConfigKey): boolean =>
    derivedWidenings.some((e) => e.key === key) && !derivedApproved;

  const effective = new Map<ConfigKey, ConfigExplain>();
  for (const spec of KEY_SPECS) {
    const key = spec.key;
    if (flags[key] !== undefined) {
      effective.set(key, { value: copyValue(flags[key] as ConfigValue), source: 'flag' });
      continue;
    }
    // Flag-layer derivation outranks project/user direct values by precedence.
    if (derivedAt === 'flag' && derivedValue(key) !== undefined) {
      effective.set(key, { value: copyValue(derivedValue(key) as ConfigValue), source: 'flag' });
      continue;
    }
    const widening = wideningByKey.get(key);
    if (widening) {
      if (widening.approved) {
        effective.set(key, { value: copyValue(widening.projectValue), source: 'project', ignoredWidening: widening });
      } else {
        const uv = userLayerValue(key);
        effective.set(key, {
          value: copyValue(uv),
          source: user[key] !== undefined ? 'user' : 'default',
          ignoredWidening: widening,
        });
      }
      continue;
    }
    const pv = project[key];
    if (pv !== undefined) {
      effective.set(key, { value: copyValue(pv), source: 'project' });
      continue;
    }
    if (derivedAt === 'project' && derivedValue(key) !== undefined && !derivedBlocked(key)) {
      effective.set(key, { value: copyValue(derivedValue(key) as ConfigValue), source: 'project' });
      continue;
    }
    const uv = user[key];
    if (uv !== undefined) {
      effective.set(key, { value: copyValue(uv), source: 'user' });
      continue;
    }
    if (derivedAt === 'user' && derivedValue(key) !== undefined) {
      effective.set(key, { value: copyValue(derivedValue(key) as ConfigValue), source: 'user' });
    } else if (derivedAt === 'default' && derivedValue(key) !== undefined) {
      effective.set(key, { value: copyValue(derivedValue(key) as ConfigValue), source: 'default' });
    }
  }

  return new Config(effective, [...wideningByKey.values()]);
}
