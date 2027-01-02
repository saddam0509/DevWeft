// Ink 8 TUI app (ADR-020; M9-06 mission control; CORRECTION 1 addendum):
// a thin renderer over the pure model in `model.ts`. Bounded panes (never
// `<Static>`), keyboard operation, bracketed paste as literal text,
// resize via `useWindowSize`, adaptive layout by terminal width, and a
// connection pill that is always visible. Written with
// `React.createElement` in `.ts` (no JSX build step): Node 24 runs the
// sources directly.
//
// CORRECTION 1 item 1 + addendum: every render is exactly the model frame
// (`frameRows`) for the current terminal size — header on line 1, footer
// on the last line(s). Nothing ever overflows the terminal because the
// model guarantees the sizes and this component paints the segment rows
// verbatim (one `<Text>` per segment, tones resolved through the
// addendum palette). `NO_COLOR` forces plain text; the high-contrast
// theme keeps glyph + word status.

import React, { useEffect, useRef, useState } from 'react';
import { Box, Text, render, useApp, useInput, usePaste, useWindowSize } from 'ink';
import type { Instance } from 'ink';
import { BUILT_IN_MERMAID, companionLabel, listDesignCompanions } from '../companions/index.ts';
import {
  TUI_WINDOW,
  appendEvents,
  beginApproval,
  beginConfirmation,
  cancelApproval,
  closeDetail,
  createTuiModel,
  cycleTheme,
  focusMcPane,
  focusPane,
  frameRows,
  insertPaste,
  layoutForCols,
  movePalette,
  cancelCompanionsPicker,
  cancelPacks,
  cancelRecovery,
  movePacksProfile,
  setPacksOpen,
  setPacksInput,
  setRecoveryOpen,
  setRecoveryContent,
  setArchitectureOpen,
  setArchitectureContent,
  cancelArchitecture,
  setOpenProjectOpen,
  setOpenProjectContent,
  cancelOpenProject,
  moveOpenProjectSelection,
  openProjectSelection,
  selectTask,
  mouseActionForEvent,
  closeDeepestOverlay,
  setIdeaOpen,
  setIdeaSessions,
  setIdeaActive,
  setIdeaMessages,
  setIdeaInput,
  setIdeaMessage,
  cancelIdea,
  companionsSelection,
  moveCompanionsPicker,
  setCompanionRows,
  setCompanionsOpen,
  cancelLearnMission,
  learnMissionChapterSelection,
  learnVerbRefusal,
  learnMissionVerbForKey,
  openLearnReader,
  closeLearnReader,
  cycleLearnReaderTab,
  moveLearnReaderBrief,
  scrollLearnReader,
  openLearnMissionInput,
  learnVerifyInputFor,
  learnMissionInputParams,
  setLearnMissionInputValue,
  cancelLearnMissionInput,
  learnPathSelection,
  moveLearnMissionSelection,
  moveLearnPathsSelection,
  setLearnMissionFailure,
  setLearnMissionOpen,
  setLearnPaths,
  setLearnPathsFailure,
  setLearnPathsGoal,
  toggleLearnMissionFocus,
  setLearnMissionReading,
  setLearnMissionVerify,
  setLearnCatalogue,
  chooseLearnMission,
  toggleLearnMissionPicker,
  moveLearnPickerSelection,
  learnPickerRows,
  activeLearnMission,
  moveTaskSelection,
  noteDisconnected,
  openDetail,
  paletteActionToIntent,
  paletteSelection,
  recordApprovalOutcome,
  setConfirmationVerdict,
  scrollBy,
  setConnection,
  streamOpened,
  setDashboard,
  setDashboardUnavailable,
  setLastUpdate,
  setFilterText,
  setFiltering,
  setSearchGroups,
  setSearchOpen,
  setSearchText,
  moveSearchSelection,
  searchSelection,
  turnTasksPage,
  setTasksTotal,
  setHelpOpen,
  setMachine,
  setPaletteOpen,
  setPaletteText,
  setLayout,
  setTaskLog,
  setConversation,
  beginLifecycle,
  beginLifecycleNote,
  cancelLifecycle,
  cancelLifecycleNote,
  recordLifecycleOutcome,
  selectedTask,
  setLifecycleNoteText,
  submitLifecycleNote,
  beginSteer,
  setSteerText,
  cancelSteer,
  submitSteer,
  beginChat,
  cancelChat,
  setChatInput,
  scrollChat,
  submitChat,
  detailTaskFor,
  setTasks,
  setTasksForProject,
  toggleFocusMode,
  setActiveView,
  enterFocus,
  stepBack,
  setSearching,
  setNewTaskOpen,
  moveNewTaskPicker,
  setNewTaskTitle,
  setNewTaskSpecItemId,
  setNewTaskChangeRaw,
  isValidChangeName,
  isValidSpecItemId,
  newTaskBody,
  toggleRightPane,
  cycleActivePane,
  setChanges,
  setFiles,
  moveFilesSelection,
  setFilePreview,
  moveHistoryFocus,
  setHistoryTableOpen,
  TUI_FRAME_MS,
  toggleTreeOverlay,
  setTreeOpen,
  setSettings,
  setReviewDiff,
  reviewDiffNav,
  setProjectChoices,
  setProjectPickerOpen,
  moveProjectPicker,
  projectPickerSelection,
  chooseProjectPicker,
  cancelProjectPicker,
  TREE_OVERLAY_WIDE_HINT,
  setLastPaint,
  shouldRepaint,
  tuiActionForKey,
  openInfoPanel,
  setInfoPanelContent,
  closeInfoPanel,
  setUpdateInfo,
} from './model.ts';
import { STEER_QUEUED, type TuiConversationEntry } from './conversation.ts';
import type { TuiArchitectRow, TuiLifecycleActionName, TuiRunsReading, TuiAgentRow, TuiApprovalItem, TuiChangeRow, TuiConnection, TuiDashboardRow, TuiMachineReading, TuiModelState, TuiOverview, TuiProviderRow, TuiSearchGroup, TuiSeg, TuiTaskRow, TuiTheme, UpdateInfo } from './model.ts';
import { dashboardFromTasks, overviewKpiRowsFromDashboard, taskCountsFromDashboard } from './dashboard.ts';

/**
 * Event source seam: follows the consumed SSE stream (cli/tui.ts wires it).
 */
export interface TuiEventSource {
  /**
   * Follow events; returns a stop function. `onStatus` reports connection
   * transitions for the status bar; `onEvents` delivers each batch in order.
   * CORRECTION 2 item 1: `onRefresh` fires when an event may have changed a
   * task list (so the app re-reads the touched project's tasks).
   */
  follow(handlers: {
    onStatus: (status: TuiConnection) => void;
    onEvents: (events: readonly Record<string, unknown>[]) => void;
    onRefresh?: (projectId: string | null) => void;
  }): () => void;
}

/**
 * Projects seam (CORRECTION 2 item 1): without `--project`, the app lists
 * `GET /v1/projects` and loads each project's tasks through the same
 * `listTasks` calls the single-project path uses.
 */
export interface TuiProjectSource {
  listProjects(): Promise<readonly { id: string }[]>;
}

/** Task source seam: one read-scope list fetch (approval stays a mutation).
 *  The page-aware variant (5.2) returns one server slice + filtered total;
 *  `listTasks` stays the convenience full-page read for existing callers. */
export interface TuiTaskSource {
  listTasks(projectId?: string): Promise<readonly TuiTaskRow[]>;
  listTasksPage?(projectId: string, page: { limit: number; offset: number }): Promise<{ rows: readonly TuiTaskRow[]; total: number }>;
}

/** Global-search seam (4.3/D7, R-U01b merged): `GET /v1/search` grouped
 *  rows (inert text). `searchGlobal` is the debounced, sequenced read;
 *  `search` is the immediate legacy read (kept for existing callers).
 *  Absent ⇒ the overlay reports search unavailable, never fabricated. */
export interface TuiSearchSource {
  searchGlobal(query: string, projectId: string | null): Promise<readonly TuiSearchGroup[] | null>;
  search?(query: string): Promise<readonly TuiSearchGroup[] | null>;
}

/** Dashboard source seam (M9-06): read-only aggregate; cli/tui.ts wires it. */
export interface TuiDashboardSource {
  getDashboard(projectId?: string): Promise<unknown>;
}

/** Update-check seam (notices addendum): `GET /v1/update` → release info.
 * Absent ⇒ no update note in the header; failures are silent. */
export interface TuiUpdateSource {
  getUpdate(): Promise<{ ok: true; value: UpdateInfo } | { ok: false; message: string }>;
}

/**
 * Worker-log seam (CORRECTION 1 item 6): the selected task's own log lines.
 * `cli/tui.ts` reads `<logs>/tasks/<id>/*.log` (the surface `devweft logs
 * --task` reads); an empty array falls back to the events stream.
 */
export interface TuiTaskLogSource {
  getTaskLog(taskId: string | null): Promise<readonly string[]>;
}

/**
 * Task conversation seam (R-I05): `GET /v1/tasks/<id>/conversation` and
 * `POST /v1/tasks/<id>/notes`. A rejected read renders "conversation
 * unavailable"; a refused note shows the API message inline.
 */
export interface TuiConversationSource {
  getConversation(taskId: string): Promise<readonly TuiConversationEntry[]>;
  sendNote(taskId: string, text: string): Promise<{ ok: boolean; message?: string }>;
}

/** Machine-gauge seam (addendum): cli/tui.ts samples ≤ every 2 s. */
export interface TuiMachineSource {
  sample(): Promise<TuiMachineReading | null>;
}

/**
 * Task-command seam (addendum; m12-review-workflow; R-N08 lifecycle keys):
 * palette + tree keys (r review · i integrate · R retry · p pause) route
 * through the same loopback commands the CLI uses. Review and integrate
 * are confirmed through the shared two-step confirmation before any
 * request is sent; retry and pause keep their existing immediate
 * behaviour when no selected status is known. The R-N08 lifecycle keys
 * (c/h/p/r/x on the tasks board) arm a y/N confirmation first and send
 * only on `y`/Enter.
 */
export interface TuiTaskCommands {
  review(taskId: string, verdict: 'pass' | 'fail'): Promise<{ ok: boolean; message?: string }>;
  retry(taskId: string): Promise<{ ok: boolean; message?: string }>;
  pause(taskId: string): Promise<{ ok: boolean; message?: string }>;
  /** Integrate into ai/integration (reviewed -> integrated); absent on old seams ⇒ no-op. */
  integrate?(taskId: string): Promise<{ ok: boolean; message?: string }>;
  /** Create a task (R-U03b task 4.2, UF-14): `POST /v1/tasks` with the
   * dialog body (`newTaskBody`); absent ⇒ `n` refuses locally with its
   * unwired notice — never a fabricated create. */
  createTask?(body: Record<string, unknown>): Promise<{ ok: boolean; message?: string | undefined }>;
  /** Review diff (view 5; R-I06): absent ⇒ the view shows "diff unavailable". */
  getDiff?(taskId: string): Promise<{ files: readonly { path: string; hunks: readonly (readonly string[])[] }[] } | null>;
  /** R-N08 lifecycle commands; each absent ⇒ that key is a no-op. */
  cancel?(taskId: string): Promise<{ ok: boolean; message?: string }>;
  hold?(taskId: string): Promise<{ ok: boolean; message?: string }>;
  releaseHold?(taskId: string): Promise<{ ok: boolean; message?: string }>;
  resume?(taskId: string): Promise<{ ok: boolean; message?: string }>;
  requestChanges?(taskId: string, note: string): Promise<{ ok: boolean; message?: string }>;
  /** tui-lifecycle-commands: mark-ready / hold-draft / edit / delete,
   * each confirmed through the shared two-step y/N before sending. */
  markReady?(taskId: string): Promise<{ ok: boolean; message?: string }>;
  holdDraft?(taskId: string): Promise<{ ok: boolean; message?: string }>;
  edit?(taskId: string, patch?: { title?: string; objective?: string; acceptance?: string; dependsOn?: string[]; role?: string }): Promise<{ ok: boolean; message?: string }>;
  delete?(taskId: string): Promise<{ ok: boolean; message?: string }>;
}

/** Settings facts seam (view 8, R-I06): read-only config/data paths. */
export interface TuiSettingsSource {
  getSettings(): Promise<{ configPath: string; dataPath: string } | null>;
}

/**
 * Design-companions seam (palette `companions`, design-companions task
 * 4.2, R-P01k; DW-025; ADR-021, ADR-028): the catalogue rows the picker
 * lists with each companion's read-only probe verdict. The model
 * sanitises and bounds whatever arrives (`setCompanionRows`); this seam
 * only fetches. Licence and the honest cost label come from the
 * catalogue (`listDesignCompanions`); status comes from the probes
 * (`found` / `not-found` / `unknown` with evidence). No launch, install
 * or download happens here — detect/list never launch (task 3.1).
 */
export interface TuiCompanionsSource {
  listCompanions(): Promise<readonly import('./model.ts').TuiCompanionRow[]>;
}

/**
 * Learn-mission seam (learning-paths task 5.2, R-P02ae; DW-026;
 * ADR-017/018/020): the settled mission-progress routes over the
 * loopback client — read progress, enrol, and chapter verbs
 * (start/verify/block/complete/reopen). The model owns
 * classification, sanitisation and the verbs-by-state table; this
 * seam only fetches/sends and mirrors the web client's contract
 * (empty body on chapter verbs; a verbatim refusal rides along).
 * Absent ⇒ the palette overlay opens with its honest unwired line.
 */
export interface TuiLearnSource {
  /** Installed missions (`GET /v1/learning/missions`); null when unavailable. */
  getMissions?(): Promise<import('./model.ts').TuiLearnCatalogueEntry[] | null>;
  getProgress(projectId: string, missionId: string): Promise<import('./model.ts').TuiLearnMissionReading>;
  enrol(projectId: string, missionId: string): Promise<{ ok: boolean; reading?: import('./model.ts').TuiLearnMissionReading; message?: string | undefined }>;
  /** Installed lesson/brief/glossary text; null when unavailable. */
  getContent?(projectId: string, missionId: string): Promise<import('./model.ts').TuiLearnContent | null>;
  /** Seeded interview or mentor chat on the person's chat route. */
  createChat?(projectId: string, missionId: string, kind: 'interview' | 'mentor', id: string): Promise<{ ok: true; sessionId: string; title: string } | { ok: false; message: string }>;
  chapterAction(
    projectId: string,
    missionId: string,
    chapterId: string,
    action: import('./model.ts').TuiLearnChapterAction,
    /** Verify params (confirmed / path / change / testCommand argv / url); other verbs send {}. */
    params?: Record<string, unknown>,
  ): Promise<
    | { ok: true; chapterId: string; snapshot?: import('./model.ts').TuiLearnMissionSnapshot; verify?: import('./model.ts').TuiLearnChapterVerify }
    | { ok: false; message: string }
  >;
  /** Learning-path catalogue + saved goal-only record (learning-path-catalogue). */
  getPaths?(): Promise<{
    catalogue: import('../learning/index.ts').LearningPathCatalogue | null;
    goal: string | null;
    message?: string | undefined;
  }>;
  /** Install the bundled packs of one path (local copy, no download). */
  installPath?(pathId: string): Promise<{ ok: true } | { ok: false; message: string }>;
  /** Goal-only selection through the career-paths record (never progress). */
  setGoal?(pathId: string): Promise<{ ok: true; goal: string } | { ok: false; message: string }>;
}

