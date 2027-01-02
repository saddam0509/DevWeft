// Live log wording (web-ux-pass-1 U07): time, task id when present, and a
// readable summary. Event ids and raw payloads are never shown.
import type { StoredEventView } from './api.ts';
import { describeFailureReason, describeOneReason } from './failure-reason.ts';

const words = (code: string): string => code.replace(/[.-]/g, ' ');

export function eventSummary(kind: string, payload: unknown): string {
  const p = (payload ?? {}) as Record<string, unknown>;
  const text = (v: unknown): string => (typeof v === 'string' ? v : '');
  const reason = text(p['reason']) === '' ? '' : ` (${describeOneReason(text(p['reason']))})`;
  const attempt = typeof p['attempt'] === 'number' ? `attempt ${p['attempt']}` : 'attempt';
  switch (kind) {
    case 'transition':
      return text(p['to']) === '' ? 'state changed' : `moved to ${words(text(p['to']))}${reason}`;
    case 'attempt-launched': return `${attempt} started`;
    case 'attempt-exited': return `${attempt} ended${reason}`;
    case 'attempt-stalled': return `${attempt} stalled`;
    case 'supervision.escalated': {
      const list = Array.isArray(p['reasons']) ? p['reasons'] : [];
      const why = describeFailureReason(list.map((r) => text((r as { reason?: unknown } | null)?.reason)));
      return why === '' ? 'escalated to you' : `escalated to you: ${why}`;
    }
    case 'review-recorded':
      return text(p['verdict']) === '' ? 'review recorded' : `review recorded: ${words(text(p['verdict']))}`;
    case 'integration-recorded': return p['trigger'] === 'auto' ? 'integrated automatically' : `${words(kind)}${reason}`;
    case 'integration-undone': return `integration undone${text(p['reason']) ? `: ${text(p['reason'])}` : ''}`;
    case 'auto-integrate-changed': return `automatic integration turned ${p['enabled'] === true ? 'on' : 'off'}`;
    default: return `${words(kind)}${reason}`;
  }
}

/** Fixed 8-character clock prefix, then the task id (if any) and the summary. */
export function logLine(e: StoredEventView): string {
  const clock = Number.isFinite(e.createdAt) ? new Date(e.createdAt).toTimeString().slice(0, 8) : '--:--:--';
  return `${clock}  ${e.taskId ? `${e.taskId}  ` : ''}${eventSummary(e.kind, e.payload)}`;
}
