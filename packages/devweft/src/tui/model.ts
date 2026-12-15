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
  tone: 'accent' | 'wordmark' | 'key' | 'done' | 'running' | 'failed' | 'review' | 'idle' | 'label' | 'name' | 'dim' | 'warn' | 'plain';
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

/** Mission-control views 1–8 (DESIGN §08; R-I06). */
export type TuiViewId = 'overview' | 'tasks' | 'agents' | 'providers' | 'review' | 'activity' | 'setup' | 'settings';

/** View ids in key order (keys 1–8). */
export const TUI_VIEW_ORDER: readonly TuiViewId[] = ['overview', 'tasks', 'agents', 'providers', 'review', 'activity', 'setup', 'settings'];

/** Display labels for views 1–8 (tree VIEWS list and the narrow view bar). */
export const TUI_VIEW_LABELS: Record<TuiViewId, string> = {
  overview: 'Overview',
  tasks: 'Tasks',
  agents: 'Agents',
  providers: 'Providers',
  review: 'Review',
  activity: 'Activity',
  setup: 'Setup',
  settings: 'Settings',
};

/** One review-diff file with its hunks (existing diff API shape, R-I06). */
export interface TuiReviewFileDiff {
  path: string;
  hunks: readonly (readonly string[])[];
}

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

/** Lifecycle action names the TUI keybindings can arm (R-N08; DW-010,
 * DW-022). Mirrors the Web UI `LifecycleActionName` subset bound to keys. */
export type TuiLifecycleActionName =
  | 'cancel' | 'hold' | 'release-hold' | 'pause' | 'resume' | 'retry' | 'request-changes'
  | 'edit' | 'delete';

/** One lifecycle-matrix entry (R-N08): the pure mirror of the Web UI
 * `taskActions` row the TUI acts on. */
export interface TuiLifecycleAction {
  action: TuiLifecycleActionName;
  label: string;
  destructive?: boolean;
  requiresNote?: boolean;
  confirmText?: string;
  disabled?: boolean;
  disabledReason?: string;
}

/** A lifecycle confirmation armed in the model (item shown, awaiting `y`). */
export interface TuiLifecycleConfirm {
  taskId: string;
  action: TuiLifecycleActionName;
  label: string;
  confirmText: string;
  /** Required note for request-changes (null otherwise). */
  note: string | null;
}

/** The request-changes note prompt (R-N08): footer text input, bounded. */
export interface TuiLifecycleNote {
  taskId: string;
  action: Extract<TuiLifecycleActionName, 'request-changes'>;
  text: string;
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
  | { type: 'search-open'; open: boolean }
  | { type: 'search-set'; text: string }
  | { type: 'search-choose'; index: number }
  | { type: 'page-turn'; delta: number }
  | { type: 'detail-open'; taskId: string }
  | { type: 'detail-close' }
  | { type: 'help-open'; open: boolean }
  | { type: 'theme-cycle' }
  | { type: 'focus-toggle' }
  | { type: 'view-switch'; view: TuiViewId }
  | { type: 'tree-toggle' }
  | { type: 'tree-group'; group: string; collapsed: boolean }
  | { type: 'review-open' }
  | { type: 'tab-cycle' }
  | { type: 'tab-jump'; pane: TuiMcPaneId }
  | { type: 'select'; delta: number }
  | { type: 'select-move'; delta: number }
  | { type: 'review-request' }
  | { type: 'retry-request' }
  | { type: 'pause-request' }
  | { type: 'steer-request' }
  | { type: 'lifecycle-request'; action: TuiLifecycleActionName }
  | { type: 'lifecycle-note-request' }
  // R-N11 (D-1): Review-view diff navigation; emitted by the keymapper
  // only when the Review view is active, so `n`/`p` keep their steer/
  // pause meanings in every other view (one meaning per key per view).
  | { type: 'review-diff-nav'; nav: 'next-hunk' | 'prev-hunk' | 'next-file' | 'prev-file' }
  // R-N11 (D-2): close help/detail from inside the overlay; `q`/Esc
  // there must never quit the app.
  | { type: 'help-close' }
  | { type: 'detail-close' }
  // R-N11 (D-3): any key that does not act while a confirmation is
  // armed (review approval path); the app shows one "finish or cancel"
  // hint line.
  | { type: 'confirm-hint' }
  // R-N11 (D-9): project-picker open/move/choose/cancel (palette
  // switch-project). The renderer owns the fetch; the model owns the
  // selection, so the picker is unit-testable without Ink.
  | { type: 'project-pick-open' }
  | { type: 'project-pick-move'; delta: number }
  | { type: 'project-pick-choose' }
  | { type: 'project-pick-cancel' };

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

/** One verbatim shared-overview KPI block (project-files-and-overview task 4.1). */
export interface TuiOverviewReading {
  reviewQueue: { count: number; oldestAgeMs: number | null } | null;
  firstPassRate: { passed: number; decided: number } | null;
  workerUtilisation: { active: number; capacity: number | null } | null;
  freeQuotaHeadroom: Array<{ accountId: string; remaining: number | null; unit: string | null }> | null;
  integrations: { today: number | null; trend: Array<{ day: string; count: number }> } | null;
}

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
  /** Shared overview KPIs; absent on older controllers (honest absence). */
  overview?: TuiOverviewReading | null | undefined;
}

/** Documented keybindings, shown verbatim in the on-screen help line
 *  (addendum footer; web-ui-consistency 4.3/5.1: `/` global search,
 *  `f` filters the current list — every listed binding is real). */
export const TUI_HELP_LINE =
  'Enter detail · / global search · f filter list · a approve · i integrate · r review · R retry · p pause/resume · c cancel · h hold · x request changes · n note · 1–8 views · Tab pane · Shift-Tab pane · : palette · Ctrl-K palette · ↑/k ↓/j move · l expand · T tree (narrow) · PageUp/PageDown page · t theme · ? keys · q quit · Ctrl-C quit';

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
  cancel: ['c'],
  hold: ['h'],
  requestChanges: ['x'],
  steer: ['n'],
  filterList: ['f'],
  scrollUp: ['up', 'k'],
  scrollDown: ['down', 'j'],
  pageUp: ['pageup'],
  pageDown: ['pagedown'],
  tabCycle: ['tab'],
  shiftTab: ['shift-tab'],
  approve: ['a'],
  integrate: ['i'],
  theme: ['t'],
  treeOverlay: ['T'],
  views: ['1', '2', '3', '4', '5', '6', '7', '8'],
  help: ['?'],
  search: ['/'],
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

/**
 * Pure column allocation (DESIGN §08; R-I06): computed only from the
 * terminal width, the active view, focus mode and the narrow tree-overlay
 * flag, so every width is unit-testable without a PTY. At ≥120 cols the
 * tree is 28–36 cols and the inspector 28–34; at 80–119 the inspector is
 * hidden; below 80 the main view fills the width and the tree appears only
 * as an overlay (bounded, never inverting the columns at tiny widths).
 * Dividers between visible columns are single `│` columns.
 */
export interface TuiGuideLayout {
  mode: 'wide' | 'medium' | 'narrow';
  treeW: number;
  mainW: number;
  inspectorW: number;
  treeVisible: boolean;
  inspectorVisible: boolean;
  dividers: number;
}

/** Key that toggles the tree overlay below 80 cols (DESIGN §08; R-I06). */
export const TUI_TREE_OVERLAY_KEY = 'T';

/** True when ASCII box drawing + status glyphs apply (`DEVWEFT_ASCII=1` or a non-UTF-8 locale). */
export const TUI_ASCII: boolean = (() => {
  const flag = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.['DEVWEFT_ASCII'];
  if (flag === '1') return true;
  const lang = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.['LC_ALL']
    ?? (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.['LANG'] ?? '';
  return lang !== '' && !/utf-?8/i.test(lang);
})();

const clampInt = (value: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, Math.floor(value)));

