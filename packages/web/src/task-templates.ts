// New-task model (M11-04, DW-003/DW-009/DW-021/DW-024; ADR-041/019/
// 018): pure fill/id/body building for the New-task dialog. The
// bundled catalogue is fetched from the controller
// (`GET /v1/task-templates`); applying a template returns draft
// field values only — the store is written solely by the explicit
// create in `api.ts` `createTask`. Mirrors the server's pure
// catalogue in `packages/devweft/src/task-templates/index.ts`.

export interface TaskTemplateView {
  id: string;
  title: string;
  description: string;
  objective: string;
  acceptanceCriteria: string;
  scopeIn?: string | undefined;
  scopeOut?: string | undefined;
  version?: number | undefined;
  /** `bundled` ships with DevWeft (read-only); `user` is the owner's own. */
  source?: 'bundled' | 'user' | undefined;
}

/** Editable draft fields in the New-task dialog. */
export interface NewTaskFields {
  title: string;
  objective: string;
  acceptanceCriteria: string;
  scopeIn: string;
  scopeOut: string;
  /** Task id; generated from the title when left blank (design D3). */
  id: string;
  /**
   * OpenSpec change (R-U03b; DW-003/DW-004; UF-14): required on every
   * manual create — the picker offers existing changes plus "New
   * change" (a fresh name, created as a stub server-side). Blank is
   * refused client-side; standalone exists only for legacy rows.
   */
  changeName: string;
  /** Optional tasks.md line id within the change (R-U03b). */
  specItemId: string;
}

export const BLANK_FIELDS: NewTaskFields = {
  title: '',
  objective: '',
  acceptanceCriteria: '',
  scopeIn: '',
  scopeOut: '',
  id: '',
  changeName: '',
  specItemId: '',
};

/** One OpenSpec change as the API serves it (`GET /v1/spec/changes`). */
export interface ChangeSummaryView {
  name: string;
  archived: boolean;
  ticked: number;
  total: number;
}

/** Change-name shape (R-U03b): `^[a-z0-9][a-z0-9-]*$`, no separators. */
export const CHANGE_NAME_RE = /^[a-z0-9][a-z0-9-]*$/;

/** True when a change name passes the R-U03b shape rule. */
export function isValidChangeName(name: string): boolean {
  return CHANGE_NAME_RE.test(name.trim());
}

/**
 * Kebab task id from a title plus a short suffix (design D3): slug
 * the title, then append the suffix so repeated creates do not
 * collide. Falls back to `task` when the title slugs to nothing.
 */
export function generateTaskId(title: string, suffix: string): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .replace(/-+$/g, '');
  const cleanSuffix = suffix
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const base = slug !== '' ? slug : 'task';
  return cleanSuffix !== '' ? `${base}-${cleanSuffix}` : base;
}

/**
 * Fill draft fields from a template scaffold (server fill rules):
 * the scaffold overwrites every field — the user just picked the
 * template, so its values are the new starting point; edits made
 * after picking are preserved because nothing refills behind them.
 * A later pick re-scaffolds. Pure: inputs are never mutated.
 */
export function fillFieldsFromTemplate(
  template: TaskTemplateView,
  current: NewTaskFields,
): NewTaskFields {
  return {
    ...current,
    title: template.title,
    objective: template.objective,
    acceptanceCriteria: template.acceptanceCriteria,
    scopeIn: template.scopeIn ?? '',
    scopeOut: template.scopeOut ?? '',
  };
}

/** The POST /v1/tasks body: blank fields are omitted, never sent empty. */
export function newTaskBody(
  projectId: string,
  fields: NewTaskFields,
  opts?: { draftHeld?: boolean | undefined },
): Record<string, unknown> {
  const body: Record<string, unknown> = { projectId };
  const id = fields.id.trim();
  if (id !== '') body.id = id;
  const title = fields.title.trim();
  if (title !== '') body.title = title;
  const objective = fields.objective.trim();
  if (objective !== '') body.objective = objective;
  const acceptanceCriteria = fields.acceptanceCriteria.trim();
  if (acceptanceCriteria !== '') body.acceptanceCriteria = acceptanceCriteria;
  const scopeIn = fields.scopeIn.trim();
  if (scopeIn !== '') body.scopeIn = scopeIn;
  const scopeOut = fields.scopeOut.trim();
  if (scopeOut !== '') body.scopeOut = scopeOut;
  // R-K20 F6: "Save as draft" — serve applies the held marker in the
  // same request, so no scheduler tick can win the edit race.
  if (opts?.draftHeld === true) body.draftHeld = true;
  // OpenSpec link (R-U03b): required on manual create; blank fields are
  // omitted (the dialog refuses a blank change before submit, and the
  // server refuses it too — the wire keeps the same omission rule).
  const changeName = fields.changeName.trim();
  if (changeName !== '') body.changeName = changeName;
  const specItemId = fields.specItemId.trim();
  if (specItemId !== '') body.specItemId = specItemId;
  return body;
}

/** Template id from a title: lowercase slug, at most 40 characters; `template` when empty. */
export function templateIdFromTitle(title: string): string {
  const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40).replace(/-+$/g, '');
  return slug !== '' ? slug : 'template';
}

/**
 * The write body for a user template, from the draft fields. The short
 * description is the first line of the objective (120 characters at most),
 * or the title when the objective is blank. Blank scopes are omitted.
 */
export function templateBody(id: string, fields: NewTaskFields): Record<string, unknown> {
  const title = fields.title.trim();
  const objective = fields.objective.trim();
  const firstLine = objective.split('\n')[0]?.trim() ?? '';
  const body: Record<string, unknown> = {
    id,
    title,
    description: (firstLine !== '' ? firstLine : title).slice(0, 120),
    objective,
    acceptanceCriteria: fields.acceptanceCriteria.trim(),
  };
  if (fields.scopeIn.trim() !== '') body.scopeIn = fields.scopeIn.trim();
  if (fields.scopeOut.trim() !== '') body.scopeOut = fields.scopeOut.trim();
  return body;
}
