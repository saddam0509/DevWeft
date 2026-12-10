// TUI pure model (ADR-020; DW-003, DW-021, DW-022, DW-024): the bounded
// live-view state with no Ink/React imports, so every living `tui` spec
// scenario is provable deterministically under node:test. The Ink app
// (`app.ts`) is a thin renderer over this model.
//
// Untrusted line content is sanitised here (through the cli module's
// index.ts, the only cross-module door — ADR-029) before it can reach a
// pane: ANSI/OSC/markup stays data and never alters pane chrome.

// Inline copy of the cli sanitiser contract (cli/render.ts `sanitize`):
// this module must not import `cli/index.ts` — the cli module imports the
// TUI port, and a cycle would leave the sanitiser undefined at load time
// (and would drag Ink into every cli import). The strip rules are the
// same ones render.ts documents: CSI/OSC consumed, C0/C1 dropped except
// tab/newline. Kept in step with render.ts by the model tests below.
function sanitize(text: string): string {
  let out = '';
  let i = 0;
  while (i < text.length) {
    const ch = text[i] as string;
    if (ch === '\u001b') {
      const next = text[i + 1];
      if (next === '[') {
        i += 2;
        while (i < text.length) {
          const code = text.charCodeAt(i);
          i += 1;
          if (code >= 0x40 && code <= 0x7e) break;
        }
        continue;
      }
      if (next === ']') {
        i += 2;
        while (i < text.length) {
          if (text[i] === '\u0007') { i += 1; break; }
          if (text[i] === '\u001b' && text[i + 1] === '\\') { i += 2; break; }
          i += 1;
        }
        continue;
      }
      i += 2;
      continue;
    }
    const code = text.charCodeAt(i);
    if (code === 0x09 || code === 0x0a) {
      out += ch;
      i += 1;
      continue;
    }
    if (code < 0x20 || (code >= 0x7f && code <= 0x9f)) {
      i += 1;
      continue;
    }
    out += ch;
    i += 1;
  }
  return out;
}

/** Lines kept visible per pane (the ADR-020 gate's tested 30-line window). */
export const TUI_WINDOW = 30;

/** Connection states shown in the status bar at all times (client-api). */
export type TuiConnection = 'connecting' | 'connected' | 'reconnecting' | 'unreachable';

export type TuiPaneId = 'events' | 'tasks';

/** One rendered event line: sanitised text plus its store event id. */
export interface TuiLine {
  id: number;
  text: string;
}

/** One task row as the TUI shows it (read scope; approval is a mutation). */
export interface TuiTaskRow {
  id: string;
  status: string;
  projectId: string;
  branch: string | null;
  attempt: number;
}

/** The approval item shown before any approval request is sent. */
export interface TuiApprovalItem {
  taskId: string;
  status: string;
  branch: string | null;
  actor: string;
}

/** Actions the keybinding layer can produce (keyboard-only operation). */
export type TuiAction =
  | { type: 'quit' }
  | { type: 'focus'; pane: TuiPaneId }
  | { type: 'scroll'; delta: number }
  | { type: 'approve-request' }
  | { type: 'approve-confirm' }
  | { type: 'approve-cancel' }
  | { type: 'refresh' }
  | { type: 'none' };

/** Documented keybindings, shown verbatim in the on-screen help line. */
export const TUI_HELP_LINE =
  'q quit · Tab/1/2 pane · ↑↓ scroll · PgUp/PgDn page · a approve · r refresh · ? help';

/** The keys that quit, switch panes, scroll, approve and refresh. */
export const TUI_KEYS = {
  quit: ['q'],
  paneEvents: ['1'],
  paneTasks: ['2'],
  scrollUp: ['up'],
  scrollDown: ['down'],
  pageUp: ['pageup'],
  pageDown: ['pagedown'],
  approve: ['a'],
  refresh: ['r'],
} as const;

/**
 * Map one Ink key event to a model action. `Tab` cycles panes; the
 * pane-switch keys name their pane; approval is a two-step request →
 * confirm so the item is always shown first. Anything else is `none`.
 */
