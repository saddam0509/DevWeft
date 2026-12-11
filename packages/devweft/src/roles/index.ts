// Roles designer port (ADR-041 decision 6; DW-011; ADR-021, ADR-031):
// pure, deterministic, no I/O. Other modules import only `index.ts`.
// `previewRoles` composes the existing `eligible()` verdicts with
// per-role rules (free-only, budget ceiling, tool calls required)
// *outside* `eligible()`, so the closed reason set of provider
// eligibility is untouched: rule reasons are roles-local strings
// appended after eligible()'s canonical reasons. An empty chain
// reproduces today's behaviour through merit `rank()`.

import { eligible, priceClass } from '../models/index.ts';
import type { Candidate, EligibilityContext, Reason } from '../models/index.ts';
import { rank } from '../ranking/index.ts';
import type { RankContext } from '../ranking/index.ts';

/** The six designer roles (UX-API-CONTRACTS). */
export const ROLE_IDS = ['architect', 'planner', 'coder', 'reviewer', 'tester', 'docs'] as const;

export type RoleId = (typeof ROLE_IDS)[number];

/** M10-02 (ADR-042): when an EGM review runs for the reviewer role. */
export type EgmReviewMode = 'off' | 'before-start';

export interface RoleRules {
  freeOnly: boolean;
  budgetCeiling: number | null;
  requireToolCalls: boolean;
  /**
   * M10-02: `before-start` on the reviewer auto-runs an EGM review when
   * a task becomes startable; `off` (default) never auto-starts. This
   * one rule is optional in stored configs (absent ⇒ `off`) so configs
   * written before the rule stay valid; coercion fills it.
   */
  egmReview: EgmReviewMode;
}

export interface RoleAssignment {
  role: RoleId;
  enabled: boolean;
  /** Ordered `provider/model` ids, first = primary. Empty = ranked default. */
  chain: string[];
  rules: RoleRules;
}

export interface RolesConfig {
  version: 1;
  assignments: RoleAssignment[];
}

export interface RolesPreviewFallback {
  model: string;
  eligible: boolean;
  reasons: string[];
}

export interface RolesPreviewRole {
  role: RoleId;
  active: string | null;
  reason: string;
  fallbacks: RolesPreviewFallback[];
}

export interface RolesPreview {
  computedAt: string;
  roles: RolesPreviewRole[];
}

/** Roles-local rule reasons (`over-budget-ceiling`, `price-unknown`). */
export const ROLE_RULE_REASONS = {
  overBudgetCeiling: 'over-budget-ceiling',
  priceUnknown: 'price-unknown',
} as const;

const PERMISSIVE_RULES: RoleRules = { freeOnly: false, budgetCeiling: null, requireToolCalls: false, egmReview: 'off' };

function defaultAssignment(role: RoleId): RoleAssignment {
  return { role, enabled: true, chain: [], rules: { ...PERMISSIVE_RULES } };
}

/**
 * The built-in default: every role enabled, empty chain, permissive
 * rules. The preview of this config reproduces today's behaviour
 * exactly (ranked eligible candidates).
 */
export function defaultRolesConfig(): RolesConfig {
  return { version: 1, assignments: ROLE_IDS.map((role) => defaultAssignment(role)) };
}

/**
 * The assignment (with defaults filled) for one role. Used by wiring
 * that needs a role's chain/rules without a full preview.
 */
export function assignmentFor(config: RolesConfig, role: RoleId): RoleAssignment {
  const found = config.assignments.find((a) => a.role === role);
  if (!found) return defaultAssignment(role);
  return {
    role: found.role,
    enabled: found.enabled,
    chain: [...found.chain],
    // Stored configs predating M10-02 omit egmReview; fill the default.
    rules: { ...found.rules, egmReview: found.rules?.egmReview ?? 'off' },
  };
}

/** The rules for one role, defaulting permissive when unset. */
export function roleRulesFor(config: RolesConfig, role: RoleId): RoleRules {
  return assignmentFor(config, role).rules;
}

