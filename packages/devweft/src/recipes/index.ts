// Starter recipes port (M9-05, ADR-041 decision 4): pure validation,
// planning and export builders over the fixed UX-API-CONTRACTS shapes.
// No I/O here — the serve handler owns the writes (validated config
// setters, the confirmed overlay writer) and the clock. Other modules
// import only `index.ts`.
//
// A recipe never marks a model free by itself: plan lists every
// `claimedFree` entry whose evidence cannot back a zero cost as
// unverified, and `buildOverlayEntry` writes those with unknown cost.

import { KEY_SPECS, validateConfigObject } from '../config/index.ts';
import type { ReviewedOverlayEntry } from '../models/index.ts';
import { validateOverlayEntry } from '../models/index.ts';
import type { DiscoveryReport } from '../discovery/index.ts';
import { assignmentFor, validateRolesConfig } from '../roles/index.ts';
import type { RolesConfig } from '../roles/index.ts';
import { BUNDLED_RECIPES } from './bundled.ts';

/** Machine state a plan is computed against (supplied by the caller). */
export interface MachineState {
  /** Effective config values (only the keys the caller resolved). */
  config: Record<string, unknown>;
  /** Effective roles configuration. */
  roles: RolesConfig;
  /** `provider/model` keys already stored in the reviewed overlay. */
  overlayKeys: readonly string[];
  /** Present requirement keys, `kind:id` (built by the caller). */
  present: ReadonlySet<string>;
  /**
   * Cached discovery report (CORRECTION 1): gateway/local-server
   * endpoints come from here, not from a recipe's default port. Absent
   * (or a nullish report) means no discovery has run: the planner falls
   * back to each recipe's configured defaults and keeps the missing
   * entries. Pure input — the caller injects a report; the planner
   * never probes the network itself.
   */
  discovery?: DiscoveryReport | null | undefined;
}

export type RecipeAudience = 'student' | 'learner' | 'professional' | 'team';
export type RecipeCostClass = 'free' | 'mixed' | 'paid';

export interface RecipeRequirement {
  kind: 'agent' | 'gateway' | 'local-server' | 'key';
  id: string;
  optional: boolean;
}

export interface RecipeOverlayEntry {
  provider: string;
  model: string;
  access: string;
  claimedFree: boolean;
  evidence: string;
  evidenceUrl: string | null;
}

export interface RecipeSummary {
  id: string;
  name: string;
  tagline: string;
  audience: RecipeAudience;
  costClass: RecipeCostClass;
  evidenceDate: string;
}

export interface Recipe extends RecipeSummary {
  description: string;
  requires: RecipeRequirement[];
  config: Record<string, unknown>;
  roles: RolesConfig;
  overlayEntries: RecipeOverlayEntry[];
  /** Ordered runner choices; planning takes the first one discovery lists. */
  runnerCandidates?: RecipeOverlayEntry[] | undefined;
}

export interface RecipePlanChange {
  kind: 'config' | 'roles' | 'overlay';
  key: string;
  from: unknown;
  to: unknown;
  /** Set on the overlay change chosen from `runnerCandidates`. */
  runner?: { source: string | null } | undefined;
}

export interface RecipePlanMissing {
  kind: string;
  id: string;
  fix: string;
}

export interface RecipePlan {
  planId: string;
  recipeId: string;
  changes: RecipePlanChange[];
  missing: RecipePlanMissing[];
  unverifiedFree: string[];
  /**
   * Plain-language hints carried with the plan (CORRECTION 1): a
   * discovered gateway that answered but needs a vault key. Serialised
   * on the wire (`RecipePlan` contract shape is extended, not broken:
   * every older field keeps its meaning). Absent/empty when nothing
   * applies.
   */
  hints?: string[] | undefined;
}

export interface PlanRecipeOptions {
  now?: (() => number) | undefined;
  /** Plan-id seam for tests; defaults to a timestamp+recipe id. */
  planId?: (() => string) | undefined;
}

/** The five bundled recipe ids, in shipped order. */
export const BUNDLED_RECIPE_IDS = [
  'free-student',
  'offline-private',
  'omniroute-gateway',
  'magpie-gateway',
  'subscription-power-user',
] as const;

