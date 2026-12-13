// R-H13: owner steering notes. A note is an `operator-note` event on the
// task; it is delivered (pull model) when the worker calls `task.notes` or
// when a later attempt's prompt is built, recorded as `operator-note-delivered`.
import type { Store } from '../store/index.ts';

export const NOTE_MAX_CHARS = 2000;

/** Trim, strip control characters except \n (and CR/TAB become space/removed). */
export function cleanNoteText(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  // eslint-disable-next-line no-control-regex
  return raw.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000B-\u001F\u007F-\u009F]/g, '').trim();
}

export interface TaskNote {
  noteId: string;
  text: string;
  actor: string;
  at: number;
  delivered: boolean;
}

/** Notes for one task, oldest first, with derived delivery state. */
export function listTaskNotes(store: Store, taskId: string): TaskNote[] {
  const events = store.listEvents({ taskId });
  const delivered = new Set<string>();
  for (const e of events) {
    if (e.kind === 'operator-note-delivered') {
      const id = (e.payload as { noteId?: unknown } | null)?.noteId;
      if (typeof id === 'string') delivered.add(id);
    }
  }
  const notes: TaskNote[] = [];
  for (const e of events) {
    if (e.kind !== 'operator-note') continue;
    const p = (e.payload ?? {}) as { noteId?: unknown; text?: unknown };
    if (typeof p.noteId !== 'string' || typeof p.text !== 'string') continue;
    notes.push({ noteId: p.noteId, text: p.text, actor: e.actor, at: e.createdAt, delivered: delivered.has(p.noteId) });
  }
  return notes;
}

/** Undelivered notes for the task; marks each delivered for `attemptId`. */
export function takePendingNotes(store: Store, taskId: string, attemptId: string): TaskNote[] {
  const pending = listTaskNotes(store, taskId).filter((n) => !n.delivered);
  markNotesDelivered(store, taskId, attemptId, pending);
  return pending;
}

/** Marks exactly these notes delivered for `attemptId` (a note posted meanwhile stays pending). */
export function markNotesDelivered(store: Store, taskId: string, attemptId: string, notes: readonly TaskNote[]): void {
  if (notes.length === 0) return;
  const projectId = store.getTask(taskId)?.projectId ?? null;
  for (const n of notes) {
    store.appendEvent({ projectId, taskId, kind: 'operator-note-delivered', actor: 'controller', payload: { noteId: n.noteId, attemptId } });
  }
}

export function countPendingNotes(store: Store, taskId: string): number {
  return listTaskNotes(store, taskId).filter((n) => !n.delivered).length;
}

/** R-H14: every note for a launch prompt, oldest first; ones already delivered to an earlier attempt are flagged. */
export function promptNotes(store: Store, taskId: string): { notes: Array<{ text: string; earlier: boolean }>; undelivered: TaskNote[] } {
  const all = listTaskNotes(store, taskId);
  return { notes: all.map((n) => ({ text: n.text, earlier: n.delivered })), undelivered: all.filter((n) => !n.delivered) };
}
