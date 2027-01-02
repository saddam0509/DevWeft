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
import { learningPathLines, learningPathOverlayLines } from './learning-paths.ts';
import { packStorageLines, type TuiPackStorageInput } from './packs.ts';
export type { TuiPackStorageInput } from './packs.ts';
import type { LearningPathCatalogue } from '../learning/index.ts';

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
  /** Latest block reason; `checks-failed` offers resume in place of release-hold. */
  blockedReason?: string | undefined;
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
  /** OpenSpec change the task belongs to (`change_name`, R-U03b); absent reads as no change, never guessed. */
  changeName?: string | null | undefined;
  /** tasks.md line id (`spec_item_id`, R-U03b); absent reads omitted. */
  specItemId?: string | null | undefined;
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
  /** Quota window reset (ISO); only a quota/paused provider shows it (round 2 item 7). */
  resetAt?: string | null;
  /** T08: registered and enabled/disabled (from the registry); absent ⇒ not in the registry reading. */
  enabled?: boolean;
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
  /** Swap MB and memory pressure (memory-pressure-gate); absent on older samplers. */
  swapUsedMb?: number | null;
  swapTotalMb?: number | null;
  pressure?: 'normal' | 'elevated' | 'high' | 'unknown';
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
  tone: 'accent' | 'wordmark' | 'key' | 'done' | 'running' | 'failed' | 'review' | 'idle' | 'label' | 'name' | 'dim' | 'warn' | 'plain' | 'ready' | 'cyan' | 'surface' | 'border' | 'secondary';
  bold?: boolean;
  /** Optional background role (round 2 item 3): the active view tab paints
   * the mockup's raised `#18243B` field. The renderer projects `bg` through
   * the palette; absent = the theme canvas shows through. */
  bg?: 'raised' | 'surface';
  /** SGR underline (round 4 item 2): the active view tab takes the
   * mockup's `.tab.on` underline; the renderer projects it through Ink
   * under the same `!noColor` gate as colour. */
  underline?: boolean;
}

/**
 * Mission Control colour tokens (tui-mission-control-v2 D3; owner-approved
 * mockup `docs/brand/tui-mockup-2026-12-15/mission-control.html` `:root`,
 * identical to brand-guide `--dw-*` tokens). Truecolor is the exact hex;
 * 256-colour and 16-colour columns are the pinned nearest-ANSI mappings the
 * spec's tests assert. Unknown quota/status renders `— · unknown`, never a
 * fabricated percent, and every state keeps a glyph + word (never colour
 * alone).
 */
export const TUI_COLOR_TOKENS = {
  canvas: '#090E1C',
  surface: '#111A2C',
  raised: '#18243B',
  border: '#2A3852',
  text: '#F1F5FF',
  muted: '#8597B5',
  secondary: '#A9B7D0',
  running: '#60A5FA',
  review: '#C4B5FD',
  ready: '#67E8F9',
  cyan: '#22D3EE',
  focus: '#67E8F9',
  waiting: '#FBBF24',
  verified: '#34D399',
  failed: '#FDA4AF',
  violet: '#8B5CF6',
} as const;

export type TuiColorToken = keyof typeof TUI_COLOR_TOKENS;

export type TuiColorDepth = 'truecolor' | '256' | '16' | 'none';

/** Nearest xterm-256 cell per mockup token (D3 pinned table). Cells are
 * the 256-colour (0–255) cube/gray indices; the renderer paints
 * `ansi256(n)` when the terminal advertises only 256 colours. */
export const TUI_COLOR_256: Record<TuiColorToken, number> = {
  canvas: 233,
  surface: 234,
  raised: 237,
  border: 238,
  text: 255,
  secondary: 145,
  muted: 103,
  running: 75,
  review: 183,
  ready: 81,
  cyan: 45,
  focus: 81,
  waiting: 221,
  verified: 78,
  failed: 210,
  violet: 135,
};

/** Base+bright ANSI SGR code per mockup token (D3 pinned table: 16-colour
 * terminals; 90–97 are the bright variants). */
export const TUI_COLOR_16: Record<TuiColorToken, number> = {
  canvas: 40,
  surface: 40,
  raised: 40,
  border: 40,
  text: 97,
  secondary: 37,
  muted: 90,
  running: 94,
  review: 95,
  ready: 96,
  cyan: 96,
  focus: 96,
  waiting: 93,
  verified: 92,
  failed: 91,
  violet: 35,
};

/** Colour depth from the environment (D3): `NO_COLOR` (any value, per the
 * no-color.org spec) forces `none`; `COLORTERM=truecolor|24bit` advertises
 * truecolor, as does Windows Terminal (`WT_SESSION`); otherwise `TERM` names the 256/16 capability. A TERM that
 * mentions `256` is 256-colour; anything else usable is 16-colour. */
export function colorDepthFromEnv(env: Record<string, string | undefined>): TuiColorDepth {
  if (env.NO_COLOR !== undefined) return 'none';
  const colorTerm = (env.COLORTERM ?? '').toLowerCase();
  if (colorTerm === 'truecolor' || colorTerm === '24bit' || colorTerm === 'yes') return 'truecolor';
  // Windows Terminal renders 24-bit colour but sets WT_SESSION, not COLORTERM.
  if (env.WT_SESSION) return 'truecolor';
  if ((env.TERM ?? '').includes('256')) return '256';
  return '16';
}

/**
 * The colour value a renderer should paint for one token at one depth:
 * truecolor hex, `ansi256(n)`, the 16-colour SGR code's Ink name, or
 * `undefined` under NO_COLOR (zero colour sequences — living rule).
 */
export function tuiColorFor(token: TuiColorToken, depth: TuiColorDepth): string | undefined {
  if (depth === 'none') return undefined;
  if (depth === 'truecolor') return TUI_COLOR_TOKENS[token];
  if (depth === '256') return `ansi256(${TUI_COLOR_256[token]})`;
  return String(TUI_COLOR_16[token]);
}

/** Footer mode-line depth word (D3/spec scenario): `truecolor`, `256-colour`,
 * `16-colour`, or `no-colour` under NO_COLOR. */
export function colorDepthLabel(depth: TuiColorDepth): string {
  switch (depth) {
    case 'truecolor': return 'truecolor';
    case '256': return '256-colour';
    case '16': return '16-colour';
    case 'none': return 'no-colour';
  }
}

/**
 * Brand motion tokens (D4; brand-guide §05): hover/selection 120 ms, tab
 * switch 180 ms, panel 240 ms, reveal 320 ms. Ink has no CSS transitions:
 * state changes render immediately and any transition runs at most the
 * token duration via the bounded frame scheduler (then rests — no timers
 * when idle). Reduced motion (env/config/state) zeroes every duration.
 */
export const TUI_MOTION_MS = {
  hover: 120,
  tab: 180,
  panel: 240,
  reveal: 320,
} as const;

export type TuiMotionKind = keyof typeof TUI_MOTION_MS;

/** Effective duration for one transition kind: 0 under reduced motion. */
export function motionDurationMs(kind: TuiMotionKind, reducedMotion: boolean): number {
  return reducedMotion ? 0 : TUI_MOTION_MS[kind];
}

/**
 * Reduced-motion detection (D4): `DEVWEFT_TUI_REDUCED_MOTION=1`, a dumb
 * terminal, or config `tui.reducedMotion: true`. The literal env values
 * `1`/`true` opt in and `0`/`false` opt out (an explicit env `0` wins over
 * config `true`); anything else falls through to config. cli/tui.ts
 * passes the config value through.
 */
export function reducedMotionFromEnv(
  env: Record<string, string | undefined>,
  configTuiReducedMotion?: boolean | undefined,
): boolean {
  const flag = env.DEVWEFT_TUI_REDUCED_MOTION;
  if (flag === '1' || flag === 'true') return true;
  if (flag === '0' || flag === 'false') return false;
  if (env.TERM === 'dumb') return true;
  return configTuiReducedMotion === true;
}

/**
 * Redraw coalescing bound (D4): at most one frame per 50 ms under burst
 * (the spec scenario's bound; the ≤4 fps R-I06 seam is superseded by this
 * tighter token — the app coalesces SSE batches within it and the buffer
 * stays bounded at the existing 30-line pane window).
 */
export const TUI_FRAME_MS = 50;

/** History staleness threshold (D5/Q3): a gap with no event for at least
 * this long renders idle/unknown, never invented work. */
export const TUI_HISTORY_STALE_MS = 15 * 60_000;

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
 * Mission-control views 1–7 (tui-mission-control-v2 D6; owner-approved
 * mockup tabs). Specs=6, Files=7. Activity/Setup/Settings leave the number
 * row: Setup stays reachable via the palette or `--setup`, Settings via
 * the palette (the RENAMED requirement in the change's tui-keymap spec).
 */
export type TuiViewId = 'overview' | 'tasks' | 'agents' | 'providers' | 'review' | 'specs' | 'files';

/** View ids in key order (keys 1–7). */
export const TUI_VIEW_ORDER: readonly TuiViewId[] = ['overview', 'tasks', 'agents', 'providers', 'review', 'specs', 'files'];

/** Display labels for views 1–7 (tree VIEWS list and the tab bar). */
export const TUI_VIEW_LABELS: Record<TuiViewId, string> = {
  overview: 'Overview',
  tasks: 'Tasks',
  agents: 'Agents',
  providers: 'Providers',
  review: 'Review',
  specs: 'Specs',
  files: 'Files',
};

/**
 * Views removed from the number row by D6, still addressable by id through
 * the palette (`:` setup/settings) and the existing `setupReport`/`settings`
 * state. They are not in `TUI_VIEW_ORDER`, so no digit key reaches them.
 */
export type TuiLegacyViewId = 'activity' | 'setup' | 'settings';

/**
 * The server-computed overview (D7/D1; R-U04b `project-files-and-overview`):
 * `GET /v1/dashboard`'s `overview` field, consumed verbatim — never derived
 * client-side. This is THE overview shape for the KPI strip: header tab
 * counts sit beside it in state as `taskCounts` (the same per-status totals
 * the Web UI counts from; the server keeps them out of `overview`).
 * Unknown/absent members read `—` with their label (honest absence rule).
 */
export interface TuiOverview {
  reviewQueue: { count: number; oldestAgeMs: number | null } | null;
  firstPassRate: { passed: number; decided: number } | null;
  workerUtilisation: { active: number; capacity: number | null } | null;
  freeQuotaHeadroom: Array<{ accountId: string; remaining: number | null; unit: string | null }> | null;
  integrations: { today: number | null; trend: Array<{ day: string; count: number }> } | null;
}

/** Alias kept for the dashboard-row shape (project-files-and-overview). */
export type TuiOverviewReading = TuiOverview;

/** One project-file row for the Files view (R-U04b `project-files`):
 * mirrors `GET /v1/projects/:id/files` entries verbatim. */
export interface TuiFileRow {
  path: string;
  kind: 'file' | 'dir';
  sizeBytes: number | null;
  gitStatus: 'clean' | 'modified' | 'staged' | 'untracked' | 'conflicted' | null;
  touchedBy: ReadonlyArray<{ taskId: string; change: string | null; at: number }>;
}

/** One file-preview reading (R-U04b `project-files-preview`), verbatim. */
export type TuiFilePreview =
  | { kind: 'text'; content: string; truncated: boolean }
  | { kind: 'binary'; truncated: boolean }
  | { kind: 'secret'; truncated: boolean };

/** One OpenSpec change row for the left pane (D1/D7): name + progress bar +
 * `a/b` + archive-ready tick. Progress is server/store data (task ticks
 * per change); absent until the R-U03 search seam lands — the pane then
 * shows the honest empty state, never invented progress. */
export interface TuiChangeRow {
  name: string;
  done: number;
  total: number;
  archiveReady?: boolean | undefined;
  /** Archived changes are listed but disabled (UF-14 picker): no new
   * tasks land there. Sources that predate the field omit it (active). */
  archived?: boolean | undefined;
}

/** One global-search result row (D7; R-U01b merged): server groups from
 * `GET /v1/search` — tasks/specs/files/agents/providers with real rows,
 * totals, and honest 501/unavailable kinds (never fabricated rows). The
 * `title`/`meta` aliases stay accepted so older MC2 fixtures keep
 * compiling (the overlay normalises them to label/detail below). */
export interface TuiSearchRow {
  id: string;
  label: string;
  detail: string;
  path?: string;
  title?: string | null | undefined;
  meta?: string | null | undefined;
}

/** One global-search group (501 ⇒ empty rows + `detail`).
 *  `truncated` marks a true match count beyond the returned rows;
 *  `unavailable: 'local-only'` marks the files group withheld from a
 *  remote principal; `unavailable: true` + `notice` is the MC2-era
 *  unwired-kind shape kept accepted by the overlay. */
export interface TuiSearchGroup {
  kind: 'tasks' | 'specs' | 'files' | 'agents' | 'providers';
  rows: readonly TuiSearchRow[];
  total: number;
  status: 200 | 501;
  detail?: string;
  truncated?: boolean;
  unavailable?: 'local-only' | boolean;
  notice?: string | undefined;
}

/** Worker-state history state word (D5): the mockup legend states. */
export type TuiHistoryState = 'running' | 'review' | 'waiting' | 'verified' | 'failed' | 'idle' | 'leader';

/** One history segment: a state span `[startMs, endMs)` for one actor,
 * with the source event ids that produced it (drill-down, D5). */
export interface TuiHistorySegment {
  state: TuiHistoryState;
  startMs: number;
  endMs: number;
  eventIds: readonly number[];
}

/** One worker/architect history row: actor label, segments in order, and
 * the latest state word (right column). Gaps ≥ the staleness threshold
 * render idle/unknown (`?` word where required). */
export interface TuiHistoryRow {
  actor: string;
  segments: readonly TuiHistorySegment[];
  latest: TuiHistoryState;
}

/** History drill-down selection (D5): focused actor + segment index whose
 * source events list below the timeline; Esc steps back. */
export interface TuiHistoryFocus {
  actor: string;
  segmentIndex: number;
}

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
  | 'mark-ready' | 'hold-draft' | 'edit' | 'delete';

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
  | { type: 'project-pick-cancel' }
  // learning-paths task 5.2 (R-P02ae): Learn mission overlay
  // open/move/choose/cancel (palette `learn`). Same split as the
  // companions picker: the renderer owns the loopback fetch; the model
  // owns the selection, the sanitised reading and the verb table.
  | { type: 'learn-mission-open' }
  | { type: 'learn-mission-move'; delta: number }
  | { type: 'learn-mission-choose' }
  | { type: 'learn-mission-verb'; key: string }
  | { type: 'learn-mission-focus' }
  | { type: 'learn-mission-cancel' }
  // design-companions task 4.2 (R-P01k): companions picker
  // open/move/choose/cancel (palette `companions`). Same split as the
  // project picker: the renderer owns the catalogue/probe fetch; the
  // model owns the selection and the sanitised rows.
  | { type: 'companion-pick-open' }
  | { type: 'companion-pick-move'; delta: number }
  | { type: 'companion-pick-choose' }
  | { type: 'companion-pick-cancel' }
  | { type: 'packs-cancel' }
  | { type: 'recovery-cancel' }
  | { type: 'info-panel-close' }
  | { type: 'architecture-cancel' }
  | { type: 'open-project-cancel' }
  | { type: 'idea-cancel' }
  | { type: 'packs-profile-move'; delta: number }
  | { type: 'packs-profile-apply' }
  // tui-mission-control-v2 (D6): `/` global search, `f` filter, `n`
  // new-task change picker, Enter focus/steer step-back, and the
  // 120–159 right-pane / ≥160 tree `T` toggle.
  | { type: 'search-open'; open: boolean }
  | { type: 'search-set'; text: string }
  | { type: 'new-task-open' }
  | { type: 'new-task-close' }
  | { type: 'enter-focus' }
  | { type: 'step-back' }
  | { type: 'right-pane-toggle' }
  // tui-mission-control-v2 (D5): worker-history drill-down. ↑/↓ in the
  // focused centre pane (Overview) walk segments; Enter focuses/drills
  // the selected segment; `H` toggles the text data-table equivalent.
  | { type: 'history-move'; delta: number }
  | { type: 'history-drill' }
  | { type: 'history-table-toggle' }
  // R-U04b Files view (tab 7): ↑/↓ walk the file list, Enter previews,
  // `o` opens the selected file in the editor (POST files/open).
  | { type: 'files-move'; delta: number }
  | { type: 'files-preview' }
  | { type: 'files-open' };

export type PaletteActionName =
  | 'approve'
  | 'integrate'
  | 'review'
  | 'retry'
  | 'pause'
  | 'switch-project'
  | 'filter'
  | 'search'
  | 'setup'
  | 'settings'
  | 'learn'
  | 'companions'
  | 'packs'
  | 'recovery'
  | 'architect'
  | 'open-project'
  | 'idea'
  | 'quit';

/** Server `taskCounts`: per-status totals the KPI strip derives its
 * Running/Review/Waiting/Failed tiles from verbatim (R-U04b keeps them
 * beside `overview`, never inside it). */
export type TuiTaskCounts = Readonly<Record<string, number>>;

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
 * (tui-mission-control-v2 D6; the mockup footer). Every key named here
 * maps to a real action in `tuiActionForKey`; `h`/`l` are not scroll keys. */
export const TUI_HELP_LINE =
  'Enter focus/steer · Esc back · Tab panes · Shift-Tab back · 1–7 views · / search · f filter · : commands · Ctrl-K palette · n new task · r review · a approve · i integrate · R retry · p pause/resume · c cancel · h hold · l expand · x request changes · ↑/k ↓/j move · PageUp/PageDown page/scroll · T tree/right pane · H history table · t theme · ? help · q quit · Ctrl-C quit';

/** The keys that quit, switch panes, scroll, approve and refresh
 * (tui-mission-control-v2 D6). `f` is the filter (the old focus-toggle is
 * gone — focus is Enter); `/` is global search; `n` is new-task outside
 * the Review view (Review keeps `n`/`p` diff navigation). */
export const TUI_KEYS = {
  quit: ['q'],
  ctrlQuit: ['ctrl-c'],
  detail: ['return'],
  review: ['r'],
  retry: ['R'],
  pause: ['p'],
  cancel: ['c'],
  hold: ['h'],
  expandGroup: ['l'],
  requestChanges: ['x'],
  newTask: ['n'],
  filter: ['f'],
  search: ['/'],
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
  views: ['1', '2', '3', '4', '5', '6', '7'],
  help: ['?'],
  historyTable: ['H'],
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
  /** tui-mission-control-v2 D2 breakpoints: `wide` ≥160 (full mockup),
   * `medium` 120–159 (right pane behind the `T` toggle), `standard`
   * 100–119, `narrow` <100. The legacy pane ids map onto the mockup's
   * three regions: tasks=left tree, detail=centre session, events=
   * right inspector (Tab reaches it), log=centre log. */
  mode: 'wide' | 'medium' | 'standard' | 'narrow';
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
  mode: 'wide' | 'medium' | 'standard' | 'narrow';
  treeW: number;
  mainW: number;
  inspectorW: number;
  treeVisible: boolean;
  inspectorVisible: boolean;
  dividers: number;
  /** Panes the pane switcher names at this width (D2): `tree`, `session`,
   * `inspector` — shown below 120 cols; empty at ≥160 (all visible). */
  switcherPanes: readonly string[];
  /** The single visible pane at 100–119/<100 (D2). */
  activePane: 'tree' | 'session' | 'inspector';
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

/**
 * Pure column allocation (tui-mission-control-v2 D1/D2): computed only
 * from the terminal width, whether the session pane is Enter-focused
 * (`focusMode` — legacy argument name; the Enter rule replaced the `f`
 * focus-toggle), the 120–159 right-pane toggle, and the narrow tree
 * overlay flag, so every width is unit-testable without a PTY.
 *
 * - ≥160: full mockup — tree + centre + inspector (300px/1fr/330px scaled).
 * - 120–159: right pane hidden behind the `T` toggle (overlay/collapsed
 *   column); KPI tiles keep 7; tab counts stay.
 * - 100–119 and <100: exactly one pane + pane switcher (`tree · session ·
 *   inspector`); Enter focuses (fills the body), Esc/`T` steps back.
 * Dividers between visible columns are single `│` columns. The
 * `overviewPresent` argument is accepted for call-site symmetry (the
 * column split does not depend on it) and reserved for D7 tuning.
 */
export function layoutColumnsFor(
  cols: number,
  _view: TuiViewId,
  focusMode: boolean,
  treeOverlayOpen = false,
  rightPaneOpen = false,
  activePane: 'tree' | 'session' | 'inspector' = 'session',
): TuiGuideLayout {
  const width = Math.max(1, cols | 0);
  if (width >= 160) {
    // Review B/E/I: at 160 the framed inner widths (pane − 2) must admit
    // the mockup tree row (`● id state title age`) and the inspector cpu
    // `· load 3.40` note WHOLE — 32-col tree / 33-col inspector dropped
    // both mid-row, so the wide minima rise to the bounded maxima here.
    const treeW = clampInt(width * 0.23, 32, 36);
    const inspectorW = clampInt(width * 0.22, 32, 38);
    const mainW = Math.max(20, width - treeW - inspectorW - 2);
    return { mode: 'wide', treeW, mainW, inspectorW, treeVisible: true, inspectorVisible: true, dividers: 2, switcherPanes: [], activePane: 'session' };
  }
  if (width >= 120) {
    const treeW = clampInt(width * 0.26, 30, 36);
    if (!rightPaneOpen) {
      return { mode: 'medium', treeW, mainW: Math.max(1, width - treeW - 1), inspectorW: 0, treeVisible: true, inspectorVisible: false, dividers: 1, switcherPanes: ['inspector'], activePane: 'session' };
    }
    const inspectorW = clampInt(width * 0.24, 30, 36);
    const mainW = Math.max(20, width - treeW - inspectorW - 2);
    return { mode: 'medium', treeW, mainW, inspectorW, treeVisible: true, inspectorVisible: true, dividers: 2, switcherPanes: ['inspector'], activePane: 'inspector' };
  }
  // 100–119 (standard) and <100 (narrow): one pane + switcher. Enter-focus
  // (`focusMode`) or an open tree overlay shows the tree; otherwise the
  // session/inspector named by the switcher fills the width.
  const mode: TuiGuideLayout['mode'] = width >= 100 ? 'standard' : 'narrow';
  const switcherPanes: readonly string[] = ['tree', 'session', 'inspector'];
  if (treeOverlayOpen) {
    if (width < 45) {
      return { mode, treeW: width, mainW: width, inspectorW: 0, treeVisible: true, inspectorVisible: false, dividers: 0, switcherPanes, activePane: 'tree' };
    }
    const treeW = clampInt(width * 0.45, 24, 40);
    return { mode, treeW, mainW: Math.max(1, width - treeW - 1), inspectorW: 0, treeVisible: true, inspectorVisible: false, dividers: 1, switcherPanes, activePane: 'tree' };
  }
  if (activePane === 'tree') {
    return { mode, treeW: width, mainW: 0, inspectorW: 0, treeVisible: true, inspectorVisible: false, dividers: 0, switcherPanes, activePane: 'tree' };
  }
  if (activePane === 'inspector') {
    return { mode, treeW: 0, mainW: 0, inspectorW: width, treeVisible: false, inspectorVisible: true, dividers: 0, switcherPanes, activePane: 'inspector' };
  }
  return { mode, treeW: 0, mainW: width, inspectorW: 0, treeVisible: false, inspectorVisible: false, dividers: 0, switcherPanes, activePane: 'session' };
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
}, focus: TuiPaneId, confirming: boolean, mc?: { paletteOpen?: boolean | undefined; filtering?: boolean | undefined; helpOpen?: boolean | undefined; detailOpen?: boolean | undefined; layout?: TuiMcLayout | undefined; mcFocus?: TuiMcPaneId | undefined; view?: TuiViewId | undefined; treeOverlayOpen?: boolean | undefined; reviewEligible?: boolean | undefined; selectedStatus?: string | undefined; selectedBlockedReason?: string | undefined; confirmingReview?: boolean | undefined; projectPickerOpen?: boolean | undefined; companionsOpen?: boolean | undefined; learnMissionOpen?: boolean | undefined; packsOpen?: boolean | undefined; recoveryOpen?: boolean | undefined; architectureOpen?: boolean | undefined; openProjectOpen?: boolean | undefined; ideaOpen?: boolean | undefined; searchOpen?: boolean | undefined; searching?: boolean | undefined; newTaskOpen?: boolean | undefined; mcCols?: number | undefined; taskFocused?: boolean | undefined; historyFocused?: boolean | undefined; infoPanelOpen?: boolean | undefined }): TuiAction {
  if (key.escape === true) {
    // T09: the Setup/Settings panel opens from the palette — deepest overlay.
    if (mc?.infoPanelOpen) return { type: 'info-panel-close' };
    // learning-paths task 5.2 (R-P02ae): the Learn mission overlay
    // closes first (it opens from the palette, so it is the deepest).
    if (mc?.learnMissionOpen) return { type: 'learn-mission-cancel' };
    // design-companions task 4.2: the companions picker closes first
    // (it opens from the palette, so it is the deepest overlay).
    if (mc?.companionsOpen) return { type: 'companion-pick-cancel' };
    if (mc?.recoveryOpen) return { type: 'recovery-cancel' };
    if (mc?.architectureOpen) return { type: 'architecture-cancel' };
    if (mc?.openProjectOpen) return { type: 'open-project-cancel' };
    if (mc?.ideaOpen) return { type: 'idea-cancel' };
    if (mc?.packsOpen) return { type: 'packs-cancel' };
    // R-N11 (D-9): the project picker closes before anything else.
    if (mc?.projectPickerOpen) return { type: 'project-pick-cancel' };
    if (mc?.paletteOpen) return { type: 'palette', open: false };
    // tui-mission-control-v2 (D6): Esc steps back one level — close the
    // new-task picker, then global search, then the tree overlay, then
    // session focus (the steer composer closes in the renderer, which
    // owns it, before this mapper sees the key).
    if (mc?.newTaskOpen) return { type: 'new-task-close' };
    if (mc?.searching) return { type: 'search-open', open: false };
    // D5: Esc steps back out of the history drill-down before unfocusing.
    if (mc?.historyFocused) return { type: 'step-back' };
    // R-N11 (D-2): Esc inside Help/detail closes that overlay through
    // an explicit action (the renderer used to guess from `none`).
    if (mc?.helpOpen || mc?.detailOpen) {
      if (mc.helpOpen) return { type: 'help-close' };
      return { type: 'detail-close' };
    }
    if (mc?.searchOpen) return { type: 'search-open', open: false };
    if (mc?.filtering) return { type: 'filter-open', open: false };
    if (mc?.treeOverlayOpen) return { type: 'step-back' };
    if (mc?.taskFocused) return { type: 'step-back' };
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
  if (mc?.learnMissionOpen) {
    if (input === 'r') return { type: 'learn-mission-choose' };
    if (key.tab === true) return { type: 'learn-mission-focus' };
    if (key.upArrow === true) return { type: 'learn-mission-move', delta: -1 };
    if (key.downArrow === true) return { type: 'learn-mission-move', delta: 1 };
    if (key.return === true) return { type: 'learn-mission-choose' };
    if (input === 's' || input === 'v' || input === 'b' || input === 'c' || input === 'o') return { type: 'learn-mission-verb', key: input };
    return { type: 'none' };
  }
  if (mc?.companionsOpen) {
    if (key.upArrow === true) return { type: 'companion-pick-move', delta: -1 };
    if (key.downArrow === true) return { type: 'companion-pick-move', delta: 1 };
    if (key.return === true) return { type: 'companion-pick-choose' };
    return { type: 'none' };
  }
  if (mc?.recoveryOpen) return { type: 'none' };
  // T09/T10: `q` closes the Setup/Settings panel (like Help) rather than
  // vanishing; the next `q` quits.
  if (mc?.infoPanelOpen) return input === 'q' ? { type: 'info-panel-close' } : { type: 'none' };
  if (mc?.architectureOpen) return { type: 'none' };
  if (mc?.openProjectOpen) return { type: 'none' };
  if (mc?.ideaOpen) return { type: 'none' };
  if (mc?.packsOpen) {
    if (key.upArrow === true) return { type: 'packs-profile-move', delta: -1 };
    if (key.downArrow === true) return { type: 'packs-profile-move', delta: 1 };
    if (key.return === true) return { type: 'packs-profile-apply' };
    return { type: 'none' };
  }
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
  // tui-mission-control-v2 (D6 modal inertness): inside the picker,
  // filtering, or global search the app keys stay inert — the renderer
  // owns those keyboards; the pure mapper keeps the same contract for
  // every caller. The picker never re-opens from `n`, search swallows
  // its own letters (`q` must not quit), and the filter treats `f` as
  // text rather than re-arming itself.
  if (mc?.newTaskOpen) return { type: 'none' };
  if (mc?.searching) {
    if (key.return === true) return { type: 'search-open', open: false };
    return { type: 'search-set', text: input ?? '' };
  }
  if (mc?.filtering) {
    if (key.return === true) return { type: 'none' };
    return { type: 'filter-set', text: input ?? '' };
  }
  if (input === 'q' || (key.ctrl === true && input === 'c')) return { type: 'quit' };
  // tui-mission-control-v2 (D6): `f` filters the current list (the old
  // focus-mode toggle is gone — pane focus is Enter). Inside a review
  // confirmation `f` keeps its verdict-fail meaning (handled by the
  // confirming branch above); in the palette/filter/help/detail overlays
  // it stays plain input (covered by the modal branches).
  if (input === 'f' && !mc?.helpOpen && !mc?.detailOpen && !mc?.filtering && !mc?.searching) {
    return { type: 'filter-open', open: true };
  }
  if (input === ':' && !mc?.filtering) return { type: 'palette', open: true };
  if (key.ctrl === true && input === 'k') return { type: 'palette', open: true };
  // D6: `/` opens GLOBAL search (server groups from GET /v1/search); the
  // list filter moved to `f`. Inside search the keystroke is query text.
  if (input === '/' && !mc?.searching && !mc?.filtering) return { type: 'search-open', open: true };
  // Question mark opens help; pressing it again (or Esc) closes it (R-I06):
  // help is an overlay, so its own toggle key must be able to dismiss it.
  if (input === '?' && !mc?.filtering && !mc?.searching) return { type: 'help-open', open: !mc?.helpOpen };
  if (input === 't') return { type: 'theme-cycle' };
  // tui-mission-control-v2 (D6/D2): `T` toggles the tree overlay below 100
  // and the right pane at 120–159; at ≥160 the tree is already visible and
  // nothing toggles (the renderer shows the one-line status). The mapper
  // knows the width only through `mcCols`; default (legacy) is tree.
  if (input === TUI_TREE_OVERLAY_KEY && !mc?.helpOpen && !mc?.detailOpen && !mc?.filtering && !mc?.searching) {
    const cols = mc?.mcCols;
    if (cols !== undefined && cols >= 120 && cols < 160) return { type: 'right-pane-toggle' };
    return { type: 'tree-toggle' };
  }
  // tui-mission-control-v2 (D6): views 1–7 Overview…Files. Setup/Settings
  // stay reachable via the palette/`--setup`, never a digit. Inside
  // overlays/text input digits stay plain text; callers without a layout
  // keep the legacy 1–2 pane jumps (3/4 are Tab-cycle fallbacks below).
  if (/^[1-7]$/.test(input) && !mc?.helpOpen && !mc?.detailOpen && !mc?.filtering && !mc?.searching) {
    const view = TUI_VIEW_ORDER[Number(input) - 1] as TuiViewId;
    if (mc?.layout) return { type: 'view-switch', view };
    if (input === '1' || input === '2') return { type: 'focus', pane: 'tasks' };
    return { type: 'none' };
  }
  if (input === '8' && !mc?.helpOpen && !mc?.detailOpen && !mc?.filtering && !mc?.searching) return { type: 'none' };
  // CORRECTION 1 item 7 (legacy callers without a layout): Tab-cycle panes.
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
  // D5: in the focused centre pane (Overview) ↑/↓ walk history segments.
  const centreHistory = (mc?.mcFocus ?? mcFocusOf(focus)) === 'detail' && mc?.view === 'overview' && !mc?.helpOpen && !mc?.detailOpen && !mc?.filtering;
  // R-U04b Files view: ↑/↓/j/k walk the file list while Files is focused.
  const filesHere = mc?.view === 'files' && !mc?.helpOpen && !mc?.detailOpen && !mc?.filtering;
  if (key.upArrow === true || input === 'k') {
    if (mc?.helpOpen || mc?.detailOpen) return { type: 'none' };
    if (filesHere) return { type: 'files-move', delta: -1 };
    if (centreHistory) return { type: 'history-move', delta: -1 };
    return (mc?.mcFocus ?? mcFocusOf(focus)) === 'tasks'
      ? { type: 'select-move', delta: -1 }
      : { type: 'scroll', delta: -1 };
  }
  if (key.downArrow === true || input === 'j') {
    if (mc?.helpOpen || mc?.detailOpen) return { type: 'none' };
    if (filesHere) return { type: 'files-move', delta: 1 };
    if (centreHistory) return { type: 'history-move', delta: 1 };
    return (mc?.mcFocus ?? mcFocusOf(focus)) === 'tasks'
      ? { type: 'select-move', delta: 1 }
      : { type: 'scroll', delta: 1 };
  }
  // R-U04b Files view: Enter previews the selected file; `o` opens it in
  // the editor (the renderer owns both fetches through the files seam).
  if (key.return === true && filesHere) return { type: 'files-preview' };
  if (input === 'o' && filesHere) return { type: 'files-open' };
  // D5: `H` toggles the history text data-table (same key family as the
  // tree's `T`; `h`/`l` keep their tree/hold meanings).
  if (input === 'H' && mc?.view === 'overview' && !mc?.helpOpen && !mc?.detailOpen && !mc?.filtering && !mc?.searching) {
    return { type: 'history-table-toggle' };
  }
  // h/l collapse/expand the tree group of the selected item (§08; R-I06):
  // in navigation mode they are real actions, never inert-and-documented.
  // R-N08: on the tasks board `h` arms hold/release-hold when the selected
  // task offers it (status-contextual; DESIGN §08 key conflicts checked);
  // `l` always expands, and agents/tree contexts keep the group meaning.
  if ((input === 'h' || input === 'l') && !mc?.helpOpen && !mc?.detailOpen && !mc?.filtering) {
    if (input === 'h' && mc?.view !== 'agents'
      && (mc?.mcFocus ?? mcFocusOf(focus)) === 'tasks'
      && (mc?.selectedStatus === 'ready' || (mc?.selectedStatus === 'blocked' && mc.selectedBlockedReason !== 'checks-failed'))) {
      return { type: 'lifecycle-request', action: mc.selectedStatus === 'ready' ? 'hold' : 'release-hold' };
    }
    const collapsed = input === 'h';
    if (mc?.view === 'agents') return { type: 'tree-group', group: collapsed ? 'standby' : 'archived', collapsed };
    // Round 2 item 4: the tree expand key expands the SELECTED task's group
    // (Waiting opens the waiting lane, Archived its lane) — not only Workers.
    if (input === 'l') {
      const sel = mc?.selectedStatus;
      if (sel !== undefined && sel !== null && sel !== '') {
        if (sel === 'integrated' || sel === 'approved-merge' || sel === 'done' || sel === 'cancelled') return { type: 'tree-group', group: 'archived', collapsed: false };
        if (sel !== 'running' && sel !== 'leased' && sel !== 'checkpointed') return { type: 'tree-group', group: 'waiting', collapsed: false };
      }
    }
    return { type: 'tree-group', group: 'workers', collapsed };
  }
  // tui-mission-control-v2 (D6 single Enter rule): Enter focuses the
  // selected pane/item (first press); Enter again on a focused task opens
  // the steer composer (the renderer owns the composer); Esc steps back.
  // Gate on the mission-control focus (falling back to the legacy pane):
  // the two can diverge because `focusMcPane` maps every non-tasks tab to
  // legacy `events`. The legacy `select` action is kept for the detail
  // drill-down at <100 (below), where Enter opens detail full-screen.
  if (key.return === true && (mc?.mcFocus ?? mcFocusOf(focus)) === 'tasks') {
    const cols = mc?.mcCols;
    if (cols !== undefined && cols < 100) return { type: 'select', delta: 0 };
    return { type: 'enter-focus' };
  }
  // D5: Enter in the focused centre pane (Overview) drills into the
  // history segment (first press focuses it via history-move/Enter here,
  // second keeps the source-events list open). Task focus/steer above
  // keeps its single-Enter-rule meaning on the tasks pane.
  if (key.return === true && centreHistory) return { type: 'history-drill' };
  // Server paging (web-ui-consistency 5.1, R-U01b): PageUp/PageDown on the
  // tasks pane turn the server page; elsewhere they scroll the pane
  // (events) — gated on the MC focus with the legacy pane as fallback.
  if (key.pageUp === true || key.pageDown === true) {
    const delta = key.pageUp === true ? -1 : 1;
    if ((mc?.mcFocus ?? mcFocusOf(focus)) === 'tasks') return { type: 'page-turn', delta };
    return { type: 'scroll', delta: delta * 10 };
  }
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
    if (boardTasks && (selectedStatus === 'checkpointed' || (selectedStatus === 'blocked' && mc?.selectedBlockedReason === 'checks-failed'))) return { type: 'lifecycle-request', action: 'resume' };
    if (boardTasks && (selectedStatus === 'leased' || selectedStatus === 'running')) {
      return { type: 'lifecycle-request', action: 'pause' };
    }
    return { type: 'pause-request' };
  }
  // tui-mission-control-v2 (D6): `n` opens the new-task flow with the
  // R-U03 change picker (existing change or new stub); Esc cancels sending
  // nothing. Steering moved to the second Enter on a focused task, so `n`
  // never steers here (the Review branch above keeps its diff meaning).
  if (input === 'n') return { type: 'new-task-open' };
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
    case 'search': return { kind: 'local', label: 'Search (global)' };
    case 'setup': return { kind: 'local', label: 'Setup wizard' };
    case 'settings': return { kind: 'local', label: 'Settings' };
    case 'learn': return { kind: 'local', label: 'Learn missions' };
    case 'companions': return { kind: 'local', label: 'Design companions' };
    case 'packs': return { kind: 'local', label: 'Packs & install profiles' };
    case 'recovery': return { kind: 'local', label: 'Store recovery' };
    case 'architect': return { kind: 'local', label: 'Architect plan' };
    case 'open-project': return { kind: 'local', label: 'Open project' };
    case 'idea': return { kind: 'local', label: 'Idea & Spec chat' };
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
    case 'task-command': {
      // The reviewer's comment travels in `reason`: show it, so a sent-back task says why (ACT-10).
      const command = str('command');
      const reason = str('reason');
      const verb = command === 'request-changes' ? 'changes requested' : command.replace(/-/g, ' ') || 'command';
      return `${'◆'}${who} ${verb}${reason && reason !== command ? `: ${reason}` : ''}`;
    }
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
    case 'queue-blocker': {
      // Why the scheduler skipped the task, in words (draft held, missing fields, waiting on tasks).
      const cls = str('classification');
      const list = (key: string): string[] => (Array.isArray(payload[key]) ? (payload[key] as unknown[]) : [])
        .map((d) => (typeof d === 'string' ? d : d !== null && typeof d === 'object' && typeof (d as { id?: unknown }).id === 'string' ? `${(d as { id: string }).id} (${String((d as { status?: unknown }).status ?? '?')})` : ''))
        .filter((d) => d !== '').map(sanitize);
      const why = cls === 'missing-decomposition' ? `needs ${list('missingFields').map((f) => f.replace(/([A-Z])/g, ' $1').toLowerCase()).join(', ') || 'more detail'}`
        : cls === 'unresolved-dependencies' ? `waits for ${list('dependencies').join(', ') || 'other tasks'}`
        : str('action') || str('reason') || cls || 'blocked';
      return `!${who} not scheduled · ${why}`;
    }
    case 'task-created':
      return `+${who} created${str('title') ? ` · ${str('title')}` : ''}`;
    case 'spec-linked':
      return `◆${who} linked to spec ${str('changeName') || '?'}${str('specItemId') ? ` · ${str('specItemId')}` : ''}`;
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
    default: {
      const words = PLAIN_EVENT_WORDS[kind];
      if (words !== undefined) return `${'·'}${who} ${words}`;
      return `${'·'}${who} ${sanitize(kind)}`;
    }
  }
}