export function tuiActionForKey(input: string, key: {
  tab?: boolean | undefined;
  upArrow?: boolean | undefined;
  downArrow?: boolean | undefined;
  pageUp?: boolean | undefined;
  pageDown?: boolean | undefined;
  ctrl?: boolean | undefined;
  return?: boolean | undefined;
  escape?: boolean | undefined;
}, focus: TuiPaneId, confirming: boolean): TuiAction {
  if (key.escape === true) return confirming ? { type: 'approve-cancel' } : { type: 'none' };
  if (confirming) {
    // Mid-confirmation the only keys that act are y/Enter (confirm) and Esc
    // (cancel): q/r/a must not quit, refresh or re-arm under the prompt.
    if (input === 'y' || key.return === true) return { type: 'approve-confirm' };
    return { type: 'none' };
  }
  if (input === 'q' || (key.ctrl === true && input === 'c')) return { type: 'quit' };
  if (key.tab === true) return { type: 'focus', pane: focus === 'events' ? 'tasks' : 'events' };
  if (input === '1') return { type: 'focus', pane: 'events' };
  if (input === '2') return { type: 'focus', pane: 'tasks' };
  if (key.upArrow === true) return { type: 'scroll', delta: -1 };
  if (key.downArrow === true) return { type: 'scroll', delta: 1 };
  if (key.pageUp === true) return { type: 'scroll', delta: -10 };
  if (key.pageDown === true) return { type: 'scroll', delta: 10 };
  if (input === 'a') return { type: 'approve-request' };
  if (input === 'r') return { type: 'refresh' };
  return { type: 'none' };
}

/** Format one stored event as one sanitised pane line (data, never control). */
export function formatEventLine(event: Record<string, unknown>): TuiLine {
  const id = typeof event.id === 'number' ? event.id : 0;
  const kind = typeof event.kind === 'string' ? event.kind : 'event';
  // Sanitise the payload's string values BEFORE JSON-encoding: JSON.stringify
  // would escape a raw ESC to the six visible characters `\u001b`, which a
  // post-encoding strip cannot recognise as control. Values are data either
  // way; the payload text itself never reaches the terminal raw.
  const payload = event.payload !== undefined ? sanitizePayload(event.payload) : '';
  const raw = payload === '' ? `${kind} ${id}` : `${kind} ${id} ${payload}`;
  return { id, text: raw };
}

/** JSON-encode a payload with every string value sanitised first. */
function sanitizePayload(value: unknown): string {
  const walk = (v: unknown): unknown => {
    if (typeof v === 'string') return sanitize(v);
    if (Array.isArray(v)) return v.map(walk);
    if (v !== null && typeof v === 'object') {
      const out: Record<string, unknown> = {};
      for (const [k, val] of Object.entries(v as Record<string, unknown>)) {
        out[k] = walk(val);
      }
      return out;
    }
    return v;
  };
  return JSON.stringify(walk(value));
}

/** Format one degraded (non-TTY) output line: plain text, no ANSI/box chars. */
export function formatPlainLine(event: Record<string, unknown>): string {
  return formatEventLine(event).text;
}

export interface TuiModelState {
  connection: TuiConnection;
  focus: TuiPaneId;
  /** Bounded window of the most recent event lines (never unbounded). */
  lines: readonly TuiLine[];
  /** Total received count, kept after lines leave the window. */
  totalReceived: number;
  /** Scroll offset from the tail (0 = following the tail). */
  scrollOffset: number;
  tasks: readonly TuiTaskRow[];
  /** Approval confirmation in progress (item shown, awaiting `y`). */
  confirming: TuiApprovalItem | null;
  /** Last approval outcome message (envelope text on refusal). */
  approvalMessage: string | null;
  /** Literal pasted text inserted into the detail line (never executed). */
  pasted: string | null;
  lastEventId: number;
}

export function createTuiModel(): TuiModelState {
  return {
    connection: 'connecting',
    focus: 'events',
    lines: [],
    totalReceived: 0,
    scrollOffset: 0,
    tasks: [],
    confirming: null,
    approvalMessage: null,
    pasted: null,
    lastEventId: 0,
  };
}

/**
 * Append events into the bounded window: only the most recent `window`
 * lines stay in the pane; the total count keeps growing so the status
 * bar reports the true received total under a flood (ADR-020).
 */
export function appendEvents(state: TuiModelState, events: readonly Record<string, unknown>[], windowSize: number = TUI_WINDOW): TuiModelState {
  if (events.length === 0) return state;
  const formatted = events.map(formatEventLine);
  const merged = [...state.lines, ...formatted];
  const lines = merged.length > windowSize ? merged.slice(merged.length - windowSize) : merged;
  const last = formatted[formatted.length - 1] as TuiLine;
  // M8-04 (DW-024): delivered events prove the stream is live, so a
  // `connecting` model becomes `connected` — explicit reconnecting/
  // unreachable states are left to `setConnection` (the client owns them).
  const connection = state.connection === 'connecting' ? 'connected' : state.connection;
  return {
    ...state,
    connection,
    lines,
    totalReceived: state.totalReceived + formatted.length,
    lastEventId: Math.max(state.lastEventId, last.id),
  };
}

