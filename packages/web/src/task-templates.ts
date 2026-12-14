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
}

export const BLANK_FIELDS: NewTaskFields = {
  title: '',
  objective: '',
  acceptanceCriteria: '',
  scopeIn: '',
  scopeOut: '',
  id: '',
};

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
  return body;
}