const RECIPE_KEYS = new Set([
  'id', 'name', 'tagline', 'description', 'audience', 'costClass',
  'evidenceDate', 'requires', 'config', 'roles', 'overlayEntries', 'runnerCandidates',
]);
const REQUIRE_KINDS = new Set(['agent', 'gateway', 'local-server', 'key']);
const AUDIENCES = new Set(['student', 'learner', 'professional', 'team']);
const COST_CLASSES = new Set(['free', 'mixed', 'paid']);
const SLUG_RE = /^[a-z0-9][a-z0-9-]*$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value !== '';
}

function isHttpUrl(value: unknown): boolean {
  if (typeof value !== 'string') return false;
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

/** Schema and evidence rules for one overlay or runner-candidate entry. */
function entryIssues(raw: unknown, at: string, runner: boolean): string[] {
  const issues: string[] = [];
  if (!isPlainObject(raw)) {
    issues.push(`${at} must be an object`);
    return issues;
  }
  for (const key of Object.keys(raw)) {
    if (key !== 'provider' && key !== 'model' && key !== 'access' && key !== 'claimedFree' && key !== 'evidence' && key !== 'evidenceUrl') {
      issues.push(`unknown key "${key}" in ${at}`);
    }
  }
  if (!isNonEmptyString(raw.provider)) issues.push(`${at}.provider must be a non-empty string`);
  if (!isNonEmptyString(raw.model)) issues.push(`${at}.model must be a non-empty string`);
  if (!isNonEmptyString(raw.access)) issues.push(`${at}.access must be a non-empty string`);
  if (typeof raw.claimedFree !== 'boolean') issues.push(`${at}.claimedFree must be a boolean`);
  if (!isNonEmptyString(raw.evidence)) issues.push(`${at}.evidence must be a non-empty string`);
  if (raw.evidenceUrl !== null && !isHttpUrl(raw.evidenceUrl)) {
    issues.push(`${at}.evidenceUrl must be an http(s) URL or null`);
  }
  // A claimed-free non-local entry needs the public source that
  // states it; local access is free by class (ADR-021) and has no
  // price page to cite.
  if (raw.claimedFree === true && raw.evidenceUrl === null && (runner || raw.access !== 'local')) {
    issues.push(`${at}.claimedFree requires an evidenceUrl`);
  }
  // The loader rules apply to the stored shape as well.
  const probe = buildOverlayEntry(raw as unknown as RecipeOverlayEntry);
  const checked = validateOverlayEntry(probe);
  for (const issue of checked.issues) issues.push(`${at}: ${issue}`);
  if (checked.gateway) issues.push(`${at}: gateway-route-evidence-required`);
  return issues;
}

/**
 * Validate a candidate recipe against the recipe schema (M9-05 D3):
 * unknown keys refused at every level, contract enums enforced, the
 * `config` block validated through the config schema, `roles` through
 * the roles validator, and each overlay entry through the shared
 * overlay entry rules. Returns every issue (empty = valid).
 */
export function validateRecipe(value: unknown): string[] {
  const issues: string[] = [];
  if (!isPlainObject(value)) return ['recipe must be an object'];
  for (const key of Object.keys(value)) {
    if (!RECIPE_KEYS.has(key)) issues.push(`unknown key "${key}" in recipe`);
  }
  if (!isNonEmptyString(value.id) || !SLUG_RE.test(value.id)) issues.push('id must be a slug');
  if (!isNonEmptyString(value.name)) issues.push('name must be a non-empty string');
  if (!isNonEmptyString(value.tagline)) issues.push('tagline must be a non-empty string');
  if (!isNonEmptyString(value.description)) issues.push('description must be a non-empty string');
  if (typeof value.audience !== 'string' || !AUDIENCES.has(value.audience)) {
    issues.push(`audience must be one of: ${[...AUDIENCES].join(', ')}`);
  }
  if (typeof value.costClass !== 'string' || !COST_CLASSES.has(value.costClass)) {
    issues.push(`costClass must be one of: ${[...COST_CLASSES].join(', ')}`);
  }
  if (typeof value.evidenceDate !== 'string' || !DATE_RE.test(value.evidenceDate)) {
    issues.push('evidenceDate must be an ISO date (YYYY-MM-DD)');
  }

  const requires = value.requires;
  if (!Array.isArray(requires)) {
    issues.push('requires must be an array');
  } else {
    requires.forEach((raw, i) => {
      const at = `requires[${i}]`;
      if (!isPlainObject(raw)) {
        issues.push(`${at} must be an object`);
        return;
      }
      for (const key of Object.keys(raw)) {
        if (key !== 'kind' && key !== 'id' && key !== 'optional') issues.push(`unknown key "${key}" in ${at}`);
      }
      if (typeof raw.kind !== 'string' || !REQUIRE_KINDS.has(raw.kind)) {
        issues.push(`${at}.kind must be one of: agent, gateway, local-server, key`);
      }
      if (!isNonEmptyString(raw.id)) issues.push(`${at}.id must be a non-empty string`);
      if (typeof raw.optional !== 'boolean') issues.push(`${at}.optional must be a boolean`);
    });
  }

  const config = value.config;
  if (!isPlainObject(config)) {
    issues.push('config must be an object');
  } else {
    const candidate: Record<string, unknown> = { $schema: 'urn:devweft:schema:config:v1', ...config };
    for (const issue of validateConfigObject('recipe.json', candidate)) {
      issues.push(`config.${issue.key}: ${issue.message}`);
    }
    for (const key of Object.keys(config)) {
      if (!KEY_SPECS.some((s) => s.key === key)) issues.push(`unknown key "${key}" in config`);
    }
  }

  for (const issue of validateRolesConfig(value.roles)) {
    issues.push(`roles: ${issue}`);
  }

  if (!Array.isArray(value.overlayEntries)) {
    issues.push('overlayEntries must be an array');
  } else {
    value.overlayEntries.forEach((raw, i) => issues.push(...entryIssues(raw, `overlayEntries[${i}]`, false)));
  }
  const candidates = value.runnerCandidates;
  if (candidates !== undefined) {
    if (!Array.isArray(candidates)) issues.push('runnerCandidates must be an array');
    else candidates.forEach((raw, i) => issues.push(...entryIssues(raw, `runnerCandidates[${i}]`, true)));
  }
  return issues;
}

/** The bundled recipes (embedded copies; the JSON files are canonical). */
export function bundledRecipes(): Recipe[] {
  return BUNDLED_RECIPES.map((r) => structuredClone(r));
}

export function recipeIds(recipes: readonly Recipe[]): string[] {
  return recipes.map((r) => r.id);
}

export function summarizeRecipe(recipe: Recipe): RecipeSummary {
  return {
    id: recipe.id,
    name: recipe.name,
    tagline: recipe.tagline,
    audience: recipe.audience,
    costClass: recipe.costClass,
    evidenceDate: recipe.evidenceDate,
  };
}

function fixFor(req: RecipeRequirement): string {
  switch (req.kind) {
    case 'agent': return `install the ${req.id} CLI and sign in (see the setup docs)`;
    case 'gateway': return `run the ${req.id} gateway on loopback and point gatewayBaseUrl at it`;
    case 'local-server': return `start a local model server (${req.id}) on loopback`;
    case 'key': return `add the ${req.id} API key to the key vault`;
  }
}

/** Whether a claimed-free entry's evidence can back a zero cost. */
export function isVerifiedFree(entry: RecipeOverlayEntry): boolean {
  if (!entry.claimedFree) return false;
  // Local access is free by class (ADR-021), whatever the evidence says.
  if (entry.access === 'local') return true;
  // `free-tier` access with a stated free claim: zero cost is only
  // backed when the entry itself carries no cost figures (schema
  // entries carry none) — the claim is then recorded as zero input/
  // output only when the access class is free-tier.
  return entry.access === 'free-tier';
}

/**
 * Build the stored overlay entry for a recipe overlay entry (M9-05 D4):
 * verified-free entries get zero cost; every other entry gets unknown
 * cost (absent), never zero.
 *
 * Review fields stay truthful (CORRECTION 1): when the caller stamps
 * the entry with the confirming principal and the apply-time clock,
 * `reviewedBy`/`reviewedAt` carry that stamp and the recipe id lives
 * in the evidence text (`recipe:<id>`), because the stored shape has
 * no source field. Called without a stamp (schema probing, plan
 * preview), the review fields stay as the recipe's own placeholders —
 * such an entry is never written; only the confirmed writer stamps it.
 */
export function buildOverlayEntry(
  entry: RecipeOverlayEntry,
  stamp?: { reviewedBy: string; reviewedAt: string; recipeId: string },
): ReviewedOverlayEntry {
  const verified = isVerifiedFree(entry);
  const evidence = stamp ? `${entry.evidence}\nrecipe:${stamp.recipeId}` : entry.evidence;
  return {
    provider: entry.provider,
    model: entry.model,
    access: entry.access,
    cost: verified ? { input: 0, output: 0 } : undefined,
    limit: undefined,
    toolCall: true,
    trainsOnPrompts: undefined,
    reviewedBy: stamp ? stamp.reviewedBy : 'recipe',
    reviewedAt: stamp ? stamp.reviewedAt : '1970-01-01T00:00:00.000Z',
    evidence,
  };
}

function deepEqual(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/**
 * One discovered endpoint for a requirement id, from the cached
 * discovery report (CORRECTION 1). `null` when discovery has no
 * reachable endpoint for it. Pure: reads only `report`.
 */
export function discoveredEndpoint(
  report: DiscoveryReport | null | undefined,
  kind: string,
  id: string,
): { url: string; authRequired: boolean } | null {
  if (!report) return null;
  const browse = (id: string, url: string | null, reachable: boolean, authRequired: boolean | undefined): { url: string; authRequired: boolean } | null => {
    if (!id || !url || !reachable) return null;
    return { url, authRequired: authRequired === true };
  };
  if (kind === 'gateway') {
    for (const g of report.gateways ?? []) {
      if (g.id !== id) continue;
      const hit = browse(g.id, g.url, g.reachable, g.authRequired);
      if (hit) return hit;
    }
    return null;
  }
  if (kind === 'local-server') {
    for (const s of report.localServers ?? []) {
      if (s.id !== id) continue;
      const hit = browse(s.id, s.url, s.reachable, s.authRequired);
      if (hit) return hit;
    }
    return null;
  }
  return null;
}

/** The discovered gateway URL a plan should carry, or `null` (fall back to the recipe default). */
function discoveredGatewayUrl(report: DiscoveryReport | null | undefined, id: string): { url: string; authRequired: boolean } | null {
  return discoveredEndpoint(report, 'gateway', id);
}

/**
 * Pure dry run (M9-05 D4): diff the recipe against the machine state,
 * name each missing requirement with a fix, and list unverified free
 * claims. Writes nothing and mutates nothing.
 *
 * Endpoint URLs come from the injected discovery report (CORRECTION 1):
 * a reachable gateway/local server replaces the recipe's configured
 * `gatewayBaseUrl` default and satisfies that requirement; an
 * auth-required endpoint adds a key hint. Without a reachable
 * discovered endpoint the recipe default stands and the requirement
 * stays missing.
 */
export function planRecipe(recipe: Recipe, machine: MachineState, options: PlanRecipeOptions = {}): RecipePlan {
  const changes: RecipePlanChange[] = [];
  const hints: string[] = [];
  const report = machine.discovery ?? null;
  const effectiveConfig: Record<string, unknown> = { ...recipe.config };

  // Gateway endpoints: the discovered URL wins over the recipe's
  // configured default; the requirement is satisfied by reachability.
  for (const req of recipe.requires) {
    if (req.kind !== 'gateway') continue;
    const hit = discoveredGatewayUrl(report, req.id);
    if (hit) {
      effectiveConfig.gatewayBaseUrl = hit.url;
      if (hit.authRequired) hints.push(`needs a key: devweft key add ${req.id}`);
    }
  }
  // Local servers: an offline recipe names a server, not a config key —
  // a reachable one satisfies the requirement and auth adds its hint.
  for (const req of recipe.requires) {
    if (req.kind !== 'local-server') continue;
    const hit = discoveredEndpoint(report, 'local-server', req.id);
    if (hit && hit.authRequired) hints.push(`needs a key: devweft key add ${req.id}`);
  }

  for (const [key, to] of Object.entries(effectiveConfig)) {
    const from = machine.config[key];
    if (!deepEqual(from, to)) changes.push({ kind: 'config', key, from: from ?? null, to });
  }
  // Compare with defaults filled: a stored egmReview 'off' equals an absent one.
  const filled = (r: RolesConfig): RolesConfig => ({ ...r, assignments: r.assignments.map((a) => assignmentFor(r, a.role)) });
  if (!deepEqual(filled(machine.roles), filled(recipe.roles))) {
    changes.push({ kind: 'roles', key: 'roles', from: machine.roles, to: recipe.roles });
  }
  const stored = new Set(machine.overlayKeys);
  for (const entry of recipe.overlayEntries) {
    const key = `${entry.provider}/${entry.model}`;
    if (!stored.has(key)) {
      changes.push({ kind: 'overlay', key, from: null, to: buildOverlayEntry(entry) });
    }
  }
  const missing: RecipePlanMissing[] = [];
  for (const req of recipe.requires) {
    if (req.optional) continue;
    // CORRECTION 1: with a discovery report present, gateway/local-server
    // satisfaction is reachability alone — an unreachable discovered
    // endpoint keeps the missing entry beside the recipe default URL.
    // Without a report, the caller's `present` set decides (the
    // pre-correction behaviour, kept for direct planner use).
    // An agent the Detect step found installed (even off PATH, e.g. ~/.opencode/bin) satisfies the requirement.
    const discovered = discoveredEndpoint(report, req.kind, req.id) !== null
      || (req.kind === 'agent' && (report?.agents ?? []).some((a) => a.id === req.id && a.installed));
    const fromDiscovery = report !== null && (req.kind === 'gateway' || req.kind === 'local-server');
    const satisfied = fromDiscovery ? discovered : (discovered || machine.present.has(`${req.kind}:${req.id}`));
    if (!satisfied) {
      missing.push({ kind: req.kind, id: req.id, fix: fixFor(req) });
    }
  }
  if (recipe.runnerCandidates && recipe.runnerCandidates.length > 0) {
    const listed = new Set((report?.agents ?? [])
      .filter((a) => a.installed && recipe.requires.some((r) => r.kind === 'agent' && r.id === a.id))
      .flatMap((a) => a.models));
    const pick = recipe.runnerCandidates.find((e) => listed.has(`${e.provider}/${e.model}`));
    if (!pick) {
      missing.push({
        kind: 'runner',
        id: 'free-model',
        fix: 'no free model from this recipe is listed by `opencode models`; add one (then run `devweft setup detect --refresh`) or use the OmniRoute recipe',
      });
    } else {
      const key = `${pick.provider}/${pick.model}`;
      const allowed = machine.config.allowedRunners;
      // A stored entry that is not yet allowed still needs the apply to list it.
      if (!stored.has(key) || !(Array.isArray(allowed) && allowed.includes(key))) {
        changes.push({ kind: 'overlay', key, from: null, to: buildOverlayEntry(pick), runner: { source: pick.evidenceUrl } });
      }
    }
  }
  const unverifiedFree = [...recipe.overlayEntries, ...(recipe.runnerCandidates ?? [])]
    .filter((e) => e.claimedFree && !isVerifiedFree(e))
    .map((e) => `${e.provider}/${e.model}`);
  const now = (options.now ?? Date.now)();
  const planId = (options.planId ?? (() => `${recipe.id}-${now}`))();
  const plan: RecipePlan = { planId, recipeId: recipe.id, changes, missing, unverifiedFree };
  if (hints.length > 0) plan.hints = hints;
  return plan;
}

/**
 * Build a secret-free export recipe from the current effective setup
 * (M9-05 D7): config values, roles and overlay entries only — no token,
 * secret or credential exists in any of them.
 */
export function buildExportRecipe(input: {
  config: Record<string, unknown>;
  roles: RolesConfig;
  overlayEntries: readonly ReviewedOverlayEntry[];
  now?: (() => number) | undefined;
  id?: string | undefined;
}): Recipe {
  const now = (input.now ?? Date.now)();
  const config: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input.config)) {
    if (KEY_SPECS.some((s) => s.key === key)) config[key] = value;
  }
  return {
    id: input.id ?? 'owner-setup',
    name: 'My setup',
    tagline: 'Exported current setup (no secrets)',
    description: 'Exported by `devweft recipe export`: effective config, roles and reviewed overlay entries. Contains no secrets.',
    audience: 'professional',
    costClass: 'mixed',
    evidenceDate: new Date(now).toISOString().slice(0, 10),
    requires: [],
    config,
    roles: structuredClone(input.roles),
    overlayEntries: input.overlayEntries.map((e) => ({
      provider: e.provider,
      model: e.model,
      access: e.access,
      claimedFree: e.cost?.input === 0 && e.cost?.output === 0,
      evidence: e.evidence,
      evidenceUrl: null,
    })),
  };
}
