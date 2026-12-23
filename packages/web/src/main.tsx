// DevWeft web UI (M5-01 + M5-02 + M8-03, ADR-019; premium foundation
// M9-01 + correction 1, ADR-041): React 19 SPA served same-origin
// behind admission. Shell: sidebar/bottom-bar navigation, topbar
// with a project dropdown switcher, connection pill and theme
// toggle, Ctrl/Cmd-K command palette, toasts and skeleton loaders.
// Views: dashboard, tasks (table + detail sheet), live logs,
// approvals (with diff summary), skills, plugins, about (licences),
// providers, roles, recipes, vault, settings and setup — every shell
// section is live; there is no placeholder path (M12 #104). All
// untrusted content renders as text; Markdown is the single
// escaped-rendering exception, and Mermaid diagrams render lazily as
// sanitised SVG (R-N16) with the inert source view as fallback. Strict CSP unchanged: no inline
// script/style (motion animates transform and opacity only), cookie
// bootstrap unchanged, SSE retained.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { motion, useReducedMotion } from 'motion/react';
import {
  applyRecipe,
  getDiscoveryModels,
  getLicences,
  getPlugin,
  getRecipe,
  getRoles,
  getRolesPreview,
  getTask,
  getTaskDiff,
  getOverlayEntries,
  importRecipe,
  listPlugins,
  listRecipes,
  listReviewSkills,
  listTasks,
  planRecipe,
  postPluginCommand,
  postTaskCommand,
  postSkillDecision,
  putRoles,
  sessionScopes,
  type LicenceEntryView,
  type PluginDetailView,
  type PluginIntakeView,
  type SkillIntakeView,
  type StoredEventView,
  type TaskCommandBody,
  type TaskSummary,
} from './api.ts';
import {
  addToChain,
  candidateModels,
  cloneRolesConfig,
  isDirty,
  moveChainEntry,
  removeFromChain,
  reorderChainEntry,
  rolesGuardNeeded,
  rolesSaveBody,
  saveRefusalMessage,
  setRoleEnabled,
  setRoleRules,
  type RoleId,
  type RoleModelCandidate,
  type RolesConfig,
  type RolesPreview,
} from './roles.ts';
import { RolesView } from './roles-view.ts';
import {
  canApply,
  createApplyFlight,
  createSelectionToken,
  importRecipeObject,
  parseRecipeImport,
  recipeApplyBody,
  recipeRequiresLabel,
  type RecipeImportParse,
  type RecipePlan,
} from './recipes.ts';
import { RecipesView } from './recipes-view.ts';
import { pluginCommandBody, sendPluginDecisionOnce, type PluginCommand } from './plugins.ts';
import { PluginsView } from './plugins-view.ts';
import {
  getCatalogueStatus,
  listModelVerdicts,
  listSkillIntakes,
  listCatalogueModels,
  listOverlayRowsCatalogue,
  listSkillPaths,
  listSkillRegistry,
  postOverlayEntry,
  postSkillRegistryCommand,
  refreshCatalogue,
  searchGlobal,
  searchKnowledge,
} from './api.ts';
import {
  buildKnowledgeSearchPath,
  classifyKnowledgeOutcome,
  moveSelection,
  type KnowledgeOutcome,
} from './knowledge-search.ts';
import { KnowledgeSearchView } from './knowledge-search-view.ts';
import { DesignCompanionsView } from './companions-view.ts';
import { LearnView, MissionView } from './learn-view.ts';
import { PackStoragePanel } from './packs-panel.tsx';
import { RecoveryPanel } from './recovery-panel.tsx';
import { ArchitecturePanel } from './architecture-panel.tsx';
import { LearningPathsPanel } from './learning-paths-panel.tsx';
import {
  FLAGSHIP_MISSION,
  classifyMissionOutcome,
  type MissionChapterAction,
  type MissionOutcome,
  type MissionVerifyOutcomeView,
} from './learn-mission.ts';
import {
  enrolMission,
  getMissionProgress,
  missionVerifyOutcome,
  postMissionChapterAction,
  resetMission,
} from './api.ts';
import {
  getCompanionDetection,
  getCompanionGuidance,
  listDesignCompanions,
  type CompanionCatalogueRow,
  type CompanionDetectionView,
  type CompanionGuidanceView,
} from './api.ts';
import {
  registryCommandBody,
  sendRegistryCommandOnce,
  type RegistryEntryView,
  type SkillPathView,
} from './skill-registry.ts';
import { SkillRegistrySection, type RegistryConfirm } from './skill-registry-view.ts';
import { canDecidePlugins } from './plugin-scope.ts';
import {
  catalogueRows,
  filterCatalogueRows,
  overlayEntryBody,
  validateOverlayForm,
  withOverlayAccess,
  withVerdicts,
  type ModelVerdictView,
  type CatalogueFilter,
  type OverlayFormInput,
  type OverlayFormIssues,
} from './models-catalogue.ts';
import { ModelsView } from './models-view.ts';
import { classifyDiff, diffSummary } from './diff.ts';
import { type FailureState } from './failure.ts';
import { nextScrollTopAfterAppend, visibleRange } from './logwindow.ts';
import { logLine } from './log-line.ts';
import { MarkdownWithDiagrams } from './markdown-view.ts';
import { canApprove } from './scope.ts';
import { captureReturnFocus, deferredRestoreReturnFocus } from './focus-return.ts';
import { AppShell, SkeletonRows, ToastStack, useTheme, useToasts, type ConnectionState } from './shell.tsx';
import { CommandPalette } from './palette-view.tsx';
import { DashboardView } from './dashboard-view.tsx';
import { IdeationPanel } from './ideation-panel.tsx';
import { AgentsPage, ProjectsPage } from './projects-agents-pages.tsx';
import { SettingsView } from './settings-view.tsx';
import { SecurityView } from './security-view.tsx';
import { DeviceView } from './device-view.tsx';
import { LocalModelsView } from './local-models-view.tsx';
import { VaultContainer } from './vault-view.ts';
import { ApprovalsTable, type ReviewConfirmation } from './approvals-view.ts';
import { TasksView as TasksTable } from './tasks-view.ts';
import { TaskSheetContainer } from './tasks-sheet.tsx';
import { NewTaskDialogContainer } from './task-dialog.tsx';
import { NewTaskButton } from './task-dialog-view.ts';
import type { LifecycleActionName, StateFilter, TaskAction } from './tasks-model.ts';
import { loadTasks, nextFollowUpId, normalizeStateFilter, taskActions, taskTitle, tasksEmptyCopy } from './tasks-model.ts';
import { type SectionId } from './sections.ts';
import { getDiscovery } from './api.ts';
import { firstRunBannerVisible, type DiscoveryReport, type SetupStepId } from './setup-model.ts';
import { SetupWizard } from './setup-wizard.tsx';
import { ProvidersHub } from './providers-hub.tsx';
import { AccountsHub } from './accounts-hub.tsx';
import { initialTheme } from './theme.ts';
import { readStoredProject, rememberProject } from './projects.ts';
import { EmptyStateView, Field, ModalDialog, btnClass } from './primitives-view.ts';
import { ErrorBoundary } from './error-boundary.tsx';
import { Pager, type PagerPageSize } from './pager.ts';
import { transitionFor, SPRING_PRESETS } from './motion.ts';
import './styles.css';

function FailureView({ failure, onRetry }: { failure: FailureState; onRetry?: () => void }) {
  return (
    <section className="panel" role="status" aria-label="Request state">
      <h2>{failure.kind === 'unreachable' ? 'Controller unreachable' : failure.kind === 'not-admitted' ? 'Not admitted' : failure.kind === 'empty' ? 'Empty' : 'Request failed'}</h2>
      <p>{failure.message}</p>
      {failure.retryable && onRetry ? (
        <button type="button" onClick={onRetry}>Retry</button>
      ) : null}
    </section>
  );
}

interface TasksState {
  tasks: TaskSummary[] | null;
  /** Server-filtered total before slicing (web-ui-consistency 1.1). */
  taskTotal: number;
  failure: FailureState | null;
  selected: TaskSummary | null;
}

function useTasks(
  projectId: string,
  onLoaded?: (tasks: TaskSummary[]) => void,
  page?: { limit?: number; offset?: number },
) {
  const [state, setState] = useState<TasksState>({ tasks: null, taskTotal: 0, failure: null, selected: null });
  // Latest load callback, read inside reload so a no-project reload
  // still reports the empty list (dashboard/palette counts stay 0)
  // without re-subscribing the effect on every callback identity.
  const onLoadedRef = useRef(onLoaded);
  onLoadedRef.current = onLoaded;
  const reload = useCallback(async () => {
    // D1: loadTasks short-circuits '' (no project selected) to the
    // empty list with no request; the view renders the no-project
    // guidance instead of the API's raw 400.
    const result = await loadTasks(projectId, listTasks, page);
    if (result.ok) {
      setState((s) => ({ ...s, tasks: result.value.rows, taskTotal: result.value.total, failure: null }));
      onLoadedRef.current?.(result.value.rows);
    } else setState((s) => ({ ...s, tasks: null, failure: result.failure }));
  }, [projectId, page?.limit, page?.offset]);
  useEffect(() => { void reload(); }, [reload]);
  return { ...state, reload, setSelected: (t: TaskSummary | null) => setState((s) => ({ ...s, selected: t })) };
}

// The previous inline TaskDetail panel is superseded by the
// right-side detail sheet (tasks-sheet.tsx + TaskSheet in
// tasks-view.ts, correction 1); its fetch/SSE/diff behaviours moved
// there unchanged.

const LOG_ROW_HEIGHT = 20;
const narrowLog = (): boolean => window.matchMedia('(max-width: 720px)').matches;

function LogsView({ onSummary }: { onSummary: (text: string) => void }) {
  const [lines, setLines] = useState<string[]>([]);
  const [unseen, setUnseen] = useState(0);
  const [scrollTop, setScrollTop] = useState(0);
  const [viewportHeight, setViewportHeight] = useState(400);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const linesRef = useRef<string[]>([]);
  const scrollTopRef = useRef(0);

  const stickRef = useRef(true);
  useEffect(() => {
    const source = new EventSource('/v1/events?tail=1000');
    let batch: StoredEventView[] = [];
    let timer: ReturnType<typeof setTimeout> | null = null;
    const flush = () => {
      if (batch.length === 0) return;
      const events = batch;
      batch = [];
      const formatted = events.map(logLine);
      const prevTotal = linesRef.current.length;
      const nextLines = [...linesRef.current, ...formatted].slice(-100_000);
      linesRef.current = nextLines;
      setLines(nextLines);
      const el = containerRef.current;
      if (el && narrowLog()) {
        // Wrapped rows have no fixed height, so follow the measured bottom.
        stickRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < LOG_ROW_HEIGHT * 2;
        if (!stickRef.current) setUnseen((n) => n + formatted.length);
      } else if (el) {
        const next = nextScrollTopAfterAppend({
          scrollTop: scrollTopRef.current,
          viewportHeight: el.clientHeight,
          rowHeight: LOG_ROW_HEIGHT,
          prevTotal,
          nextTotal: nextLines.length,
        });
        if (next !== scrollTopRef.current) {
          el.scrollTop = next;
          scrollTopRef.current = next;
          setScrollTop(next);
          setUnseen(0);
        } else {
          setUnseen((n) => n + formatted.length);
        }
      }
      onSummary(`${events.length} new event${events.length === 1 ? '' : 's'}`);
    };
    source.onmessage = (ev) => {
      try {
        batch.push(JSON.parse(ev.data) as StoredEventView);
      } catch { return; }
      if (timer === null) timer = setTimeout(() => { timer = null; flush(); }, 250);
    };
    return () => { source.close(); if (timer !== null) clearTimeout(timer); };
  }, [onSummary]);

  // A follow-scroll set during append is clamped by the browser while the
  // spacers are still short; re-apply it once the taller content renders,
  // or the window is computed for an offset the viewport never reached.
  useEffect(() => {
    const el = containerRef.current;
    if (el && narrowLog()) {
      if (stickRef.current) { el.scrollTop = el.scrollHeight; setUnseen(0); }
    } else if (el && el.scrollTop !== scrollTopRef.current) el.scrollTop = scrollTopRef.current;
  }, [lines]);

  // shortcut: phone rows wrap, so they are not virtualised; only the newest
  // 1000 render. Measure row heights if older lines are needed on a phone.
  const range = narrowLog()
    ? { start: Math.max(0, lines.length - 1000), end: lines.length }
    : visibleRange({
      total: lines.length,
      scrollTop,
      viewportHeight,
      rowHeight: LOG_ROW_HEIGHT,
      overscan: 10,
    });
  const visible = lines.slice(range.start, range.end);
  // Spacer heights as binary-decomposed preset classes (chunk-k = 20px·2^k):
  // exact for any row count, ≤18 divs, and no inline style (strict CSP).
  const spacer = (rows: number, keyPrefix: string) => {
    const out = [];
    let rest = rows;
    let bit = 0;
    while (rest > 0) {
      if (rest % 2 === 1) out.push(<div key={`${keyPrefix}-${bit}`} className={`chunk-${bit}`} aria-hidden="true" />);
      rest = Math.floor(rest / 2);
      bit += 1;
    }
    return out;
  };

  return (
    <section className="panel" aria-labelledby="logs-heading">
      <h2 id="logs-heading">Live logs</h2>
      <p className="gp-sub">Controller events from this session, newest at the bottom.</p>
      {unseen > 0 ? <p role="status" className="gp-sub">{unseen} new line{unseen === 1 ? '' : 's'} — scroll to the bottom to follow</p> : null}
      <div
        ref={containerRef}
        className="log-viewport gp-log"
        tabIndex={0}
        aria-label="Log lines"
        onScroll={(e) => {
          const el = e.currentTarget;
          scrollTopRef.current = el.scrollTop;
          setScrollTop(el.scrollTop);
          setViewportHeight(el.clientHeight);
        }}
      >
        {narrowLog() ? null : spacer(range.start, 'top')}
        {visible.map((line, i) => (
          <div key={range.start + i} className="log-line"><span className="gp-muted">{line.slice(0, 8)}</span>{line.slice(8)}</div>
        ))}
        {spacer(lines.length - range.end, 'bot')}
        {lines.length === 0 ? <p className="gp-log-empty" role="status">No log lines yet. Logs appear here while agents run.</p> : null}
      </div>
    </section>
  );
}