/** Wording for lifecycle events that carry no detail worth showing (the Activity feed reads as sentences). */
const PLAIN_EVENT_WORDS: Readonly<Record<string, string>> = {
  'knowledge.synced': 'knowledge index refreshed',
  'listing-failed': 'could not list the worker CLI\'s models',
  'previous-work-merged': 'started from the previous attempt\'s work',
  'previous-work-merge-skipped': 'could not carry the previous attempt\'s work; started fresh',
  'dependency-merge-skipped': 'could not merge a reviewed dependency; started without it',
  'session-created': 'agent session started',
  'session-killed': 'agent session stopped',
  'session-revived': 'agent session revived',
  'checkout-pruned': 'task checkout cleaned up',
  'queue-reconciled': 'queue reconciled',
  'operator-note': 'note saved for the agent',
  'review-recorded': 'review verdict recorded',
  'review-queued': 'queued for review',
  'attempt-interrupted': 'agent run interrupted',
  'quality-warning': 'quality warning',
  'project-registered': 'project registered',
  'operator-note-delivered': 'note delivered to the agent',
  'completed-without-report': 'agent finished without a report',
  'worker-needs-input': 'agent needs your input',
  'provider-created': 'provider added',
  'provider-enabled': 'provider enabled',
  'provider-disabled': 'provider disabled',
  'provider-deleted': 'provider removed',
  'spec-synced': 'spec synced',
  'integration-merged': 'ai/integration merged into the target branch',
};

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


/** Idea & Spec chat rows for the TUI overlay (ai-requirements-chat-and-spec-pipeline). */
export interface TuiIdeationSession {
  id: string;
  title: string;
  model: string;
  adapter: string;
}

export interface TuiIdeationMessage {
  role: string;
  content: string;
}

/** One browsable folder row from GET /v1/fs/browse (project-open-and-workspace-resume). */
export interface TuiBrowseEntry {
  name: string;
  path: string;
  hasGit: boolean;
  hasOpenSpec: boolean;
  hasPackageJson: boolean;
  hasDocs: boolean;
  suggestedId: string | null;
  defaultBranch: string | null;
  alreadyRegistered: boolean;
}

export interface TuiBrowseResult {
  path: string | null;
  parent: string | null;
  roots: ReadonlyArray<{ label: string; path: string }>;
  entries: readonly TuiBrowseEntry[];
  truncated: boolean;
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
  /** Global-search overlay visible (`/` — server search, 4.3/R-U01b). */
  searchOpen: boolean;
  /** Highlighted search row index (flat across groups). */
  searchIndex: number;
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
  /** Focus Chat Mode: active while the user is in the chat pane (R-I05 chat surface). */
  chatMode: boolean;
  /** Task whose conversation is shown in chat mode; null = none selected. */
  chatTaskId: string | null;
  /** Text being typed into the chat input field, bounded at 2000 chars. */
  chatInput: string;
  /** Conversation scroll offset from the tail (0 = newest entries). */
  chatScroll: number;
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
  overview: TuiOverview | null;
  /** Server per-status task totals (R-U04b `taskCounts` beside the
   * overview); `null` on the 404 fixture path (KPI strip reads `—`). */
  taskCounts: TuiTaskCounts | null;
  /** Project files for the Files view (R-U04b); `null` = unwired seam,
   * `[]` = loaded-but-empty, a notice string = the server refused. */
  files: readonly TuiFileRow[] | null;
  filesNotice: string | null;
  filesCursor: string | null;
  filesTruncated: boolean;
  /** Selected Files row index (↑/↓/j/k while Files is focused). */
  filesIndex: number;
  /** Preview for the selected file; null = nothing opened yet. */
  filePreview: TuiFilePreview | null;
  filePreviewPath: string | null;
  filePreviewNotice: string | null;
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
  /** Active guide view (views 1–7; tui-mission-control-v2 D6). */
  view: TuiViewId;
  /** OpenSpec change rows for the left pane (R-U03 seam); null = unwired. */
  changes: readonly TuiChangeRow[] | null;
  /** Global search overlay open (`/`; mirrors `searchOpen` for MC2
   * callers); query + server groups below. */
  searching: boolean;
  searchText: string;
  /** Loaded global-search groups (server rows, inert text); null =
   * unwired/never searched (the labelled-unavailable shape). */
  searchGroups: readonly TuiSearchGroup[] | null;
  /** New-task change picker open (`n`); the R-U03 seam lists changes. */
  newTaskOpen: boolean;
  newTaskIndex: number;
  /** New-task draft fields (R-U03b task 4.2, UF-14): typed into the `n`
   * picker overlay before the create is sent. `newTaskTitle` seeds the
   * task id (slug + 6-digit suffix) and the tasks.md line text;
   * `newTaskSpecItemId` optionally names the line (blank = server
   * allocates); `newTaskChangeRaw` is the free-text name typed for the
   * `+ new change` slot (created as a stub server-side). */
  newTaskTitle: string;
  newTaskSpecItemId: string;
  newTaskChangeRaw: string;
  /** Enter-focused task (single Enter rule): non-null while its session is
   * focused; a second Enter opens the steer composer. */
  focusedTaskId: string | null;
  /** 120–159 right-pane toggle (D2/Q2 `T`). */
  rightPaneOpen: boolean;
  /** Active pane at 100–119/<100 (D2 switcher); Tab cycles it. */
  activePane: 'tree' | 'session' | 'inspector';
  /** Colour depth for the footer mode line + renderer (D3). */
  colorDepth: TuiColorDepth;
  /** Worker state history focus (D5 drill-down); null = no focus. */
  historyFocus: TuiHistoryFocus | null;
  /** Text data-table equivalent of the history timeline (D5). */
  historyTableOpen: boolean;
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
  /** design-companions task 4.2 (R-P01k): catalogue rows the companions
   * picker lists (licence + probe status per companion). Empty until the
   * renderer seeds them from the catalogue/probe seam; the picker never
   * opens on an empty list. */
  companionRows: readonly TuiCompanionRow[];
  /** design-companions task 4.2: companions picker open + highlight. */
  companionsOpen: boolean;
  companionsIndex: number;
  /** learning-paths task 5.2 (R-P02ae): Learn mission overlay open +
   * highlight over the settled mission-progress snapshot. `null`
   * reading = the seam is unwired or nothing has loaded yet — the
   * overlay says so honestly and never fabricates progress. */
  learnMissionOpen: boolean;
  learnMissionIndex: number;
  /** Installed lesson/brief/glossary text (null until loaded). */
  learnContent: TuiLearnContent | null;
  learnReader: TuiLearnReader | null;
  learnMissionReading: TuiLearnMissionReading | null;
  /** learning-paths task 5.2: latest verify render + refused verb,
   * verbatim under the highlighted chapter (the web precedent). */
  learnMissionVerify: TuiLearnChapterVerify | null;
  learnMissionFailure: string | null;
  /** learn-verify-inputs: pending verify confirm/text input, or null. */
  learnMissionInput: TuiLearnMissionInput | null;
  /** learning-path-catalogue: Learn overlay focus, catalogue and the
   *  goal-only selection read from GET /v1/learning/paths + goal. */
  learnMissionFocus: 'chapters' | 'paths' | 'missions';
  /** learn-mission-picker: installed missions, the chosen one and the picker cursor. */
  learnCatalogue: readonly TuiLearnCatalogueEntry[];
  learnMissionId: string;
  learnMissionsIndex: number;
  /** Opened straight into Learn from the workspace (`tui --classic --learn`): workspace-style frame; Esc returns. */
  learnOnly: boolean;
  learnPaths: LearningPathCatalogue | null;
  learnPathsGoal: string | null;
  learnPathsIndex: number;
  /** R-Q05 TUI packs view: interactive overlay open flag, the fetched
   *  pack storage input (null until loaded) and an honest message. */
  packsOpen: boolean;
  packsInput: TuiPackStorageInput | null;
  packsMessage: string | null;
  /** Store recovery overlay: open flag, rendered lines (null until loaded)
   *  and an honest message. Read-only — restoring is a CLI action. */
  recoveryOpen: boolean;
  /** T09: palette Setup/Settings panel (null = closed); lines null while loading. */
  infoPanel: TuiInfoPanel | null;
  recoveryLines: string[] | null;
  recoveryMessage: string | null;
  /** Architect plan overlay: open flag, rendered lines (null until loaded)
   *  and an honest message. Read-only — the plan never starts work. */
  architectureOpen: boolean;
  architectureLines: string[] | null;
  architectureMessage: string | null;
  /** Open-project folder browser overlay (palette `open-project`). */
  openProjectOpen: boolean;
  openProjectPath: string | null;
  openProjectParent: string | null;
  openProjectRoots: ReadonlyArray<{ label: string; path: string }>;
  openProjectEntries: readonly TuiBrowseEntry[];
  openProjectIndex: number;
  openProjectMessage: string | null;
  /** Idea & Spec chat overlay (palette `idea`). */
  ideaOpen: boolean;
  ideaSessions: readonly TuiIdeationSession[] | null;
  ideaActiveId: string | null;
  ideaMessages: readonly TuiIdeationMessage[];
  ideaInput: string;
  ideaMessage: string | null;
  /** Index of the highlighted profile in the packs overlay (interactive
   *  apply/switch). */
  packsProfileIndex: number;
  learnPathsFailure: string | null;
  /** Update-check result (notices addendum): latest release info when an update is available. */
  updateInfo: { current: string; latest: string; url: string } | null;
}

/** One design-companion row for the palette picker (task 4.2, R-P01k):
 * catalogue identity + licence from the companions catalogue, probe
 * status from the read-only detectors. `status` is the spec vocabulary
 * (`found` / `not-found` / `unknown`); built-in companions read `found`
 * in the overlay as "built-in", needing no detection. */
