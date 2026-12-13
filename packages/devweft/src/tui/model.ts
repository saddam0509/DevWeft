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
import { formatAgentLogLine } from './agent-log.ts';
import { conversationLine, isTerminalStatus, oneLine, STEER_NOTE_MAX, type TuiConversationEntry } from './conversation.ts';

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
  /** Semantic tone for the renderer (CORRECTION 1 item 2): colour is a hint, never the only signal. */
  tone: 'task' | 'system' | 'ok' | 'warn' | 'muted' | 'neutral';
  /** Compact replay needed for the task-detail raw view (item 2). */
  rawJson: string;
  /** Folded scheduler/system group counter when this line replaces a run (item 3). */
  foldedCount?: number | undefined;
  /** Last folded `from↔to` pair for the capacity summary (item 3). */
  capacityNote?: string | undefined;
  /** Event timestamp (ms) when the source carried one (addendum timeline). */
  at?: number | undefined;
  /** Attempt owner from an `attempt-launched` payload (CORRECTION 2 item 3: the tree row's model source). */
  owner?: string | undefined;
  /** Task the source event belonged to, when it carried one (CORRECTION 2 item 3). */
  eventTaskId?: string | undefined;
}

/** Expand every line of a (possibly multi-line) text into single rows. */
export function flowLine(text: string): string[] {
  return sanitize(text).split('\n');
}

/** One task row as the TUI shows it (read scope; approval is a mutation). */
export interface TuiTaskRow {
  id: string;
  status: string;
  projectId: string;
  branch: string | null;
  attempt: number;
  /** Dashboard enrichment (M9-06): optional view fields; absent reads as ''. */
  title?: string | undefined;
  /** Dashboard enrichment: last event cross-reference used by the live log pane. */
  lastEventId?: number | undefined;
  /** Task creation instant (ms) shown as the board age (CORRECTION 1 item 4). */
  createdAt?: number | undefined;
  /** Last update instant (ms); ages fall back to it when createdAt is absent (item 4). */
  updatedAt?: number | undefined;
  /** Lifecycle timestamp used by the detail timeline and agents elapsed. */
  startedAt?: string | null | undefined;
  /** Lifecycle ready/leased timestamp used by the timeline; absent/null tolerated. */
  leasedAt?: string | null | undefined;
  model?: string | null | undefined;
  role?: string | null | undefined;
  quotaUsedPct?: number | null | undefined;
  agentState?: string | null | undefined;
  /** Task contract objective, used as the board title fallback (item 4). */
  objective?: string | null | undefined;
  /** Checkout directory display path with `~` for home (detail metadata row). */
  checkoutPath?: string | null | undefined;
}

/** One agent row as the TUI shows it (M9-06 agents panel; read scope). */
export interface TuiAgentRow {
  taskId: string;
  title: string;
  model: string;
  role: string | null;
  state: string;
  startedAt: string | null;
  attempt: number;
  quotaUsedPct: number | null;
}

/** One provider row as the TUI shows it (M9-06 provider strip; read scope). */
export interface TuiProviderRow {
  id: string;
  healthy: boolean | null;
  quotaUsedPct: number | null;
}

/** Architect lease row from the dashboard (R-I03); expiresAt/renewedAt are not shown. */
export interface TuiArchitectRow {
  projectId: string;
  holder: string;
  epoch: number;
  live: boolean;
}

/** Machine-gauge reading (CORRECTION 1 addendum): null = unknown (`—`). */
export interface TuiMachineReading {
  cpuPct: number | null;
  /** Raw 1-minute load average behind the cpu gauge (shown as `load n`). */
  load1: number | null;
  memUsedPct: number | null;
  memUsedMb: number | null;
  memTotalMb: number | null;
  swapPct: number | null;
  diskUsedPct: number | null;
  diskFreeMb: number | null;
  diskTotalMb: number | null;
}

/** Runs counters (addendum): null pointerwise while the sources disagree. */
export interface TuiRunsReading {
  freeRuns: number | null;
  paidRuns: number | null;
  agentTimeMs: number | null;
  lastMs: number | null;
  avgMs: number | null;
}

/** One styled text segment of a frame row (CORRECTION 1 addendum palette). */
export interface TuiSeg {
  text: string;
  tone: 'accent' | 'key' | 'done' | 'running' | 'failed' | 'review' | 'idle' | 'label' | 'name' | 'dim' | 'warn' | 'plain';
  bold?: boolean;
}

/** One render row: styled segments whose plain concatenation fits `cols`. */
export interface TuiRow {
  segs: readonly TuiSeg[];
}

/** Plain text of a segment row (the budget the renderer must honour). */
export function rowText(row: TuiRow): string {
  return row.segs.map((s) => s.text).join('');
}

/** Mission-control themes (M9-06, ADR-041 decision 7). */
export type TuiTheme = 'dark' | 'light' | 'high-contrast';

/**
 * The item shown before any confirmation request is sent
 * (m12-review-workflow): the same item plus the exact supported local
 * command that confirmation will send — review-pass, review verdict, or
 * local integrate. The protected approve-merge route is never carried.
 */
export interface TuiApprovalItem {
  taskId: string;
  status: string;
  branch: string | null;
  actor: string;
  /** Supported local command kind this confirmation will send. */
  command: 'pass' | 'review' | 'integrate';
  /** Review verdict for the `review` kind (pass/fail); undefined otherwise. */
  verdict: 'pass' | 'fail' | undefined;
}

/** Actions the keybinding layer can produce (keyboard-only operation). */
export type TuiAction =
  | { type: 'quit' }
  | { type: 'focus'; pane: TuiPaneId }
  | { type: 'scroll'; delta: number }
  | { type: 'approve-request' }
  | { type: 'integrate-request' }
  | { type: 'approve-confirm' }
  | { type: 'approve-cancel' }
  | { type: 'verdict-pass' }
  | { type: 'verdict-fail' }
  | { type: 'refresh' }
  | { type: 'none' }
  | { type: 'palette'; open: boolean }
  | { type: 'palette-action'; name: PaletteActionName }
  | { type: 'palette-query'; text: string }
  | { type: 'filter-open'; open: boolean }
  | { type: 'filter-set'; text: string }
  | { type: 'detail-open'; taskId: string }
  | { type: 'detail-close' }
  | { type: 'help-open'; open: boolean }
  | { type: 'theme-cycle' }
  | { type: 'focus-toggle' }
  | { type: 'tab-cycle' }
  | { type: 'tab-jump'; pane: TuiMcPaneId }
  | { type: 'select'; delta: number }
  | { type: 'select-move'; delta: number }
  | { type: 'review-request' }
  | { type: 'retry-request' }
  | { type: 'pause-request' }
  | { type: 'steer-request' };

export type PaletteActionName =
  | 'approve'
  | 'integrate'
  | 'review'
  | 'retry'
  | 'pause'
  | 'switch-project'
  | 'filter'
  | 'setup'
  | 'quit';

/** The M9-06 dashboard row shape (UX-API-CONTRACTS `Dashboard`). */
export interface TuiDashboardRow {
  agents: ReadonlyArray<{
    taskId: string;
    title: string;
    model: string;
    role: string | null;
    state: string;
    startedAt: string | null;
    attempt: number;
  }>;
  providers: ReadonlyArray<{
    id: string;
    healthy: boolean | null;
    quotaUsedPct: number | null;
  }>;
  taskCounts: Record<string, number>;
  recentEscalations: ReadonlyArray<{ taskId: string; at: string; reason: string }>;
  freeRuns: number;
  paidRuns: number;
  architects?: ReadonlyArray<{ projectId: string; holder: string; epoch: number; expiresAt?: string; renewedAt?: string; live: boolean }>;
}

/** Documented keybindings, shown verbatim in the on-screen help line (addendum footer). */
export const TUI_HELP_LINE =
  'Enter detail · a approve · i integrate · r review · R retry · p pause · n note · f focus · : palette · Ctrl-K palette · ↑/k ↓/j move · Tab pane · Shift-Tab pane · PageUp/PageDown scroll · 1/2/3/4 panes · / filter · t theme · ? keys · q quit · Ctrl-C quit';

/** The keys that quit, switch panes, scroll, approve and refresh. */
export const TUI_KEYS = {
  quit: ['q'],
  ctrlQuit: ['ctrl-c'],
  paneEvents: ['4'],
  paneTasks: ['1'],
  paneDetail: ['2'],
  paneLog: ['3'],
  detail: ['return'],
  review: ['r'],
  retry: ['R'],
  pause: ['p'],
  steer: ['n'],
  focus: ['f'],
  scrollUp: ['up', 'k'],
  scrollDown: ['down', 'j'],
  pageUp: ['pageup'],
  pageDown: ['pagedown'],
  tabCycle: ['tab'],
  shiftTab: ['shift-tab'],
  approve: ['a'],
  integrate: ['i'],
  theme: ['t'],
  help: ['?'],
  filter: ['/'],
  palette: [':'],
  ctrlPalette: ['ctrl-k'],
} as const;

/** Mission-control pane identifiers (M9-06; CORRECTION 1 item 7 adds `events`). */
export type TuiMcPaneId = 'tasks' | 'detail' | 'log' | 'events';

/** Mission-control layout: wide/medium/narrow panes (M9-06). */
export interface TuiMcLayout {
  pane: TuiMcPaneId;
  visiblePanes: readonly TuiMcPaneId[];
  tabbedPanes: readonly TuiMcPaneId[];
  widePanes: readonly TuiMcPaneId[];
  /** `wide` ≥120, `medium` (standard) 80–119, `narrow` <80 (DESIGN.md §08; R-I01). */
  mode: 'wide' | 'medium' | 'narrow';
};

/** Legacy focus → mission-control pane (CORRECTION 1 item 7). */
function mcFocusOf(legacy: TuiPaneId): TuiMcPaneId {
  return legacy === 'tasks' ? 'tasks' : 'events';
}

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
  shift?: boolean | undefined;
}, focus: TuiPaneId, confirming: boolean, mc?: { paletteOpen?: boolean | undefined; filtering?: boolean | undefined; helpOpen?: boolean | undefined; detailOpen?: boolean | undefined; layout?: TuiMcLayout | undefined; mcFocus?: TuiMcPaneId | undefined }): TuiAction {
  if (key.escape === true) {
    if (mc?.paletteOpen) return { type: 'palette', open: false };
    if (mc?.filtering || mc?.helpOpen || mc?.detailOpen) {
      if (mc.filtering) return { type: 'filter-open', open: false };
      return { type: 'none' };
    }
    return confirming ? { type: 'approve-cancel' } : { type: 'none' };
  }
  if (confirming) {
    // Mid-confirmation the only keys that act are y/Enter (confirm), Esc
    // (cancel) and — for a review verdict — p/f (pass/fail): q/r/a must not
    // quit, refresh or re-arm under the prompt. `f` keeps its verdict-fail
    // meaning here (R-I01/Mission Control); it never toggles focus mode.
    if (input === 'y' || key.return === true) return { type: 'approve-confirm' };
    if (input === 'p') return { type: 'verdict-pass' };
    if (input === 'f') return { type: 'verdict-fail' };
    return { type: 'none' };
  }
  const layout = mc?.layout;
  if (key.shift === true && key.tab === true && layout) {
    const cur = (mc?.mcFocus ?? mcFocusOf(focus)) as TuiMcPaneId;
    const idx = layout.tabbedPanes.indexOf(cur);
    const prev = layout.tabbedPanes[idx - 1] ?? layout.tabbedPanes[layout.tabbedPanes.length - 1];
    if (prev) return { type: 'tab-jump', pane: prev as TuiMcPaneId };
    const legacyIdx = layout.visiblePanes.indexOf(focus as never);
    const legacyPrev = layout.visiblePanes[legacyIdx - 1] ?? layout.visiblePanes[layout.visiblePanes.length - 1];
    if (legacyPrev) return { type: 'focus', pane: legacyPrev as never };
  }
  if (input === 'q' || (key.ctrl === true && input === 'c')) return { type: 'quit' };
  if (mc?.paletteOpen) {
    if (key.return === true) return { type: 'none' };
    return { type: 'palette-query', text: input ?? '' };
  }
  // R-I01 (§08 focus mode): `f` toggles focus mode everywhere outside the
  // overlays above and outside an armed confirmation. In the palette/filter/
  // help/detail overlays `f` is plain input (covered by the modal branches);
  // the layout/tab actions below are untouched.
  if (input === 'f' && !mc?.helpOpen && !mc?.detailOpen && !mc?.filtering) {
    return { type: 'focus-toggle' };
  }
  if (input === ':' && !mc?.filtering) return { type: 'palette', open: true };
  if (key.ctrl === true && input === 'k') return { type: 'palette', open: true };
  if (input === '/') return { type: 'filter-open', open: true };
  if (input === '?') return { type: 'help-open', open: true };
  if (input === 't') return { type: 'theme-cycle' };
  // CORRECTION 1 item 7: 1–4 jump straight to a tab (Tasks/Detail/Log/Events).
  if (input === '1') return layout ? { type: 'tab-jump', pane: 'tasks' } : { type: 'focus', pane: 'tasks' };
  if (input === '2') return layout ? { type: 'tab-jump', pane: 'detail' } : { type: 'focus', pane: 'tasks' };
  if (input === '3') return { type: 'tab-jump', pane: 'log' };
  if (input === '4') return { type: 'tab-jump', pane: 'events' };
  if (key.tab === true) {
    if (layout) {
      const cur = (mc?.mcFocus ?? mcFocusOf(focus) ?? layout.tabbedPanes[0]) as TuiMcPaneId;
      const idx = layout.tabbedPanes.indexOf(cur);
      const next = layout.tabbedPanes[idx + 1] ?? layout.tabbedPanes[0];
      if (next) return { type: 'tab-jump', pane: next as TuiMcPaneId };
    }
    return { type: 'focus', pane: focus === 'events' ? 'tasks' : 'events' };
  }
  // Board-focused ↑/k ↓/j move the ▸ task selection (tui-board-selection-keys);
  // in a scrollable pane (log/events) the same keys scroll the held window.
  // Help/detail overlays keep their keys: no movement or scroll fires there.
  if (key.upArrow === true || input === 'k') {
    if (mc?.helpOpen || mc?.detailOpen) return { type: 'none' };
    return (mc?.mcFocus ?? mcFocusOf(focus)) === 'tasks'
      ? { type: 'select-move', delta: -1 }
      : { type: 'scroll', delta: -1 };
  }
  if (key.downArrow === true || input === 'j') {
    if (mc?.helpOpen || mc?.detailOpen) return { type: 'none' };
    return (mc?.mcFocus ?? mcFocusOf(focus)) === 'tasks'
      ? { type: 'select-move', delta: 1 }
      : { type: 'scroll', delta: 1 };
  }
  if (input === 'h' || input === 'l') return { type: 'none' };
  // Enter opens detail from the tree. Gate on the mission-control focus
  // (falling back to the legacy pane): the two can diverge because
  // `focusMcPane` maps every non-tasks tab to legacy `events`.
  if (key.return === true && (mc?.mcFocus ?? mcFocusOf(focus)) === 'tasks') return { type: 'select', delta: 0 };
  if (key.pageUp === true) return { type: 'scroll', delta: -10 };
  if (key.pageDown === true) return { type: 'scroll', delta: 10 };
  // CORRECTION 1 addendum: r/R/p are one-key tree actions on the selected
  // task; concrete commands are wired in cli/tui.ts (mutating intents
  // confirm-then-send). 'r' no longer means refresh.
  if (input === 'a') return { type: 'approve-request' };
  if (input === 'i') return { type: 'integrate-request' };
  if (input === 'r') return { type: 'review-request' };
  if (input === 'R') return { type: 'retry-request' };
  if (input === 'p') return { type: 'pause-request' };
  if (input === 'n') return { type: 'steer-request' };
  return { type: 'none' };
}

