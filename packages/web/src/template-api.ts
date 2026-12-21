// User task-template writes (custom-task-templates; DW-009, DW-021; ADR-018):
// the local-scope routes `POST /v1/task-templates` and `PUT|DELETE
// /v1/task-templates/:id`. The controller owns every rule (slug id, bundled
// ids read-only, field limits); a refusal rides along verbatim as
// `serverMessage` so the dialog can show it and keep the user's edits.
import { sendJson } from './api.ts';
import type { ApiResult } from './api.ts';
import type { TaskTemplateView } from './task-templates.ts';

type Written<T> = ApiResult<T> & { serverMessage?: string | undefined };

export async function createUserTemplate(body: Record<string, unknown>): Promise<Written<TaskTemplateView>> {
  const result = await sendJson('/v1/task-templates', 'POST', body);
  if (!result.ok) return result;
  return { ok: true, value: (result.value as { template: TaskTemplateView }).template };
}

export async function updateUserTemplate(id: string, body: Record<string, unknown>): Promise<Written<TaskTemplateView>> {
  const result = await sendJson(`/v1/task-templates/${encodeURIComponent(id)}`, 'PUT', body);
  if (!result.ok) return result;
  return { ok: true, value: (result.value as { template: TaskTemplateView }).template };
}

export async function removeUserTemplate(id: string): Promise<Written<true>> {
  const result = await sendJson(`/v1/task-templates/${encodeURIComponent(id)}`, 'DELETE');
  if (!result.ok) return result;
  return { ok: true, value: true };
}