/** Dedicated diff viewer (M5-02): patch text as data only — React text
 * children, leading-glyph text markers plus colour. Empty diff and load
 * failures are explicit states, never a blank panel. */
function DiffViewer({ taskId }: { taskId: string }) {
  const [diff, setDiff] = useState<string | null>(null);
  const [failure, setFailure] = useState<FailureState | null>(null);
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const result = await getTaskDiff(taskId);
      if (cancelled) return;
      if (result.ok) { setDiff(result.value); setFailure(null); }
      else setFailure(result.failure);
    })();
    return () => { cancelled = true; };
  }, [taskId]);
  if (failure) return <FailureView failure={failure} />;
  if (diff === null) return <p role="status">Loading diff…</p>;
  if (diff === '') return <p>No diff recorded for this task yet.</p>;
  const summary = diffSummary(diff);
  return (
    <div>
      <h3>Diff</h3>
      <p role="status">+{summary.added} added, −{summary.removed} removed</p>
      <div className="diff-viewer" role="group" aria-label={`Diff for ${taskId}`}>
        {classifyDiff(diff).map((line, i) => (
          <div key={i} className={`diff-line diff-${line.kind}`}>{line.text}</div>
        ))}
      </div>
    </div>
  );
}

/** Markdown with Mermaid blocks (R-N16): routed to the lazy sanitised
 *  renderer in markdown-view.ts; re-exported here for evidence surfaces. */
export { MarkdownWithDiagrams };

/**
 * Local review workflow (m12-review-workflow task 1.1; DW-003/DW-021/
 * DW-024; ADR-019/028/041): pass/fail verdicts for tasks awaiting
 * review and local integration for reviewed tasks, via the existing
 * local command route. Nothing sends before explicit confirmation;
 * server refusals render verbatim. Protected-branch merge stays
 * fenced on the server (owner with git, ADR-028) — this view never
 * sends that command and never labels local integration as protected
 * approval.
 */

function ApprovalsView({
  projectId, onNotice,
}: {
  projectId: string;
  onNotice: (text: string) => void;
}) {
  const { tasks, failure, reload } = useTasks(projectId);
  const [scopes, setScopes] = useState<readonly string[]>([]);
  const [confirming, setConfirming] = useState<ReviewConfirmation | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [refusal, setRefusal] = useState<string | null>(null);
  const [inFlight, setInFlight] = useState(false);
  const [summaries, setSummaries] = useState<Record<string, string>>({});
  // R-N01: request-changes note draft for the confirmation row.
  const [requestChangesNote, setRequestChangesNote] = useState('');
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  useEffect(() => { void sessionScopes().then(setScopes); }, []);
  const canReviewLocally = scopes.includes('local');
  const pending = (tasks ?? []).filter((t) => t.status === 'awaiting-review');
  const reviewed = (tasks ?? []).filter((t) => t.status === 'reviewed');

  // Diff summary per pending item (M5-02): counts for the confirmation,
  // from the same read route the viewer uses. One fetch per item.
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      for (const t of pending) {
        if (summaries[t.id] !== undefined) continue;
        const result = await getTaskDiff(t.id);
        if (cancelled) return;
        if (result.ok) {
          const s = diffSummary(result.value);
          setSummaries((prev) => ({ ...prev, [t.id]: `+${s.added} −${s.removed} lines` }));
        }
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pending.map((t) => t.id).join(',')]);

  const say = useCallback((text: string) => {
    setNotice(text);
    onNotice(text);
  }, [onNotice]);

  // R-N20: short merge SHA for the integration notices (full SHA stays
  // in the event payload shown in the task sheet EVIDENCE list).
  const shortMergeSha = (sha: string | undefined): string =>
    typeof sha === 'string' && sha !== '' ? sha.slice(0, 7) : '';

  // WD-17: capture the invoking control so cancelling the inline
  // confirm can return focus to it instead of losing focus to <body>.
  const confirmReturnRef = useRef<Element | null>(null);
  const openReview = (taskId: string, verdict: 'pass' | 'fail'): void => {
    confirmReturnRef.current = captureReturnFocus(document);
    setRefusal(null);
    setConfirming({ taskId, kind: 'review', verdict });
  };
  const openIntegrate = (taskId: string): void => {
    confirmReturnRef.current = captureReturnFocus(document);
    setRefusal(null);
    setConfirming({ taskId, kind: 'integrate' });
  };
  const openRequestChanges = (taskId: string): void => {
    setRefusal(null);
    setRequestChangesNote('');
    setConfirming({ taskId, kind: 'request-changes', note: '' });
  };
  const cancelConfirm = (): void => {
    setConfirming(null);
    setRefusal(null);
    const target = confirmReturnRef.current as HTMLElement | null;
    confirmReturnRef.current = null;
    if (target) deferredRestoreReturnFocus(target, null, document);
  };
  const confirmReview = async (verdict: 'pass' | 'fail', taskId: string): Promise<void> => {
    if (inFlight) return;
    setInFlight(true);
    const result = await postTaskCommand(taskId, { command: 'review', verdict });
    setInFlight(false);
    setConfirming(null);
    if (result.ok) {
      setRefusal(null);
      say(`Local review recorded for ${taskId}: ${result.value.status}.`);
      void reload();
    } else {
      setRefusal(result.serverMessage ?? result.failure.message);
    }
  };
  const confirmIntegrate = async (taskId: string): Promise<void> => {
    if (inFlight) return;
    setInFlight(true);
    const result = await postTaskCommand(taskId, { command: 'integrate' });
    setInFlight(false);
    setConfirming(null);
    if (result.ok) {
      setRefusal(null);
      const short = shortMergeSha(result.value.mergeSha);
      say(`Local integration recorded for ${taskId}: ${result.value.status}${short !== '' ? ` · ${short}` : ''}.`);
      void reload();
    } else {
      setRefusal(result.serverMessage ?? result.failure.message);
    }
  };
  // R-N01: request changes — the note is required on both sides; the
  // notice names the follow-up task the server created.
  const confirmRequestChanges = async (taskId: string, note: string): Promise<void> => {
    if (inFlight) return;
    const trimmed = note.trim();
    if (trimmed === '') return;
    setInFlight(true);
    const result = await postTaskCommand(taskId, { command: 'request-changes', note: trimmed });
    setInFlight(false);
    setConfirming(null);
    if (result.ok) {
      setRefusal(null);
      const followUpId = result.value.followUp?.id;
      say(followUpId
        ? `Changes requested on ${taskId}; follow-up ${followUpId} created.`
        : `Changes requested on ${taskId}.`);
      void reload();
    } else {
      setRefusal(result.serverMessage ?? result.failure.message);
    }
  };

  if (failure) return <FailureView failure={failure} onRetry={() => void reload()} />;
  if (!tasks) {
    return (
      <section className="panel" aria-labelledby="approvals-heading">
        <h2 id="approvals-heading">Approvals</h2>
        <SkeletonRows label="Loading approvals…" />
      </section>
    );
  }

  return (
    <ApprovalsTable
      pending={pending}
      reviewed={reviewed}
      canReviewLocally={canReviewLocally}
      confirming={confirming}
      inFlight={inFlight}
      summaries={summaries}
      notice={notice}
      refusal={refusal}
      onOpenReview={openReview}
      onOpenIntegrate={openIntegrate}
      onOpenRequestChanges={openRequestChanges}
      onCancel={cancelConfirm}
      onConfirmReview={(verdict, taskId) => void confirmReview(verdict, taskId)}
      onConfirmIntegrate={(taskId) => void confirmIntegrate(taskId)}
      onConfirmRequestChanges={(taskId, note) => void confirmRequestChanges(taskId, note)}
      requestChangesNote={requestChangesNote}
      onRequestChangesNoteChange={setRequestChangesNote}
      openMenuId={openMenuId}
      onToggleMenu={setOpenMenuId}
      diff={pending.map((t) => (confirming?.taskId === t.id ? <DiffViewer key={`diff-${t.id}`} taskId={t.id} /> : null))}
    />
  );
}