export interface TuiCompanionRow {
  id: string;
  name: string;
  /** SPDX-style licence label from the catalogue, e.g. `Apache-2.0`. */
  licence: string;
  /** Honest catalogue label (`licence`, or `proprietary · may be paid`). */
  label: string;
  /** True only for the catalogue default (OpenDesign). */
  isDefault: boolean;
  /** Built-in (Mermaid): always available, no probe. */
  builtIn: boolean;
  /** Probe verdict; `unknown` when no probe ran or the probe failed. */
  status: 'found' | 'not-found' | 'unknown';
  /** Optional probe detail (evidence words, sanitised on seed). */
  detail?: string | undefined;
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
    chatMode: false,
    chatTaskId: null,
    chatInput: '',
    chatScroll: 0,
    taskLogLines: [],
    logTaskId: null,
    systemChanges: 0,
    systemCapacity: null,
    systemNote: null,
    machine: null,
    runs: null,
    overview: null,
    taskCounts: null,
    files: null,
    filesNotice: null,
    filesCursor: null,
    filesTruncated: false,
    filesIndex: 0,
    filePreview: null,
    filePreviewPath: null,
    filePreviewNotice: null,
    awayClock: null,
    awaySnapshot: null,
    awayLine: null,
    version: '0.1.7',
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
    companionRows: [],
    companionsOpen: false,
    companionsIndex: 0,
    learnMissionOpen: false,
    learnMissionIndex: 0,
    learnContent: null,
    learnReader: null,
    learnMissionReading: null,
    learnMissionVerify: null,
    learnMissionFailure: null,
    learnMissionInput: null,
    learnMissionFocus: 'chapters',
    learnCatalogue: TUI_MISSION_CATALOGUE,
    learnMissionId: FLAGSHIP_MISSION.id,
    learnMissionsIndex: 0,
    learnOnly: false,
    learnPaths: null,
    learnPathsGoal: null,
    learnPathsIndex: 0,
    learnPathsFailure: null,
    packsOpen: false,
    packsInput: null,
    packsMessage: null,
    packsProfileIndex: 0,
    recoveryOpen: false,
    infoPanel: null,
    recoveryLines: null,
    recoveryMessage: null,
    architectureOpen: false,
    architectureLines: null,
    architectureMessage: null,
    openProjectOpen: false,
    openProjectPath: null,
    openProjectParent: null,
    openProjectRoots: [],
    openProjectEntries: [],
    openProjectIndex: 0,
    openProjectMessage: null,
    ideaOpen: false,
    ideaSessions: null,
    ideaActiveId: null,
    ideaMessages: [],
    ideaInput: '',
    ideaMessage: null,
    changes: null,
    searching: false,
    newTaskOpen: false,
    newTaskIndex: 0,
    newTaskTitle: '',
    newTaskSpecItemId: '',
    newTaskChangeRaw: '',
    focusedTaskId: null,
    rightPaneOpen: false,
    activePane: 'session',
    colorDepth: 'truecolor',
    historyFocus: null,
    historyTableOpen: false,
    updateInfo: null,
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
    && a.blockedReason === b.blockedReason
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
  opts?: { attempt?: number; blockedReason?: string | undefined },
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
        opts?.blockedReason === 'checks-failed' ? { action: 'resume', label: 'Resume task' } : { action: 'release-hold', label: 'Release hold' },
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
  const entry = lifecycleActionsFor(task.status, scopes, { attempt: task.attempt, blockedReason: task.blockedReason }).find((a) => a.action === action);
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
  const entry = lifecycleActionsFor(task.status, scopes, { attempt: task.attempt, blockedReason: task.blockedReason })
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

/** Palette actions with stable labels (M9-06; D6 adds search/settings). */
export const PALETTE_ACTIONS: readonly PaletteActionName[] = [
  'approve', 'integrate', 'review', 'retry', 'pause', 'switch-project', 'open-project', 'idea', 'filter', 'search', 'setup', 'settings', 'learn', 'companions', 'packs', 'recovery', 'architect', 'quit',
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

/**
 * design-companions task 4.2 (R-P01k): seed the companion rows the
 * palette picker lists — catalogue licence/label per companion plus the
 * probe verdict. Rows are sanitised and bounded here (the frame paints
 * them verbatim); blank rows are dropped, an unrecognised status reads
 * `unknown` (never fabricated `found`), and the highlight clamps into
 * the new list.
 */
export function setCompanionRows(state: TuiModelState, rows: readonly TuiCompanionRow[]): TuiModelState {
  const cleaned: TuiCompanionRow[] = [];
  for (const row of rows.slice(0, 60)) {
    const name = sanitize(row.name).trim();
    if (name === '') continue;
    cleaned.push({
      id: sanitize(row.id).trim(),
      name,
      licence: sanitize(row.licence).trim(),
      label: sanitize(row.label).trim(),
      isDefault: row.isDefault === true,
      builtIn: row.builtIn === true,
      status: row.status === 'found' || row.status === 'not-found' ? row.status : 'unknown',
      ...(row.detail !== undefined ? { detail: sanitize(row.detail) } : {}),
    });
  }
  const idx = Math.min(Math.max(0, state.companionsIndex), Math.max(0, cleaned.length - 1));
  return { ...state, companionRows: cleaned, companionsIndex: idx };
}

/** Open the companions picker (task 4.2); a no-op until rows are seeded,
 * so the palette never opens a dead empty overlay. */
export function setCompanionsOpen(state: TuiModelState, open: boolean): TuiModelState {
  if (!open) return state.companionsOpen ? { ...state, companionsOpen: false } : state;
  if (state.companionRows.length === 0) return state;
  return { ...state, companionsOpen: true, companionsIndex: Math.min(Math.max(0, state.companionsIndex), state.companionRows.length - 1) };
}

/** Move the companions-picker highlight (task 4.2), clamped to the list. */
export function moveCompanionsPicker(state: TuiModelState, delta: number): TuiModelState {
  if (!state.companionsOpen) return state;
  const len = state.companionRows.length;
  if (len === 0) return state;
  const idx = Math.min(len - 1, Math.max(0, state.companionsIndex + delta));
  return idx === state.companionsIndex ? state : { ...state, companionsIndex: idx };
}

/** The companion row the picker currently highlights (task 4.2). */
export function companionsSelection(state: TuiModelState): TuiCompanionRow | null {
  if (!state.companionsOpen) return null;
  return state.companionRows[state.companionsIndex] ?? null;
}

/** Cancel the companions picker (task 4.2): nothing launches. */
export function cancelCompanionsPicker(state: TuiModelState): TuiModelState {
  return state.companionsOpen ? { ...state, companionsOpen: false } : state;
}

// ---------------------------------------------------------------------------
// Learn mission overlay (learning-paths task 5.2, R-P02ae; DW-026;
// ADR-020/041 amendment 1). The pure mirror of the Web Learn view-model
// (packages/web/src/learn-mission.ts, task 5.1): chapter states render
// verbatim from the server snapshot, unknown states stay unknown, and
// the interview/mentor/import seams have no route yet so they are named
// as not connected. The catalogue titles/checks below are display copy
// only (design D3); progress itself only ever comes from the snapshot
// the renderer fetches over the settled loopback routes.
// ---------------------------------------------------------------------------

/** One chapter's settled progress, as the progress route returns it. */
export interface TuiLearnChapterProgress {
  chapterId: string;
  /** Closed server set; kept a string so unknown values render verbatim. */
  state: string;
  evidence: string[];
  detail: string | null;
}

/** The `{snapshot}` body `GET .../progress` returns (task 1.4). */
export interface TuiLearnMissionSnapshot {
  enrolment: {
    projectId: string;
    missionId: string;
    missionVersion: string;
    completionPath: string;
    decisions: Record<string, string>;
  };
  chapters: TuiLearnChapterProgress[];
  nextChapterId: string | null;
}

/** One chapter of a catalogue entry (display copy from design D3). */
export interface TuiLearnCatalogueChapter {
  id: string;
  title: string;
  checks: string[];
}

/** One catalogue mission the Learn view lists. */
export interface TuiLearnCatalogueEntry {
  id: string;
  title: string;
  costLine: string;
  objectives: string[];
  chapters: TuiLearnCatalogueChapter[];
}

/** The flagship catalogue entry (spec scenario "Flagship listed first"). */
export const FLAGSHIP_MISSION: TuiLearnCatalogueEntry = {
  id: 'apartment-maintenance-001',
  title: 'A Better Place to Live',
  costLine: 'Synthetic data · Zero incremental cost · Local route, no account needed',
  objectives: [
    'Discover the maintenance problems in a simulated group chat',
    'Plan a role-based maintenance workflow with explicit exclusions',
    'Specify, design and build a local-first maintenance app',
    'Test roles, costs and failures, then prove a backup restore',
  ],
  chapters: [
    { id: 'problem-discovery', title: 'Problem discovery', checks: ['learner-confirms'] },
    { id: 'research', title: 'R&D', checks: ['learner-confirms'] },
    { id: 'product-planning', title: 'Product planning', checks: ['file-exists'] },
    { id: 'specification', title: 'Specification', checks: ['openspec-valid'] },
    { id: 'design', title: 'Design', checks: ['file-exists'] },
    { id: 'architecture-and-resources', title: 'Architecture and resources', checks: ['file-exists'] },
    { id: 'git-and-implementation', title: 'Git and implementation', checks: ['git-has-commit'] },
    { id: 'test-and-secure', title: 'Test and secure', checks: ['tests-pass'] },
    { id: 'run-or-deploy', title: 'Run or deploy', checks: ['file-exists'] },
    { id: 'operate', title: 'Operate', checks: ['learner-confirms'] },
  ],
};

/** The catalogue before the server's installed list arrives: the flagship (D3). */
export const TUI_MISSION_CATALOGUE: readonly TuiLearnCatalogueEntry[] = [FLAGSHIP_MISSION];

/** The chosen mission's catalogue entry. */
export function activeLearnMission(state: TuiModelState): TuiLearnCatalogueEntry {
  return state.learnCatalogue.find((e) => e.id === state.learnMissionId) ?? FLAGSHIP_MISSION;
}

/** Narrow `GET /v1/learning/missions` to catalogue entries; flagship first, never empty. */
export function learnCatalogueFrom(value: unknown): TuiLearnCatalogueEntry[] {
  const raw = (value as { missions?: unknown } | null)?.missions;
  const text = (v: unknown): string => sanitize(typeof v === 'string' ? v : '').slice(0, 200);
  const list = (v: unknown): Record<string, unknown>[] => (Array.isArray(v) ? v.filter((x): x is Record<string, unknown> => typeof x === 'object' && x !== null) : []);
  const found = list(raw)
    .map((m) => ({
      id: text(m.id),
      title: text(m.title),
      costLine: FLAGSHIP_MISSION.costLine,
      objectives: (Array.isArray(m.objectives) ? m.objectives : []).map(text),
      chapters: list(m.chapters).map((c) => ({ id: text(c.id), title: text(c.title), checks: (Array.isArray(c.checks) ? c.checks : []).map(text) })),
    }))
    .filter((m) => m.id !== '' && m.id !== FLAGSHIP_MISSION.id);
  return [FLAGSHIP_MISSION, ...found];
}

export function setLearnCatalogue(state: TuiModelState, catalogue: readonly TuiLearnCatalogueEntry[]): TuiModelState {
  return { ...state, learnCatalogue: catalogue, learnMissionsIndex: Math.min(state.learnMissionsIndex, catalogue.length - 1) };
}

/** One picker row: an installed mission, or a bundled path still to install. */
export type TuiLearnPickerRow =
  | { kind: 'mission'; id: string; title: string }
  | { kind: 'install'; pathId: string; title: string };

export function learnPickerRows(state: TuiModelState): TuiLearnPickerRow[] {
  return [
    ...state.learnCatalogue.map((e): TuiLearnPickerRow => ({ kind: 'mission', id: e.id, title: e.title })),
    ...(state.learnPaths?.paths ?? [])
      .filter((p) => p.availability !== 'installed')
      .map((p): TuiLearnPickerRow => ({ kind: 'install', pathId: p.pathId, title: p.title })),
  ];
}

/** `g`: open or close the mission picker, cursor on the chosen mission. */
export function toggleLearnMissionPicker(state: TuiModelState): TuiModelState {
  if (!state.learnMissionOpen) return state;
  if (state.learnMissionFocus === 'missions') return { ...state, learnMissionFocus: 'chapters' };
  const at = state.learnCatalogue.findIndex((e) => e.id === state.learnMissionId);
  return { ...state, learnMissionFocus: 'missions', learnMissionsIndex: Math.max(0, at) };
}

export function moveLearnPickerSelection(state: TuiModelState, delta: number): TuiModelState {
  const idx = Math.min(learnPickerRows(state).length - 1, Math.max(0, state.learnMissionsIndex + delta));
  return idx === state.learnMissionsIndex ? state : { ...state, learnMissionsIndex: idx };
}

/** Switch missions: everything read for the previous one is dropped. */
export function chooseLearnMission(state: TuiModelState, missionId: string): TuiModelState {
  if (missionId === state.learnMissionId) return { ...state, learnMissionFocus: 'chapters' };
  return {
    ...state, learnMissionId: missionId, learnMissionFocus: 'chapters', learnMissionReading: null, learnMissionIndex: 0,
    learnContent: null, learnMissionVerify: null, learnMissionInput: null, learnReader: null, learnMissionFailure: null,
  };
}

/** Chapter verbs the settled routes accept, per state (progress.ts). */
export type TuiLearnChapterAction = 'start' | 'verify' | 'block' | 'complete' | 'reopen';

const LEARN_CHAPTER_ACTIONS: Record<string, readonly TuiLearnChapterAction[]> = {
  'not-started': ['start'],
  blocked: ['start'],
  'in-progress': ['verify', 'block'],
  'needs-revision': ['start'],
  verified: ['complete', 'reopen'],
  completed: ['reopen'],
};

/** The verbs offered for one chapter state; the server re-checks every
 * transition and its refusal renders verbatim (the web precedent). */
export function chapterActionsFor(state: string): TuiLearnChapterAction[] {
  return [...(LEARN_CHAPTER_ACTIONS[state] ?? [])];
}

/** Letter keys of the chapter verbs; Enter/r read the lesson (learn-chapter-content). */
const LEARN_VERB_KEYS: Partial<Record<TuiLearnChapterAction, string>> = { start: 's', verify: 'v', block: 'b', complete: 'c', reopen: 'o' };

/** The verb a letter key sends for the highlighted chapter, only when that state offers it. */
export function learnMissionVerbForKey(state: TuiModelState, input: string): TuiLearnChapterAction | null {
  const chapter = learnMissionChapterSelection(state);
  if (chapter === null) return null;
  return chapterActionsFor(chapter.state).find((v) => LEARN_VERB_KEYS[v] === input) ?? null;
}

/** Why a chapter verb key did nothing: the chapter's state does not offer it (ACT-34). Null for a key that is no verb. */
export function learnVerbRefusal(state: TuiModelState, input: string): string | null {
  const chapter = learnMissionChapterSelection(state);
  const verb = (Object.keys(LEARN_VERB_KEYS) as TuiLearnChapterAction[]).find((v) => LEARN_VERB_KEYS[v] === input);
  if (chapter === null || verb === undefined) return null;
  const offered = chapterActionsFor(chapter.state).filter((v) => LEARN_VERB_KEYS[v] !== undefined).map((v) => `${LEARN_VERB_KEYS[v]} ${v}`);
  const label = chapter.state.replace(/-/g, ' ');
  return `${verb} is not available for a chapter that is ${label}${offered.length > 0 ? ` — try ${offered.join(' · ')}` : ''}.`;
}

/** "Enter read · v verify · b block" — every verb names its letter key. */
export function learnChapterKeyHint(verbs: readonly TuiLearnChapterAction[]): string {
  return ['Enter read', ...verbs.filter((v) => LEARN_VERB_KEYS[v] !== undefined).map((v) => `${LEARN_VERB_KEYS[v]} ${v}`)].join(' · ');
}

/** Lesson, brief and glossary text of the installed pack (`GET .../content`). */
export interface TuiLearnContent {
  chapters: Array<{ id: string; title: string; markdown: string; evidence: string[] }>;
  briefs: Array<{ id: string; title: string; markdown: string }>;
  glossary: string | null;
}

export type TuiLearnReaderTab = 'lesson' | 'briefs' | 'glossary';
const READER_TABS: readonly TuiLearnReaderTab[] = ['lesson', 'briefs', 'glossary'];

/** The open lesson reader: which tab, which brief, how far scrolled. */
export interface TuiLearnReader {
  tab: TuiLearnReaderTab;
  brief: number;
  scroll: number;
}

export function openLearnReader(state: TuiModelState, tab: TuiLearnReaderTab = 'lesson'): TuiModelState {
  if (learnMissionChapterSelection(state) === null) return state;
  return { ...state, learnReader: { tab, brief: 0, scroll: 0 }, learnMissionFailure: null };
}

export function closeLearnReader(state: TuiModelState): TuiModelState {
  return state.learnReader === null ? state : { ...state, learnReader: null };
}

export function cycleLearnReaderTab(state: TuiModelState): TuiModelState {
  const r = state.learnReader;
  if (r === null) return state;
  return { ...state, learnReader: { ...r, tab: READER_TABS[(READER_TABS.indexOf(r.tab) + 1) % READER_TABS.length]!, scroll: 0 } };
}

export function moveLearnReaderBrief(state: TuiModelState, delta: number): TuiModelState {
  const r = state.learnReader;
  const count = state.learnContent?.briefs.length ?? 0;
  if (r === null || r.tab !== 'briefs' || count === 0) return state;
  return { ...state, learnReader: { ...r, brief: (r.brief + delta + count) % count, scroll: 0 } };
}

/** Scroll the reader, clamped to the wrapped text for this width and page height. */
export function scrollLearnReader(state: TuiModelState, delta: number, width: number, page: number): TuiModelState {
  const r = state.learnReader;
  if (r === null) return state;
  const max = Math.max(0, learnReaderRows(state, width).length - Math.max(1, page));
  const scroll = Math.min(max, Math.max(0, r.scroll + delta));
  return scroll === r.scroll ? state : { ...state, learnReader: { ...r, scroll } };
}

function wrapWords(text: string, width: number): string[] {
  const out: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    const next = line === '' ? word : `${line} ${word}`;
    if (displayWidth(next) <= width) {
      line = next;
      continue;
    }
    if (line !== '') out.push(line);
    line = word;
    while (displayWidth(line) > width) {
      let head = '';
      for (const ch of line) {
        if (displayWidth(head + ch) > width) break;
        head += ch;
      }
      if (head === '') break;
      out.push(head);
      line = line.slice(head.length);
    }
  }
  out.push(line);
  return out;
}

/** The open reader tab as wrapped plain-text rows; markdown headings are marked. */
export function learnReaderRows(state: TuiModelState, width: number): Array<{ text: string; heading: boolean }> {
  const r = state.learnReader;
  if (r === null) return [];
  const content = state.learnContent;
  let markdown: string;
  if (content === null) markdown = 'Loading lesson text… (needs a running devweft serve with the mission installed)';
  else if (r.tab === 'lesson') {
    const chapter = content.chapters.find((c) => c.id === learnMissionChapterSelection(state)?.chapterId);
    markdown = chapter === undefined
      ? 'No lesson text installed for this chapter.'
      : `${chapter.markdown}${chapter.evidence.length > 0 ? `\n\nEvidence to produce: ${chapter.evidence.join(', ')}` : ''}`;
  } else if (r.tab === 'briefs') {
    const brief = content.briefs[r.brief];
    markdown = brief === undefined
      ? 'No stakeholder briefs installed.'
      : `Synthetic stakeholder ${r.brief + 1}/${content.briefs.length} (←→ switch, i interview)\n\n${brief.markdown}`;
  } else {
    markdown = content.glossary ?? 'No glossary installed.';
  }
  const rows: Array<{ text: string; heading: boolean }> = [];
  for (const line of markdown.split(/\r?\n/)) {
    const head = /^#{1,6}\s+(.*)$/.exec(line);
    for (const text of wrapWords(sanitize(head ? head[1]! : line), Math.max(8, width))) rows.push({ text, heading: head !== null });
  }
  return rows;
}

/** The reader's title line: the three tabs with the open one bracketed. */
function learnReaderTabs(tab: TuiLearnReaderTab): string {
  return READER_TABS.map((t) => (t === tab ? `[${t}]` : t)).join(' · ');
}

/** What the verify route needs from the learner for one registered check (missions-api.ts checkParams). */
export interface TuiLearnVerifyInputSpec {
  kind: 'confirm' | 'text';
  param: 'confirmed' | 'path' | 'change' | 'testCommand' | 'url';
  label: string;
}

const LEARN_VERIFY_INPUTS: Record<string, TuiLearnVerifyInputSpec> = {
  'learner-confirms': { kind: 'confirm', param: 'confirmed', label: 'I have finished this chapter' },
  'file-exists': { kind: 'text', param: 'path', label: 'File to check (path inside the project)' },
  'openspec-valid': { kind: 'text', param: 'change', label: 'OpenSpec change name' },
  'tests-pass': { kind: 'text', param: 'testCommand', label: 'Test command' },
  'url-responds': { kind: 'text', param: 'url', label: 'URL' },
};

/** The input a chapter's verify needs, or null when its checks need nothing (git-has-commit).
 *  shortcut: one input per verify (every flagship chapter has one check); widen if a pack pairs two input checks. */
export function learnVerifyInputFor(chapterId: string, mission: TuiLearnCatalogueEntry = FLAGSHIP_MISSION): TuiLearnVerifyInputSpec | null {
  const checks = mission.chapters.find((c) => c.id === chapterId)?.checks ?? [];
  for (const check of checks) {
    const spec = LEARN_VERIFY_INPUTS[check];
    if (spec !== undefined) return spec;
  }
  return null;
}

/** Pending verify input in the Learn overlay: a confirm step or a single-line text field. */
export interface TuiLearnMissionInput extends TuiLearnVerifyInputSpec {
  chapterId: string;
  title: string;
  value: string;
}

/** Split a test command into argv on whitespace — it is never run through a shell. */
export function splitTestCommand(text: string): string[] {
  return text.trim().split(/\s+/).filter((a) => a !== '');
}

/** Open the verify input for a chapter; unchanged when its checks need none. */
export function openLearnMissionInput(state: TuiModelState, chapterId: string): TuiModelState {
  const mission = activeLearnMission(state);
  const spec = learnVerifyInputFor(chapterId, mission);
  if (spec === null) return state;
  return { ...state, learnMissionInput: { ...spec, chapterId, title: learnMissionTitle(mission, chapterId), value: '' }, learnMissionFailure: null };
}

/** Replace the text value (typing, backspace, paste); control characters become spaces. */
export function setLearnMissionInputValue(state: TuiModelState, value: string): TuiModelState {
  if (state.learnMissionInput === null) return state;
  return { ...state, learnMissionInput: { ...state.learnMissionInput, value: value.replace(/[\u0000-\u001f\u007f]/g, ' ').slice(0, 400) } };
}

/** Close the verify input; nothing is sent. */
export function cancelLearnMissionInput(state: TuiModelState): TuiModelState {
  return state.learnMissionInput === null ? state : { ...state, learnMissionInput: null };
}

/** The verify body for the pending input, or null when the text is still empty. */
export function learnMissionInputParams(input: TuiLearnMissionInput): Record<string, unknown> | null {
  if (input.kind === 'confirm') return { confirmed: true };
  if (input.param === 'testCommand') {
    const argv = splitTestCommand(input.value);
    return argv.length > 0 ? { testCommand: argv } : null;
  }
  const value = input.value.trim();
  return value === '' ? null : { [input.param]: value };
}

/** Overlay lines for the pending input (under the highlighted chapter). */
export function learnMissionInputLines(input: TuiLearnMissionInput): string[] {
  if (input.kind === 'confirm') return [`  Confirm you finished ${sanitize(input.title)}? y / Esc`];
  const out = [`  ${input.label}: ${sanitize(input.value)}▏`];
  if (input.param === 'testCommand') out.push(`  argv: ${JSON.stringify(splitTestCommand(input.value))} (no shell)`);
  out.push('  Enter verify · Esc cancel');
  return out;
}

/** One registered-check result, as the verify route returns it. */
export interface TuiLearnCheckResult {
  check: string;
  passed: boolean;
  reason: string | null;
  detail: string;
}

/** The verify route's outcome for one chapter (task 1.4). */
export interface TuiLearnVerifyOutcome {
  chapterId: string;
  passed: boolean;
  results: TuiLearnCheckResult[];
}

/** Latest verify result rendered under its chapter in the overlay. */
export interface TuiLearnChapterVerify {
  chapterId: string;
  passed: boolean;
  results: { check: string; passed: boolean; reason: string | null; detail: string }[];
}

/**
 * Sanitise one verify response (`{chapter, passed, results}`) into the
 * lines the overlay/non-TTY view renders. A failed check keeps the
 * chapter open — the wording says so; a passed check names the chapter
 * now verified. Malformed rows keep their visible fields, bounded.
 */
export function learnMissionVerifyLines(outcome: TuiLearnVerifyOutcome, title: string): string[] {
  const lines: string[] = [
    outcome.passed
      ? `verify: checks passed — ${sanitize(title)} is now verified.`
      : `verify: checks did not pass — ${sanitize(title)} stays open.`,
  ];
  for (const r of outcome.results.slice(0, 20)) {
    const reason = r.reason !== null && r.reason !== '' ? ` (${sanitize(r.reason)})` : '';
    lines.push(`  ${sanitize(r.check)}: ${r.passed ? 'passed' : 'failed'}${reason} — ${sanitize(r.detail)}`);
  }
  return lines;
}

const CHAPTER_STATE_LABELS: Record<string, string> = {
  'not-started': 'Not started',
  'in-progress': 'In progress',
  'needs-revision': 'Needs revision',
  blocked: 'Blocked',
  verified: 'Verified',
  completed: 'Completed',
};

/** Chapter-state word (design D2); unknown values verbatim, never guessed. */
export function chapterStateLabel(state: string): string {
  return CHAPTER_STATE_LABELS[state] ?? state;
}

/**
 * What the progress read answered, classified for display:
 * - enrolled: a real snapshot (render its states verbatim);
 * - not-enrolled: the server's 404 "no enrolment" for this project +
 *   mission (honest empty state — offers enrol, invents nothing);
 * - unavailable: 501 unwired, 503 failing, a generic 404 or unreachable
 *   — message verbatim.
 */
export type TuiLearnMissionReading =
  | { kind: 'enrolled'; snapshot: TuiLearnMissionSnapshot }
  | { kind: 'not-enrolled' }
  | { kind: 'unavailable'; message: string };

const NO_ENROLMENT_RE = /no enrolment/i;

/** Classify one loopback-client outcome the way the Web view does.
 *  A 2xx body without a `snapshot` object is malformed (the web client
 *  answers the same way) — it classifies unavailable with that message,
 *  never as enrolled progress. */
export function classifyMissionReading(result: { ok: true; value: unknown } | { ok: false; message: string }): TuiLearnMissionReading {
  if (result.ok) {
    const snapshot = (result.value as { snapshot?: unknown } | null)?.snapshot;
    if (snapshot === undefined || snapshot === null || typeof snapshot !== 'object' || Array.isArray(snapshot)) {
      return { kind: 'unavailable', message: 'The controller responded without a mission snapshot; nothing was shown as progress.' };
    }
    return { kind: 'enrolled', snapshot: snapshot as TuiLearnMissionSnapshot };
  }
  if (NO_ENROLMENT_RE.test(result.message)) return { kind: 'not-enrolled' };
  return { kind: 'unavailable', message: result.message };
}

export interface TuiLearnMissionSummary {
  totalChapters: number;
  completedCount: number;
  verifiedCount: number;
  /** verified + completed — the chapters whose checks have passed. */
  doneCount: number;
  nextChapterId: string | null;
  missionVersion: string;
  completionPath: string;
}

/** Counts over the server snapshot only — invents no progress. */
export function learnMissionSummary(snapshot: TuiLearnMissionSnapshot): TuiLearnMissionSummary {
  let completedCount = 0;
  let verifiedCount = 0;
  for (const chapter of snapshot.chapters) {
    if (chapter.state === 'completed') completedCount += 1;
    else if (chapter.state === 'verified') verifiedCount += 1;
  }
  return {
    totalChapters: snapshot.chapters.length,
    completedCount,
    verifiedCount,
    doneCount: completedCount + verifiedCount,
    nextChapterId: snapshot.nextChapterId,
    missionVersion: snapshot.enrolment.missionVersion,
    completionPath: snapshot.enrolment.completionPath,
  };
}

/** Bounded sanitisation for snapshot-derived rows the frame paints. */
function cleanLearnChapter(chapter: TuiLearnChapterProgress): TuiLearnChapterProgress {
  return {
    chapterId: sanitize(chapter.chapterId).trim().slice(0, 120),
    state: sanitize(chapter.state).trim().slice(0, 60),
    evidence: (Array.isArray(chapter.evidence) ? chapter.evidence : []).slice(0, 20).map((e) => sanitize(String(e)).slice(0, 120)),
    detail: chapter.detail === null || chapter.detail === undefined ? null : sanitize(String(chapter.detail)).slice(0, 400),
  };
}

/**
 * Seed the mission reading the overlay renders (task 5.2). The snapshot
 * is sanitised and bounded here (the frame paints it verbatim — the
 * companions precedent); `null` keeps the honest unwired state, and the
 * highlight clamps onto the next chapter so Enter acts on it first.
 */
export function setLearnMissionReading(state: TuiModelState, reading: TuiLearnMissionReading | null): TuiModelState {
  if (reading === null) {
    return state.learnMissionReading === null && state.learnMissionIndex === 0
      ? state
      : { ...state, learnMissionReading: null, learnMissionIndex: 0 };
  }
  if (reading.kind === 'unavailable') {
    return { ...state, learnMissionReading: { kind: 'unavailable', message: sanitize(reading.message).slice(0, 400) }, learnMissionIndex: 0 };
  }
  if (reading.kind === 'not-enrolled') {
    return { ...state, learnMissionReading: { kind: 'not-enrolled' }, learnMissionIndex: 0 };
  }
  const chapters = (Array.isArray(reading.snapshot.chapters) ? reading.snapshot.chapters : [])
    .slice(0, 60)
    .map(cleanLearnChapter)
    .filter((c) => c.chapterId !== '');
  const enrolment = reading.snapshot.enrolment;
  const snapshot: TuiLearnMissionSnapshot = {
    enrolment: {
      projectId: sanitize(String(enrolment.projectId ?? '')).slice(0, 120),
      missionId: sanitize(String(enrolment.missionId ?? '')).slice(0, 120),
      missionVersion: sanitize(String(enrolment.missionVersion ?? '')).slice(0, 60),
      completionPath: sanitize(String(enrolment.completionPath ?? '')).slice(0, 60),
      decisions: {},
    },
    chapters,
    nextChapterId: reading.snapshot.nextChapterId === null || reading.snapshot.nextChapterId === undefined
      ? null
      : sanitize(String(reading.snapshot.nextChapterId)).slice(0, 120),
  };
  const nextIdx = snapshot.nextChapterId !== null ? chapters.findIndex((c) => c.chapterId === snapshot.nextChapterId) : -1;
  // A refresh of the same mission (after verify, complete, reopen) keeps the chapter in view with its check result (ACT-32);
  // a first load opens on the next chapter.
  const prev = state.learnMissionReading?.kind === 'enrolled' && state.learnMissionReading.snapshot.enrolment.missionId === snapshot.enrolment.missionId
    ? state.learnMissionReading.snapshot.chapters[state.learnMissionIndex]?.chapterId : undefined;
  const keptIdx = prev === undefined ? -1 : chapters.findIndex((c) => c.chapterId === prev);
  const idx = keptIdx >= 0 ? keptIdx : nextIdx >= 0 ? nextIdx : 0;
  const keepVerify = state.learnMissionVerify !== null && state.learnMissionVerify.chapterId === chapters[idx]?.chapterId;
  return { ...state, learnMissionReading: { kind: 'enrolled', snapshot }, learnMissionIndex: idx, learnMissionVerify: keepVerify ? state.learnMissionVerify : null, learnMissionFailure: null };
}

/** Open the Learn mission overlay (task 5.2); unlike the pickers it
 * opens even unwired — the overlay names the honest unavailable state
 * instead of silently swallowing the palette action. */
export function setLearnMissionOpen(state: TuiModelState, open: boolean): TuiModelState {
  if (!open) return state.learnMissionOpen ? { ...state, learnMissionOpen: false, learnMissionFocus: 'chapters' } : state;
  return { ...state, learnMissionOpen: true };
}

/** R-Q05 TUI packs view: open/close the read-only pack storage overlay. */
export function setPacksOpen(state: TuiModelState, open: boolean): TuiModelState {
  if (!open) return state.packsOpen ? { ...state, packsOpen: false, packsProfileIndex: 0 } : state;
  return { ...state, packsOpen: true, packsProfileIndex: 0 };
}

/** Seed the pack storage input read from GET /v1/packs. */
export function setPacksInput(
  state: TuiModelState,
  input: TuiPackStorageInput | null,
  message: string | null = null,
): TuiModelState {
  return { ...state, packsInput: input, packsMessage: message };
}

export function cancelPacks(state: TuiModelState): TuiModelState {
  return state.packsOpen ? { ...state, packsOpen: false, packsProfileIndex: 0 } : state;
}

/** Store recovery overlay: open/close and seed the rendered lines. */
export function setRecoveryOpen(state: TuiModelState, open: boolean): TuiModelState {
  if (!open) return state.recoveryOpen ? { ...state, recoveryOpen: false } : state;
  return { ...state, recoveryOpen: true };
}

export function setRecoveryContent(
  state: TuiModelState,
  lines: string[] | null,
  message: string | null = null,
): TuiModelState {
  return { ...state, recoveryLines: lines, recoveryMessage: message };
}

/** T09: the palette Setup/Settings panel. */
export interface TuiInfoPanel {
  kind: 'setup' | 'settings';
  lines: readonly string[] | null;
  message: string | null;
}

/** T09: open the Setup or Settings panel (content loads after). */
export function openInfoPanel(state: TuiModelState, kind: TuiInfoPanel['kind']): TuiModelState {
  return { ...state, infoPanel: { kind, lines: null, message: null } };
}

/** T09: fill the panel when it is still open on the same kind (a late reply never reopens it). */
export function setInfoPanelContent(state: TuiModelState, kind: TuiInfoPanel['kind'], lines: readonly string[] | null, message: string | null = null): TuiModelState {
  if (state.infoPanel?.kind !== kind) return state;
  return { ...state, infoPanel: { kind, lines: lines === null ? null : lines.map((l) => sanitize(l)).slice(0, 40), message: message === null ? null : sanitize(message) } };
}

export function closeInfoPanel(state: TuiModelState): TuiModelState {
  return state.infoPanel === null ? state : { ...state, infoPanel: null };
}

export function cancelRecovery(state: TuiModelState): TuiModelState {
  return state.recoveryOpen ? { ...state, recoveryOpen: false } : state;
}

/** Architect plan overlay: open/close and seed the rendered lines. */
export function setArchitectureOpen(state: TuiModelState, open: boolean): TuiModelState {
  if (!open) return state.architectureOpen ? { ...state, architectureOpen: false } : state;
  return { ...state, architectureOpen: true };
}

export function setArchitectureContent(
  state: TuiModelState,
  lines: string[] | null,
  message: string | null = null,
): TuiModelState {
  return { ...state, architectureLines: lines, architectureMessage: message };
}

export function cancelArchitecture(state: TuiModelState): TuiModelState {
  return state.architectureOpen ? { ...state, architectureOpen: false } : state;
}

/** Open-project folder browser overlay: open/close and seed a browse page. */
export function setOpenProjectOpen(state: TuiModelState, open: boolean): TuiModelState {
  if (!open) return state.openProjectOpen ? { ...state, openProjectOpen: false, openProjectEntries: [], openProjectIndex: 0 } : state;
  return { ...state, openProjectOpen: true, openProjectEntries: [], openProjectIndex: 0, openProjectMessage: null };
}

export function setOpenProjectContent(state: TuiModelState, result: TuiBrowseResult | null, message: string | null = null): TuiModelState {
  if (result === null) return { ...state, openProjectEntries: [], openProjectPath: null, openProjectParent: null, openProjectRoots: [], openProjectMessage: message };
  return {
    ...state,
    openProjectPath: result.path,
    openProjectParent: result.parent,
    openProjectRoots: result.roots,
    openProjectEntries: result.entries,
    openProjectIndex: 0,
    openProjectMessage: message,
  };
}

export function moveOpenProjectSelection(state: TuiModelState, delta: number): TuiModelState {
  if (!state.openProjectOpen || state.openProjectEntries.length === 0) return state;
  const idx = Math.min(state.openProjectEntries.length - 1, Math.max(0, state.openProjectIndex + delta));
  return idx === state.openProjectIndex ? state : { ...state, openProjectIndex: idx };
}

export function openProjectSelection(state: TuiModelState): TuiBrowseEntry | null {
  if (!state.openProjectOpen) return null;
  return state.openProjectEntries[state.openProjectIndex] ?? null;
}

export function cancelOpenProject(state: TuiModelState): TuiModelState {
  return setOpenProjectOpen(state, false);
}

/** Idea & Spec chat overlay helpers (palette `idea`). */
export function setIdeaOpen(state: TuiModelState, open: boolean): TuiModelState {
  if (!open) return state.ideaOpen ? { ...state, ideaOpen: false, ideaInput: '', ideaMessage: null } : state;
  return { ...state, ideaOpen: true, ideaSessions: [], ideaActiveId: null, ideaMessages: [], ideaInput: '', ideaMessage: null };
}

export function setIdeaSessions(state: TuiModelState, sessions: readonly TuiIdeationSession[], message: string | null = null): TuiModelState {
  return { ...state, ideaSessions: sessions, ideaMessage: message };
}

export function setIdeaActive(state: TuiModelState, sessionId: string, messages: readonly TuiIdeationMessage[], message: string | null = null): TuiModelState {
  return { ...state, ideaActiveId: sessionId, ideaMessages: messages, ideaMessage: message };
}

export function setIdeaMessages(state: TuiModelState, messages: readonly TuiIdeationMessage[], message: string | null = null): TuiModelState {
  return { ...state, ideaMessages: messages, ideaMessage: message };
}

export function setIdeaInput(state: TuiModelState, text: string): TuiModelState {
  return { ...state, ideaInput: sanitize(text.slice(0, 2000)) };
}

export function setIdeaMessage(state: TuiModelState, message: string | null): TuiModelState {
  return { ...state, ideaMessage: message };
}

export function cancelIdea(state: TuiModelState): TuiModelState {
  return setIdeaOpen(state, false);
}

export function ideaActiveSession(state: TuiModelState): TuiIdeationSession | null {
  if (!state.ideaOpen || state.ideaSessions === null || state.ideaActiveId === null) return null;
  return state.ideaSessions.find((s) => s.id === state.ideaActiveId) ?? null;
}

export function movePacksProfile(state: TuiModelState, delta: number): TuiModelState {
  if (!state.packsOpen) return state;
  const profiles = state.packsInput?.profileStorage?.profiles ?? [];
  if (profiles.length === 0) return state;
  const next = (state.packsProfileIndex + delta + profiles.length) % profiles.length;
  return { ...state, packsProfileIndex: next };
}

/** Seed the learning-path catalogue read from GET /v1/learning/paths plus
 *  the goal-only career-paths record. A null catalogue keeps the honest
 *  failure line; the cursor starts on the saved goal (or the first path). */
export function setLearnPaths(
  state: TuiModelState,
  catalogue: LearningPathCatalogue | null,
  goal: string | null,
  message: string | null = null,
): TuiModelState {
  if (catalogue === null) {
    return {
      ...state,
      learnPaths: null,
      learnPathsGoal: goal,
      learnPathsIndex: 0,
      learnPathsFailure: message ? sanitize(message).slice(0, 400) : null,
    };
  }
  const paths = Array.isArray(catalogue.paths) ? catalogue.paths : [];
  const idx = goal !== null ? paths.findIndex((p) => p.pathId === goal) : -1;
  return {
    ...state,
    learnPaths: catalogue,
    learnPathsGoal: goal,
    learnPathsIndex: idx >= 0 ? idx : 0,
    learnPathsFailure: null,
  };
}

/** Record the saved goal (after the goal-only record write succeeds). */
export function setLearnPathsGoal(state: TuiModelState, goal: string | null): TuiModelState {
  const idx = goal !== null && state.learnPaths !== null
    ? state.learnPaths.paths.findIndex((p) => p.pathId === goal)
    : -1;
  return {
    ...state,
    learnPathsGoal: goal,
    learnPathsIndex: idx >= 0 ? idx : state.learnPathsIndex,
    learnPathsFailure: null,
  };
}

/** Record a refused goal write / unavailable catalogue verbatim. */
export function setLearnPathsFailure(state: TuiModelState, message: string | null): TuiModelState {
  return message === null
    ? (state.learnPathsFailure === null ? state : { ...state, learnPathsFailure: null })
    : { ...state, learnPathsFailure: sanitize(message).slice(0, 400) };
}

/** Tab toggles between chapter and learning-path focus in the Learn view. */
export function toggleLearnMissionFocus(state: TuiModelState): TuiModelState {
  if (!state.learnMissionOpen) return state;
  if (state.learnMissionFocus === 'chapters') {
    if (state.learnPaths === null || state.learnPaths.paths.length === 0) return state;
    return { ...state, learnMissionFocus: 'paths' };
  }
  return { ...state, learnMissionFocus: 'chapters' };
}

/** Move the learning-path highlight, clamped to the catalogue list. */
export function moveLearnPathsSelection(state: TuiModelState, delta: number): TuiModelState {
  if (!state.learnMissionOpen || state.learnMissionFocus !== 'paths' || state.learnPaths === null) return state;
  const len = state.learnPaths.paths.length;
  if (len === 0) return state;
  const idx = Math.min(len - 1, Math.max(0, state.learnPathsIndex + delta));
  return idx === state.learnPathsIndex ? state : { ...state, learnPathsIndex: idx };
}

/** The learning path the overlay currently highlights while focused. */
export function learnPathSelection(state: TuiModelState): LearningPathCatalogue['paths'][number] | null {
  if (!state.learnMissionOpen || state.learnMissionFocus !== 'paths' || state.learnPaths === null) return null;
  return state.learnPaths.paths[state.learnPathsIndex] ?? null;
}

/** Move the mission-overlay highlight, clamped to the chapter list. */
export function moveLearnMissionSelection(state: TuiModelState, delta: number): TuiModelState {
  if (!state.learnMissionOpen) return state;
  const reading = state.learnMissionReading;
  if (reading === null || reading.kind !== 'enrolled') return state;
  const len = reading.snapshot.chapters.length;
  if (len === 0) return state;
  const idx = Math.min(len - 1, Math.max(0, state.learnMissionIndex + delta));
  return idx === state.learnMissionIndex ? state : { ...state, learnMissionIndex: idx };
}

/** The chapter the overlay currently highlights (task 5.2). */
export function learnMissionChapterSelection(state: TuiModelState): TuiLearnChapterProgress | null {
  if (!state.learnMissionOpen) return null;
  const reading = state.learnMissionReading;
  if (reading === null || reading.kind !== 'enrolled') return null;
  return reading.snapshot.chapters[state.learnMissionIndex] ?? null;
}

/** Cancel the Learn mission overlay (task 5.2): nothing is sent. */
export function cancelLearnMission(state: TuiModelState): TuiModelState {
  return state.learnMissionOpen ? { ...state, learnMissionOpen: false, learnMissionFocus: 'chapters', learnMissionInput: null, learnReader: null } : state;
}

/** Record the latest verify render (task 5.2), sanitised + bounded. */
export function setLearnMissionVerify(state: TuiModelState, verify: TuiLearnChapterVerify): TuiModelState {
  return {
    ...state,
    learnMissionVerify: {
      chapterId: sanitize(verify.chapterId).slice(0, 120),
      passed: verify.passed === true,
      results: (Array.isArray(verify.results) ? verify.results : []).slice(0, 20).map((r) => ({
        check: sanitize(String(r?.check ?? '')).slice(0, 120),
        passed: r?.passed === true,
        reason: r?.reason === null || r?.reason === undefined ? null : sanitize(String(r.reason)).slice(0, 120),
        detail: sanitize(String(r?.detail ?? '')).slice(0, 400),
      })),
    },
    learnMissionFailure: null,
  };
}

/** Record a refused chapter verb / enrolment verbatim (task 5.2). */
export function setLearnMissionFailure(state: TuiModelState, message: string | null): TuiModelState {
  return message === null
    ? (state.learnMissionFailure === null ? state : { ...state, learnMissionFailure: null })
    : { ...state, learnMissionFailure: sanitize(message).slice(0, 400) };
}

/**
 * Plain (non-TTY) mission lines (task 5.2): the same reading the
 * overlay paints, as bounded sanitised text rows — catalogue
 * objectives, chapter states verbatim, evidence/detail, the verbs
 * offered per state, and the honest unwired notes. No ANSI, no box
 * drawing; the `--mission` one-shot prints these and exits.
 */
export interface TuiLearnPathsReading {
  catalogue: LearningPathCatalogue | null;
  goal?: string | null;
  message?: string | null;
}

export function learnMissionPlainLines(
  reading: TuiLearnMissionReading | null,
  verify: TuiLearnChapterVerify | null = null,
  paths: TuiLearnPathsReading | null = null,
  catalogue: readonly TuiLearnCatalogueEntry[] = TUI_MISSION_CATALOGUE,
): string[] {
  const out: string[] = ['learn missions:'];
  const enrolledId = reading?.kind === 'enrolled' ? reading.snapshot.enrolment.missionId : '';
  const active = catalogue.find((e) => e.id === enrolledId) ?? catalogue[0] ?? FLAGSHIP_MISSION;
  for (const entry of catalogue) {
    out.push(`▸ ${entry.title} (${entry.id}) — ${entry.costLine}`);
    for (const objective of entry.objectives) out.push(`  · ${objective}`);
    for (const chapter of entry.chapters) {
      out.push(`  ${chapter.title} — checks: ${chapter.checks.join(', ')}`);
    }
  }
  if (reading === null) {
    out.push('mission progress unavailable — no mission seam wired (start devweft serve, then reopen Learn)');
  } else if (reading.kind === 'unavailable') {
    out.push(`mission progress unavailable — ${reading.message}`);
  } else if (reading.kind === 'not-enrolled') {
    out.push('not enrolled yet — enrol on the local route to start (no progress recorded until you act)');
  } else {
    const { snapshot } = reading;
    const summary = learnMissionSummary(snapshot);
    out.push(`mission ${snapshot.enrolment.missionId} v${snapshot.enrolment.missionVersion} · ${summary.doneCount}/${summary.totalChapters} verified/completed · path ${snapshot.enrolment.completionPath}`);
    const byId = new Map(snapshot.chapters.map((c) => [c.chapterId, c]));
    for (const entry of [active]) {
      for (const cat of entry.chapters) {
        const progress = byId.get(cat.id);
        const state = progress?.state ?? 'not-started';
        out.push(`${cat.title} — ${chapterStateLabel(state)} · checks: ${cat.checks.join(', ')}`);
        if (progress?.detail) out.push(`  detail: ${progress.detail}`);
        if (progress !== undefined && progress.evidence.length > 0) out.push(`  evidence: ${progress.evidence.join(', ')}`);
        const verbs = chapterActionsFor(state);
        if (verbs.length > 0) out.push(`  actions: ${verbs.join(' / ')}`);
        if (verify !== null && verify.chapterId === cat.id) {
          out.push(...learnMissionVerifyLines({ chapterId: verify.chapterId, passed: verify.passed, results: verify.results }, cat.title));
        }
      }
    }
    // Chapters the server knows but the catalogue does not: verbatim.
    const known = new Set(active.chapters.map((c) => c.id));
    for (const chapter of snapshot.chapters) {
      if (known.has(chapter.chapterId)) continue;
      out.push(`${chapter.chapterId} — ${chapterStateLabel(chapter.state)}`);
      if (chapter.evidence.length > 0) out.push(`  evidence: ${chapter.evidence.join(', ')}`);
      if (chapter.detail) out.push(`  detail: ${chapter.detail}`);
    }
    const nextTitle = summary.nextChapterId !== null ? learnMissionTitle(active, summary.nextChapterId) : null;
    if (nextTitle !== null) out.push(`next: ${sanitize(nextTitle)}`);
    else if (summary.nextChapterId !== null) out.push(`next: ${sanitize(summary.nextChapterId)}`);
  }
  out.push('lessons, stakeholder interviews and mentor hints: open Learn in the TUI or the web mission view');
  if (paths !== null) {
    if (paths.catalogue === null) {
      out.push('learning paths:', `learning paths unavailable — ${paths.message ?? 'no catalogue loaded'}`);
      out.push('No pack is downloaded; packs stay optional. Selecting a path changes only your goal.');
    } else {
      out.push(...learningPathLines(paths.catalogue, { selectedPathId: paths.goal ?? null }));
    }
  }
  return out.map((line) => sanitize(line).slice(0, 400));
}

function learnMissionTitle(mission: TuiLearnCatalogueEntry, chapterId: string): string {
  return mission.chapters.find((c) => c.id === chapterId)?.title ?? chapterId;
}

function learnMissionChecks(mission: TuiLearnCatalogueEntry, chapterId: string): string {
  return mission.chapters.find((c) => c.id === chapterId)?.checks.join(', ') ?? '';
}

function learnEnrolHint(mission: TuiLearnCatalogueEntry): string {
  return mission.id === FLAGSHIP_MISSION.id
    ? 'not enrolled yet — Enter enrols in the flagship mission (synthetic data, local route)'
    : 'not enrolled yet — Enter enrols in this mission (synthetic data, local route)';
}

/**
 * Detail rows for the selected chapter (task 5.2): title + checks from
 * the catalogue display copy, state/evidence/detail verbatim from the
 * snapshot, and the verbs the settled routes accept for that state.
 * At narrow widths the meta line stacks onto its own row so nothing is
 * truncated away below ~65 cols (the session-card precedent).
 */
export function learnMissionDetailRows(state: TuiModelState, width: number, budget: number): TuiRow[] {
  const w = Math.max(1, width);
  const b = Math.max(1, budget);
  const out: TuiRow[] = [];
  const line = (segs: TuiSeg[]): void => { if (out.length < b) out.push({ segs: truncateSegs(segs, w) }); };
  const dim = (text: string): void => line([{ text, tone: 'dim' }]);
  const reading = state.learnMissionReading;
  if (reading === null) {
    dim('mission progress unavailable — no mission seam wired (start devweft serve, then reopen Learn)');
    return out;
  }
  if (reading.kind === 'unavailable') {
    dim(`mission progress unavailable — ${reading.message}`);
    return out;
  }
  if (reading.kind === 'not-enrolled') {
    dim(learnEnrolHint(activeLearnMission(state)));
    return out;
  }
  const { snapshot } = reading;
  const summary = learnMissionSummary(snapshot);
  line([
    { text: 'mission ', tone: 'label', bold: true },
    { text: `${sanitize(snapshot.enrolment.missionId)} v${sanitize(summary.missionVersion)}`, tone: 'plain' },
    { text: ` · ${summary.doneCount}/${summary.totalChapters} verified/completed`, tone: 'dim' },
  ]);
  if (w >= 100 && summary.completionPath !== '') dim(`completion path: ${sanitize(summary.completionPath)}`);
  const selected = snapshot.chapters[state.learnMissionIndex];
  if (selected === undefined) {
    dim('(no chapters)');
    return out;
  }
  const title = learnMissionTitle(activeLearnMission(state), selected.chapterId);
  const checks = learnMissionChecks(activeLearnMission(state), selected.chapterId);
  const stateWord = chapterStateLabel(selected.state);
  if (w >= 65) {
    line([
      { text: `▸ ${sanitize(title)}`, tone: 'name', bold: true },
      { text: ` — ${stateWord}${checks !== '' ? ` (checks: ${checks})` : ''}`, tone: 'dim' },
    ]);
  } else {
    line([{ text: `▸ ${sanitize(title)}`, tone: 'name', bold: true }]);
    dim(`${stateWord}${checks !== '' ? ` · checks: ${checks}` : ''}`);
  }
  if (selected.detail !== null && selected.detail !== '') dim(`detail: ${selected.detail}`);
  if (selected.evidence.length > 0) dim(`evidence: ${selected.evidence.join(', ')}`);
  if (state.learnMissionVerify !== null && state.learnMissionVerify.chapterId === selected.chapterId) {
    for (const vline of learnMissionVerifyLines(
      { chapterId: state.learnMissionVerify.chapterId, passed: state.learnMissionVerify.passed, results: state.learnMissionVerify.results },
      title,
    )) dim(vline);
  }
  if (state.learnMissionFailure !== null && state.learnMissionFailure !== '') dim(state.learnMissionFailure);
  const verbs = chapterActionsFor(selected.state);
  if (state.learnMissionInput !== null && state.learnMissionInput.chapterId === selected.chapterId) {
    for (const l of learnMissionInputLines(state.learnMissionInput)) line([{ text: l.trimStart(), tone: 'name' }]);
  } else if (verbs.length > 0) {
    dim(w >= 65
      ? `${learnChapterKeyHint(verbs)} — the server re-checks every step`
      : learnChapterKeyHint(verbs));
  } else {
    dim('no action offered for this state — the server state is shown verbatim');
  }
  const nextTitle = summary.nextChapterId !== null ? learnMissionTitle(activeLearnMission(state), summary.nextChapterId) : null;
  if (nextTitle !== null && w >= 100) dim(`next: ${sanitize(nextTitle)}`);
  return out;
}

/** Set a tree group collapsed/expanded (R-I06). */
export function setTreeOpen(state: TuiModelState, group: string, open: boolean): TuiModelState {
  return { ...state, treeCollapsed: { ...state.treeCollapsed, [group]: !open } };
}

/** Collapse/expand a tree group (R-I06). Round 2 item 4: the toggle reads
 * the same effective default as the tree — Waiting/Archived start
 * collapsed, so the first toggle EXPANDS them (Enter/`l` per the help text)
 * and never re-collapses an already-collapsed default. */
export function toggleTreeGroup(state: TuiModelState, group: string): TuiModelState {
  const effective = state.treeCollapsed[group] ?? (group === 'waiting' || group === 'archived');
  return { ...state, treeCollapsed: { ...state.treeCollapsed, [group]: !effective } };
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

/** Repaint gate (tui-mission-control-v2 D4): state-driven only, at most
 * one frame per `TUI_FRAME_MS` (50 ms) under burst — redraws coalesce and
 * idle state never repaints (no timers when idle; idle CPU stays <5%). */
export function shouldRepaint(lastPaintMs: number, nowMs: number, dirty: boolean): boolean {
  if (!dirty) return false;
  return nowMs - lastPaintMs >= TUI_FRAME_MS;
}

/** Record a repaint instant for the coalescing seam (D4). */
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

/**
 * Toggle session focus (legacy name kept for import compatibility:
 * tui-mission-control-v2 D6 replaced the `f` focus-mode key with the
 * single Enter rule — pane expansion is now Enter, and `focusMode` marks
 * the Enter-focused session filling the body).
 */
export function toggleFocusMode(state: TuiModelState): TuiModelState {
  return { ...state, focusMode: !state.focusMode };
}

/** Set the Enter-focused task (D6): focuses its session; null unfocuses. */
export function setFocusedTask(state: TuiModelState, taskId: string | null): TuiModelState {
  return { ...state, focusedTaskId: taskId === null ? null : sanitize(taskId), focusMode: taskId !== null };
}

/** Enter first press (D6): focus the selected task's session (at ≥100 it
 * fills the body; below 100 the detail opens full-screen instead). */
export function enterFocus(state: TuiModelState): TuiModelState {
  const task = state.tasks.find((t) => t.id === state.selectedTaskId) ?? state.tasks[0];
  if (task === undefined) return state;
  if (state.mcLayout.mode === 'narrow') {
    // tui spec ('Adaptive multi-pane layout', narrow scenario): below 100,
    // Enter opens detail full-screen instead of a session focus.
    return { ...state, detailOpen: true, detailTaskId: task.id, focusedTaskId: task.id, focusMode: true, activePane: 'session' };
  }
  return { ...state, focusedTaskId: task.id, focusMode: true, activePane: 'session' };
}

/** Esc step-back (D6/D5): one level out — close the new-task picker, then
 * search, then the history drill-down, then unfocus to navigation. The
 * steer composer closes in the renderer before this runs. */
export function stepBack(state: TuiModelState): TuiModelState {
  if (state.newTaskOpen) return { ...state, newTaskOpen: false, newTaskIndex: 0 };
  if (state.searching) return { ...state, searching: false, searchText: '', searchGroups: null };
  if (state.historyFocus !== null) return { ...state, historyFocus: null };
  // Below 100 detail is full-screen (tui spec, narrow scenario): Esc
  // closes detail first, returning to the focused session, then unfocuses.
  if (state.detailOpen) return { ...state, detailOpen: false, detailTaskId: null };
  if (state.treeOverlayOpen && state.mcLayout.mode !== 'wide') return { ...state, treeOverlayOpen: false };
  if (state.focusedTaskId !== null || state.focusMode) {
    // Below 120 the focused session filled the body; stepping back
    // returns to the tree pane (tui spec, 100–119 scenario). At ≥120 the
    // panes are all visible, so only the focus mark clears.
    const backToTree = state.mcLayout.mode === 'standard' || state.mcLayout.mode === 'narrow';
    return { ...state, focusedTaskId: null, focusMode: false, ...(backToTree ? { activePane: 'tree' as const } : {}) };
  }
  return state;
}

/** Open/close global search (`/`); closing clears query and groups. */
export function setSearching(state: TuiModelState, open: boolean): TuiModelState {
  return open
    ? { ...state, searching: true, searchOpen: true }
    : { ...state, searching: false, searchOpen: false, searchText: '', searchGroups: null, searchState: null, searchIndex: 0 };
}

/** Open the new-task change picker (`n`); the R-U03 seam lists changes. */
export function setNewTaskOpen(state: TuiModelState, open: boolean): TuiModelState {
  return { ...state, newTaskOpen: open, newTaskIndex: 0 };
}

/** Move the new-task picker highlight (bounded over the change list plus
 * the trailing `+ new stub change` slot, index === count). */
export function moveNewTaskPicker(state: TuiModelState, delta: number): TuiModelState {
  const count = state.changes?.length ?? 0;
  const idx = Math.min(count, Math.max(0, state.newTaskIndex + delta));
  return idx === state.newTaskIndex ? state : { ...state, newTaskIndex: idx };
}

/** The change the picker highlights; `+ new stub change` when none. */
export function newTaskSelection(state: TuiModelState): string | null {
  return state.changes?.[state.newTaskIndex]?.name ?? null;
}

/** Change-name grammar (R-U03b, UF-14): `^[a-z0-9][a-z0-9-]*$` — the same
 * rule the server enforces on manual create and the Web dialog checks
 * locally, so the TUI refuses with the same words before any request. */
export function isValidChangeName(name: string): boolean {
  return /^[a-z0-9][a-z0-9-]*$/.test(name.trim());
}

/** Spec-item id grammar (R-U03b review #5): dotted decimal (`1`, `1.2`,
 * `2.10.3`) — a blank means the server allocates the next free id. */
export function isValidSpecItemId(id: string): boolean {
  return /^[0-9]+(\.[0-9]+)*$/.test(id.trim());
}

/** Set the new-task title draft (bounded, sanitized; the task id and the
 * tasks.md line both derive from it at submit). */
export function setNewTaskTitle(state: TuiModelState, text: string): TuiModelState {
  return { ...state, newTaskTitle: sanitize(text.slice(0, 120)) };
}

/** Set the new-task spec-item-id draft (bounded; blank = server allocates). */
export function setNewTaskSpecItemId(state: TuiModelState, text: string): TuiModelState {
  return { ...state, newTaskSpecItemId: text.slice(0, 20).replace(/[^\d.]/g, '') };
}

/** Set the free-text new-change name draft (typed for the `+ new stub
 * change` slot; created as a stub server-side on submit). */
export function setNewTaskChangeRaw(state: TuiModelState, text: string): TuiModelState {
  return { ...state, newTaskChangeRaw: text.slice(0, 60) };
}

/** The `POST /v1/tasks` body for the `n` flow (UF-14 parity with the Web
 * dialog's `newTaskBody`): project + generated id + title + the required
 * change name + optional specItemId, blank fields omitted. The draft
 * lands held (`draftHeld`) so the scheduler cannot promote it before
 * the owner marks it ready — the Web "Save as draft" path. */
export function newTaskBody(
  state: TuiModelState,
  projectId: string,
  nowMs: number,
): Record<string, unknown> {
  const changeName = newTaskSelection(state) ?? state.newTaskChangeRaw.trim();
  const body: Record<string, unknown> = { projectId, changeName, draftHeld: true };
  const title = state.newTaskTitle.trim();
  if (title !== '') body.title = title;
  const id = newTaskIdFromTitle(title, nowMs);
  if (id !== '') body.id = id;
  const specItemId = state.newTaskSpecItemId.trim();
  if (specItemId !== '') body.specItemId = specItemId;
  return body;
}

/** Task id from the title (the Web dialog's `generateTaskId` slug +
 * 6-digit suffix): lowercase, non-alnum runs collapse to one `-`, edge
 * dashes trimmed, suffix appended so repeat titles stay unique. Empty
 * title ⇒ empty (the server refuses a blank id with its own message). */
export function newTaskIdFromTitle(title: string, nowMs: number): string {
  const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40).replace(/-+$/g, '');
  if (slug === '') return '';
  return `${slug}-${String(nowMs).slice(-6)}`;
}

/** Toggle the 120–159 right pane (D2/Q2 `T`); selection preserved. */
export function toggleRightPane(state: TuiModelState): TuiModelState {
  return { ...state, rightPaneOpen: !state.rightPaneOpen };
}

/** Set the active single pane at 100–119/<100 (D2 switcher). */
export function setActivePane(state: TuiModelState, pane: 'tree' | 'session' | 'inspector'): TuiModelState {
  return state.activePane === pane ? state : { ...state, activePane: pane };
}

/** Cycle the active pane (Tab at 100–119/<100; tree → session → inspector). */
export function cycleActivePane(state: TuiModelState): TuiModelState {
  const order: Array<'tree' | 'session' | 'inspector'> = ['tree', 'session', 'inspector'];
  const idx = order.indexOf(state.activePane);
  const next = order[(idx + 1) % order.length] as 'tree' | 'session' | 'inspector';
  return { ...state, activePane: next };
}

/** Set the colour depth (D3; the footer mode line reads it). */
export function setColorDepth(state: TuiModelState, depth: TuiColorDepth): TuiModelState {
  return state.colorDepth === depth ? state : { ...state, colorDepth: depth };
}

/** Store the server overview + taskCounts verbatim (D7, R-U04b);
 * `null` overview keeps labelled fixtures (and drops taskCounts). */
export function setOverview(state: TuiModelState, overview: TuiOverview | null, taskCounts?: TuiTaskCounts | null): TuiModelState {
  return { ...state, overview, taskCounts: overview === null ? null : (taskCounts ?? state.taskCounts) };
}

/** Store the project-files listing (R-U04b); a notice renders instead of
 * rows whenever the server refused the read. Selection clamps to size. */
export function setFiles(
  state: TuiModelState,
  files: { entries: readonly TuiFileRow[]; nextCursor: string | null; truncated: boolean } | null,
  notice?: string | null,
): TuiModelState {
  if (files === null) {
    return { ...state, files: null, filesNotice: notice ?? 'files unavailable', filesCursor: null, filesTruncated: false, filesIndex: 0, filePreview: null, filePreviewPath: null, filePreviewNotice: null };
  }
  return {
    ...state,
    files: [...files.entries],
    filesNotice: notice ?? null,
    filesCursor: files.nextCursor,
    filesTruncated: files.truncated,
    filesIndex: Math.min(state.filesIndex, Math.max(0, files.entries.length - 1)),
    ...(state.files !== null && files.entries.length === 0 ? { filePreview: null, filePreviewPath: null, filePreviewNotice: null } : {}),
  };
}

/** Move the Files selection (bounded; no-op off the Files view). */
export function moveFilesSelection(state: TuiModelState, delta: number): TuiModelState {
  if (state.view !== 'files' || state.files === null || state.files.length === 0) return state;
  const next = Math.max(0, Math.min(state.files.length - 1, state.filesIndex + delta));
  return next === state.filesIndex ? state : { ...state, filesIndex: next };
}

/** Store a file preview verbatim (R-U04b); a notice covers refusals. */
export function setFilePreview(state: TuiModelState, path: string, preview: TuiFilePreview | null, notice?: string | null): TuiModelState {
  return { ...state, filePreview: preview, filePreviewPath: path, filePreviewNotice: preview === null ? (notice ?? 'preview unavailable') : null };
}

/** Store the change-picker/server change rows (D7); null = unwired seam. */
export function setChanges(state: TuiModelState, changes: readonly TuiChangeRow[] | null): TuiModelState {
  return changes === null
    ? { ...state, changes: null }
    : { ...state, changes: changes.map((c) => ({ ...c, name: sanitize(c.name) })) };
}

/** Focus a history segment for drill-down (D5); null clears the focus. */
export function setHistoryFocus(state: TuiModelState, focus: TuiHistoryFocus | null): TuiModelState {
  return { ...state, historyFocus: focus };
}

/** Toggle the history text data-table equivalent (D5). */
export function setHistoryTableOpen(state: TuiModelState, open: boolean): TuiModelState {
  return { ...state, historyTableOpen: open };
}

/**
 * Held events for the history window (D5 source): the model's lines keep
 * the event id, timestamp, task id and the human sentence — the sentence
 * names the transition target (`from → to`). No event store exists, so
 * segments derive from those held fields only; lines without a task or
 * timestamp contribute nothing (no inference from folded/human text).
 */
function historyEventsFromState(state: TuiModelState): Array<Record<string, unknown>> {
  const events: Array<Record<string, unknown>> = [];
  for (const l of state.lines) {
    if (l.at === undefined || l.eventTaskId === undefined || l.eventTaskId === '') continue;
    const base: Record<string, unknown> = {
      id: l.id,
      createdAt: l.at,
      taskId: l.eventTaskId,
    };
    const transition = /→\s*([A-Za-z-]+)/.exec(l.text);
    if (transition !== null) {
      events.push({ ...base, kind: 'transition', payload: { to: transition[1] } });
    } else if (l.text.includes('launched')) {
      events.push({ ...base, kind: 'attempt-launched' });
    } else if (l.text.includes('exited')) {
      events.push({ ...base, kind: 'attempt-exited', payload: { reason: l.text.includes('✖') ? 'failed' : 'ok' } });
    } else if (l.text.includes('stalled') || l.text.includes('refused')) {
      events.push({ ...base, kind: 'attempt-stalled' });
    } else if (l.text.includes('review')) {
      events.push({ ...base, kind: 'review-queue' });
    }
  }
  return events;
}

/** All (actor, segment) pairs in the current history window, in order. */
export function historySegmentsOf(state: TuiModelState, nowMs: number): Array<{ actor: string; segmentIndex: number }> {
  const holder = state.architects.find((a) => a.live)?.holder ?? null;
  const rows = historyRowsFromEvents(historyEventsFromState(state), nowMs, undefined, holder ? { architectHolder: holder } : undefined);
  const out: Array<{ actor: string; segmentIndex: number }> = [];
  for (const r of rows) r.segments.forEach((_, i) => out.push({ actor: r.actor, segmentIndex: i }));
  return out;
}

/**
 * Walk the history segment focus by `delta` (D5 drill-down): from no focus,
 * +1 lands on the first segment of the selected task's actor (else the
 * first row); the walk clamps at both ends. Focus is what `historyRows`
 * renders the source-events drill-down for.
 */
export function moveHistoryFocus(state: TuiModelState, nowMs: number, delta: number): TuiModelState {
  const segs = historySegmentsOf(state, nowMs);
  if (segs.length === 0) return state.historyFocus === null ? state : { ...state, historyFocus: null };
  const cur = state.historyFocus === null
    ? -1
    : segs.findIndex((s) => s.actor === state.historyFocus?.actor && s.segmentIndex === state.historyFocus?.segmentIndex);
  let next: number;
  if (cur < 0) {
    next = delta >= 0 ? 0 : segs.length - 1;
    if (delta >= 0) {
      const sel = state.selectedTaskId ?? null;
      // Actor labels are `Worker · <taskId>` (historyRowsFromEvents); a raw
      // task id such as `t1` never matches, so compare the suffixed form.
      const at = sel === null ? -1 : segs.findIndex((s) => s.actor === `Worker · ${sel}`);
      if (at >= 0) next = at;
    }
  } else {
    next = Math.min(segs.length - 1, Math.max(0, cur + delta));
  }
  const target = segs[next] as { actor: string; segmentIndex: number };
  return { ...state, historyFocus: { actor: target.actor, segmentIndex: target.segmentIndex } };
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

/** Layout at a terminal width (tui-mission-control-v2 D2): ≥160 wide (full
 * mockup), 120–159 medium (right pane behind the `T` toggle), 100–119
 * standard (one pane + switcher), <100 narrow (one pane). The legacy pane
 * ids map onto the mockup regions: tasks=left tree, detail=centre session,
 * events=right inspector, log=centre log. */
export function layoutForCols(cols: number): TuiMcLayout {
  const all: readonly TuiMcPaneId[] = ['tasks', 'detail', 'log', 'events'];
  if (cols >= 160) return { pane: 'tasks', visiblePanes: all, tabbedPanes: all, widePanes: all, mode: 'wide' };
  if (cols >= 120) return { pane: 'tasks', visiblePanes: ['tasks', 'detail', 'log'], tabbedPanes: all, widePanes: all, mode: 'medium' };
  if (cols >= 100) return { pane: 'tasks', visiblePanes: ['tasks'], tabbedPanes: all, widePanes: all, mode: 'standard' };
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
  // tui-idle-no-repaint: a sample that reads the same on screen keeps the
  // state object, so jitter below display precision never repaints.
  return sameJson(machineShown(state.machine), machineShown(machine)) ? state : { ...state, machine };
}

/** The machine fields at the precision the RESOURCES rows print them.
 * shortcut: compares the printed percent, not the gauge cell boundary; a
 * sub-percent move that flips one bar cell waits for the next visible change. */
function machineShown(m: TuiMachineReading | null): unknown {
  if (m === null) return null;
  const temp = (m as TuiMachineReading & { tempC?: number | null }).tempC;
  return [
    pctText(m.cpuPct), m.load1 === null || !Number.isFinite(m.load1) ? null : m.load1.toFixed(1),
    pctText(m.memUsedPct), sizeText(m.memUsedMb), sizeText(m.memTotalMb), pctText(m.swapPct), m.pressure ?? null,
    pctText(m.diskUsedPct), sizeText(m.diskFreeMb), sizeText(m.diskTotalMb),
    typeof temp === 'number' && Number.isFinite(temp) ? Math.round(temp) : null,
  ];
}

/** Set the scheduler capacity note (round 4 item 4): a known `A↔B` pair
 * renders `cap A↔B` in RESOURCES; null omits the cap entirely. */
export function setSystemCapacity(state: TuiModelState, capacity: string | null): TuiModelState {
  return { ...state, systemCapacity: capacity };
}

/** Set runs counters (addendum; free-vs-paid from the dashboard fallback). */
export function setRuns(state: TuiModelState, runs: TuiRunsReading | null): TuiModelState {
  return { ...state, runs };
}

/** Set the version shown after the wordmark (addendum header). */
export function setVersion(state: TuiModelState, version: string): TuiModelState {
  return { ...state, version: sanitize(version.slice(0, 24)) };
}

/** Update info from `/v1/update`; shown once per version in the header note. */
export interface UpdateInfo {
  current: string;
  latest: string;
  updateAvailable: boolean;
  url: string;
}

export function setUpdateInfo(state: TuiModelState, info: UpdateInfo | null): TuiModelState {
  return { ...state, updateInfo: info };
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
  // floated as needing the user. T04: the same states NEXT ACTION counts
  // (review, failed, blocked, escalated) — one source of truth.
  return tasks.filter((t) => needsYouStatus(t.status));
}

/** T04: a task the person must act on — review it, or inspect why it failed or is blocked. */
export function needsYouStatus(status: string): boolean {
  return status === 'awaiting-review' || status === 'failed' || status === 'blocked' || status === 'escalated';
}

/**
 * Worker state history derivation (D5): segments from consumed store
 * events only (no TUI-side inference beyond segment assembly). Per actor
 * (worker/architect), events in `[windowStart, nowMs]` sorted by time;
 * the state of each span is the task/attempt state from
 * transition/attempt events (running, review, waiting, verified, failed;
 * `leader` for the architect lease holder, shown cyan). A gap with no
 * event ≥ `TUI_HISTORY_STALE_MS` (15 min) renders idle/unknown (`?` word
 * where required) — never invented work. Segment boundaries snap to event
 * timestamps with a 1-col minimum at render.
 */
export function historyRowsFromEvents(
  events: readonly Record<string, unknown>[],
  nowMs: number,
  windowStartMs?: number,
  opts?: { architectHolder?: string | null | undefined },
): TuiHistoryRow[] {
  const dayStart = new Date(nowMs);
  dayStart.setHours(0, 0, 0, 0);
  const start = windowStartMs ?? dayStart.getTime();
  const byActor = new Map<string, Array<{ at: number; state: TuiHistoryState; id: number }>>();
  const push = (actor: string, at: number, state: TuiHistoryState, id: number): void => {
    const arr = byActor.get(actor) ?? [];
    arr.push({ at, state, id });
    byActor.set(actor, arr);
  };
  for (const event of events) {
    const kind = typeof event.kind === 'string' ? event.kind : '';
    const at = typeof event.createdAt === 'number' ? (event.createdAt as number) : null;
    const id = typeof event.id === 'number' ? (event.id as number) : 0;
    if (at === null || at < start || at > nowMs) continue;
    const payload = (event.payload !== null && typeof event.payload === 'object')
      ? (event.payload as Record<string, unknown>) : {};
    const taskId = typeof event.taskId === 'string' ? sanitize(event.taskId as string) : '';
    const actor = typeof event.actor === 'string' ? sanitize(event.actor as string) : '';
    if (kind === 'transition') {
      const to = typeof payload.to === 'string' ? payload.to : '';
      const who = taskId !== '' ? `Worker · ${taskId}` : actor !== '' ? actor : 'Worker';
      push(who, at, historyStateForStatus(to), id);
    } else if (kind === 'attempt-launched') {
      const who = taskId !== '' ? `Worker · ${taskId}` : actor !== '' ? actor : 'Worker';
      push(who, at, 'running', id);
    } else if (kind === 'attempt-exited') {
      const who = taskId !== '' ? `Worker · ${taskId}` : actor !== '' ? actor : 'Worker';
      const reason = typeof payload.reason === 'string' ? payload.reason : '';
      push(who, at, reason === 'failed' || reason === 'error' ? 'failed' : 'verified', id);
    } else if (kind === 'attempt-stalled' || kind === 'attempt-refused' || kind === 'transition-refused') {
      const who = taskId !== '' ? `Worker · ${taskId}` : actor !== '' ? actor : 'Worker';
      push(who, at, 'failed', id);
    } else if (kind === 'review-queue') {
      const who = taskId !== '' ? `Worker · ${taskId}` : actor !== '' ? actor : 'Worker';
      push(who, at, 'review', id);
    } else if (kind === 'integration-recorded') {
      const who = taskId !== '' ? `Worker · ${taskId}` : actor !== '' ? actor : 'Worker';
      push(who, at, 'verified', id);
    } else if (kind === 'supervision.escalated') {
      const who = taskId !== '' ? `Worker · ${taskId}` : actor !== '' ? actor : 'Worker';
      push(who, at, 'waiting', id);
    }
  }
  const rows: TuiHistoryRow[] = [];
  for (const [actor, points] of byActor) {
    points.sort((a, b) => a.at - b.at);
    const segments: TuiHistorySegment[] = [];
    let cursor = start;
    for (const p of points) {
      if (p.at > cursor) {
        const gapState: TuiHistoryState = p.at - cursor >= TUI_HISTORY_STALE_MS ? 'idle' : segments.length === 0 ? 'idle' : (segments[segments.length - 1] as TuiHistorySegment).state;
        const open = segments[segments.length - 1];
        if (open !== undefined && open.state === gapState) {
          // Carry-forward (short gap, or idle-after-idle): extend the open
          // segment across the gap instead of splitting same-state runs.
          segments[segments.length - 1] = { ...open, endMs: p.at };
        } else {
          segments.push({ state: gapState, startMs: cursor, endMs: p.at, eventIds: [] });
        }
      }
      const last = segments[segments.length - 1];
      if (last !== undefined && last.state === p.state && last.endMs === p.at) {
        // Point lands on the open same-state segment (adjacent point, or
        // carried across a short gap): keep its source event ids.
        segments[segments.length - 1] = { ...last, endMs: p.at, eventIds: [...last.eventIds, p.id] };
      } else {
        segments.push({ state: p.state, startMs: p.at, endMs: p.at, eventIds: [p.id] });
      }
      cursor = p.at;
    }
    if (nowMs > cursor) {
      const tail: TuiHistoryState = nowMs - cursor >= TUI_HISTORY_STALE_MS ? 'idle' : (segments[segments.length - 1]?.state ?? 'idle');
      const last = segments[segments.length - 1];
      if (last !== undefined && last.state === tail && nowMs - cursor < TUI_HISTORY_STALE_MS) {
        segments[segments.length - 1] = { ...last, endMs: nowMs };
      } else {
        segments.push({ state: tail, startMs: cursor, endMs: nowMs, eventIds: [] });
      }
    }
    const latest = segments.length > 0 ? (segments[segments.length - 1] as TuiHistorySegment).state : 'idle';
    rows.push({ actor, segments, latest });
  }
  // The architect lease holder leads the whole window (cyan `leader`, D5).
  if (opts?.architectHolder) {
    const holder = sanitize(opts.architectHolder);
    rows.unshift({
      actor: 'Architect',
      segments: [{ state: 'leader', startMs: start, endMs: nowMs, eventIds: [] }],
      latest: 'leader',
    });
    void holder;
  }
  return rows;
}

/** History state word for one stored status (D5 legend states). */
export function historyStateForStatus(status: string): TuiHistoryState {
  switch (status) {
    case 'running': case 'leased': case 'checkpointed': return 'running';
    case 'awaiting-review': case 'reviewed': return 'review';
    case 'failed': case 'rejected': case 'blocked': case 'escalated': return 'failed';
    case 'integrated': case 'approved-merge': return 'verified';
    case 'ready': case 'draft': case 'queued': case 'retryable': return 'waiting';
    default: return 'idle';
  }
}

/** History glyph per state (D5 legend chips carry glyph+word). */
export function historyGlyph(state: TuiHistoryState, ascii = false): string {
  if (ascii) {
    switch (state) {
      case 'running': case 'leader': return '>';
      case 'review': return '?';
      case 'waiting': return '!';
      case 'verified': return 'v';
      case 'failed': return 'x';
      default: return '-';
    }
  }
  switch (state) {
    case 'running': return '◐';
    case 'review': return '◆';
    case 'waiting': return '!';
    case 'verified': return '●';
    case 'failed': return '✖';
    case 'leader': return '◆';
    default: return '○';
  }
}

/** History right-column state word (D5); idle reads `? idle` at narrow. */
export function historyStateWord(state: TuiHistoryState): string {
  switch (state) {
    case 'running': return 'running';
    case 'review': return 'review';
    case 'waiting': return 'waiting';
    case 'verified': return 'verified';
    case 'failed': return 'failed';
    case 'leader': return 'leader';
    default: return 'idle';
  }
}

/** History segment tone (D3 mockup hues). */
export function historyTone(state: TuiHistoryState): TuiSeg['tone'] {
  switch (state) {
    case 'running': return 'running';
    case 'review': return 'review';
    case 'waiting': return 'warn';
    case 'verified': return 'done';
    case 'failed': return 'failed';
    case 'leader': return 'cyan';
    default: return 'dim';
  }
}

/** Axis tick labels for the history window (D5): `09:00 — 22:41 · live`. */
export function historyAxisLabel(state: TuiModelState, nowMs: number, rows: readonly TuiHistoryRow[]): string {
  void rows;
  const dayStart = new Date(nowMs);
  dayStart.setHours(0, 0, 0, 0);
  const fmt = (ms: number): string => new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
  const parts: string[] = [`${fmt(dayStart.getTime())} — ${fmt(nowMs)}`];
  if (state.connection === 'connected') parts.push('live');
  else parts.push(state.connection);
  return parts.join(' · ');
}

/** Timeline bar text for one history row over `cells` columns: state blocks
 * (`█`/`▒`/`░`) sized to each segment with a 1-col minimum (D5). */
export function historyBarText(row: TuiHistoryRow, cells: number, ascii = false): string {
  if (cells <= 0) return '';
  const total = row.segments.reduce((n, s) => n + Math.max(0, s.endMs - s.startMs), 0);
  if (total <= 0 || row.segments.length === 0) return '░'.repeat(cells);
  const widths = row.segments.map((s) => Math.max(1, Math.round(((s.endMs - s.startMs) / total) * cells)));
  // Trim/pad to exactly cells: shrink the widest segment first.
  let sum = widths.reduce((a, b) => a + b, 0);
  while (sum > cells) {
    let widest = 0;
    for (let i = 1; i < widths.length; i += 1) if ((widths[i] as number) > (widths[widest] as number)) widest = i;
    if ((widths[widest] as number) <= 1) break;
    widths[widest] = (widths[widest] as number) - 1;
    sum -= 1;
  }
  while (sum < cells) { widths[0] = (widths[0] as number) + 1; sum += 1; }
  const ch = (s: TuiHistoryState): string => {
    if (ascii) {
      switch (s) {
        case 'running': case 'leader': return '#';
        case 'review': case 'verified': return '+';
        case 'waiting': return '!';
        case 'failed': return 'x';
        default: return '.';
      }
    }
    // R-U05b review G: solid `█` bar for every non-idle state (the mockup
    // `.bar` segments are solid colour blocks); the right state word keeps
    // the state textual. Only idle/unknown is the hollow `░` fill.
    switch (s) {
      case 'running': case 'leader': case 'review': case 'verified': case 'waiting': case 'failed': return '█';
      default: return '░';
    }
  };
  return row.segments.map((s, i) => ch(s.state).repeat(Math.min(cells, widths[i] as number))).join('').slice(0, cells);
}

/** History timeline rows for the centre pane (D5): title + axis, one row
 * per worker/architect (label, bar, right state word), legend chips with
 * glyph+word, and — when a segment is focused — its source events below
 * (timestamps + ids; Esc steps back). Below ~24 rows the block collapses
 * to legend + current states (D2 height rule). */
export function historyRows(state: TuiModelState, width: number, budget: number, nowMs: number, ascii = false): TuiRow[] {
  const b = Math.max(1, budget);
  const out: TuiRow[] = [];
  const events = historyEventsFromState(state);
  const holder = state.architects.find((a) => a.live)?.holder ?? null;
  const rows = historyRowsFromEvents(events, nowMs, undefined, holder ? { architectHolder: holder } : undefined);
  // Round 2 item 6: one row per LIVE worker (all currently running tasks,
  // each labelled with its task id) plus the Architect row. A live worker
  // with no events in the held window still gets a row (hatched only for a
  // genuinely unknown gap); retired actors drop off the block.
  const liveActors = new Set<string>();
  for (const t of state.tasks) {
    if (t.status === 'running' || t.status === 'leased' || t.status === 'checkpointed') liveActors.add(`Worker · ${sanitize(t.id)}`);
  }
  for (const a of state.agents) {
    if (a.state === 'running') liveActors.add(`Worker · ${sanitize(a.taskId)}`);
  }
  const shown = rows.filter((r) => r.actor === 'Architect' || liveActors.has(r.actor)).map((r) => {
    if (!liveActors.has(r.actor)) return r;
    // A live task's held row is its CURRENT state (round 2 item 6): the
    // discovery tail of a stale row reads `idle` for what may be a worker
    // running right now, and the bar's segments are discovery paths, not
    // the worker's own today. Re-anchor the row to the held line fields
    // only: the whole day from the task's own createdAt (known) to now is
    // the live state — solid `█`, never hatched, never a stale tail. The
    // unknown gap before creation stays `░` (genuinely unknown).
    const task = state.tasks.find((t) => `Worker · ${sanitize(t.id)}` === r.actor);
    if (task === undefined) return r;
    const latest = historyStateForStatus(task.status);
    const dayStart = new Date(nowMs); dayStart.setHours(0, 0, 0, 0);
    const begin = Math.max(dayStart.getTime(), Math.min(nowMs, task.createdAt ?? task.updatedAt ?? dayStart.getTime()));
    const segments: TuiHistorySegment[] = [];
    if (begin > dayStart.getTime()) segments.push({ state: 'idle', startMs: dayStart.getTime(), endMs: begin, eventIds: [] });
    segments.push({ state: latest, startMs: begin, endMs: nowMs, eventIds: [] });
    return { ...r, segments, latest };
  });
  for (const actor of liveActors) {
    if (!shown.some((r) => r.actor === actor)) {
      const dayStart = new Date(nowMs); dayStart.setHours(0, 0, 0, 0);
      const task = state.tasks.find((t) => `Worker · ${sanitize(t.id)}` === actor);
      const st = state.tasks.find((t) => `Worker · ${sanitize(t.id)}` === actor)?.status;
      const latest = historyStateForStatus(st ?? 'running');
      const startMs = task !== undefined ? Math.max(dayStart.getTime(), Math.min(nowMs, task.createdAt ?? task.updatedAt ?? dayStart.getTime())) : dayStart.getTime();
      shown.push({ actor, segments: [{ state: latest, startMs, endMs: nowMs, eventIds: [] }], latest });
    }
  }
  out.push(sectionTitleRow('WORKER STATE HISTORY', historyAxisLabel(state, nowMs, shown), width));
  if (b < 8) {
    // Collapsed (D2 height rule): legend + current states only.
    out.push({ segs: truncateSegs([{ text: 'history collapsed (short terminal) — ', tone: 'dim' }, { text: shown.map((r) => `${r.actor} ${historyStateWord(r.latest)}`).join(' · ') || 'no workers', tone: 'plain' }], width) });
    return out;
  }
  const labelW = Math.min(24, Math.max(16, ...shown.map((r) => displayWidth(r.actor))));
  const rightW = 11;
  const barW = Math.max(4, width - labelW - rightW - 2);
  for (const r of shown.slice(0, Math.max(0, b - 3))) {
    const bar = historyBarText(r, barW, ascii);
    out.push({
      segs: truncateSegs([
        { text: `${padTo(r.actor, labelW)} `, tone: 'name' },
        { text: bar, tone: historyTone(r.latest) },
        { text: ' ', tone: 'idle' },
        { text: historyStateWord(r.latest), tone: historyTone(r.latest), bold: true },
      ], width),
    });
  }
  if (shown.length === 0) out.push({ segs: [{ text: '(no worker events in window)', tone: 'dim' }] });
  // Axis ticks (D5): hourly-ish labels across the bar.
  const dayStart = new Date(nowMs);
  dayStart.setHours(0, 0, 0, 0);
  const fmt = (ms: number): string => new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
  const ticks: string[] = [];
  for (let h = 0; h <= 24; h += 3) ticks.push(fmt(dayStart.getTime() + h * 3_600_000));
  out.push({ segs: truncateSegs([{ text: `${' '.repeat(labelW + 1)}${ticks.join('  ')}`, tone: 'dim' }], width) });
  // Legend (G): glyph + word, never colour alone (D5/D3). T06: plain
  // glyphs (no `▢` frame) and the chips wrap onto a second row instead of
  // overrunning a narrow pane; `Idle / unknown` shortens to `Idle` first.
  const legendWords = (idle: string): Array<[TuiHistoryState, string]> => [['running', 'Running'], ['review', 'Review'], ['waiting', 'Waiting'], ['verified', 'Verified'], ['failed', 'Failed'], ['idle', idle]];
  const chipText = (st: TuiHistoryState, word: string): string => `${ascii ? historyGlyph(st, ascii) : st === 'idle' ? '░' : '█'} ${word}`;
  const legendW = (items: Array<[TuiHistoryState, string]>): number => items.reduce((n, [st, w], i) => n + (i > 0 ? 2 : 0) + displayWidth(chipText(st, w)), 0);
  const legend = legendW(legendWords('Idle / unknown')) <= width ? legendWords('Idle / unknown') : legendWords('Idle');
  let legendSegs: TuiSeg[] = [];
  let legendRowW = 0;
  for (const [st, word] of legend) {
    const text = chipText(st, word);
    const w = displayWidth(text);
    if (legendRowW > 0 && legendRowW + 2 + w > width) {
      out.push({ segs: truncateSegs(legendSegs, width) });
      legendSegs = [];
      legendRowW = 0;
    }
    if (legendRowW > 0) { legendSegs.push({ text: '  ', tone: 'idle' }); legendRowW += 2; }
    legendSegs.push({ text, tone: historyTone(st) });
    legendRowW += w;
  }
  if (legendSegs.length > 0) out.push({ segs: truncateSegs(legendSegs, width) });
  // Drill-down (D5): the focused segment's source events (ids + times).
  const focus = state.historyFocus;
  if (focus !== null) {
    const row = rows.find((r) => r.actor === focus.actor);
    const seg = row?.segments[focus.segmentIndex];
    if (row !== undefined && seg !== undefined) {
      out.push({ segs: truncateSegs([{ text: `${seg.state} ${new Date(seg.startMs).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })}–${new Date(seg.endMs).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })} · source events`, tone: 'label', bold: true }], width) });
      const mine = state.lines.filter((l) => seg.eventIds.includes(l.id));
      if (mine.length === 0) out.push({ segs: [{ text: '(no source events in window)', tone: 'dim' }] });
      for (const l of mine.slice(0, Math.max(0, b - out.length))) {
        const when = typeof l.at === 'number' ? new Date(l.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }) : '';
        out.push({ segs: truncateSegs([{ text: `#${l.id} ${when} ${l.text}`, tone: 'plain' }], width) });
      }
    }
  }
  return out.slice(0, b);
}

/** Text data-table equivalent of the history timeline (D5/brand-guide §05):
 * `actor start–end state` rows, reachable via the table toggle. */
export function historyTableRows(state: TuiModelState, width: number, budget: number, nowMs: number): TuiRow[] {
  const b = Math.max(1, budget);
  const out: TuiRow[] = [{ segs: truncateSegs([{ text: 'WORKER STATE HISTORY (data table)', tone: 'label', bold: true }], width) }];
  const events = historyEventsFromState(state);
  const holder = state.architects.find((a) => a.live)?.holder ?? null;
  const rows = historyRowsFromEvents(events, nowMs, undefined, holder ? { architectHolder: holder } : undefined);
  const fmt = (ms: number): string => new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
  for (const r of rows) {
    for (const s of r.segments) {
      if (out.length >= b) break;
      out.push({ segs: truncateSegs([{ text: `${r.actor} ${fmt(s.startMs)}–${fmt(s.endMs)} ${historyStateWord(s.state)}`, tone: historyTone(s.state) }], width) });
    }
  }
  if (rows.length === 0) out.push({ segs: [{ text: '(no worker events in window)', tone: 'dim' }] });
  return out.slice(0, b);
}

/**
 * KPI strip tiles (D1/D3): exactly seven — Running, In review, Waiting,
 * Failed, Integrated today, First-pass rate, Free quota — label over value
 * over subtext, sourced only from the server `overview`. An unsourced KPI
 * renders `—` with its label, never an invented number; worker
 * utilisation shows the active count with capacity `—` when unknown.
 */
export function kpiTiles(state: TuiModelState): Array<{ label: string; value: string; sub: string; tone: TuiSeg['tone'] }> {
  const o = state.overview;
  const counts = state.taskCounts;
  const num = (v: number | null | undefined): string => v === null || v === undefined || !Number.isFinite(v) ? '—' : String(Math.round(v));
  const count = (status: string): string => (counts === null ? '—' : String(counts[status] ?? 0));
  // R-U04b verbatim tiles (buildOverview): review queue age/count, first-
  // pass counts, worker utilisation, free-quota headroom, integrations.
  const reviewQ = o?.reviewQueue ?? null;
  const firstPass = o?.firstPassRate ?? null;
  const workers = o?.workerUtilisation ?? null;
  const quota = o?.freeQuotaHeadroom ?? null;
  const integrations = o?.integrations ?? null;
  const quotaSub = quota === null ? '—'
    : quota.length === 0 ? 'no accounts'
      : `${quota.length} account${quota.length === 1 ? '' : 's'}`;
  // R-U05b review D: mockup-shape captions from the same server fields —
  // `of N worker slots`, `oldest 18m`, `resets 15:00`, `last 25 reviews`.
  // A field the server never sent stays `—` + `no data`; nothing is derived
  // or invented client-side.
  const waitingN = count('queued') === '—' || count('ready') === '—' ? null : (counts?.queued ?? 0) + (counts?.ready ?? 0);
  const oldestWaiting = ((): { id: string } | null => {
    let best: { id: string; at: number } | null = null;
    for (const t of state.tasks) {
      if (t.status !== 'queued' && t.status !== 'ready') continue;
      const at = t.createdAt ?? t.updatedAt;
      if (at === undefined) continue;
      if (best === null || at < best.at) best = { id: t.id, at };
    }
    return best;
  })();
  const failedN = counts === null ? null : (counts.failed ?? 0);
  // T03: `failed` is terminal (retries used up); only a `retryable` task
  // has a retry queued, so only that state may claim one.
  const retryQueued = counts?.retryable ?? 0;
  // T03: a missing review-queue reading falls back to the per-status count
  // the header counters read, so the card never says `—` beside `◆0`.
  const reviewN = reviewQ !== null ? reviewQ.count : counts === null ? null : (counts['awaiting-review'] ?? 0);
  const trend = integrations?.trend ?? [];
  const todayN = integrations === null ? null : integrations.today;
  const yesterdayN = trend.length >= 2 ? (trend[trend.length - 2]?.count ?? null) : null;
  const firstRow = quota === null || quota.length === 0 ? undefined : quota[0];
  const firstReset = (firstRow as (typeof firstRow & { resetAt?: string | null }) | undefined)?.resetAt;
  const quotaReset = firstReset ? new Date(firstReset).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }) : null;
  return [
    // Round-4 item 6: unknown capacity drops the dangling "of —" —
    // "workers 4 of — slots" is nonsense; the count still reads.
    { label: 'Running', value: workers === null ? count('running') : String(workers.active), sub: workers === null ? 'no data' : workers.capacity === null ? `workers ${workers.active}` : `of ${workers.capacity} worker slots`, tone: 'running' },
    { label: 'In review', value: num(reviewN), sub: reviewN === null ? 'no data' : reviewN === 0 ? 'none waiting' : reviewQ !== null && reviewQ.oldestAgeMs !== null ? `oldest ${briefDurationLabel(reviewQ.oldestAgeMs)}` : `${reviewN} to review`, tone: 'review' },
    { label: 'Waiting', value: waitingN === null ? '—' : String(waitingN), sub: waitingN === null ? 'no data' : waitingN === 0 ? 'none waiting' : oldestWaiting !== null ? `oldest ${sanitize(oldestWaiting.id)}` : `${waitingN} waiting`, tone: 'warn' },
    { label: 'Failed', value: count('failed'), sub: retryQueued > 0 ? `${retryQueued} ${retryQueued === 1 ? 'retry' : 'retries'} queued` : failedN === null ? 'no data' : failedN === 0 ? 'no failures' : 'retries used up', tone: 'failed' },
    { label: 'Integrated today', value: num(todayN), sub: todayN === null || yesterdayN === null ? 'no data' : `${todayN - yesterdayN > 0 ? '▲ +' : todayN - yesterdayN < 0 ? '▼ ' : '= '}${todayN - yesterdayN} vs yesterday`, tone: 'done' },
    { label: 'First-pass rate', value: firstPass === null ? '—' : `${firstPass.passed}/${firstPass.decided}`, sub: firstPass === null ? 'no data' : `last ${firstPass.decided} reviews`, tone: 'cyan' },
    { label: 'Free quota', value: firstRow === undefined || firstRow.remaining === null || firstRow.remaining === undefined ? '—' : `${firstRow.remaining}${firstRow.unit ? ` ${firstRow.unit}` : ''}`, sub: quotaReset !== null ? `resets ${quotaReset}` : quotaSub, tone: 'ready' },
  ];
}