/** Mission-control action mapping: palette names to backend intents. */
export function paletteActionToIntent(name: PaletteActionName): { kind: 'mutating'; route: string; label: string } | { kind: 'local'; label: string } | { kind: 'unknown' } {
  switch (name) {
    case 'approve': return { kind: 'mutating', route: 'commands', label: 'Approve task' };
    case 'integrate': return { kind: 'mutating', route: 'commands', label: 'Integrate locally' };
    case 'review': return { kind: 'mutating', route: 'commands', label: 'Review task' };
    case 'retry': return { kind: 'mutating', route: 'commands', label: 'Retry task' };
    case 'pause': return { kind: 'mutating', route: 'commands', label: 'Pause task' };
    case 'switch-project': return { kind: 'local', label: 'Switch project' };
    case 'filter': return { kind: 'local', label: 'Filter tasks' };
    case 'setup': return { kind: 'local', label: 'Setup wizard' };
    case 'quit': return { kind: 'local', label: 'Quit' };
    default: return { kind: 'unknown' };
  }
}

/** Format one stored event as one sanitised pane line (data, never control). */
export function formatEventLine(event: Record<string, unknown>): TuiLine {
  const id = typeof event.id === 'number' ? event.id : 0;
  const kind = typeof event.kind === 'string' ? event.kind : 'event';
  const tone: TuiLine['tone'] = kind === 'concurrency-changed' ? 'muted' : 'neutral';
  // Sanitise the payload's string values BEFORE JSON-encoding: JSON.stringify
  // would escape a raw ESC to the six visible characters `\u001b`, which a
  // post-encoding strip cannot recognise as control. Values are data either
  // way; the payload text itself never reaches the terminal raw.
  const payload = event.payload !== undefined ? sanitizePayload(event.payload) : '';
  const raw = payload === '' ? `${kind} ${id}` : `${kind} ${id} ${payload}`;
  return { id, text: raw, tone, rawJson: raw };
}

/**
 * Human-readable event sentence (CORRECTION 1 item 2): a short sentence with
 * a state icon, semantic colour hint and the fields an operator reads first.
 * Task events always read as task sentences; system/scheduler events read as
 * system sentences. Raw JSON stays available via `line.rawJson` for the
 * detail view only.
 */
export function humanEventText(event: Record<string, unknown>): string {
  const kind = typeof event.kind === 'string' ? event.kind : 'event';
  const taskId = typeof event.taskId === 'string' ? event.taskId : null;
  const payload = (event.payload !== null && typeof event.payload === 'object')
    ? (event.payload as Record<string, unknown>)
    : {};
  const str = (key: string): string => (typeof payload[key] === 'string' ? sanitize(payload[key] as string) : '');
  const num = (key: string): number | null => (typeof payload[key] === 'number' ? (payload[key] as number) : null);
  const who = taskId ? ` ${sanitize(taskId)}` : '';
  switch (kind) {
    case 'transition': {
      const from = str('from') || '?';
      const to = str('to') || '?';
      const attempt = num('attempt');
      const attemptNote = attempt !== null ? `, attempt ${attempt}` : '';
      const reason = str('reason');
      const reasonNote = reason ? ` · ${reason}` : '';
      return `${statusDot(to)}${who} ${from} → ${to}${attemptNote} (${str('actor') || (typeof event.actor === 'string' ? sanitize(event.actor) : 'controller')})${reasonNote}`;
    }
    case 'attempt-launched': {
      const attempt = num('attempt') ?? 1;
      const pid = num('pid');
      return `${'⟳'}${who} attempt ${attempt} launched${pid !== null ? ` · pid ${pid}` : ''}${str('owner') ? ` · ${str('owner')}` : ''}`;
    }
    case 'attempt-exited': {
      const attempt = num('attempt') ?? 1;
      const reason = str('reason') || 'completed';
      return `${'■'}${who} attempt ${attempt} exited · ${reason}`;
    }
    case 'attempt-stalled':
      return `✖${who} attempt ${num('attempt') ?? 1} stalled`;
    case 'attempt-refused':
      return `✖${who} attempt refused${str('reason') ? ` · ${str('reason')}` : ''}`;
    case 'review-queue': {
      const verdict = str('verdict');
      return `${verdict === 'pass' ? '✓' : '◐'}${who} reviewed (${verdict || 'queued'})`;
    }
    case 'transition-refused': {
      // A refusal may legitimately omit from/to (e.g. the protected-merge
      // approval gate, where no transition was ever requested): render the
      // reason alone rather than a fake `? → ?` (R-B07). When both states
      // are present — the controller chokepoint always carries them — the
      // `from → to` pair reads as before.
      const from = str('from');
      const to = str('to');
      const states = from !== '' && to !== '' ? ` · ${from} → ${to}` : '';
      return `✖${who} transition refused${states}${str('reason') ? ` (${str('reason')})` : ''}`;
    }
    case 'supervision.escalated':
      return `✖${who} supervision escalated${str('reason') ? ` · ${str('reason')}` : ''}`;
    case 'concurrency-changed': {
      const from = num('from');
      const to = num('to');
      const note = capacityNoteFromPayload(payload);
      return `scheduler: capacity ${from ?? '?'}↔${to ?? '?'}${note ? ` · ${note}` : ''}`;
    }
    case 'learning.explanation': {
      const diffRef = str('diffRef');
      const model = str('model');
      return `${'◆'}${who} (generated${diffRef ? ` · ${diffRef}` : ''}${model ? ` · by ${model}` : ''}) explanation: ${str('text')}`;
    }
    case 'log': {
      const line = str('line');
      return line || `${'·'}${who} log`;
    }
    default:
      return `${'·'}${who} ${sanitize(kind)}`;
  }
}

/** CPU-load note extracted from a capacity payload (CORRECTION 1 item 3). */
function capacityNoteFromPayload(payload: Record<string, unknown>): string {
  const reasons = Array.isArray(payload.reasons) ? payload.reasons : [];
  const cpu = reasons.find((r) => typeof r === 'string' && r.toLowerCase().includes('cpu load'));
  if (typeof cpu === 'string') {
    const m = cpu.match(/CPU load\s+([\d.]+)\s+on\s+([\d.]+)\s+CPUs/);
    if (m) return `CPU load ${m[1]} on ${m[2]} CPUs`;
  }
  const first = reasons.find((r) => typeof r === 'string');
  if (typeof first !== 'string') return '';
  // Cap the binding-constraint note ('configured maxWorkers cap (2) is
  // the binding constraint' → 'maxWorkers cap 2 binding') so the folded
  // line fits a pane at wide sizes (CORRECTION 1 items 3/5).
  const m = first.match(/maxWorkers[^()]*\((\d+)\)/);
  if (m) return `maxWorkers cap ${m[1]} binding`;
  return sanitize(first.slice(0, 48));
}

/** `from↔to` capacity pair for the folded counter line (item 3). */
function capacityPair(event: Record<string, unknown>): string {
  const payload = (event.payload !== null && typeof event.payload === 'object')
    ? (event.payload as Record<string, unknown>)
    : {};
  const from = typeof payload.from === 'number' ? payload.from : '?';
  const to = typeof payload.to === 'number' ? payload.to : '?';
  return `${from}↔${to}`;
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

/** Learning aids as shown in the detail pane (M11-01, DW-021; ADR-020/041). */
export interface TuiLearningGitAid {
  action: string;
  command: string;
  effect: string;
}

export interface TuiLearningAids {
  projectId: string;
  learningOn: boolean;
  state: 'indexed' | 'not-indexed';
  entries: Array<{ path: string; kind: string }>;
  git: TuiLearningGitAid[];
  checklistEntryPoint: { id: string; label: string } | null;
}

/** One stored labelled explanation (M11-01): same record both surfaces show. */
export interface TuiLearningExplanation {
  taskId: string;
  diffRef: string;
  model: string;
  generatedAt: number;
  text: string;
  label: 'generated';
}

/** Bounded store for the detail pane (ADR-020 bounded view memory). */
export const LEARNING_EXPLANATIONS_CAP = 5;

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
  /** Mission-control focus (M9-06; mirrors `focus` with the extra panes). */
  mcFocus: TuiMcPaneId;
  /** Mission-control layout at the last known terminal size. */
  mcLayout: TuiMcLayout;
  /** Focus mode (§08): wide hides the inspector + bottom band; standard shows one pane. */
  focusMode: boolean;
  /** Current theme (M9-06). */
  theme: TuiTheme;
  /** Whether colour is suppressed (NO_COLOR / high-contrast forced plain). */
  noColor: boolean;
  /** Reduced-motion: ticker and other non-essential animation are frozen. */
  reducedMotion: boolean;
  /** Dashboard roster (M9-06 agents panel). */
  agents: readonly TuiAgentRow[];
  /** Provider health rows (M9-06 strip). */
  providers: readonly TuiProviderRow[];
  /** Dashboard feature-detected: true once /v1/dashboard answered 404. */
  dashboardUnavailable: boolean;
  /** Currently selected task for the task board cursor. */
  selectedTaskId: string | null;
  /** Selected agent in the agents panel. */
  selectedAgentId: string | null;
  /** Task detail overlay open state. */
  detailOpen: boolean;
  /** Task whose detail is shown when detailOpen. */
  detailTaskId: string | null;
  /** Command palette visible. */
  paletteOpen: boolean;
  /** Palette query text (bounded). */
  paletteText: string;
  /** Palette highlighted index. */
  paletteIndex: number;
  /** Filter input visible. */
  filtering: boolean;
  /** Filter text narrowing board/agents. */
  filterText: string;
  /** Help overlay visible. */
  helpOpen: boolean;
  /** Active project id shown in the header (null = all). */
  projectId: string | null;
  /** Project display name for the header. */
  projectName: string | null;
  /** Event timestamps (ms) for the events-per-minute sparkline (bounded). */
  eventTimes: readonly number[];
  /** Whether a dashboard row has arrived at least once. */
  dashboardArrived: boolean;
  /** Architect leases from the dashboard (R-I03); empty when absent. */
  architects: readonly TuiArchitectRow[];
  /** Epoch ms of the last successful tasks/dashboard refresh; null = never. */
  lastUpdateMs: number | null;
  /** Task whose conversation is loaded (R-I05); null = none loaded. */
  conversationTaskId: string | null;
  /** Loaded entries; null = load failed ("conversation unavailable"). */
  conversationEntries: readonly TuiConversationEntry[] | null;
  /** Steering note input in the footer (R-I05); null = not steering. */
  steering: { taskId: string; text: string } | null;
  /** Selected task's own worker-log lines (CORRECTION 1 item 6); empty ⇒ events fallback. */
  taskLogLines: readonly string[];
  /** Task the log pane is showing (item 6). */
  logTaskId: string | null;
  /** Folded scheduler/system counter (item 3): changes seen + last capacity pair. */
  systemChanges: number;
  /** Last capacity pair for the folded line, e.g. `0↔2` (item 3). */
  systemCapacity: string | null;
  /** Last payload excerpt kept for the folded line (CPU load note; item 3). */
  systemNote: string | null;
  /** Machine gauges (addendum): sampled ≤ every 2 s by cli/tui.ts; null fields read as `—`. */
  machine: TuiMachineReading | null;
  /** Runs counters (addendum): free/paid/agent-time; nulls read as `—`. */
  runs: TuiRunsReading | null;
  /** Appended-event clock for the away summary (addendum); null = never hooked up. */
  awayClock: number | null;
  /** Task statuses at disconnect, for the "while you were away" summary (addendum). */
  awaySnapshot: ReadonlyMap<string, string> | null;
  /** Away summary line text while it is shown (addendum); dismissed by any key. */
  awayLine: string | null;
  /** Package version shown after the wordmark (addendum header). */
  version: string;
  /** Learning aids for the detail pane; null hides every learning line (M11-01). */
  learningAids: TuiLearningAids | null;
  /** Bounded labelled explanations for `learningTaskId` only (M11-01). */
  learningExplanations: readonly TuiLearningExplanation[];
  learningTaskId: string | null;
}

export function createTuiModel(): TuiModelState {
  return {
    connection: 'connecting',
    // Legacy focus boots in step with mcFocus (`tasks`): Enter-to-detail is
    // gated on the legacy pane, so a divergent boot value (previously
    // `events`) made Enter a no-op in live sessions until a tab jump
    // happened to resync the two.
    focus: 'tasks',
    lines: [],
    totalReceived: 0,
    scrollOffset: 0,
    tasks: [],
    confirming: null,
    approvalMessage: null,
    pasted: null,
    lastEventId: 0,
    mcFocus: 'tasks',
    mcLayout: { pane: 'tasks', visiblePanes: ['tasks', 'detail', 'log', 'events'], tabbedPanes: ['tasks', 'detail', 'log', 'events'], widePanes: ['tasks', 'detail', 'log', 'events'], mode: 'wide' },
    focusMode: false,
    theme: 'dark',
    noColor: false,
    reducedMotion: false,
    agents: [],
    providers: [],
    dashboardUnavailable: false,
    selectedTaskId: null,
    selectedAgentId: null,
    detailOpen: false,
    detailTaskId: null,
    paletteOpen: false,
    paletteText: '',
    paletteIndex: 0,
    filtering: false,
    filterText: '',
    helpOpen: false,
    projectId: null,
    projectName: null,
    eventTimes: [],
    dashboardArrived: false,
    architects: [],
    lastUpdateMs: null,
    conversationTaskId: null,
    conversationEntries: null,
    steering: null,
    taskLogLines: [],
    logTaskId: null,
    systemChanges: 0,
    systemCapacity: null,
    systemNote: null,
    machine: null,
    runs: null,
    awayClock: null,
    awaySnapshot: null,
    awayLine: null,
    version: '0.1.0',
    learningAids: null,
    learningExplanations: [],
    learningTaskId: null,
  };
}

/**
 * Append events into the bounded window: only the most recent `window`
 * lines stay in the pane; the total count keeps growing so the status
 * bar reports the true received total under a flood (ADR-020).
 */