/** Validates a candidate `RolesConfig`; returns every issue (empty = valid). */
export function validateRolesConfig(value: unknown): string[] {
  const issues: string[] = [];
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return ['roles config must be an object'];
  }
  const obj = value as Record<string, unknown>;
  for (const key of Object.keys(obj)) {
    if (key !== 'version' && key !== 'assignments') issues.push(`unknown key "${key}" in roles config`);
  }
  if (obj.version !== 1) issues.push('roles config version must be 1');
  const assignments = obj.assignments;
  if (!Array.isArray(assignments)) {
    issues.push('roles assignments must be an array');
    return issues;
  }
  const seen = new Set<string>();
  assignments.forEach((raw, i) => {
    const at = `assignments[${i}]`;
    if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
      issues.push(`${at} must be an object`);
      return;
    }
    const a = raw as Record<string, unknown>;
    for (const key of Object.keys(a)) {
      if (key !== 'role' && key !== 'enabled' && key !== 'chain' && key !== 'rules') {
        issues.push(`unknown key "${key}" in ${at}`);
      }
    }
    const role = a.role;
    if (typeof role !== 'string' || !(ROLE_IDS as readonly string[]).includes(role)) {
      issues.push(`unknown role "${String(role)}" in ${at}`);
    } else if (seen.has(role)) {
      issues.push(`duplicate role "${role}" in assignments`);
    } else {
      seen.add(role);
    }
    if (typeof a.enabled !== 'boolean') issues.push(`${at}.enabled must be a boolean`);
    const chain = a.chain;
    if (!Array.isArray(chain)) {
      issues.push(`${at}.chain must be an array of provider/model ids`);
    } else {
      const chainSeen = new Set<string>();
      chain.forEach((entry, j) => {
        const key = `${at}.chain[${j}]`;
        if (typeof entry !== 'string' || !isProviderModel(entry)) {
          issues.push(`invalid chain entry "${String(entry)}" at ${key}: expected provider/model`);
        } else if (chainSeen.has(entry)) {
          issues.push(`duplicate chain entry "${entry}" at ${at}.chain`);
        } else {
          chainSeen.add(entry);
        }
      });
    }
    const rules = a.rules;
    if (typeof rules !== 'object' || rules === null || Array.isArray(rules)) {
      issues.push(`${at}.rules must be an object`);
      return;
    }
    const r = rules as Record<string, unknown>;
    for (const key of Object.keys(r)) {
      if (key !== 'freeOnly' && key !== 'budgetCeiling' && key !== 'requireToolCalls' && key !== 'egmReview') {
        issues.push(`unknown rule "${key}" in ${at}.rules`);
      }
    }
    // egmReview is the one optional rule (M10-02): absent ⇒ 'off';
    // present but unknown value ⇒ named issue, nothing becomes effective.
    if ('egmReview' in r && r.egmReview !== 'off' && r.egmReview !== 'before-start') {
      issues.push(`${at}.rules.egmReview must be "off" or "before-start"`);
    }
    if (typeof r.freeOnly !== 'boolean') issues.push(`${at}.rules.freeOnly must be a boolean`);
    if (typeof r.requireToolCalls !== 'boolean') issues.push(`${at}.rules.requireToolCalls must be a boolean`);
    const ceiling = r.budgetCeiling;
    if (ceiling !== null && !(typeof ceiling === 'number' && Number.isFinite(ceiling) && ceiling >= 0)) {
      issues.push(`${at}.rules.budgetCeiling must be null or a finite number >= 0`);
    }
  });
  return issues;
}

function isProviderModel(value: string): boolean {
  const slash = value.indexOf('/');
  return slash > 0 && slash < value.length - 1 && !/\s/.test(value);
}

/** Narrow an unknown value to a usable config; invalid input yields the default. */
export function coerceRolesConfig(value: unknown): RolesConfig {
  if (validateRolesConfig(value).length > 0) return defaultRolesConfig();
  const config = value as RolesConfig;
  return {
    version: 1,
    assignments: ROLE_IDS.map((role) => assignmentFor(config, role)),
  };
}

/** Eligibility role mapping: coder/planner/tester/docs run as workers. */
export function eligibilityRoleFor(role: RoleId): EligibilityContext['role'] {
  switch (role) {
    case 'architect': return 'architect';
    case 'reviewer': return 'reviewer';
    default: return 'worker';
  }
}

