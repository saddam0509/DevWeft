// Bundled task template catalogue (M11-04, DW-009/DW-024/DW-021;
// ADR-041, ADR-014, ADR-018): four versioned starter templates whose
// scaffolds fill draft task fields. Filling never writes the store,
// marks a task ready, or leases a worker — only an explicit create
// (web Submit / `devweft task plan`) persists a draft. Pure module:
// no store, no IO; the load/save seams live in serve.ts / api.ts.

import { BUNDLED_TEMPLATES } from './bundled.ts';

/** One bundled task template: scaffold values for draft task fields. */
export interface TaskTemplate {
  id: string;
  title: string;
  description: string;
  objective: string;
  acceptanceCriteria: string;
  scopeIn?: string | undefined;
  scopeOut?: string | undefined;
  version: number;
}

/** Caller-supplied field values that win over a template scaffold. */
export interface TemplateOverrides {
  title?: string | undefined;
  objective?: string | undefined;
  acceptanceCriteria?: string | undefined;
  scopeIn?: string | undefined;
  scopeOut?: string | undefined;
}

/** Draft field values produced by filling a template. */
export interface FilledTemplate {
  title: string;
  objective: string;
  acceptanceCriteria: string;
  scopeIn?: string | undefined;
  scopeOut?: string | undefined;
}

/** The four bundled template ids, in shipped order. */
export const BUNDLED_TEMPLATE_IDS = ['bugfix', 'feature', 'docs', 'investigate'] as const;

const TEMPLATE_KEYS = new Set([
  'id', 'title', 'description', 'objective', 'acceptanceCriteria', 'scopeIn', 'scopeOut', 'version',
]);
const SLUG_RE = /^[a-z0-9][a-z0-9-]*$/;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value !== '';
}

/**
 * Validate a candidate template against the catalogue schema:
 * unknown keys refused, the id must be a slug, the scaffold fields
 * must be non-empty strings, and `version` a positive integer.
 * Returns every issue (empty = valid).
 */
export function validateTemplate(value: unknown): string[] {
  const issues: string[] = [];
  if (!isPlainObject(value)) return ['template must be an object'];
  for (const key of Object.keys(value)) {
    if (!TEMPLATE_KEYS.has(key)) issues.push(`unknown key "${key}" in template`);
  }
  if (!isNonEmptyString(value.id) || !SLUG_RE.test(value.id)) issues.push('id must be a slug');
  if (!isNonEmptyString(value.title)) issues.push('title must be a non-empty string');
  if (!isNonEmptyString(value.description)) issues.push('description must be a non-empty string');
  if (!isNonEmptyString(value.objective)) issues.push('objective must be a non-empty string');
  if (!isNonEmptyString(value.acceptanceCriteria)) issues.push('acceptanceCriteria must be a non-empty string');
  if (value.scopeIn !== undefined && !isNonEmptyString(value.scopeIn)) issues.push('scopeIn must be a non-empty string');
  if (value.scopeOut !== undefined && !isNonEmptyString(value.scopeOut)) issues.push('scopeOut must be a non-empty string');
  if (typeof value.version !== 'number' || !Number.isInteger(value.version) || value.version < 1) {
    issues.push('version must be a positive integer');
  }
  return issues;
}

/** The bundled templates (embedded copies; the JSON files are canonical). */
export function listTemplates(): TaskTemplate[] {
  return BUNDLED_TEMPLATES.map((t) => structuredClone(t));
}

/** One bundled template by id, or `null` when the id is unknown. */
export function getTemplate(id: string): TaskTemplate | null {
  const found = BUNDLED_TEMPLATES.find((t) => t.id === id);
  return found ? structuredClone(found) : null;
}

/**
 * Fill draft fields from a template scaffold: explicit overrides win
 * over scaffold values; absent overrides take the scaffold. Pure —
 * neither the template nor the overrides object is mutated, and
 * nothing is written to the store. Throws when the id is unknown so
 * callers can refuse before any create is sent.
 */
export function fillTemplate(id: string, overrides: TemplateOverrides): FilledTemplate {
  const template = getTemplate(id);
  if (!template) throw new Error(`unknown task template "${id}"`);
  const filled: FilledTemplate = {
    title: overrides.title ?? template.title,
    objective: overrides.objective ?? template.objective,
    acceptanceCriteria: overrides.acceptanceCriteria ?? template.acceptanceCriteria,
    scopeIn: overrides.scopeIn ?? template.scopeIn,
    scopeOut: overrides.scopeOut ?? template.scopeOut,
  };
  return filled;
}

export function templateIds(templates: readonly TaskTemplate[]): string[] {
  return templates.map((t) => t.id);
}

// Owner-written templates (custom-task-templates); the bundled ones above stay read-only.
export * from './user.ts';