export function appendEvents(state: TuiModelState, events: readonly Record<string, unknown>[], windowSize: number = TUI_WINDOW, nowMs: number = Date.now()): TuiModelState {
  if (events.length === 0) return state;
  let lines = [...state.lines];
  let systemChanges = state.systemChanges;
  let systemCapacity = state.systemCapacity;
  let systemNote = state.systemNote;
  const times: number[] = [];
  for (const event of events) {
    const createdAt = typeof event.createdAt === 'number' ? (event.createdAt as number) : nowMs;
    times.push(createdAt);
    const kind = typeof event.kind === 'string' ? event.kind : 'event';
    const line = formatEventLine(event);
    const human = humanEventText(event);
    if (kind === 'concurrency-changed') {
      // Fold repeated scheduler noise into one dimmed counter line (item 3):
      // the window keeps a single `scheduler:` line whose count grows, so
      // totalReceived still counts every event.
      systemChanges += 1;
      systemCapacity = capacityPair(event);
      const payload = (event.payload !== null && typeof event.payload === 'object')
        ? (event.payload as Record<string, unknown>)
        : {};
      const note = capacityNoteFromPayload(payload);
      if (note !== '') systemNote = note;
      const idx = lines.findIndex((l) => l.tone === 'muted');
      const folded: TuiLine = {
        id: line.id,
        text: `scheduler: capacity ${systemCapacity} · ${systemChanges} change${systemChanges === 1 ? '' : 's'}${systemNote ? ` · ${systemNote}` : ''}`,
        tone: 'muted',
        rawJson: human,
        foldedCount: systemChanges,
        capacityNote: systemCapacity,
      };
      if (idx >= 0) lines[idx] = folded;
      else lines.push(folded);
      continue;
    }
    const tone: TuiLine['tone'] = kind.startsWith('log') || kind.startsWith('knowledge') || kind.startsWith('learning') || kind.startsWith('candidates')
      ? 'neutral'
      : (human.startsWith('✖') ? 'warn' : human.startsWith('✓') ? 'ok' : 'task');
  // CORRECTION 2 item 3: remember the attempt owner on the line so the tree
  // row can show the model of a task with a launched attempt (the detail pane
  // already does); tasks without one omit the model entirely.
  const ownerMatch = kind === 'attempt-launched' && typeof event.taskId === 'string'
    && event.payload !== null && typeof event.payload === 'object'
    ? (event.payload as Record<string, unknown>).owner
    : undefined;
  const lineOwner = typeof ownerMatch === 'string' && ownerMatch !== '' ? sanitize(ownerMatch) : undefined;
  const lineTaskId = typeof event.taskId === 'string' ? sanitize(event.taskId) : undefined;
  lines.push({
    id: line.id, text: human, tone, rawJson: line.rawJson, at: createdAt,
    ...(lineOwner !== undefined ? { owner: lineOwner } : {}),
    ...(lineTaskId !== undefined ? { eventTaskId: lineTaskId } : {}),
  });
  }
  if (lines.length > windowSize) lines = lines.slice(lines.length - windowSize);
  const last = events[events.length - 1] as Record<string, unknown>;
  // M8-04 (DW-024): delivered events prove the stream is live, so a
  // `connecting` model becomes `connected` — explicit reconnecting/
  // unreachable states are left to `setConnection` (the client owns them).
  const connection = state.connection === 'connecting' ? 'connected' : state.connection;
  // CORRECTION 1 item 8: sparkline buckets use each event's real timestamp
  // (`createdAt` when present, else arrival), retained for 30 minutes.
  const fresh = [...state.eventTimes, ...times].filter((t) => nowMs - t < 30 * 60_000 && t <= nowMs + 60_000);
  return {
    ...state,
    connection,
    lines,
    totalReceived: state.totalReceived + events.length,
    lastEventId: Math.max(state.lastEventId, typeof last.id === 'number' ? (last.id as number) : 0),
    eventTimes: fresh.length > 10_000 ? fresh.slice(fresh.length - 10_000) : fresh,
    systemChanges,
    systemCapacity,
    systemNote,
  };
}

/**
 * The SSE stream opened (HTTP 200) before any event arrived (CORRECTION 3
 * item 1): an open stream proves the controller is live, so a `connecting`
 * model becomes `connected` with no event delivered yet. Explicit
 * `reconnecting`/`unreachable` states are left to `setConnection` (the
 * client owns them); `received N` is untouched.
 */
export function streamOpened(state: TuiModelState): TuiModelState {
  return state.connection === 'connecting' ? { ...state, connection: 'connected' } : state;
}

/** Field-wise task-row equality (CORRECTION 3 item 2 no-change poll guard). */
function taskRowEqual(a: TuiTaskRow, b: TuiTaskRow): boolean {
  return a.id === b.id && a.status === b.status && a.projectId === b.projectId
    && a.branch === b.branch && a.attempt === b.attempt
    && a.title === b.title && a.lastEventId === b.lastEventId
    && a.createdAt === b.createdAt && a.updatedAt === b.updatedAt
    && a.startedAt === b.startedAt && a.leasedAt === b.leasedAt
    && a.model === b.model && a.role === b.role
    && a.quotaUsedPct === b.quotaUsedPct && a.agentState === b.agentState
    && a.objective === b.objective && a.checkoutPath === b.checkoutPath;
}