/** Lines actually rendered in the focused pane at a scroll offset. */
export function visibleLines(state: TuiModelState, height: number): readonly TuiLine[] {
  if (height <= 0) return [];
  const end = Math.max(0, state.lines.length - state.scrollOffset);
  const start = Math.max(0, end - height);
  return state.lines.slice(start, end);
}

/**
 * Move the scroll offset by a key delta (the `tuiActionForKey` convention:
 * -1/-10 = up/back in time, +1/+10 = down/toward the tail). The offset is
 * measured from the tail, so an up delta grows it; it clamps at both ends
 * of the held window.
 */
export function scrollBy(state: TuiModelState, delta: number): TuiModelState {
  const max = Math.max(0, state.lines.length - 1);
  const next = Math.min(max, Math.max(0, state.scrollOffset - delta));
  return next === state.scrollOffset ? state : { ...state, scrollOffset: next };
}

/** Focus a pane (focus is model state, so resize cannot disturb it). */
export function focusPane(state: TuiModelState, pane: TuiPaneId): TuiModelState {
  return state.focus === pane ? state : { ...state, focus: pane };
}

export function setConnection(state: TuiModelState, connection: TuiConnection): TuiModelState {
  return state.connection === connection ? state : { ...state, connection };
}

export function setTasks(state: TuiModelState, tasks: readonly TuiTaskRow[]): TuiModelState {
  return { ...state, tasks: [...tasks] };
}

/**
 * Insert bracketed-paste text as literal detail text. The text is
 * sanitised and stored verbatim (newlines included); it is never fed
 * through the keybinding layer, so no embedded newline submits or
 * executes anything (living spec: "Paste is literal, not executed").
 */
export function insertPaste(state: TuiModelState, text: string): TuiModelState {
  return { ...state, pasted: sanitize(text) };
}

/**
 * Whether the approve control may be offered: only when the admitted
 * principal holds `local` or `approve` scope (ADR-018/ADR-027). The
 * server stays authoritative — this gate only hides a doomed action.
 */
export function canApproveInTui(scopes: readonly string[]): boolean {
  return scopes.includes('local') || scopes.includes('approve');
}

/** The approval item the confirmation shows before any request is sent. */
export function approvalItemFor(state: TuiModelState, taskId: string): TuiApprovalItem | null {
  const task = state.tasks.find((t) => t.id === taskId);
  if (!task) return null;
  return { taskId: task.id, status: task.status, branch: task.branch, actor: 'cli' };
}

/** Begin (or refuse) an approval: shows the item first, sends nothing. */
export function beginApproval(state: TuiModelState, taskId: string, scopes: readonly string[]): TuiModelState {
  if (!canApproveInTui(scopes)) {
    return { ...state, approvalMessage: 'not admitted: approval requires local or approve scope' };
  }
  const item = approvalItemFor(state, taskId);
  if (!item) {
    return { ...state, approvalMessage: `no such task in view: ${sanitize(taskId)}` };
  }
  return { ...state, confirming: item, approvalMessage: null };
}

/** Cancel a pending confirmation; nothing was sent. */
export function cancelApproval(state: TuiModelState): TuiModelState {
  return state.confirming === null ? state : { ...state, confirming: null, approvalMessage: null };
}

/** Record the outcome of the single approved request (envelope text). */
export function recordApprovalOutcome(state: TuiModelState, message: string | null): TuiModelState {
  return { ...state, confirming: null, approvalMessage: message === null ? null : sanitize(message) };
}

/** Status-bar text: connection state is always visible, plus the total. */
export function statusLine(state: TuiModelState): string {
  const where = state.focus === 'events' ? 'events' : 'tasks';
  return `${state.connection} · pane ${where} · received ${state.totalReceived} · last-event-id ${state.lastEventId}`;
}

/** Help line shown on screen (every documented keybinding at once). */
export function helpLine(): string {
  return TUI_HELP_LINE;
}

/**
 * Focus marker for a pane title: text glyph plus name, never colour
 * alone (living spec: "visibly indicated without colour alone").
 */
export function paneMarker(state: TuiModelState, pane: TuiPaneId): string {
  return state.focus === pane ? '▸' : ' ';
}