/** R-Q05 packs seam: read-only pack storage + profiles over the loopback
 *  client. Absent ⇒ the overlay reads its honest unwired line. */
export interface TuiPacksSource {
  getPacks(): Promise<{ input: import('./model.ts').TuiPackStorageInput | null; message?: string | undefined }>;
  applyProfile?(id: string): Promise<{ ok: boolean; message?: string }>;
}

/** Store recovery seam: read-only `GET /v1/recovery` rendered as plain
 *  lines. Absent ⇒ the overlay reads its honest unwired line. */
export interface TuiRecoverySource {
  getRecovery(): Promise<{ lines: string[]; message?: string | undefined }>;
}

/** Architect plan seam: read-only `GET /v1/architecture` rendered as plain
 *  lines. Absent ⇒ the overlay reads its honest unwired line. */
export interface TuiArchitectureSource {
  getArchitecture(weight?: string): Promise<{ lines: string[]; message?: string | undefined }>;
}

/** Approval mutation seam: exactly one request per confirmed approval. */
export interface TuiApprover {
  approve(item: TuiApprovalItem): Promise<{ ok: boolean; message?: string }>;
}

/**
 * Global-search seam (tui-mission-control-v2 D7): `GET /v1/search?q=…`
 * (R-U01). Groups arrive verbatim; a kind the server does not serve yet
 * (404 / unknown kind) carries its "unwired" notice in the group itself.
 * Absent ⇒ `/` opens the overlay with the labelled unwired state.
 */
export interface TuiSearchSourceLegacy {
  search(query: string): Promise<readonly TuiSearchGroup[]>;
}

/**
 * Changes seam (tui-mission-control-v2 D1/D7): the OpenSpec change list
 * behind the left pane and the `n` new-task picker (R-U03). Absent ⇒ the
 * pane shows its honest empty state and the picker offers only a new stub.
 */
export interface TuiChangesSource {
  /** `null` = unwired seam (404) — the pane keeps its honest empty state.
   * The project id scopes the list (R-U03b `/v1/spec/changes?project=`):
   * the palette project, else the selected task's project. */
  listChanges(projectId?: string): Promise<readonly TuiChangeRow[] | null>;
}

/**
 * Project-files seam (R-U04b, tab 7): `GET /v1/projects/:id/files`
 * (+ `files/preview`, `files/open`) over the loopback client. A refusal
 * resolves a `notice` to render, never fabricated rows. Absent ⇒ the
 * Files view shows its honest unwired state.
 */
export interface TuiFilesSource {
  listFiles(projectId: string, after?: string | null): Promise<
    | { entries: import('./model.ts').TuiFileRow[]; nextCursor: string | null; truncated: boolean }
    | { notice: string }
  >;
  previewFile(projectId: string, path: string): Promise<{ preview: import('./model.ts').TuiFilePreview } | { notice: string }>;
  openFile(projectId: string, path: string): Promise<{ ok: boolean; message?: string | undefined }>;
}

/**
 * Setup-walk seam (m12-tui-setup-web-settings-doctor, DW-001/DW-003/
 * DW-024; ADR-020, ADR-041 decision 7): the palette `setup` action runs
 * the same non-interactive walk `devweft tui --setup` runs (discovery,
 * vault, recipes, roles over the loopback client, projected through the
 * wizard model). The seam returns one sanitised status line; secrets
 * never reach it (step fields only). Absent ⇒ the action is a no-op.
 */
export interface TuiSetupSource {
  /** One line, or (T09) one line per step for the Setup panel. */
  runSetupWalk(): Promise<string | readonly string[]>;
}

export interface TuiAppProps {
  project?: string | undefined;
  events: TuiEventSource;
  /** Current project display name (header); defaults to the project id. */
  projectName?: string | undefined;
  tasks: TuiTaskSource;
  /** All-projects seam (CORRECTION 2 item 1): without `--project`, list projects and load each one's tasks. */
  projects?: TuiProjectSource | undefined;
  approver: TuiApprover;
  /** Dashboard seam (M9-06): absent ⇒ fixtures derived from tasks. */
  dashboard?: TuiDashboardSource | undefined;
  /** Update-check seam (notices addendum): absent ⇒ no update note. */
  update?: TuiUpdateSource | undefined;
  /** Machine seam (addendum): absent ⇒ gauges read `—`. */
  machine?: TuiMachineSource | undefined;
  /** Task-command seam (addendum): absent ⇒ tree action keys are no-ops. */
  commands?: TuiTaskCommands | undefined;
  /** Worker-log seam (item 6): absent ⇒ events-stream fallback only. */
  taskLog?: TuiTaskLogSource | undefined;
  /** Conversation seam (R-I05): absent ⇒ no conversation block and `n` is a no-op. */
  conversation?: TuiConversationSource | undefined;
  /** Setup-walk seam (m12-tui-setup-web-settings-doctor): absent ⇒ palette `setup` is a no-op. */
  setup?: TuiSetupSource | undefined;
  /** Settings seam (palette `settings`, R-U05b): absent ⇒ paths read `--`. */
  settings?: TuiSettingsSource | undefined;
  /** Design-companions seam (palette `companions`, design-companions
   * task 4.2, R-P01k; DW-025; ADR-021): catalogue rows (licence +
   * honest label) plus the read-only probe verdict per companion.
   * Absent ⇒ the picker lists the bundled catalogue rows with honest
   * `unknown` status (licence from the catalogue, never a fabricated
   * `found`); the palette action stays listed either way. */
  companions?: TuiCompanionsSource | undefined;
  /** Learn-mission seam (task 5.2): mission-progress read/enrol/verbs
   * over the loopback client. Absent ⇒ the overlay reads its honest
   * unwired line; the palette action stays listed either way. */
  learn?: TuiLearnSource | undefined;
  /** Open the Learn overlay on mount (`devweft tui --classic --learn`). */
  startLearn?: boolean | undefined;
  /** Learn opened from the workspace: where to go after it closes (`?` help, `:` palette); q and Esc go back. */
  onLearnIntent?: ((intent: 'help' | 'palette') => void) | undefined;
  /** R-Q05 packs seam: pack storage + profiles over the loopback client.
   * Absent ⇒ the overlay reads its honest unwired line. */
  packs?: TuiPacksSource | undefined;
  /** Store recovery seam: read-only health and snapshots. */
  recovery?: TuiRecoverySource | undefined;
  /** Architect plan seam: read-only active architect and model step. */
  architecture?: TuiArchitectureSource | undefined;
  /** Open-project seam: folder browser + registration (project-open-and-workspace-resume). */
  openProject?: TuiOpenProjectSource | undefined;
  /** Mouse event source (tui-mouse-support); absent ⇒ keyboard only. */
  mouseEvents?: { subscribe(callback: (event: import('./mouse.ts').TuiMouseEvent) => void): () => void } | undefined;
  /** Idea & Spec chat seam (ai-requirements-chat-and-spec-pipeline). */
  ideation?: TuiIdeationSource | undefined;
  /** Global-search seam (4.3/D7, R-U01b): absent ⇒ `/` reports search unavailable. */
  search?: TuiSearchSource | undefined;
  /** OpenSpec changes seam (R-U03): absent ⇒ left pane + picker use unwired state. */
  changes?: TuiChangesSource | undefined;
  /** Project-files seam (R-U04b): absent ⇒ Files view shows unwired state. */
  files?: TuiFilesSource | undefined;
  /** Scopes admitted for this principal (gates the approve control). */
  scopes: readonly string[];
  /** Injectable exit callback for tests; defaults to Ink's exit. */
  onExit?: (() => void) | undefined;
  /** NO_COLOR / reduced-motion initial state (M9-06). */
  noColor?: boolean | undefined;
  reducedMotion?: boolean | undefined;
  /** Colour depth for the footer mode line (tui-mission-control-v2 D3). */
  colorDepth?: import('./model.ts').TuiColorDepth | undefined;
  /** Initial clock for the header (tests); default Date.now. */
  now?: (() => number) | undefined;
  /** Package version for the header wordmark (addendum). */
  version?: string | undefined;
  /** Task-list poll interval while connected (CORRECTION 3 item 2, ms; default 5000). */
  pollMs?: number | undefined;
}

/**
 * Bundled-catalogue companion rows for the palette picker (task 4.2,
 * R-P01k): licence + honest label from the companions catalogue
 * (`listDesignCompanions` through the companions port), status
 * `unknown` — no probe ran in this process, so no `found` is claimed.
 * The built-in Mermaid row follows (always available). Used when no
 * companions seam is wired or it fails/returns nothing.
 */
export function companionRowsFromCatalogue(): readonly import('./model.ts').TuiCompanionRow[] {
  return [
    ...listDesignCompanions().map((view) => ({
      id: view.id,
      name: view.name,
      licence: view.licence,
      label: view.label,
      isDefault: view.isDefault,
      builtIn: view.builtIn,
      status: 'unknown' as const,
    })),
    { id: BUILT_IN_MERMAID.id, name: BUILT_IN_MERMAID.name, licence: BUILT_IN_MERMAID.licence, label: companionLabel(BUILT_IN_MERMAID), isDefault: false, builtIn: true, status: 'found' as const },
  ];
}

export interface TuiOpenProjectSource {
  browse(path: string | null): Promise<
    | { ok: true; value: import('./model.ts').TuiBrowseResult }
    | { ok: false; message: string }
  >;
  register(input: { id: string; repositoryPath: string; targetBranch: string }): Promise<{ ok: boolean; message?: string }>;
}

export interface TuiIdeationSource {
  listSessions(): Promise<readonly import('./model.ts').TuiIdeationSession[]>;
  getSession(id: string): Promise<{ ok: boolean; message?: string; messages: readonly import('./model.ts').TuiIdeationMessage[] }>;
  sendMessage(id: string, content: string): Promise<{ ok: boolean; message?: string; messages: readonly import('./model.ts').TuiIdeationMessage[] }>;
  createSession(projectId: string | null): Promise<{ ok: boolean; message?: string; sessionId?: string }>;
}

export function dashboardRowsFromUnknown(value: unknown): { agents: TuiAgentRow[]; providers: TuiProviderRow[]; runs: TuiRunsReading | null; architects: TuiArchitectRow[]; overview: TuiOverview | null; taskCounts: import('./model.ts').TuiTaskCounts | null } | null {
  if (value === null || typeof value !== 'object') return null;
  const row = value as TuiDashboardRow;
  if (!Array.isArray(row.agents) || !Array.isArray(row.providers)) return null;
  return {
    agents: row.agents.map((a) => ({
      taskId: a.taskId,
      title: a.title,
      model: a.model,
      role: a.role,
      state: a.state,
      startedAt: a.startedAt,
      attempt: a.attempt,
      quotaUsedPct: null,
    })),
    providers: row.providers.map((p) => ({ id: p.id, healthy: p.healthy, quotaUsedPct: p.quotaUsedPct, ...(typeof p.enabled === 'boolean' ? { enabled: p.enabled } : {}) })),
    runs: typeof row.freeRuns === 'number' && typeof row.paidRuns === 'number'
      ? { freeRuns: row.freeRuns, paidRuns: row.paidRuns, agentTimeMs: null, lastMs: null, avgMs: null }
      : null,
    architects: Array.isArray(row.architects)
      ? row.architects.map((a) => ({ projectId: a.projectId, holder: a.holder, epoch: a.epoch, live: a.live === true }))
      : [],
    // Shared overview KPIs pass through verbatim (R-U04b, task 4.1); absent on
    // older controllers, which render the derived-fixture fallback.
    overview: overviewKpiRowsFromDashboard(value).overview,
    taskCounts: taskCountsFromDashboard(value).taskCounts,
  };
}

/**
 * Brand palette (R-G01 brand-design-system): each tone projects a
 * canonical `brand.tokens.json` semantic/status role as truecolor hex.
 * Ink degrades hex to ANSI 256/16 automatically where the terminal
 * cannot show truecolor; status meaning never depends on that
 * degradation because every status is glyph+word (see `statusSegs` in
 * the pure model). `NO_COLOR` paints plain; the high-contrast theme
 * keeps its black/white behaviour with bold status words.
 *
 * Tone → canonical role mapping:
 * - accent/key → link role (dark #80B2FF / light #1D4ED8)
 * - done → verified status, running → running status,
 *   failed → failed status, review → review status,
 *   warn → waiting status, idle → idle status
 * - label → text-secondary, name → text-primary, dim → text-muted,
 *   plain → text-primary
 * The `ready`/`unknown` statuses reuse the `idle`/accent tones in the
 * renderer vocabulary; their glyphs (+/?) and words carry the meaning.
 */
export const TUI_PALETTE: Record<TuiTheme, Record<TuiSeg['tone'], string>> = {
  dark: {
    accent: '#80B2FF', wordmark: '#3B82F6', key: '#80B2FF', done: '#34D399', running: '#60A5FA', failed: '#FDA4AF',
    review: '#C4B5FD', idle: '#A9B7D0', label: '#A9B7D0', name: '#F1F5FF', dim: '#8597B5',
    warn: '#FBBF24', plain: '#F1F5FF',
    ready: '#67E8F9', cyan: '#22D3EE', surface: '#18243B', border: '#2A3852', secondary: '#A9B7D0',
  },
  light: {
    accent: '#1D4ED8', wordmark: '#1D4ED8', key: '#1D4ED8', done: '#047857', running: '#1D4ED8', failed: '#BE123C',
    review: '#6D28D9', idle: '#586A83', label: '#46566F', name: '#101B30', dim: '#586A83',
    warn: '#92400E', plain: '#101B30',
    ready: '#0E7490', cyan: '#0E7490', surface: '#E8EEF7', border: '#C4D0E4', secondary: '#46566F',
  },
  'high-contrast': {
    accent: 'white', wordmark: 'white', key: 'white', done: 'white', running: 'white', failed: 'white',
    review: 'white', idle: 'white', label: 'white', name: 'white', dim: 'white',
    warn: 'white', plain: 'white',
    ready: 'white', cyan: 'white', surface: 'black', border: 'white', secondary: 'white',
  },
};

