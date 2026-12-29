// Pure logic for the web session terminal (web-session-terminal):
// list ordering, xterm key data → `/v1/sessions/:id/input` body, and
// screen capture → terminal bytes. No DOM, so node --test covers it.

export interface SessionRow {
  id: string;
  projectId: string;
  agentId: string;
  model: string | null;
  name?: string | null;
  status: string;
  exitCode?: number | null;
  cwd?: string | null;
  createdAt: number;
}

export interface CliOption { id: string; label: string; models: string[] }

export const isLive = (status: string): boolean => status === 'running' || status === 'waiting';

const RANK: Record<string, number> = { waiting: 0, running: 1 };

/** The project's sessions ('' = all): waiting first, then running, then ended; newest first. */
export function sortSessions<T extends SessionRow>(rows: readonly T[], projectId: string): T[] {
  return rows
    .filter((r) => projectId === '' || r.projectId === projectId)
    .sort((a, b) => (RANK[a.status] ?? 2) - (RANK[b.status] ?? 2) || b.createdAt - a.createdAt);
}

export interface InputBody { text?: string; keys?: string[] }

const SEQUENCES: Record<string, string> = {
  '\r': 'Enter', '\x7f': 'BSpace', '\b': 'BSpace', '\t': 'Tab', '\x1b': 'Escape', '\x1b[Z': 'BTab', '\x00': 'C-Space',
  '\x1b[2~': 'IC', '\x1b[3~': 'DC', '\x1b[5~': 'PageUp', '\x1b[6~': 'PageDown',
  '\x1bOP': 'F1', '\x1bOQ': 'F2', '\x1bOR': 'F3', '\x1bOS': 'F4', '\x1b[15~': 'F5', '\x1b[17~': 'F6',
  '\x1b[18~': 'F7', '\x1b[19~': 'F8', '\x1b[20~': 'F9', '\x1b[21~': 'F10', '\x1b[23~': 'F11', '\x1b[24~': 'F12',
};
const CURSOR: Record<string, string> = { A: 'Up', B: 'Down', C: 'Right', D: 'Left', H: 'Home', F: 'End' };
const MODIFIERS: Record<string, string> = { 2: 'S-', 3: 'M-', 4: 'M-S-', 5: 'C-', 6: 'C-S-', 7: 'C-M-', 8: 'C-M-S-' };

/**
 * One xterm `onData` chunk → the API body: named tmux keys for control
 * sequences, literal text otherwise (newline = Enter on the server).
 * Null = nothing to send (unknown escape sequence or terminal report).
 */
export function keyInput(data: string): InputBody | null {
  const named = SEQUENCES[data];
  if (named !== undefined) return { keys: [named] };
  const cursor = /^\x1b(?:\[(?:1;([2-8]))?|O)([ABCDHF])$/.exec(data);
  if (cursor) return { keys: [`${MODIFIERS[cursor[1] ?? ''] ?? ''}${CURSOR[cursor[2] as string]}`] };
  if (data.length === 1 && data >= '\x01' && data <= '\x1a') return { keys: [`C-${String.fromCharCode(data.charCodeAt(0) + 96)}`] };
  const meta = /^\x1b([A-Za-z0-9])$/.exec(data);
  if (meta) return { keys: [`M-${meta[1]}`] };
  if (data.startsWith('\x1b')) return null;
  const text = data.replace(/\r\n?/g, '\n').replace(/[\x00-\x08\x0b-\x1f\x7f]/g, '');
  return text === '' ? null : { text };
}

/** Phone key bar: keys a touch keyboard lacks, as the bytes xterm would emit. */
export const PHONE_KEYS: ReadonlyArray<{ label: string; name: string; data: string }> = [
  { label: 'Esc', name: 'Escape', data: '\x1b' },
  { label: 'Tab', name: 'Tab', data: '\t' },
  { label: 'Ctrl-C', name: 'Ctrl-C', data: '\x03' },
  { label: '↑', name: 'Up arrow', data: '\x1b[A' },
  { label: '↓', name: 'Down arrow', data: '\x1b[B' },
  { label: '←', name: 'Left arrow', data: '\x1b[D' },
  { label: '→', name: 'Right arrow', data: '\x1b[C' },
  { label: 'Enter', name: 'Enter', data: '\r' },
];

/**
 * Queue a body behind the ones still waiting to be sent. The server sends
 * `text` before `keys`, so merging keeps the typed order.
 */
export function enqueueInput(queue: InputBody[], next: InputBody): void {
  const last = queue[queue.length - 1];
  if (last && next.text !== undefined && last.keys === undefined && (last.text ?? '').length + next.text.length <= 8000) {
    last.text = (last.text ?? '') + next.text;
  } else if (last && next.text === undefined && (last.keys?.length ?? 0) + (next.keys?.length ?? 0) <= 64) {
    last.keys = [...(last.keys ?? []), ...(next.keys ?? [])];
  } else {
    queue.push({ ...next });
  }
}

/**
 * A `capture-pane -e` screen → bytes that redraw the terminal. Trailing
 * blank rows are dropped so the cursor rests after the last output.
 * shortcut: the capture carries no cursor position; add it to the frame
 * when full-screen editors need an exact cursor.
 */
export function screenBytes(screen: string): string {
  return `\x1bc${screen.replace(/(?:\r?\n[ \t]*)+$/, '').replace(/\r?\n/g, '\r\n')}`;
}
