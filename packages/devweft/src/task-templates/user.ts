// User-made task templates (custom-task-templates; DW-009, DW-021;
// ADR-032 data roots, ADR-018): a small JSON file in the data root holds
// the templates a user writes beside the four bundled ones. Same schema
// and the same `validateTemplate` rules. Bundled ids stay read-only.
// Writes go to a temp file and rename, so a crash never leaves half a file.

import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

import { getTemplate, listTemplates, validateTemplate } from './index.ts';
import type { TaskTemplate } from './index.ts';

/** Refusal with a stable `code` the API maps to a status. */
export class TemplateRefusal extends Error {
  readonly code: 'invalid' | 'conflict' | 'not-found' | 'read-only';
  constructor(code: TemplateRefusal['code'], message: string) {
    super(message);
    this.code = code;
  }
}

export type TaskTemplateSource = 'bundled' | 'user';
export type ListedTemplate = TaskTemplate & { source: TaskTemplateSource };

export const MAX_USER_TEMPLATES = 100;
export const MAX_TEMPLATE_FIELD_CHARS = 8000;

function readFile(path: string): TaskTemplate[] {
  if (!existsSync(path)) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(path, 'utf8'));
  } catch {
    return []; // a damaged file hides user templates; it never blocks the bundled ones
  }
  const rows = typeof parsed === 'object' && parsed !== null ? (parsed as { templates?: unknown }).templates : undefined;
  if (!Array.isArray(rows)) return [];
  return rows.filter((row): row is TaskTemplate => validateTemplate(row).length === 0 && getTemplate((row as TaskTemplate).id) === null);
}

function writeFile(path: string, templates: TaskTemplate[]): void {
  mkdirSync(dirname(path), { recursive: true });
  const tmp = `${path}.tmp-${process.pid}`;
  writeFileSync(tmp, `${JSON.stringify({ templates }, null, 2)}\n`, { mode: 0o600 });
  renameSync(tmp, path);
}

function checked(candidate: unknown): TaskTemplate {
  const issues = validateTemplate(candidate);
  if (issues.length > 0) throw new TemplateRefusal('invalid', issues.join('; '));
  const t = candidate as TaskTemplate;
  for (const [key, value] of Object.entries(t)) {
    if (typeof value === 'string' && value.length > MAX_TEMPLATE_FIELD_CHARS) {
      throw new TemplateRefusal('invalid', `${key} is longer than ${MAX_TEMPLATE_FIELD_CHARS} characters`);
    }
  }
  return t;
}

/** Bundled templates first, then the user's, each tagged with its source. */
export function listAllTemplates(path: string): ListedTemplate[] {
  return [
    ...listTemplates().map((t) => ({ ...t, source: 'bundled' as const })),
    ...readFile(path).map((t) => ({ ...t, source: 'user' as const })),
  ];
}

export function getAnyTemplate(path: string, id: string): ListedTemplate | null {
  return listAllTemplates(path).find((t) => t.id === id) ?? null;
}

/** Add a user template. The version starts at 1. */
export function createUserTemplate(path: string, body: unknown): ListedTemplate {
  const input = typeof body === 'object' && body !== null && !Array.isArray(body) ? (body as Record<string, unknown>) : null;
  if (input === null) throw new TemplateRefusal('invalid', 'template must be an object');
  const t = checked({ ...input, version: input.version ?? 1 });
  if (getTemplate(t.id) !== null) throw new TemplateRefusal('conflict', `"${t.id}" is a bundled template id and is read-only`);
  const rows = readFile(path);
  if (rows.some((r) => r.id === t.id)) throw new TemplateRefusal('conflict', `template "${t.id}" already exists`);
  if (rows.length >= MAX_USER_TEMPLATES) throw new TemplateRefusal('invalid', `at most ${MAX_USER_TEMPLATES} user templates`);
  writeFile(path, [...rows, t]);
  return { ...t, source: 'user' };
}

/** Replace a user template by id. The version goes up by one. */
export function updateUserTemplate(path: string, id: string, body: unknown): ListedTemplate {
  if (getTemplate(id) !== null) throw new TemplateRefusal('read-only', `"${id}" is a bundled template and is read-only`);
  const rows = readFile(path);
  const at = rows.findIndex((r) => r.id === id);
  if (at < 0) throw new TemplateRefusal('not-found', `unknown task template "${id}"`);
  const input = typeof body === 'object' && body !== null && !Array.isArray(body) ? (body as Record<string, unknown>) : null;
  if (input === null) throw new TemplateRefusal('invalid', 'template must be an object');
  if (input.id !== undefined && input.id !== id) throw new TemplateRefusal('invalid', 'id in the body must match the path');
  const t = checked({ ...input, id, version: (rows[at] as TaskTemplate).version + 1 });
  rows[at] = t;
  writeFile(path, rows);
  return { ...t, source: 'user' };
}

export function removeUserTemplate(path: string, id: string): void {
  if (getTemplate(id) !== null) throw new TemplateRefusal('read-only', `"${id}" is a bundled template and is read-only`);
  const rows = readFile(path);
  if (!rows.some((r) => r.id === id)) throw new TemplateRefusal('not-found', `unknown task template "${id}"`);
  writeFile(path, rows.filter((r) => r.id !== id));
}