/** KPI cell widths: near-even split of `width` across the 7 framed tiles
 * (R-U05b review D): remainder goes to the leftmost tiles. */
export function kpiCellWidths(width: number): number[] {
  const n = 7;
  const base = Math.max(1, Math.floor(width / n));
  const rem = Math.max(0, width - base * n);
  return Array.from({ length: n }, (_, i) => base + (i < rem ? 1 : 0));
}

/**
 * KPI strip rows (D1 + R-U05b review D + round 2 items 1–2): seven
 * ADJOINING tiles sharing one border grid (`┌─┬─┐│…│└─┴─┘`) at ≥120 — the
 * mockup's `border-right` tiles — with the value line in the tile's state
 * colour and bold (running `#60A5FA`, review `#C4B5FD`, waiting `#FBBF24`,
 * failed `#FDA4AF`, integrated `#34D399`, first-pass/free-quota cyan
 * `#67E8F9`). At narrower widths the strip collapses to one labelled row per
 * tile group so no tile is ever clipped mid-word (D2).
 */
export function kpiStripRows(state: TuiModelState, width: number): TuiRow[] {
  const tiles = kpiTiles(state);
  if (width >= 120) {
    // Shared verticals between adjoining tiles are extra columns on top of
    // the tile widths, so the tiles split `width - (n-1)` (round 2 item 1).
    const widths = kpiCellWidths(Math.max(tiles.length, width - (tiles.length - 1)));
    const g = paneFrameGlyphs();
    const edgesForTile = (i: number): PaneEdgeSides => (i === 0 ? 'left' : i === tiles.length - 1 ? 'right' : 'none');
    const borderRow = (side: 'top' | 'bottom'): TuiSeg[] => {
      const segs: TuiSeg[] = [];
      tiles.forEach((_, i) => {
        if (i > 0) segs.push({ text: side === 'top' ? g.ht : g.hb, tone: 'border' });
        segs.push(...paneBorderRow(Math.max(2, widths[i] as number), side, TUI_ASCII, edgesForTile(i)).segs);
      });
      return segs;
    };
    const tiled = (pick: (t: (typeof tiles)[number]) => TuiSeg): TuiSeg[] => {
      const segs: TuiSeg[] = [];
      tiles.forEach((t, i) => {
        const w = Math.max(2, widths[i] as number);
        const edges = edgesForTile(i);
        if (i > 0) segs.push({ text: g.v, tone: 'border' });
        const cell = pick(t);
        const innerWAvail = Math.max(1, w - paneEdgeCount(edges));
        const inner = truncateSegs([cell], innerWAvail);
        const innerW = inner.reduce((n, s) => n + displayWidth(s.text), 0);
        const row: TuiSeg[] = [...inner, { text: ' '.repeat(Math.max(0, innerWAvail - innerW)), tone: 'idle' }];
        // The shared vertical for tile i is emitted by the join above (i>0);
        // each tile itself contributes its owned edges.
        if (edges === 'both' || edges === 'left') row.unshift({ text: g.v, tone: 'border' });
        if (edges === 'both' || edges === 'right') row.push({ text: g.v, tone: 'border' });
        segs.push(...row);
      });
      return segs;
    };
    const labelSegs = tiled((t) => ({ text: t.label.toUpperCase(), tone: 'dim' }));
    const valueSegs = tiled((t) => ({ text: t.value, tone: t.tone, bold: true }));
    const subSegs = tiled((t) => ({ text: t.sub, tone: 'dim' }));
    return [
      { segs: truncateSegs(borderRow('top'), width) },
      { segs: truncateSegs(labelSegs, width) },
      { segs: truncateSegs(valueSegs, width) },
      { segs: truncateSegs(subSegs, width) },
      { segs: truncateSegs(borderRow('bottom'), width) },
    ];
  }
  // Narrow: one row, tiles as `Label value` groups (subtext dropped whole;
  // labels shorten below 110 cols so all seven tiles stay whole, D2).
  const short = width < 110;
  const labelOf = (t: { label: string }): string => {
    if (!short) return t.label;
    switch (t.label) {
      case 'Running': return 'Run';
      case 'In review': return 'Review';
      case 'Waiting': return 'Wait';
      case 'Failed': return 'Fail';
      case 'Integrated today': return 'Today';
      case 'First-pass rate': return 'Pass';
      case 'Free quota': return 'Quota';
      default: return t.label;
    }
  };
  const segs: TuiSeg[] = [];
  tiles.forEach((t, i) => {
    if (i > 0) segs.push({ text: ' · ', tone: 'dim' });
    segs.push({ text: `${labelOf(t)} `, tone: 'dim' }, { text: t.value, tone: t.tone, bold: true });
  });
  return [{ segs: truncateSegs(segs, width) }];
}

