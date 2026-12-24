// integration-conflict-redo: the last refused integration of a task, read
// from its events. A `transition-refused` to `integrated` with reason
// `integration-conflict` sets it; any later status `transition` (a clean
// integration, a redo, a rejection) or `integration-recorded` clears it.
import type { StoredEvent } from '../store/index.ts';

export interface IntegrationConflict {
  at: number;
  paths: string[];
}

/** Latest open integration conflict per task id, from events oldest first. */
export function integrationConflicts(events: readonly StoredEvent[]): Map<string, IntegrationConflict> {
  const out = new Map<string, IntegrationConflict>();
  for (const e of events) {
    if (!e.taskId) continue;
    if (e.kind === 'transition' || e.kind === 'integration-recorded') {
      out.delete(e.taskId);
      continue;
    }
    if (e.kind !== 'transition-refused') continue;
    const p = (e.payload ?? {}) as { to?: unknown; reason?: unknown; paths?: unknown };
    if (p.to !== 'integrated' || p.reason !== 'integration-conflict') continue;
    const paths = Array.isArray(p.paths) ? p.paths.filter((x): x is string => typeof x === 'string') : [];
    out.set(e.taskId, { at: e.createdAt, paths });
  }
  return out;
}