function candidateKey(candidate: Candidate): string {
  return `${candidate.provider}/${candidate.model}`;
}

/**
 * Role-rule reasons for one candidate, appended after `eligible()`'s
 * canonical reasons. Rules only ever *remove* eligibility; they
 * never make an ineligible candidate eligible.
 */
export function roleRuleReasons(candidate: Candidate, rules: RoleRules, baseReasons: readonly Reason[]): string[] {
  const reasons: string[] = [...baseReasons];
  const entry = candidate.entry;
  const access = candidate.overlay?.access;
  const price = priceClass(entry, access);
  if (rules.freeOnly) {
    if (price === 'paid' && !reasons.includes('spend-paid')) reasons.push('spend-paid');
    else if (price === 'unknown' && !reasons.includes('spend-unknown')) reasons.push('spend-unknown');
  }
  if (rules.budgetCeiling !== null) {
    if (price === 'unknown') {
      reasons.push(ROLE_RULE_REASONS.priceUnknown);
    } else {
      const cost = entry?.cost;
      const total = (cost?.input ?? 0) + (cost?.output ?? 0);
      if (total > rules.budgetCeiling) reasons.push(ROLE_RULE_REASONS.overBudgetCeiling);
    }
  }
  if (rules.requireToolCalls && entry?.tool_call !== true && !reasons.includes('no-tool-calls')) {
    reasons.push('no-tool-calls');
  }
  return reasons;
}

export interface PreviewRolesOptions {
  /** Injectable clock (epoch ms) for `computedAt`; default `Date.now`. */
  now?: (() => number) | undefined;
}

/**
 * Pure preview: for each role (contract order), the first chain
 * member eligible under `eligible()` plus the role's rules wins;
 * an empty chain falls back to `rank()` over the eligible pool
 * (today's behaviour); a disabled role reports `disabled`.
 * `quota` is the caller-built eligibility context (named per the
 * M9-04 task signature); this function reads no clock, file, store
 * or network.
 */
export function previewRoles(
  config: RolesConfig,
  candidates: readonly Candidate[],
  quota: EligibilityContext,
  options: PreviewRolesOptions = {},
): RolesPreview {
  const now = options.now ?? Date.now;
  const byKey = new Map<string, Candidate>();
  for (const candidate of candidates) {
    const key = candidateKey(candidate);
    if (!byKey.has(key)) byKey.set(key, candidate);
  }

  const roles: RolesPreviewRole[] = ROLE_IDS.map((role) => {
    const assignment = assignmentFor(config, role);
    if (!assignment.enabled) {
      return { role, active: null, reason: 'disabled', fallbacks: [] };
    }
    const ctx: EligibilityContext = { ...quota, role: eligibilityRoleFor(role) };
    if (assignment.chain.length === 0) {
      const rankCtx: RankContext = {
        ...ctx,
        requiredCapabilities: [],
        preferenceOrder: [],
        passRates: {},
        headroom: {},
      };
      const ranked = rank(candidates, rankCtx);
      const top = ranked[0];
      if (!top) return { role, active: null, reason: 'ranked-default-none', fallbacks: [] };
      return { role, active: top.key, reason: 'ranked-default', fallbacks: [] };
    }
    const evaluated: RolesPreviewFallback[] = [];
    let active: string | null = null;
    for (const key of assignment.chain) {
      const candidate = byKey.get(key);
      if (!candidate) {
        evaluated.push({ model: key, eligible: false, reasons: ['not-listed'] });
        continue;
      }
      const verdict = eligible(candidate, ctx);
      const reasons = roleRuleReasons(candidate, assignment.rules, verdict.reasons);
      const ok = reasons.length === 0;
      evaluated.push({ model: key, eligible: ok, reasons });
      if (ok && active === null) active = key;
    }
    if (active === null) {
      return { role, active: null, reason: 'chain-blocked', fallbacks: evaluated };
    }
    const at = evaluated.findIndex((f) => f.model === active);
    return {
      role,
      active,
      reason: at === 0 ? 'chain-primary' : 'chain-fallback',
      fallbacks: evaluated.filter((f) => !f.eligible),
    };
  });

  return { computedAt: new Date(now()).toISOString(), roles };
}