/**
 * Theme → `<Box>` props projected from the canonical roles: dark =
 * text-primary on canvas, light = text-primary on canvas,
 * high-contrast = white on black (unchanged). NO_COLOR = no colour
 * props at all, so no ANSI colour sequence is emitted.
 */
export function TUI_THEME_PROPS(theme: TuiTheme, noColor: boolean): { color?: string; backgroundColor?: string } {
  if (noColor) return {};
  if (theme === 'light') return { color: '#101B30', backgroundColor: '#F5F7FC' };
  if (theme === 'high-contrast') return { color: 'white', backgroundColor: 'black' };
  return { color: '#F1F5FF', backgroundColor: '#090E1C' };
}

/** The Ink component: renders the current model state, maps keys to actions. */
export function TuiApp(props: TuiAppProps): React.ReactElement {
  const { exit } = useApp();
  const { columns, rows } = useWindowSize();
  const [state, setState] = useState<TuiModelState>(() => {
    const initial = createTuiModel();
    return {
      ...initial,
      ...(props.noColor === true ? { noColor: true } : {}),
      ...(props.colorDepth !== undefined ? { colorDepth: props.colorDepth } : {}),
      ...(props.reducedMotion === true ? { reducedMotion: true } : {}),
      ...(props.project ? { projectId: props.project, projectName: props.projectName ?? props.project } : {}),
      ...(props.version !== undefined ? { version: props.version } : {}),
      ...(props.startLearn === true ? { learnOnly: true } : {}),
    };
  });
  const [now, setNow] = useState<number>(() => (props.now ? props.now() : Date.now()));
  const stateRef = useRef(state);
  const nowFn = (): number => (props.now ? props.now() : Date.now());
  const dashboard404 = useRef(false);
  // R-U03b task 4.2: new-task text-entry mode (renderer-only; the model
  // holds the draft text). `T` types the title, `L` the line id.
  const newTaskMode = useRef<'title' | 'line' | null>(null);
  // Architect plan: currently selected task weight for interactive cycling.
  const archWeightRef = useRef<string>('standard');
  // R-I06: SSE burst coalescing (see onEvents below).
  const pendingBatch = useRef<readonly Record<string, unknown>[] | null>(null);
  const flushTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  stateRef.current = state;

  // Clock (tui-idle-no-repaint): sample once a second but advance `now` only
  // when the frame it would paint differs from the painted one, so time
  // text repaints exactly as often as it visibly changes (the minute clock
  // once a minute; hidden labels never). Reduced motion freezes the ticker.
  const paintedFrame = useRef('');
  const frameInputs = useRef({ cols: 1, rows: 1 });
  useEffect(() => {
    if (state.reducedMotion) return;
    const timer = setInterval(() => {
      const next = props.now ? props.now() : Date.now();
      const { cols: c, rows: r } = frameInputs.current;
      if (JSON.stringify(frameRows(stateRef.current, c, r, next)) !== paintedFrame.current) setNow(next);
    }, 1000);
    return () => clearInterval(timer);
  }, [props.now, state.reducedMotion]);

  const refreshProject = useRef((_projectId: string | null): void => { /* replaced below */ });
  refreshProject.current = (projectId: string | null): void => {
    // CORRECTION 2 item 1: an SSE event that may have changed a task list
    // re-reads that project's tasks (or the full set when it names none), so
    // the row lands under the right project header.
    if (props.project) {
      if (projectId !== null && projectId !== props.project) return;
      void props.tasks.listTasks(props.project).then(
        (tasks) => setState((s) => setTasks(s, tasks)),
        () => { /* keep the pane as-is */ },
      );
      return;
    }
    if (projectId !== null) {
      void props.tasks.listTasks(projectId).then(
        (tasks) => setState((s) => setTasksForProject(s, projectId, tasks)),
        () => { /* keep the pane as-is */ },
      );
      return;
    }
    refreshTasks.current();
  };

  // Stream lifecycle: follow on mount, stop on unmount. Unmount also
  // happens on quit, so the source stops exactly once either way.
  const sourceRef = useRef(props.events);
  sourceRef.current = props.events;
  useEffect(() => {
    const stop = props.events.follow({
      onStatus: (status) => setState((s) => {
        // Addendum: snapshot task statuses at disconnect so the next fresh
        // task list can compose the "while you were away" summary.
        // CORRECTION 3 item 1: a stream-open `connected` goes through the
        // model action — it proves liveness without touching `received N`
        // and never overwrites an explicit reconnecting/unreachable state.
        const next = status === 'connected' ? streamOpened(s) : setConnection(s, status);
        return status === 'reconnecting' || status === 'unreachable' ? noteDisconnected(next) : next;
      }),
      onEvents: (batch) => {
        // tui-mission-control-v2 (D4): a burst of SSE batches is coalesced
        // within the 50 ms frame token; the model seam (`shouldRepaint`)
        // is the single gate and idle state never repaints. The trailing
        // batch still lands — buffered here and flushed by the timer.
        pendingBatch.current = [...(pendingBatch.current ?? []), ...batch];
        const nowMs = props.now ? props.now() : Date.now();
        if (!shouldRepaint(stateRef.current.lastPaintMs, nowMs, true)) {
          if (flushTimer.current === null) {
            flushTimer.current = setTimeout(() => {
              flushTimer.current = null;
              const buffered = pendingBatch.current ?? [];
              pendingBatch.current = null;
              if (buffered.length === 0) return;
              setState((s) => {
                const next = appendEvents(s, buffered, TUI_WINDOW, props.now ? props.now() : Date.now());
                return setLastPaint(next, props.now ? props.now() : Date.now());
              });
            }, TUI_FRAME_MS);
          }
          return;
        }
        const buffered = pendingBatch.current ?? [];
        pendingBatch.current = null;
        setState((s) => {
          const base = buffered.length > 0 ? appendEvents(s, buffered, TUI_WINDOW, nowMs) : s;
          return setLastPaint(base, nowMs);
        });
      },
      onRefresh: (projectId) => refreshProject.current(projectId),
    });
    return () => {
      if (flushTimer.current !== null) { clearTimeout(flushTimer.current); flushTimer.current = null; }
      stop();
    };
  }, [props.events, props.now]);

  // CORRECTION 3 item 2: while connected, re-read the task list every poll
  // interval, so tasks planned from another terminal appear without a
  // stream event. `setTasks`/`setTasksForProject` keep the selection by
  // task id and return the same state object when nothing changed, so an
  // idle tick never repaints.
  const pollMs = props.pollMs ?? 5000;
  const connected = state.connection === 'connected';
  useEffect(() => {
    if (!connected || pollMs <= 0) return;
    const timer = setInterval(() => refreshTasks.current(), pollMs);
    return () => clearInterval(timer);
  }, [connected, pollMs]);

  // tui-mission-control-v2 (D7) + round 3 item 3: the OpenSpec changes
  // behind the left pane and the `n` picker load through the changes seam
  // on mount and whenever the picker opens. The endpoint REQUIRES a
  // project (?project=), so the read re-fires when the selected task —
  // hence its project — resolves; `null` (unwired) keeps the honest
  // empty state, a failed read leaves the last-known state.
  const changesProjectId = state.projectId ?? selectedTask(state)?.projectId;
  useEffect(() => {
    const changes = props.changes;
    if (!changes || changesProjectId === undefined) return;
    let live = true;
    void changes.listChanges(changesProjectId).then(
      (rows) => { if (live) setState((s) => setChanges(s, rows)); },
      () => { /* a failed read leaves the last-known (or unwired) state */ },
    );
    return () => { live = false; };
  }, [props.changes, changesProjectId]);

  useEffect(() => {
    const changes = props.changes;
    if (!changes || !state.newTaskOpen) return;
    const projectId = state.projectId ?? selectedTask(state)?.projectId;
    let live = true;
    void changes.listChanges(projectId).then(
      (rows) => { if (live) setState((s) => setChanges(s, rows)); },
      () => { /* a failed read leaves the picker to its known rows */ },
    );
    return () => { live = false; };
  }, [props.changes, state.newTaskOpen, state.projectId]);

  // R-U04b Files view (tab 7): the selected project's file list loads via
  // the files seam whenever the Files view opens (or the project changes
  // while it is open). A refusal renders its notice, never rows.
  useEffect(() => {
    const files = props.files;
    // All-projects board: browse the project of the selected task (the
    // same project the header/session cards name); switching the palette
    // project (state.projectId) re-targets it.
    const projectId = state.projectId ?? selectedTask(state)?.projectId ?? null;
    if (!files || state.view !== 'files' || projectId === null) return;
    let live = true;
    void files.listFiles(projectId).then(
      (reading) => {
        if (!live) return;
        if ('notice' in reading) setState((s) => setFiles(s, null, reading.notice));
        else setState((s) => setFiles(s, reading));
      },
      () => { if (live) setState((s) => setFiles(s, null, 'files unavailable')); },
    );
    return () => { live = false; };
  }, [props.files, state.view, state.projectId, state.selectedTaskId, state.tasks]);

  // Initial task load + dashboard once on mount (CORRECTION 1 item 4/5:
  // the board never shows empty while rows exist). Resize never refetches.
  useEffect(() => {
    refreshTasks.current();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // The overview is per project: re-read it when the shown project changes.
  const overviewProject = useRef(state.projectId);
  useEffect(() => {
    if (overviewProject.current === state.projectId) return;
    overviewProject.current = state.projectId;
    refreshTasks.current();
  }, [state.projectId]);
  // Keep the stored layout in step with the terminal width so Tab/1–7
  // resolve against the current breakpoint (CORRECTION 1 item 7).
  useEffect(() => {
    setState((s) => setLayout(s, columns));
  }, [columns]);

  // Worker log (item 6): whenever the selected task changes, load its own
  // log lines through the seam; empty ⇒ the events fallback shows.
  const selectedTaskId = state.selectedTaskId;
  useEffect(() => {
    if (!props.taskLog || selectedTaskId === null) return;
    let live = true;
    void props.taskLog.getTaskLog(selectedTaskId).then(
      (lines) => { if (live) setState((s) => (s.selectedTaskId === selectedTaskId ? setTaskLog(s, selectedTaskId, lines) : s)); },
      () => { /* a failed log read leaves the events fallback in place */ },
    );
    return () => { live = false; };
  }, [props.taskLog, selectedTaskId]);

  // Conversation (R-I05): load for the detail task on selection change and
  // again whenever the task list refreshes (the existing event refresh).
  const convTaskId = detailTaskFor(state)?.id ?? null;
  useEffect(() => {
    if (!props.conversation || convTaskId === null) return;
    let live = true;
    void props.conversation.getConversation(convTaskId).then(
      (entries) => { if (live) setState((s) => setConversation(s, convTaskId, entries)); },
      () => { if (live) setState((s) => setConversation(s, convTaskId, null)); },
    );
    return () => { live = false; };
  }, [props.conversation, convTaskId, state.tasks]);

  // Global search (4.3): debounce the typed query into one server call;
  // stale responses are dropped by sequence number.
  const searchSeq = useRef(0);
  const searchTextNow = state.searchText;
  // Project scope: explicit project → selected task's project (the
  // changes/files seams derive the same way) → launch project. At
  // all-projects scope with nothing selected this stays null and
  // `runGlobalSearch` honestly answers null (no fabricated hits).
  const searchProject = state.projectId ?? selectedTask(state)?.projectId ?? props.project ?? null;
  useEffect(() => {
    const q = searchTextNow.trim();
    if (!state.searchOpen || q === '' || !props.search) {
      if (state.searchOpen && q === '') setState((s) => (s.searchState === null ? s : setSearchGroups(s, [], 'idle')));
      return undefined;
    }
    const seq = ++searchSeq.current;
    setState((s) => setSearchGroups(s, s.searchGroups, 'loading'));
    const timer = setTimeout(() => {
      void props.search!.searchGlobal(q, searchProject).then(
        (groups) => {
          if (searchSeq.current !== seq) return;
          setState((s) => (groups === null ? setSearchGroups(s, [], 'error') : setSearchGroups(s, groups, 'idle')));
        },
        () => {
          if (searchSeq.current !== seq) return;
          setState((s) => setSearchGroups(s, [], 'error'));
        },
      );
    }, 180);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.searchOpen, searchTextNow, searchProject, props.search]);

  const refreshTasks = useRef((): void => { /* replaced below */ });
  refreshTasks.current = (): void => {
    const applyDashboard = (current: TuiModelState, tasks: readonly TuiTaskRow[]): TuiModelState => {
      // A live dashboard owns the panes; with a seam present the fixture is
      // used only after the controller answered 404 (older controllers).
      if (props.dashboard && !dashboard404.current) return setLastUpdate(current, nowFn());
      if (current.dashboardArrived && !dashboard404.current) return current;
      // Fixture fallback (M9-06): until /v1/dashboard lands, derive the
      // agents/providers panes from the task list the app already has.
      const derived = dashboardFromTasks(tasks);
      return setLastUpdate(setDashboardUnavailable(setDashboard(current, derived.agents, derived.providers)), nowFn());
    };
    const settle = (tasks: readonly TuiTaskRow[]): void => {
      setState((s) => applyDashboard(setTasks(s, tasks), tasks));
    };
    if (props.project) {
      void props.tasks.listTasks(props.project).then(settle, () => { /* a failed refresh leaves the pane as-is */ });
    } else if (props.projects) {
      // CORRECTION 2 item 1 (all projects): list GET /v1/projects, then load
      // each project's tasks through the same per-project calls the
      // --project path uses. Each project lands under its own header row
      // via setTasksForProject; the needs-you lane spans all projects.
      void props.projects.listProjects().then(
        (projects) => {
          if (projects.length === 0) {
            void props.tasks.listTasks().then(settle, () => settle([]));
            return;
          }
          const all: TuiTaskRow[] = [];
          let pending = projects.length;
          for (const project of projects) {
            void props.tasks.listTasks(project.id).then(
              (tasks) => {
                all.push(...tasks);
                pending -= 1;
                const snapshot = [...all];
                setState((s) => applyDashboard(setTasksForProject(s, project.id, tasks), snapshot));
                if (pending === 0) settle(snapshot);
              },
              () => {
                pending -= 1;
                if (pending === 0) settle([...all]);
              },
            );
          }
        },
        () => { void props.tasks.listTasks().then(settle, () => settle([])); },
      );
    } else {
      void props.tasks.listTasks().then(settle, () => settle([]));
    }
    if (props.dashboard) {
      const shownProject = (): string | undefined => stateRef.current.projectId ?? props.project;
      const asked = shownProject();
      void props.dashboard.getDashboard(asked).then(
        (value) => {
          // A reply for a project we have since left is dropped.
          if (asked !== shownProject()) return;
          if (value === null) {
            // 404: older controller; keep the task-derived fixtures.
            dashboard404.current = true;
            const derived = dashboardFromTasks(stateRef.current.tasks);
            setState((s) => setDashboardUnavailable(setDashboard(s, derived.agents, derived.providers)));
            return;
          }
          const rows = dashboardRowsFromUnknown(value);
          if (rows) {
            dashboard404.current = false;
            setState((s) => setDashboard(s, rows.agents, rows.providers, { runs: rows.runs, architects: rows.architects, overview: rows.overview, taskCounts: rows.taskCounts, nowMs: nowFn() }));
          }
        },
        () => { /* other errors keep the last-known values */ },
      );
    }

    // Update check (notices addendum): fetch /v1/update once at start;
    // when updateAvailable, set the state so the header shows the note.
    // Failures are silent.
    if (props.update) {
      void props.update.getUpdate().then(
        (res) => {
          if (!res.ok) return;
          const info = res.value;
          if (info.updateAvailable) setState((s) => setUpdateInfo(s, info));
        },
        () => { /* silent */ },
      );
    }
  };
  // Keep the stored layout in step with the terminal width so Tab/1–7
  // resolve against the current breakpoint (CORRECTION 1 item 7).
  useEffect(() => {
    setState((s) => setLayout(s, columns));
  }, [columns]);

  // Machine gauges (addendum): sample at most once every 2 s through the
  // injected seam; a failure leaves the last reading (or `—`) in place.
  useEffect(() => {
    const machine = props.machine;
    if (!machine) return;
    let live = true;
    const sampleNow = (): void => {
      void machine.sample().then(
        (reading) => { if (live) setState((s) => setMachine(s, reading)); },
        () => { /* keep the last reading */ },
      );
    };
    sampleNow();
    const timer = setInterval(sampleNow, 2000);
    return () => { live = false; clearInterval(timer); };
  }, [props.machine]);

  const quit = (): void => {
    if (props.onExit) props.onExit();
    else exit();
  };

  usePaste((text) => {
    setState((s) => insertPaste(s, text));
  });

  // tui-mouse-support: clicks and wheel events hit-test the rendered frame and
  // drive the same state transitions as the keyboard bindings.
  useEffect(() => {
    const source = props.mouseEvents;
    if (!source) return;
    return source.subscribe((event) => {
      const current = stateRef.current;
      const action = mouseActionForEvent(current, event, {
        cols: Math.max(1, columns | 0),
        rows: Math.max(1, rows | 0),
        nowMs: nowFn(),
      });
      if (action.type === 'switch-view') setState((s) => setActiveView(s, action.view));
      else if (action.type === 'select-task') setState((s) => selectTask(s, action.taskId));
      else if (action.type === 'scroll') setState((s) => scrollBy(s, action.delta));
      else if (action.type === 'focus-pane') setState((s) => focusPane(s, action.pane));
      else if (action.type === 'overlay-close') setState((s) => closeDeepestOverlay(s));
    });
  }, [props.mouseEvents, columns, rows]);

  // design-companions task 4.2 (R-P01k): seed the companions rows the
  // palette picker lists. With a seam, the rows are the catalogue +
  // probe verdicts it returns; without one (or on failure) the bundled
  // catalogue rows are seeded with honest `unknown` status — licence
  // from the catalogue, never a fabricated `found`.
  useEffect(() => {
    let live = true;
    const fallback = (): readonly import('./model.ts').TuiCompanionRow[] =>
      companionRowsFromCatalogue();
    if (!props.companions) {
      setState((s) => setCompanionRows(s, fallback()));
      return;
    }
    void props.companions.listCompanions().then(
      (rows) => { if (live) setState((s) => setCompanionRows(s, rows.length > 0 ? rows : fallback())); },
      () => { if (live) setState((s) => setCompanionRows(s, fallback())); },
    );
    return () => { live = false; };
  }, [props.companions]);

  // R-N11 (D-9): seed the palette project-picker choices from the
  // projects seam (the same list the all-projects board loads), so
  // `switch-project` is listed only when it can actually switch.
  useEffect(() => {
    if (!props.projects) {
      setState((s) => setProjectChoices(s, []));
      return;
    }
    let live = true;
    void props.projects.listProjects().then(
      (projects) => { if (live) setState((s) => setProjectChoices(s, projects.map((p) => p.id))); },
      () => { if (live) setState((s) => setProjectChoices(s, [])); },
    );
    return () => { live = false; };
  }, [props.projects]);

  /** Open the Learn overlay and load the current project's mission reading (palette action and `--learn` start). */
  const openLearn = (current: TuiModelState): void => {
    const projectId = current.projectId ?? selectedTask(current)?.projectId;
    setState((s) => setLearnMissionOpen(setPaletteOpen(s, false), true));
    loadLearnPaths();
    loadLearnMissions();
    const learn = props.learn;
    if (learn && projectId) {
      const missionId = current.learnMissionId;
      void learn.getProgress(projectId, missionId).then(
        (reading) => setState((s) => (s.learnMissionOpen && s.learnMissionId === missionId ? setLearnMissionReading(s, reading) : s)),
        () => setState((s) => setLearnMissionReading(s, { kind: 'unavailable', message: 'mission progress unavailable — request failed' })),
      );
    }
  };
  // tui-lazygit-redesign: the workspace's L key relaunches the classic view straight into Learn.
  useEffect(() => { if (props.startLearn === true) openLearn(stateRef.current); }, []);
  // Opened from the workspace: however Learn closes (Esc, palette, mouse), go back there, not to the classic dashboard.
  const learnWasOpen = useRef(false);
  useEffect(() => {
    if (!state.learnOnly) return;
    if (state.learnMissionOpen) learnWasOpen.current = true;
    else if (learnWasOpen.current) quit();
  }, [state.learnOnly, state.learnMissionOpen]);
  const loadLearnMissions = (): void => {
    void props.learn?.getMissions?.().then(
      (missions) => { if (missions !== null) setState((s) => setLearnCatalogue(s, missions)); },
      () => { /* keep the last list */ },
    );
  };
  // learn-mission-picker: open another installed mission and read its progress.
  const switchLearnMission = (current: TuiModelState, missionId: string): void => {
    setState((s) => chooseLearnMission(s, missionId));
    const projectId = current.projectId ?? selectedTask(current)?.projectId;
    if (missionId === current.learnMissionId || !props.learn || !projectId) return;
    const apply = (reading: import('./model.ts').TuiLearnMissionReading): void =>
      setState((s) => (s.learnMissionId === missionId ? setLearnMissionReading(s, reading) : s));
    void props.learn.getProgress(projectId, missionId).then(apply, () => apply({ kind: 'unavailable', message: 'mission progress unavailable — request failed' }));
  };
  const installLearnPath = (pathId: string): void => {
    if (!props.learn?.installPath) {
      setState((s) => setLearnPathsFailure(s, 'install unavailable — no learning-path seam wired (start devweft serve, then reopen Learn)'));
      return;
    }
    void props.learn.installPath(pathId).then(
      (result) => {
        if (!result.ok) { setState((s) => setLearnPathsFailure(s, result.message)); return; }
        loadLearnPaths();
        loadLearnMissions();
      },
      () => setState((s) => setLearnPathsFailure(s, 'not installed — request failed')),
    );
  };
  const loadLearnPaths = (): void => {
    const learn = props.learn;
    if (!learn || !learn.getPaths) return;
    void learn.getPaths().then(
      (paths) => setState((s) => (s.learnMissionOpen ? setLearnPaths(s, paths.catalogue, paths.goal, paths.message ?? null) : s)),
      () => setState((s) => (s.learnMissionOpen ? setLearnPaths(s, null, null, 'learning paths unavailable — request failed') : s)),
    );
  };

  const loadOpenProject = (path: string | null): void => {
    const seam = props.openProject;
    if (!seam) {
      setState((s) => setOpenProjectContent(s, null, 'folder browser not wired — start devweft serve, then reopen'));
      return;
    }
    void seam.browse(path).then(
      (res) => setState((s) => (s.openProjectOpen ? (res.ok ? setOpenProjectContent(s, res.value, null) : setOpenProjectContent(s, null, res.message)) : s)),
      () => setState((s) => (s.openProjectOpen ? setOpenProjectContent(s, null, 'folder browser unavailable — request failed') : s)),
    );
  };

  const loadIdeationSessions = (): void => {
    const seam = props.ideation;
    if (!seam) {
      setState((s) => setIdeaSessions(s, [], 'ideation not wired — start devweft serve'));
      return;
    }
    void seam.listSessions().then(
      (sessions) => setState((s) => (s.ideaOpen ? setIdeaSessions(s, sessions, null) : s)),
      () => setState((s) => (s.ideaOpen ? setIdeaSessions(s, [], 'ideation unavailable — request failed') : s)),
    );
  };

  const openIdeationSession = (id: string): void => {
    const seam = props.ideation;
    if (!seam) return;
    void seam.getSession(id).then(
      (res) => setState((s) => (s.ideaOpen ? setIdeaActive(s, id, res.messages, res.ok ? null : (res.message ?? 'chat unavailable')) : s)),
      () => setState((s) => (s.ideaOpen ? setIdeaActive(s, id, [], 'chat unavailable — request failed') : s)),
    );
  };

  // T09: palette Setup / Settings panels (shared by keyboard and mouse paths).
  const openSetupPanel = (): void => {
    setState((s) => openInfoPanel(s, 'setup'));
    const setup = props.setup;
    if (!setup) {
      setState((s) => setInfoPanelContent(s, 'setup', null, 'setup not wired — run devweft tui --setup'));
      return;
    }
    void setup.runSetupWalk().then(
      (res) => setState((s) => setInfoPanelContent(s, 'setup', typeof res === 'string' ? [res] : res)),
      (err: unknown) => setState((s) => setInfoPanelContent(s, 'setup', null, err instanceof Error ? err.message : 'setup walk refused')),
    );
  };
  // Display only: show the home folder as ~, as the web UI does.
  const tildeHome = (p: string): string => p.replace(/^(\/home|\/Users)\/[^/]+(?=\/|$)/, '~');
  const openSettingsPanel = (): void => {
    setState((s) => openInfoPanel(s, 'settings'));
    const source = props.settings;
    if (!source) {
      setState((s) => setInfoPanelContent(s, 'settings', null, 'settings not wired — theme stays via t'));
      return;
    }
    void source.getSettings().then(
      (settings) => setState((cur) => (settings
        ? setInfoPanelContent(setSettings(cur, settings), 'settings', [`config ${tildeHome(settings.configPath)}`, `data ${tildeHome(settings.dataPath)}`, `theme ${cur.theme} — t cycles`, 'change values with devweft config set <key> <value>'])
        : setInfoPanelContent(cur, 'settings', null, 'settings unavailable — config --'))),
      () => setState((cur) => setInfoPanelContent(cur, 'settings', null, 'settings unavailable — config --')),
    );
  };

  // learn-verify-inputs: send one chapter verb (verify carries the learner's params; others send {}).
  const sendLearnChapterVerb = (current: TuiModelState, verb: import('./model.ts').TuiLearnChapterAction, params?: Record<string, unknown>): void => {
    const learn = props.learn;
    const projectId = current.projectId ?? selectedTask(current)?.projectId;
    const reading = current.learnMissionReading;
    const chapter = learnMissionChapterSelection(current);
    if (!learn || !projectId || reading?.kind !== 'enrolled' || chapter === null) return;
    const missionId = reading.snapshot.enrolment.missionId;
    setState((s) => setLearnMissionFailure(cancelLearnMissionInput(s), null));
    void learn.chapterAction(projectId, missionId, chapter.chapterId, verb, params).then(
      (result) => {
        if (!result.ok) {
          setState((s) => setLearnMissionFailure(s, result.message));
          return;
        }
        if (stateRef.current.learnMissionId !== missionId) return;
        if (result.verify) setState((s) => setLearnMissionVerify(s, result.verify as import('./model.ts').TuiLearnChapterVerify));
        if (result.snapshot) {
          setState((s) => setLearnMissionReading(s, { kind: 'enrolled', snapshot: result.snapshot as import('./model.ts').TuiLearnMissionSnapshot }));
        } else {
          void learn.getProgress(projectId, missionId).then(
            (next) => setState((s) => (s.learnMissionId === missionId ? setLearnMissionReading(s, next) : s)),
            () => { /* keep the last reading; the verb already landed */ },
          );
        }
      },
      () => setState((s) => setLearnMissionFailure(s, `${verb} refused — request failed`)),
    );
  };
  const loadLearnContent = (current: TuiModelState): void => {
    const projectId = current.projectId ?? selectedTask(current)?.projectId;
    if (current.learnContent !== null || !props.learn?.getContent || !projectId) return;
    const missionId = current.learnMissionId;
    void props.learn.getContent(projectId, missionId).then(
      (content) => setState((s) => (s.learnMissionId !== missionId ? s : content === null ? setLearnMissionFailure(s, 'lesson text unavailable — is the mission installed?') : { ...s, learnContent: content })),
      () => setState((s) => setLearnMissionFailure(s, 'lesson text unavailable — request failed')),
    );
  };
  // Enter or r on a chapter opens the lesson reader.
  const readLearnChapter = (current: TuiModelState): void => {
    setState((s) => openLearnReader(s));
    loadLearnContent(current);
  };
  // i / m: a seeded chat. From the chapter list `i` opens the briefs first, so the learner picks who to interview.
  const learnChat = (current: TuiModelState, kind: 'interview' | 'mentor'): void => {
    if (kind === 'interview' && current.learnReader?.tab !== 'briefs') {
      setState((s) => (s.learnReader === null ? openLearnReader(s, 'briefs') : { ...s, learnReader: { ...s.learnReader, tab: 'briefs', scroll: 0 } }));
      loadLearnContent(current);
      return;
    }
    const projectId = current.projectId ?? selectedTask(current)?.projectId;
    const id = kind === 'interview'
      ? current.learnContent?.briefs[current.learnReader?.brief ?? 0]?.id
      : learnMissionChapterSelection(current)?.chapterId;
    if (!props.learn?.createChat || !projectId || id === undefined) return;
    setState((s) => setLearnMissionFailure(s, 'creating chat…'));
    void props.learn.createChat(projectId, current.learnMissionId, kind, id).then(
      (res) => setState((s) => setLearnMissionFailure(s, res.ok
        ? `Chat ready: ${res.title} — open it in TUI F3 Chat & spec, or in the web at #/p/${encodeURIComponent(projectId)}/chat/${res.sessionId}`
        : res.message)),
      () => setState((s) => setLearnMissionFailure(s, 'chat could not start — request failed')),
    );
  };
  // v / s / c / o / b on a chapter; a verify whose checks need input opens it first.
  const runLearnVerb = (current: TuiModelState, key: string): void => {
    const chapter = learnMissionChapterSelection(current);
    const verb = learnMissionVerbForKey(current, key);
    if (chapter && !verb) { const why = learnVerbRefusal(current, key); if (why) setState((s) => setLearnMissionFailure(s, why)); return; }
    if (!chapter || !verb) return;
    if (verb === 'verify' && learnVerifyInputFor(chapter.chapterId, activeLearnMission(current)) !== null) {
      setState((s) => openLearnMissionInput(s, chapter.chapterId));
      return;
    }
    sendLearnChapterVerb(current, verb);
  };

  useInput((input, key) => {
    const current = stateRef.current;
    // Idea & Spec chat overlay owns the keyboard while open.
    if (current.ideaOpen) {
      const sessions = current.ideaSessions ?? [];
      const activeId = current.ideaActiveId;
      if (key.escape === true) {
        setState((s) => cancelIdea(s));
      } else if (key.tab === true) {
        if (sessions.length > 0) {
          const at = sessions.findIndex((s) => s.id === activeId);
          const next = sessions[(at + 1) % sessions.length];
          if (next) openIdeationSession(next.id);
        }
      } else if (activeId === null && input === 'n' && key.ctrl !== true && key.meta !== true) {
        const seam = props.ideation;
        if (!seam) {
          setState((s) => setIdeaMessage(s, 'ideation not wired — start devweft serve'));
          return;
        }
        setState((s) => setIdeaMessage(s, 'creating chat…'));
        void seam.createSession(current.projectId).then(
          (res) => {
            if (!res.ok || res.sessionId === undefined) {
              setState((s) => setIdeaMessage(s, res.message ?? 'chat could not start'));
              return;
            }
            openIdeationSession(res.sessionId);
            loadIdeationSessions();
          },
          () => setState((s) => setIdeaMessage(s, 'chat could not start — request failed')),
        );
      } else if (key.return === true) {
        if (activeId === null) {
          if (sessions.length > 0) openIdeationSession(sessions[0]!.id);
          return;
        }
        const content = current.ideaInput.trim();
        if (content === '') return;
        const seam = props.ideation;
        if (!seam) {
          setState((s) => setIdeaMessage(s, 'ideation not wired — start devweft serve'));
          return;
        }
        setState((s) => setIdeaMessage(s, 'sending…'));
        void seam.sendMessage(activeId, content).then(
          (res) => setState((s) => (s.ideaOpen ? (res.ok ? setIdeaMessages(s, res.messages, null) : setIdeaMessages(s, res.messages ?? s.ideaMessages, res.message ?? 'message refused')) : s)),
          () => setState((s) => setIdeaMessage(s, 'message failed — request failed')),
        );
        setState((s) => setIdeaInput(s, ''));
      } else if (key.backspace === true || key.delete === true) {
        setState((s) => setIdeaInput(s, [...s.ideaInput].slice(0, -1).join('')));
      } else if (key.ctrl !== true && key.meta !== true && key.upArrow !== true && key.downArrow !== true && input !== '') {
        setState((s) => setIdeaInput(s, s.ideaInput + input));
      }
      return;
    }
    // Open-project folder browser overlay owns the keyboard while open.
    if (current.openProjectOpen) {
      const entry = openProjectSelection(current);
      if (key.escape === true) {
        setState((s) => cancelOpenProject(s));
      } else if (key.upArrow === true || input === 'k') {
        setState((s) => moveOpenProjectSelection(s, -1));
      } else if (key.downArrow === true || input === 'j') {
        setState((s) => moveOpenProjectSelection(s, 1));
      } else if (input === 'u' || key.backspace === true || key.delete === true) {
        if (current.openProjectParent) loadOpenProject(current.openProjectParent);
      } else if (key.return === true && entry !== null) {
        if (entry.suggestedId === null) {
          loadOpenProject(entry.path);
          return;
        }
        const seam = props.openProject;
        if (!seam) {
          setState((s) => setOpenProjectContent(s, null, 'project registration not wired — start devweft serve'));
          return;
        }
        const snapshot = { path: current.openProjectPath, parent: current.openProjectParent, roots: current.openProjectRoots, entries: current.openProjectEntries, truncated: false };
        setState((s) => setOpenProjectContent(s, snapshot, `opening ${entry.name}…`));
        void seam.register({ id: entry.suggestedId, repositoryPath: entry.path, targetBranch: entry.defaultBranch ?? 'main' }).then(
          (res) => {
            if (res.ok) {
              setState((s) => recordApprovalOutcome(cancelOpenProject(s), `opened project ${entry.suggestedId}`));
              refreshTasks.current();
              const projects = props.projects;
              if (projects) void projects.listProjects().then((rows) => setState((s) => setProjectChoices(s, rows.map((p) => p.id))), () => {});
            } else {
              setState((s) => (s.openProjectOpen ? setOpenProjectContent(s, snapshot, res.message ?? 'registration refused') : s));
            }
          },
          () => setState((s) => (s.openProjectOpen ? setOpenProjectContent(s, snapshot, 'registration unavailable — request failed') : s)),
        );
      }
      return;
    }
    // learning-paths task 5.2 (R-P02ae): the Learn mission overlay owns
    // the keyboard while open (deepest overlay, opened from the palette).
    // Enter enrols when not enrolled, else sends the first verb the
    // settled state machine offers for the highlighted chapter; the
    // server re-checks and its refusal renders under the overlay. After
    // a successful verb the reading reloads (the web precedent).
    // learning-path-catalogue: Tab toggles to the learning-path list;
    // Enter there sets the goal-only record (never progress or packs).
    if (current.learnMissionOpen && current.learnMissionInput !== null) {
      // learn-verify-inputs: the pending verify input owns the keyboard.
      const pending = current.learnMissionInput;
      if (key.escape === true) {
        setState((s) => cancelLearnMissionInput(s));
      } else if (pending.kind === 'confirm') {
        // The learner's explicit "y" is the confirmation; nothing else sends it.
        if (input === 'y' || input === 'Y') sendLearnChapterVerb(current, 'verify', { confirmed: true });
      } else if (key.return === true) {
        const params = learnMissionInputParams(pending);
        if (params !== null) sendLearnChapterVerb(current, 'verify', params);
      } else if (key.backspace === true || key.delete === true) {
        setState((s) => setLearnMissionInputValue(s, [...pending.value].slice(0, -1).join('')));
      } else if (key.ctrl !== true && key.meta !== true && key.upArrow !== true && key.downArrow !== true && key.tab !== true && input !== '') {
        setState((s) => setLearnMissionInputValue(s, (s.learnMissionInput?.value ?? '') + input));
      }
      return;
    }
    if (current.learnMissionOpen && current.learnReader !== null) {
      // The lesson reader owns the keyboard; page = terminal height less the frame.
      const width = Math.max(8, (columns | 0) - 4);
      const page = Math.max(3, (rows | 0) - (current.learnOnly ? 4 : 14));
      const scroll = (delta: number): void => setState((s) => scrollLearnReader(s, delta, width, page));
      if (key.escape === true) setState((s) => closeLearnReader(s));
      else if (key.tab === true) setState((s) => cycleLearnReaderTab(s));
      else if (key.upArrow === true || input === 'k') scroll(-1);
      else if (key.downArrow === true || input === 'j') scroll(1);
      else if (key.pageUp === true) scroll(-page);
      else if (key.pageDown === true || input === ' ') scroll(page);
      else if (key.leftArrow === true) setState((s) => moveLearnReaderBrief(s, -1));
      else if (key.rightArrow === true) setState((s) => moveLearnReaderBrief(s, 1));
      else if (input === 'i') learnChat(current, 'interview');
      else if (input === 'm') learnChat(current, 'mentor');
      return;
    }
    // Opened from the workspace: its global keys leave Learn instead of doing nothing (KEY-01/11/12/19).
    if (current.learnMissionOpen && current.learnOnly) {
      if (input === 'q') { quit(); return; }
      if (input === '?' || input === ':' || (key.ctrl === true && input === 'k')) { props.onLearnIntent?.(input === '?' ? 'help' : 'palette'); quit(); return; }
    }
    if (current.learnMissionOpen && input === 'g') {
      setState((s) => toggleLearnMissionPicker(s));
      return;
    }
    if (current.learnMissionOpen && current.learnMissionFocus === 'missions') {
      const row = learnPickerRows(current)[current.learnMissionsIndex];
      if (key.escape === true || key.tab === true) setState((s) => toggleLearnMissionPicker(s));
      else if (key.upArrow === true || input === 'k') setState((s) => moveLearnPickerSelection(s, -1));
      else if (key.downArrow === true || input === 'j') setState((s) => moveLearnPickerSelection(s, 1));
      else if (row?.kind === 'mission' && key.return === true) switchLearnMission(current, row.id);
      else if (row?.kind === 'install' && (key.return === true || input === 'i')) installLearnPath(row.pathId);
      return;
    }
    if (current.learnMissionOpen && current.learnMissionFocus === 'chapters') {
      if (input === 'r') { readLearnChapter(current); return; }
      if (input === 'i') { learnChat(current, 'interview'); return; }
      if (input === 'm') { learnChat(current, 'mentor'); return; }
      if (input === 's' || input === 'v' || input === 'b' || input === 'c' || input === 'o') { runLearnVerb(current, input); return; }
    }
    if (current.learnMissionOpen) {
      if (key.escape === true) {
        setState((s) => cancelLearnMission(s));
      } else if (key.tab === true) {
        setState((s) => toggleLearnMissionFocus(s));
      } else if (input === 'i' && current.learnMissionFocus === 'paths') {
        const path = learnPathSelection(current);
        if (path !== null) installLearnPath(path.pathId);
      } else if (key.upArrow === true || input === 'k') {
        setState((s) => (s.learnMissionFocus === 'paths' ? moveLearnPathsSelection(s, -1) : moveLearnMissionSelection(s, -1)));
      } else if (key.downArrow === true || input === 'j') {
        setState((s) => (s.learnMissionFocus === 'paths' ? moveLearnPathsSelection(s, 1) : moveLearnMissionSelection(s, 1)));
      } else if (key.return === true) {
        if (current.learnMissionFocus === 'paths') {
          const path = learnPathSelection(current);
          const learn = props.learn;
          if (path === null) return;
          if (!learn || !learn.setGoal) {
            setState((s) => setLearnPathsFailure(s, 'goal selection unavailable — no learning-path seam wired (start devweft serve, then reopen Learn)'));
            return;
          }
          setState((s) => setLearnPathsFailure(s, null));
          void learn.setGoal(path.pathId).then(
            (result) => {
              if (result.ok) setState((s) => setLearnPathsGoal(s, result.goal));
              else setState((s) => setLearnPathsFailure(s, result.message));
            },
            () => setState((s) => setLearnPathsFailure(s, 'goal not saved — request failed')),
          );
          return;
        }
        const learn = props.learn;
        const projectId = current.projectId ?? selectedTask(current)?.projectId;
        const reading = current.learnMissionReading;
        setState((s) => setLearnMissionFailure(s, null));
        if (learn && !projectId) {
          setState((s) => setLearnMissionFailure(s, 'mission progress needs a project — pick one with the project switcher, then reopen Learn'));
        } else if (!learn || !projectId) {
          setState((s) => setLearnMissionFailure(s, 'mission progress unavailable — no mission seam wired (start devweft serve, then reopen Learn)'));
        } else if (reading?.kind === 'not-enrolled') {
          void learn.enrol(projectId, current.learnMissionId).then(
            (result) => {
              if (result.ok && result.reading) {
                setState((s) => setLearnMissionReading(s, result.reading ?? null));
              } else {
                setState((s) => setLearnMissionFailure(s, result.message ?? 'enrol refused'));
              }
            },
            () => setState((s) => setLearnMissionFailure(s, 'enrol refused — request failed')),
          );
        } else if (reading?.kind === 'enrolled') {
          readLearnChapter(current);
        }
      }
      return;
    }
    // design-companions task 4.2 (R-P01k): the companions picker owns
    // the keyboard while open (it opened from the palette, deepest
    // overlay). Enter shows the selected companion in the status line
    // — name, status, licence — and launches nothing (launch stays on
    // the explicit `companions launch` command / task 3.1 route).
    if (current.companionsOpen) {
      if (key.escape === true) {
        setState((s) => cancelCompanionsPicker(s));
      } else if (key.upArrow === true || input === 'k') {
        setState((s) => moveCompanionsPicker(s, -1));
      } else if (key.downArrow === true || input === 'j') {
        setState((s) => moveCompanionsPicker(s, 1));
      } else if (key.return === true) {
        const row = companionsSelection(current);
        setState((s) => {
          const closed = cancelCompanionsPicker(s);
          return row === null
            ? closed
            : recordApprovalOutcome(closed, `${row.name} — ${row.builtIn ? 'built-in' : row.status === 'found' ? 'found' : row.status === 'not-found' ? 'not found' : 'unknown'} · ${row.label !== '' ? row.label : row.licence}${row.isDefault ? ' (default)' : ''}`);
        });
      }
      return;
    }
    // R-N11 (D-9): the project picker owns the keyboard while open.
    if (current.projectPickerOpen) {
      if (key.escape === true) {
        setState((s) => cancelProjectPicker(s));
      } else if (key.upArrow === true || input === 'k') {
        setState((s) => moveProjectPicker(s, -1));
      } else if (key.downArrow === true || input === 'j') {
        setState((s) => moveProjectPicker(s, 1));
      } else if (key.return === true) {
        const target = projectPickerSelection(current);
        setState((s) => chooseProjectPicker(s));
        if (target !== null && target !== current.projectId) {
          refreshProject.current(target);
        }
      }
      return;
    }
    // R-N11 (D-3): while a confirmation is armed, keys that do not
    // act get one visible hint instead of vanishing silently.
    if (current.lifecycleConfirm !== null || current.confirming !== null) {
      const isReview = current.confirming !== null && current.confirming.command === 'review';
      const acts = key.escape === true
        || input === 'y'
        || key.return === true
        || (isReview && (input === 'p' || input === 'f'));
      if (!acts) {
        setState((s) => recordApprovalOutcome(s, 'finish or cancel the confirmation first'));
        return;
      }
    }
    // tui-mission-control-v2 (D6) + R-U03b task 4.2 (UF-14): the new-task
    // dialog owns the keyboard while open (arrows pick the change,
    // T types the title, L the line id; Esc cancels sending nothing).
    if (current.newTaskOpen) {
      if (key.escape === true) {
        setState((s) => setNewTaskOpen(s, false));
      } else if (key.upArrow === true || (input === 'k' && newTaskMode.current === null)) {
        setState((s) => moveNewTaskPicker(s, -1));
      } else if (key.downArrow === true || (input === 'j' && newTaskMode.current === null)) {
        setState((s) => moveNewTaskPicker(s, 1));
      } else if (input === 'T' && newTaskMode.current === null) {
        newTaskMode.current = 'title';
      } else if (input === 'L' && newTaskMode.current === null) {
        newTaskMode.current = 'line';
      } else if (key.return === true && newTaskMode.current !== null) {
        newTaskMode.current = null;
      } else if (key.backspace === true || key.delete === true) {
        if (newTaskMode.current === 'title') setState((s) => setNewTaskTitle(s, [...s.newTaskTitle].slice(0, -1).join('')));
        else if (newTaskMode.current === 'line') setState((s) => setNewTaskSpecItemId(s, s.newTaskSpecItemId.slice(0, -1)));
        else if ((current.changes?.length ?? 0) === current.newTaskIndex) setState((s) => setNewTaskChangeRaw(s, [...s.newTaskChangeRaw].slice(0, -1).join('')));
      } else if (key.return === true) {
        // UF-14 parity: the create goes out exactly like the Web dialog's —
        // valid change name required, blank fields omitted, held draft.
        // A refusal (invalid name, 400) keeps the dialog open with the
        // server's words; nothing is claimed sent until the server says so.
        const selected = current.changes?.[current.newTaskIndex];
        const changeName = selected?.name ?? current.newTaskChangeRaw.trim();
        const specItemId = current.newTaskSpecItemId.trim();
        const fail = (message: string): void => setState((s) => recordApprovalOutcome(s, message));
        if (selected?.archived === true) {
          fail(`change ${selected.name} is archived — pick an active change`);
        } else if (!isValidChangeName(changeName)) {
          fail('OpenSpec change is required (name it ^[a-z0-9][a-z0-9-]*$ — every new task names its change)');
        } else if (specItemId !== '' && !isValidSpecItemId(specItemId)) {
          fail('line id must match ^[0-9]+(\\.[0-9]+)*$ (or blank for the next free id)');
        } else {
          const projectId = current.projectId ?? selectedTask(current)?.projectId ?? null;
          const create = props.commands?.createTask;
          if (create === undefined) {
            fail('new task — creation not wired (no create seam)');
          } else if (projectId === null) {
            fail('new task — no project selected');
          } else {
            const nowMs = props.now ? props.now() : Date.now();
            const body = newTaskBody(current, projectId, nowMs);
            void create(body).then(
              (result) => {
                if (result.ok) {
                  setState((s) => setNewTaskOpen(s, false));
                  setState((s) => recordApprovalOutcome(s, `created ${body.id as string} against ${changeName}`));
                } else {
                  fail(result.message ?? 'new task refused');
                }
              },
              () => fail('new task refused — request failed'),
            );
          }
        }
      } else if (newTaskMode.current === 'title' && input.length > 0 && !key.ctrl && !key.meta) {
        setState((s) => setNewTaskTitle(s, s.newTaskTitle + input));
      } else if (newTaskMode.current === 'line' && input.length > 0 && !key.ctrl && !key.meta) {
        setState((s) => setNewTaskSpecItemId(s, s.newTaskSpecItemId + input));
      } else if (newTaskMode.current === null && (current.changes?.length ?? 0) === current.newTaskIndex && input.length > 0 && !key.ctrl && !key.meta && input !== 'q') {
        // Free-text name for the `+ new stub change` slot (server stubs it).
        setState((s) => setNewTaskChangeRaw(s, s.newTaskChangeRaw + input));
      }
      return;
    }
    // tui-mission-control-v2 (D6): global search owns the keyboard while
    // open (printable input queries `GET /v1/search`; Esc closes, never quits).
    if (current.searching) {
      if (key.escape === true) {
        setState((s) => setSearching(s, false));
      } else if (key.return === true) {
        setState((s) => setSearching(s, false));
      } else if (key.backspace === true || key.delete === true) {
        // Query edited locally; the debounced effect above re-queries
        // GET /v1/search with sequence guard (R-U01b).
        setState((s) => setSearchText(s, [...s.searchText].slice(0, -1).join('')));
      } else if (key.ctrl !== true && key.meta !== true && key.tab !== true && key.upArrow !== true && key.downArrow !== true) {
        setState((s) => setSearchText(s, current.searchText + input));
      }
      return;
    }
    // Palette mode: arrows walk the candidate list, printable input filters.
    if (current.paletteOpen) {
      if (key.escape === true) {
        setState((s) => setPaletteOpen(s, false));
        return;
      }
      if (key.upArrow === true) {
        setState((s) => movePalette(s, -1));
        return;
      }
      if (key.downArrow === true) {
        setState((s) => movePalette(s, 1));
        return;
      }
      if (key.return === true) {
        const name = paletteSelection(current);
        if (name === 'approve') {
          const task = current.tasks.find((t) => t.id === current.selectedTaskId) ?? current.tasks[0];
          if (task) setState((s) => beginApproval(s, task.id, props.scopes));
          setState((s) => setPaletteOpen(s, false));
        } else if (name === 'quit') {
          quit();
        } else if (name === 'filter') {
          setState((s) => setFiltering(setPaletteOpen(s, false), true));
        } else if (name === 'search') {
          setState((s) => setSearching(setPaletteOpen(s, false), true));
        } else if (name === 'review' || name === 'integrate') {
          // m12-review-workflow: review verdict and local integrate go
          // through the shared two-step confirmation (item shown first,
          // request sent only on y/Enter) — never sent immediately.
          const taskId = current.selectedTaskId ?? current.tasks[0]?.id;
          if (taskId) {
            setState((s) => beginConfirmation(s, taskId, props.scopes, name === 'review' ? { command: 'review', verdict: 'pass' } : { command: 'integrate' }));
          }
          setState((s) => setPaletteOpen(s, false));
        } else if (name === 'retry' || name === 'pause') {
          const taskId = current.selectedTaskId ?? current.tasks[0]?.id;
          if (taskId && props.commands) {
            const run = name === 'retry' ? props.commands.retry(taskId) : props.commands.pause(taskId);
            void run.then(
              (result) => setState((s) => recordApprovalOutcome(s, result.ok ? null : (result.message ?? `${name} refused`))),
              (err: unknown) => setState((s) => recordApprovalOutcome(s, err instanceof Error ? err.message : `${name} refused`)),
            );
          }
          setState((s) => setPaletteOpen(s, false));
        } else if (name === 'setup') {
          // T09: Setup opens its own panel (the same live walk as
          // `tui --setup`, one line per step) instead of a one-line status
          // that left the previous view on screen.
          setState((s) => setPaletteOpen(s, false));
          openSetupPanel();
        } else if (name === 'settings') {
          // T09: Settings had no keyboard branch, so Enter only closed the palette.
          setState((s) => setPaletteOpen(s, false));
          openSettingsPanel();
        } else if (name === 'open-project') {
          // project-open-and-workspace-resume: browse local folders and open a repo.
          setState((s) => setOpenProjectOpen(setPaletteOpen(s, false), true));
          loadOpenProject(null);
        } else if (name === 'idea') {
          // ai-requirements-chat-and-spec-pipeline: chat with AI and draft a BRS/OpenSpec.
          setState((s) => setIdeaOpen(setPaletteOpen(s, false), true));
          loadIdeationSessions();
        } else if (name === 'switch-project') {
          // R-N11 (D-9): open the project picker (listed only when ≥2
          // projects are known); never a silent close.
          setState((s) => setProjectPickerOpen(setPaletteOpen(s, false), true));
        } else if (name === 'learn') {
          // learning-paths task 5.2 (R-P02ae): open the Learn overlay —
          // the palette sibling of the companions picker. The reading
          // loads on open (fetch effect); without a seam the overlay
          // keeps its honest unwired line, never a silent close.
          openLearn(current);
        } else if (name === 'companions') {
          // design-companions task 4.2 (R-P01k): open the companions
          // picker — catalogue rows with licence + probe status. The
          // rows were seeded on mount (see the companions effect);
          // without a seam the bundled catalogue rows (status
          // `unknown`) are seeded there, so this never silently no-ops.
          setState((s) => setCompanionsOpen(setPaletteOpen(s, false), true));
        } else if (name === 'recovery') {
          // Store recovery: read-only health and snapshots, loaded on open.
          setState((s) => setRecoveryOpen(setPaletteOpen(s, false), true));
          const recovery = props.recovery;
          if (recovery) {
            void recovery.getRecovery().then(
              (res) => setState((s) => (s.recoveryOpen ? setRecoveryContent(s, res.lines, res.message ?? null) : s)),
              () => setState((s) => (s.recoveryOpen ? setRecoveryContent(s, null, 'recovery unavailable — request failed') : s)),
            );
          } else {
            setState((s) => setRecoveryContent(s, null, 'recovery not wired — start devweft serve, then reopen'));
          }
        } else if (name === 'architect') {
          // Architect plan: read-only, loaded on open. An optional weight
          // token in the palette text (e.g. "architect heavy") selects the
          // task weight to plan for; otherwise it defaults to `standard`.
          const tokens = (current.paletteText ?? '').trim().split(/\s+/);
          const last = tokens[tokens.length - 1] ?? '';
          const weight = ['trivial', 'small', 'standard', 'heavy', 'critical'].includes(last) ? last : 'standard';
          archWeightRef.current = weight;
          setState((s) => setArchitectureOpen(setPaletteOpen(s, false), true));
          const architecture = props.architecture;
          if (architecture) {
            void architecture.getArchitecture(weight).then(
              (res) => setState((s) => (s.architectureOpen ? setArchitectureContent(s, res.lines, res.message ?? null) : s)),
              () => setState((s) => (s.architectureOpen ? setArchitectureContent(s, null, 'architect plan unavailable — request failed') : s)),
            );
          } else {
            setState((s) => setArchitectureContent(s, null, 'architect plan not wired — start devweft serve, then reopen'));
          }
        } else if (name === 'packs') {
          // R-Q05: open the packs storage overlay and load the data.
          setState((s) => setPacksOpen(setPaletteOpen(s, false), true));
          const packs = props.packs;
          if (packs) {
            void packs.getPacks().then(
              (res) => setState((s) => (s.packsOpen ? setPacksInput(s, res.input, res.message ?? null) : s)),
              () => setState((s) => (s.packsOpen ? setPacksInput(s, null, 'packs unavailable — request failed') : s)),
            );
          } else {
            setState((s) => setPacksInput(s, null, 'packs not wired — start devweft serve, then reopen'));
          }
        } else {
          setState((s) => setPaletteOpen(s, false));
        }
        return;
      }
      setState((s) => setPaletteText(s, s.paletteText + input));
      return;
    }
    // R-N08: request-changes note prompt (footer input, y/N after Enter).
    if (current.lifecycleNote !== null) {
      if (key.escape === true) {
        setState((s) => cancelLifecycleNote(s));
      } else if (key.return === true) {
        const { state: next } = submitLifecycleNote(current);
        setState(next);
      } else if (key.backspace === true || key.delete === true) {
        setState((s) => setLifecycleNoteText(s, [...(s.lifecycleNote?.text ?? '')].slice(0, -1).join('')));
      } else if (key.ctrl !== true && key.meta !== true && key.tab !== true && key.upArrow !== true && key.downArrow !== true) {
        setState((s) => setLifecycleNoteText(s, (s.lifecycleNote?.text ?? '') + input));
      }
      return;
    }
    // R-N08: lifecycle confirmation — y/Enter sends, Esc cancels out,
    // every other key is swallowed (mirrors the approval confirmation).
    if (current.lifecycleConfirm !== null) {
      const armed = current.lifecycleConfirm;
      if (key.escape === true) {
        setState((s) => cancelLifecycle(s));
      } else if (input === 'y' || key.return === true) {
        const commands = props.commands;
        const send = (async (): Promise<{ ok: boolean; message?: string }> => {
          switch (armed.action) {
            case 'cancel': return commands?.cancel ? commands.cancel(armed.taskId) : { ok: false, message: 'cancel command is not wired' };
            case 'hold': return commands?.hold ? commands.hold(armed.taskId) : { ok: false, message: 'hold command is not wired' };
            case 'release-hold': return commands?.releaseHold ? commands.releaseHold(armed.taskId) : { ok: false, message: 'release-hold command is not wired' };
            case 'pause': return commands?.pause ? commands.pause(armed.taskId) : { ok: false, message: 'pause command is not wired' };
            case 'resume': return commands?.resume ? commands.resume(armed.taskId) : { ok: false, message: 'resume command is not wired' };
            case 'retry': return commands?.retry ? commands.retry(armed.taskId) : { ok: false, message: 'retry command is not wired' };
            case 'request-changes': return commands?.requestChanges ? commands.requestChanges(armed.taskId, armed.note ?? '') : { ok: false, message: 'request-changes command is not wired' };
            case 'mark-ready': return commands?.markReady ? commands.markReady(armed.taskId) : { ok: false, message: 'mark-ready command is not wired' };
            case 'hold-draft': return commands?.holdDraft ? commands.holdDraft(armed.taskId) : { ok: false, message: 'hold-draft command is not wired' };
            case 'edit': return commands?.edit ? commands.edit(armed.taskId) : { ok: false, message: 'edit command is not wired' };
            case 'delete': return commands?.delete ? commands.delete(armed.taskId) : { ok: false, message: 'delete command is not wired' };
            default: return { ok: false, message: 'lifecycle command is not wired' };
          }
        })();
        void send.then(
          (result) => setState((s) => recordLifecycleOutcome(s, result.ok ? null : (result.message ?? 'lifecycle command refused'))),
          (err: unknown) => setState((s) => recordLifecycleOutcome(s, err instanceof Error ? err.message : 'lifecycle command refused')),
        );
      }
      return;
    }
    if (current.steering !== null) {
      if (key.escape === true) {
        setState((s) => cancelSteer(s));
      } else if (key.return === true) {
        const { state: next, send } = submitSteer(current);
        setState(next);
        const conversation = props.conversation;
        if (send && conversation) {
          void conversation.sendNote(send.taskId, send.text).then(
            (r) => setState((s) => recordApprovalOutcome(s, r.ok ? STEER_QUEUED : (r.message ?? 'note refused'))),
            (err: unknown) => setState((s) => recordApprovalOutcome(s, err instanceof Error ? err.message : 'note refused')),
          );
        }
      } else if (key.backspace === true || key.delete === true) {
        setState((s) => setSteerText(s, [...(s.steering?.text ?? '')].slice(0, -1).join('')));
      } else if (key.ctrl !== true && key.meta !== true && key.tab !== true && key.upArrow !== true && key.downArrow !== true) {
        setState((s) => setSteerText(s, (s.steering?.text ?? '') + input));
      }
      return;
    }
    if (current.filtering) {
      if (key.escape === true) {
        setState((s) => setFiltering(setFilterText(s, ''), false));
        return;
      }
      if (key.return === true) {
        setState((s) => setFiltering(s, false));
        return;
      }
      setState((s) => setFilterText(s, s.filterText + input));
      return;
    }
    if (current.searchOpen) {
      // Global search (4.3): typing extends the query (debounced server
      // fetch below), arrows move the highlight, Enter routes the pick.
      if (key.escape === true) {
        setState((s) => setSearchOpen(s, false));
        return;
      }
      if (key.upArrow === true) {
        setState((s) => moveSearchSelection(s, -1));
        return;
      }
      if (key.downArrow === true) {
        setState((s) => moveSearchSelection(s, 1));
        return;
      }
      if (key.return === true) {
        const pick = searchSelection(current);
        setState((s) => setSearchOpen(s, false));
        if (pick !== null) {
          if (pick.kind === 'tasks') {
            setState((s) => openDetail(s, pick.row.id));
          } else if (pick.kind === 'specs') {
            setState((s) => setActiveView(s, 'tasks'));
          } else if (pick.kind === 'agents') {
            setState((s) => setActiveView(s, 'agents'));
          } else if (pick.kind === 'providers') {
            setState((s) => setActiveView(s, 'providers'));
          }
          // files: choosing copies nothing in the TUI — the path stays on
          // screen as inert text (the Web opens its Files view instead).
        }
        return;
      }
      if (key.ctrl !== true && key.meta !== true && key.tab !== true) {
        setState((s) => setSearchText(s, s.searchText + input));
      }
      return;
    }
    // Focus Chat Mode
    if (current.chatMode) {
      if (key.escape === true || (key.ctrl === true && input === 'c')) {
        setState((s) => cancelChat(s));
      } else if (key.return === true) {
        const { state: next, send } = submitChat(current);
        setState(next);
        const conversation = props.conversation;
        if (send && conversation) {
          void conversation.sendNote(send.taskId, send.text).then(
            (r) => setState((s) => recordApprovalOutcome(s, r.ok ? STEER_QUEUED : (r.message ?? 'note refused'))),
            (err: unknown) => setState((s) => recordApprovalOutcome(s, err instanceof Error ? err.message : 'note refused')),
          );
        }
      } else if (key.backspace === true || key.delete === true) {
        setState((s) => setChatInput(s, [...s.chatInput].slice(0, -1).join('')));
      } else if (key.upArrow === true || input === 'k') {
        setState((s) => scrollChat(s, -1));
      } else if (key.downArrow === true || input === 'j') {
        setState((s) => scrollChat(s, 1));
      } else if (key.ctrl !== true && key.meta !== true && key.tab !== true) {
        setState((s) => setChatInput(s, s.chatInput + input));
      }
      return;
    }
    // Focus Chat Mode: 'c' key opens chat for the focused/selected task
    // First 'c': focus the task's session (enter-focus behavior if not already focused)
    // Second 'c' (when already focused): open Focus Chat Mode for that task
    if (input === 'c' && !current.paletteOpen && !current.filtering && !current.helpOpen && !current.detailOpen && !current.searching && !current.searchOpen) {
      if (current.focusedTaskId !== null) {
        // Already focused: open Focus Chat Mode for the focused task
        setState((s) => beginChat(s, current.focusedTaskId as string));
      } else {
        // Not focused: focus the selected task first
        setState((s) => enterFocus(s));
      }
      return;
    }
    // Architect plan: `w` cycles the task weight and refetches the plan.
    if (current.architectureOpen && (input === 'w' || input === 'W')) {
      const weights = ['trivial', 'small', 'standard', 'heavy', 'critical'];
      const cur = archWeightRef.current;
      const idx = weights.indexOf(cur);
      const next = weights[(idx + 1) % weights.length] ?? 'standard';
      archWeightRef.current = next;
      const architecture = props.architecture;
      if (architecture) {
        void architecture.getArchitecture(next).then(
          (res) => setState((s) => (s.architectureOpen ? setArchitectureContent(s, res.lines, res.message ?? null) : s)),
          () => setState((s) => (s.architectureOpen ? setArchitectureContent(s, null, 'architect plan unavailable — request failed') : s)),
        );
      }
      return;
    }
    const action = tuiActionForKey(input, key, current.focus, current.confirming !== null, {
      paletteOpen: current.paletteOpen,
      filtering: current.filtering,
      helpOpen: current.helpOpen,
      detailOpen: current.detailOpen,
      treeOverlayOpen: current.treeOverlayOpen,
      view: current.view,
      selectedStatus: selectedTask(current)?.status,
      selectedBlockedReason: selectedTask(current)?.blockedReason,
      // r arms a review when any task awaits review (navigation mode, §08).
      reviewEligible: current.tasks.some((t) => t.status === 'awaiting-review'),
      confirmingReview: current.confirming !== null && current.confirming.command === 'review',
      projectPickerOpen: current.projectPickerOpen,
      companionsOpen: current.companionsOpen,
      learnMissionOpen: current.learnMissionOpen,
      packsOpen: current.packsOpen,
      recoveryOpen: current.recoveryOpen,
      architectureOpen: current.architectureOpen,
      openProjectOpen: current.openProjectOpen,
      ideaOpen: current.ideaOpen,
      searchOpen: current.searchOpen,
      searching: current.searching,
      newTaskOpen: current.newTaskOpen,
      mcCols: Math.max(1, columns | 0),
      taskFocused: current.focusedTaskId !== null,
      historyFocused: current.historyFocus !== null,
      infoPanelOpen: current.infoPanel !== null,
      // CORRECTION 1 item 7: resolve against the LIVE terminal size, not
      // the stored snapshot (which lags a resize by one effect tick).
      layout: layoutForCols(columns),
      mcFocus: current.mcFocus,
    });
    switch (action.type) {
      case 'quit':
        quit();
        break;
      case 'focus':
        setState((s) => focusPane(s, action.pane));
        break;
      case 'tab-jump':
        setState((s) => focusMcPane(s, action.pane));
        break;
      case 'view-switch':
        setState((s) => {
          const next = setActiveView(s, action.view);
          if (action.view === 'review') {
            const taskId = next.selectedTaskId ?? next.tasks.find((t) => t.status === 'awaiting-review')?.id ?? next.tasks[0]?.id;
            const commands = props.commands;
            if (taskId && commands?.getDiff) {
              void (async () => {
                const diff = await commands.getDiff!(taskId).catch(() => null);
                if (diff) setState((cur) => setReviewDiff(cur, { taskId, files: diff.files }));
              })();
            }
          }
          return next;
        });
        break;
      case 'tree-toggle':
        // tui-mission-control-v2 (D2): `T` toggles the tree overlay below
        // 100; at ≥120 it is the right-pane toggle (`right-pane-toggle`).
        if (columns >= 120 && !current.treeOverlayOpen) {
          setState((s) => recordApprovalOutcome(s, TREE_OVERLAY_WIDE_HINT));
        } else {
          setState((s) => toggleTreeOverlay(s));
        }
        break;
      case 'right-pane-toggle':
        // tui-mission-control-v2 (D2/Q2): 120–159 shows/hides the right pane.
        setState((s) => toggleRightPane(s));
        break;
      case 'search-open':
        setState((s) => setSearching(s, action.open));
        break;
      case 'search-set':
        setState((s) => setSearchText(s, action.text));
        break;
      case 'new-task-open':
        newTaskMode.current = null;
        setState((s) => setNewTaskOpen(s, true));
        break;
      case 'new-task-close':
        setState((s) => setNewTaskOpen(s, false));
        break;
      case 'enter-focus': {
        // Single Enter rule (D6): first Enter focuses the task's session;
        // Enter again on the focused task opens the steer composer.
        if (current.focusedTaskId !== null) {
          if (props.conversation) setState((s) => beginSteer(s));
        } else {
          setState((s) => enterFocus(s));
        }
        break;
      }
      case 'step-back':
        setState((s) => stepBack(s));
        break;
      case 'history-move':
        // D5: walk worker-history segments; the renderer's clock drives
        // the window, so focus lands on real segments only.
        setState((s) => moveHistoryFocus(s, props.now ? props.now() : Date.now(), action.delta));
        break;
      case 'history-drill':
        // D5: Enter focuses the segment if none is focused; with a focus
        // the centre pane already lists its source events (model render).
        if (current.historyFocus === null) {
          setState((s) => moveHistoryFocus(s, props.now ? props.now() : Date.now(), 1));
        }
        break;
      case 'history-table-toggle':
        setState((s) => setHistoryTableOpen(s, !s.historyTableOpen));
        break;
      case 'files-move':
        // R-U04b Files view: walk the file list (bounded in the model).
        setState((s) => moveFilesSelection(s, action.delta));
        break;
      case 'files-preview': {
        // R-U04b Files view: preview the selected file through the seam;
        // the server's redacted/binary/secret reading renders verbatim.
        const files = props.files;
        const row = current.files?.[current.filesIndex];
        const previewProject = current.projectId ?? selectedTask(current)?.projectId ?? null;
        if (files && previewProject !== null && row !== undefined) {
          void files.previewFile(previewProject, row.path).then(
            (reading) => {
              if ('notice' in reading) setState((s) => setFilePreview(s, row.path, null, reading.notice));
              else setState((s) => setFilePreview(s, row.path, reading.preview));
            },
            () => setState((s) => setFilePreview(s, row.path, null, 'preview unavailable')),
          );
        }
        break;
      }
      case 'files-open': {
        // R-U04b Files view: open the selected file in the editor
        // (POST files/open); a refusal (422 editor-unavailable) surfaces.
        const files = props.files;
        const row = current.files?.[current.filesIndex];
        const openProject = current.projectId ?? selectedTask(current)?.projectId ?? null;
        if (files && openProject !== null && row !== undefined) {
          void files.openFile(openProject, row.path).then(
            (result) => setState((s) => recordApprovalOutcome(s, result.ok ? null : (result.message ?? 'open refused'))),
            () => setState((s) => recordApprovalOutcome(s, 'open refused')),
          );
        }
        break;
      }
      case 'review-diff-nav':
        // R-N11 (D-1): Review-view `n`/`p`/`]`/`[` — the existing
        // selector the audit found dead; never steer/pause here.
        setState((s) => reviewDiffNav(s, action.nav));
        break;
      case 'help-close':
        setState((s) => setHelpOpen(s, false));
        break;
      case 'confirm-hint':
        setState((s) => recordApprovalOutcome(s, 'finish or cancel the confirmation first'));
        break;
      case 'project-pick-open':
        setState((s) => setProjectPickerOpen(s, true));
        break;
      case 'project-pick-move':
        setState((s) => moveProjectPicker(s, action.delta));
        break;
      case 'project-pick-choose': {
        const target = projectPickerSelection(current);
        setState((s) => chooseProjectPicker(s));
        if (target !== null && target !== current.projectId) refreshProject.current(target);
        break;
      }
      case 'project-pick-cancel':
        setState((s) => cancelProjectPicker(s));
        break;
      case 'companion-pick-open':
        setState((s) => setCompanionsOpen(s, true));
        break;
      case 'companion-pick-move':
        setState((s) => moveCompanionsPicker(s, action.delta));
        break;
      case 'companion-pick-choose': {
        const row = companionsSelection(current);
        setState((s) => {
          const closed = cancelCompanionsPicker(s);
          return row === null
            ? closed
            : recordApprovalOutcome(closed, `${row.name} — ${row.builtIn ? 'built-in' : row.status === 'found' ? 'found' : row.status === 'not-found' ? 'not found' : 'unknown'} · ${row.label !== '' ? row.label : row.licence}${row.isDefault ? ' (default)' : ''}`);
        });
        break;
      }
      case 'companion-pick-cancel':
        setState((s) => cancelCompanionsPicker(s));
        break;
      case 'packs-cancel':
        setState((s) => cancelPacks(s));
        break;
      case 'recovery-cancel':
        setState((s) => cancelRecovery(s));
        break;
      case 'info-panel-close':
        setState((s) => closeInfoPanel(s));
        break;
      case 'architecture-cancel':
        setState((s) => cancelArchitecture(s));
        break;
      case 'open-project-cancel':
        setState((s) => cancelOpenProject(s));
        break;
      case 'idea-cancel':
        setState((s) => cancelIdea(s));
        break;
      case 'packs-profile-move':
        setState((s) => movePacksProfile(s, (action as { delta: number }).delta));
        break;
      case 'packs-profile-apply': {
        const profiles = current.packsInput?.profileStorage?.profiles ?? [];
        const selected = profiles[current.packsProfileIndex];
        const packs = props.packs;
        if (selected === undefined) {
          setState((prev) => ({ ...prev, packsMessage: 'no profile selected' }));
          break;
        }
        if (packs?.applyProfile) {
          void packs.applyProfile(selected.id).then(
            () => {
              if (packs.getPacks) {
                void packs.getPacks().then(
                  (res) => setState((prev) => (prev.packsOpen ? setPacksInput(prev, res.input, res.message ?? `applied profile ${selected.id}`) : prev)),
                  () => setState((prev) => (prev.packsOpen ? setPacksInput(prev, null, 'packs unavailable — request failed') : prev)),
                );
              } else {
                setState((prev) => (prev.packsOpen ? { ...prev, packsMessage: `applied profile ${selected.id}` } : prev));
              }
            },
            () => setState((prev) => (prev.packsOpen ? setPacksInput(prev, null, 'profile apply failed') : prev)),
          );
        } else {
          setState((prev) => ({ ...prev, packsMessage: 'profile apply not wired — start devweft serve' }));
        }
        break;
      }
      case 'learn-mission-open':
        setState((s) => setLearnMissionOpen(s, true));
        loadLearnPaths();
        loadLearnMissions();
        break;
      case 'learn-mission-focus':
        setState((s) => toggleLearnMissionFocus(s));
        break;
      case 'learn-mission-move':
        setState((s) => (s.learnMissionFocus === 'paths' ? moveLearnPathsSelection(s, action.delta) : moveLearnMissionSelection(s, action.delta)));
        break;
      case 'learn-mission-choose': {
        if (current.learnMissionFocus === 'paths') {
          const path = learnPathSelection(current);
          const learn = props.learn;
          if (path === null) break;
          if (!learn || !learn.setGoal) {
            setState((s) => setLearnPathsFailure(s, 'goal selection unavailable — no learning-path seam wired (start devweft serve, then reopen Learn)'));
            break;
          }
          void learn.setGoal(path.pathId).then(
            (result) => {
              if (result.ok) setState((s) => setLearnPathsGoal(s, result.goal));
              else setState((s) => setLearnPathsFailure(s, result.message));
            },
            () => setState((s) => setLearnPathsFailure(s, 'goal not saved — request failed')),
          );
          break;
        }
        // Model path parity with the renderer's own Enter handler:
        // enrol when not enrolled, else the first verb for the state.
        const learn = props.learn;
        const projectId = current.projectId ?? selectedTask(current)?.projectId;
        const reading = current.learnMissionReading;
        if (!learn || !projectId) break;
        if (reading?.kind === 'not-enrolled') {
          void learn.enrol(projectId, current.learnMissionId).then(
            (result) => {
              if (result.ok && result.reading) setState((s) => setLearnMissionReading(s, result.reading ?? null));
              else setState((s) => setLearnMissionFailure(s, result.message ?? 'enrol refused'));
            },
            () => setState((s) => setLearnMissionFailure(s, 'enrol refused — request failed')),
          );
        } else if (reading?.kind === 'enrolled') {
          readLearnChapter(current);
        }
        break;
      }
      case 'learn-mission-verb':
        runLearnVerb(current, action.key);
        break;
      case 'learn-mission-cancel':
        setState((s) => cancelLearnMission(s));
        break;
      case 'tree-group':
        setState((s) => setTreeOpen(s, action.group, !action.collapsed));
        break;
      case 'review-open':
        setState((s) => setActiveView(s, 'review'));
        break;
      case 'review-request': {
        // m12-review-workflow: a review verdict is a supported local
        // command sent only after the shared two-step confirmation.
        const taskId = current.selectedTaskId ?? current.tasks[0]?.id;
        if (taskId) setState((s) => beginConfirmation(s, taskId, props.scopes, { command: 'review', verdict: 'pass' }));
        break;
      }
      case 'integrate-request': {
        const taskId = current.selectedTaskId ?? current.tasks[0]?.id;
        if (taskId) setState((s) => beginConfirmation(s, taskId, props.scopes, { command: 'integrate' }));
        break;
      }
      case 'retry-request':
      case 'pause-request': {
        const taskId = current.selectedTaskId ?? current.tasks[0]?.id;
        const commands = props.commands;
        if (taskId && commands) {
          const label = action.type === 'retry-request' ? 'retry' : 'pause';
          const run = action.type === 'retry-request' ? commands.retry(taskId) : commands.pause(taskId);
          void run.then(
            (result) => setState((s) => recordApprovalOutcome(s, result.ok ? null : (result.message ?? `${label} refused`))),
            (err: unknown) => setState((s) => recordApprovalOutcome(s, err instanceof Error ? err.message : `${label} refused`)),
          );
        }
        break;
      }
      case 'lifecycle-request': {
        // R-N08: arm the y/N confirmation; nothing is sent until `y`.
        const taskId = current.selectedTaskId ?? current.tasks[0]?.id;
        if (taskId) setState((s) => beginLifecycle(s, taskId, action.action as TuiLifecycleActionName, props.scopes));
        break;
      }
      case 'lifecycle-note-request': {
        const taskId = current.selectedTaskId ?? current.tasks[0]?.id;
        if (taskId) setState((s) => beginLifecycleNote(s, taskId, props.scopes));
        break;
      }
      case 'steer-request':
        if (props.conversation) setState((s) => beginSteer(s));
        break;
      case 'scroll':
        setState((s) => scrollBy(s, action.delta));
        break;
      case 'refresh':
        refreshTasks.current();
        break;
      case 'palette':
        setState((s) => setPaletteOpen(s, action.open));
        break;
      case 'palette-action': {
        const intent = paletteActionToIntent(action.name);
        if (action.name === 'approve') {
          const task = current.tasks.find((t) => t.id === current.selectedTaskId) ?? current.tasks[0];
          if (task) setState((s) => beginApproval(s, task.id, props.scopes));
        } else if (action.name === 'review' || action.name === 'integrate') {
          const task = current.tasks.find((t) => t.id === current.selectedTaskId) ?? current.tasks[0];
          if (task) setState((s) => beginConfirmation(s, task.id, props.scopes, action.name === 'review' ? { command: 'review', verdict: 'pass' } : { command: 'integrate' }));
        } else if (action.name === 'quit') {
          quit();
        } else if (action.name === 'filter') {
          setState((s) => setFiltering(s, true));
        } else if (action.name === 'setup') {
          openSetupPanel();
        } else if (action.name === 'settings') {
          openSettingsPanel();
        } else if (action.name === 'search') {
          setState((s) => setSearching(s, true));
        } else if (action.name === 'learn') {
          // learning-paths task 5.2 (R-P02ae): palette-action path —
          // open the Learn overlay and load the reading for the
          // current project (never a silent close).
          openLearn(current);
        } else if (action.name === 'companions') {
          // design-companions task 4.2 (R-P01k): palette-action path —
          // open the picker (rows seeded on mount; never a silent close).
          setState((s) => setCompanionsOpen(s, true));
        } else if (action.name === 'packs') {
          setState((s) => setPacksOpen(s, true));
          const packs = props.packs;
          if (packs) {
            void packs.getPacks().then(
              (res) => setState((s) => (s.packsOpen ? setPacksInput(s, res.input, res.message ?? null) : s)),
              () => setState((s) => (s.packsOpen ? setPacksInput(s, null, 'packs unavailable — request failed') : s)),
            );
          } else {
            setState((s) => setPacksInput(s, null, 'packs not wired — start devweft serve, then reopen'));
          }
        } else if (action.name === 'recovery') {
          setState((s) => setRecoveryOpen(s, true));
          const recovery = props.recovery;
          if (recovery) {
            void recovery.getRecovery().then(
              (res) => setState((s) => (s.recoveryOpen ? setRecoveryContent(s, res.lines, res.message ?? null) : s)),
              () => setState((s) => (s.recoveryOpen ? setRecoveryContent(s, null, 'recovery unavailable — request failed') : s)),
            );
          } else {
            setState((s) => setRecoveryContent(s, null, 'recovery not wired — start devweft serve, then reopen'));
          }
        } else if (action.name === 'architect') {
          const tokens = (current.paletteText ?? '').trim().split(/\s+/);
          const last = tokens[tokens.length - 1] ?? '';
          const weight = ['trivial', 'small', 'standard', 'heavy', 'critical'].includes(last) ? last : 'standard';
          setState((s) => setArchitectureOpen(s, true));
          const architecture = props.architecture;
          if (architecture) {
            void architecture.getArchitecture(weight).then(
              (res) => setState((s) => (s.architectureOpen ? setArchitectureContent(s, res.lines, res.message ?? null) : s)),
              () => setState((s) => (s.architectureOpen ? setArchitectureContent(s, null, 'architect plan unavailable — request failed') : s)),
            );
          } else {
            setState((s) => setArchitectureContent(s, null, 'architect plan not wired — start devweft serve, then reopen'));
          }
        } else if (intent.kind === 'mutating') {
          setState((s) => setPaletteOpen(s, false));
        }
        break;
      }
      case 'palette-query':
        setState((s) => setPaletteText(s, s.paletteText + action.text));
        break;
      case 'filter-open':
        setState((s) => setFiltering(s, action.open));
        break;
      case 'filter-set':
        setState((s) => setFilterText(s, action.text));
        break;
      case 'search-choose': {
        // `index -1` = the highlighted row (set by the keymapper); the
        // app's search branch normally handles Enter first.
        const pick = searchSelection(current);
        setState((s) => setSearchOpen(s, false));
        if (pick !== null && pick.kind === 'tasks') setState((s) => openDetail(s, pick.row.id));
        break;
      }
      case 'page-turn': {
        // Server paging (5.1/5.2): turn the tasks page and fetch the
        // slice; the server total is recorded for the page indicator.
        const next = turnTasksPage(current, action.delta);
        setState(() => next);
        if (next.tasksPage !== current.tasksPage && props.project && props.tasks.listTasksPage) {
          const pageArg = { limit: next.tasksPageSize, offset: next.tasksPage * next.tasksPageSize };
          void props.tasks.listTasksPage(props.project, pageArg).then(
            (page) => setState((s) => setTasksTotal(setTasks(s, page.rows), page.total)),
            () => { /* a failed page turn leaves the pane as-is */ },
          );
        }
        break;
      }
      case 'detail-open':
        setState((s) => openDetail(s, action.taskId));
        break;
      case 'detail-close':
        setState((s) => closeDetail(s));
        break;
      case 'help-open':
        setState((s) => setHelpOpen(s, action.open));
        break;
      case 'theme-cycle':
        setState((s) => cycleTheme(s));
        break;
      case 'focus-toggle':
        setState((s) => toggleFocusMode(s));
        break;
      case 'tab-cycle':
        // At 100–119/<100 Tab cycles the single-pane switcher (D2).
        if (columns < 120) setState((s) => cycleActivePane(s));
        break;
      case 'select': {
        // Below 100 Enter opens detail full-screen (tui spec, narrow
        // scenario): the select action carries the same meaning as
        // enterFocus there, so route through it.
        const taskId = current.selectedTaskId ?? current.tasks[0]?.id;
        if (taskId) setState((s) => (columns < 100 ? enterFocus(s) : openDetail(s, taskId)));
        break;
      }
      case 'select-move':
        setState((s) => moveTaskSelection(s, action.delta));
        break;
      case 'approve-request': {
        const task = current.tasks.find((t) => t.id === current.selectedTaskId) ?? current.tasks[0];
        if (task) setState((s) => beginApproval(s, task.id, props.scopes));
        break;
      }
      case 'approve-confirm': {
        const item = current.confirming;
        if (!item) break;
        // Dispatch once on the confirmed command kind (m12-review-workflow):
        // pass/review/integrate use the supported local `commands`
        // endpoint; the approver seam is reached only for an approval.
        const send = item.command === 'pass'
          ? props.approver.approve(item)
          : item.command === 'review'
            ? props.commands?.review(item.taskId, item.verdict ?? 'pass') ?? Promise.resolve({ ok: false as const, message: 'review command is not wired' })
            : props.commands?.integrate?.(item.taskId) ?? Promise.resolve({ ok: false as const, message: 'integrate command is not wired' });
        void send.then(
          (result) => setState((s) => recordApprovalOutcome(s, result.ok ? null : (result.message ?? 'approval refused'))),
          (err: unknown) => setState((s) => recordApprovalOutcome(s, err instanceof Error ? err.message : 'approval refused')),
        );
        break;
      }
      case 'approve-cancel':
        setState((s) => cancelApproval(s));
        break;
      case 'verdict-pass':
        // m12-review-workflow: p/f select the review verdict inside the
        // shared two-step confirmation; nothing is sent until y confirms.
        setState((s) => setConfirmationVerdict(s, 'pass'));
        break;
      case 'verdict-fail':
        setState((s) => setConfirmationVerdict(s, 'fail'));
        break;
      case 'none':
        // R-N11 (D-2): overlay closes are explicit model actions now
        // (`help-close`/`detail-close`); nothing is guessed here.
        break;
    }
    // Selection movement (tui-board-selection-keys): the model maps
    // board-focused ↑/k ↓/j to `select-move` and scrollable-pane keys to
    // `scroll`; no renderer-side key mapping remains to drift.
  });

  const toneProps = TUI_THEME_PROPS(state.theme, state.noColor);
  const cols = Math.max(1, columns | 0);
  const frame = frameRows(state, cols, rows, now);
  paintedFrame.current = JSON.stringify(frame);
  frameInputs.current = { cols, rows };
  const palette = TUI_PALETTE[state.theme];

  // Paint the model's exact frame verbatim (one `<Text>` per segment;
  // the model guarantees every row fits `cols` and the frame fits `rows`).
  // Ink/Yoga measures a childless `<Box>` as height 0, so an empty model row
  // must still contain one blank `<Text>` or every row below it (including
  // the footer) floats up and the frame no longer fills the terminal.
  const noColor = state.noColor;
  const lines: Array<React.ReactElement> = frame.map((row, rowIdx) => {
    const spans = row.segs.map((seg: TuiSeg, segIdx: number) => {
      const props: Record<string, unknown> = { key: `${rowIdx}-${segIdx}`, wrap: 'truncate-end' };
      if (seg.bold === true) props['bold'] = true;
      if (seg.underline === true && !noColor) props['underline'] = true;
      if (!noColor) {
        props['color'] = palette[seg.tone];
        // Round 2 item 3: raised field behind the active tab (mockup
        // `.tab.on`); `surface` tone is the raised hex in the dark palette.
        if (seg.bg !== undefined) props['backgroundColor'] = seg.bg === 'surface' ? palette.surface : '#18243B';
      }
      return React.createElement(Text, props, seg.text);
    });
    if (spans.length === 0) spans.push(React.createElement(Text, { key: `${rowIdx}-blank`, wrap: 'truncate-end' }, ' '));
    return React.createElement(Box, { key: `frame-${rowIdx}`, flexDirection: 'row' }, ...spans);
  });

  return React.createElement(Box, { flexDirection: 'column', ...toneProps }, ...lines);
}

/** Mount the TUI on the given streams (defaults: process stdio). */
export function renderTui(props: TuiAppProps, options?: {
  stdout?: import('node:stream').Writable | undefined;
  stdin?: import('node:stream').Readable | undefined;
  stderr?: import('node:stream').Writable | undefined;
  incrementalRendering?: boolean | undefined;
}): Instance {
  return render(React.createElement(TuiApp, props), {
    ...(options?.stdout ? { stdout: options.stdout } : {}),
    ...(options?.stdin ? { stdin: options.stdin } : {}),
    ...(options?.stderr ? { stderr: options.stderr } : {}),
    patchConsole: false,
    alternateScreen: true,
    // The header clock changes once per second. Without incremental mode Ink
    // repaints the whole frame (about 15 KB at 140x40) for that one line,
    // forever, which also costs bandwidth over ssh. Opt-in: the output is then
    // a diff, not a full frame.
    ...(options?.incrementalRendering ? { incrementalRendering: true } : {}),
  });
}