/** View-tab row (D1 + R-U05b review C): `1 Overview` … `7 Files` with
 * muted counts (Tasks/Agents/Providers/Review/Specs) from the server
 * overview (or the labelled derived counts on the fixture path). The
 * active tab is the mockup `.tab.on` (raised field + underline + bold
 * ready); the `/ search …` field sits plain at right. */
export function viewTabRow(state: TuiModelState, width: number): TuiRow {
  const counts = tabCountsFor(state);
  // T02: every tab is a fixed cell — ` 1 Overview ` idle, `[1 Overview]`
  // selected — so no tab moves when the selection changes and the
  // selection reads without colour. Labels shorten in steps until all
  // seven tabs fit the width (80 columns included).
  const tiers: ReadonlyArray<Partial<Record<TuiViewId, string>>> = [
    {},
    { providers: 'Prov', review: 'Rev' },
    { tasks: 'Task', agents: 'Agt', providers: 'Prov', review: 'Rev', specs: 'Spec', files: 'File' },
  ];
  const countText = (n: number | null | undefined): string => n === null || n === undefined ? '' : ` ${n > 999 ? '999+' : n}`;
  const cellsFor = (short: Partial<Record<TuiViewId, string>>): string[] => TUI_VIEW_ORDER.map((v, i) => `${i + 1} ${short[v] ?? TUI_VIEW_LABELS[v]}${countText(counts[v])}`);
  const cellsW = (cells: readonly string[]): number => cells.reduce((n, c) => n + displayWidth(c) + 2, 0);
  const cells = tiers.map(cellsFor).find((c) => cellsW(c) <= width) ?? cellsFor(tiers[tiers.length - 1] as Partial<Record<TuiViewId, string>>);
  const segs: TuiSeg[] = [];
  TUI_VIEW_ORDER.forEach((v, i) => {
    const text = cells[i] as string;
    if (v === state.view) segs.push({ text: `[${text}]`, tone: 'ready', bold: true, bg: 'raised', underline: true });
    else segs.push({ text: ` ${text} `, tone: 'secondary' });
  });
  const searchTxt = state.searching ? `/ ${state.searchText || 'search tasks…'}` : '/  search tasks, specs, files, agents…';
  // Round-4 item 3: a plain "/ query" field at the right of the tab row —
  // the stray `▢` end-glyphs read as garbage, not a frame.
  const usedW = segs.reduce((n, s) => n + displayWidth(s.text), 0);
  const inserted: TuiSeg[] = [...segs];
  // The full field leaves ~2 cols of margin; admit it only when the
  // whole text fits without stealing tab space.
  if (usedW + 2 + displayWidth(searchTxt) <= width) {
    inserted.push({ text: ' '.repeat(Math.max(1, width - usedW - displayWidth(searchTxt))), tone: 'idle' });
    inserted.push({ text: searchTxt, tone: state.searching ? 'ready' : 'dim' });
  }
  return { segs: truncateSegs(inserted, width) };
}

/** Tab counts (D7): server overview verbatim; on the fixture path the
 * labelled derived counts from the task list (never presented as live). */
export function tabCountsFor(state: TuiModelState): Partial<Record<TuiViewId, number | null>> {
  const c = (pred: (s: string) => boolean): number => state.tasks.filter((t) => pred(t.status)).length;
  const review = state.overview?.reviewQueue !== null && state.overview?.reviewQueue !== undefined
    ? state.overview.reviewQueue.count
    : c((s) => s === 'awaiting-review');
  return {
    tasks: state.tasks.length,
    agents: state.agents.length,
    providers: state.providers.length,
    review,
    specs: state.changes?.length ?? null,
    files: state.files?.length ?? null,
  };
}

/** Compact OpenSpec changes pane (R-U05b review E): section title with
 * `N open` meta, at most 4 rows (`▰▱` bar + name + `a/b`, archive-ready
 * rows carry a tick), then `+ N more · M Specs` when truncated. */
export function changesPaneRows(state: TuiModelState, width: number, budget: number): TuiRow[] {
  void budget;
  const out: TuiRow[] = [];
  if (state.changes === null) {
    // No source wired (or nothing loaded yet): honest unavailable line,
    // never fabricated rows. The live TUI feeds this from
    // GET /v1/spec/changes?project=… (R-U03b, wired round 3).
    out.push(sectionTitleRow('OPENSPEC CHANGES', '', width));
    out.push({ segs: [{ text: 'changes unavailable', tone: 'dim' }] });
    return out;
  }
  const openCount = state.changes.filter((c) => c.archived !== true).length;
  out.push(sectionTitleRow('OPENSPEC CHANGES', `${openCount} open`, width));
  for (const ch of state.changes.slice(0, 4)) {
    const total = Math.max(1, ch.total);
    const filled = Math.min(total, Math.max(0, Math.round((ch.done / total) * 5)));
    const bar = `${'▰'.repeat(filled)}${'▱'.repeat(Math.max(0, 5 - filled))}`;
    const ready = ch.archiveReady === true;
    out.push({
      segs: truncateSegs([
        { text: `${bar} `, tone: ready ? 'done' : 'running' },
        { text: sanitize(ch.name), tone: 'plain' },
        { text: ` ${ch.done}/${ch.total}`, tone: 'dim' },
        ...(ready ? [{ text: ' ✓ archive', tone: 'done' as const }] : []),
      ], width),
    });
  }
  if (state.changes.length === 0) out.push({ segs: [{ text: '(no open changes)', tone: 'dim' }] });
  if (state.changes.length > 4) {
    out.push({
      segs: truncateSegs([
        { text: `  + ${state.changes.length - 4} more · `, tone: 'dim' },
        { text: String(state.changes.length), tone: 'ready' },
        { text: ' Specs', tone: 'dim' },
      ], width),
    });
  }
  return out;
}

/** Compact VIEWS grid (R-U05b review E): 3 columns — `1 Overview 2 Tasks 3 Agents` /
 * `4 Providers 5 Review 6 Specs` / `7 Files`. Active view is bold; the frame
 * still carries the tab row, so this is a discoverability aid only. */
export function viewsGridRows(state: TuiModelState, width: number): TuiRow[] {
  const out: TuiRow[] = [sectionTitleRow('VIEWS', '', width)];
  const cell = (i: number, v: TuiViewId): string => {
    const active = v === state.view;
    return active ? `[${i + 1} ${TUI_VIEW_LABELS[v]}]` : `${i + 1} ${TUI_VIEW_LABELS[v]}`;
  };
  const tone = (v: TuiViewId): TuiSeg['tone'] => (v === state.view ? 'ready' : 'secondary');
  const row = (indices: number[]): TuiRow => {
    const segs: TuiSeg[] = [];
    indices.forEach((idx, j) => {
      const v = TUI_VIEW_ORDER[idx] as TuiViewId;
      if (j > 0) segs.push({ text: '  ', tone: 'idle' });
      segs.push({ text: cell(idx, v), tone: tone(v), bold: v === state.view });
    });
    return { segs: truncateSegs(segs, width) };
  };
  out.push(row([0, 1, 2]));
  out.push(row([3, 4, 5]));
  out.push(row([6]));
  return out;
}

/** Command line row (D1): `›` prompt with inline suggestions; typing a
 * palette command here routes like `:` (the palette overlay owns the text
 * when open — see frameRows). */
export function commandLineRow(state: TuiModelState, width: number): TuiRow {
  const hints = ':new-task  :approve  :spec';
  const prompt = state.paletteOpen ? `› ${state.paletteText}` : '› Enter a command, or focus a session…';
  const segs: TuiSeg[] = [
    { text: '› ', tone: 'ready', bold: true },
    { text: prompt.replace(/^›\s*/, ''), tone: 'dim' },
  ];
  const used = segs.reduce((n, s) => n + displayWidth(s.text), 0);
  if (used + 2 + displayWidth(hints) <= width) {
    segs.push({ text: ' '.repeat(Math.max(1, width - used - displayWidth(hints))), tone: 'idle' });
    segs.push({ text: hints, tone: 'secondary' });
  }
  return { segs: truncateSegs(segs, width) };
}

/**
 * Pane-switcher row (D2; 100–119 and <100): names every pane
 * (`tree · session · inspector`), the active one marked, so Tab-cycling
 * is discoverable without colour alone.
 */
export function paneSwitcherRow(state: TuiModelState, width: number): TuiRow {
  const names: Array<'tree' | 'session' | 'inspector'> = ['tree', 'session', 'inspector'];
  const segs: TuiSeg[] = [{ text: 'pane: ', tone: 'dim' }];
  names.forEach((p, i) => {
    if (i > 0) segs.push({ text: ' · ', tone: 'dim' });
    const active = p === state.activePane;
    segs.push({ text: active ? `[${p}]` : p, tone: active ? 'ready' : 'secondary', bold: active });
  });
  segs.push({ text: '  Tab cycles · Enter focuses', tone: 'dim' });
  return { segs: truncateSegs(segs, width) };
}

/** Footer mode line (D1/D3): right-aligned `truecolor · reduced-motion off
 * · 160×44`; under NO_COLOR reads `no-colour`, reduced motion `on`. */