function SkillsView({ onNotice }: { onNotice: (text: string) => void }) {
  const [skills, setSkills] = useState<SkillIntakeView[] | null>(null);
  const [skillsTotal, setSkillsTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState<PagerPageSize>(25);
  const [failure, setFailure] = useState<FailureState | null>(null);
  const [scopes, setScopes] = useState<readonly string[]>([]);
  const [confirming, setConfirming] = useState<{ id: string; command: 'approve' | 'reject' } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const confirmReturnRef = useRef<Element | null>(null);
  const beginConfirm = (id: string, command: 'approve' | 'reject'): void => {
    confirmReturnRef.current = captureReturnFocus(document);
    setConfirming({ id, command });
  };
  const cancelConfirm = (): void => {
    setConfirming(null);
    const target = confirmReturnRef.current as HTMLElement | null;
    confirmReturnRef.current = null;
    if (target) deferredRestoreReturnFocus(target, null, document);
  };

  const reload = useCallback(async () => {
    const result = await listReviewSkills({ limit: pageSize, offset: page * pageSize });
    if (result.ok) { setSkills(result.value.rows); setSkillsTotal(result.value.total); setFailure(null); }
    else setFailure(result.failure);
  }, [page, pageSize]);
  useEffect(() => { void reload(); }, [reload]);
  useEffect(() => { void sessionScopes().then(setScopes); }, []);
  const allowed = canApprove(scopes);

  const say = useCallback((text: string) => {
    setNotice(text);
    onNotice(text);
  }, [onNotice]);

  if (failure) return <FailureView failure={failure} onRetry={() => void reload()} />;
  if (skills === null) {
    return (
      <section className="panel" aria-labelledby="skills-heading">
        <h2 id="skills-heading">Skills awaiting review</h2>
        <SkeletonRows label="Loading skill intakes…" />
      </section>
    );
  }

  return (
    <section className="panel" aria-labelledby="skills-heading">
      <h2 id="skills-heading" className="page-title">Skills awaiting review</h2>
      {notice ? <p role="status">{notice}</p> : null}
      {!allowed ? <p>Your session cannot decide skills (needs local or approve scope). Items are shown for review only.</p> : null}
      {skills.length === 0 && skillsTotal === 0 ? (
        <div className="gb-empty" role="status">
          <p>No skill intakes awaiting review.</p>
          <p className="ov-muted">Skills a worker or you propose land here first; none is loaded until it is approved.</p>
        </div>
      ) : (
        <>
        <ul className="tasks">
          {skills.map((s) => (
            <li key={s.id}>
              <span>{s.id} — {s.sourceName}</span>
              <span> ({s.origin}, {s.licence})</span>
              {allowed && confirming !== null && confirming.id === s.id ? (
                <span>
                  <span>{confirming.command === 'approve' ? 'Approve' : 'Reject'} {s.id} ({s.sourceName}, {s.origin}, {s.licence})? </span>
                  <button
                    type="button"
                    className={btnClass('primary')}
                    autoFocus
                    onClick={async () => {
                      const command = confirming.command;
                      const result = await postSkillDecision(s.id, command);
                      setConfirming(null);
                      say(result.ok ? `Skill ${s.id} ${command === 'approve' ? 'approved' : 'rejected'}.` : result.failure.message);
                      if (result.ok) void reload();
                    }}
                  >
                    Confirm
                  </button>
                  <button type="button" className={btnClass('secondary')} onClick={cancelConfirm}>Cancel</button>
                </span>
              ) : allowed ? (
                <>
                  <button type="button" className={btnClass('secondary')} onClick={() => beginConfirm(s.id, 'approve')}>Approve {s.id}</button>
                  <button type="button" className={btnClass('secondary')} onClick={() => beginConfirm(s.id, 'reject')}>Reject {s.id}</button>
                </>
              ) : null}
            </li>
          ))}
        </ul>
        {skillsTotal > skills.length ? (
          <Pager total={skillsTotal} page={page} pageSize={pageSize} onPageChange={setPage} onPageSizeChange={(size) => { setPageSize(size); setPage(0); }} />
        ) : null}
        </>
      )}
      <p className="ov-note">Plugin approvals live in the Plugins view.</p>
      <SkillRegistryContainer onNotice={onNotice} />
    </section>
  );
}

function PluginsContainer({ onNotice }: { onNotice: (text: string) => void }) {
  const [plugins, setPlugins] = useState<PluginIntakeView[] | null>(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState<PagerPageSize>(25);
  const [failure, setFailure] = useState<FailureState | null>(null);
  const [scopes, setScopes] = useState<readonly string[]>([]);
  const [details, setDetails] = useState<Record<string, PluginDetailView>>({});
  const [detailFailures, setDetailFailures] = useState<Record<string, FailureState>>({});
  const [confirming, setConfirming] = useState<{ id: string; command: PluginCommand } | null>(null);
  const [acknowledged, setAcknowledged] = useState(false);
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const inFlightRef = useRef<Set<string>>(new Set());

  const reload = useCallback(async () => {
    const result = await listPlugins({ limit: pageSize, offset: page * pageSize });
    if (result.ok) { setPlugins(result.value.rows); setTotal(result.value.total); setFailure(null); }
    else setFailure(result.failure);
  }, [page, pageSize]);
  useEffect(() => { void reload(); }, [reload]);
  useEffect(() => { void sessionScopes().then(setScopes); }, []);

  const onSelect = useCallback(async (id: string) => {
    const result = await getPlugin(id);
    if (result.ok) {
      setDetails((prev) => ({ ...prev, [id]: result.value }));
      setDetailFailures((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
    } else {
      setDetailFailures((prev) => ({ ...prev, [id]: result.failure }));
    }
  }, []);

  const confirmReturnRef = useRef<Element | null>(null);
  const beginConfirm = useCallback((id: string, command: PluginCommand) => {
    confirmReturnRef.current = captureReturnFocus(document);
    setConfirming({ id, command });
    setAcknowledged(false);
  }, []);
  const cancelConfirm = useCallback(() => {
    setConfirming(null);
    setAcknowledged(false);
    const target = confirmReturnRef.current as HTMLElement | null;
    confirmReturnRef.current = null;
    if (target) deferredRestoreReturnFocus(target, null, document);
  }, []);

  const say = useCallback((text: string) => {
    setNotice(text);
    onNotice(text);
  }, [onNotice]);

  const onConfirm = useCallback(async (id: string, command: PluginCommand) => {
    const detail = details[id];
    if (!detail) return;
    // Single-flight (M8-03 final review): repeat Confirm clicks while
    // the POST is pending must not send a second request — the spec
    // promises exactly one command POST.
    await sendPluginDecisionOnce(inFlightRef.current, id, command, async () => {
      setSending(true);
      try {
        const result = await postPluginCommand(id, pluginCommandBody(command, detail, acknowledged));
        setConfirming(null);
        setAcknowledged(false);
        say(result.ok ? `Plugin ${id} ${command === 'approve' ? 'approved' : command === 'reject' ? 'rejected' : 'revoked'}.` : result.failure.message);
        if (result.ok) void reload();
      } finally {
        setSending(false);
      }
    });
  }, [details, acknowledged, reload, say]);

  return (
    <PluginsView
      plugins={plugins}
      failure={failure}
      scopes={scopes}
      details={details}
      detailFailures={detailFailures}
      confirming={confirming}
      acknowledged={acknowledged}
      sending={sending}
      notice={notice}
      total={total}
      page={page}
      pageSize={pageSize}
      onPageChange={setPage}
      onPageSizeChange={(size) => { setPageSize(size); setPage(0); }}
      onRetry={() => void reload()}
      onSelect={(id) => void onSelect(id)}
      onApprove={(id) => beginConfirm(id, 'approve')}
      onReject={(id) => beginConfirm(id, 'reject')}
      onRevoke={(id) => beginConfirm(id, 'revoke')}
      onConfirm={(id, command) => void onConfirm(id, command)}
      onCancel={cancelConfirm}
      onAcknowledge={setAcknowledged}
    />
  );
}

/**
 * Knowledge search container (R-N04, DW-013; ADR-025): owns the query,
 * kind filter, result selection and the search fetch. Enter (form
 * submit) searches; ArrowUp/Down move the selection through results
 * (pure `moveSelection`). Results are inert data (ADR-023).
 */
function KnowledgeSearchContainer({ projectId }: { projectId: string }) {
  const [query, setQuery] = useState('');
  const [kindFilter, setKindFilter] = useState('all');
  const [outcome, setOutcome] = useState<KnowledgeOutcome | null>(null);
  const [searching, setSearching] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(-1);
  // Server-paged results (web-ui-consistency 3.15): the pager fetches
  // the next filtered slice; a new query/kind resets to the first page.
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState<PagerPageSize>(25);

  const runSearch = useCallback(async (pageOverride?: number) => {
    const q = query.trim();
    if (q === '') {
      setOutcome(null);
      setSelectedIndex(-1);
      return;
    }
    const forPage = pageOverride ?? page;
    setSearching(true);
    const result = await searchKnowledge(
      buildKnowledgeSearchPath(projectId, {
        query: q,
        kind: kindFilter === 'all' ? undefined : kindFilter,
        limit: pageSize,
        offset: forPage * pageSize,
      }),
    );
    setSearching(false);
    const next = classifyKnowledgeOutcome(
      result.ok
        ? { ok: true, rows: result.value.rows, synced: result.value.synced, total: result.value.total }
        : { ok: false, failure: result.failure },
    );
    setOutcome(next);
    setSelectedIndex(next.kind === 'results' && next.rows.length > 0 ? 0 : -1);
  }, [projectId, query, kindFilter, page, pageSize]);

  const onKeyDown = useCallback((e: { key: string; preventDefault: () => void }) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    const count = outcome?.kind === 'results' ? outcome.rows.length : 0;
    setSelectedIndex((cur) => moveSelection(cur, e.key === 'ArrowDown' ? 1 : -1, count));
  }, [outcome]);

  return (
    <KnowledgeSearchView
      query={query}
      kindFilter={kindFilter}
      outcome={outcome}
      searching={searching}
      selectedIndex={selectedIndex}
      page={page}
      pageSize={pageSize}
      onPageChange={(p) => { setPage(p); void runSearch(p); }}
      onPageSizeChange={(size) => { setPageSize(size); setPage(0); void runSearch(0); }}
      onQueryChange={(v) => { setQuery(v); setPage(0); }}
      onKindChange={(v) => { setKindFilter(v); setPage(0); }}
      onSearch={() => { setPage(0); void runSearch(0); }}
      onKeyDown={onKeyDown}
      onSelect={setSelectedIndex}
      onRetry={() => void runSearch()}
    />
  );
}

/**
 * Design companions container (R-P01j, DW-025; ADR-021/028; brief
 * QA-06/QA-07; design-companions task 4.1): reads the catalogue and
 * probe verdicts over the read-only GET seam, then shows owner-run
 * guidance on request. Nothing here launches, installs or connects —
 * those stay behind their explicit-action / specialist gates.
 */
function DesignCompanionsContainer() {
  const [rows, setRows] = useState<CompanionCatalogueRow[] | null>(null);
  const [detections, setDetections] = useState<Record<string, CompanionDetectionView>>({});
  const [loading, setLoading] = useState(true);
  const [failure, setFailure] = useState<FailureState | null>(null);
  const [guidance, setGuidance] = useState<CompanionGuidanceView | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    const list = await listDesignCompanions();
    if (!list.ok) {
      setRows(null);
      setFailure(list.failure);
      setLoading(false);
      return;
    }
    setRows(list.value.rows);
    setFailure(null);
    setLoading(false);
    const found: Record<string, CompanionDetectionView> = {};
    await Promise.all(list.value.rows.map(async (row) => {
      const det = await getCompanionDetection(row.id);
      if (det.ok) found[row.id] = det.value;
    }));
    setDetections(found);
  }, []);

  useEffect(() => { void reload(); }, [reload]);

  const showGuidance = useCallback(async (id: string) => {
    const result = await getCompanionGuidance(id);
    if (result.ok) setGuidance(result.value);
  }, []);

  return (
    <DesignCompanionsView
      rows={rows}
      detections={detections}
      loading={loading}
      failure={failure}
      guidance={guidance}
      onRetry={() => void reload()}
      onShowGuidance={(id) => void showGuidance(id)}
    />
  );
}

/**
 * Learn container (learning-paths task 5.1, DW-026; ADR-041 amendment
 * 1, ADR-017/021/028): owns the progress read over the settled
 * mission-progress seam plus the enrol / chapter / reset mutations.
 * Reads are re-fetched after every accepted mutation (the snapshot is
 * the only progress truth); refusals show verbatim. The mission view
 * is local state within the Learn area (no new section): LearnView
 * opens it, Back returns. Session local scope gates the buttons;
 * the server still authorises every POST.
 */
function LearnContainer({ projectId }: { projectId: string }) {
  const [outcome, setOutcome] = useState<MissionOutcome | null>(null);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [verifyResult, setVerifyResult] = useState<MissionVerifyOutcomeView | null>(null);
  const [actionFailure, setActionFailure] = useState<string | null>(null);
  const [scopes, setScopes] = useState<readonly string[]>([]);
  useEffect(() => { void sessionScopes().then(setScopes); }, []);
  const canWrite = scopes.includes('local');

  const reload = useCallback(async () => {
    if (projectId === '') {
      setOutcome(null);
      setLoading(false);
      setOpen(false);
      return;
    }
    setLoading(true);
    const result = await getMissionProgress(projectId, FLAGSHIP_MISSION.id);
    const next = classifyMissionOutcome(result, 'no enrolment');
    setOutcome(next);
    if (next.kind !== 'enrolled') setOpen(false);
    setLoading(false);
  }, [projectId]);

  useEffect(() => { void reload(); }, [reload]);

  const enrol = useCallback(async (completionPath: string) => {
    setActionFailure(null);
    const result = await enrolMission(projectId, FLAGSHIP_MISSION.id, completionPath);
    if (!result.ok) {
      setActionFailure(result.serverMessage ?? result.failure.message);
      return;
    }
    setOutcome({ kind: 'enrolled', snapshot: result.value });
    setOpen(true);
  }, [projectId]);

  const chapterAction = useCallback(async (chapterId: string, action: MissionChapterAction) => {
    setActionFailure(null);
    setVerifyResult(null);
    const result = await postMissionChapterAction(projectId, FLAGSHIP_MISSION.id, chapterId, action);
    if (!result.ok) {
      setActionFailure(result.serverMessage ?? result.failure.message);
      return;
    }
    if (action === 'verify') {
      setVerifyResult(missionVerifyOutcome(result.value, chapterId));
    }
    await reload();
  }, [projectId, reload]);

  const reset = useCallback(async () => {
    setActionFailure(null);
    setVerifyResult(null);
    const result = await resetMission(projectId, FLAGSHIP_MISSION.id);
    if (!result.ok) {
      setActionFailure(result.serverMessage ?? result.failure.message);
      return;
    }
    setOpen(false);
    await reload();
  }, [projectId, reload]);

  if (open && outcome?.kind === 'enrolled') {
    return (
      <MissionView
        mission={FLAGSHIP_MISSION}
        snapshot={outcome.snapshot}
        loading={loading}
        canWrite={canWrite}
        verifyResult={verifyResult}
        actionFailure={actionFailure}
        onChapterAction={(id, a) => void chapterAction(id, a)}
        onReset={() => void reset()}
        onBack={() => setOpen(false)}
        onRetry={() => void reload()}
      />
    );
  }

  return (
    <>
      <LearnView
        mission={FLAGSHIP_MISSION}
        outcome={outcome}
        loading={loading}
        canWrite={canWrite}
        projectId={projectId}
        onEnrol={(p) => void enrol(p)}
        onOpenMission={() => setOpen(true)}
        onRetry={() => void reload()}
      />
      <LearningPathsPanel />
      <PackStoragePanel />
    </>
  );
}

/**
 * Skill registry container (R-N04, DW-012; ADR-024): registry rows,
 * per-agent paths and the promote-capable intakes; every command goes
 * through an inline confirm and the single-flight guard; server
 * refusals show verbatim. The intake approve/reject list stays in
 * SkillsView above.
 */
function SkillRegistryContainer({ onNotice }: { onNotice: (text: string) => void }) {
  const [entries, setEntries] = useState<RegistryEntryView[] | null>(null);
  const [entriesTotal, setEntriesTotal] = useState(0);
  const [entriesPage, setEntriesPage] = useState(0);
  const [entriesPageSize, setEntriesPageSize] = useState<PagerPageSize>(25);
  const [paths, setPaths] = useState<SkillPathView[] | null>(null);
  const [pathsTotal, setPathsTotal] = useState(0);
  const [pathsPage, setPathsPage] = useState(0);
  const [pathsPageSize, setPathsPageSize] = useState<PagerPageSize>(25);
  const [intakes, setIntakes] = useState<{ id: string; sourceName: string; status: string; licence: string | null; treeDigest: string | null }[]>([]);
  const [failure, setFailure] = useState<FailureState | null>(null);
  const [scopes, setScopes] = useState<readonly string[]>([]);
  const [confirming, setConfirming] = useState<RegistryConfirm | null>(null);
  const [activateInputs, setActivateInputs] = useState<{ taskId: string; checkoutPath: string }>({ taskId: '', checkoutPath: '' });
  const [activateError, setActivateError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const inFlightRef = useRef<Set<string>>(new Set());

  const reload = useCallback(async () => {
    const [registry, pathsResult, all] = await Promise.all([
      listSkillRegistry({ limit: entriesPageSize, offset: entriesPage * entriesPageSize }),
      listSkillPaths({ limit: pathsPageSize, offset: pathsPage * pathsPageSize }),
      listSkillIntakes(),
    ]);
    if (registry.ok) { setEntries(registry.value.rows); setEntriesTotal(registry.value.total); setFailure(null); }
    else { setEntries([]); setFailure(registry.failure); }
    if (pathsResult.ok) { setPaths(pathsResult.value.rows); setPathsTotal(pathsResult.value.total); }
    else setPaths([]);
    const intakesAll = all.ok ? all.value.rows : [];
    setIntakes(intakesAll.map((s) => ({
      id: s.id,
      sourceName: s.sourceName,
      status: s.status,
      licence: s.licence ?? null,
      treeDigest: null,
    })));
  }, [entriesPage, entriesPageSize, pathsPage, pathsPageSize]);
  useEffect(() => { void reload(); }, [reload]);
  useEffect(() => { void sessionScopes().then(setScopes); }, []);

  const say = useCallback((text: string) => {
    setNotice(text);
    onNotice(text);
  }, [onNotice]);

  const confirmCommand = useCallback(async (confirm: RegistryConfirm) => {
    const { command, entry } = confirm;
    // Single-flight per row + command (plugins precedent): rapid
    // repeats while the POST pends must not send a second request.
    await sendRegistryCommandOnce(inFlightRef.current, confirm.rowKey, command, async () => {
      setSending(true);
      try {
        // mark-path-verified ignores the name segment (handler reads
        // agentId/platform); every other command scopes to the
        // entry's own skill name (promote binds the intake id).
        const name = command === 'mark-path-verified' ? 'opencode' : entry.name;
        const body = registryCommandBody(command, entry, {
          intakeId: confirm.intakeId,
          toDigest: confirm.toDigest,
          taskId: command === 'activate' ? activateInputs.taskId : undefined,
          checkoutPath: command === 'activate' ? activateInputs.checkoutPath : undefined,
          skillIds: command === 'activate' ? [entry.name] : undefined,
          agentId: confirm.agentId,
          platform: confirm.platform,
        });
        const result = await postSkillRegistryCommand(name, body);
        setConfirming(null);
        say(result.ok ? `Skill registry: ${command} recorded for ${entry.name}.` : result.failure.message);
        if (result.ok) void reload();
      } finally {
        setSending(false);
      }
    });
  }, [activateInputs, reload, say]);

  const onMarkPathVerified = useCallback((p: SkillPathView) => {
    setConfirming({
      rowKey: `path:${p.agentId}/${p.platform}`,
      command: 'mark-path-verified',
      entry: { name: p.agentId, digest: '', origin: null, licence: null, status: 'active', active: false, approver: '', approvedAt: 0, intakeId: '', pinnedPath: p.path, createdAt: 0, updatedAt: 0 },
      agentId: p.agentId,
      platform: p.platform,
    });
  }, []);

  const onBeginConfirm = useCallback((confirm: RegistryConfirm) => {
    if (confirm.command === 'activate') {
      // Activate needs a task + checkout; the modal collects them
      // before the command can be sent (web-ui-consistency 3.8).
      setActivateError(null);
    }
    setConfirming(confirm);
  }, []);

  const activateMissing = activateInputs.taskId.trim() === '' || activateInputs.checkoutPath.trim() === '';
  const submitActivate = useCallback(() => {
    if (confirming === null || confirming.command !== 'activate') return;
    if (activateInputs.taskId.trim() === '' || activateInputs.checkoutPath.trim() === '') {
      setActivateError('Enter both a task id and a checkout path to activate.');
      return;
    }
    setActivateError(null);
    void confirmCommand(confirming);
  }, [confirming, activateInputs, confirmCommand]);

  return (
    <>
      <SkillRegistrySection
        entries={entries}
        paths={paths}
        intakes={intakes}
        failure={failure}
        scopes={scopes}
        confirming={confirming}
        notice={notice}
        sending={sending}
        entriesTotal={entriesTotal}
        entriesPage={entriesPage}
        entriesPageSize={entriesPageSize}
        onEntriesPageChange={setEntriesPage}
        onEntriesPageSizeChange={(size) => { setEntriesPageSize(size); setEntriesPage(0); }}
        pathsTotal={pathsTotal}
        pathsPage={pathsPage}
        pathsPageSize={pathsPageSize}
        onPathsPageChange={setPathsPage}
        onPathsPageSizeChange={(size) => { setPathsPageSize(size); setPathsPage(0); }}
        onRetry={() => void reload()}
        onCommand={onBeginConfirm}
        onConfirm={(confirm) => void confirmCommand(confirm)}
        onCancel={() => setConfirming(null)}
        onMarkPathVerified={onMarkPathVerified}
      />
      {confirming?.command === 'activate' ? (
        <ModalDialog
          labelledBy="registry-activate-title"
          title="Activate skill"
          onClose={() => { setConfirming(null); setActivateError(null); }}
          onSubmit={() => submitActivate()}
        >
          <p className="ov-muted">
            Activate {confirming.entry.name}@{confirming.entry.digest} for a task in a checkout.
          </p>
          <Field
            id="registry-activate-task"
            label="Task id"
            required
            value={activateInputs.taskId}
            error={activateError !== null && activateInputs.taskId.trim() === '' ? activateError : null}
            onChange={(value) => setActivateInputs((p) => ({ ...p, taskId: value }))}
          />
          <Field
            id="registry-activate-checkout"
            label="Checkout path"
            required
            value={activateInputs.checkoutPath}
            error={activateError !== null && activateInputs.checkoutPath.trim() === '' ? activateError : null}
            onChange={(value) => setActivateInputs((p) => ({ ...p, checkoutPath: value }))}
          />
          <div className="kn-actions">
            <button type="submit" className={btnClass('primary')} disabled={sending || activateMissing} title={activateMissing ? 'Enter both a task id and a checkout path to activate' : undefined}>
              {sending ? 'Activating…' : 'Activate'}
            </button>
            <button type="button" className={btnClass('secondary')} onClick={() => { setConfirming(null); setActivateError(null); }}>
              Cancel
            </button>
          </div>
          {activateMissing ? (
            <p className="ov-muted">Enter both a task id and a checkout path to activate.</p>
          ) : null}
        </ModalDialog>
      ) : null}
    </>
  );
}

/**
 * Model catalogue container (R-N04, DW-005/DW-021; ADR-021): catalogue
 * rows joined with reviewed-overlay facts, free/eligible filters, the
 * refresh action and the overlay-entry form. Unknown price = paid.
 */
function ModelsContainer({ onNotice }: { onNotice: (text: string) => void }) {
  const [models, setModels] = useState<{ provider: string; model: string; entry: Record<string, unknown> }[] | null>(null);
  const [overlay, setOverlay] = useState<{ provider: string; model: string | null; access: string; trainsOnPrompts?: boolean | undefined; verifiedBy?: string | undefined; source: string }[]>([]);
  const [verdicts, setVerdicts] = useState<ModelVerdictView[]>([]);
  const [snapshotAt, setSnapshotAt] = useState<number | null>(null);
  const [failure, setFailure] = useState<FailureState | null>(null);
  const [scopes, setScopes] = useState<readonly string[]>([]);
  const [filter, setFilter] = useState<CatalogueFilter>({ freeOnly: false, eligibleOnly: false });
  const [form, setForm] = useState<OverlayFormInput>({
    provider: '', model: '', access: 'api-key', toolCall: true, trainsOnPrompts: false,
    costInput: '', costOutput: '', context: '', evidence: '',
  });
  const [formIssues, setFormIssues] = useState<OverlayFormIssues>({});
  const [refreshing, setRefreshing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [overlayOpen, setOverlayOpen] = useState(false);

  const reload = useCallback(async () => {
    const [modelsResult, overlayResult, verdictResult] = await Promise.all([
      listCatalogueModels(),
      listOverlayRowsCatalogue(),
      listModelVerdicts(),
    ]);
    setVerdicts(verdictResult.ok ? verdictResult.value.rows : []);
    // No catalogue rows means no snapshot: asking would only log a 404.
    const statusResult = modelsResult.ok && modelsResult.value.rows.length > 0 ? await getCatalogueStatus() : null;
    if (modelsResult.ok) { setModels(modelsResult.value.rows); setFailure(null); }
    else { setModels([]); setFailure(modelsResult.failure); }
    setOverlay(overlayResult.ok ? overlayResult.value.rows : []);
    setSnapshotAt(statusResult?.ok ? statusResult.value.snapshotAt : null);
  }, []);
  useEffect(() => { void reload(); }, [reload]);
  useEffect(() => { void sessionScopes().then(setScopes); }, []);

  const say = useCallback((text: string) => {
    setNotice(text);
    onNotice(text);
  }, [onNotice]);

  const rows = useMemo(
    () => (models === null ? null : filterCatalogueRows(withVerdicts(catalogueRows(withOverlayAccess(models, overlay)), verdicts), filter)),
    [models, overlay, verdicts, filter],
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    const result = await refreshCatalogue();
    setRefreshing(false);
    say(result.ok ? 'Catalogue refreshed.' : result.failure.message);
    if (result.ok) void reload();
  }, [reload, say]);

  const onOverlaySubmit = useCallback(async () => {
    const issues = validateOverlayForm(form);
    setFormIssues(issues);
    if (Object.keys(issues).length > 0) return;
    setSubmitting(true);
    const result = await postOverlayEntry(overlayEntryBody(form));
    setSubmitting(false);
    say(result.ok ? 'Reviewed overlay entry recorded.' : result.failure.message);
    if (result.ok) {
      setForm({ provider: '', model: '', access: 'api-key', toolCall: true, trainsOnPrompts: false, costInput: '', costOutput: '', context: '', evidence: '' });
      setOverlayOpen(false);
      void reload();
    }
  }, [form, reload, say]);

  return (
    <ModelsView
      rows={rows}
      failure={failure}
      snapshotAt={snapshotAt}
      filter={filter}
      form={form}
      formIssues={formIssues}
      canSubmitOverlay={canDecidePlugins(scopes)}
      refreshing={refreshing}
      submitting={submitting}
      notice={notice}
      onRetry={() => void reload()}
      onFilterChange={setFilter}
      onRefresh={() => void onRefresh()}
      onFormChange={(next) => { setForm(next); setFormIssues({}); }}
      onOverlaySubmit={() => void onOverlaySubmit()}
      overlayOpen={overlayOpen}
      onOpenOverlay={() => setOverlayOpen(true)}
      onCloseOverlay={() => setOverlayOpen(false)}
    />
  );
}

/**
 * Roles designer container (M10-04, DW-003; ADR-041 decision 6):
 * state, debounced saved-preview fetches, single-flight save, and the
 * unsaved-change guard. The view is roles-view.ts; draft edits are
 * the pure helpers in roles.ts; the server stays the authority.
 */
function RolesContainer({
  onNotice, onDirtyChange, guardOpen, onStay, onLeave,
}: {
  onNotice: (text: string) => void;
  onDirtyChange: (dirty: boolean) => void;
  guardOpen: boolean;
  onStay: () => void;
  onLeave: () => void;
}) {
  const [saved, setSaved] = useState<RolesConfig | null>(null);
  const [draft, setDraft] = useState<RolesConfig | null>(null);
  const [failure, setFailure] = useState<FailureState | null>(null);
  const [saveFailure, setSaveFailure] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [scopes, setScopes] = useState<readonly string[]>([]);
  const [candidates, setCandidates] = useState<RoleModelCandidate[]>([]);
  const [preview, setPreview] = useState<RolesPreview | null>(null);
  const [previewFailure, setPreviewFailure] = useState<FailureState | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [chainInputs, setChainInputs] = useState<Record<string, string>>({});
  const dragFromRef = useRef<{ role: RoleId; index: number } | null>(null);
  const saveInFlightRef = useRef(false);

  const dirty = saved !== null && draft !== null && isDirty(draft, saved);

  const fetchPreview = useCallback(async () => {
    setPreviewLoading(true);
    const result = await getRolesPreview();
    setPreviewLoading(false);
    if (result.ok) { setPreview(result.value); setPreviewFailure(null); }
    else setPreviewFailure(result.failure);
  }, []);

  const reload = useCallback(async () => {
    const result = await getRoles();
    if (result.ok) {
      setSaved(result.value);
      setDraft(cloneRolesConfig(result.value));
      setFailure(null);
      void fetchPreview();
    } else {
      setFailure(result.failure);
    }
  }, [fetchPreview]);

  useEffect(() => { void reload(); }, [reload]);
  useEffect(() => { void sessionScopes().then(setScopes); }, []);

  // Chain-picker candidates: discovery models + reviewed overlay rows.
  useEffect(() => {
    void (async () => {
      const [discovery, overlay] = await Promise.all([getDiscoveryModels(), getOverlayEntries()]);
      setCandidates(candidateModels(
        discovery.ok ? discovery.value : null,
        overlay.ok ? overlay.value : [],
      ));
    })();
  }, []);

  // Report dirtiness upward so App can guard section navigation.
  useEffect(() => { onDirtyChange(dirty); }, [dirty, onDirtyChange]);

  // Tab-close guard while dirty.
  useEffect(() => {
    if (!dirty) return undefined;
    const onBeforeUnload = (e: BeforeUnloadEvent): void => { e.preventDefault(); };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [dirty]);

  // Debounced preview refresh after edits: the route previews the
  // saved config (design D2), so an edit schedules a refetch; the
  // pane stays labelled as saved-config preview meanwhile.
  const schedulePreview = useCallback(() => {
    setPreviewLoading(true);
    const timer = setTimeout(() => { void fetchPreview(); }, 600);
    return timer;
  }, [fetchPreview]);
  const previewTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const bumpPreview = useCallback(() => {
    if (previewTimerRef.current !== null) clearTimeout(previewTimerRef.current);
    setPreviewLoading(true);
    previewTimerRef.current = setTimeout(() => { previewTimerRef.current = null; void fetchPreview(); }, 600);
  }, [fetchPreview]);
  void schedulePreview;
  useEffect(() => () => {
    if (previewTimerRef.current !== null) clearTimeout(previewTimerRef.current);
  }, []);

  const edit = useCallback((next: RolesConfig) => {
    setDraft(next);
    setSaveFailure(null);
    bumpPreview();
  }, [bumpPreview]);

  const reset = useCallback(() => {
    if (saved) setDraft(cloneRolesConfig(saved));
    setSaveFailure(null);
    bumpPreview();
  }, [saved, bumpPreview]);

  const save = useCallback(async () => {
    if (!draft || saveInFlightRef.current) return;
    saveInFlightRef.current = true;
    setSaving(true);
    try {
      const result = await putRoles(rolesSaveBody(draft));
      if (result.ok) {
        setSaved(result.value);
        setDraft(cloneRolesConfig(result.value));
        setSaveFailure(null);
        const text = 'Roles saved.';
        setNotice(text);
        onNotice(text);
        void fetchPreview();
      } else {
        setSaveFailure(saveRefusalMessage(result.failure, result.serverMessage));
      }
    } finally {
      saveInFlightRef.current = false;
      setSaving(false);
    }
  }, [draft, fetchPreview, onNotice]);

  const onAdd = useCallback((role: RoleId, modelId: string) => {
    setDraft((prev) => (prev ? addToChain(prev, role, modelId) : prev));
    setChainInputs((prev) => ({ ...prev, [role]: '' }));
    setSaveFailure(null);
    bumpPreview();
  }, [bumpPreview]);

  return (
    <RolesView
      roles={saved}
      draft={draft}
      failure={failure}
      saveFailure={saveFailure}
      saving={saving}
      dirty={dirty}
      guardOpen={guardOpen}
      scopes={scopes}
      candidates={candidates}
      preview={preview}
      previewFailure={previewFailure}
      previewLoading={previewLoading}
      notice={notice}
      chainInputs={chainInputs}
      onRetry={() => void reload()}
      onRetryPreview={() => void fetchPreview()}
      onMove={(role, index, delta) => {
        if (draft) edit(moveChainEntry(draft, role, index, delta));
      }}
      onRemove={(role, index) => {
        if (draft) edit(removeFromChain(draft, role, index));
      }}
      onAdd={onAdd}
      onChainInput={(role, value) => setChainInputs((prev) => ({ ...prev, [role]: value }))}
      onEnabled={(role, enabled) => { if (draft) edit(setRoleEnabled(draft, role, enabled)); }}
      onFreeOnly={(role, value) => { if (draft) edit(setRoleRules(draft, role, { freeOnly: value })); }}
      onRequireToolCalls={(role, value) => { if (draft) edit(setRoleRules(draft, role, { requireToolCalls: value })); }}
      onBudgetCeiling={(role, value) => {
        if (!draft) return;
        const trimmed = value.trim();
        const parsed = trimmed === '' ? null : Number(trimmed);
        edit(setRoleRules(draft, role, { budgetCeiling: parsed !== null && Number.isFinite(parsed) && parsed >= 0 ? parsed : null }));
      }}
      onSave={() => void save()}
      onReset={reset}
      onStay={onStay}
      onLeave={onLeave}
      onDragStart={(role, index) => { dragFromRef.current = { role, index }; }}
      onDragOver={(e) => { e.preventDefault(); }}
      onDrop={(role, index) => {
        const from = dragFromRef.current;
        dragFromRef.current = null;
        if (!from || from.role !== role || !draft) return;
        edit(reorderChainEntry(draft, role, from.index, index));
      }}
    />
  );
}

/**
 * Recipes gallery container (M10-04, DW-003/DW-005; ADR-041 decisions
 * 3–4): state, plan → confirm → apply with single-flight sends, and
 * file import with a client preview before anything is sent.
 */
type SetupRecipeSummary = import('./setup-model.ts').RecipeSummary;
type SetupRecipe = import('./setup-model.ts').Recipe;

function RecipesContainer({ onNotice }: { onNotice: (text: string) => void }) {
  const [recipes, setRecipes] = useState<SetupRecipeSummary[] | null>(null);
  // Summaries carry no requirements; each card's label is loaded from
  // its detail (the only read-only source) — a failed load just leaves
  // the card at "see details".
  const [requiresById, setRequiresById] = useState<Record<string, string>>({});
  const [failure, setFailure] = useState<FailureState | null>(null);
  const [scopes, setScopes] = useState<readonly string[]>([]);
  const [openedId, setOpenedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<SetupRecipe | null>(null);
  const [detailFailure, setDetailFailure] = useState<FailureState | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [plan, setPlan] = useState<RecipePlan | null>(null);
  const [planFailure, setPlanFailure] = useState<string | null>(null);
  const [planning, setPlanning] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmOverlay, setConfirmOverlay] = useState(false);
  const [applying, setApplying] = useState(false);
  const [applied, setApplied] = useState<RecipePlan | null>(null);
  const [applyFailure, setApplyFailure] = useState<string | null>(null);
  const [importText, setImportText] = useState<string | null>(null);
  const [importFileName, setImportFileName] = useState<string | null>(null);
  const [importPreview, setImportPreview] = useState<RecipeImportParse | null>(null);
  const [importFailure, setImportFailure] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  // M10-04 review correction: responses are tied to the current
  // selection by token, and Apply is single-flight synchronously.
  const selectionRef = useRef(createSelectionToken());
  const applyFlightRef = useRef(createApplyFlight());
  const importInFlightRef = useRef(false);
  const confirmReturnRef = useRef<Element | null>(null);

  const say = useCallback((text: string) => {
    setNotice(text);
    onNotice(text);
  }, [onNotice]);

  const reload = useCallback(async () => {
    const result = await listRecipes();
    if (result.ok) {
      setRecipes(result.value.rows);
      setFailure(null);
      const labels: Record<string, string> = {};
      await Promise.all(result.value.rows.map(async (r) => {
        const detail = await getRecipe(r.id);
        if (detail.ok) labels[r.id] = recipeRequiresLabel(detail.value.requires);
      }));
      setRequiresById(labels);
    } else setFailure(result.failure);
  }, []);
  useEffect(() => { void reload(); }, [reload]);
  useEffect(() => { void sessionScopes().then(setScopes); }, []);

  const open = useCallback(async (id: string) => {
    // Every selection change invalidates in-flight detail/plan/apply
    // responses for the previous recipe (review correction).
    const token = selectionRef.current.next();
    if (openedId === id) {
      setOpenedId(null);
      setDetail(null);
      setPlan(null);
      setApplied(null);
      return;
    }
    setOpenedId(id);
    setDetail(null);
    setDetailFailure(null);
    setPlan(null);
    setPlanFailure(null);
    setApplied(null);
    setApplyFailure(null);
    setConfirmOpen(false);
    setConfirmOverlay(false);
    setDetailLoading(true);
    const result = await getRecipe(id);
    if (!selectionRef.current.isCurrent(token)) return;
    setDetailLoading(false);
    if (result.ok) setDetail(result.value);
    else setDetailFailure(result.failure);
  }, [openedId]);

  const doPlan = useCallback(async (id: string) => {
    // Tie the plan response to the selection current at send time; a
    // plan for a since-deselected recipe must never be shown or applied.
    const token = selectionRef.current.current();
    setPlanning(true);
    setPlanFailure(null);
    setApplied(null);
    setApplyFailure(null);
    const result = await planRecipe(id);
    if (!selectionRef.current.isCurrent(token)) return;
    setPlanning(false);
    if (result.ok) {
      setPlan(result.value);
      setConfirmOpen(false);
    } else {
      setPlan(null);
      setPlanFailure(result.serverMessage ?? result.failure.message);
    }
  }, []);

  const doApply = useCallback(async () => {
    if (!detail || !plan || !canApply(plan, confirmOpen, applying)) return;
    // Synchronous single-flight: claim BEFORE any await so a second
    // confirm in the same turn is refused even before React flushes
    // the `applying` state (review correction).
    if (!applyFlightRef.current.begin()) return;
    const token = selectionRef.current.current();
    const appliedId = detail.id;
    setApplying(true);
    try {
      const planId = plan.planId;
      const result = await applyRecipe(appliedId, recipeApplyBody(planId, confirmOverlay));
      // A selection change during the flight wins: drop the result
      // rather than showing another recipe's applied diff.
      if (!selectionRef.current.isCurrent(token)) return;
      if (result.ok) {
        // Applied: keep the returned diff as the applied plan. The live
        // plan is no longer needed — a further apply must re-plan (plans
        // are single-use server-side) — so drop it and close confirm.
        setApplied(result.value);
        setPlan(null);
        setConfirmOpen(false);
        setApplyFailure(null);
        say(`Recipe ${appliedId} applied.`);
      } else {
        setApplyFailure(result.serverMessage ?? result.failure.message);
      }
    } finally {
      applyFlightRef.current.end();
      if (selectionRef.current.isCurrent(token)) setApplying(false);
    }
  }, [plan, detail, confirmOverlay, confirmOpen, applying, say]);

  const onFile = useCallback(async (file: { name: string; text: string }) => {
    setImportText(file.text);
    setImportFileName(file.name);
    setImportFailure(null);
    setImportPreview(parseRecipeImport(file.text));
  }, []);

  const doImport = useCallback(async () => {
    if (importText === null || importInFlightRef.current) return;
    const recipe = importRecipeObject(importText);
    if (recipe === null) {
      setImportFailure('Recipe file is not a JSON object; nothing was imported.');
      return;
    }
    importInFlightRef.current = true;
    setImporting(true);
    try {
      const result = await importRecipe(recipe);
      if (result.ok) {
        say(`Imported recipe ${result.value.id}.`);
        setImportPreview(null);
        setImportText(null);
        setImportFileName(null);
        void reload();
      } else {
        setImportFailure(result.serverMessage ?? result.failure.message);
      }
    } finally {
      importInFlightRef.current = false;
      setImporting(false);
    }
  }, [importText, reload, say]);

  return (
    <RecipesView
      recipes={recipes}
      requiresById={requiresById}
      failure={failure}
      scopes={scopes}
      detail={detail}
      detailFailure={detailFailure}
      detailLoading={detailLoading}
      openedId={openedId}
      plan={plan}
      planFailure={planFailure}
      planning={planning}
      confirmOpen={confirmOpen}
      confirmOverlay={confirmOverlay}
      applying={applying}
      applied={applied}
      applyFailure={applyFailure}
      importFileName={importFileName}
      importPreview={importPreview}
      importFailure={importFailure}
      importing={importing}
      notice={notice}
      onRetry={() => void reload()}
      onOpen={(id) => void open(id)}
      onCloseDetail={() => void open(detail?.id ?? '')}
      onPlan={(id) => void doPlan(id)}
      onBeginApply={() => { confirmReturnRef.current = captureReturnFocus(document); setConfirmOpen(true); setApplyFailure(null); }}
      onCancelApply={() => {
        setConfirmOpen(false);
        const target = confirmReturnRef.current as HTMLElement | null;
        confirmReturnRef.current = null;
        if (target) deferredRestoreReturnFocus(target, null, document);
      }}
      onConfirmOverlay={setConfirmOverlay}
      onConfirmApply={() => void doApply()}
      onFile={(file) => void onFile(file)}
      onImport={() => void doImport()}
      onDismissImport={() => { setImportPreview(null); setImportText(null); setImportFileName(null); setImportFailure(null); }}
      importOpen={importOpen}
      onOpenImport={() => setImportOpen(true)}
      onCloseImport={() => setImportOpen(false)}
    />
  );
}

function AboutView() {
  // Server-paginated licences (web-ui-consistency 3.12, UF-05): the
  // pager shows the true filtered total; page turns fetch the next slice.
  const [entries, setEntries] = useState<LicenceEntryView[] | null>(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState<PagerPageSize>(25);
  const [failure, setFailure] = useState<FailureState | null>(null);
  const reload = useCallback(async () => {
    const result = await getLicences({ limit: pageSize, offset: page * pageSize });
    if (result.ok) { setEntries(result.value.rows); setTotal(result.value.total); setFailure(null); }
    else setFailure(result.failure);
  }, [page, pageSize]);
  useEffect(() => { void reload(); }, [reload]);

  if (failure) {
    return (
      <section className="panel" aria-labelledby="about-heading">
        <h2 id="about-heading">About</h2>
        <FailureView failure={failure} onRetry={() => void reload()} />
        <p>Licence entries are unavailable in this deployment.</p>
      </section>
    );
  }
  if (entries === null) {
    return (
      <section className="panel" aria-labelledby="about-heading">
        <h2 id="about-heading">About</h2>
        <SkeletonRows label="Loading licences…" />
      </section>
    );
  }
  return (
    <section className="panel" aria-labelledby="about-heading">
      <h2 id="about-heading" className="page-title">About — third-party licences</h2>
      {entries.length === 0 && total === 0 ? <p className="ov-muted">No third-party components are bundled.</p> : (
        <>
        <p className="ov-meta">{total} package{total === 1 ? '' : 's'} bundled, with their licences.</p>
        <table className="gb-table licences-table">
          <thead>
            <tr><th scope="col">Name</th><th scope="col">Version</th><th scope="col">Licence</th></tr>
          </thead>
          <tbody>
            {entries.map((e) => (
              <tr key={`${e.name}@${e.version}`}>
                <td data-label="Name">{e.name}</td><td data-label="Version">{e.version}</td><td data-label="Licence">{e.license}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <Pager total={total} page={page} pageSize={pageSize} onPageChange={setPage} onPageSizeChange={(size) => { setPageSize(size); setPage(0); }} />
        </>
      )}
    </section>
  );
}

function setHas(set: ReadonlySet<string>, key: string): boolean {
  return set.has(key);
}

function TasksView({
  projectId, onTasksLoaded, focusTaskId, onNotice, initialFilter, newTaskOpen, onNewTaskOpenChange,
}: {
  projectId: string;
  onTasksLoaded: (tasks: TaskSummary[]) => void;
  /** Task whose detail sheet opens when the list loads (dashboard/palette deep link). */
  focusTaskId?: string | null;
  onNotice?: (text: string) => void;
  /**
   * State to seed the filter with (M10-05 correction: a dashboard
   * board "view in Tasks" click). Seeded once on mount — the normal
   * chips and Clear search still work after that.
   */
  initialFilter?: StateFilter;
  /** M11-04: New-task dialog open state, owned by App so the palette can open it. */
  newTaskOpen?: boolean;
  onNewTaskOpenChange?: (open: boolean) => void;
}) {
  // Server paging + server filtering (web-ui-consistency 2.6/3.1):
  // page state lives with the container so page turns fetch the next
  // filtered slice; changing the state filter or search text resets
  // to the first page, and the pager total is the filtered total.
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState<PagerPageSize>(25);
  const [filter, setFilter] = useState<StateFilter>(initialFilter ?? 'all');
  const [query, setQuery] = useState('');
  const pageArg = useMemo(
    () => ({
      limit: pageSize,
      offset: page * pageSize,
      ...(filter !== 'all' ? { status: filter } : {}),
      ...(query.trim() !== '' ? { q: query.trim() } : {}),
    }),
    [page, pageSize, filter, query],
  );
  const { tasks, taskTotal, failure, reload } = useTasks(projectId, onTasksLoaded, pageArg);
  const [sheetTask, setSheetTask] = useState<TaskSummary | null>(null);
  const [sheetEditOpen, setSheetEditOpen] = useState(false);
  // R-N01: row ⋯ menu (one open at a time), confirm + toast state.
  const [scopes, setScopes] = useState<readonly string[]>([]);
  const [openMenuTaskId, setOpenMenuTaskId] = useState<string | null>(null);
  const [confirmingLifecycle, setConfirmingLifecycle] = useState<{ task: TaskSummary; action: TaskAction } | null>(null);
  const [lifecycleInFlight, setLifecycleInFlight] = useState<ReadonlySet<string>>(new Set());
  const [lifecycleToast, setLifecycleToast] = useState<string | null>(null);
  const [lifecycleRefusal, setLifecycleRefusal] = useState<string | null>(null);
  const [lifecycleNote, setLifecycleNote] = useState('');
  useEffect(() => { void sessionScopes().then(setScopes); }, []);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);

  // R-N01: row-menu commands. Destructive needs confirmation first;
  // everything else sends directly, then reloads. The action joins
  // the in-flight set before the POST resolves (optimistic disable).
  const lifecycleBodyFor = (taskId: string, action: TaskAction, note?: string): TaskCommandBody => {
    void taskId;
    switch (action.action) {
      case 'cancel': return { command: 'cancel' };
      case 'hold': return { command: 'hold' };
      case 'release-hold': return { command: 'release-hold' };
      case 'hold-draft': return { command: 'hold-draft' };
      case 'mark-ready': return { command: 'mark-ready' };
      case 'pause': return { command: 'pause' };
      case 'resume': return { command: 'resume' };
      case 'retry': return { command: 'retry' };
      case 'request-changes': return { command: 'request-changes', note: note?.trim() ?? '' };
      case 'delete': return { command: 'delete' };
      case 'edit': return { command: 'edit' };
    }
  };
  const sendLifecycle = async (task: TaskSummary, action: TaskAction, note?: string): Promise<void> => {
    const key = `${task.id}:${action.action}`;
    if (setHas(lifecycleInFlight, key)) return;
    setLifecycleInFlight((prev) => new Set(prev).add(key));
    setLifecycleRefusal(null);
    setOpenMenuTaskId(null);
    const result = await postTaskCommand(task.id, lifecycleBodyFor(task.id, action, note));
    setLifecycleInFlight((prev) => { const next = new Set(prev); next.delete(key); return next; });
    if (result.ok) {
      const followUpId = result.value.followUp?.id ?? (result.value.retryOf ? result.value.task?.id : undefined);
      setLifecycleToast(followUpId && action.action !== 'request-changes'
        ? `${action.label} sent for ${task.id}; new task ${followUpId}.`
        : `${action.label} sent for ${task.id}.`);
      setSheetTask((prev) => (prev?.id === task.id ? (result.value.deleted ? null : { ...prev, status: result.value.status ?? prev.status }) : prev));
      void reload();
    } else {
      setLifecycleRefusal(result.serverMessage ?? result.failure.message);
    }
  };
  const handleRowCommand = (task: TaskSummary, actionName: LifecycleActionName): void => {
    const action = taskActions(task.status, scopes, { attempt: task.attempt }).find((a) => a.action === actionName);
    if (!action || action.disabled) return;
    if (action.destructive || action.requiresNote) {
      setLifecycleNote('');
      setConfirmingLifecycle({ task, action });
    } else {
      void sendLifecycle(task, action);
    }
  };
  const toggleMenu = (task: TaskSummary): void => {
    setOpenMenuTaskId((open) => {
      const next = open === task.id ? null : task.id;
      if (next === null) {
        // Esc close (tasks-view.ts onKeyDown): refocus the ⋯ button.
        requestAnimationFrame(() => {
          document.querySelector<HTMLElement>(`[data-lc-menu-for="${task.id}"]`)?.focus();
        });
      }
      return next;
    });
  };
  const openSheetEdit = (task: TaskSummary): void => {
    setSheetEditOpen(true);
    setSheetTask(task);
    setOpenMenuTaskId(null);
  };

  // Deep link (dashboard/palette): once the list loads, open that
  // task's sheet so the handover lands on the same detail surface.
  useEffect(() => {
    if (!focusTaskId || !tasks) return;
    const match = tasks.find((t) => t.id === focusTaskId);
    if (match && sheetTask?.id !== match.id) setSheetTask(match);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusTaskId, tasks]);

  // M11-04: the New-task dialog is reachable from every Tasks state
  // (loading skeleton and empty state included), not just the table.
  const newTaskDialog = newTaskOpen && projectId !== '' ? (
    <NewTaskDialogContainer
      projectId={projectId}
      onClose={() => onNewTaskOpenChange?.(false)}
      onCreated={(taskId) => {
        onNewTaskOpenChange?.(false);
        onNotice?.(`Created ${taskId}.`);
        void reload();
      }}
    />
  ) : null;
  const newTaskButton = projectId !== '' ? (
    <div className="tasks-new-row">
      <NewTaskButton onClick={() => onNewTaskOpenChange?.(true)} />
    </div>
  ) : null;

  if (failure) return <><FailureView failure={failure} onRetry={() => void reload()} />{newTaskDialog}</>;
  if (!tasks) {
    return (
      <>
        <section className="panel" aria-labelledby="tasks-heading">
          <h2 id="tasks-heading">Tasks</h2>
          {newTaskButton}
          <SkeletonRows label="Loading tasks…" />
        </section>
        {newTaskDialog}
      </>
    );
  }
  // Correction 3: a genuinely empty project gets a contextual state
  // (project name + the CLI that fills it), never the generic panel.
  // With no project selected at all, point at project-add instead.
  // web-ui-consistency (web-ui spec "Offset past the end"): an empty
  // filtered page is NOT the genuine-empty state — when the server
  // reports rows exist (taskTotal > 0) render the table view so its
  // pager shows the true total and the user can page back.
  if (tasks.length === 0 && taskTotal === 0) {
    const copy = tasksEmptyCopy(projectId);
    return (
      <>
        <section className="panel tasks-panel" aria-labelledby="tasks-heading">
          <h2 id="tasks-heading">Tasks</h2>
          {newTaskButton}
          <EmptyStateView message={copy.message} hint={copy.hint} />
        </section>
        {newTaskDialog}
      </>
    );
  }
  const resetFilters = (): void => {
    setFilter('all');
    setQuery('');
  };
  return (
    <>
      <TasksTable
        tasks={tasks}
        filter={filter}
        query={query}
        now={now}
        onFilterChange={(f) => { setFilter(f); setPage(0); }}
        onQueryChange={(q) => { setQuery(q); setPage(0); }}
        onOpenTask={(t) => { setSheetEditOpen(false); setSheetTask(t); }}
        onResetFilters={() => { resetFilters(); setPage(0); }}
        onNewTask={projectId !== '' ? () => onNewTaskOpenChange?.(true) : undefined}
        scopes={scopes}
        openMenuTaskId={openMenuTaskId}
        onToggleMenu={toggleMenu}
        onTaskCommand={handleRowCommand}
        onEditTask={openSheetEdit}
        total={taskTotal}
        page={page}
        pageSize={pageSize}
        onPageChange={setPage}
        onPageSizeChange={(size) => { setPageSize(size); setPage(0); }}
        serverFiltered
      />
      {confirmingLifecycle ? (
        <div className="lc-confirm" role="alertdialog" aria-label={`Confirm ${confirmingLifecycle.action.label.toLowerCase()} for ${confirmingLifecycle.task.id}`}>
          <p>
            {confirmingLifecycle.action.action === 'request-changes'
              ? `Request changes on ${confirmingLifecycle.task.id}? This rejects the task and creates a follow-up task.`
              : (confirmingLifecycle.action.confirmText ?? `${confirmingLifecycle.action.label} ${confirmingLifecycle.task.id}?`)}
          </p>
          {confirmingLifecycle.action.action === 'request-changes' ? (
            <>
              <label htmlFor="lc-lifecycle-note">Note (required)</label>
              <textarea
                id="lc-lifecycle-note"
                className="lc-note-input"
                value={lifecycleNote}
                onChange={(e) => setLifecycleNote(e.target.value)}
                placeholder="What must change?"
              />
              <p>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={lifecycleNote.trim() === '' || setHas(lifecycleInFlight, `${confirmingLifecycle.task.id}:request-changes`)}
                  onClick={() => {
                    const { task, action } = confirmingLifecycle;
                    const note = lifecycleNote;
                    setConfirmingLifecycle(null);
                    void sendLifecycle(task, action, note);
                  }}
                >
                  Confirm request changes
                </button>{' '}
                <button type="button" onClick={() => setConfirmingLifecycle(null)}>Cancel</button>
              </p>
            </>
          ) : (
            <p>
              <button
                type="button"
                className="btn btn-primary"
                disabled={setHas(lifecycleInFlight, `${confirmingLifecycle.task.id}:${confirmingLifecycle.action.action}`)}
                onClick={() => {
                  const { task, action } = confirmingLifecycle;
                  setConfirmingLifecycle(null);
                  void sendLifecycle(task, action);
                }}
              >
                Confirm {confirmingLifecycle.action.action === 'delete' ? 'delete' : confirmingLifecycle.action.label.toLowerCase()}
              </button>{' '}
              <button type="button" onClick={() => setConfirmingLifecycle(null)}>Cancel</button>
            </p>
          )}
        </div>
      ) : null}
      {lifecycleRefusal ? <p role="alert" className="review-refusal">{lifecycleRefusal}</p> : null}
      {lifecycleToast ? (
        <div className="lc-toast" role="status">
          <span>{lifecycleToast}</span>{' '}
          <button type="button" aria-label="Dismiss notification" onClick={() => setLifecycleToast(null)}>×</button>
        </div>
      ) : null}
      {sheetTask ? (
        <TaskSheetContainer task={sheetTask} onClose={() => { setSheetTask(null); setSheetEditOpen(false); }}>
          <TaskSheetActions
            key={`${sheetTask.id}:${sheetTask.status}`}
            task={sheetTask}
            scopes={scopes}
            editOpen={sheetEditOpen}
            onEditOpenChange={setSheetEditOpen}
            allTasks={tasks ?? []}
            onNotice={onNotice ?? (() => undefined)}
            onDone={() => { setSheetTask(null); setSheetEditOpen(false); void reload(); }}
            onLifecycleDone={(text) => { setLifecycleToast(text); void reload(); }}
            onInFlightChange={(key, flying) => {
              setLifecycleInFlight((prev) => {
                const next = new Set(prev);
                if (flying) next.add(key); else next.delete(key);
                return next;
              });
            }}
          />
        </TaskSheetContainer>
      ) : null}
      {newTaskDialog}
    </>
  );
}

/**
 * Sheet actions (m12-review-workflow task 1.1): the local review
 * workflow from the Approvals view (local-scope gate +
 * confirm-then-one-POST) offered inline — pass/fail verdicts for
 * tasks awaiting review, local integration for reviewed tasks.
 * Nothing sends before explicit confirmation; server refusals render
 * verbatim. Protected-branch merge stays fenced (owner with git,
 * ADR-028) and is never sent or implied here. The sheet stays
 * read-only otherwise.
 *
 * Extended (R-N01, f7d3b67e): the owner lifecycle bar — buttons from
 * the pure `taskActions` matrix, confirm step for cancel/delete,
 * request-changes note form, and an inline edit form whose server
 * refusals (incl. dependency cycle errors) render verbatim.
 */
function TaskSheetActions({
  task, onNotice, onDone, scopes: scopesProp, editOpen, onEditOpenChange, allTasks,
  onLifecycleDone, onInFlightChange,
}: {
  task: TaskSummary;
  onNotice: (text: string) => void;
  onDone: () => void;
  /** Session scopes (TasksView-owned); fetched here when absent. */
  scopes?: readonly string[];
  editOpen?: boolean;
  onEditOpenChange?: (open: boolean) => void;
  /** Same-project tasks for the dependency picker in the edit form. */
  allTasks?: readonly TaskSummary[];
  /** Owner lifecycle command finished (TasksView toast + reload). */
  onLifecycleDone?: (text: string) => void;
  /** Report an in-flight lifecycle action key to the row-menu set. */
  onInFlightChange?: (key: string, flying: boolean) => void;
}) {
  const [fetchedScopes, setFetchedScopes] = useState<readonly string[]>([]);
  const scopes = scopesProp ?? fetchedScopes;
  const [confirming, setConfirming] = useState<'pass' | 'fail' | 'integrate' | null>(null);
  const [confirmLifecycle, setConfirmLifecycle] = useState<TaskAction | null>(null);
  const [refusal, setRefusal] = useState<string | null>(null);
  const [inFlight, setInFlight] = useState(false);
  const returnRef = useRef<Element | null>(null);
  const [requestNote, setRequestNote] = useState('');
  const [editTitle, setEditTitle] = useState('');
  const [editObjective, setEditObjective] = useState('');
  const [editAcceptance, setEditAcceptance] = useState('');
  const [editRole, setEditRole] = useState('');
  const [editDependsOn, setEditDependsOn] = useState('');
  const [editSaving, setEditSaving] = useState(false);
  const [editLoaded, setEditLoaded] = useState(false);
  const showEdit = editOpen ?? false;
  useEffect(() => {
    if (scopesProp === undefined) void sessionScopes().then(setFetchedScopes);
  }, [scopesProp]);
  // Prefill the edit form from the server detail (the summary lacks
  // objective/acceptance today).
  useEffect(() => {
    if (!showEdit || editLoaded) return;
    let cancelled = false;
    void (async () => {
      const result = await getTask(task.id);
      if (cancelled) return;
      if (result.ok) {
        setEditTitle(result.value.title ?? '');
        setEditObjective(result.value.objective ?? '');
        setEditAcceptance(result.value.acceptanceCriteria ?? '');
        setEditDependsOn((result.value.dependencies ?? []).join(', '));
      } else {
        setEditTitle(task.title ?? '');
        setEditObjective(task.objective ?? '');
        setEditAcceptance('');
        setEditDependsOn((task.dependencies ?? []).join(', '));
      }
      setEditLoaded(true);
    })();
    return () => { cancelled = true; };
  }, [showEdit, editLoaded, task.id, task.title, task.objective, task.dependencies]);

  const isReviewable = task.status === 'awaiting-review' || task.status === 'reviewed';
  const actions = taskActions(task.status, scopes, { attempt: task.attempt });
  const hasLifecycle = actions.length > 0 || showEdit;
  if (!isReviewable && !hasLifecycle) return null;
  const local = scopes.includes('local');
  if (!local) {
    return (
      <p className="note">
        Your session cannot act on this task locally (needs local scope). This task is shown for review only.
      </p>
    );
  }

  const finishLifecycle = (action: TaskAction, result: Awaited<ReturnType<typeof postTaskCommand>>): void => {
    if (result.ok) {
      const followUpId = result.value.followUp?.id
        ?? (action.action === 'retry' ? result.value.task?.id : undefined);
      const text = followUpId
        ? `${action.label} sent for ${task.id}; new task ${followUpId}.`
        : `${action.label} sent for ${task.id}.`;
      setRefusal(null);
      setConfirmLifecycle(null);
      if (action.action === 'delete') {
        onDone();
      } else if (onLifecycleDone) {
        onLifecycleDone(text);
      } else {
        onNotice(text);
        onDone();
      }
    } else {
      setRefusal(result.serverMessage ?? result.failure.message);
    }
  };
  const sendLifecycle = async (action: TaskAction, note?: string): Promise<void> => {
    if (inFlight) return;
    setInFlight(true);
    const key = `${task.id}:${action.action}`;
    onInFlightChange?.(key, true);
    let result: Awaited<ReturnType<typeof postTaskCommand>>;
    switch (action.action) {
      case 'cancel': result = await postTaskCommand(task.id, { command: 'cancel' }); break;
      case 'hold': result = await postTaskCommand(task.id, { command: 'hold' }); break;
      case 'release-hold': result = await postTaskCommand(task.id, { command: 'release-hold' }); break;
      case 'hold-draft': result = await postTaskCommand(task.id, { command: 'hold-draft' }); break;
      case 'mark-ready': result = await postTaskCommand(task.id, { command: 'mark-ready' }); break;
      case 'pause': result = await postTaskCommand(task.id, { command: 'pause' }); break;
      case 'resume': result = await postTaskCommand(task.id, { command: 'resume' }); break;
      case 'retry': result = await postTaskCommand(task.id, { command: 'retry' }); break;
      case 'request-changes': result = await postTaskCommand(task.id, { command: 'request-changes', note: (note ?? '').trim() }); break;
      case 'delete': result = await postTaskCommand(task.id, { command: 'delete' }); break;
      case 'edit': result = await postTaskCommand(task.id, { command: 'edit' }); break;
    }
    onInFlightChange?.(key, false);
    setInFlight(false);
    finishLifecycle(action, result);
  };
  const confirmReview = async (verdict: 'pass' | 'fail'): Promise<void> => {
    if (inFlight) return;
    setInFlight(true);
    const result = await postTaskCommand(task.id, { command: 'review', verdict });
    setInFlight(false);
    setConfirming(null);
    if (result.ok) {
      setRefusal(null);
      onNotice(`Local review recorded for ${task.id}: ${result.value.status}.`);
      onDone();
    } else {
      setRefusal(result.serverMessage ?? result.failure.message);
    }
  };
  const confirmIntegrate = async (): Promise<void> => {
    if (inFlight) return;
    setInFlight(true);
    const result = await postTaskCommand(task.id, { command: 'integrate' });
    setInFlight(false);
    setConfirming(null);
    if (result.ok) {
      setRefusal(null);
      const short = typeof result.value.mergeSha === 'string' && result.value.mergeSha !== '' ? result.value.mergeSha.slice(0, 7) : '';
      onNotice(`Local integration recorded for ${task.id}: ${result.value.status}${short !== '' ? ` · ${short}` : ''}.`);
      onDone();
    } else {
      setRefusal(result.serverMessage ?? result.failure.message);
    }
  };
  const confirmCurrent = (): void => {
    if (confirming === 'integrate') void confirmIntegrate();
    else if (confirming !== null) void confirmReview(confirming);
  };
  const beginConfirm = (kind: 'pass' | 'fail' | 'integrate'): void => {
    returnRef.current = captureReturnFocus(document);
    setRefusal(null);
    setConfirming(kind);
  };
  const cancelConfirm = (): void => {
    setConfirming(null);
    setRefusal(null);
    const target = returnRef.current as HTMLElement | null;
    returnRef.current = null;
    if (target) deferredRestoreReturnFocus(target, null, document);
  };
  const openEdit = (): void => {
    setRefusal(null);
    setConfirmLifecycle(null);
    setEditLoaded(false);
    onEditOpenChange?.(true);
    if (onEditOpenChange === undefined) {
      // Standalone sheet (no TasksView owner): nothing more to do —
      // the form renders from `showEdit` only when the owner passes it.
    }
  };
  const saveEdit = async (): Promise<void> => {
    if (editSaving) return;
    setEditSaving(true);
    setRefusal(null);
    const dependsOn = editDependsOn.split(',').map((s) => s.trim()).filter((s) => s !== '');
    const result = await postTaskCommand(task.id, {
      command: 'edit',
      title: editTitle.trim() === '' ? undefined : editTitle.trim(),
      objective: editObjective.trim() === '' ? undefined : editObjective.trim(),
      acceptance: editAcceptance.trim() === '' ? undefined : editAcceptance.trim(),
      dependsOn,
      role: editRole.trim() === '' ? undefined : editRole.trim(),
    });
    setEditSaving(false);
    if (result.ok) {
      setRefusal(null);
      onEditOpenChange?.(false);
      onLifecycleDone?.(`Task ${task.id} updated.`);
    } else {
      // Server refusals render verbatim — incl. `dependency cycle: a -> b -> a`.
      setRefusal(result.serverMessage ?? result.failure.message);
    }
  };

  const lifecycleBar = (
    <div className="lc-actions">
      {actions.map((a) => (
        <button
          key={a.action}
          type="button"
          disabled={a.disabled === true || inFlight}
          title={a.disabledReason}
          className={a.destructive ? 'lc-destructive' : undefined}
          onClick={() => {
            setRefusal(null);
            if (a.action === 'edit') {
              openEdit();
              return;
            }
            if (a.action === 'request-changes') {
              setRequestNote('');
              setConfirmLifecycle(a);
              return;
            }
            if (a.destructive) {
              setConfirmLifecycle(a);
              return;
            }
            void sendLifecycle(a);
          }}
        >
          {a.disabled ? `${a.label} — ${a.disabledReason}` : a.label}
        </button>
      ))}
    </div>
  );

  const lifecycleConfirmDialog = confirmLifecycle ? (
    <div className="lc-confirm">
      <p>
        {confirmLifecycle.action === 'request-changes'
          ? `Request changes on ${task.id}? This rejects the task and creates follow-up task ${nextFollowUpId(task.id, (allTasks ?? []).map((t) => t.id))}.`
          : (confirmLifecycle.confirmText ?? `${confirmLifecycle.label} ${task.id}?`)}
      </p>
      {confirmLifecycle.action === 'request-changes' ? (
        <>
          <label htmlFor={`lc-request-note-${task.id}`}>Note (required)</label>
          <textarea
            id={`lc-request-note-${task.id}`}
            className="lc-note-input"
            value={requestNote}
            onChange={(e) => setRequestNote(e.target.value)}
            placeholder="What must change?"
          />
          <p>
            <button
              type="button"
              className="btn btn-primary"
              disabled={inFlight || requestNote.trim() === ''}
              onClick={() => void sendLifecycle(confirmLifecycle, requestNote)}
            >
              {inFlight ? 'Sending…' : 'Confirm request changes'}
            </button>{' '}
            <button type="button" disabled={inFlight} onClick={() => { setConfirmLifecycle(null); setRequestNote(''); }}>Cancel</button>
          </p>
        </>
      ) : (
        <p>
          <button
            type="button"
            className="btn btn-primary"
            disabled={inFlight}
            onClick={() => void sendLifecycle(confirmLifecycle)}
          >
            {inFlight ? 'Sending…' : confirmLifecycle.action === 'delete' ? 'Confirm delete' : `Confirm ${confirmLifecycle.label.toLowerCase()}`}
          </button>{' '}
          <button type="button" disabled={inFlight} onClick={() => setConfirmLifecycle(null)}>Cancel</button>
        </p>
      )}
    </div>
  ) : null;

  const editForm = showEdit ? (
    <ModalDialog
      labelledBy={`lc-edit-heading-${task.id}`}
      title={`Edit ${task.id}`}
      onClose={() => onEditOpenChange?.(false)}
      onSubmit={() => { void saveEdit(); }}
    >
      <label className="field-label" htmlFor={`lc-edit-title-${task.id}`}>Title</label>
      <input id={`lc-edit-title-${task.id}`} value={editTitle} onChange={(e) => setEditTitle(e.target.value)} />
      <label className="field-label" htmlFor={`lc-edit-objective-${task.id}`}>Objective</label>
      <textarea id={`lc-edit-objective-${task.id}`} value={editObjective} onChange={(e) => setEditObjective(e.target.value)} />
      <label className="field-label" htmlFor={`lc-edit-acceptance-${task.id}`}>Acceptance criteria</label>
      <textarea id={`lc-edit-acceptance-${task.id}`} value={editAcceptance} onChange={(e) => setEditAcceptance(e.target.value)} />
      <label className="field-label" htmlFor={`lc-edit-role-${task.id}`}>Role</label>
      <select id={`lc-edit-role-${task.id}`} value={editRole} onChange={(e) => setEditRole(e.target.value)}>
        <option value="">(unchanged)</option>
        <option value="worker">worker</option>
        <option value="architect">architect</option>
        <option value="reviewer">reviewer</option>
      </select>
      <label className="field-label" htmlFor={`lc-edit-deps-${task.id}`}>Depends on (comma-separated task ids)</label>
      <input
        id={`lc-edit-deps-${task.id}`}
        value={editDependsOn}
        onChange={(e) => setEditDependsOn(e.target.value)}
        placeholder="task ids, same project"
      />
      <p>
        <button type="submit" className="btn btn-primary" disabled={editSaving}>
          {editSaving ? 'Saving…' : 'Save changes'}
        </button>{' '}
        <button type="button" disabled={editSaving} onClick={() => onEditOpenChange?.(false)}>Cancel</button>
      </p>
      {refusal ? <p role="alert" className="review-refusal">{refusal}</p> : null}
    </ModalDialog>
  ) : null;

  if (confirming) {
    const label = confirming === 'integrate'
      ? `Integrate ${task.id} (${taskTitle(task)}) into ai/integration? This merges the reviewed task branch into ai/integration; it is not a protected-branch merge approval.`
      : `${confirming === 'pass' ? 'Pass' : 'Fail'} review ${task.id} (${taskTitle(task)})? This records a local review verdict; it is not a protected-branch merge approval.`;
    return (
      <>
        {lifecycleBar}
        {lifecycleConfirmDialog}
        {editForm}
        <span>{label} </span>
        <button type="button" className="btn btn-primary" autoFocus disabled={inFlight} onClick={confirmCurrent}>
          {inFlight ? 'Recording…' : 'Confirm'}
        </button>
        <button type="button" disabled={inFlight} onClick={cancelConfirm}>Cancel</button>
        {refusal ? <p role="alert" className="review-refusal">{refusal}</p> : null}
      </>
    );
  }
  return (
    <>
      {lifecycleBar}
      {lifecycleConfirmDialog}
      {editForm}
      {isReviewable ? (
        task.status === 'awaiting-review' ? (
          <>
            <button type="button" className="btn btn-primary" onClick={() => beginConfirm('pass')}>Pass review {task.id}</button>
            <button type="button" onClick={() => beginConfirm('fail')}>Fail review {task.id}</button>
          </>
        ) : (
          <button type="button" className="btn btn-primary" onClick={() => beginConfirm('integrate')}>Integrate into ai/integration {task.id}</button>
        )
      ) : null}
      {refusal && !showEdit ? <p role="alert" className="review-refusal">{refusal}</p> : null}
    </>
  );
}

function App() {
  const [section, setSection] = useState<SectionId>('dashboard');
  // Correction 3: seed from the remembered choice; AppShell reconciles
  // it against the registry on load (stale → first project; none → '').
  const [projectId, setProjectId] = useState<string>(() => readStoredProject() ?? '');
  const [summary, setSummary] = useState('');
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [paletteMode, setPaletteMode] = useState<'palette' | 'search'>('palette');
  const [knownTasks, setKnownTasks] = useState<TaskSummary[] | null>(null);
  const [connection, setConnection] = useState<ConnectionState>('checking');
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  // M10-05 correction: a dashboard board "view in Tasks" click asks
  // for that state; consumed by TasksView as its initial filter below.
  const [tasksStateRequest, setTasksStateRequest] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [projectsNonce, setProjectsNonce] = useState(0);
  // M11-04: the New-task dialog is App-owned so the command palette
  // can open it; it renders inside the Tasks view (which owns the
  // list reload after a create).
  const [newTaskOpen, setNewTaskOpen] = useState(false);
  // m12 task 1.1: project registration is a local-scope write. The
  // shell disables the action when this session lacks `local` (the
  // controller still authorises every POST — presentation only).
  const [projectRegistrationDisabledReason, setProjectRegistrationDisabledReason] = useState<string | null>(
    'Checking session scope…',
  );
  // R-N03: the Projects page Register button opens the switcher form
  // (in AppShell) by bumping this nonce — one registration flow only.
  const [registrationRequest, setRegistrationRequest] = useState(0);
  useEffect(() => {
    let cancelled = false;
    void sessionScopes().then((scopes) => {
      if (cancelled) return;
      setProjectRegistrationDisabledReason(
        scopes.includes('local')
          ? null
          : 'Project registration needs a session with local scope. Re-run `devweft ui` to open a fresh session.',
      );
    });
    return () => { cancelled = true; };
  }, []);

  // M10-04 unsaved-roles guard: the Roles container reports dirtiness
  // upward; navigation away opens the container's guard banner instead
  // of silently discarding the draft.
  const [rolesDirty, setRolesDirty] = useState(false);
  const [rolesGuardOpen, setRolesGuardOpen] = useState(false);
  const [pendingSection, setPendingSection] = useState<SectionId | null>(null);
  // Task the user asked to open while the guard was up (palette/dashboard).
  const [pendingTaskId, setPendingTaskId] = useState<string | null>(null);
  // M12-01 deep-link: the Setup step a dashboard control asked for
  // (e.g. TokenEconomizer → Agent plugins). Consumed by SetupWizard
  // as `initialStep` on mount; cleared once spent so ordinary Setup
  // visits resume at the durable progress step. Guarded navigation
  // defers it via `pendingSetupStep` like `pendingTaskId`.
  const [setupStepRequest, setSetupStepRequest] = useState<SetupStepId | null>(null);
  const [pendingSetupStep, setPendingSetupStep] = useState<SetupStepId | null>(null);
  const stableRolesDirty = useCallback((dirty: boolean) => setRolesDirty(dirty), []);
  const selectSectionForce = useCallback((id: SectionId) => {
    setSection(id);
    setSelectedTaskId(null);
    // A forced/internal navigation never inherits a stale dashboard
    // "view in Tasks in state" request (M10-05) or setup deep-link.
    setTasksStateRequest(null);
    setSetupStepRequest(null);
    setPendingSetupStep(null);
    setRolesGuardOpen(false);
    setPendingSection(null);
    setPendingTaskId(null);
    setRolesDirty(false);
  }, []);
  const selectSection = useCallback((id: SectionId) => {
    if (rolesGuardNeeded(id, rolesDirty)) {
      setPendingSection(id);
      setRolesGuardOpen(true);
      return;
    }
    selectSectionForce(id);
  }, [rolesDirty, selectSectionForce]);
  const { toasts, push: pushToast, pause: pauseToast, resume: resumeToast } = useToasts();
  const { theme, toggle: toggleTheme } = useTheme();
  const reducedMotion = useReducedMotion() ?? false;

  const stableSummary = useCallback((text: string) => setSummary(text), []);
  const stableNotice = useCallback((text: string) => pushToast(text), [pushToast]);
  // Global search (§4.2): a file hit opens Projects → project detail on
  // its Files tab at that path. Spent once the detail page mounts it.
  const [projectFileRequest, setProjectFileRequest] = useState<{ projectId: string; path: string } | null>(null);
  const openProjectFile = useCallback((path: string) => {
    if (projectId === '') { pushToast(path); return; }
    setProjectFileRequest({ projectId, path });
    selectSection('projects');
  }, [projectId, selectSection, pushToast]);
  // The request is spent by the detail page itself once it has opened
  // the Files tab at the path (ProjectsPage reports back), so it cannot
  // be cleared before the projects list has loaded and mounted it.
  const clearProjectFileRequest = useCallback(() => setProjectFileRequest(null), []);
  const stableTasksLoaded = useCallback((tasks: TaskSummary[]) => setKnownTasks(tasks), []);

  // Seed the theme before first paint decisions (data-theme on <html>).
  useEffect(() => { initialTheme(); }, []);

  // Connection probe: any HTTP response from /v1/version means the
  // controller is reachable; a fetch rejection means unreachable.
  // Re-probed on browser online/offline and after project loads.
  const probe = useCallback(async () => {
    try {
      const res = await fetch('/v1/version', { headers: { accept: 'application/json' } });
      setConnection(res.status >= 500 ? 'unreachable' : 'online');
    } catch {
      setConnection('unreachable');
    }
  }, []);
  useEffect(() => {
    void probe();
    const onOnline = () => void probe();
    const onOffline = () => setConnection('unreachable');
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [probe]);

  // Ctrl/Cmd-K opens the palette from anywhere (unchanged); `/` outside
  // a text field opens the same dialog in global-search mode (§4.1).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteMode('palette');
        setPaletteOpen((open) => !open);
        return;
      }
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (target !== null) {
        const tag = target.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable) return;
      }
      if (paletteOpen) return;
      e.preventDefault();
      setPaletteMode('search');
      setPaletteOpen(true);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [paletteOpen]);

  const openTask = useCallback((taskId: string) => {
    // Review correction: palette/dashboard task navigation must honour
    // the unsaved-roles guard instead of bypassing it with setSection.
    if (rolesGuardNeeded('tasks', rolesDirty)) {
      setPendingSection('tasks');
      setPendingTaskId(taskId);
      setRolesGuardOpen(true);
      return;
    }
    setSelectedTaskId(taskId);
    setTasksStateRequest(null);
    setSection('tasks');
    // D1: with no project selected there is no list to fetch (the
    // Tasks view shows its no-project guidance); never issue the
    // doomed project-less request.
    if (knownTasks === null && projectId !== '') {
      void listTasks(projectId, { limit: 100 }).then((r) => {
        if (r.ok) setKnownTasks(r.value.rows);
      });
    }
  }, [knownTasks, projectId, rolesDirty]);

  const retryView = useCallback(() => {
    setReloadNonce((n) => n + 1);
    setTasksStateRequest(null);
    void probe();
  }, [probe]);

  // M11-04 palette action: New task honours the unsaved-roles guard
  // like every other navigation, then lands on Tasks with the dialog
  // open (the dialog itself needs a project; with none selected the
  // Tasks view shows no create control and the hint copy stands).
  const openNewTask = useCallback(() => {
    if (rolesGuardNeeded('tasks', rolesDirty)) {
      setPendingSection('tasks');
      setRolesGuardOpen(true);
      return;
    }
    setSelectedTaskId(null);
    setTasksStateRequest(null);
    setSection('tasks');
    setNewTaskOpen(true);
  }, [rolesDirty]);

  const panelTransition = transitionFor(SPRING_PRESETS.panel!, reducedMotion);

  // M12-01: the TokenEconomizer empty-state control. Same
  // unsaved-roles guard as every other navigation — a dirty Roles
  // draft defers the deep-link to the guard banner instead of
  // silently discarding it; otherwise switch to Setup viewed on the
  // Agent plugins step. The wizard preserves durable progress
  // (see `viewProgressAtStep`).
  const openSetupStep = useCallback((step: SetupStepId) => {
    if (rolesGuardNeeded('setup', rolesDirty)) {
      setPendingSection('setup');
      setPendingSetupStep(step);
      setRolesGuardOpen(true);
      return;
    }
    setSetupStepRequest(step);
    setSection('setup');
  }, [rolesDirty]);

  const viewInTasksInState = useCallback((state: string) => {
    // Same unsaved-roles guard as openTask/selectSection: never bypass
    // a dirty draft with a direct setSection (M10-04 correction). The
    // dashboard is unreachable while the guard is up, so the guarded
    // branch simply defers to the guard banner.
    if (rolesGuardNeeded('tasks', rolesDirty)) {
      setPendingSection('tasks');
      setRolesGuardOpen(true);
      return;
    }
    setTasksStateRequest(state);
    setSection('tasks');
  }, [rolesDirty]);

  // First-run banner (M10-03): discovery is probed once for the
  // dashboard; while it loads or fails, no banner is shown (the pure
  // decision lives in `firstRunBannerVisible`).
  const [discoveryForBanner, setDiscoveryForBanner] = useState<DiscoveryReport | null>(null);
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const result = await getDiscovery();
      if (!cancelled && result.ok) setDiscoveryForBanner(result.value);
    })();
    return () => { cancelled = true; };
  }, []);
  const showSetupBanner = firstRunBannerVisible(discoveryForBanner);

  const selectProject = (id: string) => {
    const next = id.trim();
    setTasksStateRequest(null);
    setProjectId(next);
    // Correction 3: remember the choice (empty = no selection,
    // never overwrite the stored id with '').
    if (next) rememberProject(next);
    setKnownTasks(null);
    void probe();
  };

  const view = (() => {
    if (section === 'dashboard') {
      return (
        <DashboardView
          key={`dash-${reloadNonce}-${projectId}`}
          projectId={projectId}
          onOpenTask={openTask}
          onViewTasksInState={viewInTasksInState}
          onOpenSetupStep={openSetupStep}
          onOpenProject={() => setRegistrationRequest((n) => n + 1)}
          onStartIdea={() => setSection('idea')}
          setupBanner={showSetupBanner ? { onOpenSetup: () => setSection('setup') } : null}
        />
      );
    }
    if (section === 'idea') return <IdeationPanel projectId={projectId} />;
    if (section === 'projects') {
      return (
        <ProjectsPage
          key={`projects-${reloadNonce}-${projectsNonce}`}
          projectId={projectId}
          onSelectProject={selectProject}
          onOpenRegistration={() => setRegistrationRequest((n) => n + 1)}
          onToast={stableNotice}
          onProjectRemoved={() => setReloadNonce((n) => n + 1)}
          onOpenTask={openTask}
          fileRequest={projectFileRequest}
          onFileRequestSpent={clearProjectFileRequest}
        />
      );
    }
    if (section === 'agents') {
      return <AgentsPage key={`agents-${reloadNonce}`} onOpenTask={openTask} projectId={projectId} />;
    }
    if (section === 'vault') {
      return <VaultContainer onNotice={stableNotice} />;
    }
    if (section === 'providers') {
      return (
        <ProvidersHub
          key={`providers-${reloadNonce}`}
          onOpenVault={() => setSection('vault')}
          onNotice={stableNotice}
        />
      );
    }
    if (section === 'accounts') {
      return (
        <AccountsHub
          key={`accounts-${reloadNonce}`}
          onNotice={stableNotice}
        />
      );
    }
    if (section === 'setup') {
      return (
        <SetupWizard
          key={`setup-${reloadNonce}-${setupStepRequest ?? 'resume'}`}
          initialStep={setupStepRequest ?? undefined}
          // The request is spent on mount: clear it so a remount
          // (reloadNonce) resumes at the durable step instead of
          // re-jumping to the deep-linked one (M12-01).
          onMounted={() => setSetupStepRequest(null)}
          onOpenVault={() => setSection('vault')}
          onNotice={stableNotice}
        />
      );
    }
    if (section === 'tasks') {
      return (
        <TasksView
          key={`tasks-${reloadNonce}-${tasksStateRequest ?? 'all'}`}
          projectId={projectId}
          onTasksLoaded={stableTasksLoaded}
          focusTaskId={selectedTaskId}
          onNotice={stableNotice}
          initialFilter={normalizeStateFilter(tasksStateRequest)}
          newTaskOpen={newTaskOpen}
          onNewTaskOpenChange={setNewTaskOpen}
        />
      );
    }
    if (section === 'logs') return <LogsView onSummary={stableSummary} />;
    if (section === 'approvals') return <ApprovalsView projectId={projectId} onNotice={stableNotice} />;
    if (section === 'settings') {
      return (
        <>
          <SettingsView projectId={projectId} />
          <ArchitecturePanel />
          <RecoveryPanel />
        </>
      );
    }
    if (section === 'security') return <SecurityView />;
    if (section === 'device') return <DeviceView />;
    if (section === 'local') return <LocalModelsView />;
    if (section === 'knowledge') {
      return (
        <>
          <KnowledgeSearchContainer projectId={projectId} />
          <DesignCompanionsContainer />
        </>
      );
    }
    if (section === 'learn') return <LearnContainer projectId={projectId} />;
    if (section === 'skills') return <SkillsView onNotice={stableNotice} />;
    if (section === 'models') return <ModelsContainer onNotice={stableNotice} />;
    if (section === 'plugins') return <PluginsContainer onNotice={stableNotice} />;
    if (section === 'roles') {
      return (
        <RolesContainer
          onNotice={stableNotice}
          onDirtyChange={stableRolesDirty}
          guardOpen={rolesGuardOpen}
          onStay={() => {
            // Staying discards any deferred destination (M12-01
            // setup deep-link included), mirroring pendingTaskId.
            setRolesGuardOpen(false);
            setPendingSection(null);
            setPendingTaskId(null);
            setPendingSetupStep(null);
          }}
          onLeave={() => {
            const next = pendingSection;
            const task = pendingTaskId;
            const setupStep = pendingSetupStep;
            setRolesGuardOpen(false);
            setPendingSection(null);
            setPendingTaskId(null);
            setPendingSetupStep(null);
            setRolesDirty(false);
            if (next) {
              selectSectionForce(next);
              // Honour the task the user actually asked to open.
              if (task !== null) setSelectedTaskId(task);
              // Honour a deferred M12-01 setup deep-link.
              if (setupStep !== null) setSetupStepRequest(setupStep);
            }
          }}
        />
      );
    }
    if (section === 'recipes') return <RecipesContainer onNotice={stableNotice} />;
    if (section === 'about') return <AboutView />;
    // Every SectionId is live (M12 #104): the switch above is
    // exhaustive, so an unknown section falls through to null rather
    // than a placeholder. The sections-live regression test pins
    // SECTION_IDS ⊆ LIVE_SECTION_IDS and the per-section mounts.
    return null;
  })();

  return (
    <>
      <AppShell
        section={section}
        onSelectSection={selectSection}
        projectId={projectId}
        onSelectProject={selectProject}
        projectRegistrationDisabledReason={projectRegistrationDisabledReason}
        registrationRequest={registrationRequest}
        onProjectRegistered={() => setProjectsNonce((n) => n + 1)}
        connection={connection}
        onOpenPalette={() => { setPaletteMode('search'); setPaletteOpen(true); }}
        theme={theme}
        onToggleTheme={toggleTheme}
      >
        {reducedMotion || selectedTaskId ? (
          view
        ) : (
          <motion.div
            key={section}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={panelTransition}
          >
            {view}
          </motion.div>
        )}
        <p className="sr-only" role="status" aria-live="polite">{summary}</p>
      </AppShell>
      <CommandPalette
        open={paletteOpen}
        onOpenChange={setPaletteOpen}
        tasks={knownTasks}
        mode={paletteMode}
        projectId={projectId}
        actions={{
          goToSection: selectSection,
          openTask,
          toggleTheme,
          retryView,
          openNewTask,
          openFile: openProjectFile,
          searchGlobal: async (query: string) => {
            if (projectId === '') return null;
            const res = await searchGlobal({ query, projectId });
            return res.ok ? res.value : null;
          },
        }}
      />
      <ToastStack toasts={toasts} onPause={pauseToast} onResume={resumeToast} />
    </>
  );
}

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(
    <ErrorBoundary label="DevWeft web UI">
      <App />
    </ErrorBoundary>,
  );
}
