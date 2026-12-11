// Recipes gallery view-model (M10-04, DW-003/DW-005; ADR-041
// decisions 3–4): pure helpers over the /v1/recipes shapes. The server
// stays the authority (schema validation on import, a live plan id for
// apply, per-entry overlay confirmation); these helpers only format
// the plan diff, parse an import file for preview, and build the exact
// request bodies.

export type RecipeAudience = 'student' | 'learner' | 'professional' | 'team';
export type RecipeCostClass = 'free' | 'mixed' | 'paid';

export interface RecipeSummary {
  id: string;
  name: string;
  tagline: string;
  audience: RecipeAudience | string;
  costClass: RecipeCostClass | string;
  evidenceDate: string;
}

export interface RecipeRequirement {
  kind: 'agent' | 'gateway' | 'local-server' | 'key';
  id: string;
  optional: boolean;
}

export interface RecipeOverlayEntryView {
  provider: string;
  model: string;
  access: string;
  claimedFree: boolean;
  evidence: string;
  evidenceUrl: string | null;
}

export interface Recipe extends RecipeSummary {
  description: string;
  requires: RecipeRequirement[];
  config: Record<string, unknown>;
  roles: unknown;
  overlayEntries: RecipeOverlayEntryView[];
}

export interface RecipePlanChange {
  kind: 'config' | 'roles' | 'overlay';
  key: string;
  from: unknown;
  to: unknown;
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
  hints?: string[];
}

/** Requirement labels for one recipe card, from its detail. */
export function recipeRequiresLabel(requires: readonly RecipeRequirement[]): string {
  return requires.length > 0
    ? requires.map((r) => `${r.kind} ${r.id}${r.optional ? ' (optional)' : ''}`).join(', ')
    : 'none listed';
}

/** One recipe card as inert text lines: name + tagline + class + requirements. */
export function recipeCardLines(recipe: RecipeSummary, requires: readonly RecipeRequirement[] = []): string[] {
  return [
    `${recipe.name} — ${recipe.tagline}`,
    `For ${recipe.audience} · ${recipe.costClass} · evidence ${recipe.evidenceDate}`,
    `Requires: ${recipeRequiresLabel(requires)}`,
  ];
}

/** Format one plan value (from/to) as inert display text. */
export function formatPlanValue(value: unknown): string {
  if (value === undefined) return '(unset)';
  if (value === null) return 'null';
  if (typeof value === 'string') return value === '' ? '(empty)' : value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

/** One planned change as a single diff line: kind, key, from → to. */
export function planChangeLine(change: RecipePlanChange): string {
  return `${change.kind} ${change.key}: ${formatPlanValue(change.from)} → ${formatPlanValue(change.to)}`;
}

/** One missing requirement as text: kind, id and its fix. */
export function planMissingLine(missing: RecipePlanMissing): string {
  return `${missing.kind} ${missing.id} — ${missing.fix}`;
}

/** The exact apply body; `confirmOverlay` is true only when ticked (ADR-041 decision 3). */
export function recipeApplyBody(planId: string, confirmOverlay: boolean): { planId: string; confirmOverlay: boolean } {
  return { planId, confirmOverlay: confirmOverlay === true };
}

/** The exact import body. */
export function recipeImportBody(recipe: unknown): { recipe: unknown } {
  return { recipe };
}

export interface RecipeImportPreview {
  ok: true;
  id: string;
  name: string;
  tagline: string;
  audience: string;
  costClass: string;
  evidenceDate: string;
  requiresCount: number;
  configKeys: string[];
  rolesAssignments: number;
  overlayEntries: number;
}

export type RecipeImportParse = RecipeImportPreview | { ok: false; error: string };

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

function asString(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

/**
 * Parse an import file's text for preview. JSON errors are explicit;
 * a parsed non-object is previewed as unusable. The preview never
 * claims schema validity — the server validates on import (its
 * refusal is shown verbatim by the view).
 */
export function parseRecipeImport(text: string): RecipeImportParse {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch (err) {
    return { ok: false, error: `Not valid JSON: ${err instanceof Error ? err.message : String(err)}` };
  }
  const record = asRecord(parsed);
  if (!record) return { ok: false, error: 'Recipe file must be a JSON object.' };
  const config = asRecord(record.config);
  const roles = asRecord(record.roles);
  const assignments = roles && Array.isArray(roles.assignments) ? roles.assignments : [];
  return {
    ok: true,
    id: asString(record.id),
    name: asString(record.name),
    tagline: asString(record.tagline),
    audience: asString(record.audience),
    costClass: asString(record.costClass),
    evidenceDate: asString(record.evidenceDate),
    requiresCount: Array.isArray(record.requires) ? record.requires.length : 0,
    configKeys: config ? Object.keys(config) : [],
    rolesAssignments: assignments.length,
    overlayEntries: Array.isArray(record.overlayEntries) ? record.overlayEntries.length : 0,
  };
}

/**
 * The parsed recipe object to import, or null when the text is not a
 * JSON object. Kept separate from the preview so the sent body is
 * exactly what the user previewed.
 */
export function importRecipeObject(text: string): unknown {
  try {
    const parsed: unknown = JSON.parse(text);
    return asRecord(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export const RECIPES_EMPTY_HINT = 'devweft recipe import <file.json>';
export const RECIPES_EMPTY_MESSAGE = 'No recipes loaded yet. Import one from a file, or run the CLI list to see what the controller serves.';

/**
 * Whether a plan may be applied now: a live plan exists, apply is not
 * already in flight, and the confirmation step is open. Kept out of the
 * view so the guard is unit-tested (view markup stays inert).
 */
export function canApply(plan: RecipePlan | null, confirmOpen: boolean, applying: boolean): boolean {
  return plan !== null && confirmOpen === true && applying === false;
}

/**
 * Selection token guarding async recipe-detail / plan / apply
 * responses (M10-04 review correction): every selection change bumps
 * the token, and each in-flight request captures the token at send
 * time. A response is applied only while its token is still current,
 * so a slow response for a previously opened recipe can never
 * overwrite the detail, plan or applied result of the recipe the user
 * has since selected. Pure and synchronous — unit-tested without DOM.
 */
export interface SelectionToken {
  /** Advance to a new selection; returns the new current token. */
  next(): number;
  /** The current token. */
  current(): number;
  /** Whether `token` is still the current selection. */
  isCurrent(token: number): boolean;
}

export function createSelectionToken(): SelectionToken {
  let token = 0;
  return {
    next(): number {
      token += 1;
      return token;
    },
    current(): number {
      return token;
    },
    isCurrent(candidate: number): boolean {
      return candidate === token;
    },
  };
}

/**
 * Synchronous single-flight guard for Apply (M10-04 review correction):
 * `begin()` checks the in-flight flag BEFORE any await and flips it in
 * the same synchronous turn, so two rapid confirm activations cannot
 * both send — the React-state `applying` gate alone is not enough
 * because state updates flush after the second handler runs. The
 * caller must `end()` in a `finally`.
 */
export interface ApplyFlight {
  /** True when an apply is already in flight. */
  inFlight(): boolean;
  /** Atomically claim the flight; false when already claimed. */
  begin(): boolean;
  /** Release the flight. */
  end(): void;
}

export function createApplyFlight(): ApplyFlight {
  let flying = false;
  return {
    inFlight(): boolean {
      return flying;
    },
    begin(): boolean {
      if (flying) return false;
      flying = true;
      return true;
    },
    end(): void {
      flying = false;
    },
  };
}