export function modeLineText(state: TuiModelState, cols: number, rows: number): string {
  const depth = state.noColor ? 'no-colour' : colorDepthLabel(state.colorDepth);
  const motion = state.reducedMotion ? 'reduced-motion on' : 'reduced-motion off';
  return `${depth} · ${motion} · ${cols}×${rows}`;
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

/** Relative age from ms: `3m ago`, `2h 5m ago`, `45s ago` (addendum tree).
 * Future timestamps (demo seed fixed epoch later than now) clamp to `0s
 * ago` — never a negative age (R-U05b review K). */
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

/** Open/close the global-search overlay (`/` — server search, 4.3/R-U01b).
 *  Kept in sync with `searching` (the MC2 caller shape). */
export function setSearchOpen(state: TuiModelState, open: boolean): TuiModelState {
  if (!open) return { ...state, searching: false, searchOpen: false, searchText: '', searchIndex: 0, searchGroups: null, searchState: null };
  return { ...state, searching: true, searchOpen: true };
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

/** Record loaded search groups (server rows are inert text). `null`
 * records the absent/failed read — the overlay shows the honest
 * unavailable/failed line, never fabricated rows. */
export function setSearchGroups(
  state: TuiModelState,
  groups: readonly TuiSearchGroup[] | null,
  searchState: 'idle' | 'loading' | 'error' = 'idle',
): TuiModelState {
  return { ...state, searchGroups: groups, searchState, searchIndex: 0 };
}

/** Flat activatable rows across groups, in group order. */
export function searchFlatRows(state: TuiModelState): readonly (TuiSearchGroup & { row: TuiSearchRow })[] {
  const out: (TuiSearchGroup & { row: TuiSearchRow })[] = [];
  for (const g of state.searchGroups ?? []) {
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

/** Human conversation entries (round 2 item 5): only note/progress/
 * checkpoint text reaches a message card — raw `ctrl …` transition bodies
 * (kind `transition`) stay in the detail timeline/history, never a card. */
export function humanConversationEntries(entries: readonly TuiConversationEntry[]): TuiConversationEntry[] {
  return entries.filter((e) => e.kind === 'note' || e.kind === 'progress' || e.kind === 'checkpoint');
}

/** Conversation block rows for the detail column (empty until loaded). */
export function conversationRowsFor(state: TuiModelState, taskId: string, width: number, maxEntries: number): TuiRow[] {
  if (state.conversationTaskId !== taskId) return [];
  const out: TuiRow[] = [{ segs: [{ text: 'conversation', tone: 'label', bold: true }] }];
  const entries = state.conversationEntries;
  if (entries === null) return [...out, { segs: [{ text: 'conversation unavailable', tone: 'dim' }] }];
  const human = humanConversationEntries(entries);
  if (human.length === 0) return [...out, { segs: [{ text: 'No conversation yet · Enter to steer', tone: 'dim' }] }];
  for (const e of human.slice(-Math.max(3, maxEntries))) {
    out.push({ segs: truncateSegs([{ text: conversationLine(e), tone: e.kind === 'note' ? 'accent' : 'plain' }], width) });
  }
  return out;
}

/** Focus Chat Mode (R-I05 chat surface) -------------------------------------------------- */

/** Begin Focus Chat Mode for a task: active pane, selected task, empty input/scroll. */
export function beginChat(state: TuiModelState, taskId: string): TuiModelState {
  return {
    ...state,
    chatMode: true,
    chatTaskId: taskId,
    chatInput: '',
    chatScroll: 0,
    approvalMessage: null,
  };
}

/** Cancel Focus Chat Mode: reset chat fields, back to normal Mission Control view. */
export function cancelChat(state: TuiModelState): TuiModelState {
  if (!state.chatMode && state.chatInput === '' && state.chatTaskId === null && state.chatScroll === 0) return state;
  return {
    ...state,
    chatMode: false,
    chatTaskId: null,
    chatInput: '',
    chatScroll: 0,
    approvalMessage: null,
  };
}

/** Type into the chat input: oneLine sanitised, capped at STEER_NOTE_MAX (2000 chars). */
export function setChatInput(state: TuiModelState, text: string): TuiModelState {
  return { ...state, chatInput: oneLine(text).slice(0, STEER_NOTE_MAX) };
}

/** Scroll the conversation by delta: up grows the scroll offset (toward history),
 * down shrinks it; clamped at 0 (tail) and the entry count minus one. */
export function scrollChat(state: TuiModelState, delta: number): TuiModelState {
  const max = Math.max(0, state.chatTaskId === null ? 0 : state.conversationEntries === null ? 0 : state.conversationEntries.length - 1);
  const next = Math.min(max, Math.max(0, state.chatScroll - delta));
  return next === state.chatScroll ? state : { ...state, chatScroll: next };
}

/** Enter: submit the chat input. Empty/refusal returns `send: null`; non-empty
 * clears input and returns the send intent for the app to post via sendNote. */
export function submitChat(state: TuiModelState): { state: TuiModelState; send: { taskId: string; text: string } | null } {
  if (!state.chatMode || state.chatTaskId === null) return { state, send: null };
  const text = state.chatInput.trim();
  if (text === '') return { state, send: null };
  return { state: { ...state, chatInput: '', chatScroll: 0 }, send: { taskId: state.chatTaskId, text } };
}

/** Footer input line for chat mode: `chat t1 › text▏`, tail-clipped to `width`. */
export function chatPromptText(state: TuiModelState, width: number): string {
  if (!state.chatMode || state.chatTaskId === null) return '';
  const head = `chat ${sanitize(state.chatTaskId)} › `;
  const room = Math.max(1, width - displayWidth(head) - 1);
  const tail = [...state.chatInput].slice(-room).join('');
  return `${head}${tail}▏`;
}

/** Render the Focus Chat Mode centre pane: header row, conversation entries
 * (owner/worker tones, newest last), "No conversation yet" or "No task
 * selected" states, plus the bottom input hint row. Height caps visible rows. */
export function chatRowsFor(state: TuiModelState, width: number, height: number): TuiRow[] {
  const w = Math.max(1, width | 0);
  const h = Math.max(1, height | 0);
  const out: TuiRow[] = [];

  // No task selected: honest empty state.
  if (state.chatTaskId === null) {
    out.push({ segs: [{ text: 'No task selected', tone: 'dim' }] });
    out.push({ segs: [{ text: 'Open a task and press `c` to open Focus Chat Mode.', tone: 'dim' }] });
    return out;
  }

  const task = state.tasks.find((t) => t.id === state.chatTaskId);
  const header = task === undefined
    ? `chat ${sanitize(state.chatTaskId)} · unknown`
    : `chat ${sanitize(state.chatTaskId)} · ${sanitize(task.status)}`;
  out.push({ segs: [{ text: header, tone: 'label', bold: true }] });
  if (task !== undefined && isTerminalStatus(task.status)) {
    out.push({ segs: [{ text: 'task is terminal; no further worker attempt will read a note', tone: 'warn' }] });
  }

  const entries = state.conversationEntries === null
    ? null
    : state.conversationTaskId === state.chatTaskId
      ? humanConversationEntries(state.conversationEntries)
      : [];

  if (entries === null) {
    out.push({ segs: [{ text: 'conversation unavailable', tone: 'dim' }] });
  } else if (entries.length === 0) {
    out.push({ segs: [{ text: 'No conversation yet · type below and press Enter to steer', tone: 'dim' }] });
  } else {
    // Newest last: scroll offset counts up from the tail, so show the last
    // (height - 1 - input line) entries ending at the visible window.
    const bodyRows = Math.max(0, h - 1);
    const visible = entries.slice(-(bodyRows + state.chatScroll)).slice(0, bodyRows);
    for (const e of visible) {
      const tone: TuiSeg['tone'] = e.kind === 'note' ? 'accent' : 'plain';
      out.push({ segs: truncateSegs([{ text: conversationLine(e), tone }], w) });
    }
  }

  // Bottom input hint row.
  out.push({ segs: [{ text: chatPromptText(state, w), tone: 'plain' }] });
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
  extra?: { runs?: TuiRunsReading | null; architects?: readonly TuiArchitectRow[]; overview?: TuiOverview | null; taskCounts?: TuiTaskCounts | null; nowMs?: number },
): TuiModelState {
  const data = {
    agents: [...agents],
    providers: [...providers],
    dashboardArrived: true,
    dashboardUnavailable: false,
    ...(extra?.runs !== undefined ? { runs: extra.runs } : {}),
    ...(extra?.overview !== undefined ? { overview: extra.overview } : {}),
    ...(extra?.taskCounts !== undefined ? { taskCounts: extra.overview === null ? null : extra.taskCounts } : {}),
    ...(extra?.architects !== undefined ? { architects: [...extra.architects] } : {}),
  };
  // tui-idle-no-repaint: a poll that returns the same dashboard keeps the
  // state object, so an idle refresh triggers no React render or frame write.
  const unchanged = (Object.keys(data) as (keyof typeof data)[]).every((k) => sameJson(state[k], data[k]));
  const next = unchanged ? state : { ...state, ...data };
  return extra?.nowMs !== undefined ? setLastUpdate(next, extra.nowMs) : next;
}

/** LAST UPDATE reads `just now` for this long (tui-idle-no-repaint). */
export const TUI_LAST_UPDATE_JUST_NOW_MS = 60_000;

/** Record a successful tasks refresh (LAST UPDATE, R-I03). A refresh within
 * half the `just now` window keeps the state object: the label cannot
 * change, so the 5 s poll does not repaint an idle screen. */
export function setLastUpdate(state: TuiModelState, nowMs: number): TuiModelState {
  const last = state.lastUpdateMs;
  if (last !== null && nowMs >= last && nowMs - last < TUI_LAST_UPDATE_JUST_NOW_MS / 2) return state;
  return { ...state, lastUpdateMs: nowMs };
}

/** Structural equality for small JSON-shaped poll payloads. */
function sameJson(a: unknown, b: unknown): boolean {
  return a === b || JSON.stringify(a) === JSON.stringify(b);
}

/** Honest provider status copy (R-I03): never "healthy"/"active". */
export function providerStatusText(healthy: boolean | null): string {
  return healthy === true ? 'signed in' : healthy === false ? 'paused' : 'unknown';
}

/** One NEXT ACTION line from real task counts (R-I03). */
export function nextActionLine(state: TuiModelState): string {
  const n = (pred: (s: string) => boolean): number => state.tasks.filter((t) => pred(t.status)).length;
  const review = n((s) => s === 'awaiting-review');
  const bad = n((s) => needsYouStatus(s) && s !== 'awaiting-review');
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
  // Review C shape: `epoch N · holder` (mockup right cluster); the
  // withHolder form keeps the `Architect ·` prefix used by tree/callers.
  return withHolder ? `Architect · epoch ${a.epoch} · ${sanitize(a.holder)}` : `epoch ${a.epoch} · ${sanitize(a.holder)}`;
}


/** LAST UPDATE label (R-I03): relative time, `—` before the first refresh. */
export function lastUpdateLabel(state: TuiModelState, nowMs: number): string {
  if (state.lastUpdateMs === null) return '—';
  // Second-resolution text here would repaint an idle screen every second.
  return nowMs - state.lastUpdateMs < TUI_LAST_UPDATE_JUST_NOW_MS ? 'just now' : relativeAgeLabel(state.lastUpdateMs, nowMs);
}

/** Mark the dashboard as unavailable (M9-06 feature detection). */
export function setDashboardUnavailable(state: TuiModelState): TuiModelState {
  return state.dashboardUnavailable ? state : { ...state, dashboardUnavailable: true };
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
  if (state === 'blocked' || state === 'escalated') return '!'; // DESIGN.md §03: ! waiting/blocked, as the attention list shows
  if (state === 'failed' || state === 'rejected') return '✖';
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

/**
 * T12: fit a `A 1 · B 0 · …` summary into `width` by whole items, never
 * mid-word: zero counts drop first, then trailing items become `+N more`.
 */
export function fitSummaryLine(text: string, width: number): string {
  if (displayWidth(text) <= width) return text;
  const items = text.split(' · ');
  const kept = items.filter((i) => !i.endsWith(' 0'));
  const nonZero = kept.length > 0 ? kept : ['No tasks'];
  for (let n = nonZero.length; n > 0; n -= 1) {
    const line = n === nonZero.length ? nonZero.join(' · ') : `${nonZero.slice(0, n).join(' · ')} · +${nonZero.length - n} more`;
    if (displayWidth(line) <= width) return line;
  }
  return nonZero[0] as string;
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

/** Brief age from ms (`18m`, `4m`, `2h`, `0s`) for the tree/KPI/needs
 * columns (R-U05b review E/H): future timestamps clamp to `0s`; unknown
 * reads `—`. Distinct from `relativeAgeLabel` (…ago) and `durationText`. */
export function briefAgeLabel(atMs: number | undefined, nowMs: number): string {
  if (typeof atMs !== 'number' || !Number.isFinite(atMs)) return '—';
  const diff = Math.max(0, nowMs - atMs);
  const secs = Math.floor(diff / 1000);
  const mins = Math.floor(secs / 60);
  const hours = Math.floor(mins / 60);
  const days = Math.floor(hours / 24);
  if (days > 0) return `${days}d`;
  if (hours > 0) return `${hours}h`;
  if (mins > 0) return `${mins}m`;
  return `${secs}s`;
}

/** Brief age from a duration (`18m` from `oldestAgeMs`): clamped ≥0. */
export function briefDurationLabel(ms: number | null): string {
  if (ms === null || !Number.isFinite(ms)) return '—';
  const diff = Math.max(0, ms);
  const secs = Math.floor(diff / 1000);
  const mins = Math.floor(secs / 60);
  const hours = Math.floor(mins / 60);
  const days = Math.floor(hours / 24);
  if (days > 0) return `${days}d`;
  if (hours > 0) return `${hours}h`;
  if (mins > 0) return `${mins}m`;
  return `${secs}s`;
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
    const when = typeof l.at === 'number' ? new Date(l.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }) : '';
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
    const cells = Math.max(2, Math.min(10, width - 6 - 1 - displayWidth(pctText(pct)) - displayWidth(` · ${note}`)));
    const base: TuiSeg[] = [
      { text: `${label.padEnd(6)}`, tone: 'label' },
      { text: gaugeBar(pct, cells), tone: gaugeTone(pct) },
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
  const load = m !== null && m.load1 !== null && Number.isFinite(m.load1) ? `load ${m.load1.toFixed(1)}` : '';
  const rows: TuiRow[] = [
    row('cpu', cpuPct, load, false),
    row('mem', m === null ? null : m.memUsedPct, m === null ? '' : `${sizeText(m.memUsedMb)} / ${sizeText(m.memTotalMb)}`, false),
  ];
  // memory-pressure-gate: swap shows only when the machine has swap; a
  // high pressure reading says new workers wait (running work continues).
  if (m !== null && m.swapPct !== null && (m.swapTotalMb ?? 1) > 0) {
    const pressure = m.pressure === 'high' ? ' · pressure high, workers wait' : m.pressure === 'elevated' ? ' · pressure elevated' : '';
    const sizes = m.swapUsedMb != null && m.swapTotalMb != null ? `${sizeText(m.swapUsedMb)} / ${sizeText(m.swapTotalMb)}` : '';
    rows.push(row('swap', m.swapPct, `${sizes}${pressure}`.replace(/^ · /, ''), false));
  }
  // Round-4 item 4: no known capacity ⇒ no "workers cap ?↔?" garbage —
  // the line omits the cap altogether (known values keep `cap A↔B`).
  const cap = state.systemCapacity;
  const note = state.systemNote ?? '';
  const changes = state.systemChanges;
  const workersBase: TuiSeg[] = cap === null
    ? [{ text: 'workers', tone: 'label' }]
    : [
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
/** Distinct project count among held task rows (tree meta guard). */
function multiProjectCount(tasks: readonly TuiTaskRow[]): number {
  return new Set(tasks.map((t) => t.projectId)).size;
}

export function treeGroupRows(state: TuiModelState, width: number, nowMs: number, opts?: { showViews?: boolean }): TuiRow[] {
  const tasks = filteredTasks(state);
  const out: TuiRow[] = [];
  const project = sanitize(state.projectName ?? state.projectId ?? 'all projects');
  // R-N11 (D-5): the focused pane's title reads chosen (accent+bold) at
  // every width — the move is visible even under NO_COLOR/ASCII, where
  // weight survives and colour does not.
  const treeFocused = state.mcFocus === 'tasks';
  // R-U05b review E: section title + project meta (mockup `Project tree / Atlas`).
  const firstProject = tasks[0]?.projectId;
  const projectMeta = state.projectName ?? state.projectId ?? (tasks.length > 0 && multiProjectCount(tasks) === 1 ? firstProject : undefined) ?? 'all projects';
  out.push(sectionTitleRow('PROJECT TREE', sanitize(projectMeta ?? 'all projects'), width, treeFocused));
  out.push({ segs: truncateSegs([{ text: `${TUI_ASCII ? '-' : '▾'} ${sanitize(project)}`, tone: 'name', bold: true }], width) });
  const arch = state.architects.find((a) => a.live) ?? state.architects[0];
  const archState = arch === undefined ? 'idle' : arch.live ? 'running' : 'idle';
  const archRowSegs: TuiSeg[] = [
    { text: '  ', tone: 'idle' },
    { text: TUI_ASCII ? '> ' : '▸ ', tone: 'ready', bold: true },
    { text: 'Architect · ', tone: 'plain' },
    { text: archState === 'running' ? 'running' : arch === undefined ? 'standby' : 'idle', tone: statusTone(archState), bold: true },
  ];
  out.push({ segs: truncateSegs(archRowSegs, width) });
  const multiProject = new Set(tasks.map((t) => t.projectId)).size > 1;
  // §08 tree (R-I06): the needs-you lane floats to the top (all projects);
  // Workers/Waiting/Archived groups follow, project-grouped, Archived last.
  // Tasks needing certification keep their ↳ reason line (failed too).
  const taskRow = (t: TuiTaskRow, nameProject: boolean): void => {
    const selected = t.id === state.selectedTaskId;
    const tone = statusTone(t.status);
    // R-U05b review E: one compact line — `● id  stateWord  age` — with the
    // title column admitted whole only when it fits (never sliced). Ages
    // are brief (`4m`) and clamped (K). No second `↳` line in the group
    // tree; the detail column keeps model/attempt/event context.
    const age = briefAgeLabel(t.createdAt ?? t.updatedAt, nowMs);
    const bareTitle = sanitize(t.title ?? t.objective ?? '');
    const prefix = nameProject ? `${sanitize(t.projectId)}/ ` : '';
    const withPrefix = sanitize(`${prefix}${bareTitle}`);
    const head: TuiSeg[] = [
      { text: selected ? (TUI_ASCII ? '> ' : '▸ ') : '  ', tone: 'accent' },
      // T05: one glyph set — the ASCII symbols only under DEVWEFT_ASCII.
      { text: `${TUI_ASCII ? statusAscii(t.status) : statusDot(t.status)} `, tone, bold: true },
      { text: sanitize(t.id), tone: 'name', bold: true },
      { text: '  ', tone: 'idle' },
      { text: statusWord(t.status), tone, bold: true },
    ];
    const headW = head.reduce((n, x) => n + displayWidth(x.text), 0);
    const ageW = displayWidth(age);
    // Review E + CORRECTION 2 item 1: the title column is admitted whole
    // only when it fits (age + 2-col gap included); the project prefix
    // yields to the title — when the full `project/title` cannot fit, the
    // bare title wins and the prefix alone is the fallback; the project is
    // always named by the group heading either way.
    const showWithPrefix = withPrefix !== '' && headW + displayWidth(`  ${withPrefix}`) + ageW + 2 <= width;
    const showBare = !showWithPrefix && bareTitle !== '' && headW + displayWidth(`  ${bareTitle}`) + ageW + 2 <= width;
    const showPrefix = !showWithPrefix && !showBare && prefix !== '' && headW + displayWidth(`  ${prefix}`) + ageW + 2 <= width;
    const showTitle = showWithPrefix || showBare;
    const titleText = showWithPrefix ? withPrefix : showBare ? bareTitle : '';
    const titleSegs: TuiSeg[] = showTitle ? [{ text: `  ${titleText}`, tone: 'dim' }] : showPrefix ? [{ text: `  ${prefix}`, tone: 'dim' }] : [];
    const used = headW + titleSegs.reduce((n, x) => n + displayWidth(x.text), 0);
    out.push({ segs: truncateSegs([...head, ...titleSegs, { text: ' '.repeat(Math.max(1, width - used - displayWidth(age))), tone: 'idle' }, { text: age, tone: 'dim' }], width) });
    // Compact-tree exception (review test contract): the selected/failed
    // task keeps its one `↳` reason line (model · role · attempt · latest
    // event) under its row; every other row is a single line.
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
    // Round 2 item 4: the lane caps at 5 rows (the rest stay reachable in
    // NEEDS ATTENTION in the centre pane).
    for (const t of need.slice(0, 5)) taskRow(t, multiProject);
  }
  // T05: `symbol` is the ASCII group mark (DEVWEFT_ASCII); otherwise the
  // Unicode status dot of `statusFor` — never both in one tree.
  const group = (id: string, label: string, pred: (t: TuiTaskRow) => boolean, symbol: string, tone: TuiSeg['tone'], statusFor: string): void => {
    const items = tasks.filter(pred);
    // Round 2 item 4: Waiting and Archived collapse to a one-line summary by
    // default (expand with Enter via toggleTreeGroup); live Workers always
    // list so OPENSPEC/VIEWS stay visible under a ~45% tree allowance.
    const collapsed = state.treeCollapsed[id] ?? (id === 'waiting' || id === 'archived');
    // R-N11 D-5 (text-level focus): every pane heading reads accent when
    // its pane is focused and plain `label` otherwise.
    const groupFocused = id === 'workers' ? treeFocused : false;
    out.push({
      segs: truncateSegs([
        { text: `${TUI_ASCII ? (collapsed ? '+' : '-') : collapsed ? '▸' : '▾'} `, tone: groupFocused ? 'accent' : 'label', bold: true },
        { text: `${TUI_ASCII ? symbol : statusDot(statusFor)} `, tone, bold: true },
        { text: `${label} (${items.length})`, tone: groupFocused ? 'accent' : 'name', bold: true },
      ], width),
    });
    // Project headings: in multi-project mode every group names its
    // projects even when collapsed (round 2 keeps Waiting/Archived at one
    // summary line but never hides which projects they span).
    const projectsInGroup = [...new Set(items.map((t) => sanitize(t.projectId ?? '')))].filter((p) => p !== '');
    if (multiProject && projectsInGroup.length > 0) {
      // Round-4 item 5: the collapsed summary nests under the header like
      // the group children do (two-column indent) — a flush-left line
      // read as a stray top-level row.
      out.push({ segs: truncateSegs([{ text: '  ', tone: 'idle' }, { text: projectsInGroup.join(' · '), tone: 'label', bold: true }], width) });
    }
    if (collapsed) return;
    const byProject = new Map<string, TuiTaskRow[]>();
    for (const t of items) {
      const arr = byProject.get(t.projectId) ?? [];
      arr.push(t);
      byProject.set(t.projectId, arr);
    }
    for (const list of byProject.values()) {
      // Multi-project: names BOTH the group header and each row's project
      // prefix (`beta/ t2 …`), so a second project's task is identifiable
      // even when its group header scrolled off (CORRECTION 2 item 1). The
      // joined summary above already names every project, so expanded
      // groups keep only their per-row prefix.
      for (const t of list) taskRow(t, multiProject);
    }
  };
  group('workers', 'Workers', (t) => t.status === 'running' || t.status === 'leased' || t.status === 'checkpointed', '>', 'running', 'running');
  // Waiting = everything not running and not archived: review/blocked/
  // escalated (needs you), ready/queued (eligible), failed (inspect),
  // reviewed (integrate). Empty groups still render with their count (§08).
  group('waiting', 'Waiting', (t) => !isArchivedTask(t) && !(t.status === 'running' || t.status === 'leased' || t.status === 'checkpointed'), '?', 'review', 'ready');
  group('archived', 'Archived', (t) => isArchivedTask(t), 'v', 'done', 'integrated');
  // OpenSpec changes (D1 left pane): name + progress + a/b, below the task
  // groups behind a section divider (round 3 item 2); the honest empty
  // state rides when the seam is unwired.
  out.push(sectionDividerRow(width));
  for (const r of changesPaneRows(state, width, 0)) out.push(r);
  // R-I06 review correction 3: when the compact view bar shows (non-wide),
  // the tree must not duplicate the VIEWS list. `width` here is the tree
  // column width, so the frame passes the decision explicitly.
  if (opts?.showViews === false) return out;
  out.push(sectionDividerRow(width));
  for (const r of viewsGridRows(state, width)) out.push(r);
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
  const line = (segs: TuiSeg[]): void => { out.push({ segs: truncateSegs(segs, width) }); };
  // R-U05b review I: mockup right pane — PROVIDERS (dot/name/state + meter),
  // RESOURCES (CPU/RAM/Disk + Temp/launch), RUNS kept for its counters,
  // SANDBOX · LEASE, LAST UPDATE. NEXT ACTION lives in the centre pane now
  // (H), so it is not duplicated here.
  const inspFocused = state.mcFocus === 'detail';
  out.push(sectionTitleRow('PROVIDERS', 'free-only', width, inspFocused));
  if (state.providers.length === 0) {
    line([{ text: state.dashboardUnavailable ? 'dashboard-unavailable (fixtures)' : '-- no reading yet', tone: 'dim' }]);
  } else {
    for (const p of state.providers) {
      const extra = p as TuiProviderRow & { resetAt?: string | null };
      const dot = p.healthy === true ? '●' : p.healthy === false ? '●' : '○';
      const dotTone: TuiSeg['tone'] = p.healthy === true ? 'done' : p.healthy === false ? 'warn' : 'idle';
      const wordCol = width - 2 - displayWidth(p.id) - 2;
      const stateTxt = providerStatusText(p.healthy);
      line([
        { text: `${dot} `, tone: dotTone, bold: true },
        { text: sanitize(p.id), tone: 'name' },
        { text: ` ${stateTxt}`, tone: dotTone },
      ]);
      if (p.quotaUsedPct !== null && p.quotaUsedPct !== undefined && Number.isFinite(p.quotaUsedPct)) {
        line([{ text: '  ', tone: 'idle' }, { text: quotaLabel(p.quotaUsedPct), tone: 'ready' }]);
      } else if (p.healthy === false && extra.resetAt) {
        // Round 2 item 7: `resets HH:MM · excluded` is shown ONLY for a
        // quota/paused provider with a known reset; a healthy or unknown
        // provider carries no bogus reset line.
        const reset = new Date(extra.resetAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
        line([{ text: `  resets ${reset} · excluded`, tone: 'dim' }]);
      }
      void wordCol;
    }
  }
  out.push(sectionDividerRow(width));
  out.push(sectionTitleRow('RESOURCES', '', width, inspFocused));
  const m = state.machine;
  const temp = (m as (TuiMachineReading & { tempC?: number | null }) | null)?.tempC;
  // The framed inspector inner width is `width`; machineRows must build
  // at exactly that width (round 4 item 4: the old `width + 2` budget
  // let the mem note overflow into a sliced total, "15.7G / 3…").
  for (const r of machineRows(state, nowMs, Math.max(8, width - 22), width)) out.push({ segs: truncateSegs(r.segs, width) });
  line([{ text: `Temp ${temp === null || temp === undefined || !Number.isFinite(temp) ? '--' : `${Math.round(temp)}°C`}`, tone: 'dim' }, { text: '  launch policy: ok', tone: 'dim' }]);
  out.push(sectionDividerRow(width));
  out.push(sectionTitleRow('RUNS', '', width, inspFocused));
  for (const r of runsRows(state)) out.push(r);
  out.push(sectionDividerRow(width));
  out.push(sectionTitleRow('SANDBOX / LEASE', '', width, inspFocused));
  const live = state.architects.find((a) => a.live);
  if (live) {
    line([{ text: 'Lease ', tone: 'plain' }, { text: 'held', tone: 'done', bold: true }, { text: ` · holder ${sanitize(live.holder)} · epoch ${live.epoch}`, tone: 'dim' }]);
  } else {
    line([{ text: 'Lease holder —', tone: 'dim' }]);
  }
  line([{ text: `sandbox ${state.settings !== null ? 'configured' : '--'}`, tone: 'dim' }]);
  out.push(sectionDividerRow(width));
  out.push(sectionTitleRow('LAST UPDATE', '', width, inspFocused));
  const updParts: TuiSeg[] = [{ text: lastUpdateLabel(state, nowMs), tone: 'plain' }];
  if (state.lastEventId > 0) updParts.push({ text: ` · event #${state.lastEventId}`, tone: 'dim' });
  line(updParts);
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
    // guided-onboarding-and-plain-ux: an empty task view names the first steps.
    out.push({ segs: [{ text: 'Start here — open a repo: press : then "Open project"', tone: 'dim' }] });
    out.push({ segs: [{ text: 'Or discuss an idea: press : then "Idea & Spec chat"', tone: 'dim' }] });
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
      { text: `${TUI_ASCII ? statusAscii(task.status) : statusDot(task.status)} `, tone, bold: true },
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
    { text: `${TUI_ASCII ? statusAscii(task.status) : statusDot(task.status)} `, tone: statusTone(task.status), bold: true },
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

/** Box-drawn pane frame bounds for a column at `width` (R-U05b review B:
 * mockup `.pane`/`.msg` borders). Corners + edges take the `border` tone
 * (`#2A3852`); ASCII terminals use `+`/`-`/`|`. */
export function paneFrameGlyphs(ascii = TUI_ASCII): { tl: string; tr: string; bl: string; br: string; h: string; v: string; ht: string; hb: string; ml: string; mr: string } {
  return ascii
    ? { tl: '+', tr: '+', bl: '+', br: '+', h: '-', v: '|', ht: '+', hb: '+', ml: '+', mr: '+' }
    : { tl: '┌', tr: '┐', bl: '└', br: '┘', h: '─', v: '│', ht: '┬', hb: '┴', ml: '├', mr: '┤' };
}

/**
 * Which vertical edges a pane owns (R-U05b review round 2): when panes are
 * joined side by side the adjoining edge is SHARED — one box column, never
 * two adjacent `││`. The first pane owns only the left edge (`left`), the
 * last only the right (`right`), and a middle pane owns NEITHER (the join
 * dividers supply both of its verticals); the top/bottom border rows then
 * meet those dividers as `┬`/`┴` tees, so the whole body is one continuous
 * box grid. A standalone pane owns both edges (`both`, the default).
 */
export type PaneEdgeSides = 'both' | 'left' | 'right' | 'none';

/** How many vertical border columns a pane draws itself for `edges`. */
export function paneEdgeCount(edges: PaneEdgeSides): number {
  return edges === 'both' ? 2 : edges === 'none' ? 0 : 1;
}

/** Top/bottom border row for a framed column. */
export function paneBorderRow(width: number, side: 'top' | 'bottom', ascii = TUI_ASCII, edges: PaneEdgeSides = 'both'): TuiRow {
  const w = Math.max(2, width | 0);
  const g = paneFrameGlyphs(ascii);
  const left = edges === 'both' || edges === 'left' ? (side === 'top' ? g.tl : g.bl) : g.h;
  const right = edges === 'both' || edges === 'right' ? (side === 'top' ? g.tr : g.br) : g.h;
  return { segs: truncateSegs([{ text: `${left}${g.h.repeat(Math.max(0, w - 2))}${right}`, tone: 'border' }], w) };
}

/** Wrap one content row in the pane's owned border columns. */
export function fringeRow(row: TuiRow, width: number, ascii = TUI_ASCII, edges: PaneEdgeSides = 'both'): TuiRow {
  const w = Math.max(2, width | 0);
  const g = paneFrameGlyphs(ascii);
  const segs: TuiSeg[] = [];
  if (edges === 'both' || edges === 'left') segs.push({ text: g.v, tone: 'border' });
  segs.push(...row.segs);
  if (edges === 'both' || edges === 'right') segs.push({ text: g.v, tone: 'border' });
  return { segs: truncateSegs(segs, w) };
}

/**
 * Frame a pane's rows with real box borders (R-U05b review B + round 2):
 * top border, each row fringed `│…│`, bottom border. Re-fits to `width` so
 * nothing overflows: inner content is truncated to the content width first
 * (`width` minus the owned edge columns). `edges` selects the owned
 * verticals when panes are joined (see {@link PaneEdgeSides}); the default
 * is a standalone box.
 */
export function framePaneRows(rows: readonly TuiRow[], width: number, ascii = TUI_ASCII, edges: PaneEdgeSides = 'both'): TuiRow[] {
  const w = Math.max(2, width | 0);
  const inner = Math.max(1, w - paneEdgeCount(edges));
  const out: TuiRow[] = [paneBorderRow(w, 'top', ascii, edges)];
  // Empty content rows still need their pad to the inner width (round 2
  // item 1): `fringeRow` truncates but never pads, so without this an
  // empty row inside a joined frame arrives one cell short and the next
  // pane's fringe butts against this pane's (`││`).
  for (const r of rows) {
    const segs = truncateSegs(r.segs, inner);
    const used = segs.reduce((n, s) => n + displayWidth(s.text), 0);
    const padded = used < inner ? [...segs, { text: ' '.repeat(inner - used), tone: 'idle' as const }] : segs;
    out.push(fringeRow({ segs: padded }, w, ascii, edges));
  }
  out.push(paneBorderRow(w, 'bottom', ascii, edges));
  return out;
}

/** Section title row (B): uppercase muted title + right-aligned muted meta.
 * `focused` (R-N11 D-5): the focused pane's title seg reads `accent`
 * instead of `dim` — the focus mark stays text-level, never colour alone. */
export function sectionTitleRow(title: string, meta: string, width: number, focused = false): TuiRow {
  const left: TuiSeg[] = [{ text: title.toUpperCase(), tone: focused ? 'accent' : 'dim', bold: true }];
  if (meta === '') return { segs: truncateSegs(left, width) };
  const leftW = displayWidth(title.toUpperCase());
  const metaW = displayWidth(meta);
  const pad = Math.max(1, width - leftW - metaW);
  return { segs: truncateSegs([...left, { text: ' '.repeat(pad), tone: 'idle' }, { text: meta, tone: 'dim' }], width) };
}

/**
 * Section divider row inside a pane (round 3 item 2; mockup `.sep`):
 * `├────┤` joined to the pane frame, drawn at the pane's INNER width so
 * `framePaneRows` fringes it with the owned verticals — the tees meet
 * the frame edges and read as one continuous grid. ASCII uses `+`.
 */
export function sectionDividerRow(width: number, ascii = TUI_ASCII): TuiRow {
  const w = Math.max(1, width | 0);
  const g = paneFrameGlyphs(ascii);
  return { segs: truncateSegs([{ text: `${g.ml}${g.h.repeat(Math.max(0, w - 2))}${g.mr}`, tone: 'border' }], w) };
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
 * Header row segments (addendum §08 + R-U05b review C): mockup three
 * clusters — left `◆ DevWeft / Mission Control` (cyan diamond, name-tone
 * wordmark, muted subtitle), centre `Project <name> · <branch> · <target>`,
 * right `● Connected · epoch N · holder · HH:MM:SS`. The header counts are
 * retired at wide widths (the KPI tiles + tabs carry the counts now);
 * below 120 the compact glyph counters ride the centre. Priority when
 * space runs short: drop the epoch/holder, then the target, then compact
 * counters, then truncate the project. Pill + clock never truncate.
 */
export function headerRow(state: TuiModelState, width: number, nowMs: number): TuiRow {
  // Minute clock (tui-idle-no-repaint): seconds would repaint every second.
  const time = new Date(nowMs).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
  const project = sanitize(state.projectName ?? state.projectId ?? 'all projects');
  const pill = connectionPillSegs(state);
  // Review C: full wordmark `◆ DevWeft / Mission Control` at ≥140; below
  // that the short form `◆ DevWeft` leaves room for the compact status
  // counters + epoch (R-N18/F7 survival) — narrowing never drops them.
  const wordmarkSegs: TuiSeg[] = width >= 140 ? [
    { text: '◆ ', tone: 'cyan', bold: true },
    { text: 'DevWeft', tone: 'name', bold: true },
    { text: ' / Mission Control', tone: 'dim' },
  ] : [
    { text: '◆ ', tone: 'cyan', bold: true },
    { text: 'DevWeft', tone: 'name', bold: true },
  ];
  // T11: the branch names a task the person chose — focused, opened, or
  // highlighted in the Tasks view — never the default first row.
  const chosenId = state.focusedTaskId ?? (state.detailOpen || state.view === 'tasks' ? state.selectedTaskId : null);
  const selectedTask = chosenId === null ? undefined : state.tasks.find((t) => t.id === chosenId);
  const branchTxt = selectedTask?.branch ? sanitize(selectedTask.branch) : '';
  const holderTxt = architectHeaderText(state, true);
  const epochTxt = architectHeaderText(state, false);
  const segsW = (segs: readonly TuiSeg[]): number => segs.reduce((n, s) => n + displayWidth(s.text), 0);
  const clockSegs: TuiSeg[] = [{ text: ` ${time}`, tone: 'label' }];
  const clockW = segsW(clockSegs);
  const fixturesSegs: TuiSeg[] = state.dashboardUnavailable ? [{ text: ' (fixtures)', tone: 'dim' }] : [];
  const updateSegs: TuiSeg[] = state.updateInfo === null ? [] : [
    { text: ` · DevWeft ${state.updateInfo.latest} available: devweft upgrade`, tone: 'dim' },
  ];
  const wmW = segsW(wordmarkSegs);
  // Centre cluster (C): `Project <name>` then branch, then target branch.
  // Target comes from the held state only when a field carries it; the
  // constant `ai/integration` is the documented integration branch name,
  // not a SHA — never fabricate a sha hex here.
  const centreSegs = (withBranch: boolean, withTarget: boolean): TuiSeg[] => {
    const segs: TuiSeg[] = [{ text: 'Project ', tone: 'secondary' }, { text: project, tone: 'name', bold: true }];
    if (withBranch && branchTxt !== '') segs.push({ text: ` · ${branchTxt}`, tone: 'secondary' });
    if (withTarget) segs.push({ text: ' · ai/integration', tone: 'dim' });
    return segs;
  };
  const rightSegs = (archTxt: string): TuiSeg[] => [
    { text: ' ', tone: 'idle' },
    ...pill,
    ...(archTxt === '' ? [] : [{ text: ` · ${archTxt}`, tone: 'review' as const, bold: true }]),
    ...clockSegs,
    ...fixturesSegs,
    ...updateSegs,
  ];
  // R-I06 correction 3 (below 140 only): the short counters (`◐ 1 run …`)
  // ride the right cluster at 120; the compact glyph forms (`◐1 ◆1 ●1 ✖1`)
  // take over at 100/90/80 and survive even when the project name must be
  // dropped or truncated — counters rank ABOVE branch/target/epoch and
  // below only the pill + clock. At ≥140 the counts retire to the KPI
  // tiles + tabs (review C), so no counter form is attempted there.
  const shortCounts: TuiSeg[] = headerCountSegsShort(state);
  const compactCounts: TuiSeg[] = [];
  compactCountGroups(state).forEach((g, gi) => {
    if (gi > 0) compactCounts.push({ text: ' ', tone: 'dim' });
    compactCounts.push({ text: g.text, tone: g.tone, bold: true });
  });
  const compactRightSegs = (archTxt: string): TuiSeg[] => [
    { text: ' ', tone: 'idle' }, ...compactCounts,
    ...(archTxt === '' ? [] : [{ text: ` · ${archTxt}`, tone: 'review' as const, bold: true }]),
    { text: ' ', tone: 'idle' }, ...pill, ...clockSegs, ...fixturesSegs, ...updateSegs,
  ];
  const shortRightSegs = (archTxt: string): TuiSeg[] => [
    { text: ' ', tone: 'idle' }, ...shortCounts,
    ...(archTxt === '' ? [] : [{ text: ` · ${archTxt}`, tone: 'review' as const, bold: true }]),
    { text: ' ', tone: 'idle' }, ...pill, ...clockSegs, ...fixturesSegs, ...updateSegs,
  ];
  // Extreme widths: not even the wordmark + longest pill + clock fit. Keep
  // status visible as glyph + word and drop the lower-priority chrome.
  // The compact counters ride here too (the resize test's 40-col pill must
  // survive: `◐ reconnecting` is never sliced away); the project centre
  // goes first, then the clock, then the wordmark shortens to `◆`.
  const minimumPillW = displayWidth('◐ reconnecting');
  if (width < wmW + (width < 140 ? segsW(compactCounts) + 1 : 0) + minimumPillW + clockW + 2) {
    const counters: TuiSeg[] = width < 140 ? compactCounts : [];
    const countersW = segsW(counters) + (counters.length > 0 ? 1 : 0);
    if (width >= wmW + countersW + minimumPillW + clockW + 2) {
      const used = wmW + countersW + segsW(pill) + clockW + 1;
      const gap = Math.max(1, width - used + 1);
      return { segs: truncateSegs([...wordmarkSegs, ...(counters.length > 0 ? [{ text: ' ', tone: 'dim' as const }, ...counters] : []), { text: ' '.repeat(gap), tone: 'idle' as const }, ...pill, ...clockSegs], width) };
    }
    const compactLeft: TuiSeg[] = [
      { text: '◆ ', tone: 'cyan', bold: true },
      { text: 'DevWeft', tone: 'name', bold: true },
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
  // R-U05b review C: three clusters with space-between. Candidate assembly
  // drops, in order: holder → epoch → target → branch → counters (below
  // 120 only) → project truncation. The pill and clock always survive.
  const build = (centre: TuiSeg[], right: TuiSeg[]): TuiRow => {
    const used = wmW + segsW(centre) + segsW(right) + 1;
    const gap = Math.max(1, width - used + 1);
    return { segs: truncateSegs([...wordmarkSegs, { text: ' '.repeat(gap), tone: 'idle' }, ...centre, ...right], width) };
  };
  // Full share first (≥140): pill + epoch + clock, no counters (KPI tiles
  // and tabs carry counts). Below 140 the short counters join the right
  // cluster (120: `◐ 1 run …`, 100/90/80: `◐1 ◆1 ●1 ✖1`); epoch and the
  // branch/target drop before any counter, counters before the pill.
  const fullCounts: TuiSeg[] = headerCountSegs(state);
  const fullRightSegs = (archTxt: string): TuiSeg[] => [
    { text: ' ', tone: 'idle' }, ...fullCounts,
    ...(archTxt === '' ? [] : [{ text: ` · ${archTxt}`, tone: 'review' as const, bold: true }]),
    { text: ' ', tone: 'idle' }, ...pill, ...clockSegs, ...fixturesSegs, ...updateSegs,
  ];
  // Drop ladder: the count forms (full → short → compact) rank ABOVE the
  // plain pill/clock form at every width — they ride the right cluster
  // until the width forces a drop to the no-counter form. Epoch/holder
  // rank below the counters (an `✖1` beats an epoch at 90 cols).
  const attempts: Array<{ centre: TuiSeg[]; right: TuiSeg[] }> = [];
  const branches: Array<[boolean, boolean]> = [[true, true], [true, false], [false, true], [false, false]];
  const archForms = [epochTxt, holderTxt];
  for (const make of [fullRightSegs, shortRightSegs, compactRightSegs]) {
    for (const arch of archForms) for (const [wb, wt] of branches) attempts.push({ centre: centreSegs(wb, wt), right: make(arch) });
  }
  for (const make of [fullRightSegs, shortRightSegs, compactRightSegs]) {
    for (const [wb, wt] of branches) attempts.push({ centre: centreSegs(wb, wt), right: make('') });
  }
  for (const a of attempts) {
    if (wmW + segsW(a.centre) + segsW(a.right) + 1 <= width) return build(a.centre, a.right);
  }
  // Counters-beside-a-truncated-project (priority rung above the
  // no-counter forms): when every complete centre + counter right cluster
  // overflows, the compact counters survive beside a truncated project
  // name instead of losing `✖1` to a bare pill (R-K12 F7 at 80 cols).
  if (width < 140) {
    for (const withBranch of [true, false] as const) {
      const centre = centreSegs(withBranch, false);
      if (wmW + segsW(compactCounts) + segsW(centre) + segsW(rightSegs('')) + 2 <= width) {
        const used = wmW + segsW(compactCounts) + segsW(centre) + segsW(rightSegs('')) + 2;
        const gap = Math.max(1, width - used + 1);
        return { segs: truncateSegs([...wordmarkSegs, { text: ' ', tone: 'dim' as const }, ...compactCounts, { text: ' '.repeat(gap), tone: 'idle' as const }, ...centre, ...rightSegs('')], width) };
      }
    }
    // Budget the whole assembly: wordmark + separator + counters + gap +
    // the ` · Project ` label + right cluster — the clock never truncates.
    const room = Math.max(1, width - wmW - 1 - segsW(compactCounts) - 12 - segsW(rightSegs('')));
    const truncatedProject = truncateSegs([{ text: project, tone: 'name' as const, bold: true }], Math.max(1, room))[0];
    const centreTail: TuiSeg[] = [
      { text: ' · Project ', tone: 'secondary' as const },
      ...(truncatedProject !== undefined ? [truncatedProject] : []),
    ];
    const used = wmW + segsW(compactCounts) + segsW(centreTail) + segsW(rightSegs('')) + 2;
    const gap = Math.max(1, width - used + 1);
    return { segs: truncateSegs([...wordmarkSegs, { text: ' ', tone: 'dim' as const }, ...compactCounts, { text: ' '.repeat(gap), tone: 'idle' as const }, ...centreTail, ...rightSegs('')], width) };
  }
  // No-counter candidates: the counters have lost their last rung.
  for (const arch of archForms) for (const [wb, wt] of branches) { const right = rightSegs(arch); const centre = centreSegs(wb, wt); if (wmW + segsW(centre) + segsW(right) + 1 <= width) return build(centre, right); }
  for (const [wb, wt] of branches) { const right = rightSegs(''); const centre = centreSegs(wb, wt); if (wmW + segsW(centre) + segsW(right) + 1 <= width) return build(centre, right); }
  // Floor (extreme widths; the branch above already guarded the minimum):
  // keep the longest pill's head visible next to the truncated wordmark.
  const minimal: TuiSeg[] = [...wordmarkSegs, { text: ' ', tone: 'idle' }, ...pill, ...clockSegs];
  return { segs: truncateSegs(minimal, width) };
}

/** Footer rows (addendum): two rows at wide, one at medium/narrow. */
/**
 * Append the right-aligned footer mode line (depth · motion · size, D1/D3)
 * to the last footer row; when the row is already full the mode line wins
 * the right edge and hint groups have already dropped ahead of it. The
 * `· received N` counter (status-bar invariant) is split off first and
 * re-seated immediately left of the mode line — never clipped mid-number
 * (tui spec, exact-fit scenario); only blank pad segments give way.
 */
export function appendModeLine(segs: readonly TuiSeg[], state: TuiModelState, width: number, rows: number): TuiSeg[] {
  const modeText = modeLineText(state, width, rows);
  const modeSeg: TuiSeg = { text: ` · ${modeText}`, tone: 'dim' };
  const modeW = displayWidth(modeSeg.text);
  const kept: TuiSeg[] = [...segs];
  // Split off the trailing received counter (if present) so the mode line
  // can take the right edge without squeezing the counter out.
  let counterSeg: TuiSeg | undefined;
  const lastSeg = kept[kept.length - 1];
  if (lastSeg !== undefined && /received \d+$/.test(lastSeg.text)) {
    counterSeg = kept.pop();
  }
  const counterW = counterSeg !== undefined ? displayWidth(counterSeg.text) : 0;
  // Drop trailing blank/pad segments to make room (never hints or the
  // counter); `footerRows` reserved hint budget up front, so this is a
  // safety net for direct callers.
  while (kept.length > 0 && kept.reduce((n, s) => n + displayWidth(s.text), 0) + modeW + counterW > width) {
    const last = kept[kept.length - 1] as TuiSeg;
    if (last.text.trim() !== '') break;
    kept.pop();
  }
  const used = kept.reduce((n, s) => n + displayWidth(s.text), 0);
  const pad = Math.max(1, width - used - modeW - counterW);
  return [
    ...kept,
    { text: ' '.repeat(pad), tone: 'idle' },
    ...(counterSeg !== undefined ? [counterSeg] : []),
    modeSeg,
  ];
}

export function footerRows(state: TuiModelState, mode: 'wide' | 'medium' | 'standard' | 'narrow', width: number, rows?: number): TuiRow[] {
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
  // tui-mission-control-v2 (D6): global search owns the keyboard; the
  // footer names its real keys, never quit.
  if (state.searching) {
    return [{ segs: [{ text: 'type', tone: 'key', bold: true }, { text: ` to search (GET /v1/search) · `, tone: 'dim' }, { text: 'Enter', tone: 'key', bold: true }, { text: ' close · ', tone: 'dim' }, { text: 'Esc', tone: 'key', bold: true }, { text: ' close search', tone: 'dim' }] }];
  }
  // tui-mission-control-v2 (D6): the new-task change picker owns the
  // keyboard; Esc cancels sending nothing.
  if (state.newTaskOpen) {
    return [{ segs: [{ text: '↑↓', tone: 'key', bold: true }, { text: ' choose change · ', tone: 'dim' }, { text: 'Enter', tone: 'key', bold: true }, { text: ' new task · ', tone: 'dim' }, { text: 'Esc', tone: 'key', bold: true }, { text: ' cancel (sends nothing)', tone: 'dim' }] }];
  }
  if (state.helpOpen) {
    // R-N11 (D-2): `q` closes Help here — it must never read as quit.
    return [{ segs: [{ text: '?', tone: 'key', bold: true }, { text: ' close help · ', tone: 'dim' }, { text: 'Esc', tone: 'key', bold: true }, { text: ' close · ', tone: 'dim' }, { text: 'q', tone: 'key', bold: true }, { text: ' close help', tone: 'dim' }] }];
  }
  const hint = (key: string, word: string): TuiSeg[] => [
    { text: key, tone: 'key', bold: true },
    { text: ` ${word}`, tone: 'dim' },
  ];
  // `f` filters the list (D6); pane expansion is Enter/`focusMode`.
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
    for (const entry of lifecycleActionsFor(selected.status, ['local'], { attempt: selected.attempt, blockedReason: selected.blockedReason })) {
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
      // Review J drop order (core first-kept): the generic secondary keys
      // (`t`, `H`, `i`, `a`) give way first; the SELECTED task's lifecycle
      // hints (`R`/`p`/`c`/`h`/`x`) rank above them (they are this task's
      // available actions, R-N08) but below the mockup core row
      // (`Tab panes · 1–7 views · / search · : palette · n new task · r
      // review · Enter focus/steer · ? help · q quit`), which drops whole
      // only at the very end. `q quit` is last-resort.
      for (const k of ['t', 'H', 'i', 'a', 'x', 'R', 'p', 'c', 'h']) push(idxOf(k));
      // Round 2 item 8: `Tab panes` is the FIRST hint of the mockup row and
      // drops only with the core tail — never ahead of `q quit` or the other
      // core hints, so the fitted row still starts with it at 160.
      for (const k of ['1–7', '/', ':', 'n', 'r', 'Enter', '?', 'f', 'Tab']) push(idxOf(k));
      push(idxOf('q'));
      for (let i = 1; i < gs.length; i += 1) push(i);
      push(0);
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
  // R-U05b review J: ONE footer row at every width — mockup key hints left
  // (`Tab panes · 1–7 views · / search · : commands · n new task · r review
  // · Enter focus/steer · ? help · q exit`), the received counter + the
  // mode line right-aligned. Hints drop whole-group (never sliced); the
  // counter is reserved FIRST and survives every width. Full key set stays
  // documented in `?` help. `mode` is accepted for the frame API but the
  // single row ignores it.
  void mode;
  const hintGroups: TuiSeg[][] = [
    hint('Tab', 'panes'),
    hint('1–7', 'views'),
    hint('/', 'search'),
    hint(':', 'palette'),
    hint('n', 'new task'),
    hint('r', 'review'),
    hint('Enter', 'focus/steer'),
    hint('?', 'help'),
    ...(lifecycleHints.length > 0 ? lifecycleHints : [hint('R', 'retry'), hint('p', 'pause')]),
    hint('a', 'approve'),
    hint('i', 'integrate'),
    hint('H', 'history table'),
    hint('t', 'theme'),
    hint('q', 'quit'),
  ];
  const modeW = rows !== undefined ? displayWidth(modeLineText(state, width, rows)) + 3 : 0;
  const hintBudget = Math.max(1, width - receivedW - modeW - 1);
  const fitted = fitGroups(hintGroups, hintBudget);
  const hints = join(fitted);
  const hintsUsed = hints.reduce((n, s) => n + displayWidth(s.text), 0);
  const compactSegs: TuiSeg[] = [...hints, { text: ' '.repeat(Math.max(1, width - receivedW - hintsUsed)), tone: 'idle' }, ...receivedSegs];
  return [{ segs: truncateSegs(rows !== undefined ? appendModeLine(compactSegs, state, width, rows) : compactSegs, width) }];
}

/** Session-pane event lines (R-U05b review F; T07): `HH:MM  sentence`,
 * toned from the held line's own fields only. Raw controller transition
 * payloads (`ctrl … -> …`) are filtered OUT of the Overview feed (they
 * stay in the detail timeline / history table, where they belong). */
export function taggedEventRows(state: TuiModelState, width: number, maxRows: number): TuiRow[] {
  const fmt = (ms: number): string => new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
  // Tail, not head: the bounded-lines invariant keeps the most recent
  // events visible (the `received N` counter is the true total). Walk the
  // held window NEWEST-first with a small over-scan so raw `ctrl … -> …`
  // payloads cannot starve the pane (a 500-event flood must still land
  // its last line here), then emit oldest→newest for reading order.
  const seen: TuiRow[] = [];
  const tail = maxRows > 0 ? state.lines.slice(-Math.max(maxRows * 2, maxRows + 8)) : [];
  for (let i = tail.length - 1; i >= 0; i -= 1) {
    const l = tail[i] as TuiLine;
    if (seen.length >= maxRows) break;
    const text = sanitize(l.text);
    if (/^ctrl\b/.test(text) || /^\s*ctrl\s/.test(text) || text.includes(' -> ')) continue;
    // T07: a readable sentence led by its time — no `[event]` tag, no raw
    // dotted kind; the folded scheduler counter becomes one short line.
    let tone: TuiSeg['tone'] = 'plain';
    if (l.tone === 'ok' || /review|integrat/i.test(text)) tone = 'done';
    else if (l.tone === 'warn') tone = 'warn';
    else if (l.tone === 'task') tone = 'running';
    else if (l.tone === 'muted') tone = 'dim';
    const when = typeof l.at === 'number' && Number.isFinite(l.at) ? fmt(l.at) : '';
    const segs: TuiSeg[] = [];
    if (when !== '') segs.push({ text: `${when}  `, tone: 'dim' });
    segs.push({ text: l.tone === 'muted' ? schedulerSentence(l) : readableEventText(text), tone });
    seen.push({ segs: truncateSegs(segs, width) });
  }
  seen.reverse();
  // Round 2 item 5: collapse a run of identical event-tail lines into one
  // line with the `×N` count (`… no-candidate · 10:54 ×4`) instead of
  // repeating the same sentence per event.
  const collapsed: TuiRow[] = [];
  for (const r of seen) {
    const prev = collapsed[collapsed.length - 1];
    const prevLast = prev?.segs[prev.segs.length - 1];
    const prevN = prevLast?.text.match(/ ×(\d+)$/)?.[1];
    const prevBase: readonly TuiSeg[] | undefined = prev !== undefined && prevN !== undefined && prevLast !== undefined
      ? [...prev.segs.slice(0, -1), { ...prevLast, text: prevLast.text.replace(/ ×\d+$/, '') }]
      : prev?.segs;
    if (prev !== undefined && prevBase !== undefined && textsEqual(prevBase, r.segs)) {
      const base = [...prevBase];
      const lastSeg = base[base.length - 1];
      if (lastSeg !== undefined) base[base.length - 1] = { ...lastSeg, text: `${lastSeg.text} ×${Number(prevN ?? '1') + 1}` };
      collapsed[collapsed.length - 1] = { segs: truncateSegs(base, width) };
    } else {
      collapsed.push(r);
    }
  }
  return collapsed;
}

/** T07: `· t1 no-eligible-candidate` → `t1 no eligible candidate`; bare
 * lowercase event kinds read as words, ids/branches/paths stay verbatim. */
export function readableEventText(text: string): string {
  return text.replace(/^[·\s]+/, '').split(' ').map((w) => (/^[a-z]+(?:[.-][a-z]+)+$/.test(w) ? w.replace(/[.-]/g, ' ') : w)).join(' ');
}

/** T07: the folded scheduler counter as one human line (internal notes stay in the events log). */
function schedulerSentence(l: TuiLine): string {
  const to = l.capacityNote?.split('↔')[1];
  return to !== undefined && /^\d+$/.test(to) ? `Scheduler set worker slots to ${to}` : 'Scheduler adjusted worker slots';
}

function textsEqual(a: readonly TuiSeg[], b: readonly TuiSeg[]): boolean {
  if (a.length !== b.length) return false;
  return a.every((s, i) => s.text === (b[i] as TuiSeg).text);
}

/** Framed message card (R-U05b review F, mockup `.msg`): one box whose
 * first row is `who · HH:MM` (cyan) and whose remaining rows are the body
 * lines. Text is ellipsised inside the frame, never outside it. */
export function framedMessageCard(who: string, atMs: number | undefined, lines: readonly string[], width: number): TuiRow[] {
  const when = typeof atMs === 'number' && Number.isFinite(atMs) ? new Date(atMs).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }) : '';
  const title = when === '' ? who : `${who} · ${when}`;
  const body: TuiRow[] = [
    { segs: truncateSegs([{ text: title, tone: 'cyan', bold: true }], Math.max(1, width - 2)) },
    ...lines.map((t) => ({ segs: truncateSegs([{ text: sanitize(t), tone: 'plain' }], Math.max(1, width - 2)) })),
  ];
  return framePaneRows(body, width);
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
  // Focus Chat Mode override: when chatMode is active, show the chat conversation
  // in the centre pane, replacing the Mission Control view.
  if (state.chatMode) {
    const chatRows = chatRowsFor(state, width, b);
    // Pad with empty rows to fill the budget (exact-fit invariant)
    while (chatRows.length < b) chatRows.push({ segs: [] });
    return chatRows.slice(0, b);
  }
  // D6 single Enter rule (tui spec 'Enter focus and step-back'): a focused
  // task shows its SESSION card in the centre pane at every view — Enter
  // fills the body with the session, then Enter again steers. Overview
  // shows the selected task's card while unfocused (D1 centre pane).
  const showSession = state.view === 'overview' || state.focusedTaskId !== null;
  if (state.view === 'overview') {
    // guided-onboarding-and-plain-ux: an empty landing view names the first steps
    // (only when there are no tasks and no event tail to show yet).
    if (state.tasks.length === 0 && state.lines.length === 0 && state.totalReceived === 0) {
      title('Start here');
      dim('1. Open an existing repo: press : then choose "Open project" (or run: devweft start)');
      dim('2. Start from an idea: press : then choose "Idea & Spec" (Web UI: Idea & Spec)');
      dim('3. Connect a free or paid AI provider in the Web UI Setup wizard, then press n for a task');
      while (out.length < b) out.push({ segs: [] });
      return out.slice(0, b);
    }
    // R-U05b review F: architect-session header (mockup `Architect session
    // · task UI-042` + attached meta), then the last two conversation
    // entries as framed message cards.
    const selId = state.focusedTaskId ?? state.selectedTaskId ?? state.tasks[0]?.id;
    const selTask = selId === undefined ? undefined : state.tasks.find((t) => t.id === selId);
    // F (mockup): `Architect session · task <id>`; the `SESSION <id>` marker
    // rides the message-card header instead, so the session stays textual
    // at every width (the title row would truncate it away below ~65 cols).
    const archTitle = selTask !== undefined ? `Architect session · task ${sanitize(selTask.id)}` : 'Architect session';
    out.push(sectionTitleRow(archTitle, 'attached · steer with Enter', width, mainFocused));
    if (selId !== undefined && out.length < b) {
      const entries = state.conversationTaskId === selId && state.conversationEntries !== null ? humanConversationEntries(state.conversationEntries) : [];
      const unavailable = state.conversationTaskId === selId && state.conversationEntries === null;
      const lastTwo = entries.slice(-2);
      if (unavailable) {
        // Round-4 polish 1: unavailable reads once (round 3 printed the
        // label and the notice line back-to-back — a duplicated line).
        dim('conversation unavailable');
      } else if (lastTwo.length === 0 && state.conversationTaskId !== selId) {
        // `SESSION <id>` marker survives even with no loaded conversation
        // (the bounded-events / narrow-session contracts read it).
        line([{ text: `SESSION ${sanitize(selId)}`, tone: 'label', bold: true }]);
        dim('No conversation yet · Enter to steer');
      } else if (lastTwo.length === 0) {
        line([{ text: 'conversation', tone: 'label', bold: true }]);
        dim('No conversation yet · Enter to steer');
      } else {
        // `conversation` marker row (conversationRowsFor contract): the
        // framed cards follow it and carry one human line per entry in the
        // conversationLine prefix shape (`owner  text · pending`). An empty
        // (loaded, zero-entry) conversation reads `no conversation yet`
        // like the detail column, never "no session messages".
        line([{ text: `SESSION ${sanitize(selId)} · conversation`, tone: 'label', bold: true }]);
        for (const e of lastTwo) {
          if (out.length >= b) break;
          const who = e.kind === 'note' ? 'Owner' : e.kind === 'checkpoint' || e.kind === 'progress' ? `Worker · ${sanitize(selId)}` : 'Architect';
          for (const r of framedMessageCard(who, e.at, [conversationLine(e)], width)) {
            if (out.length >= b) break;
            out.push(r);
          }
        }
      }
    }
    // Tagged events (F): raw `ctrl … -> …` payloads never reach here. The
    // allowance reserves the history + NEXT ACTION + NEEDS ATTENTION block
    // below; when the pane is too short for both, the newest event wins
    // the last event slot (the flood test reads `event line 500` in the
    // bounded Overview pane at 80×24, where history collapses).
    if (out.length < b) {
      const tagged = taggedEventRows(state, width, Math.max(0, Math.min(4, Math.max(1, b - out.length - 6))));
      for (const r of tagged) { if (out.length >= b) break; out.push(r); }
    }
  }
  if (showSession && state.view !== 'overview') {
    const selId = state.focusedTaskId ?? state.selectedTaskId ?? state.tasks[0]?.id;
    if (selId !== undefined && out.length < b) {
      const task = state.tasks.find((t) => t.id === selId);
      line([{ text: `SESSION ${sanitize(selId)}${task !== undefined ? ` · ${sanitize(task.status)}` : ''} · ${'Enter steers · Esc steps back'}`, tone: 'label', bold: true }]);
      const cardRows = conversationRowsFor(state, selId, width, Math.max(0, Math.min(6, b - out.length - 2)));
      if (cardRows.length === 0) dim('(no session messages)');
      else for (const r of cardRows) { if (out.length >= b) break; out.push(r); }
    }
  }
  if (state.view === 'overview') {
    if (out.length < b) {
      // Section divider before WORKER STATE HISTORY (round 3 item 2).
      if (out.length > 0) out.push(sectionDividerRow(width));
      const histBudget = Math.max(0, b - out.length - 1);
      const hist = state.historyTableOpen
        ? historyTableRows(state, width, histBudget, nowMs)
        : historyRows(state, width, histBudget, nowMs);
      for (const r of hist) { if (out.length >= b - 1) break; out.push(r); }
    }
    // R-U05b review H: NEXT ACTION and NEEDS ATTENTION are separate
    // framed sections with aligned columns (mockup centre bottom).
    if (out.length < b) {
      out.push(sectionDividerRow(width));
      out.push(sectionTitleRow('Next action', '', width));
      line([{ text: '▸ ', tone: 'ready', bold: true }, { text: nextActionLine(state), tone: 'plain' }]);
    }
    if (out.length < b) {
      const feed = needsYouTasks(filteredTasks(state));
      out.push(sectionDividerRow(width));
      out.push(sectionTitleRow('Needs attention', feed.length > 0 ? String(feed.length) : '', width));
      if (feed.length === 0) {
        dim('No tasks need you');
      } else {
        const idW = Math.max(...feed.map((t) => displayWidth(t.id)), 4);
        for (const t of feed) {
          if (out.length >= b - 1) break;
          const word = statusWord(t.status);
          const glyphTone = statusTone(t.status);
          const glyph = t.status === 'awaiting-review' ? '◆' : t.status === 'failed' || t.status === 'rejected' ? '✖' : t.status === 'blocked' || t.status === 'escalated' ? '!' : '◆';
          const metaParts: string[] = [];
          if (t.changeName) metaParts.push(sanitize(t.changeName));
          metaParts.push(briefAgeLabel(t.createdAt ?? t.updatedAt, nowMs));
          line([
            { text: `${glyph} ${word}`, tone: glyphTone, bold: true },
            { text: `  ${padTo(sanitize(t.id), idW)}`, tone: 'name', bold: true },
            { text: `  ${sanitize(t.title ?? t.objective ?? '')}`, tone: 'plain' },
            { text: `  ${metaParts.join(' · ')}`, tone: 'dim' },
          ]);
        }
      }
    }
    return out.slice(0, b);
  }
  if (state.view === 'tasks') {
    title('Tasks');
    dim(fitSummaryLine(boardSummaryLine(state), width));
    const groups = groupedTasks(state);
    if (groups.length === 0) {
      dim('(no tasks)');
      // guided-onboarding-and-plain-ux: an empty task view names the first steps.
      dim('Start here — open a repo: press : then choose "Open project"');
      dim('Or discuss an idea: press : then choose "Idea & Spec chat"');
      dim('Or connect an AI provider in the Web UI Setup wizard, then press n for a task');
    }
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
    if (state.providers.length === 0) dim(state.dashboardUnavailable ? 'dashboard-unavailable (fixtures)' : state.dashboardArrived ? 'No providers registered — add one: devweft providers add <id>' : 'loading providers…');
    for (const p of state.providers) {
      const extra = p as TuiProviderRow & { resetAt?: string | null; source?: string | null; verifiedAt?: string | null };
      const reset = extra.resetAt ? new Date(extra.resetAt) : null;
      const resetLocal = reset ? reset.toLocaleString([], { hour12: false }) : '--';
      const resetUtc = reset ? reset.toISOString().replace('T', ' ').slice(0, 19) + 'Z' : '--';
      const age = extra.verifiedAt ? relativeAgeLabel(Date.parse(extra.verifiedAt), nowMs) : '--';
      // T08: a registered provider with no reading yet reads its registry
      // state plainly instead of a row of `--` fields.
      const registered = p.enabled === undefined ? '' : ` · ${p.enabled ? 'enabled' : 'disabled'}`;
      if (p.healthy === null && p.quotaUsedPct === null && !extra.resetAt && !extra.verifiedAt) {
        line([{ text: `${sanitize(p.id)}${registered} · health not checked yet`, tone: 'plain' }]);
        continue;
      }
      line([{ text: `${sanitize(p.id)}${registered === '' ? '' : `${registered} ·`} ${providerStatusText(p.healthy)} · Reset ${resetLocal} / ${resetUtc} UTC · source ${sanitize(extra.source ?? '--')} · verified ${age}`, tone: 'plain' }]);
    }
    return out.slice(0, b);
  }
  if (state.view === 'review') {
    title('Review');
    const awaiting = filteredTasks(state).filter((t) => t.status === 'awaiting-review');
    if (awaiting.length === 0) dim('Nothing awaiting review');
    for (const t of awaiting) line([{ text: `${TUI_ASCII ? statusAscii(t.status) : statusDot(t.status)} ${sanitize(t.id)} ${sanitize(t.title ?? t.objective ?? '')} — ${taskNextAction(t.status)}`, tone: 'plain' }]);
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
  if (state.view === 'specs') {
    title('Specs — OpenSpec changes');
    if (state.changes === null) dim('changes unavailable');
    else if (state.changes.length === 0) dim('(no open changes)');
    else for (const r of changesPaneRows(state, width, Math.max(0, b - out.length))) { if (out.length >= b) break; out.push(r); }
    return out.slice(0, b);
  }
  if (state.view === 'files') {
    // R-U04b project-files (tab 7): the selected project's file list from
    // GET /v1/projects/:id/files, verbatim. Unwired/refused states render
    // their notice; the live log stays in the session/detail panes.
    title('Files — project files');
    if (state.files === null) {
      dim(state.filesNotice ?? 'files unavailable — R-U04b seam not wired');
      return out.slice(0, b);
    }
    if (state.files.length === 0) {
      dim('(no tracked files)');
      return out.slice(0, b);
    }
    const marker = (i: number): string => (i === state.filesIndex ? '▸' : ' ');
    const sizeText = (row: TuiFileRow): string => (row.sizeBytes === null ? '—' : `${Math.round(row.sizeBytes / 1024)} KiB`);
    for (let i = 0; i < state.files.length; i += 1) {
      if (out.length >= b) break;
      const row = state.files[i] as TuiFileRow;
      const git = row.gitStatus !== null ? ` · ${sanitize(row.gitStatus)}` : '';
      const touched = row.touchedBy.length > 0 ? ` · touched ${row.touchedBy.length}` : '';
      line([{ text: `${marker(i)} ${sanitize(row.path)}`, tone: 'plain', bold: i === state.filesIndex }, { text: `  ${row.kind === 'dir' ? 'dir' : sizeText(row)}${git}${touched}`, tone: 'dim' }]);
    }
    if (out.length < b && state.filesTruncated) dim('… more files — list truncated (after cursor)');
    // Preview of the selected file (R-U04b files/preview): text renders
    // redacted content; binary/secret refusals stay labelled, never shown.
    if (out.length < b) {
      if (state.filePreviewPath !== null && state.filePreview !== null) {
        dim(`preview ${sanitize(state.filePreviewPath)}`);
        const preview = state.filePreview;
        if (preview.kind === 'text') {
          for (const l of preview.content.split('\n')) {
            if (out.length >= b - 1) break;
            line([{ text: sanitize(l), tone: 'plain' }]);
          }
          if (preview.truncated && out.length < b) dim('… preview truncated');
        } else {
          dim(preview.kind === 'binary' ? '(binary file — no preview)' : '(secret file — preview withheld)');
        }
      } else if (state.filePreviewNotice !== null) {
        dim(state.filePreviewNotice);
      } else {
        dim('Enter previews the selected file');
      }
    }
    if (out.length < b && state.filesNotice !== null) dim(state.filesNotice);
    return out.slice(0, b);
  }
  // Legacy names resolve defensively: the seven new views above cover every
  // TuiViewId, so this tail only guards against a stale/serialised state.
  title('Overview');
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
  specs: 'Spc',
  files: 'Fil',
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
  const layout = layoutColumnsFor(width, state.view, state.focusMode, state.treeOverlayOpen, state.rightPaneOpen, state.activePane);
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
  // tui-mission-control-v2 (D7) + R-U01b: global-search overlay — real
  // `GET /v1/search` groups verbatim; an unavailable kind shows its
  // notice, never fabricated rows. Rows prefer label/detail (R-U01b
  // shape) and fall back to the title/meta aliases older fixtures carry.
  if (state.searching) {
    overlay.push(`search: ${state.searchText || '(type to search tasks, specs, files, agents)'}`);
    if (state.searchGroups === null) {
      overlay.push(state.searchText === '' ? '(type a query)' : state.searchState === 'error' ? 'search failed — check the connection and retry' : 'search unavailable — no search source wired');
    } else if (state.searchGroups.length === 0) {
      overlay.push(state.searchState === 'error' ? 'search failed — check the connection and retry' : '(no results)');
    } else {
      for (const g of state.searchGroups) {
        overlay.push(`${sanitize(g.kind)}${g.unavailable === true ? ' (unavailable)' : ''}:`);
        if (g.unavailable === true || (g.notice !== undefined && g.notice !== null)) {
          overlay.push(`  ${sanitize(g.notice ?? 'unavailable')}`);
        }
        for (const r of g.rows.slice(0, 6)) {
          const label = r.label !== '' ? r.label : (r.title ?? '');
          const detail = r.detail !== '' ? r.detail : (r.meta ?? '');
          overlay.push(`  ${sanitize(r.id)}${label ? ` — ${sanitize(label)}` : ''}${detail ? ` · ${sanitize(detail)}` : ''}`);
        }
      }
    }
  }
  // tui-mission-control-v2 (D6/D7) + R-U03b task 4.2 (UF-14): new-task
  // dialog — existing change (archived listed but disabled) or a new one
  // (free-text name, stub created server-side), plus title + optional
  // tasks.md line id. Esc cancels sending nothing; Enter creates.
  if (state.newTaskOpen) {
    overlay.push('new task — choose an OpenSpec change:');
    const changes = state.changes ?? [];
    changes.forEach((c, i) => {
      overlay.push(`${i === state.newTaskIndex ? '▸' : ' '} ${sanitize(c.name)}  ${c.done}/${c.total}${c.archiveReady === true ? ' ✓ archive' : ''}${c.archived === true ? ' (archived)' : ''}`);
    });
    overlay.push(`${changes.length === state.newTaskIndex ? '▸' : ' '} + new stub change`);
    const stubSlot = state.newTaskIndex >= changes.length;
    overlay.push(stubSlot
      ? `  title: ${state.newTaskTitle === '' ? '(type the task title)' : sanitize(state.newTaskTitle)}`
      : `  title: ${state.newTaskTitle === '' ? '(type the task title)' : sanitize(state.newTaskTitle)} · change: ${sanitize(changes[state.newTaskIndex]?.name ?? '')}`);
    overlay.push(`  line id: ${state.newTaskSpecItemId === '' ? '(blank = next free)' : state.newTaskSpecItemId}`);
    if (stubSlot) {
      const raw = state.newTaskChangeRaw.trim();
      overlay.push(raw === ''
        ? '  new change name: (type a-z, 0-9, -)'
        : isValidChangeName(raw)
          ? `  new change name: ${sanitize(raw)}`
          : '  change name must match ^[a-z0-9][a-z0-9-]*$ (a-z, 0-9, -)');
    }
    overlay.push(stubSlot
      ? 'T types the name · Enter creates · Esc cancels (sends nothing)'
      : 'T title · L line id · Enter creates · Esc cancels (sends nothing)');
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
  // learning-paths task 5.2 (R-P02ae): Learn mission overlay — the
  // flagship catalogue row plus the server snapshot's chapter states
  // verbatim. Unwired reads its honest unavailable line; not-enrolled
  // offers enrol; enrolled walks chapters with the next one highlighted.
  // Wide shows title + state + checks and evidence; narrower stacks the
  // meta onto its own rows (see learnMissionDetailRows).
  const learnFrom = overlay.length;
  if (state.learnMissionOpen && state.learnReader !== null) {
    if (!state.learnOnly) {
      overlay.push(`lesson reader: ${learnReaderTabs(state.learnReader.tab)}`);
      if (state.learnMissionFailure !== null) overlay.push(state.learnMissionFailure);
      const page = Math.max(3, height - 14);
      for (const row of learnReaderRows(state, width - 2).slice(state.learnReader.scroll, state.learnReader.scroll + page)) overlay.push(`  ${row.text}`);
      overlay.push('↑↓ scroll · Tab lesson/briefs/glossary · i interview · m mentor · Esc back');
    }
  } else if (state.learnMissionOpen) {
    overlay.push('learn missions:');
    const mission = activeLearnMission(state);
    const picking = state.learnMissionFocus === 'missions';
    if (picking) {
      learnPickerRows(state).forEach((row, i) => {
        const cursor = i === state.learnMissionsIndex ? '▸' : ' ';
        overlay.push(row.kind === 'mission'
          ? `${cursor} ${sanitize(row.title)} (${sanitize(row.id)})${row.id === mission.id ? ' * open' : ''}`
          : `${cursor} ${sanitize(row.title)} — bundled, not installed (i installs)`);
      });
    } else {
      for (const entry of state.learnCatalogue) {
        if (entry.id !== mission.id) {
          overlay.push(`  ${sanitize(entry.title)} (${sanitize(entry.id)})`);
          continue;
        }
        overlay.push(`▸ ${sanitize(entry.title)} (${sanitize(entry.id)}) — ${sanitize(entry.costLine)}`);
        for (const objective of entry.objectives) overlay.push(`  · ${sanitize(objective)}`);
      }
    }
    const reading = state.learnMissionReading;
    if (state.learnMissionFailure !== null && state.learnMissionFailure !== '') {
      overlay.push(state.learnMissionFailure);
    }
    if (reading === null) {
      overlay.push('mission progress unavailable — no mission seam wired (start devweft serve, then reopen Learn)');
    } else if (reading.kind === 'unavailable') {
      overlay.push(`mission progress unavailable — ${reading.message}`);
    } else if (reading.kind === 'not-enrolled') {
      overlay.push(learnEnrolHint(mission));
    } else {
      const { snapshot } = reading;
      overlay.push(`mission ${sanitize(snapshot.enrolment.missionId)} v${sanitize(snapshot.enrolment.missionVersion)} · ${learnMissionSummary(snapshot).doneCount}/${snapshot.chapters.length} verified/completed · path ${sanitize(snapshot.enrolment.completionPath)}`);
      snapshot.chapters.forEach((chapter, i) => {
        const title = learnMissionTitle(mission, chapter.chapterId);
        const checks = learnMissionChecks(mission, chapter.chapterId);
        const meta = `${chapterStateLabel(chapter.state)}${checks !== '' ? ` · checks: ${checks}` : ''}`;
        overlay.push(`${i === state.learnMissionIndex && !picking ? '▸' : ' '} ${sanitize(title)} — ${meta}`);
        if (i === state.learnMissionIndex) {
          if (chapter.detail !== null && chapter.detail !== '') overlay.push(`  detail: ${chapter.detail}`);
          if (chapter.evidence.length > 0) overlay.push(`  evidence: ${chapter.evidence.join(', ')}`);
          if (state.learnMissionVerify !== null && state.learnMissionVerify.chapterId === chapter.chapterId) {
            for (const vline of learnMissionVerifyLines(
              { chapterId: state.learnMissionVerify.chapterId, passed: state.learnMissionVerify.passed, results: state.learnMissionVerify.results },
              title,
            )) overlay.push(vline);
          }
          const verbs = chapterActionsFor(chapter.state);
          if (state.learnMissionInput !== null && state.learnMissionInput.chapterId === chapter.chapterId) overlay.push(...learnMissionInputLines(state.learnMissionInput));
          else if (verbs.length > 0) overlay.push(`  ${learnChapterKeyHint(verbs)} — the server re-checks every step`);
        }
      });
    }
    if (state.learnPaths === null) {
      overlay.push('learning paths:');
      overlay.push(
        state.learnPathsFailure ?? 'learning paths unavailable — no catalogue loaded yet (start devweft serve, then reopen Learn)',
      );
    } else {
      for (const line of learningPathOverlayLines(state.learnPaths, {
        selectedPathId: state.learnPathsGoal,
        cursorIndex: state.learnMissionFocus === 'paths' ? state.learnPathsIndex : null,
        focused: state.learnMissionFocus === 'paths',
      })) {
        overlay.push(sanitize(line));
      }
      if (state.learnPathsFailure !== null) overlay.push(state.learnPathsFailure);
    }
    overlay.push(state.learnMissionFocus === 'paths'
      ? 'learning-path focus · ↑↓ move · Enter sets the goal · Tab returns to chapters · Esc back'
      : picking
      ? 'mission picker · ↑↓ move · Enter opens · i installs a bundled path · g/Esc back'
      : 'Enter/r read · s/v/b/c/o chapter verbs · i interview · m mentor · Tab paths · g missions · Esc back');
  }
  const learnTo = overlay.length;
  // design-companions task 4.2 (R-P01k): palette companions picker —
  // catalogue licence + probe status per companion, PTY-safe plain text
  // (the renderer adds colour only). Built-in companions read `built-in`
  // (always available, no probe); `unknown` keeps its reason when the
  // probe carried one.
  if (state.companionsOpen && state.companionRows.length > 0) {
    overlay.push('design companions:');
    state.companionRows.forEach((row, i) => {
      const status = row.builtIn ? 'built-in' : row.status === 'found' ? 'found' : row.status === 'not-found' ? 'not found' : 'unknown';
      const licence = row.label !== '' ? row.label : row.licence;
      const detail = row.detail !== undefined && row.detail !== '' ? ` · ${row.detail}` : '';
      overlay.push(`${i === state.companionsIndex ? '▸' : ' '} ${sanitize(row.name)} — ${status} · ${sanitize(licence)}${row.isDefault ? ' (default)' : ''}${detail}`);
    });
    overlay.push('↑↓ move · Enter shows the selected companion · Esc back');
  }

  // R-Q05 TUI packs view: read-only pack storage + profiles overlay.
  if (state.packsOpen) {
    if (state.packsInput !== null) {
      for (const line of packStorageLines(state.packsInput, 80, state.packsProfileIndex)) {
        overlay.push(sanitize(line));
      }
    } else if (state.packsMessage !== null) {
      overlay.push(state.packsMessage);
    } else {
      overlay.push('loading packs…');
    }
    overlay.push('Esc back');
  }

  // T09: palette Setup / Settings panel.
  if (state.infoPanel !== null) {
    const panel = state.infoPanel;
    overlay.push(panel.kind === 'setup' ? 'Setup — local checks' : 'Settings');
    if (panel.lines !== null) for (const l of panel.lines) overlay.push(`  ${l}`);
    else overlay.push(panel.message ?? (panel.kind === 'setup' ? 'running setup checks…' : 'loading settings…'));
    if (panel.lines !== null && panel.message !== null) overlay.push(panel.message);
    overlay.push('Esc back');
  }

  // Store recovery: read-only health and snapshots, then the restore command.
  if (state.recoveryOpen) {
    if (state.recoveryLines !== null) {
      for (const line of state.recoveryLines) overlay.push(sanitize(line));
    } else if (state.recoveryMessage !== null) {
      overlay.push(state.recoveryMessage);
    } else {
      overlay.push('loading store recovery…');
    }
    overlay.push('Esc back');
  }

  // Architect plan: active architect (primary or backup), the model step and
  // the hand-back time — the same facts `devweft architect status` prints.
  if (state.architectureOpen) {
    if (state.architectureLines !== null) {
      for (const line of state.architectureLines) overlay.push(sanitize(line));
    } else if (state.architectureMessage !== null) {
      overlay.push(state.architectureMessage);
    } else {
      overlay.push('loading architect plan…');
    }
    overlay.push('w cycle task weight · Esc back');
  }

  // Open-project folder browser (project-open-and-workspace-resume).
  if (state.openProjectOpen) {
    overlay.push(`Open project — ${state.openProjectPath ?? 'choose a folder'}`);
    if (state.openProjectRoots.length > 0) {
      overlay.push(`roots: ${state.openProjectRoots.map((r) => `${sanitize(r.label)} (${sanitize(r.path)})`).join(' · ')}`);
    }
    if (state.openProjectEntries.length === 0) {
      overlay.push(state.openProjectMessage ?? 'loading folders…');
    } else {
      state.openProjectEntries.forEach((entry, i) => {
        const marks = [entry.hasGit ? 'Git' : '', entry.hasOpenSpec ? 'OpenSpec' : '', entry.alreadyRegistered ? 'Opened' : ''].filter((m) => m !== '').join(' ');
        overlay.push(`${i === state.openProjectIndex ? '▸' : ' '} ${sanitize(entry.name)}/${marks === '' ? '' : `  [${marks}]`}`);
      });
      if (state.openProjectMessage !== null) overlay.push(state.openProjectMessage);
    }
    overlay.push('↑↓ move · Enter open repo or enter folder · u up · Esc back');
  }

  // Idea & Spec chat overlay (ai-requirements-chat-and-spec-pipeline).
  if (state.ideaOpen) {
    overlay.push('Idea & Spec chat');
    if (state.ideaMessage !== null) overlay.push(state.ideaMessage);
    const sessions = state.ideaSessions;
    if (sessions === null) {
      overlay.push('loading chats…');
    } else if (sessions.length === 0) {
      overlay.push('No chats yet — press n to start one (uses DEVWEFT_IDEATION_* settings) or use the Web UI Idea & Spec panel.');
    } else {
      overlay.push(`Chats: ${sessions.map((s) => `${s.id === state.ideaActiveId ? '▸' : ' '}${sanitize(s.title || s.id)} (${sanitize(s.model)})`).join(' · ')}`);
      if (state.ideaActiveId === null) {
        overlay.push('Tab next chat · Enter opens the highlighted chat · n new chat · Esc back'.replace('Esc', '[Esc]'));
      }
    }
    if (state.ideaActiveId !== null) {
      const recent = state.ideaMessages.slice(-10);
      if (recent.length === 0) overlay.push('(no messages yet — type below and press Enter)');
      for (const m of recent) {
        overlay.push(`${m.role === 'user' ? 'You' : m.role === 'system' ? 'Context' : 'AI'}: ${sanitize(m.content).replace(/\s+/g, ' ').slice(0, 200)}`);
      }
      overlay.push(`› ${state.ideaInput}`);
    }
    overlay.push('type message · Enter send · Tab next chat · n new chat · [Esc] close');
  }

  // Opened from the workspace's L key: draw Learn in the workspace's own frame (header, one rounded panel, key footer).
  if (state.learnOnly && state.learnMissionOpen) return learnFrameRows(state, overlay.slice(learnFrom, learnTo - 1), width, height, nowMs);

  // Fixed frame chrome (tui-mission-control-v2 D1/D2): header, view tabs
  // 1–7 with counts + search, KPI strip (3 rows ≥120, 1 row narrower),
  // panes, command line, footer. Below 120 the pane switcher replaces the
  // short view bar; the wide tree still carries the VIEWS list.
  const footer = footerRows(state, mode, width, height);
  const narrowChrome = width < 120;
  const kpiRows = kpiStripRows(state, width);
  const chromeRows = 1 + 1 + kpiRows.length + (narrowChrome ? 1 : 0) + 1 + footer.length;
  const fixedRows = chromeRows;
  const overlayBudget = Math.max(1, height - fixedRows);
  const overlayShown = overlay.slice(-Math.min(overlay.length, Math.max(0, overlayBudget - 1)));
  const paneBudget = Math.max(1, height - fixedRows - overlayShown.length);

  const out: TuiRow[] = [];
  out.push(headerRow(state, width, nowMs));
  out.push(viewTabRow(state, width));
  for (const r of kpiRows) out.push(r);
  if (narrowChrome) out.push(paneSwitcherRow(state, width));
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
  // R-U05b review B + round 2 item 1: each visible pane is drawn as a real
  // framed box (`┌─┐│…│└─┘`, `border` tone `#2A3852`, ASCII `+`/`|` fallback)
  // and JOINED PANES SHARE ONE VERTICAL EDGE — the mockup's `border-right`
  // grid — never two adjacent `││`. The frame costs 2 rows per pane, so the
  // CONTENT budget shrinks by 2 and the total body stays exactly
  // `bodyBudget` — the exact-fit invariant (chrome + body = height) is
  // unchanged. A lone pane fills the width.
  const edgesFor = (index: number, count: number): PaneEdgeSides => {
    if (count <= 1) return 'both';
    if (index === 0) return 'left';
    if (index === count - 1) return 'right';
    return 'none'; // middle pane: the join dividers are its verticals
  };
  const framedPane = (rowsIn: readonly TuiRow[], w: number, target: number, edges: PaneEdgeSides): TuiRow[] => {
    const contentBudget = Math.max(0, target - 2);
    const content = padSegRows(rowsIn.slice(0, contentBudget), contentBudget);
    return framePaneRows(content, Math.max(2, w), ascii, edges);
  };
  const joinCols = (colsIn: ReadonlyArray<{ rows: readonly TuiRow[]; w: number }>): TuiRow[] => {
    const n = Math.max(...colsIn.map((c) => c.rows.length));
    const g = paneFrameGlyphs(ascii);
    const outRows: TuiRow[] = [];
    for (let i = 0; i < n; i += 1) {
      const segs: TuiSeg[] = [];
      const isTop = i === 0;
      const isBottom = i === n - 1;
      colsIn.forEach((c, ci) => {
        if (ci > 0) {
          // Shared edge between adjoining panes: `│` down the body, `┬`/`┴`
          // tee junctions where it meets the top/bottom border rows, so the
          // joined panes read as one continuous box grid (round 2 item 1).
          const edge = isTop && !isBottom ? g.ht : isBottom && !isTop ? g.hb : divider;
          segs.push({ text: edge, tone: 'border' });
        }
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
  const treeW = Math.max(1, layout.treeW);
  const paneCount = (layout.treeVisible ? 1 : 0) + 1 + (layout.inspectorVisible ? 1 : 0);
  const treeEdges: PaneEdgeSides = layout.treeVisible ? edgesFor(0, paneCount) : 'both';
  const mainEdges: PaneEdgeSides = edgesFor(layout.treeVisible ? 1 : 0, paneCount);
  const inspectorEdges: PaneEdgeSides = layout.inspectorVisible ? edgesFor(paneCount - 1, paneCount) : 'both';
  const treeFramed = framedPane(
    treeGroupRows(state, Math.max(2, treeW - paneEdgeCount(treeEdges)), nowMs, { showViews: isWide }),
    treeW, bodyBudget, treeEdges,
  );
  const mainFramed = framedPane(
    mainViewRows(state, Math.max(2, layout.mainW - paneEdgeCount(mainEdges)), bodyBudget, nowMs),
    layout.mainW, bodyBudget, mainEdges,
  );
  const inspectorFramed = framedPane(
    inspectorRows(state, Math.max(2, layout.inspectorW - paneEdgeCount(inspectorEdges)), nowMs),
    layout.inspectorW, bodyBudget, inspectorEdges,
  );
  if (layout.treeVisible && layout.inspectorVisible) {
    out.push(...joinCols([{ rows: treeFramed, w: layout.treeW }, { rows: mainFramed, w: layout.mainW }, { rows: inspectorFramed, w: layout.inspectorW }]));
  } else if (layout.treeVisible && layout.dividers > 0) {
    out.push(...joinCols([{ rows: treeFramed, w: layout.treeW }, { rows: mainFramed, w: layout.mainW }]));
  } else if (layout.inspectorVisible) {
    // 100–119 switcher on the inspector: it alone fills the width (D2).
    out.push(...inspectorFramed);
  } else if (layout.treeVisible) {
    // Very narrow overlay at full width, or the tree switcher pane: the
    // tree replaces the body (D2).
    out.push(...treeFramed);
  } else {
    out.push(...mainFramed);
  }
  out.push(commandLineRow(state, width));
  out.push(...footer);
  // Guarantee: never taller than the terminal, never wider than cols.
  return out.slice(0, height).map((r) => ({ segs: truncateSegs(r.segs, width) }));
}

/** Tone for one Learn line: headings, the cursor row, sub-points and honest "not wired" notes read differently. */
function learnLineTone(line: string): Pick<TuiSeg, 'tone' | 'bold' | 'bg'> {
  if (/^(learn missions|learning paths)\b.*:$/.test(line) || line.startsWith('learning paths (')) return { tone: 'accent', bold: true };
  if (line.startsWith('▸')) return { tone: 'name', bold: true, bg: 'raised' };
  if (line.startsWith('*')) return { tone: 'done' };
  if (line.startsWith('◆ ')) return { tone: 'name', bold: true };
  if (/not connected yet|unavailable/.test(line)) return { tone: 'dim' };
  if (line.startsWith('not enrolled')) return { tone: 'review' };
  if (line.startsWith('mission ')) return { tone: 'done', bold: true };
  if (/^\s+(·|detail:|evidence:|packs:|Enter )/.test(line) || /^\s{3,}/.test(line)) return { tone: 'secondary' };
  if (/^\s*paths: /.test(line)) return { tone: 'dim' };
  return { tone: 'plain' };
}

/**
 * Learn in the workspace frame (TUI polish 2026-12-24): the header the
 * workspace shows, one rounded "Learn" panel with the mission and path
 * lines, and a key footer. Long content scrolls to keep the cursor row in view.
 */
export function learnFrameRows(state: TuiModelState, lines: readonly string[], width: number, height: number, nowMs: number): TuiRow[] {
  const ascii = TUI_ASCII;
  const b = ascii ? { tl: '+', tr: '+', bl: '+', br: '+', h: '-', v: '|' } : { tl: '╭', tr: '╮', bl: '╰', br: '╯', h: '─', v: '│' };
  const time = new Date(nowMs).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
  const project = sanitize(state.projectName ?? state.projectId ?? 'all projects');
  const left: TuiSeg[] = [{ text: ' ◆ ', tone: 'accent', bold: true }, { text: 'DevWeft', tone: 'wordmark', bold: true }, { text: ' › ', tone: 'dim' }, { text: project, tone: 'name', bold: true }, { text: ' › ', tone: 'dim' }, { text: 'Learn', tone: 'accent', bold: true }];
  const right: TuiSeg[] = [...connectionPillSegs(state), { text: `  ${time} `, tone: 'dim' }];
  const gap = Math.max(1, width - rowText({ segs: left }).length - rowText({ segs: right }).length);
  const out: TuiRow[] = [{ segs: truncateSegs([...left, { text: ' '.repeat(gap), tone: 'plain' }, ...right], width) }];
  const inner = Math.max(1, width - 4);
  const body: Array<{ text: string; style: Pick<TuiSeg, 'tone' | 'bold' | 'bg'> }> = [];
  const reader = state.learnReader;
  if (reader !== null) {
    if (state.learnMissionFailure !== null) for (const text of wrapWords(state.learnMissionFailure, inner)) body.push({ text, style: { tone: 'review' } });
    for (const row of learnReaderRows(state, inner)) body.push({ text: row.text, style: row.heading ? { tone: 'accent', bold: true } : { tone: 'plain' } });
    lines = [];
  }
  // Section headings read as titles with a blank line above.
  for (const raw of lines) {
    let l = raw;
    // The catalogue entry is a title, not a cursor row: mark it ◆ so only the real cursor is highlighted.
    if (state.learnMissionFocus !== 'missions' && l.startsWith('▸ ') && state.learnCatalogue.some((e) => l.startsWith(`▸ ${sanitize(e.title)} (`))) l = `◆ ${l.slice(2)}`;
    if (l === 'learn missions:') l = 'Missions';
    // The enrolment line becomes the Chapters heading: "Chapters · 0/10 verified/completed · path local".
    else if (/^mission \S+ v\S+ · /.test(l)) { body.push({ text: '', style: { tone: 'plain' } }); l = `Chapters · ${l.split(' · ').slice(1).join(' · ')}`; }
    else if (l.startsWith('learning paths')) l = `Learning paths${l.includes('(') ? ` · ${l.slice(l.indexOf('(') + 1, l.lastIndexOf(')'))}` : ''}`;
    if ((l === 'Missions' || l.startsWith('Learning paths')) && body.length > 0) body.push({ text: '', style: { tone: 'plain' } });
    for (const piece of eachLine(l, inner)) body.push({ text: piece, style: l === 'Missions' || l.startsWith('Learning paths') || l.startsWith('Chapters · ') ? { tone: 'accent', bold: true } : learnLineTone(piece) });
  }
  const bodyH = Math.max(1, height - 4);
  const cursor = body.reduce((at, r, i) => (r.text.startsWith('▸') ? i : at), 0);
  const top = body.length <= bodyH ? 0 : Math.max(0, Math.min(body.length - bodyH, reader !== null ? reader.scroll : cursor - Math.floor(bodyH / 2)));
  const title = ` Learn${reader !== null ? ` · ${learnReaderTabs(reader.tab)}` : ''}${body.length > bodyH ? ` ${top + 1}-${Math.min(body.length, top + bodyH)}/${body.length}` : ''} `;
  out.push({ segs: truncateSegs([{ text: b.tl, tone: 'border' }, { text: title, tone: 'accent', bold: true }, { text: b.h.repeat(Math.max(0, width - 2 - title.length)) + b.tr, tone: 'border' }], width) });
  for (let i = 0; i < bodyH; i += 1) {
    const r = body[top + i];
    const text = r ? r.text : '';
    const pad = ' '.repeat(Math.max(0, inner - displayWidth(text)));
    out.push({ segs: truncateSegs([{ text: `${b.v} `, tone: 'border' }, { text: `${text}${pad}`, ...(r ? r.style : { tone: 'plain' as const }) }, { text: ` ${b.v}`, tone: 'border' }], width) });
  }
  out.push({ segs: truncateSegs([{ text: b.bl + b.h.repeat(Math.max(0, width - 2)) + b.br, tone: 'border' }], width) });
  const keys: Array<[string, string]> = reader !== null
    ? [['Tab', 'lesson/briefs/glossary'], ['↑↓', 'scroll'], ...(reader.tab === 'briefs' ? [['←→', 'brief'] as [string, string]] : []), ['i', 'interview'], ['m', 'mentor'], ['Esc', 'back']]
    : state.learnMissionFocus === 'missions'
    ? [['↑↓', 'move'], ['⏎', 'open'], ['i', 'install'], ['g', 'chapters'], ['Esc', 'back']]
    : state.learnMissionFocus === 'paths'
    ? [['Tab', 'chapters'], ['↑↓', 'move'], ['⏎', 'set goal'], ['Esc', 'back to workspace']]
    : state.learnMissionInput !== null
      ? (state.learnMissionInput.kind === 'confirm' ? [['y', 'confirm'], ['Esc', 'cancel']] : [['⏎', 'verify'], ['Esc', 'cancel']])
      : [['g', 'missions'], ['Tab', 'learning paths'], ['↑↓', 'move'], ['⏎', 'read'], ...learnFrameVerbKeys(state), ['i', 'interview'], ['m', 'mentor'], ['Esc', 'back to workspace']];
  const foot: TuiSeg[] = [];
  for (const [k, label] of keys) foot.push({ text: ` ${k}`, tone: 'accent', bold: true }, { text: ` ${label} `, tone: 'dim' });
  out.push({ segs: truncateSegs(foot, width) });
  return out.slice(0, height);
}

/** Footer keys for the highlighted chapter's verbs (s start, v verify, b block, c complete, o reopen). */
function learnFrameVerbKeys(state: TuiModelState): Array<[string, string]> {
  const chapter = learnMissionChapterSelection(state);
  if (chapter === null) return [];
  return chapterActionsFor(chapter.state).flatMap((v): Array<[string, string]> => (LEARN_VERB_KEYS[v] !== undefined ? [[LEARN_VERB_KEYS[v]!, v]] : []));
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
    '1 / 2 / 3 / 4 / 5 / 6 / 7  views: Overview · Tasks · Agents · Providers · Review · Specs · Files',
    '↑↓ / j k  move-or-scroll (board moves selection; Log/Events scroll; focused centre pane walks worker-history segments)',
    'H  worker-history text data-table toggle (Overview; Enter drills into a segment, Esc steps back)',
    'h / l  collapse / expand the selected tree group (Workers · Waiting · Archived; Waiting/Archived start collapsed — l expands the selected task\u2019s lane)',
    'PageUp / PageDown  turn the server page (Tasks pane) or scroll',
    'Enter  focus the selected pane/item; Enter again on a focused task opens the steer composer (Esc steps back)',
    'T  toggle the right pane at 120–159 cols; the tree overlay below 100 cols',
    ': / Ctrl-K  command palette (approve · integrate · review · retry · pause · switch project · filter · search · setup · settings · learn missions · design companions)',
    '/  global search (tasks, specs, files, agents) — Esc closes, never quits',
    'f  filter the task list (inside a review confirmation: verdict fail)',
    'r  in the Review view: review the selected task (two-step confirm); elsewhere: open Review',
    'n/p hunk · ]/[ file  move inside the Review diff',
    '?  this help (press ? again or Esc to close)',
    't  cycle theme (dark · light · high-contrast)',
    'a  approve (scoped, two-step confirm)',
    'i  integrate into ai/integration (two-step confirm)',
    'r  review (two-step confirm)',
    'R  retry · p  pause/resume',
    'c cancel (two-step confirm) · h hold/release hold · x request changes (note required)',
    'l  expand the selected tree group',
    'n  new task: OpenSpec change picker (R-U03); steer is Enter on a focused task',
    '↑↓ / j k in Files (tab 7)  move the file list · Enter previews · o opens in the editor',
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

/**
 * Playground surface, TUI side (learning-playgrounds tasks 5.1/5.2,
 * DW-026; ADR-041): the terminal rendering of the canonical surface the
 * Web Learn view consumes — the SAME authored text equivalents (D5), the
 * seeded/fallback labelling, and the five-action controls with their
 * closed keyboard equivalents. Text equivalents come from the one
 * authored source both surfaces read; state is named in words, never
 * colour alone, and the terminal keeps no colour-only signal. This
 * helper is pure presentation over an authored simulation shape: it
 * steps nothing, calls no model and fetches nothing (the settled
 * session loop stays the authority). Bounded + sanitised like every
 * Learn-mission row the frame paints.
 */
export interface TuiPlaygroundStep {
  id: string;
  textEquivalent: string;
}

export interface TuiPlaygroundSimulation {
  playgroundId: string;
  domainProfile: string;
  seed: number;
  initialTextEquivalent: string;
  steps: readonly TuiPlaygroundStep[];
}

/** The closed five-action key map (task 5.1), mirrored from the canonical
 *  seam so the terminal names the same keys the Web surface offers. */
export const TUI_PLAYGROUND_ACTION_KEYS: readonly { key: string; action: string; label: string }[] = [
  { key: 's', action: 'step', label: 'Step' },
  { key: 'p', action: 'predict', label: 'Predict' },
  { key: 'm', action: 'modify', label: 'Modify' },
  { key: 'r', action: 'reset', label: 'Reset' },
  { key: 'o', action: 'observe', label: 'Observe' },
];

const TUI_PLAYGROUND_ACTION_BY_KEY: ReadonlyMap<string, string> = new Map(
  TUI_PLAYGROUND_ACTION_KEYS.map((e) => [e.key, e.action] as const),
);

/** The action a terminal key press invokes, or null when unmapped. */
export function tuiPlaygroundActionForKey(key: string): string | null {
  if (typeof key !== 'string' || key.length !== 1) return null;
  return TUI_PLAYGROUND_ACTION_BY_KEY.get(key.toLowerCase()) ?? null;
}

/** State words for the current stop (pattern/label, never colour alone). */
function tuiPlaygroundStateWords(index: number, totalSteps: number, stepId: string): string {
  if (index === 0) return 'Seeded initial state';
  if (index >= totalSteps) return `End of authored steps — ${stepId}`;
  return `Authored step ${index} of ${totalSteps} — ${stepId}`;
}

/**
 * Plain (non-TTY) playground lines (tasks 5.1/5.2): the header names the
 * live seed, the fallback line (when a browser runtime is missing) names
 * it with the deterministic text alternative, every authored step renders
 * its D5 text equivalent verbatim (current stop marked, state in words),
 * and the five-action controls carry their keyboard equivalents. No ANSI.
 */
export function learnPlaygroundPlainLines(
  sim: TuiPlaygroundSimulation,
  options: {
    stepIndex: number;
    reducedMotion?: boolean;
    /** Missing browser runtime name, when the fallback is showing. */
    fallbackRuntime?: string | null;
    /** Authored D5 text alternative body (learning-playgrounds 3.2),
     *  rendered verbatim when the runtime is unavailable. */
    textAlternative?: string | null;
    /** Verified Group A frame route (learning-playgrounds 3.1); the
     *  terminal names the route it cannot embed — the browser surface
     *  owns the iframe — instead of pretending to run it. */
    frameSrc?: string | null;
  },
): string[] {
  const total = sim.steps.length;
  const raw = options?.stepIndex;
  const index = typeof raw !== 'number' || !Number.isSafeInteger(raw) || raw < 0
    ? 0
    : Math.min(raw, total);
  const clean = (v: unknown): string => sanitize(String(v)).replace(/\s+/g, ' ').trim().slice(0, 400);
  const id = clean(sim?.playgroundId) || 'playground';
  const profile = clean(sim?.domainProfile);
  const seed = typeof sim?.seed === 'number' && Number.isSafeInteger(sim.seed) ? sim.seed : 0;
  const out: string[] = [
    `▸ playground ${id}${profile !== '' ? ` (${profile})` : ''} — Seeded state (seed ${seed}) — deterministic, replays identically`,
  ];
  const runtime = options?.fallbackRuntime;
  if (typeof runtime === 'string' && runtime.trim() !== '') {
    out.push(`Browser runtime "${clean(runtime)}" unavailable — showing the deterministic text alternative for the same exercise`);
  }
  const textAlt = clean(options?.textAlternative ?? '');
  if (textAlt !== '') {
    out.push(`text alternative: ${textAlt}`);
  }
  const frameSrc = clean(options?.frameSrc ?? '');
  if (frameSrc !== '') {
    out.push(`frame: ${frameSrc} (sandboxed iframe — the browser surface embeds it; the terminal shows the text alternative)`);
  }
  const initialText = clean(sim?.initialTextEquivalent);
  out.push(`${index === 0 ? '▸' : '·'} initial: ${initialText}`);
  const authored = Array.isArray(sim?.steps) ? sim.steps : [];
  authored.forEach((step, i) => {
    const stepId = clean(step?.id) || `step-${i + 1}`;
    out.push(`${i + 1 === index ? '▸' : '·'} step:${stepId}: ${clean(step?.textEquivalent)}`);
  });
  const currentId = index === 0 ? 'initial' : `step:${clean(authored[index - 1]?.id) || `step-${index}`}`;
  const currentText = index === 0 ? initialText : clean(authored[index - 1]?.textEquivalent);
  out.push(`state: ${tuiPlaygroundStateWords(index, total, currentId)}. ${currentText}`);
  out.push(
    `actions: ${TUI_PLAYGROUND_ACTION_KEYS.map((e) => `${e.label} (${e.key})`).join(' · ')}`,
  );
  return out.map((line) => sanitize(line).slice(0, 400));
}

/**
 * Debug/Failure lab surfaces, TUI side (learning-debug-and-failure-labs
 * task 5.2, DW-026; ADR-041): the terminal rendering of the canonical
 * debug-surface seam the Web Learn view consumes — the SAME seeded/
 * simulated provenance labelling, step/status text equivalents, state
 * in words (never colour alone), snapshot-reset scope and recovery
 * state. A forged record label never renders; a claimed recovery reads
 * not verified. Pure presentation over a settled lab record shape: it
 * steps nothing, calls no model and fetches nothing. Bounded +
 * sanitised like every Learn-mission row the frame paints.
 */

export interface TuiDebugLabRecord {
  instanceId: string;
  defectId: string;
  step: string;
  label?: string;
  snapshotSha256: string;
  verified: boolean;
  isolatedRootCause?: string | null;
  regression?: { testId: string; failedBefore: boolean; passedAfter: boolean } | null;
  missingEvidence: string[];
}

export interface TuiFailureLabRecord {
  instanceId: string;
  family: string;
  status: string;
  label?: string;
  snapshotSha256: string;
  verified: boolean;
  recovery?: { kind: string; check: string } | null;
  leak?: { patternKind: string; file: string; line: number; rotationRecordId?: string | null } | null;
  missingEvidence: string[];
}

const TUI_DEBUG_LAB_LABEL = 'seeded defect (simulated)';
const TUI_FAILURE_LAB_LABEL = 'simulated fault (Failure Academy)';
const TUI_LAB_RESET_SCOPE =
  'Reset restores the lab copy only — the lab snapshot copy is restored; the real project, other instances and shared evidence are untouched';

const TUI_DEBUG_STEP_LABELS: Record<string, string> = {
  seeded: 'Seeded',
  investigating: 'Investigating',
  reproduced: 'Reproduced',
  isolated: 'Isolated',
  fixed: 'Fixed',
  'regression-verified': 'Regression verified',
};

const TUI_FAIL_STATUS_LABELS: Record<string, string> = {
  seeded: 'Seeded — fault not yet injected',
  injected: 'Fault injected — recovery still to run',
  recovered: 'Recovered — verification still to run',
  verified: 'Verified',
};

function tuiDebugStepLabel(step: string): string {
  return TUI_DEBUG_STEP_LABELS[step] ?? step;
}

function tuiFaultStatusLabel(status: string): string {
  return TUI_FAIL_STATUS_LABELS[status] ?? status;
}

function tuiDebugLineFor(step: string, lab: TuiDebugLabRecord, clean: (v: unknown) => string): string {
  switch (step) {
    case 'seeded':
      return `the defect "${clean(lab.defectId)}" is seeded in the disposable lab copy (snapshot ${clean(lab.snapshotSha256) || 'unknown'}), labelled ${TUI_DEBUG_LAB_LABEL}`;
    case 'investigating':
      return 'the learner examines the lab logs and records what was found';
    case 'reproduced':
      return lab.regression?.failedBefore
        ? `the failure reproduced: regression test "${clean(lab.regression.testId)}" recorded failed on the seeded code`
        : 'the failure is reproduced against the seeded code';
    case 'isolated':
      return lab.isolatedRootCause
        ? `the learner stated the root cause: ${clean(lab.isolatedRootCause)}`
        : 'the learner states the isolated root cause in the lab copy';
    case 'fixed':
      return 'the fix is applied in the disposable lab copy only; the real project is untouched';
    case 'regression-verified':
      return lab.regression?.passedAfter
        ? `regression test "${clean(lab.regression.testId)}" recorded passed after the fix — failure-before, pass-after completes the lab`
        : 'the regression test passes after the fix (a pass first seen only after the fix never completes the lab alone)';
    default:
      return `step ${clean(step)} as recorded`;
  }
}

function tuiFailLineFor(status: string, lab: TuiFailureLabRecord, clean: (v: unknown) => string): string {
  switch (status) {
    case 'seeded':
      return `the "${clean(lab.family)}" lab is seeded in the disposable copy, labelled ${TUI_FAILURE_LAB_LABEL}; nothing is injected yet`;
    case 'injected':
      return 'the labelled fault was injected into the disposable lab copy only, at a safe checkpoint';
    case 'recovered':
      return 'recovery was performed in the lab copy; verification has not yet run — a claim never substitutes for it';
    case 'verified':
      return lab.recovery
        ? `recovery verified (${clean(lab.recovery.kind)}): ${clean(lab.recovery.check)}`
        : 'recovery verified by the per-family check against the pinned snapshot';
    default:
      return `status ${clean(status)} as recorded`;
  }
}

/**
 * Plain (non-TTY) debug-lab lines (task 5.2): the header names the
 * standing seeded label (provenance only — a forged record label never
 * renders), every evidence-order step renders its text equivalent with
 * state in words (current step marked), the snapshot-reset scope names
 * its lab-only reach, and recovery state reads verified only on the
 * failed-before/passed-after record. No ANSI.
 */
export function learnDebugLabPlainLines(
  lab: TuiDebugLabRecord,
  _options?: { reducedMotion?: boolean | undefined },
): string[] {
  const clean = (v: unknown): string => sanitize(String(v)).replace(/\s+/g, ' ').trim().slice(0, 400);
  const instanceId = clean(lab?.instanceId) || 'instance';
  const defectId = clean(lab?.defectId) || 'defect';
  const steps = Object.keys(TUI_DEBUG_STEP_LABELS);
  const current = steps.includes(lab?.step) ? lab.step : String(lab?.step ?? 'seeded');
  const currentIdx = Math.max(0, steps.indexOf(current));
  const verified = lab?.verified === true;
  const missing = verified ? [] : [...(lab?.missingEvidence ?? [])];
  const out: string[] = [
    `▸ debug lab ${instanceId} (${defectId}) — ${TUI_DEBUG_LAB_LABEL} — defect in a disposable lab copy; snapshot ${clean(lab?.snapshotSha256) || 'unknown'} is the reset point (clean Essential state, nothing fetched)`,
  ];
  steps.forEach((step, i) => {
    const label = tuiDebugStepLabel(step);
    const state = i === currentIdx ? `${label} (current)` : i < currentIdx ? `${label} (recorded)` : `${label} (not yet recorded)`;
    out.push(`${i === currentIdx ? '▸' : '·'} step:${step}: Debug Lab step ${label}: ${tuiDebugLineFor(step, lab, clean)} [${state}]`);
  });
  out.push(`state: ${tuiDebugStepLabel(current)}`);
  out.push(`reset: Reset lab snapshot — ${TUI_LAB_RESET_SCOPE}`);
  out.push(
    verified
      ? 'recovery: Verified — regression test failed on the seeded code and passed after the fix'
      : `recovery: Not verified — a fix alone never verifies; the failed-before/passed-after regression order decides — missing: ${missing.map(clean).join(', ') || 'verification'}`,
  );
  return out.map((line) => sanitize(line).slice(0, 400));
}

/**
 * Plain (non-TTY) failure-lab lines (task 5.2): the header names the
 * standing simulated label (provenance only), every status stop renders
 * its text equivalent with state in words (current marked), the
 * snapshot-reset scope names its lab-only reach, and recovery reads
 * verified only on recorded verification (a claim stays not verified).
 * A leak location is named by file/line/kind — its value never shown.
 * No ANSI.
 */
export function learnFailureLabPlainLines(
  lab: TuiFailureLabRecord,
  _options?: { reducedMotion?: boolean | undefined },
): string[] {
  const clean = (v: unknown): string => sanitize(String(v)).replace(/\s+/g, ' ').trim().slice(0, 400);
  const instanceId = clean(lab?.instanceId) || 'instance';
  const family = clean(lab?.family) || 'fault';
  const statuses = Object.keys(TUI_FAIL_STATUS_LABELS);
  const current = statuses.includes(lab?.status) ? lab.status : String(lab?.status ?? 'seeded');
  const currentIdx = Math.max(0, statuses.indexOf(current));
  const verified = lab?.verified === true && lab?.status === 'verified';
  const missing = verified ? [] : [...(lab?.missingEvidence ?? [])];
  const out: string[] = [
    `▸ failure lab ${instanceId} (${family}) — ${TUI_FAILURE_LAB_LABEL} — family in a disposable lab copy; snapshot ${clean(lab?.snapshotSha256) || 'unknown'} is the reset point; no real data, vault, backups or providers are touched`,
  ];
  statuses.forEach((status, i) => {
    const label = tuiFaultStatusLabel(status);
    const state = i === currentIdx ? `${label} (current)` : i < currentIdx ? `${label} (recorded)` : `${label} (not yet reached)`;
    out.push(`${i === currentIdx ? '▸' : '·'} status:${status}: Failure Academy ${label}: ${tuiFailLineFor(status, lab, clean)} [${state}]`);
  });
  out.push(`state: ${tuiFaultStatusLabel(current)}`);
  out.push(`reset: Reset lab snapshot — ${TUI_LAB_RESET_SCOPE}`);
  out.push(
    verified
      ? `recovery: Verified recovery (${clean(lab.recovery?.kind ?? 'recorded')}) — ${clean(lab.recovery?.check ?? 'verification recorded')}`
      : `recovery: Not verified — a claimed recovery never verifies; the per-family verification check decides — missing: ${missing.map(clean).join(', ') || 'recovery verification'}`,
  );
  if (lab?.leak) {
    out.push(`leak: pattern ${clean(lab.leak.patternKind)} at ${clean(lab.leak.file)}:${lab.leak.line} (the value is never shown)`);
  }
  return out.map((line) => sanitize(line).slice(0, 400));
}

/**
 * AI-engineering exercise surface (learning-ai-engineering task 5.2,
 * DW-026; ADR-020/041): the TUI mirror of the canonical
 * ai-engineering-surface seam the Web Learn view consumes — the SAME brief
 * completeness (named gaps), claim/code verification state in words,
 * eligibility reasons verbatim, and Arena comparison under the standing
 * one-sample label. Fixture labels come from each run record's `fixture`
 * flag (provenance only — a forged record label never renders); a
 * confident summary never verifies. Pure presentation over a settled
 * exercise record shape: it steps nothing, calls no model and fetches
 * nothing. Bounded + sanitised like every Learn-mission row.
 */
export interface TuiAiEngineeringExercise {
  brief?: Record<string, unknown> | null;
  claim?: {
    claimText: string;
    check: string;
    status: string;
    verdict: string;
    detail: string;
  } | null;
  review?: {
    verified: boolean;
    checks: Array<{ check: string; status: string; reason?: string | null }>;
    detail: string;
  } | null;
  candidates?: Array<{ key: string; eligible: boolean; reasons: string[] }> | null;
  arenaRuns?: Array<{
    modelKey: string;
    fixture: boolean;
    status: string;
    tests: Array<{ id: string; status: string }>;
    /** Self-declared label if a caller carries one — never rendered. */
    fixtureLabel?: string;
  }> | null;
  arenaPack?: { id: string; version: string } | null;
}

const TUI_AIENG_ARENA_LABEL = 'one sample on one task; not a benchmark';
const TUI_AIENG_FIXTURE_LABEL = 'fake fixture';

const TUI_AIENG_BRIEF_LABELS: Record<string, string> = {
  goal: 'Goal',
  filesAllowed: 'Files allowed',
  permissions: 'Permissions',
  spendBound: 'Spend bound',
  acceptanceChecks: 'Acceptance checks',
  generationLimits: 'Generation limits',
  assistanceLevel: 'Assistance level',
};

const TUI_AIENG_BRIEF_ELEMENTS = Object.keys(TUI_AIENG_BRIEF_LABELS);

const TUI_AIENG_REGISTERED_CHECKS: ReadonlySet<string> = new Set([
  'openspec-valid', 'git-has-commit', 'git-remote-has-commit', 'tests-pass',
  'file-exists', 'url-responds', 'learner-confirms',
]);

const TUI_AIENG_ASSISTANCE_LEVELS: ReadonlySet<string> = new Set([
  'full-guidance', 'practice-with-hints', 'independent', 'assisted',
]);

function tuiAiengBriefGaps(
  briefInput: Record<string, unknown> | null | undefined,
  clean: (v: unknown) => string,
): string[] {
  const raw: Record<string, unknown> = briefInput && typeof briefInput === 'object' ? briefInput : {};
  const present = (v: unknown): boolean => v !== undefined && v !== null;
  const gaps = new Map<string, string>();
  const mark = (element: string, detail: string): void => { gaps.set(element, detail); };

  if (!present(raw['goal']) || typeof raw['goal'] !== 'string' || (raw['goal'] as string).trim() === '') {
    mark('goal', 'goal is required before any worker action');
  }
  const files = raw['filesAllowed'];
  if (!present(files)) mark('filesAllowed', 'filesAllowed is required before any worker action');
  else if (!Array.isArray(files) || files.length === 0) mark('filesAllowed', 'filesAllowed needs at least one file path');
  const perms = raw['permissions'];
  if (!present(perms)) mark('permissions', 'permissions is required before any worker action');
  else if (!Array.isArray(perms) || perms.length === 0) mark('permissions', 'permissions needs at least one requested permission — name none explicitly to teach the gap, or request the least you need');
  const spend = raw['spendBound'];
  if (!present(spend)) mark('spendBound', 'spendBound is required before any worker action');
  else if (typeof spend !== 'object' || Array.isArray(spend)) mark('spendBound', 'spendBound needs an object: { freeOnly, maxCostMinorUnits? }');
  else {
    const bound = spend as Record<string, unknown>;
    if (bound['freeOnly'] === true) { /* recorded */ }
    else if (bound['freeOnly'] === false) {
      const cap = bound['maxCostMinorUnits'];
      if (typeof cap !== 'number' || !Number.isInteger(cap) || cap <= 0) {
        mark('spendBound', 'a non-free-only spend bound needs a positive maxCostMinorUnits cap — unbounded spend never validates');
      }
    } else mark('spendBound', 'spendBound.freeOnly must be true or false — unknown fails closed');
  }
  const checks = raw['acceptanceChecks'];
  if (!present(checks)) mark('acceptanceChecks', 'acceptanceChecks is required before any worker action');
  else if (!Array.isArray(checks) || checks.length === 0) mark('acceptanceChecks', 'acceptanceChecks needs at least one registered check');
  else {
    for (const entry of checks as unknown[]) {
      const id = entry && typeof entry === 'object' ? (entry as Record<string, unknown>)['check'] : entry;
      if (typeof id !== 'string' || !TUI_AIENG_REGISTERED_CHECKS.has(id)) {
        mark('acceptanceChecks', `acceptance check "${clean(id)}" is not a registered check`);
        break;
      }
    }
  }
  const limits = raw['generationLimits'];
  if (!present(limits)) mark('generationLimits', 'generationLimits is required before any worker action');
  else if (typeof limits !== 'object' || Array.isArray(limits)) mark('generationLimits', 'generationLimits needs { maxIterations, maxOutputChars }');
  else {
    const lim = limits as Record<string, unknown>;
    const positive = (v: unknown): boolean => typeof v === 'number' && Number.isInteger(v) && v > 0;
    if (!positive(lim['maxIterations']) || !positive(lim['maxOutputChars'])) {
      mark('generationLimits', 'generationLimits needs positive integer maxIterations and maxOutputChars');
    }
  }
  const assistance = raw['assistanceLevel'];
  if (!present(assistance)) mark('assistanceLevel', 'assistanceLevel is required before any worker action');
  else if (typeof assistance !== 'string' || !TUI_AIENG_ASSISTANCE_LEVELS.has(assistance)) {
    mark('assistanceLevel', `unknown assistance level "${clean(assistance)}"`);
  }

  return TUI_AIENG_BRIEF_ELEMENTS
    .filter((element) => gaps.has(element))
    .map((element) => `${TUI_AIENG_BRIEF_LABELS[element]}: ${gaps.get(element)}`);
}

/**
 * Plain (non-TTY) AI-engineering lines (task 5.2): the header names brief
 * completeness with each gap named, claim/code verification state reads in
 * words, eligibility reasons render verbatim, and the Arena comparison
 * carries the standing one-sample label with fixture runs labelled from
 * provenance. No ANSI.
 */
export function learnAiEngineeringPlainLines(
  exercise: TuiAiEngineeringExercise,
  _options?: { reducedMotion?: boolean | undefined },
): string[] {
  const clean = (v: unknown): string => sanitize(String(v)).replace(/\s+/g, ' ').trim().slice(0, 400);
  const gaps = tuiAiengBriefGaps(exercise?.brief ?? null, clean);
  const briefComplete = gaps.length === 0;
  const briefLabel = briefComplete
    ? 'Brief complete: every element named; dispatchable after review'
    : `Brief incomplete: ${gaps.length} gap(s) named — nothing is dispatched until each is filled`;

  const claim = exercise?.claim ?? null;
  const claimState = !claim
    ? { state: 'Not verified — no claim verdict recorded', detail: 'a claim with no linked evidence verifies nothing' }
    : claim.verdict === 'refuted'
      ? { state: `Refuted — check "${clean(claim.check)}" recorded ${clean(claim.status)}`, detail: clean(claim.detail) }
      : claim.verdict === 'confirmed'
        ? { state: `Confirmed — check "${clean(claim.check)}" recorded ${clean(claim.status)}`, detail: clean(claim.detail) }
        : claim.verdict === 'inconclusive'
          ? { state: 'Inconclusive — not verified', detail: clean(claim.detail) }
          : { state: `Not verified — verdict "${clean(claim.verdict)}" as recorded`, detail: clean(claim.detail) };

  const review = exercise?.review ?? null;
  const codeState = !review
    ? { state: 'Not verified — no AI-code review recorded', detail: 'AI-generated code verifies only on host check results; a confident summary verifies nothing' }
    : review.verified === true
      ? { state: 'Verified — host checks passed', detail: clean(review.detail) }
      : (() => {
          const failing = (review.checks ?? []).filter((c) => c.status !== 'passed');
          const names = failing.map((c) => `${clean(c.check)} ${clean(c.status)}`).join('; ');
          return {
            state: names ? `Not verified — ${names}` : 'Not verified — no host check outcome recorded',
            detail: clean(review.detail),
          };
        })();

  const eligibility = (exercise?.candidates ?? []).map((c) => ({
    key: clean(c.key),
    verdictLabel: c.eligible === true ? 'eligible' : `ineligible: ${(c.reasons ?? []).map(clean).join(', ')}`,
  }));

  const arenaRuns = (exercise?.arenaRuns ?? []).map((run) => ({
    modelKey: clean(run.modelKey),
    fixture: run.fixture === true,
    status: clean(run.status),
    tests: (run.tests ?? []).map((t) => ({ id: clean(t.id), status: clean(t.status) })),
  }));

  const out: string[] = [`▸ AI engineering — ${briefLabel}`];
  if (!briefComplete) {
    out.push(`brief gaps: ${gaps.join('; ')}`);
  }
  out.push(`· claim-verification: Fabricated-claim check: ${claimState.state}. ${claimState.detail} [${claimState.state}]`);
  out.push(`· code-verification: AI-code review: ${codeState.state}. ${codeState.detail} [${codeState.state}]`);
  out.push(
    eligibility.length > 0
      ? `· eligibility: Eligibility verdicts (catalogue reasons verbatim): ${eligibility.map((e) => `${e.key} ${e.verdictLabel}`).join('; ')}.`
      : '· eligibility: No model-choice candidates recorded.',
  );
  if (arenaRuns.length > 0) {
    const pack = exercise?.arenaPack;
    out.push(
      `· arena: Model Arena — ${TUI_AIENG_ARENA_LABEL}.` +
      (pack ? ` Pinned pack ${clean(pack.id)}@${clean(pack.version)};` : '') +
      ' no ranking, no winner declared.',
    );
    for (const run of arenaRuns) {
      const fixture = run.fixture ? ` (${TUI_AIENG_FIXTURE_LABEL})` : '';
      out.push(`  - ${run.modelKey}${fixture} — ${run.status}; ${run.tests.map((t) => `${t.id} ${t.status}`).join(', ') || 'no tests judged'}`);
    }
    out.push('  - One sample is never a benchmark: repeated runs would be separate labelled samples, never aggregated statistics.');
  } else {
    out.push(`· arena: Model Arena — ${TUI_AIENG_ARENA_LABEL}. No Arena report recorded.`);
  }
  out.push('note: fixture evidence never reads as real provider evidence');
  return out.map((line) => sanitize(line).slice(0, 400));
}

// ---------------------------------------------------------------------------
// Mouse interaction (tui-mouse-support): pure hit-testing over the rendered
// frame so clicks and wheel events map to the same state changes as keys.
// ---------------------------------------------------------------------------

export type TuiMouseAction =
  | { type: 'switch-view'; view: TuiViewId }
  | { type: 'select-task'; taskId: string }
  | { type: 'scroll'; delta: number }
  | { type: 'focus-pane'; pane: TuiPaneId }
  | { type: 'overlay-close' }
  | { type: 'none' };

export interface TuiMouseHitInput {
  cols: number;
  rows: number;
  nowMs?: number | undefined;
}

/** Close the deepest open overlay (shared by mouse Esc-hint clicks). */
export function closeDeepestOverlay(state: TuiModelState): TuiModelState {
  if (state.learnMissionOpen) return cancelLearnMission(state);
  if (state.companionsOpen) return cancelCompanionsPicker(state);
  if (state.infoPanel !== null) return closeInfoPanel(state);
  if (state.recoveryOpen) return cancelRecovery(state);
  if (state.architectureOpen) return cancelArchitecture(state);
  if (state.openProjectOpen) return cancelOpenProject(state);
  if (state.packsOpen) return cancelPacks(state);
  if (state.projectPickerOpen) return setProjectPickerOpen(state, false);
  if (state.paletteOpen) return setPaletteOpen(state, false);
  if (state.helpOpen) return setHelpOpen(state, false);
  if (state.detailOpen) return closeDetail(state);
  if (state.searching || state.searchOpen) return setSearchOpen(state, false);
  if (state.filtering) return setFiltering(state, false);
  if (state.newTaskOpen) return setNewTaskOpen(state, false);
  return state;
}

/**
 * Map one SGR mouse event to a TUI action using the rendered frame:
 * - click a view tab (row 2) → switch view, identical to its number key;
 * - click a task row (row containing a known task id) → select the task;
 * - click an overlay's Esc hint → close the deepest overlay;
 * - wheel → bounded scroll (±3 lines); click elsewhere → pane focus.
 */
export function mouseActionForEvent(
  state: TuiModelState,
  event: import('./mouse.ts').TuiMouseEvent,
  input: TuiMouseHitInput,
): TuiMouseAction {
  const cols = Math.max(1, input.cols | 0);
  const rows = Math.max(1, input.rows | 0);
  const r = event.row - 1;
  const c = event.col - 1;
  if (r < 0 || r >= rows || c < 0 || c >= cols) return { type: 'none' };
  if (event.kind === 'wheel-up') return { type: 'scroll', delta: -3 };
  if (event.kind === 'wheel-down') return { type: 'scroll', delta: 3 };
  if (event.kind !== 'press' || event.button !== 'left') return { type: 'none' };
  const frame = frameRows(state, cols, rows, input.nowMs ?? Date.now());
  const rowText = (i: number): string => frame[i]?.segs.map((s) => s.text).join('') ?? '';
  const anyOverlay = state.helpOpen || state.paletteOpen || state.filtering || state.searching || state.searchOpen
    || state.detailOpen || state.projectPickerOpen || state.companionsOpen || state.learnMissionOpen
    || state.packsOpen || state.recoveryOpen || state.infoPanel !== null || state.architectureOpen || state.openProjectOpen || state.newTaskOpen;
  if (anyOverlay) {
    const text = rowText(r);
    if (text.includes('Esc')) return { type: 'overlay-close' };
    return { type: 'none' };
  }
  if (r === 1) {
    const tabText = rowText(1);
    for (let i = 0; i < TUI_VIEW_ORDER.length; i += 1) {
      const view = TUI_VIEW_ORDER[i] as TuiViewId;
      const label = `${i + 1} ${TUI_VIEW_LABELS[view]}`;
      const at = tabText.indexOf(label);
      if (at >= 0 && c >= at && c < at + label.length) return { type: 'switch-view', view };
    }
    return { type: 'none' };
  }
  const text = rowText(r);
  const byLength = [...state.tasks].sort((a, b) => b.id.length - a.id.length);
  for (const task of byLength) {
    if (task.id === '') continue;
    const at = text.indexOf(task.id);
    if (at < 0) continue;
    const before = text[at - 1] ?? ' ';
    const after = text[at + task.id.length] ?? ' ';
    if (/[\s│|▸]/.test(before) && /[\s│|,·]/.test(after)) return { type: 'select-task', taskId: task.id };
  }
  const layout = layoutColumnsFor(cols, state.view, state.focusMode, state.treeOverlayOpen, state.rightPaneOpen, state.activePane);
  const inTree = layout.treeVisible && c < layout.treeW;
  const inInspector = layout.inspectorVisible && c >= cols - layout.inspectorW;
  if (inTree) return { type: 'focus-pane', pane: 'tasks' };
  if (inInspector) return { type: 'focus-pane', pane: 'events' };
  return { type: 'none' };
}