/** Pure column allocation for one terminal width (see `TuiGuideLayout`). */
export function layoutColumnsFor(cols: number, _view: TuiViewId, focusMode: boolean, treeOverlayOpen = false): TuiGuideLayout {
  const width = Math.max(1, cols | 0);
  if (width >= 120) {
    const inspectorVisible = !focusMode;
    if (!inspectorVisible) {
      const treeW = clampInt(width * 0.22, 28, 36);
      return { mode: 'wide', treeW, mainW: Math.max(1, width - treeW - 1), inspectorW: 0, treeVisible: true, inspectorVisible: false, dividers: 1 };
    }
    const treeW = clampInt(width * 0.21, 28, 36);
    // Start at 30 cols so ordinary guide rows (for example,
    // `omniroute signed in · Reset --`) fit whole at 120–149 cols; the
    // range still ends at the guide maximum of 34.
    const inspectorW = clampInt(width * 0.2, 30, 34);
    const mainW = Math.max(20, width - treeW - inspectorW - 2);
    return { mode: 'wide', treeW, mainW, inspectorW, treeVisible: true, inspectorVisible: true, dividers: 2 };
  }
  if (width >= 80) {
    // Focus mode at standard width fills the body with the main view (§08).
    if (focusMode) return { mode: 'medium', treeW: 0, mainW: width, inspectorW: 0, treeVisible: false, inspectorVisible: false, dividers: 0 };
    const treeW = clampInt(width * 0.34, 28, 36);
    return { mode: 'medium', treeW, mainW: Math.max(1, width - treeW - 1), inspectorW: 0, treeVisible: true, inspectorVisible: false, dividers: 1 };
  }
  if (!treeOverlayOpen) {
    return { mode: 'narrow', treeW: 0, mainW: width, inspectorW: 0, treeVisible: false, inspectorVisible: false, dividers: 0 };
  }
  // Very narrow: the overlay replaces the body at full width (a split
  // cannot keep both readable); otherwise it sits beside the main area.
  if (width < 45) {
    return { mode: 'narrow', treeW: width, mainW: width, inspectorW: 0, treeVisible: true, inspectorVisible: false, dividers: 0 };
  }
  const treeW = clampInt(width * 0.45, 24, 36);
  const mainW = Math.max(1, width - treeW - 1);
  return { mode: 'narrow', treeW, mainW, inspectorW: 0, treeVisible: true, inspectorVisible: false, dividers: 1 };
}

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
}, focus: TuiPaneId, confirming: boolean, mc?: { paletteOpen?: boolean | undefined; filtering?: boolean | undefined; helpOpen?: boolean | undefined; detailOpen?: boolean | undefined; layout?: TuiMcLayout | undefined; mcFocus?: TuiMcPaneId | undefined; view?: TuiViewId | undefined; treeOverlayOpen?: boolean | undefined; reviewEligible?: boolean | undefined; selectedStatus?: string | undefined; confirmingReview?: boolean | undefined; projectPickerOpen?: boolean | undefined; searchOpen?: boolean | undefined }): TuiAction {
  if (key.escape === true) {
    // R-N11 (D-9): the project picker closes before anything else.
    if (mc?.projectPickerOpen) return { type: 'project-pick-cancel' };
    if (mc?.paletteOpen) return { type: 'palette', open: false };
    // R-N11 (D-2): Esc inside Help/detail closes that overlay through
    // an explicit action (the renderer used to guess from `none`).
    if (mc?.helpOpen || mc?.detailOpen) {
      if (mc.helpOpen) return { type: 'help-close' };
      return { type: 'detail-close' };
    }
    if (mc?.searchOpen) return { type: 'search-open', open: false };
    if (mc?.filtering) return { type: 'filter-open', open: false };
    if (mc?.treeOverlayOpen) return { type: 'tree-toggle' };
    return confirming ? { type: 'approve-cancel' } : { type: 'none' };
  }
  if (confirming) {
    // Mid-confirmation the only keys that act are y/Enter (confirm), Esc
    // (cancel) and — for a review verdict — p/f (pass/fail): q/r/a must not
    // quit, refresh or re-arm under the prompt. `f` keeps its verdict-fail
    // meaning here; it never opens the list filter under the prompt.
    // R-N11 (D-3): every other key asks the app for the one-line
    // "finish or cancel the confirmation first" hint instead of
    // vanishing silently. Verdict keys keep their meaning here only
    // for a review confirmation dispatch; lifecycle confirmations
    // are handled earlier in the renderer, so p/f there keep the
    // legacy verdict actions (harmless, setConfirmationVerdict is a
    // no-op for non-review arms — R-I01 contract).
    if (input === 'y' || key.return === true) return { type: 'approve-confirm' };
    if (input === 'p') return { type: 'verdict-pass' };
    if (input === 'f') return { type: 'verdict-fail' };
    return { type: 'confirm-hint' };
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
  // R-N11 (D-2): quit keys never act through an open overlay. `q`
  // closes Help (and detail) instead of exiting; inside the palette
  // it stays ordinary query text (handled by the branch below).
  if (mc?.projectPickerOpen) {
    if (key.upArrow === true) return { type: 'project-pick-move', delta: -1 };
    if (key.downArrow === true) return { type: 'project-pick-move', delta: 1 };
    if (key.return === true) return { type: 'project-pick-choose' };
    return { type: 'none' };
  }
  if (mc?.helpOpen || mc?.detailOpen) {
    if (input === 'q' || (key.ctrl === true && input === 'c')) {
      return mc.helpOpen ? { type: 'help-close' } : { type: 'detail-close' };
    }
    // Other keys fall through to the overlay branches below (help
    // toggle, page scrolls, …); movement keys are guarded there.
  }
  // R-N11 (D-2): inside the palette `q` is query text, never quit —
  // the palette branch must precede the quit check.
  if (mc?.paletteOpen) {
    if (key.return === true) return { type: 'none' };
    return { type: 'palette-query', text: input ?? '' };
  }
  if (input === 'q' || (key.ctrl === true && input === 'c')) return { type: 'quit' };
  // web-ui-consistency 4.3/5.1 (Q2): `/` opens global server search;
  // `f` filters the current list. Inside the palette/filter/help/detail
  // overlays both keys are plain input (modal branches above); inside a
  // review confirmation `f` keeps its verdict-fail meaning (guarded by
  // the `confirming` branch above, so this never rebinds it).
  if (input === 'f' && !mc?.helpOpen && !mc?.detailOpen && !mc?.filtering && mc?.searchOpen !== true) {
    return { type: 'filter-open', open: true };
  }

  // Inside the search overlay every key is search input (arrows move the
  // highlight, Enter chooses, printable keys extend the query) — this
  // must precede the palette/help/view branches below so `:`/`?`/digits
  // stay literal text there.
  if (mc?.searchOpen === true) {
    if (key.upArrow === true) return { type: 'search-set', text: '__move-up__' };
    if (key.downArrow === true) return { type: 'search-set', text: '__move-down__' };
    if (key.return === true) return { type: 'search-choose', index: -1 };
    return { type: 'search-set', text: input ?? '' };
  }
  if (input === ':' && !mc?.filtering) return { type: 'palette', open: true };
  if (key.ctrl === true && input === 'k') return { type: 'palette', open: true };
  if (input === '/' && !mc?.filtering && !mc?.helpOpen && !mc?.detailOpen) return { type: 'search-open', open: true };
  // Question mark opens help; pressing it again (or Esc) closes it (R-I06):
  // help is an overlay, so its own toggle key must be able to dismiss it.
  if (input === '?' && !mc?.filtering) return { type: 'help-open', open: !mc?.helpOpen };
  if (input === 't') return { type: 'theme-cycle' };
  if (input === TUI_TREE_OVERLAY_KEY && !mc?.helpOpen && !mc?.detailOpen && !mc?.filtering) return { type: 'tree-toggle' };
  // DESIGN §08 views 1–8 (R-I06): in navigation mode the digit keys switch
  // the active view. Inside overlays/text input they stay plain text, and
  // callers that pass no layout keep the legacy 1–4 pane jumps.
  if (/^[1-8]$/.test(input) && !mc?.helpOpen && !mc?.detailOpen && !mc?.filtering) {
    const view = TUI_VIEW_ORDER[Number(input) - 1] as TuiViewId;
    if (mc?.layout) return { type: 'view-switch', view };
    if (input === '1') return { type: 'focus', pane: 'tasks' };
    if (input === '2') return { type: 'focus', pane: 'tasks' };
    return { type: 'none' };
  }
  // CORRECTION 1 item 7 (legacy callers without a layout): 1–4 jump panes.
  if (!mc?.layout && input === '3') return { type: 'tab-jump', pane: 'log' };
  if (!mc?.layout && input === '4') return { type: 'tab-jump', pane: 'events' };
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
  // h/l collapse/expand the tree group of the selected item (§08; R-I06):
  // in navigation mode they are real actions, never inert-and-documented.
  // R-N08: on the tasks board `h` arms hold/release-hold when the selected
  // task offers it (status-contextual; DESIGN §08 key conflicts checked);
  // `l` always expands, and agents/tree contexts keep the group meaning.
  if ((input === 'h' || input === 'l') && !mc?.helpOpen && !mc?.detailOpen && !mc?.filtering) {
    if (input === 'h' && mc?.view !== 'agents'
      && (mc?.mcFocus ?? mcFocusOf(focus)) === 'tasks'
      && (mc?.selectedStatus === 'ready' || mc?.selectedStatus === 'blocked')) {
      return { type: 'lifecycle-request', action: mc.selectedStatus === 'ready' ? 'hold' : 'release-hold' };
    }
    const collapsed = input === 'h';
    if (mc?.view === 'agents') return { type: 'tree-group', group: collapsed ? 'standby' : 'archived', collapsed };
    return { type: 'tree-group', group: 'workers', collapsed };
  }
  // Enter opens detail from the tree. Gate on the mission-control focus
  // (falling back to the legacy pane): the two can diverge because
  // `focusMcPane` maps every non-tasks tab to legacy `events`.
  if (key.return === true && (mc?.mcFocus ?? mcFocusOf(focus)) === 'tasks') return { type: 'select', delta: 0 };
  // Server paging (4.3/5.2): PageUp/PageDown turn the tasks page when the
  // tasks pane is focused; elsewhere they keep the scroll meaning.
  const tasksFocused = (mc?.mcFocus ?? mcFocusOf(focus)) === 'tasks' && !mc?.helpOpen && !mc?.detailOpen && !mc?.filtering;
  if (tasksFocused && key.pageDown === true) return { type: 'page-turn', delta: 1 };
  if (tasksFocused && key.pageUp === true) return { type: 'page-turn', delta: -1 };
  if (key.pageUp === true) return { type: 'scroll', delta: -10 };
  if (key.pageDown === true) return { type: 'scroll', delta: 10 };
  // CORRECTION 1 addendum: r/R/p are one-key tree actions on the selected
  // task; concrete commands are wired in cli/tui.ts (mutating intents
  // confirm-then-send). 'r' no longer means refresh.
  if (input === 'a') return { type: 'approve-request' };
  if (input === 'i') return { type: 'integrate-request' };
  // R-N08 lifecycle keys (status-contextual, same matrix as the Web UI;
  // existing bindings are never rebound — DESIGN §08 keys stay):
  // `c` cancel, `x` request changes (note prompt), `R` retry (only),
  // `r` review (unchanged), `p` pause/resume.
  const boardTasks = (mc?.mcFocus ?? mcFocusOf(focus)) === 'tasks' && !mc?.helpOpen && !mc?.detailOpen && !mc?.filtering;
  const selectedStatus = mc?.selectedStatus;
  const retryable = selectedStatus === 'retryable' || selectedStatus === 'failed' || selectedStatus === 'rejected' || selectedStatus === 'cancelled';
  if (input === 'c' && boardTasks && selectedStatus !== undefined
    && ['draft', 'ready', 'blocked', 'checkpointed', 'retryable', 'leased', 'running'].includes(selectedStatus)) {
    return { type: 'lifecycle-request', action: 'cancel' };
  }
  if (input === 'x' && boardTasks && selectedStatus === 'awaiting-review') {
    return { type: 'lifecycle-note-request' };
  }
  // r in navigation mode (DESIGN §08): arms the two-step review confirmation
  // when some reviewed-eligible task awaits review (the Overview default);
  // `review-open` (view switch) is only the fallback when nothing awaits.
  if (input === 'r') {
    // Review correction (R-N08): `r` is review only — one key, one meaning.
    // Retry is `R` only (its existing binding), on any retryable status.
    if (mc?.view === 'review') return { type: 'review-request' };
    if (mc?.reviewEligible === true) return { type: 'review-request' };
    return { type: 'review-open' };
  }
  if (input === 'R') {
    if (boardTasks && retryable) return { type: 'lifecycle-request', action: 'retry' };
    return { type: 'retry-request' };
  }
  // R-N11 (D-1): in the Review view `n`/`p` move diff hunks and
  // `]`/`[` move files — they never fire steer/pause there (one
  // meaning per key per view). Outside Review they keep the
  // steer/pause meanings below.
  if (mc?.view === 'review' && !mc?.helpOpen && !mc?.detailOpen && !mc?.filtering) {
    if (input === 'n') return { type: 'review-diff-nav', nav: 'next-hunk' };
    if (input === 'p') return { type: 'review-diff-nav', nav: 'prev-hunk' };
    if (input === ']') return { type: 'review-diff-nav', nav: 'next-file' };
    if (input === '[') return { type: 'review-diff-nav', nav: 'prev-file' };
  }
  if (input === 'p') {
    if (boardTasks && selectedStatus === 'checkpointed') return { type: 'lifecycle-request', action: 'resume' };
    if (boardTasks && (selectedStatus === 'leased' || selectedStatus === 'running')) {
      return { type: 'lifecycle-request', action: 'pause' };
    }
    return { type: 'pause-request' };
  }
  if (input === 'n') return { type: 'steer-request' };
  return { type: 'none' };
}

/** Mission-control action mapping: palette names to backend intents. */
export function paletteActionToIntent(name: PaletteActionName): { kind: 'mutating'; route: string; label: string } | { kind: 'local'; label: string } | { kind: 'unknown' } {
  switch (name) {
    case 'approve': return { kind: 'mutating', route: 'commands', label: 'Approve task' };
    case 'integrate': return { kind: 'mutating', route: 'commands', label: 'Integrate into ai/integration' };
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
    case 'integration-recorded': {
      const sha = str('mergeSha');
      const short = sha !== '' ? sha.slice(0, 7) : '';
      const target = str('targetBranch') || 'ai/integration';
      const taskBranch = str('taskBranch');
      return `✓${who} integrated into ${target}${short ? ` · ${short}` : ''}${taskBranch ? ` · ${taskBranch}` : ''}`;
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

/** One global-search group row (inert text from `GET /v1/search`). */
export interface TuiSearchRow {
  id: string;
  label: string;
  detail: string;
  path?: string;
}

/** One global-search group (501 ⇒ empty rows + `detail`).
 *  `truncated` marks a true match count beyond the returned rows
 *  (opus review fix 5); `unavailable: 'local-only'` marks the files
 *  group withheld from a remote principal (opus fix 1). */
export interface TuiSearchGroup {
  kind: 'tasks' | 'specs' | 'files' | 'agents' | 'providers';
  rows: readonly TuiSearchRow[];
  total: number;
  status: 200 | 501;
  detail?: string;
  truncated?: boolean;
  unavailable?: 'local-only';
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
  /** Lifecycle confirmation armed (R-N08; item shown, awaiting `y`). */
  lifecycleConfirm: TuiLifecycleConfirm | null;
  /** Request-changes note prompt open (R-N08); null = not prompting. */
  lifecycleNote: TuiLifecycleNote | null;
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
  /** Filter input visible (`f` — current-list filter). */
  filtering: boolean;
  /** Filter text narrowing board/agents. */
  filterText: string;
  /** Global-search overlay visible (`/` — server search, 4.3). */
  searchOpen: boolean;
  /** Global-search query text. */
  searchText: string;
  /** Highlighted search row index (flat across groups). */
  searchIndex: number;
  /** Loaded global-search groups (server rows, inert text). */
  searchGroups: readonly TuiSearchGroup[];
  /** Search load state: null = never searched. */
  searchState: 'idle' | 'loading' | 'error' | null;
  /** Server tasks paging (5.2): 0-based page + filtered total. */
  tasksPage: number;
  tasksTotal: number | null;
  /** Tasks page size for the seam fetch. */
  tasksPageSize: number;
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
  /** Shared overview KPIs, verbatim from the server (task 4.1). */
  overview: TuiOverviewReading | null;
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
  /** Active guide view (DESIGN §08 views 1–8; R-I06). */
  view: TuiViewId;
  /** Narrow tree overlay open below 80 cols (R-I06). */
  treeOverlayOpen: boolean;
  /** Collapsed tree groups; `archived` starts collapsed (R-I06). */
  treeCollapsed: Readonly<Record<string, boolean>>;
  /** Real pending operation: the only state that may show a spinner (R-I06). */
  pending: string | null;
  /** Last repaint instant for the ≤4 fps seam (R-I06). */
  lastPaintMs: number;
  /** Setup (view 7) doctor/discovery lines; null = not run yet (R-I06). */
  setupReport: readonly string[] | null;
  /** Settings (view 8) read-only facts; theme always shown (R-I06). */
  settings: { configPath: string; dataPath: string } | null;
  /** Review (view 5) diff files + selection; null = diff API absent (R-I06). */
  reviewDiff: { taskId: string; files: readonly TuiReviewFileDiff[] } | null;
  reviewFileIndex: number;
  reviewHunkIndex: number;
  /** R-N11 (D-9): projects known to the palette picker (ids in order);
   * null = not seeded yet (switch-project stays unlisted). */
  projectChoices: readonly string[] | null;
  /** R-N11 (D-9): project picker open; its index/highlight lives here. */
  projectPickerOpen: boolean;
  projectPickerIndex: number;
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
    lifecycleConfirm: null,
    lifecycleNote: null,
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
    searchOpen: false,
    searchText: '',
    searchIndex: 0,
    searchGroups: [],
    searchState: null,
    tasksPage: 0,
    tasksTotal: null,
    tasksPageSize: 25,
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
    overview: null,
    awayClock: null,
    awaySnapshot: null,
    awayLine: null,
    version: '0.1.0',
    learningAids: null,
    learningExplanations: [],
    learningTaskId: null,
    view: 'overview',
    treeOverlayOpen: false,
    treeCollapsed: {},
    pending: null,
    lastPaintMs: 0,
    setupReport: null,
    settings: null,
    reviewDiff: null,
    reviewFileIndex: 0,
    reviewHunkIndex: 0,
    projectChoices: null,
    projectPickerOpen: false,
    projectPickerIndex: 0,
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

// ---------------------------------------------------------------------------
// Lifecycle keys (R-N08; DW-010, DW-022; ADR-020, ADR-041): the pure
// mirror of the Web UI `taskActions(status, scope)` matrix
// (packages/web/src/tasks-model.ts). The controller route stays the
// authority for every edge; this table only decides which keys act and
// which hints show. Every action arms a two-step y/N confirmation.
// ---------------------------------------------------------------------------

/** Owner lifecycle actions for a task (R-N01 matrix, mirrored). */
export function lifecycleActionsFor(
  status: string,
  scopes: readonly string[],
  opts?: { attempt?: number },
): TuiLifecycleAction[] {
  let actions: TuiLifecycleAction[] = [];
  const attempt = opts?.attempt;
  switch (status) {
    case 'draft':
      actions = [
        { action: 'edit', label: 'Edit task' },
        { action: 'cancel', label: 'Cancel task', destructive: true, confirmText: 'Cancel this draft task? Its branch and checkout are kept.' },
      ];
      if (attempt === undefined || attempt === 0) {
        actions.push({ action: 'delete', label: 'Delete task', destructive: true, confirmText: 'Delete this draft task? This cannot be undone.' });
      }
      break;
    case 'ready':
      actions = [
        { action: 'hold', label: 'Hold task' },
        { action: 'edit', label: 'Edit task' },
        { action: 'cancel', label: 'Cancel task', destructive: true, confirmText: 'Cancel this ready task? Its branch and checkout are kept.' },
      ];
      break;
    case 'blocked':
      actions = [
        { action: 'release-hold', label: 'Release hold' },
        { action: 'edit', label: 'Edit task' },
        { action: 'cancel', label: 'Cancel task', destructive: true, confirmText: 'Cancel this blocked task? Its branch and checkout are kept.' },
      ];
      break;
    case 'checkpointed':
      actions = [
        { action: 'cancel', label: 'Cancel task', destructive: true, confirmText: 'Cancel this task? Its branch and checkout are kept.' },
        { action: 'resume', label: 'Resume task' },
      ];
      break;
    case 'retryable':
      actions = [
        { action: 'retry', label: 'Retry task' },
        { action: 'cancel', label: 'Cancel task', destructive: true, confirmText: 'Cancel this task? Its branch and checkout are kept.' },
      ];
      break;
    case 'leased':
    case 'running':
      actions = [
        { action: 'pause', label: 'Pause task' },
        { action: 'cancel', label: 'Cancel task', destructive: true, confirmText: 'The worker is stopped; its branch and checkout are kept.' },
      ];
      break;
    case 'awaiting-review':
      actions = [{ action: 'request-changes', label: 'Request changes', requiresNote: true }];
      break;
    case 'failed':
    case 'rejected':
    case 'cancelled':
      actions = [{ action: 'retry', label: 'Retry task' }];
      if (status === 'cancelled' && (attempt === undefined || attempt === 0)) {
        actions.push({ action: 'delete', label: 'Delete task', destructive: true, confirmText: 'Delete this cancelled task? This cannot be undone.' });
      }
      break;
    default:
      actions = [];
  }
  if (!scopes.includes('local')) {
    return actions.map((a) => ({ ...a, disabled: true, disabledReason: 'Needs local access' }));
  }
  return actions;
}

/** The currently selected board task (null when the board is empty). */
export function selectedTask(state: TuiModelState): TuiTaskRow | null {
  return state.tasks.find((t) => t.id === state.selectedTaskId) ?? state.tasks[0] ?? null;
}

/** Arm a lifecycle confirmation: shows the item, sends nothing.
 * Requires `local` scope and a valid status/action edge (the matrix). */
export function beginLifecycle(
  state: TuiModelState,
  taskId: string,
  action: TuiLifecycleActionName,
  scopes: readonly string[],
  note: string | null = null,
): TuiModelState {
  if (!scopes.includes('local')) {
    return { ...state, lifecycleConfirm: null, approvalMessage: 'not admitted: lifecycle actions require local scope (Needs local access)' };
  }
  const task = state.tasks.find((t) => t.id === taskId);
  if (!task) {
    return { ...state, approvalMessage: `no such task in view: ${sanitize(taskId)}` };
  }
  const entry = lifecycleActionsFor(task.status, scopes, { attempt: task.attempt }).find((a) => a.action === action);
  if (!entry || entry.disabled === true) {
    return { ...state, lifecycleConfirm: null, approvalMessage: `no lifecycle action ${sanitize(action)} for task ${sanitize(task.id)} in status ${sanitize(task.status)}` };
  }
  if (entry.requiresNote === true) {
    const trimmed = (note ?? '').trim();
    if (trimmed === '') {
      return { ...state, lifecycleConfirm: null, approvalMessage: 'request changes needs a note: describe what to change' };
    }
    note = trimmed;
  }
  return {
    ...state,
    lifecycleConfirm: {
      taskId: task.id,
      action,
      label: entry.label,
      confirmText: entry.confirmText ?? entry.label,
      note: entry.requiresNote === true ? note : null,
    },
    lifecycleNote: null,
    approvalMessage: null,
  };
}

/** Cancel an armed lifecycle confirmation; nothing was sent. */
export function cancelLifecycle(state: TuiModelState): TuiModelState {
  return state.lifecycleConfirm === null && state.lifecycleNote === null
    ? state
    : { ...state, lifecycleConfirm: null, lifecycleNote: null, approvalMessage: null };
}

/** Record the outcome of one confirmed lifecycle command; refusals ride
 * verbatim (controller message, e.g. 409/403) into the overlay. */
export function recordLifecycleOutcome(state: TuiModelState, message: string | null): TuiModelState {
  return { ...state, lifecycleConfirm: null, approvalMessage: message === null ? null : sanitize(message) };
}

/** Open the request-changes note prompt (R-N08), or refuse with the reason. */
export function beginLifecycleNote(state: TuiModelState, taskId: string, scopes: readonly string[]): TuiModelState {
  if (!scopes.includes('local')) {
    return { ...state, approvalMessage: 'not admitted: lifecycle actions require local scope (Needs local access)' };
  }
  const task = state.tasks.find((t) => t.id === taskId);
  if (!task) return { ...state, approvalMessage: `no such task in view: ${sanitize(taskId)}` };
  const entry = lifecycleActionsFor(task.status, scopes, { attempt: task.attempt })
    .find((a) => a.action === 'request-changes');
  if (!entry || entry.disabled === true) {
    return { ...state, lifecycleNote: null, approvalMessage: `request changes is not available for task ${sanitize(task.id)} in status ${sanitize(task.status)}` };
  }
  return { ...state, lifecycleNote: { taskId: task.id, action: 'request-changes', text: '' }, approvalMessage: null };
}

export function setLifecycleNoteText(state: TuiModelState, text: string): TuiModelState {
  return state.lifecycleNote === null
    ? state
    : { ...state, lifecycleNote: { ...state.lifecycleNote, text: oneLine(text).slice(0, STEER_NOTE_MAX) } };
}

/** Esc: close the note prompt, send nothing, arm no confirmation. */
export function cancelLifecycleNote(state: TuiModelState): TuiModelState {
  return state.lifecycleNote === null
    ? state
    : { ...state, lifecycleNote: null, lifecycleConfirm: null };
}

/**
 * Enter: close the prompt. An empty/whitespace note refuses locally
 * (nothing armed, nothing sent). A non-empty note arms the shared
 * y/N confirmation and returns the send intent for the app to dispatch
 * only after `y` (the confirmation carries the note).
 */
export function submitLifecycleNote(state: TuiModelState): {
  state: TuiModelState;
  send: { taskId: string; action: 'request-changes'; note: string } | null;
} {
  const st = state.lifecycleNote;
  if (st === null) return { state, send: null };
  const note = st.text.trim();
  if (note === '') {
    return {
      state: { ...state, lifecycleNote: null, lifecycleConfirm: null, approvalMessage: 'request changes needs a note: describe what to change' },
      send: null,
    };
  }
  const task = selectedTask(state);
  const armed = beginLifecycle({ ...state, lifecycleNote: { ...st, text: note } }, st.taskId, 'request-changes', ['local'], note);
  void task;
  return { state: armed.lifecycleConfirm === null ? { ...armed, lifecycleNote: null } : armed, send: { taskId: st.taskId, action: 'request-changes', note } };
}

/** Footer prompt text: `request changes t1 › note▏`, tail-clipped. */
export function lifecyclePromptText(state: TuiModelState, width: number = 120): string {
  const st = state.lifecycleNote;
  if (st === null) return '';
  const head = `request changes ${sanitize(st.taskId)} › `;
  const room = Math.max(1, width - displayWidth(head) - 1);
  const tail = [...st.text].slice(-room).join('');
  return `${head}${tail}▏`;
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

/** Switch the active guide view (R-I06); selection/scroll/connection preserved. */
export function setActiveView(state: TuiModelState, view: TuiViewId): TuiModelState {
  return state.view === view ? state : { ...state, view };
}

/** Toggle the narrow tree overlay (R-I06); selection preserved. */
export function toggleTreeOverlay(state: TuiModelState): TuiModelState {
  return { ...state, treeOverlayOpen: !state.treeOverlayOpen };
}

/**
 * R-N11 (D-6): the tree overlay only applies below 80 cols. At wide
 * widths the tree is always visible, so `T` there shows this status
 * line instead of toggling nothing silently.
 */
export const TREE_OVERLAY_WIDE_HINT = 'tree already visible — the tree overlay applies below 80 cols';

/** Seed the project ids the palette picker can offer (R-N11 D-9). */
export function setProjectChoices(state: TuiModelState, ids: readonly string[]): TuiModelState {
  const cleaned = ids.map((id) => sanitize(id)).filter((id) => id !== '');
  const same = state.projectChoices !== null
    && state.projectChoices.length === cleaned.length
    && state.projectChoices.every((id, i) => id === cleaned[i]);
  return same ? state : { ...state, projectChoices: cleaned, projectPickerIndex: Math.min(Math.max(0, state.projectPickerIndex), Math.max(0, cleaned.length - 1)) };
}

/** Open/close the project picker (R-N11 D-9); opens on the current project. */
export function setProjectPickerOpen(state: TuiModelState, open: boolean): TuiModelState {
  if (!open) return state.projectPickerOpen ? { ...state, projectPickerOpen: false } : state;
  const choices = state.projectChoices ?? [];
  if (choices.length === 0) return state;
  const currentIdx = state.projectId !== null ? choices.indexOf(state.projectId) : -1;
  return { ...state, projectPickerOpen: true, projectPickerIndex: currentIdx >= 0 ? currentIdx : 0 };
}

/** Move the project-picker highlight (R-N11 D-9), clamped to the list. */
export function moveProjectPicker(state: TuiModelState, delta: number): TuiModelState {
  if (!state.projectPickerOpen) return state;
  const len = state.projectChoices?.length ?? 0;
  if (len === 0) return state;
  const idx = Math.min(len - 1, Math.max(0, state.projectPickerIndex + delta));
  return idx === state.projectPickerIndex ? state : { ...state, projectPickerIndex: idx };
}

/** The project id the picker currently highlights (R-N11 D-9). */
export function projectPickerSelection(state: TuiModelState): string | null {
  if (!state.projectPickerOpen) return null;
  return state.projectChoices?.[state.projectPickerIndex] ?? null;
}

/** Choose the highlighted project (R-N11 D-9): switches the board filter
 * to that project and closes the picker; selection follows its tasks. */
export function chooseProjectPicker(state: TuiModelState): TuiModelState {
  const id = projectPickerSelection(state);
  if (id === null) return { ...state, projectPickerOpen: false };
  const first = state.tasks.find((t) => t.projectId === id);
  return {
    ...state,
    projectPickerOpen: false,
    projectId: id,
    projectName: id,
    selectedTaskId: first?.id ?? state.tasks[0]?.id ?? null,
  };
}

/** Cancel the project picker (R-N11 D-9): nothing switches. */
export function cancelProjectPicker(state: TuiModelState): TuiModelState {
  return state.projectPickerOpen ? { ...state, projectPickerOpen: false } : state;
}

/** Set a tree group collapsed/expanded (R-I06). */
export function setTreeOpen(state: TuiModelState, group: string, open: boolean): TuiModelState {
  return { ...state, treeCollapsed: { ...state.treeCollapsed, [group]: !open } };
}

/** Collapse/expand a tree group (R-I06). */
export function toggleTreeGroup(state: TuiModelState, group: string): TuiModelState {
  return { ...state, treeCollapsed: { ...state.treeCollapsed, [group]: !(state.treeCollapsed[group] ?? false) } };
}

/** Mark a real pending operation (spinner seam, R-I06); null clears it. */
export function setPending(state: TuiModelState, pending: string | null): TuiModelState {
  return state.pending === pending ? state : { ...state, pending: pending === null ? null : sanitize(pending) };
}

/** Spinner text shown only while a real operation is pending (R-I06). */
export function frameSpinnerText(state: TuiModelState, frame: number): string {
  if (state.pending === null) return '';
  const steps = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'];
  return `${steps[Math.abs(frame) % steps.length]} ${state.pending}`;
}

/** Repaint gate (R-I06): state-driven only, SSE bursts batched to ≤4 fps. */
export function shouldRepaint(lastPaintMs: number, nowMs: number, dirty: boolean): boolean {
  if (!dirty) return false;
  return nowMs - lastPaintMs >= 250;
}

/** Record a repaint instant for the ≤4 fps seam (R-I06). */
export function setLastPaint(state: TuiModelState, nowMs: number): TuiModelState {
  return { ...state, lastPaintMs: nowMs };
}

/** Set the Setup (view 7) doctor/discovery report (R-I06). */
export function setSetupReport(state: TuiModelState, report: readonly string[] | null): TuiModelState {
  return { ...state, setupReport: report === null ? null : report.map((l) => sanitize(l)).slice(0, 60) };
}

/** Set read-only settings facts (view 8, R-I06). */
export function setSettings(state: TuiModelState, settings: { configPath: string; dataPath: string } | null): TuiModelState {
  return { ...state, settings };
}

/** Set the Review (view 5) diff from the diff API (R-I06). */
export function setReviewDiff(state: TuiModelState, diff: { taskId: string; files: readonly TuiReviewFileDiff[] } | null): TuiModelState {
  return { ...state, reviewDiff: diff, reviewFileIndex: 0, reviewHunkIndex: 0 };
}

/**
 * R-N11 (D-7): split the plain unified-diff text from
 * `GET /v1/tasks/:id/diff` into the Review view's file/hunk shape.
 * A text with no `diff --git` headers becomes one synthetic file
 * whose hunks are the `@@` blocks (or fixed line windows); an empty
 * diff — or `source: 'none'` — yields no files, and the Review pane
 * then says no diff is recorded instead of a bare placeholder.
 * Paths and lines are sanitised (data, never control).
 */
export function parseReviewDiff(diffText: string, source: string | undefined): TuiReviewFileDiff[] {
  if (source === 'none' || diffText.trim() === '') return [];
  const lines = diffText.split('\n');
  const files: Array<{ path: string; hunks: string[][] }> = [];
  let file: { path: string; hunks: string[][] } | null = null;
  let hunk: string[] | null = null;
  const ensureFile = (path: string): { path: string; hunks: string[][] } => {
    if (file !== null && file.path === path) return file;
    file = { path, hunks: [] };
    files.push(file);
    hunk = null;
    return file;
  };
  // A hunk belongs to the file it started under; flush before switching
  // files (the previous file keeps its last hunk instead of losing it).
  const flushHunk = (): void => {
    if (hunk !== null && file !== null) file.hunks.push(hunk);
    hunk = null;
  };
  for (const raw of lines) {
    const line = sanitize(raw);
    if (line.startsWith('diff --git ')) {
      flushHunk();
      const parts = line.slice('diff --git '.length).trim().split(/\s+/);
      const bPath = parts[1] ?? parts[0] ?? 'diff';
      ensureFile(bPath.startsWith('b/') ? bPath.slice(2) : bPath);
      continue;
    }
    if (line.startsWith('--- ') || line.startsWith('+++ ')) {
      if (file === null && line.startsWith('+++ ')) {
        const p = line.slice(4).trim().split('\t')[0] ?? '';
        ensureFile(p.startsWith('b/') ? p.slice(2) : p.startsWith('a/') ? p.slice(2) : p === '' ? 'diff' : p);
      }
      continue;
    }
    if (line.startsWith('@@')) {
      if (file === null) ensureFile('diff');
      flushHunk();
      hunk = [line];
      continue;
    }
    if (hunk !== null) hunk.push(line);
  }
  flushHunk();
  if (files.length === 0) {
    // Unmarked text (checkpoint records): one file, line-bounded hunks.
    const hunked: string[][] = [];
    for (let i = 0; i < lines.length; i += 40) hunked.push(lines.slice(i, i + 40).map((l) => sanitize(l)));
    return [{ path: 'diff', hunks: hunked }];
  }
  return files.map((f) => ({
    path: f.path,
    hunks: f.hunks.length > 0 ? f.hunks : [[]],
  }));
}

/** Move the Review diff selection: `n`/`p` hunks, `]`/`[` files (R-I06). */
export function reviewDiffNav(state: TuiModelState, key: 'next-hunk' | 'prev-hunk' | 'next-file' | 'prev-file'): TuiModelState {
  const diff = state.reviewDiff;
  if (diff === null || diff.files.length === 0) return state;
  let file = state.reviewFileIndex;
  let hunk = state.reviewHunkIndex;
  if (key === 'next-hunk' || key === 'prev-hunk') {
    const count = (diff.files[file]?.hunks.length ?? 0);
    if (count === 0) return state;
    hunk = Math.min(count - 1, Math.max(0, hunk + (key === 'next-hunk' ? 1 : -1)));
  } else {
    file = Math.min(diff.files.length - 1, Math.max(0, file + (key === 'next-file' ? 1 : -1)));
    hunk = 0;
  }
  return file === state.reviewFileIndex && hunk === state.reviewHunkIndex ? state : { ...state, reviewFileIndex: file, reviewHunkIndex: hunk };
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

/** Palette actions filtered by the query (M9-06). R-N11 (D-9):
 * `switch-project` is offered only when the picker can actually
 * switch — the app seeded ≥2 projects — never as a silent no-op. */
export function paletteCandidates(state: TuiModelState): PaletteActionName[] {
  const canSwitch = state.projectChoices !== null && state.projectChoices.length >= 2;
  const base = canSwitch ? PALETTE_ACTIONS : PALETTE_ACTIONS.filter((name) => name !== 'switch-project');
  const q = state.paletteText.trim().toLowerCase();
  if (q === '') return [...base];
  return base.filter((name) =>
    name.toLowerCase().includes(q) || (paletteActionToIntent(name).kind !== 'unknown' && ('label' in paletteActionToIntent(name) ? (paletteActionToIntent(name) as { label: string }).label.toLowerCase().includes(q) : false)),
  );
}

/** The palette action currently highlighted (M9-06). */
export function paletteSelection(state: TuiModelState): PaletteActionName | null {
  const visible = paletteCandidates(state);
  return visible[state.paletteIndex] ?? null;
}

/** Open/close the filter input (M9-06; `f` — current-list filter). */
export function setFiltering(state: TuiModelState, filtering: boolean): TuiModelState {
  return { ...state, filtering, filterText: filtering ? state.filterText : '' };
}

/** Open/close the global-search overlay (`/` — server search, 4.3). */
export function setSearchOpen(state: TuiModelState, open: boolean): TuiModelState {
  return { ...state, searchOpen: open, ...(open ? {} : { searchText: '', searchIndex: 0, searchGroups: [], searchState: null }) };
}

/** Set the global-search query text (bounded, sanitised). */
export function setSearchText(state: TuiModelState, text: string): TuiModelState {
  return { ...state, searchText: sanitize(text.slice(0, 120)), searchIndex: 0 };
}

/** Move the search highlight within the flat group rows. */
export function moveSearchSelection(state: TuiModelState, delta: number): TuiModelState {
  const flat = searchFlatRows(state);
  if (flat.length === 0) return state;
  const next = Math.min(flat.length - 1, Math.max(0, state.searchIndex + delta));
  return next === state.searchIndex ? state : { ...state, searchIndex: next };
}

/** Record loaded search groups (server rows are inert text). */
export function setSearchGroups(
  state: TuiModelState,
  groups: readonly TuiSearchGroup[],
  searchState: 'idle' | 'loading' | 'error' = 'idle',
): TuiModelState {
  return { ...state, searchGroups: groups, searchState, searchIndex: 0 };
}

/** Flat activatable rows across groups, in group order. */
export function searchFlatRows(state: TuiModelState): readonly (TuiSearchGroup & { row: TuiSearchRow })[] {
  const out: (TuiSearchGroup & { row: TuiSearchRow })[] = [];
  for (const g of state.searchGroups) {
    if (g.status === 501) continue;
    for (const row of g.rows) out.push({ ...g, row });
  }
  return out;
}

/** The highlighted search row, if any. */
export function searchSelection(state: TuiModelState): (TuiSearchGroup & { row: TuiSearchRow }) | null {
  return searchFlatRows(state)[state.searchIndex] ?? null;
}

/** Record the server-filtered tasks total (5.2 page indicator). */
export function setTasksTotal(state: TuiModelState, total: number | null): TuiModelState {
  return { ...state, tasksTotal: total };
}

/** Turn the tasks server page (clamped against the known total; null
 *  total = unknown, clamp only at 0). Changing page resets selection
 *  to the first row of the new page — the app fetches the slice. */
export function turnTasksPage(state: TuiModelState, delta: number): TuiModelState {
  if (delta === 0) return state;
  const pages = state.tasksTotal === null ? null : Math.max(1, Math.ceil(state.tasksTotal / state.tasksPageSize));
  const next = pages === null
    ? Math.max(0, state.tasksPage + delta)
    : Math.min(pages - 1, Math.max(0, state.tasksPage + delta));
  if (next === state.tasksPage) return state;
  return { ...state, tasksPage: next, selectedTaskId: null };
}

/** Page indicator text for a list pane (`Page 1 of 4 · 87 items`). */
export function tasksPageLabel(state: TuiModelState): string {
  if (state.tasksTotal === null) return `Page ${state.tasksPage + 1}`;
  const pages = Math.max(1, Math.ceil(state.tasksTotal / state.tasksPageSize));
  return `Page ${Math.min(state.tasksPage + 1, pages)} of ${pages} · ${state.tasksTotal} items`;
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
  extra?: { runs?: TuiRunsReading | null; architects?: readonly TuiArchitectRow[]; overview?: TuiOverviewReading | null; nowMs?: number },
): TuiModelState {
  return {
    ...state,
    agents: [...agents],
    providers: [...providers],
    dashboardArrived: true,
    dashboardUnavailable: false,
    ...(extra?.runs !== undefined ? { runs: extra.runs } : {}),
    ...(extra?.overview !== undefined ? { overview: extra.overview } : {}),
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

/** Architect segment for the header (R-I03): live lease of the selected project only.
 * R-I06: the holder name is the violet lease segment gated on leaving room
 * for the project name — it never displaces the project or the pill. */
export function architectHeaderText(state: TuiModelState, withHolder: boolean): string {
  const a = state.projectId === null
    ? (state.architects.length === 1 ? state.architects[0] : undefined)
    : state.architects.find((x) => x.projectId === state.projectId);
  if (a === undefined || !a.live) return '';
  return withHolder ? `Architect · epoch ${a.epoch} · ${sanitize(a.holder)}` : `epoch ${a.epoch}`;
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

/** `Running 1 · Awaiting review 2 · …` summary for the board header (item 4).
 *  Appends the server page indicator (5.2) so the true total stays visible. */
export function boardSummaryLine(state: TuiModelState): string {
  const counts = new Map<string, number>(TASK_GROUP_ORDER.map((l) => [l, 0]));
  for (const t of filteredTasks(state)) {
    const label = taskGroupLabel(t.status);
    counts.set(label, (counts.get(label) ?? 0) + 1);
  }
  const base = TASK_GROUP_ORDER.map((l) => `${l} ${counts.get(l) ?? 0}`).join(' · ');
  return state.tasksTotal === null ? base : `${base} · ${tasksPageLabel(state)}`;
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
export function taskBoardRow(task: TuiTaskRow, selected: boolean, nowMs: number, paneWidth: number = Number.MAX_SAFE_INTEGER): string {
  const marker = selected ? '▸' : ' ';
  const title = sanitize(task.title ?? task.objective ?? '');
  const idText = sanitize(task.id);
  const age = taskAgeLabel(task, nowMs);
  const tail = ` · attempt ${task.attempt}`;
  const head = `${marker}${statusDot(task.status)} ${idText}`;
  // R-N11 (D-11): the id stays whole; the title column absorbs the
  // overflow (ellipsised whole), and is dropped entirely when even
  // the id + age cannot fit the pane.
  const full = title === '' ? `${head} · ${age}${tail}` : `${head} · ${title} · ${age}${tail}`;
  if (displayWidth(full) <= paneWidth) return full;
  const budget = Math.max(0, paneWidth - displayWidth(head) - 3 /* ` · ` */ - displayWidth(age) - displayWidth(tail) - 6 /* ` · ` + ` · ` */);
  if (title === '' || budget < 4) return displayWidth(`${head} · ${age}${tail}`) <= paneWidth ? `${head} · ${age}${tail}` : truncateToWidth(`${head} · ${age}${tail}`, paneWidth);
  return `${head} · ${truncateToWidth(title, budget)} · ${age}${tail}`;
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

/** Absolute size, shortened for narrow columns: `18.5G`, `512M`, `—` unknown. */
export function sizeText(mb: number | null): string {
  if (mb === null || !Number.isFinite(mb)) return '—';
  if (mb >= 1024) return `${(mb / 1024).toFixed(1)}G`;
  return `${Math.round(mb)}M`;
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
/**
 * R-N11 (D-14): header counters at 120 cols keep glyph + short label
 * (`◐ run ◆ rev ● done ✖ fail`) — the word form without the full
 * status words. Tried between the full form and the bare compact
 * glyph+number form so a first-time user never has to know the
 * glyph code (DESIGN §08: text labels on every status).
 */
export function headerCountSegsShort(state: TuiModelState): TuiSeg[] {
  const counts = (pred: (s: string) => boolean): number => state.tasks.filter((t) => pred(t.status)).length;
  const group = (glyph: string, tone: TuiSeg['tone'], n: number, word: string): TuiSeg[] => [
    { text: `${glyph} `, tone, bold: true },
    { text: `${n} `, tone: 'name', bold: true },
    { text: word, tone: 'dim' },
  ];
  const segs: TuiSeg[] = [];
  const add = (...parts: TuiSeg[]): void => {
    if (segs.length > 0) segs.push({ text: ' ', tone: 'dim' });
    segs.push(...parts);
  };
  add(...group('◐', 'running', counts((s) => s === 'running' || s === 'leased' || s === 'checkpointed'), 'run'));
  add(...group('◆', 'review', counts((s) => s === 'awaiting-review'), 'rev'));
  add(...group('●', 'done', counts((s) => s === 'reviewed' || s === 'approved-merge' || s === 'integrated'), 'done'));
  add(...group('✖', 'failed', counts((s) => s === 'failed' || s === 'rejected' || s === 'blocked' || s === 'escalated'), 'fail'));
  return segs;
}

/** Compact header counts (`◐1 ◆1 ●1 ✖1`) — the <120 col form (R-I06 review). */
export function headerCountSegsCompact(state: TuiModelState): TuiSeg[] {
  const counts = (pred: (s: string) => boolean): number => state.tasks.filter((t) => pred(t.status)).length;
  const segs: TuiSeg[] = [];
  const add = (glyph: string, tone: TuiSeg['tone'], n: number): void => {
    if (segs.length > 0) segs.push({ text: ' ', tone: 'dim' });
    segs.push({ text: `${glyph}${n}`, tone, bold: true });
  };
  add('◐', 'running', counts((s) => s === 'running' || s === 'leased' || s === 'checkpointed'));
  add('◆', 'review', counts((s) => s === 'awaiting-review'));
  add('●', 'done', counts((s) => s === 'reviewed' || s === 'approved-merge' || s === 'integrated'));
  add('✖', 'failed', counts((s) => s === 'failed' || s === 'rejected' || s === 'blocked' || s === 'escalated'));
  return segs;
}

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
/**
 * Machine gauge rows (addendum): cpu/mem/disk gauges with percent and
 * absolute values, the workers cap line, and the event sparkline. Width-
 * aware (R-I06 review): the note column is dropped whole when it cannot fit
 * instead of being sliced mid-value, and sizes use the shortened `18.5G`
 * form so machine rows fit the 28–34 col inspector without truncation.
 */
export function machineRows(state: TuiModelState, nowMs: number, sparkCells: number, width: number = Number.MAX_SAFE_INTEGER): TuiRow[] {
  const m = state.machine;
  const row = (label: string, pct: number | null, note: string, essentials: boolean): TuiRow => {
    const base: TuiSeg[] = [
      { text: `${label.padEnd(6)}`, tone: 'label' },
      { text: gaugeBar(pct, 10), tone: gaugeTone(pct) },
      { text: ` ${pctText(pct)}`, tone: 'plain' },
    ];
    const baseW = base.reduce((n, s) => n + displayWidth(s.text), 0);
    const withNote: TuiSeg[] = [...base, ...(note !== '' ? [{ text: ` · ${note}`, tone: 'dim' as const }] : [])];
    const noteW = withNote.reduce((n, s) => n + displayWidth(s.text), 0);
    // Drop the note column whole when it cannot fit; essentials (percent)
    // always ride, but the label shrinks to its bare form at tiny widths.
    return { segs: essentials ? (noteW <= width ? withNote : base) : (noteW <= width ? withNote : baseW <= width ? base : truncateSegs(withNote, width)) };
  };
  const cpuPct = m === null ? null : m.cpuPct;
  const load = m !== null && m.load1 !== null && Number.isFinite(m.load1) ? `load ${m.load1.toFixed(2)}` : '';
  const rows: TuiRow[] = [
    row('cpu', cpuPct, load, false),
    row('mem', m === null ? null : m.memUsedPct, m === null ? '' : `${sizeText(m.memUsedMb)} / ${sizeText(m.memTotalMb)}`, false),
  ];
  const cap = state.systemCapacity ?? '?↔?';
  const note = state.systemNote ?? '';
  const changes = state.systemChanges;
  const workersBase: TuiSeg[] = [
    { text: 'workers ', tone: 'label' },
    { text: `cap ${cap}`, tone: 'name', bold: true },
  ];
  const workersFull: TuiSeg[] = [
    ...workersBase,
    ...(note !== '' ? [{ text: ` · ${note}`, tone: 'dim' as const }] : []),
    ...(changes > 0 ? [{ text: ` · ${changes} change${changes === 1 ? '' : 's'}`, tone: 'dim' as const }] : []),
  ];
  const workersW = workersFull.reduce((n, s) => n + displayWidth(s.text), 0);
  rows.push({ segs: workersW <= width ? workersFull : workersBase });
  rows.push(row('disk', m === null ? null : m.diskUsedPct, m === null ? '' : `${sizeText(m.diskFreeMb)} free`, false));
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
/**
 * Runs rows (addendum): free/paid counts and agent time. The inspector
 * shows these under RUNS (R-I06 review); the old `last update` +
 * providers tail is owned by the inspector sections now.
 */
export function runsRows(state: TuiModelState, nowMs?: number): TuiRow[] {
  const r = state.runs;
  const big = (label: string, value: number | null): TuiRow => ({
    segs: [
      { text: `${label} `, tone: 'label' },
      { text: value === null ? '—' : String(value), tone: 'name', bold: true },
    ],
  });
  void nowMs;
  return [
    big('free', r === null ? null : r.freeRuns),
    big('paid', r === null ? null : r.paidRuns),
    {
      segs: [
        { text: 'agent time ', tone: 'label' },
        { text: r === null ? '—' : durationText(r.agentTimeMs), tone: 'name', bold: true },
        ...(r !== null && r.lastMs !== null ? [{ text: ` · last ${durationText(r.lastMs)}`, tone: 'dim' as const }] : []),
        ...(r !== null && r.avgMs !== null ? [{ text: ` · ø ${durationText(r.avgMs)}`, tone: 'dim' as const }] : []),
      ],
    },
  ];
}

/** Project-tree group rows (R-I06; DESIGN §08): Architect · state, a needs-you
 * lane (all projects), Workers (n)/Waiting (n)/Archived (n) groups, VIEWS
 * 1–8. Group status symbols use §03 (`>` running, `+` ready, `v` verified,
 * `?` review, `!` waiting, `x` failed, `-` idle); the word always follows
 * the symbol. `toggleTreeGroup`/`setTreeOpen` drive `treeCollapsed`;
 * selection is kept across refresh/resize because groups never reorder tasks. */
export function treeGroupRows(state: TuiModelState, width: number, nowMs: number, opts?: { showViews?: boolean }): TuiRow[] {
  const tasks = filteredTasks(state);
  const out: TuiRow[] = [];
  const project = sanitize(state.projectName ?? state.projectId ?? 'all projects');
  // R-N11 (D-5): the focused pane's title reads chosen (accent+bold) at
  // every width — the move is visible even under NO_COLOR/ASCII, where
  // weight survives and colour does not.
  const treeFocused = state.mcFocus === 'tasks';
  out.push({ segs: truncateSegs([{ text: 'PROJECT TREE', tone: treeFocused ? 'accent' : 'label', bold: true }], width) });
  out.push({ segs: truncateSegs([{ text: sanitize(project), tone: 'name', bold: true }], width) });
  const arch = state.architects.find((a) => a.live) ?? state.architects[0];
  const archState = arch === undefined ? 'idle' : arch.live ? 'running' : 'idle';
  out.push({
    segs: truncateSegs([
      { text: `${statusAscii(archState)} `, tone: statusTone(archState), bold: true },
      { text: `Architect · ${arch === undefined ? 'standby' : arch.live ? `epoch ${arch.epoch}` : 'standby'}`, tone: 'plain' },
    ], width),
  });
  const multiProject = new Set(tasks.map((t) => t.projectId)).size > 1;
  // §08 tree (R-I06): the needs-you lane floats to the top (all projects);
  // Workers/Waiting/Archived groups follow, project-grouped, Archived last.
  // Tasks needing certification keep their ↳ reason line (failed too).
  const taskRow = (t: TuiTaskRow, nameProject: boolean): void => {
    const selected = t.id === state.selectedTaskId;
    const tone = statusTone(t.status);
    const age = relativeAgeLabel(t.createdAt ?? t.updatedAt, nowMs);
    // R-I06 review correction 1: row = symbol + id + state + age. The title
    // column is admitted only when it fits whole (with its two-space gap);
    // otherwise it is dropped entirely — never a truncated mid-word column.
    const title = sanitize(`${nameProject ? `${t.projectId}/ ` : ''}${t.title ?? t.objective ?? ''}`);
    const head: TuiSeg[] = [
      { text: selected ? '▸ ' : '  ', tone: 'accent' },
      { text: `${statusAscii(t.status)} `, tone, bold: true },
      { text: sanitize(t.id), tone: 'name', bold: true },
      { text: ' ', tone: 'idle' },
      { text: statusWord(t.status), tone, bold: true },
    ];
    const headW = head.reduce((n, x) => n + displayWidth(x.text), 0);
    const titleW = title !== '' ? displayWidth(`  ${title}`) : 0;
    const showTitle = title !== '' && headW + titleW + displayWidth(age) + 2 <= width;
    // Multi-project lane rows name their project (CORRECTION 2 item 1): when
    // the full title cannot fit, the short project prefix still rides whole
    // (`alpha/ `); a prefix too long to fit is dropped, never sliced.
    const prefix = nameProject ? `${sanitize(t.projectId)}/ ` : '';
    const prefixW = displayWidth(`  ${prefix}`);
    const showPrefix = !showTitle && prefix !== '' && headW + prefixW + displayWidth(age) + 2 <= width;
    const titleSegs: TuiSeg[] = showTitle ? [{ text: `  ${title}`, tone: 'dim' }] : showPrefix ? [{ text: `  ${prefix}`, tone: 'dim' }] : [];
    const used = headW + titleSegs.reduce((n, x) => n + displayWidth(x.text), 0);
    out.push({ segs: truncateSegs([...head, ...titleSegs, { text: ' '.repeat(Math.max(1, width - used - displayWidth(age))), tone: 'idle' }, { text: age, tone: 'dim' }], width) });
    if (selected || tone === 'failed') {
      const agent = state.agents.find((a) => a.taskId === t.id);
      const model = t.model ?? (agent !== undefined && agent.model !== '' ? agent.model : null) ?? attemptOwnerFor(state, t.id);
      const role = t.role ?? agent?.role ?? null;
      const meta: string[] = [];
      if (model !== null && model !== '') meta.push(sanitize(model));
      if (role !== null && role !== '') meta.push(sanitize(role));
      meta.push(`attempt ${t.attempt}`);
      const latest = latestEventFor(state, t.id);
      out.push({ segs: truncateSegs([{ text: '  ↳ ', tone: 'label' }, { text: `${meta.join(' · ')} · ${(latest ?? '(no events yet)').replace(/^[·\s]+/, '')}`, tone: 'dim' }], width) });
    }
  };
  const need = needsYouTasks(tasks);
  if (need.length > 0) {
    out.push({ segs: truncateSegs([{ text: '◆ ', tone: 'review', bold: true }, { text: `needs you (${need.length})`, tone: 'review', bold: true }], width) });
    for (const t of need) taskRow(t, multiProject);
  }
  const group = (id: string, label: string, pred: (t: TuiTaskRow) => boolean, symbol: string, tone: TuiSeg['tone']): void => {
    const items = tasks.filter(pred);
    const collapsed = state.treeCollapsed[id] ?? false;
    out.push({
      segs: truncateSegs([
        { text: `${collapsed ? '▸' : '▾'} `, tone: 'label', bold: true },
        { text: `${symbol} `, tone, bold: true },
        { text: `${label} (${items.length})`, tone: 'name', bold: true },
      ], width),
    });
    if (collapsed) return;
    const byProject = new Map<string, TuiTaskRow[]>();
    for (const t of items) {
      const arr = byProject.get(t.projectId) ?? [];
      arr.push(t);
      byProject.set(t.projectId, arr);
    }
    for (const [projectId, list] of byProject) {
      if (multiProject) out.push({ segs: truncateSegs([{ text: sanitize(projectId), tone: 'label', bold: true }], width) });
      for (const t of list) taskRow(t, false);
    }
  };
  group('workers', 'Workers', (t) => t.status === 'running' || t.status === 'leased' || t.status === 'checkpointed', '>', 'running');
  // Waiting = everything not running and not archived: review/blocked/
  // escalated (needs you), ready/queued (eligible), failed (inspect),
  // reviewed (integrate). Empty groups still render with their count (§08).
  group('waiting', 'Waiting', (t) => !isArchivedTask(t) && !(t.status === 'running' || t.status === 'leased' || t.status === 'checkpointed'), '?', 'review');
  group('archived', 'Archived', (t) => isArchivedTask(t), 'v', 'done');
  // R-I06 review correction 3: when the compact view bar shows (non-wide),
  // the tree must not duplicate the VIEWS list. `width` here is the tree
  // column width, so the frame passes the decision explicitly.
  if (opts?.showViews === false) return out;
  out.push({ segs: truncateSegs([{ text: 'VIEWS', tone: 'label', bold: true }], width) });
  TUI_VIEW_ORDER.forEach((v, i) => {
    const active = v === state.view;
    out.push({
      segs: truncateSegs([
        { text: active ? '▸ ' : '  ', tone: 'accent' },
        { text: `${i + 1} ${TUI_VIEW_LABELS[v]}`, tone: active ? 'name' : 'dim', bold: active },
      ], width),
    });
  });
  return out;
}

/**
 * Tree rows (addendum left column): projects → tasks, one line per task
/**
 * Right inspector rows (DESIGN §08; R-I06): one section per fact, in guide
 * order — NEXT ACTION, PROVIDERS (name · state · Reset HH:MM / `--`),
 * RESOURCES (cpu/mem/disk/workers/events gauges, Temp `--` if unknown),
 * RUNS (free/paid/agent time), LAST UPDATE. Shown only at ≥120 cols;
 * unknown values read `--`, never fabricated. (R-I06 review correction 2:
 * the old `machine`/`runs` blocks duplicated RESOURCES/RUNS facts and
 * LAST UPDATE appeared twice.)
 */
export function inspectorRows(state: TuiModelState, width: number, nowMs: number): TuiRow[] {
  const out: TuiRow[] = [];
  // R-N11 (D-5): pane titles mark the focused pane (accent+bold); the
  // inspector's leading title carries the mark when focus is inside it.
  const inspectorFocused = state.mcFocus === 'detail' || state.mcFocus === 'log' || state.mcFocus === 'events';
  const title = (text: string, focused = false): void => { out.push({ segs: truncateSegs([{ text: text, tone: focused ? 'accent' : 'label', bold: true }], width) }); };
  const line = (segs: TuiSeg[]): void => { out.push({ segs: truncateSegs(segs, width) }); };
  title('NEXT ACTION', inspectorFocused);
  line([{ text: nextActionLine(state), tone: 'accent', bold: true }]);
  title('PROVIDERS');
  if (state.providers.length === 0) {
    line([{ text: state.dashboardUnavailable ? 'dashboard-unavailable (fixtures)' : '-- no reading yet', tone: 'dim' }]);
  } else {
    for (const p of state.providers) {
      const reset = (p as TuiProviderRow & { resetAt?: string | null }).resetAt;
      const resetTxt = reset ? new Date(reset).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '--';
      // “Reset” fits the 28–34 col inspector whole for ordinary provider
      // ids (for example, omniroute signed in · Reset -- is 30 columns).
      line([
        { text: `${sanitize(p.id)} `, tone: 'name' },
        { text: `${providerStatusText(p.healthy)} · Reset ${resetTxt}`, tone: 'dim' },
      ]);
    }
  }
  title('RESOURCES');
  const m = state.machine;
  const temp = (m as (TuiMachineReading & { tempC?: number | null }) | null)?.tempC;
  for (const r of machineRows(state, nowMs, Math.max(8, width - 22), width)) out.push(r);
  line([{ text: `Temp ${temp === null || temp === undefined || !Number.isFinite(temp) ? '--' : `${Math.round(temp)}°C`}`, tone: 'dim' }]);
  title('RUNS');
  for (const r of runsRows(state)) out.push(r);
  title('LAST UPDATE');
  line([{ text: lastUpdateLabel(state, nowMs), tone: 'dim' }]);
  return out;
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
    // R-I06 review correction 1: the title column is admitted only whole.
    const title = sanitize(`${opts.nameProject ? `${task.projectId}/ ` : ''}${task.title ?? task.objective ?? ''}`);
    const titleW = title !== '' ? displayWidth(`  ${title}`) : 0;
    const titleSegs: TuiSeg[] = title !== '' && headW + titleW + displayWidth(age) + 2 <= width ? [{ text: `  ${title}`, tone: 'dim' }] : [];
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
  // One ellipsis char, never a doubled pair (R-I06 review correction 4):
  // drop a trailing ellipsis the cut already landed on.
  const last = out[out.length - 1];
  if (last !== undefined && last.text.endsWith('…')) {
    const trimmed = last.text.replace(/…+$/, '');
    if (trimmed !== '') out[out.length - 1] = { ...last, text: trimmed };
    else out.pop();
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

/** Compact (glyph+number) count groups: `◐1`, `◆1`, `●1`, `✖1`. */
interface CompactCountGroup { text: string; tone: TuiSeg['tone'] }
function compactCountGroups(state: TuiModelState): CompactCountGroup[] {
  const counts = (pred: (s: string) => boolean): number => state.tasks.filter((t) => pred(t.status)).length;
  const tones: Array<[string, TuiSeg['tone'], number]> = [
    ['◐', 'running', counts((s) => s === 'running' || s === 'leased' || s === 'checkpointed')],
    ['◆', 'review', counts((s) => s === 'awaiting-review')],
    ['●', 'done', counts((s) => s === 'reviewed' || s === 'approved-merge' || s === 'integrated')],
    ['✖', 'failed', counts((s) => s === 'failed' || s === 'rejected' || s === 'blocked' || s === 'escalated')],
  ];
  return tones.map(([g, t, n]) => ({ text: `${g}${n}`, tone: t }));
}

/** Segment-row for a plain string (overlays are plain text, addendum). */
function plainRow(text: string, tone: TuiSeg['tone'] = 'plain'): TuiRow {
  return { segs: [{ text, tone }] };
}

/**
 * Header row segments (addendum + §08): wordmark, version, counts, project
 * · branch, architect epoch, connection pill, clock. Priority when space
 * runs short (R-I06 review correction 3): drop the version first, then use
 * compact glyph+number counts (`◐1 ◆1 ●1 ✖1`, all four always kept), then
 * truncate the project segment. The connection label and clock are never
 * truncated.
 */
export function headerRow(state: TuiModelState, width: number, nowMs: number): TuiRow {
  const time = new Date(nowMs).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const project = sanitize(state.projectName ?? state.projectId ?? 'all projects');
  const pill = connectionPillSegs(state);
  // DESIGN §08 wordmark (R-I06): `Dev` bold default + `Weft` at the §03 blue
  // (tone `wordmark`; the renderer resolves dark #3B82F6 / light #1D4ED8 and
  // drops colour entirely under NO_COLOR) + ` / Mission Control`. The old
  // letter-spaced title is gone. Branch of the selected task rides with the
  // project name on the right-hand cluster.
  const wordmarkSegs: TuiSeg[] = [
    { text: 'Dev', tone: 'name', bold: true },
    { text: 'Weft', tone: 'wordmark', bold: true },
    { text: ' / Mission Control', tone: 'label' },
  ];
  const versionSeg: TuiSeg = { text: ` v${state.version}`, tone: 'dim' };
  const selectedTask = state.tasks.find((t) => t.id === state.selectedTaskId);
  const branchTxt = selectedTask?.branch ? sanitize(selectedTask.branch) : '';
  const branchPart = branchTxt === '' ? '' : ` · ${branchTxt}`;
  const holderTxt = architectHeaderText(state, true);
  const epochTxt = architectHeaderText(state, false);
  const segsW = (segs: readonly TuiSeg[]): number => segs.reduce((n, s) => n + displayWidth(s.text), 0);
  const pillW = segsW(pill);
  const clockSegs: TuiSeg[] = [{ text: ` ${time}`, tone: 'label' }];
  const clockW = segsW(clockSegs);
  const fixturesSegs: TuiSeg[] = state.dashboardUnavailable ? [{ text: ' (fixtures)', tone: 'dim' }] : [];
  const fixturesW = segsW(fixturesSegs);
  const wmW = segsW(wordmarkSegs);
  const verW = displayWidth(versionSeg.text);
  // The architect segment is violet lease chrome (R-I06): show the full
  // `Architect · epoch N · holder` when it fits beside the project name,
  // else the epoch alone, else nothing. Gated against the fullest left
  // (wordmark + version) so it only appears when it truly fits.
  const archFits = (txt: string): boolean => txt !== '' && wmW + verW + 1 + displayWidth(` ${project}${branchPart} · ${txt} `) + pillW + clockW + fixturesW <= width;
  const archTxt = archFits(holderTxt) ? holderTxt : archFits(epochTxt) ? epochTxt : '';
  // R-N18: a dim `·` separator between the counters and the project name
  // (`✖ 1 failed · demo`), so the failed counter never runs into the project.
  const rightSegs: TuiSeg[] = [
    { text: ' · ', tone: 'dim' },
    { text: `${project}${branchPart} `, tone: 'label' },
    ...(archTxt === '' ? [] : [{ text: archTxt, tone: 'review' as const, bold: true }, { text: ' ', tone: 'idle' as const }]),
  ];
  const rightW = segsW(rightSegs);
  const fullCounts = headerCountSegs(state);
  // R-N11 (D-14): glyph+short-label form, tried before the bare
  // glyph+number compact form so 120-col headers keep text labels.
  const shortCounts = headerCountSegsShort(state);
  const compactCounts: TuiSeg[] = [];
  compactCountGroups(state).forEach((g, gi) => {
    if (gi > 0) compactCounts.push({ text: ' ', tone: 'dim' });
    compactCounts.push({ text: g.text, tone: g.tone, bold: true });
  });
  // Extreme widths: not even the wordmark + longest pill + clock fit. Keep
  // status visible as glyph + word and drop the lower-priority chrome.
  const minimumPillW = displayWidth('◐ reconnecting');
  if (width < wmW + minimumPillW + clockW + 2) {
    const compactLeft: TuiSeg[] = [
      { text: 'Dev', tone: 'name', bold: true },
      { text: 'Weft', tone: 'wordmark', bold: true },
      { text: ' ', tone: 'idle' },
      ...pill,
    ];
    const compactLeftW = segsW(compactLeft);
    const compactGap = Math.max(1, width - compactLeftW - clockW);
    const compactSegs: TuiSeg[] = [
      ...compactLeft,
      { text: ' '.repeat(compactGap), tone: 'idle' },
      ...clockSegs,
    ];
    return { segs: truncateSegs(compactSegs, width) };
  }
  const build = (leftSegs: TuiSeg[], countsSegs: TuiSeg[], right: TuiSeg[]): TuiRow => {
    const used = segsW(leftSegs) + segsW(countsSegs) + segsW(right) + pillW + clockW + fixturesW + 1;
    const gap = Math.max(1, width - used + 1);
    return { segs: truncateSegs([...leftSegs, { text: ' '.repeat(gap), tone: 'idle' }, ...countsSegs, ...right, ...pill, ...clockSegs, ...fixturesSegs], width) };
  };
  // Priority: full counts (word form) -> drop version -> short-label
  // counts -> compact counts. All four counters survive at every width
  // that reaches this point.
  for (const countsSegs of [fullCounts, shortCounts, compactCounts]) {
    for (const leftSegs of [[...wordmarkSegs, versionSeg], wordmarkSegs]) {
      if (segsW(leftSegs) + segsW(countsSegs) + rightW + pillW + clockW + fixturesW + 1 <= width) {
        return build(leftSegs, countsSegs, rightSegs);
      }
    }
  }
  // Last resort: long project/branch at narrow widths. Truncate the project
  // segment (architect chrome dropped) before touching counts, pill, clock.
  const leftSegs = wordmarkSegs;
  const room = width - segsW(leftSegs) - 1 - segsW(compactCounts) - pillW - clockW - fixturesW;
  // Truncate inside the segment and keep one trailing space so the pill never abuts the cut text.
  // R-N18: the same dim separator leads the truncated project segment.
  const projectSegs: TuiSeg[] = room > 6 ? [{ text: ' · ', tone: 'dim' }, ...truncateSegs([{ text: `${project}${branchPart} `, tone: 'label' }], room - 4), { text: ' ', tone: 'idle' }] : [];
  return build(leftSegs, compactCounts, projectSegs);
}

/** Footer rows (addendum): two rows at wide, one at medium/narrow. */
export function footerRows(state: TuiModelState, mode: 'wide' | 'medium' | 'narrow', width: number): TuiRow[] {
  if (state.lifecycleNote !== null) {
    return [{ segs: truncateSegs([{ text: lifecyclePromptText(state, Math.max(1, width - 24)), tone: 'plain' }, { text: '  Enter confirm · Esc cancel', tone: 'dim' }], width) }];
  }
  if (state.steering !== null) {
    return [{ segs: truncateSegs([{ text: steerPromptText(state, Math.max(1, width - 24)), tone: 'plain' }, { text: '  Enter send · Esc cancel', tone: 'dim' }], width) }];
  }
  if (state.confirming || state.lifecycleConfirm) {
    // R-N11 (D-3): while a confirmation is armed the footer shows ONLY
    // the confirmation keys — `y`/`Enter`, `Esc`, plus `p`/`f` verdicts
    // when the armed item is a review — never the normal-mode hints.
    const verdictOffered = state.confirming !== null && state.confirming.command === 'review';
    const segs: TuiSeg[] = [
      { text: 'y', tone: 'key', bold: true },
      { text: ' confirm · ', tone: 'dim' },
      { text: 'Esc', tone: 'key', bold: true },
      { text: ' cancel', tone: 'dim' },
    ];
    if (verdictOffered) segs.push({ text: ' · ', tone: 'dim' }, { text: 'p', tone: 'key', bold: true }, { text: ' pass · ', tone: 'dim' }, { text: 'f', tone: 'key', bold: true }, { text: ' fail', tone: 'dim' });
    return [{ segs: truncateSegs(segs, width) }];
  }
  if (state.paletteOpen) {
    return [{ segs: [{ text: '↑↓', tone: 'key', bold: true }, { text: ' select · ', tone: 'dim' }, { text: 'Enter', tone: 'key', bold: true }, { text: ' run · ', tone: 'dim' }, { text: 'Esc', tone: 'key', bold: true }, { text: ' close palette', tone: 'dim' }] }];
  }
  if (state.filtering) {
    return [{ segs: [{ text: 'type', tone: 'key', bold: true }, { text: ' to filter · ', tone: 'dim' }, { text: 'Esc', tone: 'key', bold: true }, { text: ' clear · ', tone: 'dim' }, { text: 'Enter', tone: 'key', bold: true }, { text: ' apply', tone: 'dim' }] }];
  }
  if (state.searchOpen) {
    return [{ segs: [{ text: 'type', tone: 'key', bold: true }, { text: ' to search · ', tone: 'dim' }, { text: '↑↓', tone: 'key', bold: true }, { text: ' select · ', tone: 'dim' }, { text: 'Enter', tone: 'key', bold: true }, { text: ' open · ', tone: 'dim' }, { text: 'Esc', tone: 'key', bold: true }, { text: ' close', tone: 'dim' }] }];
  }
  if (state.detailOpen) {
    return [{ segs: [{ text: 'Esc', tone: 'key', bold: true }, { text: ' back · ', tone: 'dim' }, { text: '↑↓', tone: 'key', bold: true }, { text: ' scroll detail · ', tone: 'dim' }, { text: 'a', tone: 'key', bold: true }, { text: ' approve', tone: 'dim' }] }];
  }
  if (state.projectPickerOpen) {
    return [{ segs: [{ text: '↑↓', tone: 'key', bold: true }, { text: ' choose · ', tone: 'dim' }, { text: 'Enter', tone: 'key', bold: true }, { text: ' switch project · ', tone: 'dim' }, { text: 'Esc', tone: 'key', bold: true }, { text: ' cancel', tone: 'dim' }] }];
  }
  if (state.helpOpen) {
    // R-N11 (D-2): `q` closes Help here — it must never read as quit.
    return [{ segs: [{ text: '?', tone: 'key', bold: true }, { text: ' close help · ', tone: 'dim' }, { text: 'Esc', tone: 'key', bold: true }, { text: ' close · ', tone: 'dim' }, { text: 'q', tone: 'key', bold: true }, { text: ' close help', tone: 'dim' }] }];
  }
  const chip = (label: string): TuiSeg[] => [{ text: ' ', tone: 'dim' }, { text: label, tone: 'accent', bold: true }, { text: ' ', tone: 'dim' }];
  const hint = (key: string, word: string): TuiSeg[] => [
    { text: key, tone: 'key', bold: true },
    { text: ` ${word}`, tone: 'dim' },
  ];
  // `f` filters the current list (web-ui-consistency 5.1); `/` is global
  // server search. Focus mode keeps its helper for existing tests but is
  // no longer bound to a key — the footer must list only real bindings.
  const focusHint = hint('f', 'filter');
  const searchHint = hint('/', 'search');
  const join = (groups: TuiSeg[][]): TuiSeg[] => {
    const out: TuiSeg[] = [];
    groups.forEach((g, i) => {
      if (i > 0) out.push({ text: ' · ', tone: 'dim' });
      out.push(...g);
    });
    return out;
  };
  // R-N08 lifecycle hints: only the actions valid for the selected task
  // (shared matrix, local scope) appear — never resolve them locally here.
  const selected = selectedTask(state);
  const lifecycleHints: TuiSeg[][] = [];
  if (selected !== null) {
    for (const entry of lifecycleActionsFor(selected.status, ['local'], { attempt: selected.attempt })) {
      if (entry.disabled === true) continue;
      if (entry.action === 'cancel') lifecycleHints.push(hint('c', 'cancel'));
      else if (entry.action === 'hold') lifecycleHints.push(hint('h', 'hold'));
      else if (entry.action === 'release-hold') lifecycleHints.push(hint('h', 'release hold'));
      else if (entry.action === 'pause') lifecycleHints.push(hint('p', 'pause'));
      else if (entry.action === 'resume') lifecycleHints.push(hint('p', 'resume'));
      else if (entry.action === 'retry') lifecycleHints.push(hint('R', 'retry'));
      else if (entry.action === 'request-changes') lifecycleHints.push(hint('x', 'request changes'));
    }
  }
  // R-N08 review correction: the strip lists the selected task's valid
  // actions (fixed order, each key once) plus the global keys — never the
  // full keymap. `r` is review only; retry is `R` only. The lifecycle
  // hints already carry c/h/p/R/x for this status, so the global
  // R/p hints are dropped from row 1 when a task offers actions.
  const row1Groups: TuiSeg[][] = [
    chip('Mission'),
    hint('Enter', 'detail'),
    hint('a', 'approve'),
    hint('i', 'integrate'),
    hint('r', 'review'),
    ...(lifecycleHints.length > 0 ? lifecycleHints : [hint('R', 'retry'), hint('p', 'pause')]),
    hint('n', 'note'),
    focusHint,
    searchHint,
    hint('1–8', 'views'),
    hint(':', 'palette'),
  ];
  const row2Groups: TuiSeg[][] = [
    hint('↑/k ↓/j', 'move'),
    hint('Tab', 'pane'),
    hint('1–8', 'views'),
    hint('/', 'search'),
    hint('t', 'theme'),
    hint('?', 'keys'),
    hint('q', 'quit'),
  ];
  // The received counter survives every frame (status-bar invariant) even
  // where the old provider/ticker rows went. Tail-appending it would be
  // clipped at narrow widths, losing digits: reserve it first and let the
  // hint row truncate instead.
  const receivedSegs: TuiSeg[] = [{ text: ` · received ${state.totalReceived}`, tone: 'dim' }];
  const receivedW = receivedSegs.reduce((n, s) => n + displayWidth(s.text), 0);
  // R-N11 (D-12): at wide widths the hint rows must also drop WHOLE
  // hint groups (lowest-priority first) instead of clipping the tail
  // mid-word (`: p…` at 120 cols). The drop order keeps the invariants:
  // `q quit` and `: palette` stay discoverable; the received counter
  // is reserved on row 2. Whole groups only — a visible hint is never
  // sliced in half.
  const fitGroups = (groups: TuiSeg[][], budget: number): TuiSeg[][] => {
    const kept = groups.map((g) => [...g]);
    const widthOf = (gs: TuiSeg[][]): number => join(gs).reduce((n, s) => n + displayWidth(s.text), 0);
    // Drop index priority (lowest first): row1 chip/lifecycle tail
    // hints give way before `q quit`/`: palette`; row2 `t theme`
    // gives way before `q quit`.
    const dropOrder = (gs: TuiSeg[][]): number[] => {
      const idxOf = (key: string): number => gs.findIndex((g) => g[0]?.text === key);
      const order: number[] = [];
      const push = (i: number): void => { if (i >= 0 && !order.includes(i)) order.push(i); };
      push(0); // chip('Mission') / first move hint
      push(idxOf('t'));
      push(idxOf('Tab'));
      push(idxOf('↑/k ↓/j'));
      push(idxOf('/'));
      push(idxOf('?'));
      push(idxOf('1–8'));
      push(idxOf('r'));
      push(idxOf('i'));
      push(idxOf('a'));
      push(idxOf('Enter'));
      // Remaining middle groups (lifecycle hints / `n note`) drop next.
      for (let i = 1; i < gs.length; i += 1) push(i);
      return order;
    };
    let guard = 0;
    while (kept.length > 1 && widthOf(kept) > budget && guard < 64) {
      guard += 1;
      const order = dropOrder(kept);
      const dropIdx = order.find(() => kept.length > 1);
      if (dropIdx === undefined) break;
      kept.splice(dropIdx, 1);
    }
    return kept;
  };
  if (mode === 'wide') {
    const row1Fit = fitGroups(row1Groups, width);
    const row2Fit = fitGroups(row2Groups, Math.max(1, width - receivedW));
    const row1 = join(row1Fit);
    const row2 = join(row2Fit);
    const row2Used = row2.reduce((n, s) => n + displayWidth(s.text), 0);
    const row2Segs = receivedW > 0 && row2Used + receivedW <= width
      ? [...row2, ...receivedSegs]
      : row2;
    return [
      { segs: truncateSegs(row1, width) },
      { segs: truncateSegs(row2Segs, width) },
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
    searchHint,
    hint('1–8', 'views'),
    hint('Tab', 'pane'),
    hint('q', 'quit'),
  ];
  const groupWidth = (group: TuiSeg[][]): number => {
    const segs = join(group);
    return segs.reduce((n, s) => n + displayWidth(s.text), 0);
  };
  while (compactGroups.length > 1 && groupWidth(compactGroups) + receivedW + 1 > width) {
    // Keep `q quit` (invariant: quit stays discoverable); remove the
    // lowest-priority hint first (Mission is a wordmark chip, so it gives
    // way before `q`). Whole groups drop before any mid-group slice, so a
    // visible hint is never cut in half and the received counter survives.
    compactGroups.splice(0, 1);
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

/** Main-area rows for the active guide view (DESIGN §08 views 1–8; R-I06).
 * Pure row-builders over the existing model state: Overview reuses the
 * needs-you/architect feed + NEXT ACTION, Tasks reuses the task table,
 * Review uses the diff seam, and absent data reads '--', never fabricated. */
export function mainViewRows(state: TuiModelState, width: number, budget: number, nowMs: number): TuiRow[] {
  const b = Math.max(1, budget);
  const out: TuiRow[] = [];
  // R-N11 (D-5): the main pane title carries the focus mark (accent+bold)
  // whenever the main pane is the focused one, at every width.
  const mainFocused = state.mcFocus !== 'tasks';
  const title = (text: string): void => { out.push({ segs: truncateSegs([{ text, tone: mainFocused ? 'accent' : 'label', bold: true }], width) }); };
  const line = (segs: TuiSeg[]): void => { out.push({ segs: truncateSegs(segs, width) }); };
  const dim = (text: string): void => line([{ text, tone: 'dim' }]);
  if (state.view === 'overview') {
    title('Overview — architect session');
    // Shared overview KPIs, verbatim from the server payload (task 4.1);
    // absent on older controllers (404 derived fixtures) — no derivation.
    // Two short lines so every value survives at narrow widths.
    const ov = state.overview;
    if (ov !== null) {
      const age = ov.reviewQueue === null
        ? 'oldest review —'
        : ov.reviewQueue.oldestAgeMs === null
          ? `oldest review — (${ov.reviewQueue.count} waiting)`
          : `oldest review ${durationText(ov.reviewQueue.oldestAgeMs)} (${ov.reviewQueue.count} waiting)`;
      const firstPass = ov.firstPassRate === null
        ? 'first-pass —'
        : `first-pass ${ov.firstPassRate.passed}/${ov.firstPassRate.decided}`;
      const utilisation = ov.workerUtilisation === null
        ? 'workers —'
        : `workers ${ov.workerUtilisation.active}${ov.workerUtilisation.capacity === null ? ' (cap —)' : `/${ov.workerUtilisation.capacity}`}`;
      const quota = ov.freeQuotaHeadroom === null || ov.freeQuotaHeadroom.length === 0
        ? 'free quota —'
        : `free quota ${ov.freeQuotaHeadroom.map((r) => (r.remaining === null ? `${sanitize(r.accountId)} —` : `${sanitize(r.accountId)} ${r.remaining}${r.unit ? ` ${sanitize(r.unit)}` : ''}`)).join(' · ')}`;
      const integrations = ov.integrations === null
        ? 'integrated today —'
        : `integrated today ${ov.integrations.today === null ? '—' : ov.integrations.today}`;
      dim(`${age} · ${firstPass} · ${utilisation}`);
      dim(`${quota} · ${integrations}`);
    }
    const feed = needsYouTasks(filteredTasks(state));
    if (feed.length === 0) dim('No tasks need you');
    for (const t of feed) line([{ text: `[task ${sanitize(t.id)}] ${taskNextAction(t.status)}`, tone: 'plain' }]);
    // CORRECTION 1 item 6: the selected task's worker log wins; events fold.
    const recent = logPaneLines(state, Math.max(0, b - out.length - 3));
    if (recent.length === 0) dim('(no events yet)');
    else for (const l of recent) line([{ text: l.text, tone: logTone(l) }]);
    // R-I05: the selected task's conversation (notes/progress) rides below
    // the feed so steer feedback stays visible (detail overlay keeps it too).
    const selId = state.selectedTaskId ?? feed[0]?.id ?? state.tasks[0]?.id;
    if (selId !== undefined) {
      for (const r of conversationRowsFor(state, selId, width, Math.max(0, b - out.length - 2))) { if (out.length >= b - 1) break; out.push(r); }
    }
    line([{ text: 'NEXT ACTION ', tone: 'label', bold: true }, { text: nextActionLine(state), tone: 'accent', bold: true }]);
    return out.slice(0, b);
  }
  if (state.view === 'tasks') {
    title('Tasks');
    dim(boardSummaryLine(state));
    const groups = groupedTasks(state);
    if (groups.length === 0) dim('(no tasks)');
    for (const g of groups) {
      if (out.length >= b) break;
      line([{ text: `${g.label} (${g.tasks.length})`, tone: 'name', bold: true }]);
      for (const t of g.tasks) {
        if (out.length >= b) break;
        line([{ text: taskBoardRow(t, t.id === state.selectedTaskId, nowMs, width), tone: 'plain' }]);
      }
    }
    return out.slice(0, b);
  }
  if (state.view === 'agents') {
    title('Agents');
    const all = filteredAgents(state);
    const sel = state.selectedAgentId;
    const rowFor = (a: TuiAgentRow): void => {
      for (const f of agentFields(a, a.taskId === sel, nowMs)) line([{ text: f, tone: 'plain' }]);
    };
    if (all.length === 0) dim(AGENTS_EMPTY_LINE);
    else {
      const running = all.filter((a) => a.state === 'running');
      const standby = all.filter((a) => a.state !== 'running');
      if (running.length > 0) { line([{ text: `Running (${running.length})`, tone: 'name', bold: true }]); for (const a of running) rowFor(a); }
      if (!state.treeCollapsed['standby'] && standby.length > 0) { line([{ text: `Standby (${standby.length})`, tone: 'name', bold: true }]); for (const a of standby) rowFor(a); }
      if (!state.treeCollapsed['archived']) line([{ text: `Archived (${all.filter((a) => a.state !== 'running').length})`, tone: 'name', bold: true }]);
    }
    return out.slice(0, b);
  }
  if (state.view === 'providers') {
    title('Providers');
    if (state.providers.length === 0) dim(state.dashboardUnavailable ? 'dashboard-unavailable (fixtures)' : '-- no reading yet');
    for (const p of state.providers) {
      const extra = p as TuiProviderRow & { resetAt?: string | null; source?: string | null; verifiedAt?: string | null };
      const reset = extra.resetAt ? new Date(extra.resetAt) : null;
      const resetLocal = reset ? reset.toLocaleString([], { hour12: false }) : '--';
      const resetUtc = reset ? reset.toISOString().replace('T', ' ').slice(0, 19) + 'Z' : '--';
      const age = extra.verifiedAt ? relativeAgeLabel(Date.parse(extra.verifiedAt), nowMs) : '--';
      line([{ text: `${sanitize(p.id)} ${providerStatusText(p.healthy)} · Reset ${resetLocal} / ${resetUtc} UTC · source ${sanitize(extra.source ?? '--')} · verified ${age}`, tone: 'plain' }]);
    }
    return out.slice(0, b);
  }
  if (state.view === 'review') {
    title('Review');
    const awaiting = filteredTasks(state).filter((t) => t.status === 'awaiting-review');
    if (awaiting.length === 0) dim('Nothing awaiting review');
    for (const t of awaiting) line([{ text: `${statusAscii(t.status)} ${sanitize(t.id)} ${sanitize(t.title ?? t.objective ?? '')} — ${taskNextAction(t.status)}`, tone: 'plain' }]);
    const diff = state.reviewDiff;
    if (diff !== null && diff.files.length > 0) {
      const file = diff.files[Math.min(state.reviewFileIndex, diff.files.length - 1)] as TuiReviewFileDiff;
      line([{ text: `diff ${sanitize(diff.taskId)}: ${sanitize(file.path)} (file ${state.reviewFileIndex + 1}/${diff.files.length})`, tone: 'name', bold: true }]);
      const hunks = file.hunks;
      const cur = Math.min(state.reviewHunkIndex, Math.max(0, hunks.length - 1));
      line([{ text: `hunk ${hunks.length === 0 ? 0 : cur + 1}/${hunks.length} — n/p hunk · ]/[ file`, tone: 'dim' }]);
      const hunkLines = hunks[cur] ?? [];
      for (const hl of hunkLines) { if (out.length >= b - 1) break; line([{ text: sanitize(hl), tone: hl.startsWith('+') ? 'done' : hl.startsWith('-') ? 'failed' : 'plain' }]); }
    } else if (awaiting.length > 0) {
      // R-N11 (D-7): a clear reason when no diff is recorded — never a
      // bare placeholder that looks like a broken seam.
      dim(state.reviewDiff !== null ? 'no diff recorded for this task' : 'diff unavailable — no diff recorded for this task');
    }
    return out.slice(0, b);
  }
  if (state.view === 'activity') {
    title('Activity');
    // CORRECTION 1 item 6: worker-log lines preferred, events as fallback.
    const win = logPaneLines(state, Math.max(0, b - 1));
    if (win.length === 0) dim('(no events yet)');
    else for (const l of win) line([{ text: l.text, tone: logTone(l) }]);
    // R-I05: conversation of the selected task (visible in Activity too).
    const selId = state.selectedTaskId ?? state.tasks[0]?.id;
    if (selId !== undefined) {
      for (const r of conversationRowsFor(state, selId, width, Math.max(0, b - out.length))) { if (out.length >= b) break; out.push(r); }
    }
    return out.slice(0, b);
  }
  if (state.view === 'setup') {
    title('Setup');
    if (state.setupReport === null) dim('No setup run yet — run the setup walk from the palette');
    else for (const r of state.setupReport) { if (out.length >= b) break; line([{ text: r, tone: 'plain' }]); }
    return out.slice(0, b);
  }
  title('Settings');
  if (state.settings !== null) {
    line([{ text: `config ${sanitize(state.settings.configPath)}`, tone: 'plain' }]);
    line([{ text: `data ${sanitize(state.settings.dataPath)}`, tone: 'plain' }]);
  } else {
    dim('config --');
    dim('data --');
  }
  line([{ text: `theme ${state.theme}`, tone: 'plain' }]);
  dim('read-only — change values with the devweft config command');
  return out.slice(0, b);
}

/** Narrow/medium view bar (R-I06): . */
/** Short view-bar labels so all eight entries fit 80 cols (R-I06 review). */
export const TUI_VIEW_SHORT_LABELS: Record<TuiViewId, string> = {
  overview: 'Ovw',
  tasks: 'Tsk',
  agents: 'Agt',
  providers: 'Prv',
  review: 'Rev',
  activity: 'Act',
  setup: 'Set',
  settings: 'Cfg',
};

export function viewBarRow(state: TuiModelState): TuiRow {
  const segs: TuiSeg[] = [];
  TUI_VIEW_ORDER.forEach((v, i) => {
    if (i > 0) segs.push({ text: '  ', tone: 'label' });
    const active = v === state.view;
    segs.push({ text: active ? `[${i + 1} ${TUI_VIEW_SHORT_LABELS[v]}]` : `${i + 1} ${TUI_VIEW_SHORT_LABELS[v]}`, tone: active ? 'accent' : 'dim', bold: active });
  });
  return { segs };
}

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
  const layout = layoutColumnsFor(width, state.view, state.focusMode, state.treeOverlayOpen);
  const mode = layout.mode;
  const isWide = mode === 'wide';
  const ascii = TUI_ASCII;
  const divider = ascii ? '|' : '│';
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
  if (state.searchOpen) {
    overlay.push(`search: ${state.searchText || '(type to search tasks, specs, files, agents, providers)'}`);
    if (state.searchState === 'loading') overlay.push('Searching…');
    else if (state.searchState === 'error') overlay.push('Search unavailable.');
    else if (state.searchState === 'idle') {
      const flat = searchFlatRows(state);
      let flatIndex = -1;
      for (const g of state.searchGroups) {
        overlay.push(`${g.kind} (${g.total})${g.truncated === true ? ' (more matches not shown)' : ''}`);
        if (g.status === 501) {
          overlay.push(`  ${g.detail ?? `${g.kind} search unavailable`}`);
          continue;
        }
        if (g.rows.length === 0) {
          overlay.push('  (no results)');
          continue;
        }
        for (const row of g.rows) {
          flatIndex += 1;
          const mark = flatIndex === state.searchIndex ? '▸' : ' ';
          overlay.push(`${mark} ${row.label}${row.detail !== '' ? ` — ${row.detail}` : ''}`);
        }
      }
      if (flat.length === 0 && state.searchGroups.length > 0) overlay.push('(no matches)');
    }
  }
  if (state.detailOpen) {
    const task = state.tasks.find((t) => t.id === state.detailTaskId);
    overlay.push('detail:');
    for (const l of detailTimeline(task, state.lines)) overlay.push(l);
  }
  if (state.confirming) {
    const item = state.confirming;
    const action = item.command === 'integrate'
      ? `Integrate ${item.taskId} into ai/integration`
      : item.command === 'review'
        ? `Review ${item.taskId}: ${item.verdict ?? 'pass'}`
        : `Approve ${item.taskId}`;
    overlay.push(`${action}: branch ${item.branch ?? '(none)'}, status ${item.status}, actor ${item.actor}`);
    overlay.push(item.command === 'review'
      ? 'Press y to confirm, Esc to cancel · p pass · f fail'
      : 'Press y to confirm, Esc to cancel');
  } else if (state.lifecycleConfirm) {
    const lc = state.lifecycleConfirm;
    overlay.push(`${lc.label} ${lc.taskId}: ${lc.confirmText}`);
    overlay.push('Press y to confirm, Esc to cancel');
  } else if (state.approvalMessage !== null) overlay.push(state.approvalMessage);
  if (state.pasted !== null) overlay.push(state.pasted);
  // R-N11 (D-9): project picker overlay (switch-project).
  if (state.projectPickerOpen && state.projectChoices !== null && state.projectChoices.length > 0) {
    overlay.push('switch project:');
    state.projectChoices.forEach((id, i) => {
      overlay.push(`${i === state.projectPickerIndex ? '▸' : ' '} ${sanitize(id)}${id === state.projectId ? ' (current)' : ''}`);
    });
  }

  // Fixed frame chrome (R-I06): header + footer rows; the view bar sits
  // above the body outside wide layout (the wide tree carries VIEWS).
  const footer = footerRows(state, mode, width);
  const fixedRows = 1 + (isWide ? 0 : 1) + footer.length;
  const overlayBudget = Math.max(1, height - fixedRows);
  const overlayShown = overlay.slice(-Math.min(overlay.length, Math.max(0, overlayBudget - 1)));
  const paneBudget = Math.max(1, height - fixedRows - overlayShown.length);

  const out: TuiRow[] = [];
  out.push(headerRow(state, width, nowMs));
  if (!isWide) out.push({ segs: truncateSegs(viewBarRow(state).segs, width) });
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
  const joinCols = (colsIn: ReadonlyArray<{ rows: readonly TuiRow[]; w: number }>): TuiRow[] => {
    const n = Math.max(...colsIn.map((c) => c.rows.length));
    const outRows: TuiRow[] = [];
    for (let i = 0; i < n; i += 1) {
      const segs: TuiSeg[] = [];
      colsIn.forEach((c, ci) => {
        if (ci > 0) segs.push({ text: divider, tone: 'dim' });
        const cells = truncateSegs((c.rows[i] ?? emptyRow).segs, c.w);
        segs.push(...cells);
        const used = cells.reduce((acc, x) => acc + displayWidth(x.text), 0);
        if (used < c.w) segs.push({ text: ' '.repeat(c.w - used), tone: 'idle' });
      });
      outRows.push({ segs });
    }
    return outRows;
  };

  const bodyBudget = Math.max(1, paneBudget - awayTaken);
  // The view bar shows outside wide layout, so the tree shows its VIEWS
  // list only at wide (R-I06 review correction 3).
  const tree = padSegRows(treeGroupRows(state, layout.treeW, nowMs, { showViews: isWide }), bodyBudget);
  const main = padSegRows(mainViewRows(state, layout.mainW, bodyBudget, nowMs), bodyBudget);
  const inspector = padSegRows(inspectorRows(state, layout.inspectorW, nowMs), bodyBudget);
  if (layout.treeVisible && layout.inspectorVisible) {
    out.push(...joinCols([{ rows: tree, w: layout.treeW }, { rows: main, w: layout.mainW }, { rows: inspector, w: layout.inspectorW }]));
  } else if (layout.treeVisible && layout.dividers > 0) {
    out.push(...joinCols([{ rows: tree, w: layout.treeW }, { rows: main, w: layout.mainW }]));
  } else if (layout.treeVisible) {
    // Very narrow overlay at full width: the tree replaces the body.
    out.push(...tree);
  } else {
    out.push(...main);
  }
  out.push(...footer);
  // Guarantee: never taller than the terminal, never wider than cols.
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
    'q / Ctrl-C  quit (exits the UI only; workers keep running)',
    'Tab / Shift-Tab  cycle panes (tree · main · inspector)',
    '1 / 2 / 3 / 4 / 5 / 6 / 7 / 8  views: Overview · Tasks · Agents · Providers · Review · Activity · Setup · Settings',
    '↑↓ / j k  move-or-scroll (board moves selection; Log/Events scroll)',
    'h / l  collapse / expand the selected tree group (Workers · Waiting · Archived)',
    'PageUp / PageDown  scroll',
    'Enter  task detail (timeline · diff · evidence · raw JSON)',
    'T  tree overlay below 80 cols (toggle; Esc closes)',
    ': / Ctrl-K  command palette (approve · integrate · review · retry · pause · switch project · filter · setup)',
    'PageUp/PageDown in a list pane turn the server page (indicator shows the true total)',
    'r  in the Review view: review the selected task (two-step confirm); elsewhere: open Review',
    'n/p hunk · ]/[ file  move inside the Review diff',
    '?  this help (press ? again or Esc to close)',
    't  cycle theme (dark · light · high-contrast)',
    '/  global search (server: tasks · specs · files · agents · providers); Esc closes',
    'f  filter the current list (board/agents subset; inside a review confirmation: verdict fail)',
    'a  approve (scoped, two-step confirm)',
    'i  integrate into ai/integration (two-step confirm)',
    'r  review (two-step confirm)',
    'R  retry · p  pause/resume',
    'c cancel (two-step confirm) · h hold/release hold · x request changes (note required)',
    'l  expand the selected tree group',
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