/** Whether two task lists are row-for-row identical (same order). */
export function tasksEqual(a: readonly TuiTaskRow[], b: readonly TuiTaskRow[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (!taskRowEqual(a[i] as TuiTaskRow, b[i] as TuiTaskRow)) return false;
  }
  return true;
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

/** Focus a legacy pane, keeping mission-control focus in step (CORRECTION 1 item 7). */
export function focusPane(state: TuiModelState, pane: TuiPaneId): TuiModelState {
  const mcFocus = pane === 'tasks' ? 'tasks' : 'events';
  if (state.focus === pane && state.mcFocus === mcFocus) return state;
  return { ...state, focus: pane, mcFocus };
}

export function setConnection(state: TuiModelState, connection: TuiConnection): TuiModelState {
  return state.connection === connection ? state : { ...state, connection };
}

/**
 * Set the learning aids for the detail pane (M11-01). Learning off
 * (or a cleared seam) stores null, so every learning line disappears.
 */
export function setLearningAids(state: TuiModelState, aids: TuiLearningAids | null): TuiModelState {
  if (aids === null || aids.learningOn !== true) {
    return state.learningAids === null && state.learningExplanations.length === 0
      ? state
      : { ...state, learningAids: null, learningExplanations: [], learningTaskId: null };
  }
  return { ...state, learningAids: aids };
}

/**
 * Set the bounded labelled explanations for one task (M11-01). Another
 * task's records are dropped; when learning is off nothing is stored.
 */
export function setLearningExplanations(
  state: TuiModelState,
  taskId: string,
  explanations: readonly TuiLearningExplanation[],
): TuiModelState {
  if (state.learningAids?.learningOn !== true) return { ...state, learningExplanations: [], learningTaskId: null };
  const kept = explanations.filter((e) => e.taskId === taskId).slice(0, LEARNING_EXPLANATIONS_CAP);
  return { ...state, learningExplanations: kept, learningTaskId: kept.length > 0 ? taskId : null };
}

export function setTasks(state: TuiModelState, tasks: readonly TuiTaskRow[]): TuiModelState {
  // CORRECTION 3 item 2: an unchanged poll (same rows, selection kept, no
  // pending away summary) returns the same state object, so the renderer
  // does not repaint for a no-change refresh tick.
  if (
    state.awaySnapshot === null
    && tasksEqual(state.tasks, tasks)
    && (state.selectedTaskId === null ? tasks.length === 0 : tasks.some((t) => t.id === state.selectedTaskId))
  ) return state;
  // Keep a valid selection; otherwise select the first task so the log
  // pane title and its worker log (CORRECTION 1 item 6) resolve on load.
  const keep = state.selectedTaskId !== null && tasks.some((t) => t.id === state.selectedTaskId);
  // Addendum: a snapshot taken at disconnect becomes the "while you were
  // away" summary the first time fresh rows land after the reconnect.
  const awayLine = state.awaySnapshot !== null ? awaySummaryText(state.awaySnapshot, tasks) : state.awayLine;
  return {
    ...state,
    tasks: [...tasks],
    selectedTaskId: keep ? state.selectedTaskId : (tasks[0]?.id ?? null),
    awaySnapshot: state.awaySnapshot !== null ? null : state.awaySnapshot,
    awayLine,
  };
}

/**
 * Replace one project's slice of the task list (CORRECTION 2 item 1: the
 * all-projects view loads each project separately; SSE-triggered refreshes
 * update the right project). Other projects' rows and the selection stay.
 */
export function setTasksForProject(
  state: TuiModelState,
  projectId: string,
  tasks: readonly TuiTaskRow[],
): TuiModelState {
  const kept = state.tasks.filter((t) => t.projectId !== projectId);
  // CORRECTION 3 item 2: an unchanged slice (same rows, selection kept)
  // returns the same state object — the poll tick must not repaint.
  if (
    tasksEqual(state.tasks.filter((t) => t.projectId === projectId), tasks)
    && (state.selectedTaskId === null ? tasks.length === 0 && kept.length === 0 : [...kept, ...tasks].some((t) => t.id === state.selectedTaskId))
  ) return state;
  const next = [...kept, ...tasks];
  const keep = state.selectedTaskId !== null && next.some((t) => t.id === state.selectedTaskId);
  return {
    ...state,
    tasks: next,
    selectedTaskId: keep ? state.selectedTaskId : (next[0]?.id ?? null),
  };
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
 * Whether the approve control may be offered: the confirmed approval
 * sends the supported local review-pass command (`commands`, local
 * scope — m12-review-workflow), so `local` is required; `approve` scope
 * alone no longer arms it (the protected approve-merge route stays
 * fenced server-side). The server stays authoritative — this gate only
 * hides a doomed action.
 */
export function canApproveInTui(scopes: readonly string[]): boolean {
  return scopes.includes('local');
}

/** Whether a local review/integrate control may be offered (`local` scope). */
export function canConfirmLocalInTui(scopes: readonly string[]): boolean {
  return scopes.includes('local');
}

/** The supported review command for a status (m12-review-workflow). */
export function reviewCommandForStatus(status: string): { command: 'review'; verdict: 'pass' } | null {
  return status === 'awaiting-review' ? { command: 'review', verdict: 'pass' } : null;
}

/** The supported local integrate command for a status (m12-review-workflow). */
export function integrateCommandForStatus(status: string): { command: 'integrate' } | null {
  return status === 'reviewed' ? { command: 'integrate' } : null;
}

/** The approval item the confirmation shows before any request is sent. */
export function approvalItemFor(state: TuiModelState, taskId: string): TuiApprovalItem | null {
  const task = state.tasks.find((t) => t.id === taskId);
  if (!task) return null;
  return { taskId: task.id, status: task.status, branch: task.branch, actor: 'cli', command: 'pass', verdict: undefined };
}

/** Shared arming for the two-step confirmation: shows the item, sends nothing. */
function armConfirmation(
  state: TuiModelState,
  taskId: string,
  command: TuiApprovalItem['command'],
  verdict: 'pass' | 'fail' | undefined,
): TuiModelState {
  const item = approvalItemFor(state, taskId);
  if (!item) {
    return { ...state, approvalMessage: `no such task in view: ${sanitize(taskId)}` };
  }
  const supported = command === 'pass'
    ? item.status === 'awaiting-review'
    : command === 'review'
      ? reviewCommandForStatus(item.status) !== null
      : integrateCommandForStatus(item.status) !== null;
  if (!supported) {
    const label = command === 'pass' ? 'approval' : command === 'review' ? 'review' : 'local integration';
    return {
      ...state,
      approvalMessage: `${label} is not supported for task ${sanitize(item.taskId)} in status ${sanitize(item.status)}`,
    };
  }
  return { ...state, confirming: { ...item, command, verdict }, approvalMessage: null };
}

/**
 * Begin (or refuse) an approval: shows the item first, sends nothing.
 * Requires `local` scope — the approval sends the local review-pass
 * command, so approve-only scope must not arm it.
 */
export function beginApproval(state: TuiModelState, taskId: string, scopes: readonly string[]): TuiModelState {
  if (!canApproveInTui(scopes)) {
    return { ...state, approvalMessage: 'not admitted: approval requires local scope' };
  }
  return armConfirmation(state, taskId, 'pass', undefined);
}

/**
 * Begin (or refuse) a supported local review/integrate confirmation
 * (m12-review-workflow): requires `local` scope, supports only the
 * declared status edges (awaiting-review -> reviewed, reviewed ->
 * integrated), shows the item first, and sends nothing.
 */
export function beginConfirmation(
  state: TuiModelState,
  taskId: string,
  scopes: readonly string[],
  command: { command: 'review'; verdict: 'pass' | 'fail' } | { command: 'integrate' },
): TuiModelState {
  if (!canConfirmLocalInTui(scopes)) {
    return { ...state, approvalMessage: 'not admitted: review and local integration require local scope' };
  }
  return armConfirmation(
    state,
    taskId,
    command.command,
    command.command === 'review' ? command.verdict : undefined,
  );
}

/**
 * Select the review verdict inside an armed review confirmation
 * (m12-review-workflow): p/f switch the armed verdict before y sends.
 * Non-review confirmations (approval pass / integrate) are unchanged.
 */
export function setConfirmationVerdict(state: TuiModelState, verdict: 'pass' | 'fail'): TuiModelState {
  if (state.confirming === null || state.confirming.command !== 'review') return state;
  return { ...state, confirming: { ...state.confirming, verdict } };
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

// ---------------------------------------------------------------------------
// Mission control view model (M9-06, ADR-041 decision 7). Pure text
// derivation over the state above; app.ts renders what these return.
// ---------------------------------------------------------------------------

/** Palette actions with stable labels (M9-06). */
export const PALETTE_ACTIONS: readonly PaletteActionName[] = [
  'approve', 'integrate', 'review', 'retry', 'pause', 'switch-project', 'filter', 'setup', 'quit',
];

/** Mission-control themes in cycle order (M9-06). */
export const TUI_THEMES: readonly TuiTheme[] = ['dark', 'light', 'high-contrast'];

/** Advance the theme (M9-06): dark → light → high-contrast → dark. */
export function nextTheme(theme: TuiTheme): TuiTheme {
  const i = TUI_THEMES.indexOf(theme);
  return TUI_THEMES[(i < 0 ? 0 : i + 1) % TUI_THEMES.length] as TuiTheme;
}

/** Cycle the active theme (M9-06). */
export function cycleTheme(state: TuiModelState): TuiModelState {
  return { ...state, theme: nextTheme(state.theme) };
}

/** Set theme (M9-06). */
export function setTheme(state: TuiModelState, theme: TuiTheme): TuiModelState {
  return { ...state, theme };
}

/** Toggle §08 focus mode (R-I01): preserves selection/scroll/connection state. */
export function toggleFocusMode(state: TuiModelState): TuiModelState {
  return { ...state, focusMode: !state.focusMode };
}

/** Force plain rendering (NO_COLOR / reduced-motion; M9-06). */
export function setNoColor(state: TuiModelState, noColor: boolean): TuiModelState {
  return { ...state, noColor };
}

/** Set reduced-motion (M9-06). */
export function setReducedMotion(state: TuiModelState, reducedMotion: boolean): TuiModelState {
  return { ...state, reducedMotion };
}

/** Current project shown in the header (M9-06). */
export function setProject(state: TuiModelState, projectId: string | null, projectName: string | null): TuiModelState {
  return { ...state, projectId, projectName };
}

/** Mission-control tab order (addendum: tree · detail · log · events). */
export const MC_PANE_ORDER: readonly TuiMcPaneId[] = ['tasks', 'detail', 'log', 'events'];

/** Next mission-control pane in tab order (M9-06). */
export function nextMcPane(pane: TuiMcPaneId, dir: 1 | -1): TuiMcPaneId {
  const idx = MC_PANE_ORDER.indexOf(pane);
  const base = idx < 0 ? 0 : idx;
  const next = ((base + dir) % MC_PANE_ORDER.length + MC_PANE_ORDER.length) % MC_PANE_ORDER.length;
  return MC_PANE_ORDER[next] as TuiMcPaneId;
}

/** Layout at a terminal width (§08; R-I01): ≥120 wide (tree + inspector + machine/runs), 80–119 standard (inspector hidden), <80 narrow (one tabbed pane). */
export function layoutForCols(cols: number): TuiMcLayout {
  const all: readonly TuiMcPaneId[] = ['tasks', 'detail', 'log', 'events'];
  if (cols >= 120) return { pane: 'tasks', visiblePanes: all, tabbedPanes: all, widePanes: all, mode: 'wide' };
  if (cols >= 80) return { pane: 'tasks', visiblePanes: ['tasks'], tabbedPanes: all, widePanes: all, mode: 'medium' };
  return { pane: 'tasks', visiblePanes: ['tasks'], tabbedPanes: all, widePanes: all, mode: 'narrow' };
}

/** Layout the model currently renders (M9-06). */
export function mcLayoutFor(state: TuiModelState): TuiMcLayout {
  return state.mcLayout;
}

/** Focus a mission-control pane, keeping legacy focus in step (M9-06). */
export function focusMcPane(state: TuiModelState, pane: TuiMcPaneId): TuiModelState {
  const legacy: TuiPaneId = pane === 'tasks' ? 'tasks' : 'events';
  return { ...state, mcFocus: pane, focus: legacy };
}

/** Set machine gauges (addendum; cli/tui.ts samples at most every 2 s). */
export function setMachine(state: TuiModelState, machine: TuiMachineReading | null): TuiModelState {
  return { ...state, machine };
}

/** Set runs counters (addendum; free-vs-paid from the dashboard fallback). */
export function setRuns(state: TuiModelState, runs: TuiRunsReading | null): TuiModelState {
  return { ...state, runs };
}

/** Set the version shown after the wordmark (addendum header). */
export function setVersion(state: TuiModelState, version: string): TuiModelState {
  return { ...state, version: sanitize(version.slice(0, 24)) };
}

/**
 * Away-clock hook (addendum): after a disconnect/reconnect cycle the next
 * `setTasks` (or an explicit `noteReconnect`) composes the "while you were
 * away" summary from status deltas. Returns the state with a snapshot taken
 * at disconnect; on reconnect the summary line replaces `awayLine`.
 */
export function noteDisconnected(state: TuiModelState): TuiModelState {
  return {
    ...state,
    awaySnapshot: new Map(state.tasks.map((t) => [t.id, t.status] as const)),
    awayLine: null,
  };
}

/** Away summary text from old → new statuses (addendum: finished/needs review). */
export function awaySummaryText(before: ReadonlyMap<string, string>, after: readonly TuiTaskRow[]): string | null {
  let finished = 0;
  let review = 0;
  let appeared = 0;
  for (const t of after) {
    const prev = before.get(t.id);
    const doneNow = t.status === 'approved-merge' || t.status === 'integrated' || t.status === 'reviewed';
    const doneBefore = prev === 'approved-merge' || prev === 'integrated' || prev === 'reviewed';
    if (prev === undefined) appeared += 1;
    else if (doneNow && !doneBefore) finished += 1;
    if (prev !== undefined && t.status === 'awaiting-review' && prev !== 'awaiting-review') review += 1;
  }
  const parts: string[] = [];
  if (finished > 0) parts.push(`${finished} task${finished === 1 ? '' : 's'} finished`);
  if (review > 0) parts.push(`${review} needs review`);
  if (appeared > 0) parts.push(`${appeared} new`);
  if (parts.length === 0) return null;
  return `while you were away: ${parts.join(', ')}`;
}

/**
 * Tasks needing the user first (addendum "needs you" lane): awaiting
 * review, escalated to the owner, or parked at an approval gate. Order is
 * stable (input order) so the lane never reshuffles under the cursor.
 */
export function needsYouTasks(tasks: readonly TuiTaskRow[]): TuiTaskRow[] {
  // §08 (R-I01): finished (approved-merge/integrated) work is archived, never
  // floated as needing the user; only live review/escalation states lane here.
  return tasks.filter((t) => t.status === 'awaiting-review' || t.status === 'escalated');
}

/** Latest attempt owner per task from the bounded window (CORRECTION 2 item 3). */
export function attemptOwnerFor(state: TuiModelState, taskId: string): string | null {
  for (let i = state.lines.length - 1; i >= 0; i -= 1) {
    const l = state.lines[i] as TuiLine;
    if (l.owner !== undefined && l.eventTaskId === taskId) return l.owner;
  }
  return null;
}

/** Latest readable sentence per task from the bounded window (addendum tree
 * line 3): the last line mentioning the task id, sentence head only. The
 * folded scheduler line is excluded (system noise, item 3).
 */
export function latestEventFor(state: TuiModelState, taskId: string): string | null {
  for (let i = state.lines.length - 1; i >= 0; i -= 1) {
    const l = state.lines[i] as TuiLine;
    if (l.tone === 'muted') continue;
    if (l.text.includes(taskId) || l.rawJson.includes(taskId)) return l.text;
  }
  return null;
}

/** Relative age from ms: `3m ago`, `2h 5m ago`, `45s ago` (addendum tree). */
export function relativeAgeLabel(atMs: number | undefined, nowMs: number): string {
  if (typeof atMs !== 'number' || !Number.isFinite(atMs)) return '?';
  const diff = Math.max(0, nowMs - atMs);
  const secs = Math.floor(diff / 1000);
  const mins = Math.floor(secs / 60);
  const hours = Math.floor(mins / 60);
  const days = Math.floor(hours / 24);
  if (days > 0) return `${days}d ago`;
  if (hours > 0) return `${hours}h ${mins % 60}m ago`;
  if (mins > 0) return `${mins}m ago`;
  return `${secs}s ago`;
}

/** Sync the stored layout with a terminal width (CORRECTION 1 item 7). */
export function setLayout(state: TuiModelState, cols: number): TuiModelState {
  const next = layoutForCols(cols);
  const cur = state.mcLayout;
  if (cur.mode === next.mode && cur.visiblePanes.every((p, i) => next.visiblePanes[i] === p)) return state;
  return { ...state, mcLayout: next };
}

/** Open/close the command palette (M9-06). */
export function setPaletteOpen(state: TuiModelState, open: boolean): TuiModelState {
  return { ...state, paletteOpen: open, paletteIndex: 0, paletteText: open ? state.paletteText : '' };
}

/** Set the palette query (bounded, sanitised; M9-06). */
export function setPaletteText(state: TuiModelState, text: string): TuiModelState {
  return { ...state, paletteText: sanitize(text.slice(0, 80)), paletteIndex: 0 };
}

/** Move the palette highlight (M9-06). */
export function movePalette(state: TuiModelState, delta: number): TuiModelState {
  const visible = paletteCandidates(state);
  if (visible.length === 0) return state;
  const idx = Math.min(visible.length - 1, Math.max(0, state.paletteIndex + delta));
  return { ...state, paletteIndex: idx };
}

/** Palette actions filtered by the query (M9-06). */
export function paletteCandidates(state: TuiModelState): PaletteActionName[] {
  const q = state.paletteText.trim().toLowerCase();
  if (q === '') return [...PALETTE_ACTIONS];
  return PALETTE_ACTIONS.filter((name) =>
    name.toLowerCase().includes(q) || (paletteActionToIntent(name).kind !== 'unknown' && ('label' in paletteActionToIntent(name) ? (paletteActionToIntent(name) as { label: string }).label.toLowerCase().includes(q) : false)),
  );
}

/** The palette action currently highlighted (M9-06). */
export function paletteSelection(state: TuiModelState): PaletteActionName | null {
  const visible = paletteCandidates(state);
  return visible[state.paletteIndex] ?? null;
}

/** Open/close the filter input (M9-06). */
export function setFiltering(state: TuiModelState, filtering: boolean): TuiModelState {
  return { ...state, filtering, filterText: filtering ? state.filterText : '' };
}

/** Set the filter text (bounded, sanitised; M9-06). */
export function setFilterText(state: TuiModelState, text: string): TuiModelState {
  return { ...state, filterText: sanitize(text.slice(0, 120)) };
}

/** Open/close the help overlay (M9-06). */
export function setHelpOpen(state: TuiModelState, open: boolean): TuiModelState {
  return { ...state, helpOpen: open };
}

/** Open task detail for a task (M9-06). */
export function openDetail(state: TuiModelState, taskId: string): TuiModelState {
  return { ...state, detailOpen: true, detailTaskId: sanitize(taskId) };
}

/** Close task detail (M9-06). */
export function closeDetail(state: TuiModelState): TuiModelState {
  return { ...state, detailOpen: false, detailTaskId: null };
}

/** Select a task (M9-06 board cursor). */
export function selectTask(state: TuiModelState, taskId: string | null): TuiModelState {
  return { ...state, selectedTaskId: taskId === null ? null : sanitize(taskId) };
}

/** Move the task selection by delta (M9-06). */
export function moveTaskSelection(state: TuiModelState, delta: number): TuiModelState {
  const visible = filteredTasks(state);
  if (visible.length === 0) return { ...state, selectedTaskId: null };
  const idx = visible.findIndex((t) => t.id === state.selectedTaskId);
  const cur = idx < 0 ? 0 : idx;
  const next = Math.min(visible.length - 1, Math.max(0, cur + delta));
  const task = visible[next] as TuiTaskRow;
  return { ...state, selectedTaskId: task.id };
}

/** Select an agent (M9-06). */
export function selectAgent(state: TuiModelState, agentId: string | null): TuiModelState {
  return { ...state, selectedAgentId: agentId };
}

/** Move the agent selection by delta (M9-06). */
export function moveAgentSelection(state: TuiModelState, delta: number): TuiModelState {
  const visible = filteredAgents(state);
  if (visible.length === 0) return { ...state, selectedAgentId: null };
  const idx = visible.findIndex((a) => a.taskId === state.selectedAgentId);
  const cur = idx < 0 ? 0 : idx;
  const next = Math.min(visible.length - 1, Math.max(0, cur + delta));
  const agent = visible[next] as TuiAgentRow;
  return { ...state, selectedAgentId: agent.taskId };
}

/** Filter predicate over a row's searchable text (M9-06). */
export function matchesFilter(rowText: string, filter: string): boolean {
  const f = filter.trim().toLowerCase();
  if (f === '') return true;
  return rowText.toLowerCase().includes(f);
}

/** Tasks narrowed by the filter (M9-06). */
export function filteredTasks(state: TuiModelState): TuiTaskRow[] {
  return state.tasks.filter((t) => matchesFilter(`${t.id} ${t.status} ${t.projectId} ${t.branch ?? ''} ${t.title ?? ''}`, state.filterText));
}

/** Agents narrowed by the filter (M9-06). */
export function filteredAgents(state: TuiModelState): TuiAgentRow[] {
  return state.agents.filter((a) => matchesFilter(`${a.taskId} ${a.title} ${a.model} ${a.role ?? ''} ${a.state}`, state.filterText));
}

/** Live-log line colour from the palette tokens (R-I02): ok green, error red, else plain. */
function logTone(l: TuiLine): TuiSeg['tone'] {
  return l.tone === 'warn' ? 'failed' : l.tone === 'ok' ? 'done' : 'plain';
}

/** Selected-task worker log (CORRECTION 1 item 6): the task's own log wins; the events stream is only the fallback. */
export function logPaneLines(state: TuiModelState, limit: number): readonly TuiLine[] {
  if (state.taskLogLines.length > 0) {
    const out: TuiLine[] = [];
    // R-H07: tool paths read relative to the task checkout, so the file name survives truncation.
    const logTask = state.tasks.find((t) => t.id === state.logTaskId);
    const root = logTask?.checkoutPath ? logTask.checkoutPath.replace(/\/+$/, '') : null;
    // Checkouts live at `<checkoutsRoot>/<projectId>/<taskId>` (checkout/index.ts); used when the path was not probed.
    const tail = logTask ? `/${logTask.projectId}/${logTask.id}` : null;
    const relWord = (w: string): string => {
      if (root !== null) {
        if (w === root) return '.';
        if (w.startsWith(`${root}/`)) return w.slice(root.length + 1);
      }
      if (tail !== null && w.startsWith('/')) {
        const at = w.indexOf(`${tail}/`);
        if (w.endsWith(tail)) return '.';
        if (at >= 0) return w.slice(at + tail.length + 1);
      }
      return w;
    };
    // Files under the checkout lose the prefix; the checkout itself reads "."; a sibling such as `<task>0/` is left alone.
    const rel = (text: string): string => text.split(' ').map(relWord).join(' ');
    state.taskLogLines.slice(-Math.max(0, limit)).forEach((raw, i) => {
      const f = formatAgentLogLine(raw);
      if (f === null) return;
      out.push({
        id: -(i + 1),
        text: f.tag === 'log' ? f.text : `[${f.tag}] ${rel(f.text)}`,
        tone: f.tone === 'error' ? 'warn' : f.tone === 'ok' ? 'ok' : 'neutral',
        rawJson: raw,
      });
    });
    return out;
  }
  return agentLogLines(state, limit);
}

/** Store the selected task's conversation (null entries = unavailable). */
export function setConversation(state: TuiModelState, taskId: string, entries: readonly TuiConversationEntry[] | null): TuiModelState {
  return { ...state, conversationTaskId: taskId, conversationEntries: entries };
}

/** `n`: open the steer prompt, or explain why the task cannot be steered. */
export function beginSteer(state: TuiModelState): TuiModelState {
  const task = detailTaskFor(state) ?? state.tasks.find((t) => t.id === state.selectedTaskId) ?? state.tasks[0];
  if (task === undefined) return state;
  if (isTerminalStatus(task.status)) {
    return { ...state, approvalMessage: `task is ${sanitize(task.status)}; no further worker attempt will read a note` };
  }
  return { ...state, steering: { taskId: task.id, text: '' }, approvalMessage: null };
}

export function setSteerText(state: TuiModelState, text: string): TuiModelState {
  return state.steering === null ? state : { ...state, steering: { ...state.steering, text: oneLine(text).slice(0, STEER_NOTE_MAX) } };
}

export function cancelSteer(state: TuiModelState): TuiModelState {
  return state.steering === null ? state : { ...state, steering: null };
}

/** Enter: close the prompt; `send` is null for empty input (nothing happens). */
export function submitSteer(state: TuiModelState): { state: TuiModelState; send: { taskId: string; text: string } | null } {
  const st = state.steering;
  if (st === null) return { state, send: null };
  const text = st.text.trim();
  return { state: { ...state, steering: null }, send: text === '' ? null : { taskId: st.taskId, text } };
}

/** Footer prompt text: `steer t1 › note▏`, tail-clipped to `width`. */
export function steerPromptText(state: TuiModelState, width: number): string {
  const st = state.steering;
  if (st === null) return '';
  const head = `steer ${sanitize(st.taskId)} › `;
  const room = Math.max(1, width - displayWidth(head) - 1);
  const tail = [...st.text].slice(-room).join('');
  return `${head}${tail}▏`;
}

/** Conversation block rows for the detail column (empty until loaded). */
export function conversationRowsFor(state: TuiModelState, taskId: string, width: number, maxEntries: number): TuiRow[] {
  if (state.conversationTaskId !== taskId) return [];
  const out: TuiRow[] = [{ segs: [{ text: 'conversation', tone: 'label', bold: true }] }];
  const entries = state.conversationEntries;
  if (entries === null) return [...out, { segs: [{ text: 'conversation unavailable', tone: 'dim' }] }];
  if (entries.length === 0) return [...out, { segs: [{ text: '(no conversation yet)', tone: 'dim' }] }];
  for (const e of entries.slice(-Math.max(3, maxEntries))) {
    out.push({ segs: truncateSegs([{ text: conversationLine(e), tone: e.kind === 'note' ? 'accent' : 'plain' }], width) });
  }
  return out;
}

/** Set the selected task's worker-log lines (CORRECTION 1 item 6). */
export function setTaskLog(state: TuiModelState, taskId: string | null, lines: readonly string[]): TuiModelState {
  return {
    ...state,
    taskLogLines: lines.map((l) => sanitize(l)).slice(-TUI_WINDOW),
    logTaskId: taskId === null ? null : sanitize(taskId),
  };
}

/** Set the dashboard agents/providers (M9-06). */
export function setDashboard(
  state: TuiModelState,
  agents: readonly TuiAgentRow[],
  providers: readonly TuiProviderRow[],
  extra?: { runs?: TuiRunsReading | null; architects?: readonly TuiArchitectRow[]; nowMs?: number },
): TuiModelState {
  return {
    ...state,
    agents: [...agents],
    providers: [...providers],
    dashboardArrived: true,
    dashboardUnavailable: false,
    ...(extra?.runs !== undefined ? { runs: extra.runs } : {}),
    ...(extra?.architects !== undefined ? { architects: [...extra.architects] } : {}),
    ...(extra?.nowMs !== undefined ? { lastUpdateMs: extra.nowMs } : {}),
  };
}

/** Record a successful tasks refresh (LAST UPDATE, R-I03). */
export function setLastUpdate(state: TuiModelState, nowMs: number): TuiModelState {
  return { ...state, lastUpdateMs: nowMs };
}

/** Honest provider status copy (R-I03): never "healthy"/"active". */
export function providerStatusText(healthy: boolean | null): string {
  return healthy === true ? 'signed in' : healthy === false ? 'paused' : 'unknown';
}

/** One NEXT ACTION line from real task counts (R-I03). */
export function nextActionLine(state: TuiModelState): string {
  const n = (pred: (s: string) => boolean): number => state.tasks.filter((t) => pred(t.status)).length;
  const review = n((s) => s === 'awaiting-review');
  const bad = n((s) => s === 'failed' || s === 'blocked');
  const running = n((s) => s === 'running' || s === 'leased');
  const ready = n((s) => s === 'ready' || s === 'queued');
  const pl = (c: number, w: string): string => `${c} ${w}${c === 1 ? '' : 's'}`;
  if (review > 0) return `Open ${review} ready review${review === 1 ? '' : 's'}`;
  if (bad > 0) return `Inspect ${pl(bad, 'blocked/failed task')}`;
  if (running > 0) return `${pl(running, 'worker')} running`;
  if (ready > 0) return `${pl(ready, 'task')} ready to start`;
  return 'Nothing needs you';
}

/** Task-specific next action from one task's state (R-K12 F5). */
export function taskNextAction(status: string): string {
  switch (status) {
    case 'draft': return 'waiting to be scheduled';
    case 'ready': case 'queued': return 'waiting for an eligible runner';
    case 'leased': case 'running': return 'worker running — follow the log';
    case 'checkpointed': return 'stopped at a checkpoint — resume it';
    case 'awaiting-review': return 'review the diff, then approve or reject';
    case 'failed': case 'rejected': return 'retry or inspect the log';
    case 'blocked': case 'escalated': return 'inspect why it is blocked';
    case 'reviewed': case 'approved-merge': return 'integrate it';
    case 'integrated': return 'nothing to do';
    default: return 'inspect the task';
  }
}

/** Architect segment for the header (R-I03): live lease of the selected project only. */
export function architectHeaderText(state: TuiModelState, withHolder: boolean): string {
  const a = state.projectId === null
    ? (state.architects.length === 1 ? state.architects[0] : undefined)
    : state.architects.find((x) => x.projectId === state.projectId);
  if (a === undefined || !a.live) return '';
  return withHolder ? `epoch ${a.epoch} · ${sanitize(a.holder)}` : `epoch ${a.epoch}`;
}

/** LAST UPDATE label (R-I03): relative time, `—` before the first refresh. */
export function lastUpdateLabel(state: TuiModelState, nowMs: number): string {
  return state.lastUpdateMs === null ? '—' : relativeAgeLabel(state.lastUpdateMs, nowMs);
}

/** Mark the dashboard as unavailable (M9-06 feature detection). */
export function setDashboardUnavailable(state: TuiModelState): TuiModelState {
  return { ...state, dashboardUnavailable: true };
}

/** Format an ISO instant as elapsed text (M9-06). */
export function elapsedLabel(startedAt: string | null, nowMs: number): string {
  if (startedAt === null) return '?';
  const started = Date.parse(startedAt);
  if (Number.isNaN(started)) return '?';
  const diff = Math.max(0, nowMs - started);
  const secs = Math.floor(diff / 1000);
  const mins = Math.floor(secs / 60);
  const hours = Math.floor(mins / 60);
  if (hours > 0) return `${hours}h ${mins % 60}m`;
  if (mins > 0) return `${mins}m ${secs % 60}s`;
  return `${secs}s`;
}

/** Quota bar text (M9-06): unknown stays neutral '?', never 0%/100%. */
export function quotaLabel(quotaUsedPct: number | null): string {
  if (quotaUsedPct === null || !Number.isFinite(quotaUsedPct)) return '?';
  const clamped = Math.min(100, Math.max(0, quotaUsedPct));
  const filled = Math.round((clamped / 100) * 8);
  return `${'█'.repeat(filled)}${'░'.repeat(8 - filled)} ${Math.round(clamped)}%`;
}

/** Status dot glyph per lifecycle state (addendum palette). */
export function statusDot(state: string): string {
  if (state === 'running') return '◐';
  if (state === 'leased') return '◐';
  if (state === 'awaiting-review') return '◆';
  if (state === 'reviewed') return '●';
  if (state === 'failed' || state === 'rejected' || state === 'blocked') return '✖';
  if (state === 'approved-merge' || state === 'integrated') return '●';
  if (state === 'ready' || state === 'draft' || state === 'queued' || state === 'checkpointed' || state === 'retryable') return '○';
  return '○';
}

/**
 * ASCII fallback symbol per lifecycle state (DESIGN.md §03; R-I01): used at
 * narrow widths so a 16-colour/ASCII terminal keeps glyph + word legible.
 * Unknown states fall back to `?` (word `unknown` via `statusWord`).
 */
export function statusAscii(state: string): string {
  switch (state) {
    case 'running': case 'leased': case 'checkpointed': return '>';
    case 'ready': case 'draft': case 'queued': case 'retryable': return '+';
    case 'reviewed': case 'approved-merge': case 'integrated': return 'v';
    case 'awaiting-review': case 'escalated': return '?';
    case 'blocked': return '!';
    case 'failed': case 'rejected': return 'x';
    default: return '?';
  }
}

/** Lifecycle group key for the task board (CORRECTION 1 item 4). */
export function taskGroupLabel(status: string): string {
  switch (status) {
    case 'running':
    case 'leased': return 'Running';
    case 'awaiting-review': return 'Awaiting review';
    case 'reviewed': return 'Reviewed';
    case 'rejected': return 'Rejected';
    case 'ready':
    case 'draft':
    case 'queued': return 'Queued';
    case 'blocked': return 'Blocked';
    case 'failed': return 'Failed';
    // Finished/integrated work is archived, kept out of the active list (§08; R-I01).
    case 'integrated':
    case 'approved-merge': return 'Archived';
    default: return 'Other';
  }
}

/** Whether a task is finished/archived and must stay out of the active list. */
export function isArchivedTask(task: TuiTaskRow): boolean {
  return task.status === 'integrated' || task.status === 'approved-merge';
}

/** Task board group order (M9-06; CORRECTION 1 item 4: counts per group; Archived last, §08). */
export const TASK_GROUP_ORDER = ['Running', 'Awaiting review', 'Reviewed', 'Queued', 'Blocked', 'Failed', 'Rejected', 'Done', 'Archived', 'Other'] as const;

/** Group filtered tasks by lifecycle label (M9-06). */
export function groupedTasks(state: TuiModelState): Array<{ label: string; tasks: TuiTaskRow[] }> {
  const map = new Map<string, TuiTaskRow[]>();
  for (const t of filteredTasks(state)) {
    const label = taskGroupLabel(t.status);
    const arr = map.get(label) ?? [];
    arr.push(t);
    map.set(label, arr);
  }
  return TASK_GROUP_ORDER.filter((l) => map.has(l)).map((l) => ({ label: l, tasks: map.get(l) as TuiTaskRow[] }));
}

/** `Running 1 · Awaiting review 2 · …` summary for the board header (item 4). */
export function boardSummaryLine(state: TuiModelState): string {
  const counts = new Map<string, number>(TASK_GROUP_ORDER.map((l) => [l, 0]));
  for (const t of filteredTasks(state)) {
    const label = taskGroupLabel(t.status);
    counts.set(label, (counts.get(label) ?? 0) + 1);
  }
  return TASK_GROUP_ORDER.map((l) => `${l} ${counts.get(l) ?? 0}`).join(' · ');
}

/** Task age from createdAt/updatedAt (CORRECTION 1 item 4): `2m`, `1h 5m`, or `?`. */
export function taskAgeLabel(task: TuiTaskRow, nowMs: number): string {
  const at = task.createdAt ?? task.updatedAt;
  if (typeof at !== 'number' || !Number.isFinite(at)) return '?';
  const diff = Math.max(0, nowMs - at);
  const secs = Math.floor(diff / 1000);
  const mins = Math.floor(secs / 60);
  const hours = Math.floor(mins / 60);
  const days = Math.floor(hours / 24);
  if (days > 0) return `${days}d`;
  if (hours > 0) return `${hours}h ${mins % 60}m`;
  if (mins > 0) return `${mins}m`;
  return `${secs}s`;
}

/** One board row (CORRECTION 1 item 4): `▸ ● id · title · age` — the id is never truncated. */
export function taskBoardRow(task: TuiTaskRow, selected: boolean, nowMs: number): string {
  const marker = selected ? '▸' : ' ';
  const title = sanitize(task.title ?? task.objective ?? '');
  const titleNote = title === '' ? '' : ` · ${title}`;
  return `${marker}${statusDot(task.status)} ${sanitize(task.id)}${titleNote} · ${taskAgeLabel(task, nowMs)} · attempt ${task.attempt}`;
}

/** Header line (M9-06; addendum): wordmark, version, counts, project, pill, clock. */
export function headerLine(state: TuiModelState, nowMs: number): string {
  return rowText(headerRow(state, 1_000_000, nowMs));
}

/** Contextual footer hints (addendum): two rows at wide, one narrower; contextual states collapse to one row. */
export function footerLine(state: TuiModelState): string {
  const rows = footerRows(state, 'wide', 1_000_000);
  return rows.map(rowText).join(' · ');
}

/** Agents empty state (CORRECTION 1 item 5): one line, one instruction. */
export const AGENTS_EMPTY_LINE = 'No agents running · press : to plan a task';

/** Agent entry fields (CORRECTION 1 item 5): each `·`-separated field on its own wrapped line when the pane is narrow, so nothing is truncated. */
export function agentFields(agent: TuiAgentRow, selected: boolean, nowMs: number): string[] {
  const marker = selected ? '▸' : ' ';
  const role = agent.role ?? '?';
  const title = agent.title || agent.taskId;
  return [
    `${marker}${statusDot(agent.state)} ${agent.taskId} ${title}`,
    `${agent.model} · ${role} · ${elapsedLabel(agent.startedAt, nowMs)}`,
    `attempt ${agent.attempt} · quota ${quotaLabel(agent.quotaUsedPct)}`,
  ];
}

/** One agent panel line (M9-06): id · title · model · role · elapsed · attempt · quota bar, joined on one line when the pane is wide enough. */
export function agentLine(agent: TuiAgentRow, selected: boolean, nowMs: number): string {
  return agentFields(agent, selected, nowMs).join(' · ');
}

/** One provider strip cell (M9-06). */
export function providerLabel(provider: TuiProviderRow): string {
  const health = provider.healthy === null ? '?' : provider.healthy ? 'ok' : 'down';
  return `${provider.id}:${health} ${quotaLabel(provider.quotaUsedPct)}`;
}

/** Provider strip line (M9-06). */
export function providerStripLine(state: TuiModelState): string {
  if (state.providers.length === 0) return state.dashboardUnavailable ? 'providers: dashboard-unavailable (fixtures)' : 'providers: —';
  return state.providers.map(providerLabel).join('  ');
}

/** Sparkline for events per minute (CORRECTION 1 item 8): real event timestamps, last 30 minutes, one bucket per minute. */
export function sparkline(times: readonly number[], nowMs: number): string {
  const buckets: number[] = Array.from({ length: 30 }, () => 0);
  for (const t of times) {
    const minsAgo = Math.floor((nowMs - t) / 60_000);
    if (minsAgo < 0 || minsAgo >= 30) continue;
    const idx = 29 - minsAgo;
    buckets[idx] = (buckets[idx] as number) + 1;
  }
  const max = Math.max(1, ...buckets);
  const ramp = '▁▂▃▄▅▆▇█';
  return buckets.map((n) => ramp[Math.min(ramp.length - 1, Math.floor((n / max) * (ramp.length - 1)))] as string).join('');
}

/** Events ticker line (M9-06; CORRECTION 1 item 8: 30-minute window by real timestamp). */
export function tickerLine(state: TuiModelState, nowMs: number): string {
  const recent = state.eventTimes.filter((t) => nowMs - t < 60_000).length;
  return `events/min ${recent} ${sparkline(state.eventTimes, nowMs)}`;
}

/** Tab-bar line for medium/narrow layouts (CORRECTION 1 item 7). */
export function tabBarLine(state: TuiModelState): string {
  const tabs = MC_PANE_ORDER.map((p) => (p === state.mcFocus ? `[${p}]` : p)).join('  ');
  return `tabs: ${tabs}`;
}

/** Palette tone for a lifecycle status (addendum): glyph+word, never colour alone. */
export function statusTone(status: string): TuiSeg['tone'] {
  switch (status) {
    case 'running': case 'leased': case 'checkpointed': return 'running';
    case 'awaiting-review': return 'review';
    case 'reviewed': case 'approved-merge': case 'integrated': return 'done';
    case 'failed': case 'rejected': case 'blocked': case 'escalated': return 'failed';
    default: return 'idle';
  }
}

/** Status word per lifecycle state (addendum header counts + tree rows). */
export function statusWord(state: string): string {
  switch (state) {
    case 'running': return 'running';
    case 'leased': return 'running';
    case 'awaiting-review': return 'review';
    case 'reviewed': return 'done';
    case 'approved-merge': case 'integrated': return 'done';
    case 'failed': return 'failed';
    case 'rejected': return 'rejected';
    case 'blocked': return 'blocked';
    case 'ready': case 'draft': case 'queued': return 'ready';
    case 'checkpointed': return 'checkpointed';
    case 'retryable': return 'retryable';
    case 'escalated': return 'needs you';
    // Verified states only (§03/§08): an unrecognised state is `unknown`,
    // never a fabricated healthy/idle word.
    case 'unknown': return 'unknown';
    default: return 'unknown';
  }
}

/** Segment for a status: glyph + coloured word (addendum: never colour alone). */
export function statusSegs(status: string, ascii = false): TuiSeg[] {
  const word = statusWord(status);
  const glyph = ascii ? statusAscii(status) : statusDot(status);
  return [
    { text: `${glyph} `, tone: statusTone(status), bold: true },
    { text: word, tone: statusTone(status), bold: true },
  ];
}

/** Gauge bar for a percent (addendum machine box): null ⇒ '—'. */
export function gaugeBar(pct: number | null, cells: number): string {
  if (pct === null || !Number.isFinite(pct)) return '—'.repeat(Math.max(1, cells));
  const filled = Math.round((Math.min(100, Math.max(0, pct)) / 100) * cells);
  return `${'█'.repeat(filled)}${'░'.repeat(Math.max(0, cells - filled))}`;
}

/** Gauge tone (addendum): green → amber → red by utilisation. */
export function gaugeTone(pct: number | null): TuiSeg['tone'] {
  if (pct === null || !Number.isFinite(pct)) return 'dim';
  if (pct >= 90) return 'failed';
  if (pct >= 70) return 'warn';
  return 'done';
}

/** Absolute size: `1.2 GB`, `512 MB`, `—` when unknown (addendum). */
export function sizeText(mb: number | null): string {
  if (mb === null || !Number.isFinite(mb)) return '—';
  if (mb >= 1024) return `${(mb / 1024).toFixed(1)} GB`;
  return `${Math.round(mb)} MB`;
}

/** Percent text: `42%`, `—` when unknown (addendum gauges). */
export function pctText(pct: number | null): string {
  if (pct === null || !Number.isFinite(pct)) return '—';
  return `${Math.round(Math.min(100, Math.max(0, pct)))}%`;
}

/** Duration text from ms: `2m 10s`, `4m`, `1h 5m`, `—` when unknown (addendum runs). */
export function durationText(ms: number | null): string {
  if (ms === null || !Number.isFinite(ms)) return '—';
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

/** Selected-task row for the detail column (addendum): id → detailTaskId → agent → first. */
export function detailTaskFor(state: TuiModelState): TuiTaskRow | undefined {
  const want = state.detailTaskId ?? state.selectedTaskId ?? state.agents.find((a) => a.taskId === state.selectedAgentId)?.taskId ?? state.agents[0]?.taskId;
  return state.tasks.find((t) => t.id === want) ?? state.tasks[0];
}

/** Shorten a home path with `~` for the detail metadata row (addendum). */
export function shortHomePath(path: string, home: string): string {
  if (home !== '' && path.startsWith(home)) return `~${path.slice(home.length)}`;
  return path;
}

/** One lifecycle-timeline row for the detail column (addendum): `● sentence · 10:00`. */
export function timelineRowsFor(state: TuiModelState, taskId: string, limit: number): TuiRow[] {
  const mine = state.lines.filter((l) => l.tone !== 'muted' && (l.text.includes(taskId) || l.rawJson.includes(taskId)));
  const out: TuiRow[] = [];
  for (const l of mine.slice(-Math.max(0, limit))) {
    const when = typeof l.at === 'number' ? new Date(l.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';
    const tone: TuiSeg['tone'] = l.tone === 'warn' ? 'failed' : l.tone === 'ok' ? 'done' : 'dim';
    out.push({ segs: [{ text: '● ', tone, bold: true }, { text: l.text, tone: 'plain' }, ...(when !== '' ? [{ text: ` · ${when}`, tone: 'dim' as const }] : [])] });
  }
  return out;
}

/**
 * Header counts (addendum): running/review/done/failed segments with
 * glyphs (`◐ 2 running · ◆ 2 review · ● 1 done · ✖ 0 failed`).
 */
export function headerCountSegs(state: TuiModelState): TuiSeg[] {
  const counts = (pred: (s: string) => boolean): number => state.tasks.filter((t) => pred(t.status)).length;
  const group = (glyph: string, tone: TuiSeg['tone'], n: number, word: string): TuiSeg[] => [
    { text: `${glyph} `, tone, bold: true },
    { text: `${n} `, tone: 'name', bold: true },
    { text: word, tone: 'dim' },
  ];
  const segs: TuiSeg[] = [];
  const add = (...parts: TuiSeg[]): void => {
    if (segs.length > 0) segs.push({ text: ' · ', tone: 'dim' });
    segs.push(...parts);
  };
  add(...group('◐', 'running', counts((s) => s === 'running' || s === 'leased' || s === 'checkpointed'), 'running'));
  add(...group('◆', 'review', counts((s) => s === 'awaiting-review'), 'review'));
  add(...group('●', 'done', counts((s) => s === 'reviewed' || s === 'approved-merge' || s === 'integrated'), 'done'));
  add(...group('✖', 'failed', counts((s) => s === 'failed' || s === 'rejected' || s === 'blocked' || s === 'escalated'), 'failed'));
  return segs;
}

/** Connection pill segments (addendum header): glyph + word, never colour alone. */
export function connectionPillSegs(state: TuiModelState): TuiSeg[] {
  switch (state.connection) {
    case 'connected': return [{ text: '● ', tone: 'done', bold: true }, { text: 'connected', tone: 'done' }];
    case 'reconnecting': return [{ text: '◐ ', tone: 'warn', bold: true }, { text: 'reconnecting', tone: 'warn' }];
    case 'unreachable': return [{ text: '✖ ', tone: 'failed', bold: true }, { text: 'unreachable', tone: 'failed' }];
    default: return [{ text: '○ ', tone: 'idle', bold: true }, { text: 'connecting', tone: 'idle' }];
  }
}

/**
 * Machine box rows (addendum bottom-left): cpu/mem/swap/disk gauges with
 * percent and absolute values, the workers cap line, and the load sparkline.
 */
export function machineRows(state: TuiModelState, nowMs: number, sparkCells: number): TuiRow[] {
  const m = state.machine;
  const row = (label: string, pct: number | null, note: string): TuiRow => ({
    segs: [
      { text: `${label.padEnd(6)}`, tone: 'label' },
      { text: gaugeBar(pct, 10), tone: gaugeTone(pct) },
      { text: ` ${pctText(pct)}`, tone: 'plain' },
      ...(note !== '' ? [{ text: ` · ${note}`, tone: 'dim' as const }] : []),
    ],
  });
  const cpuPct = m === null ? null : m.cpuPct;
  const load = m !== null && m.load1 !== null && Number.isFinite(m.load1) ? `load ${m.load1.toFixed(2)}` : '';
  const rows: TuiRow[] = [
    row('cpu', cpuPct, load),
    row('mem', m === null ? null : m.memUsedPct, m === null ? '' : `${sizeText(m.memUsedMb)} / ${sizeText(m.memTotalMb)}`),
    row('swap', m === null ? null : m.swapPct, ''),
    row('disk', m === null ? null : m.diskUsedPct, m === null ? '' : `${sizeText(m.diskFreeMb)} free / ${sizeText(m.diskTotalMb)}`),
  ];
  const cap = state.systemCapacity ?? '?↔?';
  const note = state.systemNote ?? '';
  const changes = state.systemChanges;
  rows.push({
    segs: [
      { text: 'workers ', tone: 'label' },
      { text: `cap ${cap}`, tone: 'name', bold: true },
      ...(note !== '' ? [{ text: ` · ${note}`, tone: 'dim' as const }] : []),
      ...(changes > 0 ? [{ text: ` · ${changes} change${changes === 1 ? '' : 's'}`, tone: 'dim' as const }] : []),
    ],
  });
  const spark = sparkline(state.eventTimes, nowMs);
  const trimmed = sparkCells >= 30 ? spark : spark.slice(Math.max(0, spark.length - sparkCells));
  rows.push({
    segs: [
      { text: 'events ', tone: 'label' },
      { text: trimmed, tone: 'accent' },
    ],
  });
  return rows;
}

/**
 * Runs box rows (addendum bottom-right): big numbers for free runs, paid
 * runs and agent time, each with dim subtext, plus provider health chips
 * with quota bars (`—` while sources are unwired).
 */
export function runsRows(state: TuiModelState, nowMs?: number): TuiRow[] {
  const r = state.runs;
  const big = (label: string, value: number | null, sub: string): TuiRow => ({
    segs: [
      { text: `${label} `, tone: 'label' },
      { text: value === null ? '—' : String(value), tone: 'name', bold: true },
      ...(sub !== '' ? [{ text: ` · ${sub}`, tone: 'dim' as const }] : []),
    ],
  });
  const rows: TuiRow[] = [
    big('free', r === null ? null : r.freeRuns, ''),
    big('paid', r === null ? null : r.paidRuns, ''),
    {
      segs: [
        { text: 'agent time ', tone: 'label' },
        { text: r === null ? '—' : durationText(r.agentTimeMs), tone: 'name', bold: true },
        ...(r !== null && r.lastMs !== null ? [{ text: ` · last ${durationText(r.lastMs)}`, tone: 'dim' as const }] : []),
        ...(r !== null && r.avgMs !== null ? [{ text: ` · ø ${durationText(r.avgMs)}`, tone: 'dim' as const }] : []),
      ],
    },
  ];
  if (nowMs !== undefined) {
    rows.push({ segs: [{ text: 'last update ', tone: 'label' }, { text: lastUpdateLabel(state, nowMs), tone: 'dim' }] });
  }
  if (state.providers.length === 0) {
    rows.push({ segs: [{ text: 'providers ', tone: 'label' }, { text: state.dashboardUnavailable ? 'dashboard-unavailable (fixtures)' : '—', tone: 'dim' }] });
  } else {
    for (const p of state.providers) {
      rows.push({
        segs: [
          { text: `${sanitize(p.id)} `, tone: 'label' },
          { text: `${p.healthy === true ? '✓' : p.healthy === false ? '✖' : '?'} ${providerStatusText(p.healthy)}`, tone: p.healthy === true ? 'done' : p.healthy === false ? 'warn' : 'dim' },
          ...(p.quotaUsedPct === null ? [] : [{ text: ` ${quotaLabel(p.quotaUsedPct)}`, tone: 'accent' as const }]),
        ],
      });
    }
  }
  return rows;
}

/**
 * Tree rows (addendum left column): projects → tasks, one line per task
 * (glyph + bold id + state word + title + age; R-I02) plus a `↳` reason line
 * for the selected and failed/blocked rows. Tasks needing the user float to the top under a `◆ needs you`
 * heading; the selected row carries a `▸` bar.
 *
 * CORRECTION 2 item 3: unknown model/role are omitted from the row (never
 * `? · ?`); the model shows only with an attempt-launched owner, as in the
 * detail pane. CORRECTION 2 item 1: in the all-projects view each
 * needs-you row names its project.
 */
export function treeRows(state: TuiModelState, width: number, nowMs: number): TuiRow[] {
  const tasks = filteredTasks(state);
  const out: TuiRow[] = [];
  if (tasks.length === 0) {
    out.push({ segs: [{ text: '(no tasks)', tone: 'dim' }] });
    return out;
  }
  const need = needsYouTasks(tasks);
  const rest = tasks.filter((t) => !need.includes(t));
  const taskBlock = (task: TuiTaskRow, opts: { nameProject: boolean }): TuiRow[] => {
    const selected = task.id === state.selectedTaskId;
    const tone = statusTone(task.status);
    // R-I02: one line per task — marker, glyph, bold id, state word, title,
    // right-aligned age. Model/attempt live in the detail pane. The reason
    // line shows only for the selected row and blocked/failed/escalated rows.
    const age = relativeAgeLabel(task.createdAt ?? task.updatedAt, nowMs);
    const head: TuiSeg[] = [
      { text: selected ? '▸ ' : '  ', tone: 'accent' },
      // §08 narrow fallback (R-I01): below 80 cols the ASCII symbol replaces the Unicode dot.
      { text: `${width < 80 ? statusAscii(task.status) : statusDot(task.status)} `, tone, bold: true },
      { text: sanitize(task.id), tone: 'name', bold: true },
      { text: ' ', tone: 'idle' },
      { text: statusWord(task.status), tone, bold: true },
    ];
    const headW = head.reduce((n, x) => n + displayWidth(x.text), 0);
    const room = Math.max(0, width - headW - displayWidth(age) - 2);
    const title = sanitize(`${opts.nameProject ? `${task.projectId}/ ` : ''}${task.title ?? task.objective ?? ''}`);
    const titleSegs = room > 3 && title !== '' ? truncateSegs([{ text: `  ${title}`, tone: 'dim' }], room) : [];
    const used = headW + titleSegs.reduce((n, x) => n + displayWidth(x.text), 0);
    const row1: TuiSeg[] = [...head, ...titleSegs, { text: ' '.repeat(Math.max(1, width - used - displayWidth(age))), tone: 'idle' }, { text: age, tone: 'dim' }];
    const rows: TuiRow[] = [{ segs: truncateSegs(row1, width) }];
    if (selected || tone === 'failed') {
      // Unknown model/role are omitted (CORRECTION 2 item 3); the selected row carries them here.
      const agent = state.agents.find((a) => a.taskId === task.id);
      const model = task.model ?? (agent !== undefined && agent.model !== '' ? agent.model : null) ?? attemptOwnerFor(state, task.id);
      const role = task.role ?? agent?.role ?? null;
      const meta: string[] = [];
      if (model !== null && model !== '') meta.push(sanitize(model));
      if (role !== null && role !== '') meta.push(sanitize(role));
      meta.push(`attempt ${task.attempt}`);
      const latest = latestEventFor(state, task.id);
      rows.push({ segs: truncateSegs([{ text: '  ↳ ', tone: 'label' }, { text: `${meta.join(' · ')} · ${(latest ?? '(no events yet)').replace(/^[·\s]+/, '')}`, tone: 'dim' }], width) });
    }
    return rows;
  };
  const active = rest.filter((t) => !isArchivedTask(t));
  const archived = rest.filter((t) => isArchivedTask(t));
  const byProject = new Map<string, TuiTaskRow[]>();
  for (const t of active) {
    const arr = byProject.get(t.projectId) ?? [];
    arr.push(t);
    byProject.set(t.projectId, arr);
  }
  // CORRECTION 2 item 1: the needs-you lane spans all projects; in the
  // all-projects view each row names its project (grouped sections already
  // do). With a single project the lane keeps its compact form.
  const multiProject = new Set(tasks.map((t) => t.projectId)).size > 1;
  if (need.length > 0) {
    out.push({ segs: [{ text: '◆ ', tone: 'review', bold: true }, { text: `needs you (${need.length})`, tone: 'review', bold: true }] });
    for (const t of need) out.push(...taskBlock(t, { nameProject: multiProject }));
  }
  for (const [projectId, list] of byProject) {
    out.push({ segs: [{ text: sanitize(projectId), tone: 'label', bold: true }] });
    for (const t of list) out.push(...taskBlock(t, { nameProject: false }));
  }
  // §08 (R-I01): finished work renders under its own heading, after every
  // active task — never interleaved as active.
  if (archived.length > 0) {
    out.push({ segs: [{ text: 'Archived', tone: 'label', bold: true }] });
    for (const t of archived) out.push(...taskBlock(t, { nameProject: multiProject }));
  }
  return out;
}

/**
 * Detail column rows (addendum right column): title + chip, metadata,
 * right-aligned state + started, lifecycle timeline, then the task log.
 * `budgetRows` bounds the whole column; the log keeps the last rows.
 */
export function detailColumnRows(state: TuiModelState, width: number, budgetRows: number, nowMs: number): TuiRow[] {
  const task = detailTaskFor(state);
  if (task === undefined) return [{ segs: [{ text: '(no task selected)', tone: 'dim' }] }];
  const title: TuiSeg[] = [
    { text: `${width < 80 ? statusAscii(task.status) : statusDot(task.status)} `, tone: statusTone(task.status), bold: true },
    { text: sanitize(task.id), tone: 'name', bold: true },
    { text: '  ', tone: 'idle' },
    { text: `[${statusWord(task.status)}]`, tone: statusTone(task.status), bold: true },
  ];
  const meta: Array<[string, string]> = [
    ['project', task.projectId],
    ['branch', task.branch ?? '—'],
    ['checkout', task.checkoutPath ?? '—'],
    ['model', task.model ?? '—'],
    ['role', task.role ?? '—'],
  ];
  const lines: TuiRow[] = [{ segs: truncateSegs(title, width) }];
  if (width >= 30 && budgetRows >= 12) {
    lines.push({ segs: truncateSegs([{ text: 'next action ', tone: 'label', bold: true }, { text: taskNextAction(task.status), tone: 'accent' }], width) });
    lines.push({ segs: truncateSegs([{ text: 'queue ', tone: 'label' }, { text: nextActionLine(state), tone: 'dim' }], width) });
  }
  for (const [label, value] of meta) {
    lines.push({ segs: truncateSegs([{ text: `${label} `, tone: 'label' }, { text: sanitize(value), tone: 'plain' }], width) });
  }
  const started = relativeAgeLabel(task.createdAt ?? task.updatedAt, nowMs);
  lines.push({
    segs: [
      { text: `[${statusWord(task.status)}]`, tone: statusTone(task.status), bold: true },
      { text: `  started ${started}`, tone: 'dim' },
    ],
  });
  // M11-01 learning rows (bounded): shown only when learning is on.
  const learningRows: TuiRow[] = [];
  if (state.learningAids?.learningOn === true) {
    learningRows.push({ segs: [{ text: 'learning', tone: 'label', bold: true }] });
    if (state.learningTaskId === task.id) {
      for (const e of state.learningExplanations) {
        learningRows.push({
          segs: truncateSegs([
            { text: '◆', tone: 'label', bold: true },
            { text: ` (generated · ${sanitize(e.taskId)} · ${sanitize(e.diffRef)}) ${sanitize(e.text)}`, tone: 'plain' },
          ], width),
        });
      }
    }
    for (const g of state.learningAids.git ?? []) {
      learningRows.push({
        segs: truncateSegs([
          { text: 'git: ', tone: 'label' },
          { text: `${sanitize(g.command)} — ${sanitize(g.effect)}`, tone: 'plain' },
        ], width),
      });
    }
    if (state.learningAids.checklistEntryPoint) {
      learningRows.push({
        segs: truncateSegs([
          { text: 'checklist: ', tone: 'label' },
          { text: sanitize(state.learningAids.checklistEntryPoint.label), tone: 'plain' },
        ], width),
      });
    }
  }
  for (const r of learningRows) lines.push(r);
  for (const r of conversationRowsFor(state, task.id, width, Math.floor((budgetRows - lines.length) / 4))) lines.push(r);
  const logLines = logPaneLines(state, TUI_WINDOW);
  const logBudget = Math.max(0, budgetRows - lines.length - 2);
  const timeline = timelineRowsFor(state, task.id, Math.max(0, budgetRows - lines.length - logBudget - 1));
  lines.push({ segs: [{ text: 'timeline', tone: 'label', bold: true }] });
  for (const r of timeline) lines.push(r);
  lines.push({ segs: [{ text: logTaskTitle(state), tone: 'label', bold: true }] });
  const shown = logLines.slice(-Math.max(0, logBudget));
  if (shown.length === 0) lines.push({ segs: [{ text: '(no log lines yet)', tone: 'dim' }] });
  else for (const l of shown) lines.push({ segs: truncateSegs([{ text: l.text, tone: logTone(l) }], width) });
  return lines.slice(0, Math.max(1, budgetRows));
}

/**
 * Truncate styled segments to `width` display columns (CJK-aware).
 * CORRECTION 2 item 4: when content is cut, the last visible column is a
 * trailing `…` (display width 1), so a cut is never mistaken for the end.
 */
export function truncateSegs(segs: readonly TuiSeg[], width: number): TuiSeg[] {
  const w = Math.max(0, width);
  if (w === 0) return [];
  const total = segs.reduce((n, s) => n + displayWidth(s.text), 0);
  if (total <= w) return segs.map((s) => ({ ...s }));
  // Reserve one column for the ellipsis marker.
  const budget = Math.max(0, w - 1);
  let used = 0;
  const out: TuiSeg[] = [];
  for (const s of segs) {
    const remaining = budget - used;
    if (remaining <= 0) break;
    const sw = displayWidth(s.text);
    if (sw <= remaining) {
      out.push({ ...s });
      used += sw;
    } else {
      const cut = truncateToWidth(s.text, remaining);
      if (cut !== '') out.push({ ...s, text: cut });
      used = budget;
      break;
    }
  }
  out.push({ text: '…', tone: 'dim' });
  return out;
}

/**
 * Events stream rows (documenting the slice behind the folded line).
 * CORRECTION 2 item 4: every line is cut to the pane width with `…`.
 */
export function eventRowsFor(state: TuiModelState, budgetRows: number, width: number = Number.MAX_SAFE_INTEGER): TuiRow[] {
  const win = state.lines.slice(-Math.max(0, budgetRows - 2));
  const out: TuiRow[] = [{ segs: [{ text: `events: · received ${state.totalReceived}`, tone: 'label', bold: true }] }];
  if (win.length === 0) out.push({ segs: [{ text: '(no events yet)', tone: 'dim' }] });
  else {
    for (const l of win) {
      const tone: TuiSeg['tone'] = l.tone === 'muted' ? 'dim' : l.tone === 'warn' ? 'failed' : l.tone === 'ok' ? 'done' : 'plain';
      out.push({ segs: truncateSegs([{ text: l.text, tone }], width) });
    }
  }
  return out;
}

/** Segment-row for a plain string (overlays are plain text, addendum). */
function plainRow(text: string, tone: TuiSeg['tone'] = 'plain'): TuiRow {
  return { segs: [{ text, tone }] };
}

/** Header row segments (addendum): wordmark, version, project, counts, pill, clock. */
export function headerRow(state: TuiModelState, width: number, nowMs: number): TuiRow {
  const time = new Date(nowMs).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const project = sanitize(state.projectName ?? state.projectId ?? 'all projects');
  const counts = headerCountSegs(state);
  const pill = connectionPillSegs(state);
  const left: TuiSeg[] = [
    { text: 'D E V W E F T', tone: 'accent', bold: true },
    { text: ` v${state.version}`, tone: 'dim' },
  ];
  const countsW = counts.reduce((n, s) => n + displayWidth(s.text), 0);
  const room = (txt: string): boolean => txt !== '' && width - (leftWBase + countsW + displayWidth(` ${project} · ${txt} `) + pillWBase + displayWidth(time) + 2 + displayWidth(state.dashboardUnavailable ? ' (fixtures)' : '')) >= 1;
  const leftWBase = displayWidth('D E V W E F T') + displayWidth(` v${state.version}`);
  const pillWBase = pill.reduce((n, s) => n + displayWidth(s.text), 0);
  const holderTxt = architectHeaderText(state, true);
  const epochTxt = architectHeaderText(state, false);
  const archTxt = room(holderTxt) ? holderTxt : room(epochTxt) ? epochTxt : '';
  const rightPlain = archTxt === '' ? ` ${project} ` : ` ${project} · ${archTxt} `;
  const pillW = pill.reduce((n, s) => n + displayWidth(s.text), 0);
  const clockW = displayWidth(time);
  const leftW = left.reduce((n, s) => n + displayWidth(s.text), 0);
  const fixturesW = state.dashboardUnavailable ? displayWidth(' (fixtures)') : 0;
  const protectedW = leftW + pillW + 1 + clockW + fixturesW + 1;
  // Compact fallback: at extreme widths the full wordmark/version/project
  // cannot leave room even for the whole connection pill. Keep status visible
  // as glyph + word (never colour alone) and drop the lower-priority chrome.
  const minimumPillW = displayWidth('◐ reconnecting');
  if (width < leftW + minimumPillW + clockW + 2) {
    const compactLeft: TuiSeg[] = [
      { text: 'D E V W E F T', tone: 'accent', bold: true },
      { text: ' ', tone: 'idle' },
      ...pill,
    ];
    const compactClock: TuiSeg[] = [{ text: ` ${time}`, tone: 'label' }];
    const compactLeftW = compactLeft.reduce((n, s) => n + displayWidth(s.text), 0);
    const compactGap = Math.max(1, width - compactLeftW - clockW);
    const compactSegs: TuiSeg[] = [
      ...compactLeft,
      { text: ' '.repeat(compactGap), tone: 'idle' },
      ...compactClock,
    ];
    return { segs: truncateSegs(compactSegs, width) };
  }
  // At narrow widths the counts are what make room: drop whole count groups
  // (from the right) before ever truncating the pill or the clock.
  // Failures must never be hidden: drop done, then review, then running.
  const groups: TuiSeg[][] = [[]];
  for (const sg of counts) { if (sg.text === ' · ') groups.push([]); else groups[groups.length - 1]!.push(sg); }
  const gw = (g: TuiSeg[]): number => g.reduce((n, x) => n + displayWidth(x.text), 0);
  const sepW = displayWidth(' · ');
  const keep = groups.map(() => true);
  const widthOf = (): number => groups.reduce((n, g, i) => n + (keep[i] ? gw(g) : 0), 0) + sepW * Math.max(0, keep.filter(Boolean).length - 1);
  for (const i of [2, 1, 0]) {
    if (width - protectedW - widthOf() - displayWidth(rightPlain) >= 1) break;
    if (keep[i]) keep[i] = false;
  }
  const shownCounts: TuiSeg[] = [];
  groups.forEach((g, i) => { if (keep[i]) { if (shownCounts.length > 0) shownCounts.push({ text: ' · ', tone: 'dim' }); shownCounts.push(...g); } });
  const shownW = widthOf();
  // Reserve always-visible elements (pill, clock, fixtures marker) and let
  // only the gap shrink: at the narrowest widths the project name then
  // truncates before the connection state ever disappears.
  const gap = Math.max(1, width - leftW - shownW - displayWidth(rightPlain) - pillW - clockW - fixturesW - 2);
  const segs: TuiSeg[] = [
    ...left,
    { text: ' '.repeat(gap), tone: 'idle' },
    ...shownCounts,
    { text: rightPlain, tone: 'label' },
    ...pill,
    { text: ` ${time}`, tone: 'label' },
  ];
  if (state.dashboardUnavailable) segs.push({ text: ' (fixtures)', tone: 'dim' });
  return { segs: truncateSegs(segs, width) };
}

/** Footer rows (addendum): two rows at wide, one at medium/narrow. */
export function footerRows(state: TuiModelState, mode: 'wide' | 'medium' | 'narrow', width: number): TuiRow[] {
  if (state.steering !== null) {
    return [{ segs: truncateSegs([{ text: steerPromptText(state, Math.max(1, width - 24)), tone: 'plain' }, { text: '  Enter send · Esc cancel', tone: 'dim' }], width) }];
  }
  if (state.confirming) {
    return [{ segs: [{ text: 'y', tone: 'key', bold: true }, { text: ' confirm · ', tone: 'dim' }, { text: 'Esc', tone: 'key', bold: true }, { text: ' cancel', tone: 'dim' }] }];
  }
  if (state.paletteOpen) {
    return [{ segs: [{ text: '↑↓', tone: 'key', bold: true }, { text: ' select · ', tone: 'dim' }, { text: 'Enter', tone: 'key', bold: true }, { text: ' run · ', tone: 'dim' }, { text: 'Esc', tone: 'key', bold: true }, { text: ' close palette', tone: 'dim' }] }];
  }
  if (state.filtering) {
    return [{ segs: [{ text: 'type', tone: 'key', bold: true }, { text: ' to filter · ', tone: 'dim' }, { text: 'Esc', tone: 'key', bold: true }, { text: ' clear · ', tone: 'dim' }, { text: 'Enter', tone: 'key', bold: true }, { text: ' apply', tone: 'dim' }] }];
  }
  if (state.detailOpen) {
    return [{ segs: [{ text: 'Esc', tone: 'key', bold: true }, { text: ' back · ', tone: 'dim' }, { text: '↑↓', tone: 'key', bold: true }, { text: ' scroll detail · ', tone: 'dim' }, { text: 'a', tone: 'key', bold: true }, { text: ' approve', tone: 'dim' }] }];
  }
  if (state.helpOpen) {
    return [{ segs: [{ text: '?', tone: 'key', bold: true }, { text: ' close help · ', tone: 'dim' }, { text: 'Esc', tone: 'key', bold: true }, { text: ' close · ', tone: 'dim' }, { text: 'q', tone: 'key', bold: true }, { text: ' quit', tone: 'dim' }] }];
  }
  const chip = (label: string): TuiSeg[] => [{ text: ' ', tone: 'dim' }, { text: label, tone: 'accent', bold: true }, { text: ' ', tone: 'dim' }];
  const hint = (key: string, word: string): TuiSeg[] => [
    { text: key, tone: 'key', bold: true },
    { text: ` ${word}`, tone: 'dim' },
  ];
  // Focus mode is a real binding: name it in the footer so `f` is discoverable.
  const focusHint = hint('f', state.focusMode ? 'unfocus' : 'focus');
  const join = (groups: TuiSeg[][]): TuiSeg[] => {
    const out: TuiSeg[] = [];
    groups.forEach((g, i) => {
      if (i > 0) out.push({ text: ' · ', tone: 'dim' });
      out.push(...g);
    });
    return out;
  };
  const row1Segs = join([
    chip('Mission'),
    hint('Enter', 'detail'),
    hint('a', 'approve'),
    hint('i', 'integrate'),
    hint('r', 'review'),
    hint('R', 'retry'),
    hint('p', 'pause'),
    hint('n', 'note'),
    focusHint,
    hint(':', 'palette'),
  ]);
  const row2Segs = join([
    hint('↑/k ↓/j', 'move'),
    hint('Tab', 'pane'),
    hint('1/2/3/4', 'panes'),
    hint('/', 'filter'),
    hint('t', 'theme'),
    hint('?', 'keys'),
    hint('q', 'quit'),
  ]);
  // The received counter survives every frame (status-bar invariant) even
  // where the old provider/ticker rows went. Tail-appending it would be
  // clipped at narrow widths, losing digits: reserve it first and let the
  // hint row truncate instead.
  const receivedSegs: TuiSeg[] = [{ text: ` · received ${state.totalReceived}`, tone: 'dim' }];
  const receivedW = receivedSegs.reduce((n, s) => n + displayWidth(s.text), 0);
  if (mode === 'wide') {
    return [
      { segs: truncateSegs(row1Segs, width) },
      { segs: truncateSegs([...row2Segs, ...receivedSegs], width) },
    ];
  }
  // medium/narrow: one row; the counter is protected. Drop whole hint groups
  // from the left-to-right priority list instead of slicing the last group in
  // half, so every visible hint (especially `q quit`) stays readable.
  const compactGroups: TuiSeg[][] = [
    chip('Mission'),
    hint('Enter', 'detail'),
    hint('a', 'approve'),
    hint('i', 'integrate'),
    hint('r', 'review'),
    focusHint,
    hint('Tab', 'pane'),
    hint('q', 'quit'),
  ];
  const groupWidth = (group: TuiSeg[][]): number => {
    const segs = join(group);
    return segs.reduce((n, s) => n + displayWidth(s.text), 0);
  };
  while (compactGroups.length > 2 && groupWidth(compactGroups) + receivedW + 1 > width) {
    // Preserve Mission + q; remove the lowest-priority middle hint first.
    compactGroups.splice(1, 1);
  }
  const hints = join(compactGroups);
  const hintsUsed = hints.reduce((n, s) => n + displayWidth(s.text), 0);
  return [{ segs: truncateSegs([...hints, { text: ' '.repeat(Math.max(1, width - receivedW - hintsUsed)), tone: 'idle' }, ...receivedSegs], width) }];
}

/** Selected task id for the log pane title (CORRECTION 1 item 6). */
export function logTaskTitle(state: TuiModelState): string {
  const id = state.logTaskId ?? state.selectedTaskId ?? state.agents.find((a) => a.taskId === state.selectedAgentId)?.taskId ?? state.agents[0]?.taskId ?? state.tasks[0]?.id;
  return id === undefined ? 'live log' : `live log — ${sanitize(id)}`;
}

/**
 * Frame lines for one terminal size (CORRECTION 1 item 1 + addendum):
 * exactly `min(rows, lines)` rows, each at most `cols` display columns.
 *
 * Layout: header on line 1; at wide, the tree (≈45%) and the detail column
 * side by side, then the machine and runs boxes on one band; medium stacks
 * tree over detail with a one-line status bar; narrow shows the tree alone
 * (detail/log/events through the tab bar; Enter opens the detail overlay).
 * Overlays (palette/filter/help/confirm/detail) take rows from the top of
 * the pane budget; the footer is always the last row(s).
 */
export function frameLines(state: TuiModelState, cols: number, rows: number, nowMs: number): string[] {
  return frameRows(state, cols, rows, nowMs).map(rowText);
}

/**
 * Segmented frame for one terminal size (addendum): the same exact-fit
 * budget as `frameLines`, with palette tones per segment. The Ink
 * renderer paints these rows verbatim; `frameLines` is its text form.
 */
export function frameRows(state: TuiModelState, cols: number, rows: number, nowMs: number): TuiRow[] {
  const width = Math.max(1, cols | 0);
  const height = Math.max(1, rows | 0);
  const layout = layoutForCols(width);
  const mode = layout.mode;
  const isWide = mode === 'wide';
  const overlay: string[] = [];
  if (state.helpOpen) overlay.push(helpText(state));
  if (state.paletteOpen) {
    const candidates = paletteCandidates(state);
    overlay.push(`palette: ${state.paletteText || '(type to search)'}`);
    for (let i = 0; i < candidates.length; i += 1) {
      const name = candidates[i] as PaletteActionName;
      const intent = paletteActionToIntent(name);
      const label = intent.kind !== 'unknown' ? intent.label : name;
      overlay.push(`${i === state.paletteIndex ? '▸' : ' '} ${label} (${name})`);
    }
  } else if (state.filtering) overlay.push(`filter: ${state.filterText}`);
  if (state.detailOpen) {
    const task = state.tasks.find((t) => t.id === state.detailTaskId);
    overlay.push('detail:');
    for (const l of detailTimeline(task, state.lines)) overlay.push(l);
  }
  if (state.confirming) {
    const item = state.confirming;
    const action = item.command === 'integrate'
      ? `Integrate ${item.taskId} locally`
      : item.command === 'review'
        ? `Review ${item.taskId}: ${item.verdict ?? 'pass'}`
        : `Approve ${item.taskId}`;
    overlay.push(`${action}: branch ${item.branch ?? '(none)'}, status ${item.status}, actor ${item.actor}`);
    overlay.push(item.command === 'review'
      ? 'Press y to confirm, Esc to cancel · p pass · f fail'
      : 'Press y to confirm, Esc to cancel');
  } else if (state.approvalMessage !== null) overlay.push(state.approvalMessage);
  if (state.pasted !== null) overlay.push(state.pasted);

  // Fixed frame chrome (addendum): header + footer rows; medium/narrow add
  // the tab bar. The medium status line is inside the medium body budget
  // (subtracted there for the stacked tasks view), so it must not also be
  // reserved here — that double-count made medium frames one row short.
  const footer = footerRows(state, mode, width);
  const fixedRows = 1 + (isWide ? 0 : 1) + footer.length;
  const overlayBudget = Math.max(1, height - fixedRows);
  const overlayShown = overlay.slice(-Math.min(overlay.length, Math.max(0, overlayBudget - 1)));
  const paneBudget = Math.max(1, height - fixedRows - overlayShown.length);

  const out: TuiRow[] = [];
  out.push(headerRow(state, width, nowMs));
  if (!isWide) {
    const tabs: TuiSeg[] = [{ text: 'tabs: ', tone: 'label' }];
    MC_PANE_ORDER.forEach((p, i) => {
      if (i > 0) tabs.push({ text: '  ', tone: 'label' });
      if (p === state.mcFocus) tabs.push({ text: `[${p}]`, tone: 'accent', bold: true });
      else tabs.push({ text: p, tone: 'dim' });
    });
    out.push({ segs: truncateSegs(tabs, width) });
  }
  for (const l of overlayShown) for (const piece of eachLine(l, width)) out.push(plainRow(piece));
  const awayTaken = state.awayLine !== null && paneBudget > 1 ? 1 : 0;
  if (awayTaken === 1) {
    out.push({ segs: truncateSegs([{ text: state.awayLine as string, tone: 'review', bold: true }], width) });
  }

  const emptyRow: TuiRow = { segs: [] };
  const padSegRows = (rowsIn: readonly TuiRow[], target: number): TuiRow[] => {
    const arr = [...rowsIn];
    while (arr.length < target) arr.push(emptyRow);
    return arr.slice(0, target);
  };
  const joinSegRows = (left: readonly TuiRow[], right: readonly TuiRow[], lw: number, opts?: { divider?: boolean }): TuiRow[] => {
    const n = Math.max(left.length, right.length);
    const outRows: TuiRow[] = [];
    for (let i = 0; i < n; i += 1) {
      // CORRECTION 2 item 5: a dim vertical divider separates the left tree
      // from the right detail so the columns can never collide.
      const dividerW = opts?.divider === true ? 2 : 1;
      const l = truncateSegs((left[i] ?? emptyRow).segs, lw);
      const lwUsed = l.reduce((acc, s) => acc + displayWidth(s.text), 0);
      const gap = Math.max(dividerW === 2 ? 1 : 1, lw - lwUsed - (dividerW === 2 ? 1 : 0));
      const r = (right[i] ?? emptyRow).segs;
      const mid: TuiSeg[] = opts?.divider === true
        ? [{ text: ' '.repeat(Math.max(0, gap - 1)), tone: 'idle' }, { text: '│ ', tone: 'dim' }]
        : [{ text: ' '.repeat(gap), tone: 'idle' }];
      outRows.push({ segs: [...l, ...mid, ...r] });
    }
    return outRows;
  };

  if (isWide && state.focusMode) {
    // §08 focus mode at wide (R-I01): the inspector (detail column) and the
    // machine/runs bottom band hide; the tree fills the width. The tab bar
    // still shows so the other panes stay one jump away; selection/scroll/
    // connection are untouched.
    const body = padSegRows(treeRows(state, width, nowMs), Math.max(1, paneBudget - awayTaken));
    out.push(...body);
  } else if (isWide) {
    const treeW = Math.max(28, Math.floor(width * 0.45));
    const detailW = Math.max(20, width - treeW - 3);
    const bottomRows = 7;
    const topBudget = Math.max(1, paneBudget - awayTaken - bottomRows);
    const tree = padSegRows(treeRows(state, treeW, nowMs), topBudget);
    const detail = padSegRows(detailColumnRows(state, detailW, topBudget, nowMs), topBudget);
    out.push(...joinSegRows(tree, detail, treeW, { divider: true }));
    const machine: TuiRow[] = [{ segs: [{ text: 'machine', tone: 'label', bold: true }] }, ...padSegRows(machineRows(state, nowMs, Math.max(10, treeW - 14)), bottomRows - 1)];
    const runs: TuiRow[] = [{ segs: [{ text: 'runs', tone: 'label', bold: true }] }, ...padSegRows(runsRows(state, nowMs), bottomRows - 1)];
    out.push(...joinSegRows(machine, runs, treeW, { divider: true }));
  } else if (mode === 'medium' && !state.focusMode) {
    // Medium stacks the tree over the detail column by default; choosing a
    // non-default tab (Detail/Log/Events) replaces that stacked body with the
    // selected full-width pane instead of silently ignoring the tab bar.
    const bodyBudget = Math.max(1, paneBudget - awayTaken);
    let body: TuiRow[];
    if (state.mcFocus === 'events') {
      body = padSegRows(eventRowsFor(state, bodyBudget, width), bodyBudget);
    } else if (state.mcFocus === 'log') {
      const logLines = logPaneLines(state, TUI_WINDOW);
      const lines: TuiRow[] = [{ segs: [{ text: logTaskTitle(state), tone: 'label', bold: true }] }];
      if (logLines.length === 0) lines.push(plainRow('(no log lines yet)'));
      else for (const l of logLines.slice(-Math.max(0, bodyBudget - 1))) lines.push({ segs: truncateSegs([{ text: l.text, tone: logTone(l) }], width) });
      body = padSegRows(lines, bodyBudget);
    } else if (state.mcFocus === 'detail') {
      body = padSegRows(detailColumnRows(state, width, bodyBudget, nowMs), bodyBudget);
    } else {
      const statusBand = 1;
      const stackedBudget = Math.max(1, bodyBudget - statusBand);
      const treeBudget = Math.max(1, Math.floor(stackedBudget / 2));
      const detailBudget = Math.max(1, stackedBudget - treeBudget);
      const tree = treeRows(state, width, nowMs).slice(0, treeBudget);
      const detail = detailColumnRows(state, width, detailBudget, nowMs);
      body = [
        ...padSegRows(tree, treeBudget),
        ...padSegRows(detail, detailBudget),
      ];
    }
    out.push(...body);
    if (state.mcFocus === 'tasks') {
      const m = state.machine;
      const cap = state.systemCapacity ?? '?↔?';
      const statusSegs: TuiSeg[] = [
        { text: `cpu ${pctText(m === null ? null : m.cpuPct)} · mem ${pctText(m === null ? null : m.memUsedPct)} · workers cap ${cap} · `, tone: 'label' },
        ...headerCountSegs(state),
      ];
      out.push({ segs: truncateSegs(statusSegs, width) });
    }
  } else {
    // Narrow, or focus mode at standard: exactly the selected pane fills the
    // body (the stacked tree-over-detail default becomes tree-only, like
    // narrow); Enter detail overlay still takes the body when open.
    const bodyBudget = Math.max(1, paneBudget - awayTaken);
    let body: TuiRow[];
    if (state.detailOpen) {
      const task = state.tasks.find((t) => t.id === state.detailTaskId);
      const lines: TuiRow[] = [plainRow('detail:')];
      for (const l of detailTimeline(task, state.lines)) lines.push(plainRow(l));
      body = padSegRows(lines, bodyBudget);
    } else if (state.mcFocus === 'detail') {
      body = padSegRows(detailColumnRows(state, width, bodyBudget, nowMs), bodyBudget);
    } else if (state.mcFocus === 'log') {
      const logLines = logPaneLines(state, TUI_WINDOW);
      const lines: TuiRow[] = [{ segs: [{ text: logTaskTitle(state), tone: 'label', bold: true }] }];
      if (logLines.length === 0) lines.push(plainRow('(no log lines yet)'));
      else for (const l of logLines.slice(-Math.max(0, bodyBudget - 1))) lines.push({ segs: truncateSegs([{ text: l.text, tone: logTone(l) }], width) });
      body = padSegRows(lines, bodyBudget);
    } else if (state.mcFocus === 'events') {
      body = padSegRows(eventRowsFor(state, bodyBudget, width), bodyBudget);
    } else {
      body = padSegRows(treeRows(state, width, nowMs), bodyBudget);
    }
    out.push(...body);
  }
  out.push(...footer);
  // Guarantee: never taller than the terminal, never wider than `cols`.
  return out.slice(0, height).map((r) => ({ segs: truncateSegs(r.segs, width) }));
}

/** Split a (possibly multi-line) overlay fragment into single-row pieces. */
function eachLine(text: string, width: number): string[] {
  const parts = sanitize(text).split('\n');
  const out: string[] = [];
  for (const p of parts) out.push(fitWidth([p], width)[0] ?? '');
  return out;
}

/** Truncate every line to at most `width` display columns (CORRECTION 2 item 4: `…` when cut). */
function fitWidth(lines: readonly string[], width: number): string[] {
  if (lines.length === 0) return [];
  const w = Math.max(1, width);
  return lines.map((l) => {
    const clean = sanitize(l);
    return displayWidth(clean) <= w ? clean : truncateToWidth(clean, w);
  });
}

/** Display width in terminal columns (CJK/wide = 2, combining = 0). */
export function displayWidth(text: string): number {
  let w = 0;
  for (const ch of text) w += charWidth(ch);
  return w;
}

/**
 * Truncate to at most `width` display columns. CORRECTION 2 item 4: a cut
 * ends with `…` (one display column, reserved from the budget), measured
 * by display width — CJK and emoji count 2, combining marks 0.
 */
export function truncateToWidth(text: string, width: number): string {
  if (width <= 0) return '';
  if (displayWidth(text) <= width) return text;
  // Reserve one column for the ellipsis.
  const budget = Math.max(0, width - 1);
  let out = '';
  let w = 0;
  for (const ch of text) {
    const cw = charWidth(ch);
    if (w + cw > budget) break;
    out += ch;
    w += cw;
  }
  return `${out}…`;
}

/** Display width of one code point: CJK/wide and emoji = 2, combining/control = 0, else 1. */
function charWidth(ch: string): number {
  const code = ch.codePointAt(0) ?? 0;
  if (code >= 0x1100 && (code <= 0x115f || code === 0x2329 || code === 0x232a || (code >= 0x2e80 && code <= 0xa4cf && code !== 0x303f) || (code >= 0xac00 && code <= 0xd7a3) || (code >= 0xf900 && code <= 0xfaff) || (code >= 0xfe30 && code <= 0xfe4f) || (code >= 0xff00 && code <= 0xff60) || (code >= 0xffe0 && code <= 0xffe6) || (code >= 0x1f300 && code <= 0x1f9ff) || (code >= 0x20000 && code <= 0x3fffd))) {
    return 2;
  }
  if (code < 0x20 || (code >= 0x300 && code <= 0x36f)) return 0;
  return 1;
}

/** Pad or truncate to exactly `width` display columns (for side-by-side panes). */
export function padTo(text: string, width: number): string {
  const clean = sanitize(text);
  const truncated = displayWidth(clean) > width ? truncateToWidth(clean, width) : clean;
  const pad = width - displayWidth(truncated);
  return pad > 0 ? truncated + ' '.repeat(pad) : truncated;
}

/** Live-log lines for the selected agent (M9-06). */
export function agentLogLines(state: TuiModelState, limit: number): readonly TuiLine[] {
  const agent = state.agents.find((a) => a.taskId === state.selectedAgentId) ?? state.agents[0];
  const lines = state.lines;
  if (!agent) return visibleLines(state, limit);
  const taskId = agent.taskId;
  const matching = lines.filter((l) => l.text.includes(taskId));
  const source = matching.length > 0 ? matching : lines;
  return source.slice(-Math.max(0, limit));
}

/** Task detail timeline lines (M9-06; CORRECTION 1 item 2: raw JSON here only). */
export function detailTimeline(task: TuiTaskRow | undefined, lines?: readonly TuiLine[]): string[] {
  if (!task) return ['(no task selected)'];
  const out: string[] = [
    `task: ${task.id}`,
    `status: ${task.status}`,
    `project: ${task.projectId}`,
    `branch: ${task.branch ?? '(none)'}`,
    `attempt: ${task.attempt}`,
  ];
  if (task.leasedAt) out.push(`leased: ${task.leasedAt}`);
  if (task.startedAt) out.push(`started: ${task.startedAt}`);
  if (task.title) out.push(`title: ${task.title}`);
  if (task.model) out.push(`model: ${task.model}`);
  if (task.role) out.push(`role: ${task.role}`);
  if (task.createdAt !== undefined) out.push(`created: ${new Date(task.createdAt).toISOString()}`);
  if (lines !== undefined) {
    const mine = lines.filter((l) => l.rawJson.includes(`"taskId":"${task.id}"`) || l.rawJson.includes(`"taskId": "${task.id}"`) || l.text.includes(task.id));
    if (mine.length > 0) {
      out.push('raw events (detail only):');
      for (const l of mine.slice(-10)) out.push(l.rawJson);
    }
  }
  return out.map((l) => sanitize(l));
}

/** Full help overlay text (M9-06; CORRECTION 1 item 7: 1–4 tab jumps). */
export function helpText(state: TuiModelState): string {
  const lines = [
    'Help — DevWeft mission control',
    `theme: ${state.theme}${state.noColor ? ' · no-colour' : ''}${state.reducedMotion ? ' · reduced-motion' : ''}`,
    'q / Ctrl-C  quit',
    'Tab / Shift-Tab  cycle panes (Tasks · Detail · Log · Events)',
    '1 / 2 / 3 / 4  jump to Tasks · Detail · Log · Events',
    '↑↓ / j k  move-or-scroll (board moves selection; Log/Events scroll)',
    'PageUp / PageDown  scroll',
    'Enter  task detail (timeline · diff · evidence · raw JSON)',
    ': / Ctrl-K  command palette (approve · integrate · review · retry · pause · switch project · filter · setup)',
    '/  filter board and agents',
    '?  this help',
    't  cycle theme (dark · light · high-contrast)',
    'f  toggle focus mode (inside a review confirmation: verdict fail)',
    'a  approve (scoped, two-step confirm)',
    'i  integrate locally (two-step confirm)',
    'r  review (two-step confirm)',
    'R  retry · p  pause',
    'n  note: steer the selected task (Enter sends, Esc cancels; delivered when the worker next calls the controller)',
    'NO_COLOR / reduced-motion: no colour baked in; status stays textual',
  ];
  return lines.join('\n');
}

/**
 * Mission-control text view (M9-06; CORRECTION 1 item 1): the same
 * fixed-height frame the Ink renderer paints, flattened to text.
 */
export function viewText(state: TuiModelState, cols: number, nowMs: number, rows: number = 40): string {
  return frameLines(state, cols, rows, nowMs).join('\n');
}
