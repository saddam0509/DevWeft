// R-I05 task-scoped conversation in the terminal (brand guide §05). Pure,
// Ink-free helpers; semantics mirror packages/web/src/conversation.ts.
// Delivery is pull-based: a note reaches the worker only when it next calls
// the controller, so the copy never claims it was "sent to the agent".

import type { TaskConversationBody, TaskConversationEntry } from '../api/index.ts';

/** The shared wire entry (api/types.ts), so the route and parser cannot drift (TUI-01). */
export type TuiConversationEntry = Omit<TaskConversationEntry, 'delivered'> & { delivered?: boolean | undefined };

export const STEER_NOTE_MAX = 2000;
export const STEER_QUEUED = 'note queued — delivered when the worker next calls the controller';
// Notes are read only by a worker attempt, so a task is steerable only while another attempt can still run (R-K16 F4).
const STEERABLE = new Set(['draft', 'ready', 'leased', 'running', 'checkpointed', 'blocked', 'retryable']);

export function isTerminalStatus(status: string | undefined): boolean {
  return status !== undefined && !STEERABLE.has(status);
}

/** One-line plain text: control characters (incl. ESC, tab, newline) become nothing/space. */
export function oneLine(text: string): string {
  return text
    // eslint-disable-next-line no-control-regex
    .replace(/\u001b(?:\[[0-?]*[ -/]*[@-~]|\][^\u0007\u001b]*(?:\u0007|\u001b\\)?|.)?/g, '')
    // eslint-disable-next-line no-control-regex
    .replace(/[\t\n\r]+/g, ' ')
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001F\u007F-\u009F]/g, '');
}

export function actorPrefix(kind: TuiConversationEntry['kind']): string {
  if (kind === 'note') return 'owner';
  if (kind === 'checkpoint' || kind === 'progress') return 'worker';
  return 'ctrl';
}

/** `owner  text · pending` — pending only for a note not yet delivered. */
export function conversationLine(e: TuiConversationEntry): string {
  const pending = e.kind === 'note' && e.delivered !== true ? ' · pending' : '';
  return `${actorPrefix(e.kind).padEnd(6)} ${oneLine(e.text)}${pending}`;
}

/** Validate an API body; null means unusable (renders "conversation unavailable"). */
export function parseConversation(body: unknown): TuiConversationEntry[] | null {
  const raw = (body as Partial<Record<keyof TaskConversationBody, unknown>> | null)?.rows;
  if (!Array.isArray(raw)) return null;
  const out: TuiConversationEntry[] = [];
  for (const r of raw as Array<Record<string, unknown>>) {
    if (r === null || typeof r !== 'object') continue;
    const kind = r['kind'];
    if (kind !== 'note' && kind !== 'progress' && kind !== 'transition' && kind !== 'checkpoint') continue;
    out.push({
      at: typeof r['at'] === 'number' ? r['at'] : 0,
      kind,
      actor: typeof r['actor'] === 'string' ? r['actor'] : '',
      text: typeof r['text'] === 'string' ? r['text'] : '',
      delivered: typeof r['delivered'] === 'boolean' ? r['delivered'] : undefined,
    });
  }
  return out;
}
