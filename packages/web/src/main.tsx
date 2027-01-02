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
import { lazy, Suspense, useCallback, useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerServiceWorker } from './pwa.ts';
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
import { chatRoutes, routerChatRoute } from './chat-routes.ts';
import type { MissionChatKind, MissionContentView, MissionNoteView } from './learn-mission.ts';
import { PackStoragePanel } from './packs-panel.tsx';
import { RecoveryPanel } from './recovery-panel.tsx';
import { ArchitecturePanel } from './architecture-panel.tsx';
import { LearningPathsPanel } from './learning-paths-panel.tsx';
import {
  FLAGSHIP_MISSION,
  type MissionCatalogueEntry,
  classifyMissionOutcome,
  verifyInputFields,
  type MissionChapterAction,
  type MissionOutcome,
  type MissionVerifyOutcomeView,
  type VerifyDraft,
} from './learn-mission.ts';
import {
  enrolMission,
  getMissionProgress,
  getMissionContent,
  getInstalledMissions,
  getMissionNotes,
  addMissionNote,
  createMissionChat,
  listProviders,
  listAgents,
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
import { ModelReport } from './task-runs.ts';
import { classifyDiff, diffSummary } from './diff.ts';
import { type FailureState } from './failure.ts';
import { visibleRange } from './logwindow.ts';
import { eventSummary } from './log-line.ts';
import { absoluteTime, relativeTime } from './time.ts';
import { Activity as ActivityIcon } from 'lucide-react';
import { buildTaskQuery } from './task-query.ts';
import { MarkdownWithDiagrams } from './markdown-view.ts';
import { canApprove } from './scope.ts';
import { captureReturnFocus, deferredRestoreReturnFocus } from './focus-return.ts';
import { AppShell, ToastStack, useTheme, useToasts } from './shell.tsx';
import { SkeletonRows } from './ui.ts';
import { nextConnection, pageLevelFailure, RECONNECT_GRACE_MS, type ConnectionState } from './connection.ts';
import { formatRoute, parseRoute, type Route, type TaskTab } from './router.ts';
import type { SidebarCounts } from './nav.ts';
import { TaskPage } from './task-page.tsx';
import type { SessionTerminalProps } from './session-terminal.tsx';
// xterm is large: load the terminal only when a session is opened (web bundle size gate).
const LazySessionTerminal = lazy(() => import('./session-terminal.tsx').then((m) => ({ default: m.SessionTerminal })));
function SessionTerminal(props: SessionTerminalProps) {
  return <Suspense fallback={null}><LazySessionTerminal {...props} /></Suspense>;
}
import { CommandPalette } from './palette-view.tsx';
import { DashboardView } from './dashboard-view.tsx';
import { MergeStep } from './merge-step.tsx';
// Chat & spec loads on first visit, keeping the entry chunk under its size budget.
const LazyIdeationPanel = lazy(() => import('./ideation-panel.tsx').then((m) => ({ default: m.IdeationPanel })));
function IdeationPanel(props: Parameters<typeof import('./ideation-panel.tsx').IdeationPanel>[0]): ReactNode {
  return <Suspense fallback={<SkeletonRows count={4} label="Loading chat" />}><LazyIdeationPanel {...props} /></Suspense>;
}
import { AgentsPage, ProjectsPage } from './projects-agents-pages.tsx';
import { SettingsView } from './settings-view.tsx';
import { SecurityView } from './security-view.tsx';
import { DeviceView } from './device-view.tsx';
import { LocalModelsView } from './local-models-view.tsx';
import { VaultContainer } from './vault-view.ts';
import { LOADING_PLAN, STALE_TEXT, loadPassPlan, reviewBody, reviewResultText, sendUndo, type PassPlan } from './auto-integrate.ts';
import { ApprovalsTable, conflictConfirmText, redoNoteText, conflictLine, type ConflictAction, type ReviewConfirmation } from './approvals-view.ts';
import { TasksView as TasksTable } from './tasks-view.ts';
import { NewTaskDialogContainer } from './task-dialog.tsx';
import { NewTaskButton } from './task-dialog-view.ts';
import type { LifecycleActionName, StateFilter, TaskAction } from './tasks-model.ts';
import { loadTasks, nextFollowUpId, normalizeStateFilter, resumeBody, taskActions, taskTitle, tasksEmptyCopy } from './tasks-model.ts';
import { type SectionId } from './sections.ts';
import { getDiscovery, getJsonShared } from './api.ts';
import { firstRunBannerVisible, type DiscoveryReport, type SetupStepId } from './setup-model.ts';
import { SetupWizard } from './setup-wizard.tsx';
import { type UpdateInfo, bannerDismissed, dismissBanner } from './update-banner.ts';
// dnd-kit is only used by the Free router page: load it on demand (web bundle size gate).
const LazyRouterPage = lazy(() => import('./router-page.tsx').then((m) => ({ default: m.RouterPageContainer })));
function RouterPageContainer(props: { onNotice: (text: string) => void; onOpenVault: () => void }) {
  return <Suspense fallback={null}><LazyRouterPage {...props} /></Suspense>;
}
import { ProvidersHub } from './providers-hub.tsx';
import { AccountsHub } from './accounts-hub.tsx';
import { initialTheme } from './theme.ts';
import { readStoredProject, rememberProject } from './projects.ts';
import { EmptyStateView, Field, ModalDialog, SegmentedControl, btnClass } from './primitives-view.ts';
import { ErrorBoundary } from './error-boundary.tsx';
import { Pager, type PagerPageSize } from './pager.ts';
import '@fontsource-variable/geist';
import '@fontsource-variable/geist-mono';
import '@fontsource-variable/inter';
import './styles.css';

function FailureView({ failure, onRetry }: { failure: FailureState; onRetry?: () => void }) {
  return (
    <section className="panel" role="status" aria-label="Request state">
      <h2>{failure.kind === 'unreachable' ? 'Controller unreachable' : failure.kind === 'not-admitted' ? 'Not admitted' : failure.kind === 'empty' ? 'Empty' : 'Request failed'}</h2>
      <p>{failure.message}</p>
      {failure.retryable && onRetry ? (
        <button className="btn btn-secondary" type="button" onClick={onRetry}>Retry</button>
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
  page?: { limit?: number; offset?: number; status?: string; q?: string },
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
  // WUX-01: status and q are part of the request, so they are deps too.
  }, [projectId, page?.limit, page?.offset, page?.status, page?.q]);
  useEffect(() => { void reload(); }, [reload]);
  return { ...state, reload, setSelected: (t: TaskSummary | null) => setState((s) => ({ ...s, selected: t })) };
}

// The previous inline TaskDetail panel is superseded by the
// right-side detail sheet (tasks-sheet.tsx + TaskSheet in
// tasks-view.ts, correction 1); its fetch/SSE/diff behaviours moved
// there unchanged.

const LOG_ROW_HEIGHT = 36;
type ActivityKind = 'all' | 'transition' | 'attempt' | 'review' | 'other';
const ACTIVITY_KINDS: readonly { value: ActivityKind; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'transition', label: 'State changes' },
  { value: 'attempt', label: 'Attempts' },
  { value: 'review', label: 'Reviews' },
  { value: 'other', label: 'Other' },
];
/** "session-created" → "Session": the specific family of an event the filters group as Other. */
function otherKindLabel(kind: string): string {
  const head = kind.split(/[-.]/)[0] ?? kind;
  return head === '' ? 'Other' : head.charAt(0).toUpperCase() + head.slice(1);
}
function activityKindOf(kind: string): Exclude<ActivityKind, 'all'> {
  if (kind === 'transition' || kind === 'task-transition') return 'transition';
  if (kind.startsWith('attempt')) return 'attempt';
  if (kind.includes('review') || kind.includes('integration')) return 'review';
  return 'other';
}

/**
 * Activity (WUX-29): the live controller event stream as a table — time,
 * kind, task link and summary — scoped to the selected project by
 * default, with kind filters and a pause/follow toggle. Newest first,
 * fixed 36 px rows, virtualised with preset spacer classes (no inline
 * style). Event ids and raw payloads are never shown.
 */
function LogsView({ onSummary, projectId, onOpenTask }: { onSummary: (text: string) => void; projectId: string; onOpenTask: (taskId: string) => void }) {
  const [events, setEvents] = useState<StoredEventView[]>([]);
  const [paused, setPaused] = useState(false);
  const [pending, setPending] = useState(0);
  const [scope, setScope] = useState<'project' | 'all'>(projectId === '' ? 'all' : 'project');
  const [kind, setKind] = useState<ActivityKind>('all');
  const [scrollTop, setScrollTop] = useState(0);
  const [viewportHeight, setViewportHeight] = useState(600);
  const [now, setNow] = useState(() => Date.now());
  const containerRef = useRef<HTMLDivElement | null>(null);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const bufferRef = useRef<StoredEventView[]>([]);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    const source = new EventSource('/v1/events?tail=1000');
    let batch: StoredEventView[] = [];
    let timer: ReturnType<typeof setTimeout> | null = null;
    let lastAnnounce = 0;
    const flush = () => {
      if (batch.length === 0) return;
      const fresh = batch;
      batch = [];
      if (pausedRef.current) {
        bufferRef.current.push(...fresh);
        setPending(bufferRef.current.length);
        return;
      }
      setEvents((prev) => [...prev, ...fresh].slice(-20_000));
      // WUX-50: announce at most every 5 s, and only on this page.
      const t = Date.now();
      if (t - lastAnnounce > 5000) { lastAnnounce = t; onSummary(`${fresh.length} new event${fresh.length === 1 ? '' : 's'}`); }
    };
    source.onmessage = (ev) => {
      try { batch.push(JSON.parse(ev.data) as StoredEventView); } catch { return; }
      if (timer === null) timer = setTimeout(() => { timer = null; flush(); }, 250);
    };
    return () => { source.close(); if (timer !== null) clearTimeout(timer); };
  }, [onSummary]);
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return undefined;
    const measure = () => setViewportHeight(el.clientHeight);
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);
  const resume = (): void => {
    const buffered = bufferRef.current;
    bufferRef.current = [];
    setPending(0);
    setPaused(false);
    setEvents((prev) => [...prev, ...buffered].slice(-20_000));
  };
  const shown = useMemo(() => events
    .filter((e) => scope === 'all' || projectId === '' || e.projectId === projectId)
    .filter((e) => kind === 'all' || activityKindOf(e.kind) === kind)
    .slice()
    .reverse(), [events, scope, kind, projectId]);
  const range = visibleRange({ total: shown.length, scrollTop, viewportHeight, rowHeight: LOG_ROW_HEIGHT, overscan: 10 });
  const visible = shown.slice(range.start, range.end);
  // Spacer heights as binary-decomposed preset classes (chunk-k = 36px·2^k).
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
    <section className="activity-page" aria-labelledby="logs-heading">
      <div className="page-header">
        <div className="page-header-title">
          <h1 id="logs-heading" className="page-title">Activity</h1>
          <p className="page-lede">Live controller events, newest first.</p>
        </div>
        <div className="page-header-primary">
          {paused ? (
            <button type="button" className="btn btn-primary" onClick={resume}>
              Resume{pending > 0 ? ` · ${pending} new` : ''}
            </button>
          ) : (
            <button type="button" className="btn btn-secondary" onClick={() => setPaused(true)} aria-pressed="false">Pause</button>
          )}
        </div>
      </div>
      <div className="toolbar">
        <SegmentedControl
          label="Event scope"
          value={scope}
          options={projectId === '' ? [{ value: 'all', label: 'All projects' }] : [{ value: 'project', label: projectId }, { value: 'all', label: 'All projects' }]}
          onChange={setScope}
        />
        <div className="chip-row" role="group" aria-label="Event kind">
          {ACTIVITY_KINDS.map((k) => (
            <button key={k.value} type="button" className={kind === k.value ? 'chip selected' : 'chip'} aria-pressed={kind === k.value} onClick={() => setKind(k.value)}>{k.label}</button>
          ))}
        </div>
        <span className="toolbar-meta">{shown.length} event{shown.length === 1 ? '' : 's'}</span>
      </div>
      <div className="table-card activity-table" role="table" aria-label="Controller events">
        <div role="rowgroup" className="activity-head">
          <div role="row" className="activity-row">
            <span role="columnheader">Time</span>
            <span role="columnheader">Kind</span>
            <span role="columnheader">Task</span>
            <span role="columnheader">Event</span>
            <span role="columnheader">Actor</span>
          </div>
        </div>
        <div
          ref={containerRef}
          role="rowgroup"
          className="log-viewport activity-body"
          tabIndex={0}
          aria-label="Event rows"
          onScroll={(e) => { setScrollTop(e.currentTarget.scrollTop); setViewportHeight(e.currentTarget.clientHeight); }}
        >
          {spacer(range.start, 'top')}
          {visible.map((e) => {
            const k = activityKindOf(e.kind);
            const abs = absoluteTime(e.createdAt);
            return (
              <div role="row" key={e.id} className="activity-row">
                <span role="cell" className="cell-muted" title={abs || undefined}>{relativeTime(e.createdAt, now)}</span>
                <span role="cell"><span className={`kind-chip kind-${k}`}>{k === 'other' ? otherKindLabel(e.kind) : ACTIVITY_KINDS.find((x) => x.value === k)?.label ?? k}</span></span>
                <span role="cell">{e.taskId ? (
                  <a className="mono link-quiet" href={formatRoute({ section: 'tasks', projectId: e.projectId ?? projectId, taskId: e.taskId })} onClick={(ev) => { if (!e.projectId || e.projectId === projectId) { ev.preventDefault(); onOpenTask(e.taskId!); } }}>{e.taskId}</a>
                ) : <span className="cell-muted">—</span>}</span>
                <span role="cell" className="cell-truncate" title={eventSummary(e.kind, e.payload)}>{eventSummary(e.kind, e.payload)}{scope === 'all' && e.projectId ? <span className="cell-muted"> · {e.projectId}</span> : null}</span>
                <span role="cell" className="cell-muted cell-truncate mono">{e.actor}</span>
              </div>
            );
          })}
          {spacer(shown.length - range.end, 'bot')}
          {shown.length === 0 ? (
            <EmptyStateView icon={ActivityIcon} message="No events yet" body={events.length > 0 ? 'No events match these filters.' : 'Events appear here as agents and reviewers work.'} />
          ) : null}
        </div>
      </div>
    </section>
  );
}

/** Dedicated diff viewer (M5-02): patch text as data only — React text
 * children, leading-glyph text markers plus colour. Empty diff and load
 * failures are explicit states, never a blank panel. */
function DiffViewer({ taskId, pinned }: { taskId: string; pinned?: string | undefined }) {
  const [loaded, setDiff] = useState<string | null>(null);
  const diff = pinned ?? loaded;
  const [failure, setFailure] = useState<FailureState | null>(null);
  useEffect(() => {
    let cancelled = false;
    if (pinned !== undefined) return undefined;
    void (async () => {
      const result = await getTaskDiff(taskId);
      if (cancelled) return;
      if (result.ok) { setDiff(result.value); setFailure(null); }
      else setFailure(result.failure);
    })();
    return () => { cancelled = true; };
  }, [taskId, pinned]);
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
  projectId, onNotice, onOpenTask,
}: {
  projectId: string;
  onNotice: (text: string) => void;
  onOpenTask?: (taskId: string) => void;
}) {
  const { tasks, failure, reload } = useTasks(projectId);
  const [scopes, setScopes] = useState<readonly string[]>([]);
  const [confirming, setConfirming] = useState<ReviewConfirmation | null>(null);
  const [notice] = useState<string | null>(null);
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
  const integrated = (tasks ?? []).filter((t) => t.status === 'integrated');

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

  // The shared notice stack announces it (aria-live) and closes itself; a second copy on the page never went away.
  const say = useCallback((text: string) => { onNotice(text); }, [onNotice]);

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
    if (verdict === 'fail') { setConfirming({ taskId, kind: 'review', verdict }); return; }
    const armed: ReviewConfirmation = { taskId, kind: 'review', verdict, plan: LOADING_PLAN };
    setConfirming(armed);
    void loadPassPlan(projectId, taskId).then((plan) => setConfirming((c) => (c === armed ? { ...armed, plan } : c)));
  };
  const openIntegrate = (taskId: string): void => {
    confirmReturnRef.current = captureReturnFocus(document);
    setRefusal(null);
    setConfirming({ taskId, kind: 'integrate' });
  };
  const openConflict = (taskId: string, action: ConflictAction): void => {
    confirmReturnRef.current = captureReturnFocus(document);
    setRefusal(null);
    setConfirming({ taskId, kind: 'conflict', action });
  };
  const confirmConflict = async (taskId: string, action: ConflictAction): Promise<void> => {
    if (inFlight) return;
    setInFlight(true);
    const result = await postTaskCommand(taskId, { command: action });
    setInFlight(false);
    setConfirming(null);
    if (result.ok) {
      setRefusal(null);
      say(action === 'redo-on-latest' ? `${taskId} restarts from ai/integration: ${result.value.status}.` : `${taskId} rejected.`);
      void reload();
    } else {
      setRefusal(result.serverMessage ?? result.failure.message);
    }
  };
  const openRequestChanges = (taskId: string): void => {
    setRefusal(null);
    setRequestChangesNote('');
    setConfirming({ taskId, kind: 'request-changes', note: '' });
  };
  const openRedo = (taskId: string): void => {
    confirmReturnRef.current = captureReturnFocus(document);
    setRefusal(null);
    setRequestChangesNote('');
    setConfirming({ taskId, kind: 'redo', note: '' });
  };
  const confirmRedo = async (taskId: string, note: string): Promise<void> => {
    if (inFlight || note.trim() === '') return;
    setInFlight(true);
    const result = await postTaskCommand(taskId, { command: 'redo-on-latest', note: note.trim() });
    setInFlight(false);
    setConfirming(null);
    if (result.ok) {
      setRefusal(null);
      say(`${taskId} restarts from ai/integration: ${result.value.status}.`);
      void reload();
    } else {
      setRefusal(result.serverMessage ?? result.failure.message);
    }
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
    const result = await postTaskCommand(taskId, reviewBody(verdict, confirming?.kind === 'review' ? confirming.plan : null));
    setInFlight(false);
    if (!result.ok && result.code === 'stale-review') { openReview(taskId, 'pass'); setRefusal(STALE_TEXT); return; }
    setConfirming(null);
    if (result.ok) {
      const text = reviewResultText(taskId, result.value);
      const refused = result.value.autoIntegration?.status === 'refused';
      setRefusal(refused ? text : null);
      if (!refused) say(text);
      void reload();
    } else {
      setRefusal(result.serverMessage ?? result.failure.message);
    }
  };
  const openUndo = (taskId: string): void => {
    confirmReturnRef.current = captureReturnFocus(document);
    setRefusal(null);
    setRequestChangesNote('');
    setConfirming({ taskId, kind: 'undo' });
  };
  const confirmUndo = async (taskId: string, reason: string): Promise<void> => {
    if (inFlight) return;
    setInFlight(true);
    const r = await sendUndo(taskId, reason);
    setInFlight(false);
    setConfirming(null);
    if (r.ok) { setRefusal(null); say(r.text); void reload(); } else setRefusal(r.text);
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
        <h1 id="approvals-heading" className="page-title">Reviews</h1>
        <SkeletonRows label="Loading approvals…" />
      </section>
    );
  }

  return (
    <ApprovalsTable
      pending={pending}
      reviewed={reviewed}
      integrated={integrated}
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
      onOpenConflict={openConflict}
      onConfirmConflict={(taskId, action) => void confirmConflict(taskId, action)}
      onConfirmRequestChanges={(taskId, note) => void confirmRequestChanges(taskId, note)}
      onOpenUndo={canReviewLocally || scopes.includes('operate') ? openUndo : undefined}
      onConfirmUndo={(taskId, reason) => void confirmUndo(taskId, reason)}
      onOpenRedo={openRedo}
      onConfirmRedo={(taskId, note) => void confirmRedo(taskId, note)}
      requestChangesNote={requestChangesNote}
      onRequestChangesNoteChange={setRequestChangesNote}
      openMenuId={openMenuId}
      onToggleMenu={setOpenMenuId}
      onOpenTask={onOpenTask}
      diff={pending.map((t) => (confirming?.taskId === t.id ? (confirming.kind === 'review' && confirming.plan?.loading ? null : <DiffViewer key={`diff-${t.id}`} taskId={t.id} pinned={confirming.kind === 'review' ? confirming.plan?.diff : undefined} />) : null))}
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
  const [notice] = useState<string | null>(null);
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

  // The shared notice stack announces it (aria-live) and closes itself; a second copy on the page never went away.
  const say = useCallback((text: string) => { onNotice(text); }, [onNotice]);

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
  const [notice] = useState<string | null>(null);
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

  // The shared notice stack announces it (aria-live) and closes itself; a second copy on the page never went away.
  const say = useCallback((text: string) => { onNotice(text); }, [onNotice]);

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
 * is kept in the URL (`#/learn/<missionId>`, so reload and back/forward
 * keep it): LearnView opens it, Back returns. Session local scope gates the buttons;
 * the server still authorises every POST.
 */
function LearnContainer({ projectId, mission, urlOpen }: { projectId: string; mission: MissionCatalogueEntry; urlOpen: boolean }) {
  const [outcome, setOutcome] = useState<MissionOutcome | null>(null);
  const [loading, setLoading] = useState(true);
  const open = urlOpen && outcome?.kind === 'enrolled';
  const go = useCallback((missionId?: string) => {
    window.location.hash = formatRoute({ section: 'learn', projectId, ...(missionId !== undefined ? { missionId } : {}) });
  }, [projectId]);
  const [verifyResult, setVerifyResult] = useState<MissionVerifyOutcomeView | null>(null);
  const [verifyDraft, setVerifyDraft] = useState<VerifyDraft | null>(null);
  const [actionFailure, setActionFailure] = useState<string | null>(null);
  const [scopes, setScopes] = useState<readonly string[]>([]);
  useEffect(() => { void sessionScopes().then(setScopes); }, []);
  const canWrite = scopes.includes('local');
  const [content, setContent] = useState<MissionContentView | null>(null);
  const [notes, setNotes] = useState<MissionNoteView[]>([]);
  useEffect(() => {
    setContent(null);
    setNotes([]);
    if (!open || projectId === '') return;
    let cancelled = false;
    void getMissionContent(projectId, mission.id).then((r) => {
      if (cancelled) return;
      if (r.ok) setContent(r.value); else setActionFailure(`Lesson text unavailable: ${r.failure.message}`);
    });
    void getMissionNotes(projectId, mission.id).then((r) => { if (!cancelled && r.ok) setNotes(r.value); });
    return () => { cancelled = true; };
  }, [projectId, open, mission]);

  const addNote = useCallback(async (text: string) => {
    setActionFailure(null);
    const result = await addMissionNote(projectId, mission.id, text);
    if (!result.ok) setActionFailure(result.serverMessage ?? result.failure.message);
    else setNotes(result.value);
  }, [projectId, mission]);

  // Interview / mentor: the server seeds a chat on the person's chat route, then Chat & spec opens it.
  const startChat = useCallback(async (kind: MissionChatKind, id: string) => {
    setActionFailure(null);
    // Only used when the person has no chat yet: the first free route they connected.
    const [p, a, d, re, rs] = await Promise.all([listProviders(), listAgents(), getDiscovery(), getJsonShared('/v1/router/endpoint'), getJsonShared('/v1/router/sources')]);
    const route = chatRoutes(p.ok ? p.value : [], a.ok ? a.value : [], d.ok ? d.value.localServers : [], re.ok && rs.ok ? routerChatRoute(re.value, rs.value) : null)
      .find((r) => r.costClass === 'free' && r.models.length > 0);
    const result = await createMissionChat(projectId, mission.id, kind, id, route ? {
      adapter: route.adapter, model: route.models[0], baseUrl: route.baseUrl, command: route.command, costClass: route.costClass, policy: 'free-only',
    } : undefined);
    if (!result.ok) {
      setActionFailure(result.serverMessage ?? result.failure.message);
      return;
    }
    window.location.hash = formatRoute({ section: 'idea', projectId, sessionId: result.value.sessionId });
  }, [projectId, mission]);

  const reload = useCallback(async () => {
    if (projectId === '') {
      setOutcome(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    const result = await getMissionProgress(projectId, mission.id);
    setOutcome(classifyMissionOutcome(result, 'no enrolment'));
    setLoading(false);
  }, [projectId, mission]);

  useEffect(() => { void reload(); }, [reload]);

  const enrol = useCallback(async (completionPath: string) => {
    setActionFailure(null);
    const result = await enrolMission(projectId, mission.id, completionPath);
    if (!result.ok) {
      setActionFailure(result.serverMessage ?? result.failure.message);
      return;
    }
    setOutcome({ kind: 'enrolled', snapshot: result.value });
    go(mission.id);
  }, [projectId, mission, go]);

  const chapterAction = useCallback(async (chapterId: string, action: MissionChapterAction, body?: Record<string, unknown>) => {
    setActionFailure(null);
    setVerifyResult(null);
    // learn-verify-inputs: a verify whose checks need learner input opens the inline form first.
    const checks = mission.chapters.find((c) => c.id === chapterId)?.checks ?? [];
    if (action === 'verify' && body === undefined && verifyInputFields(checks).length > 0) {
      setVerifyDraft({ chapterId, values: {} });
      return;
    }
    setVerifyDraft(null);
    const result = await postMissionChapterAction(projectId, mission.id, chapterId, action, body);
    if (!result.ok) {
      setActionFailure(result.serverMessage ?? result.failure.message);
      return;
    }
    if (action === 'verify') {
      setVerifyResult(missionVerifyOutcome(result.value, chapterId));
    }
    await reload();
  }, [projectId, mission, reload]);

  const reset = useCallback(async () => {
    setActionFailure(null);
    setVerifyResult(null);
    const result = await resetMission(projectId, mission.id);
    if (!result.ok) {
      setActionFailure(result.serverMessage ?? result.failure.message);
      return;
    }
    await reload();
  }, [projectId, mission, reload]);

  if (open && outcome?.kind === 'enrolled') {
    return (
      <MissionView
        mission={mission}
        snapshot={outcome.snapshot}
        loading={loading}
        canWrite={canWrite}
        verifyResult={verifyResult}
        actionFailure={actionFailure}
        onChapterAction={(id, a) => void chapterAction(id, a)}
        verifyDraft={verifyDraft}
        onVerifyDraftChange={(param, value) => setVerifyDraft((d) => (d === null ? d : { ...d, values: { ...d.values, [param]: value } }))}
        onVerifySubmit={(id, body) => void chapterAction(id, 'verify', body)}
        onVerifyCancel={() => setVerifyDraft(null)}
        content={content}
        notes={notes}
        onAddNote={(text) => void addNote(text)}
        onInterview={(id) => void startChat('interview', id)}
        onMentor={(id) => void startChat('mentor', id)}
        onReset={() => void reset()}
        onBack={() => go()}
        onRetry={() => void reload()}
      />
    );
  }

  return (
    <>
      <LearnView
        mission={mission}
        outcome={outcome}
        loading={loading}
        canWrite={canWrite}
        projectId={projectId}
        onEnrol={(p) => void enrol(p)}
        onOpenMission={() => go(mission.id)}
        onRetry={() => void reload()}
      />
      {mission.id !== FLAGSHIP_MISSION.id && (
        <button type="button" className="btn" onClick={() => go()}>Back to {FLAGSHIP_MISSION.title}</button>
      )}
      <LearningPathsPanel
        onOpenMission={(next) => {
          go(next.id);
          window.scrollTo({ top: 0 });
        }}
      />
      <PackStoragePanel />
    </>
  );
}

/** Resolve the mission named in the URL; a remount per mission drops the previous one's state. */
function LearnRoute({ projectId, missionId }: { projectId: string; missionId?: string | undefined }) {
  const wanted = missionId ?? FLAGSHIP_MISSION.id;
  const [installed, setInstalled] = useState<{ wanted: string; missions: MissionCatalogueEntry[]; failure: string | null } | null>(null);
  useEffect(() => {
    if (wanted === FLAGSHIP_MISSION.id) return;
    let cancelled = false;
    void getInstalledMissions().then((r) => {
      if (!cancelled) setInstalled(r.ok ? { wanted, missions: r.value, failure: null } : { wanted, missions: [], failure: r.failure.message });
    });
    return () => { cancelled = true; };
  }, [wanted]);
  // A list fetched for another mission may predate an install: wait for this one's.
  const list = installed?.wanted === wanted ? installed : null;
  const mission = wanted === FLAGSHIP_MISSION.id ? FLAGSHIP_MISSION : list?.missions.find((m) => m.id === wanted);
  if (mission === undefined) {
    if (list === null) return <p role="status">Loading mission…</p>;
    return (
      <>
        <p role="alert">{list.failure ?? `Mission “${wanted}” is not installed.`}</p>
        <a className="btn" href={formatRoute({ section: 'learn', projectId })}>Back to Learn</a>
      </>
    );
  }
  return <LearnContainer key={`${projectId}/${mission.id}`} projectId={projectId} mission={mission} urlOpen={missionId !== undefined} />;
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
  const [notice] = useState<string | null>(null);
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

  // The shared notice stack announces it (aria-live) and closes itself; a second copy on the page never went away.
  const say = useCallback((text: string) => { onNotice(text); }, [onNotice]);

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
  const [notice] = useState<string | null>(null);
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

  // The shared notice stack announces it (aria-live) and closes itself; a second copy on the page never went away.
  const say = useCallback((text: string) => { onNotice(text); }, [onNotice]);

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
    <>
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
    <ModelReport />
    </>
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
  const [notice] = useState<string | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  // M10-04 review correction: responses are tied to the current
  // selection by token, and Apply is single-flight synchronously.
  const selectionRef = useRef(createSelectionToken());
  const applyFlightRef = useRef(createApplyFlight());
  const importInFlightRef = useRef(false);
  const confirmReturnRef = useRef<Element | null>(null);

  // The shared notice stack announces it (aria-live) and closes itself; a second copy on the page never went away.
  const say = useCallback((text: string) => { onNotice(text); }, [onNotice]);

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
        <div className="table-scroll"><table className="gb-table licences-table">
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
        </table></div>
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
  projectId, onTasksLoaded, onNotice, initialFilter, initialQuery = '', onQueryState, onOpenTask, newTaskOpen, onNewTaskOpenChange, liveTick = 0,
}: {
  projectId: string;
  /** Bumped on every live task event; the list refetches (debounced) so TUI/CLI changes show without a reload. */
  liveTick?: number;
  onTasksLoaded: (tasks: TaskSummary[]) => void;
  onNotice?: (text: string) => void;
  /** Seed for the search box (from `?q=` in the route). */
  initialQuery?: string;
  /** Mirror filter/search into the route query (replace, no history entry). */
  onQueryState?: (query: Record<string, string>) => void;
  /** Row click: open the task page. */
  onOpenTask: (task: TaskSummary) => void;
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
  const [query, setQuery] = useState(initialQuery);
  // WUX-01: debounce typing 200 ms, then refetch with `q`.
  const [debouncedQuery, setDebouncedQuery] = useState(initialQuery);
  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(query), 200);
    return () => clearTimeout(t);
  }, [query]);
  const onQueryStateRef = useRef(onQueryState);
  onQueryStateRef.current = onQueryState;
  useEffect(() => {
    onQueryStateRef.current?.({
      ...(filter !== 'all' ? { state: filter } : {}),
      ...(debouncedQuery.trim() !== '' ? { q: debouncedQuery.trim() } : {}),
    });
  }, [filter, debouncedQuery]);
  // Memoised: useTasks refetches when this object's identity changes.
  const pageArg = useMemo(() => buildTaskQuery(page, pageSize, filter, debouncedQuery), [page, pageSize, filter, debouncedQuery]);
  const { tasks, taskTotal, failure, reload } = useTasks(projectId, onTasksLoaded, pageArg);
  useEffect(() => {
    if (liveTick === 0) return undefined;
    const t = setTimeout(() => { void reload(); }, 400);
    return () => clearTimeout(t);
  }, [liveTick]);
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
      case 'resume': return resumeBody(note);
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
      // The shared notice stack auto-closes; the local one is only for embeds without it.
      (onNotice ?? setLifecycleToast)(followUpId && action.action !== 'request-changes'
        ? `${action.label} sent for ${task.id}; new task ${followUpId}.`
        : `${action.label} sent for ${task.id}.`);
      void reload();
    } else {
      setLifecycleRefusal(result.serverMessage ?? result.failure.message);
      // A refused resume usually means the task moved on; show where it is now.
      if (action.optionalNote) void reload();
    }
  };
  const handleRowCommand = (task: TaskSummary, actionName: LifecycleActionName): void => {
    const action = taskActions(task.status, scopes, { attempt: task.attempt, blockedReason: task.blockedReason ?? null }).find((a) => a.action === actionName);
    if (!action || action.disabled) return;
    if (action.destructive || action.requiresNote || action.optionalNote) {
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
    setOpenMenuTaskId(null);
    onOpenTask(task);
  };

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

  const refusalLine = lifecycleRefusal ? <p role="alert" className="review-refusal">{lifecycleRefusal}</p> : null;
  if (failure) return <><FailureView failure={failure} onRetry={() => void reload()} />{refusalLine}{newTaskDialog}</>;
  if (!tasks) {
    return (
      <>
        <section className="panel" aria-labelledby="tasks-heading">
          <h1 id="tasks-heading" className="page-title">Tasks</h1>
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
          <h1 id="tasks-heading" className="page-title">Tasks</h1>
          {newTaskButton}
          <EmptyStateView message={copy.message} body={copy.hint} />
          {refusalLine}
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
        onOpenTask={onOpenTask}
        onResetFilters={() => { resetFilters(); setPage(0); }}
        onNewTask={projectId !== '' ? () => onNewTaskOpenChange?.(true) : undefined}
        scopes={scopes}
        openMenuTaskId={openMenuTaskId}
        onToggleMenu={toggleMenu}
        onCloseMenu={() => setOpenMenuTaskId(null)}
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
                <button className="btn btn-secondary" type="button" onClick={() => setConfirmingLifecycle(null)}>Cancel</button>
              </p>
            </>
          ) : (
            <>
              {confirmingLifecycle.action.optionalNote ? (
                <>
                  <label htmlFor="lc-lifecycle-note">Note for the agent (optional)</label>
                  <textarea
                    id="lc-lifecycle-note"
                    className="lc-note-input"
                    maxLength={1000}
                    autoFocus
                    value={lifecycleNote}
                    onChange={(e) => setLifecycleNote(e.target.value)}
                  />
                </>
              ) : null}
              <p>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={setHas(lifecycleInFlight, `${confirmingLifecycle.task.id}:${confirmingLifecycle.action.action}`)}
                  onClick={() => {
                    const { task, action } = confirmingLifecycle;
                    setConfirmingLifecycle(null);
                    void sendLifecycle(task, action, action.optionalNote ? lifecycleNote : undefined);
                  }}
                >
                  Confirm {confirmingLifecycle.action.optionalNote ? 'resume' : confirmingLifecycle.action.action === 'delete' ? 'delete' : confirmingLifecycle.action.label.toLowerCase()}
                </button>{' '}
                <button className="btn btn-secondary" type="button" onClick={() => setConfirmingLifecycle(null)}>Cancel</button>
              </p>
            </>
          )}
        </div>
      ) : null}
      {refusalLine}
      {lifecycleToast ? (
        <div className="lc-toast" role="status">
          <span>{lifecycleToast}</span>{' '}
          <button className="btn btn-ghost btn-icon btn-sm" type="button" aria-label="Dismiss notification" onClick={() => setLifecycleToast(null)}>×</button>
        </div>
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
  onLifecycleDone, onInFlightChange, onResumeRefused, onPin,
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
  /**
   * Owner of a refused resume's message (null clears it). It lives above this
   * component because a refreshed status remounts it.
   */
  onPin?: (diff: string | undefined) => void;
  onResumeRefused?: (text: string | null) => void;
}) {
  const [fetchedScopes, setFetchedScopes] = useState<readonly string[]>([]);
  const scopes = scopesProp ?? fetchedScopes;
  const [confirming, setConfirming] = useState<'pass' | 'fail' | 'integrate' | ConflictAction | null>(null);
  const [plan, setPlan] = useState<PassPlan | null>(null);
  useEffect(() => () => onPin?.(undefined), []); // eslint-disable-line react-hooks/exhaustive-deps
  const planSeq = useRef(0);
  const [confirmLifecycle, setConfirmLifecycle] = useState<TaskAction | null>(null);
  const [refusal, setRefusal] = useState<string | null>(null);
  const [inFlight, setInFlight] = useState(false);
  const returnRef = useRef<Element | null>(null);
  // A confirm opened at the foot of a tall details panel must not sit below the fold.
  const revealOnMount = useCallback((el: HTMLElement | null) => { el?.scrollIntoView?.({ block: 'nearest' }); }, []);
  const [requestNote, setRequestNote] = useState('');
  // redo-with-note: null = note form closed.
  const [redoNote, setRedoNote] = useState<string | null>(null);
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
  const actions = taskActions(task.status, scopes, { attempt: task.attempt, blockedReason: task.blockedReason ?? null });
  const hasLifecycle = actions.length > 0 || showEdit;
  if (!isReviewable && !hasLifecycle && task.status !== 'integrated') return null;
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
    } else if (action.optionalNote && onResumeRefused) {
      onResumeRefused(result.serverMessage ?? result.failure.message);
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
      case 'resume': result = await postTaskCommand(task.id, resumeBody(note)); break;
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
    const result = await postTaskCommand(task.id, reviewBody(verdict, plan));
    setInFlight(false);
    if (!result.ok && result.code === 'stale-review') { setConfirming('pass'); armPass(); setRefusal(STALE_TEXT); onDone(); return; }
    setConfirming(null);
    if (result.ok) {
      const text = reviewResultText(task.id, result.value);
      const refused = result.value.autoIntegration?.status === 'refused';
      setRefusal(null);
      if (refused && onResumeRefused) { onResumeRefused(text); return; }
      onNotice(text);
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
  const confirmConflict = async (action: ConflictAction): Promise<void> => {
    if (inFlight) return;
    setInFlight(true);
    const result = await postTaskCommand(task.id, { command: action });
    setInFlight(false);
    setConfirming(null);
    if (result.ok) {
      setRefusal(null);
      onNotice(action === 'redo-on-latest' ? `${task.id} restarts from ai/integration: ${result.value.status}.` : `${task.id} rejected.`);
      onDone();
    } else {
      setRefusal(result.serverMessage ?? result.failure.message);
    }
  };
  const confirmRedo = async (note: string): Promise<void> => {
    if (inFlight) return;
    setInFlight(true);
    const result = await postTaskCommand(task.id, { command: 'redo-on-latest', note });
    setInFlight(false);
    if (result.ok) {
      setRedoNote(null);
      setRefusal(null);
      onNotice(`${task.id} restarts from ai/integration: ${result.value.status}.`);
      onDone();
    } else {
      setRefusal(result.serverMessage ?? result.failure.message);
    }
  };
  const conflict = task.status === 'reviewed' ? (task.lastIntegrationConflict ?? null) : null;
  const confirmCurrent = (): void => {
    if (confirming === 'integrate') void confirmIntegrate();
    else if (confirming === 'redo-on-latest' || confirming === 'conflict-reject') void confirmConflict(confirming);
    else if (confirming !== null) void confirmReview(confirming);
  };
  const armPass = (): void => {
    const seq = ++planSeq.current;
    setPlan(LOADING_PLAN);
    onPin?.(undefined);
    void loadPassPlan(task.projectId, task.id).then((p) => {
      if (seq !== planSeq.current) return;
      setPlan(p);
      onPin?.(p.diff);
    });
  };
  const beginConfirm = (kind: 'pass' | 'fail' | 'integrate' | ConflictAction): void => {
    returnRef.current = captureReturnFocus(document);
    setRefusal(null);
    onResumeRefused?.(null);
    setConfirming(kind);
    if (kind === 'pass') armPass();
  };
  const cancelConfirm = (): void => {
    setConfirming(null);
    setRefusal(null);
    planSeq.current++;
    onPin?.(undefined);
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
          className={a.destructive ? 'btn btn-danger-outline' : 'btn btn-secondary'}
          onClick={() => {
            setRefusal(null);
            onResumeRefused?.(null);
            if (a.action === 'edit') {
              openEdit();
              return;
            }
            if (a.action === 'request-changes' || a.optionalNote) {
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
            <button className="btn btn-secondary" type="button" disabled={inFlight} onClick={() => { setConfirmLifecycle(null); setRequestNote(''); }}>Cancel</button>
          </p>
        </>
      ) : (
        <>
          {confirmLifecycle.optionalNote ? (
            <>
              <label htmlFor={`lc-resume-note-${task.id}`}>Note for the agent (optional)</label>
              <textarea
                id={`lc-resume-note-${task.id}`}
                ref={revealOnMount}
                className="lc-note-input"
                maxLength={1000}
                autoFocus
                value={requestNote}
                onChange={(e) => setRequestNote(e.target.value)}
              />
            </>
          ) : null}
          <p>
            <button
              type="button"
              className="btn btn-primary"
              disabled={inFlight}
              onClick={() => {
                onResumeRefused?.(null);
                void sendLifecycle(confirmLifecycle, confirmLifecycle.optionalNote ? requestNote : undefined);
              }}
            >
              {inFlight ? 'Sending…' : confirmLifecycle.optionalNote ? 'Confirm resume' : confirmLifecycle.action === 'delete' ? 'Confirm delete' : `Confirm ${confirmLifecycle.label.toLowerCase()}`}
            </button>{' '}
            <button className="btn btn-secondary" type="button" disabled={inFlight} onClick={() => setConfirmLifecycle(null)}>Cancel</button>
          </p>
        </>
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
      {refusal ? <p role="alert" className="review-refusal">{refusal}</p> : null}
      <div className="modal-actions">
        <button className="btn btn-secondary" type="button" disabled={editSaving} onClick={() => onEditOpenChange?.(false)}>Cancel</button>
        <button type="submit" className="btn btn-primary" disabled={editSaving}>
          {editSaving ? 'Saving…' : 'Save changes'}
        </button>
      </div>
    </ModalDialog>
  ) : null;

  if (confirming) {
    const label = confirming === 'redo-on-latest' || confirming === 'conflict-reject'
      ? conflictConfirmText(task.id, confirming, conflict?.paths ?? [])
      : confirming === 'integrate'
      ? `Integrate ${task.id} (${taskTitle(task)}) into ai/integration? This merges the reviewed task branch into ai/integration; it is not a protected-branch merge approval.`
      : `${confirming === 'pass' ? 'Pass' : 'Fail'} review ${task.id} (${taskTitle(task)})? This records a local review verdict; it is not a protected-branch merge approval.${confirming === 'pass' ? plan?.note ?? '' : ''}`;
    return (
      <>
        {lifecycleBar}
        {lifecycleConfirmDialog}
        {editForm}
        <span>{label} </span>
        <button type="button" className="btn btn-primary" autoFocus disabled={inFlight || (confirming === 'pass' && plan?.loading === true)} onClick={confirmCurrent}>
          {inFlight ? 'Recording…' : 'Confirm'}
        </button>
        <button ref={revealOnMount} className="btn btn-secondary" type="button" disabled={inFlight} onClick={cancelConfirm}>Cancel</button>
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
            <button type="button" className="btn btn-primary" aria-label={`Pass review ${task.id}`} onClick={() => beginConfirm('pass')}>Pass review</button>
            <button className="btn btn-danger-outline" type="button" aria-label={`Fail review ${task.id}`} onClick={() => beginConfirm('fail')}>Fail review</button>
          </>
        ) : conflict ? (
          <>
            <p role="note" className="review-refusal">{conflictLine(conflict.paths)}</p>
            <button type="button" className="btn btn-primary" aria-label={`Redo ${task.id} on latest`} onClick={() => beginConfirm('redo-on-latest')}>Redo on latest</button>
            <button className="btn btn-danger-outline" type="button" aria-label={`Reject ${task.id}`} onClick={() => beginConfirm('conflict-reject')}>Reject</button>
          </>
        ) : (
          <button type="button" className="btn btn-primary" aria-label={`Integrate into ai/integration ${task.id}`} title="Integrate into ai/integration" onClick={() => beginConfirm('integrate')}>Integrate</button>
        )
      ) : null}
      {isReviewable && !conflict ? (
        redoNote === null ? (
          <button type="button" className="btn btn-secondary" aria-label={`Redo ${task.id} on latest`} onClick={() => { setRefusal(null); setRedoNote(''); }}>Redo on latest…</button>
        ) : (
          <div className="lc-confirm">
            <p>{redoNoteText(task.id)}</p>
            <label htmlFor={`lc-redo-note-${task.id}`}>Note (required)</label>
            <textarea id={`lc-redo-note-${task.id}`} ref={revealOnMount} className="lc-note-input" autoFocus maxLength={2000} value={redoNote} onChange={(e) => setRedoNote(e.target.value)} placeholder="What should be rebuilt differently?" />
            <p>
              <button type="button" className="btn btn-primary" disabled={inFlight || redoNote.trim() === ''} onClick={() => void confirmRedo(redoNote.trim())}>
                {inFlight ? 'Sending…' : 'Confirm redo on latest'}
              </button>{' '}
              <button className="btn btn-secondary" type="button" disabled={inFlight} onClick={() => setRedoNote(null)}>Cancel</button>
            </p>
          </div>
        )
      ) : null}
      {task.status === 'integrated' ? <MergeStep taskId={task.id} projectId={task.projectId} onDone={onDone} onUndone={(text) => { onNotice(text); onDone(); }} /> : null}
      {refusal && !showEdit ? <p role="alert" className="review-refusal">{refusal}</p> : null}
    </>
  );
}

/** Hash-route state (WUX-09): the browser owns Back, refresh and deep links. */
function useHashRoute(fallbackProject: () => string): [Route, (next: Partial<Route> & { section: SectionId }, opts?: { replace?: boolean }) => void] {
  const [route, setRoute] = useState<Route>(() => parseRoute(window.location.hash, fallbackProject()));
  useEffect(() => {
    const onHash = () => setRoute(parseRoute(window.location.hash, fallbackProject()));
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const navigate = useCallback((next: Partial<Route> & { section: SectionId }, opts?: { replace?: boolean }) => {
    const hash = formatRoute(next);
    if (opts?.replace) {
      window.history.replaceState(null, '', hash);
      setRoute(parseRoute(hash, fallbackProject()));
    } else if (window.location.hash !== hash) {
      window.location.hash = hash;
    } else {
      setRoute(parseRoute(hash, fallbackProject()));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return [route, navigate];
}

/**
 * App-level live connection (WUX-05): one `/v1/events` stream drives
 * Connected / Reconnecting / Offline; a failed `/v1/version` probe or
 * no reopen within the grace window shows Offline. Also reports task
 * events so sidebar counts refresh.
 */
function useLiveConnection(onTaskEvent: (event: { taskId?: unknown; kind?: unknown }) => void): { state: ConnectionState; retry: () => void } {
  const [state, dispatch] = useReducer(nextConnection, 'checking' as ConnectionState);
  const [epoch, setEpoch] = useState(0);
  const onTaskEventRef = useRef(onTaskEvent);
  onTaskEventRef.current = onTaskEvent;
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    let closed = false;
    const probe = async (): Promise<void> => {
      try {
        const res = await fetch('/v1/version', { headers: { accept: 'application/json' } });
        if (!closed) dispatch({ type: res.status >= 500 ? 'probe-fail' : 'probe-ok' });
      } catch {
        if (!closed) dispatch({ type: 'probe-fail' });
      }
    };
    void probe();
    const source = new EventSource('/v1/events?tail=0');
    source.onopen = () => {
      if (timer) { clearTimeout(timer); timer = null; }
      dispatch({ type: 'open' });
    };
    source.onerror = () => {
      dispatch({ type: 'error' });
      if (source.readyState === EventSource.CLOSED) dispatch({ type: 'offline' });
      if (!timer) timer = setTimeout(() => { timer = null; dispatch({ type: 'timeout' }); void probe(); }, RECONNECT_GRACE_MS);
    };
    source.onmessage = (ev) => {
      try {
        const parsed = JSON.parse(ev.data) as { taskId?: unknown; kind?: unknown };
        onTaskEventRef.current(parsed);
      } catch { /* malformed frame: ignore */ }
    };
    const onOffline = () => dispatch({ type: 'offline' });
    const onOnline = () => void probe();
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    return () => {
      closed = true;
      if (timer) clearTimeout(timer);
      source.close();
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
    };
  }, [epoch]);
  const retry = useCallback(() => setEpoch((n) => n + 1), []);
  return { state, retry };
}

/** Sidebar counts for the selected project (one source per number, WUX-06). */
function useSidebarCounts(projectId: string, tick: number): SidebarCounts {
  const [counts, setCounts] = useState<SidebarCounts>({});
  useEffect(() => {
    if (projectId === '') { setCounts({}); return undefined; }
    let cancelled = false;
    const handle = setTimeout(() => {
      void Promise.all([
        listTasks(projectId, { limit: 1 }),
        listTasks(projectId, { limit: 1, status: 'awaiting-review' }),
        listTasks(projectId, { limit: 1, status: 'running' }),
        listTasks(projectId, { limit: 1, status: 'leased' }),
      ]).then(([all, review, running, leased]) => {
        if (cancelled) return;
        setCounts({
          tasks: all.ok ? all.value.total : null,
          reviews: review.ok ? review.value.total : null,
          running: running.ok && leased.ok ? running.value.total + leased.value.total : null,
        });
      });
    }, tick === 0 ? 0 : 1500);
    return () => { cancelled = true; clearTimeout(handle); };
  }, [projectId, tick]);
  return counts;
}

const SETUP_AUTO_KEY = 'devweft-setup-auto-opened';

/** Task page route: the page plus the review/lifecycle actions. */
function TaskPageRoute({ taskId, tab, projectId, onTabChange, onBack, onNotice, onEditChecks }: {
  taskId: string;
  tab: TaskTab;
  projectId: string;
  onTabChange: (tab: TaskTab) => void;
  onBack: () => void;
  onNotice: (text: string) => void;
  onEditChecks: (projectId: string) => void;
}) {
  const [resumeRefusal, setResumeRefusal] = useState<string | null>(null);
  const [pinned, setPinned] = useState<string | undefined>(undefined);
  const [scopes, setScopes] = useState<readonly string[]>([]);
  const [editOpen, setEditOpen] = useState(false);
  const [siblings, setSiblings] = useState<TaskSummary[]>([]);
  useEffect(() => { void sessionScopes().then(setScopes); }, []);
  useEffect(() => {
    if (projectId === '') return;
    void listTasks(projectId, { limit: 100 }).then((r) => { if (r.ok) setSiblings(r.value.rows); });
  }, [projectId]);
  return (
    <TaskPage
      taskId={taskId}
      tab={tab}
      onTabChange={onTabChange}
      onBack={onBack}
      onEditChecks={onEditChecks}
      pinnedDiff={pinned}
      renderActions={(task, reload) => (<>
        <TaskSheetActions
          key={`${task.id}:${task.status}`}
          task={task}
          scopes={scopes}
          editOpen={editOpen}
          onEditOpenChange={setEditOpen}
          allTasks={siblings}
          onNotice={onNotice}
          onDone={() => { setPinned(undefined); setResumeRefusal(null); setEditOpen(false); reload(); }}
          onLifecycleDone={(text) => { setResumeRefusal(null); onNotice(text); reload(); }}
          onPin={(d) => { setPinned(d); if (d !== undefined && tab !== 'changes') onTabChange('changes'); }}
          onResumeRefused={(text) => { setResumeRefusal(text); if (text !== null) reload(); }}
        />
        {resumeRefusal ? <p role="alert" className="review-refusal">{resumeRefusal}</p> : null}
      </>)}
    />
  );
}

/** Setup route (WUX-30): renders inside the normal shell (sidebar + top bar), with a way back. */
function SetupRoute({ children, onExit }: { children: ReactNode; onExit: () => void }) {
  return (
    <div className="setup-route">
      <header className="setup-route-head">
        <div>
          <h1 className="page-title">Get DevWeft ready</h1>
          <p className="page-lede">Connect an agent CLI or provider, choose roles, and run a first task. You can come back here any time from the sidebar.</p>
        </div>
        <button type="button" className="btn btn-secondary" onClick={onExit}>Back to Overview</button>
      </header>
      {children}
    </div>
  );
}

function App() {
  // Correction 3: seed from the remembered choice; AppShell reconciles
  // it against the registry on load (stale → first project; none → '').
  const [storedProject, setStoredProject] = useState<string>(() => readStoredProject() ?? '');
  const storedRef = useRef(storedProject);
  storedRef.current = storedProject;
  const [route, navigate] = useHashRoute(() => storedRef.current);
  const section = route.section;
  const projectId = route.projectId !== '' ? route.projectId : storedProject;
  // The project in the URL is the current one: a workspace page (no project in its URL) must not fall back to an older choice (NEW-3).
  useEffect(() => {
    if (route.projectId !== '' && route.projectId !== storedRef.current) { setStoredProject(route.projectId); rememberProject(route.projectId); }
  }, [route.projectId]);
  const [summary, setSummary] = useState('');
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [paletteMode, setPaletteMode] = useState<'palette' | 'search'>('palette');
  const [knownTasks, setKnownTasks] = useState<TaskSummary[] | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [projectsNonce, setProjectsNonce] = useState(0);
  const [countTick, setCountTick] = useState(0);
  const lastTasksQuery = useRef<Record<string, string>>({});
  // Live sync: task events refresh counts and the task list; project events refresh the project lists.
  const onLiveEvent = useCallback((event: { taskId?: unknown; kind?: unknown }) => {
    if (typeof event.taskId === 'string') setCountTick((n) => n + 1);
    if (event.kind === 'project-registered' || event.kind === 'project-removed') setProjectsNonce((n) => n + 1);
  }, []);
  const { state: connection, retry: retryConnection } = useLiveConnection(onLiveEvent);
  const counts = useSidebarCounts(projectId, countTick);
  // M11-04: the New-task dialog is App-owned so the command palette can open it.
  const [newTaskOpen, setNewTaskOpen] = useState(false);
  // m12 task 1.1: project registration is a local-scope write.
  const [projectRegistrationDisabledReason, setProjectRegistrationDisabledReason] = useState<string | null>(
    'Checking session scope…',
  );
  const [registrationRequest, setRegistrationRequest] = useState(0);
  // Start from an idea with no project: register (create) one first, then open its chat.
  const [registrationCreate, setRegistrationCreate] = useState(false);
  const ideaAfterRegister = useRef(false);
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

  // M10-04 unsaved-roles guard: navigation away from a dirty Roles
  // draft opens the guard banner instead of discarding it.
  const [rolesDirty, setRolesDirty] = useState(false);
  const [rolesGuardOpen, setRolesGuardOpen] = useState(false);
  const [pendingRoute, setPendingRoute] = useState<(Partial<Route> & { section: SectionId }) | null>(null);
  const [setupStepRequest, setSetupStepRequest] = useState<SetupStepId | null>(null);
  const stableRolesDirty = useCallback((dirty: boolean) => setRolesDirty(dirty), []);

  const { toasts, push: pushToast, pause: pauseToast, resume: resumeToast, dismiss: dismissToast } = useToasts();
  const go = useCallback((next: Partial<Route> & { section: SectionId }, opts?: { replace?: boolean }) => {
    const target = { projectId, ...next };
    // A project page with no project used to fall back to '#/' silently (menus looked dead): open Projects and say why.
    if (!target.projectId && target.section !== 'logs' && target.section !== 'dashboard' && formatRoute({ section: target.section, projectId: 'x' }).startsWith('#/p/')) {
      pushToast('Add or select a project first. Tasks, Reviews and Chat belong to a project.');
      navigate({ section: 'projects' });
      return;
    }
    if (section === 'roles' && rolesGuardNeeded(next.section, rolesDirty)) {
      setPendingRoute(target);
      setRolesGuardOpen(true);
      return;
    }
    navigate(target, opts);
  }, [navigate, projectId, pushToast, rolesDirty, section]);
  // Browser Back away from a dirty Roles draft: put Roles back and ask.
  const lastSection = useRef(section);
  useEffect(() => {
    const prev = lastSection.current;
    lastSection.current = section;
    if (prev === 'roles' && section !== 'roles' && rolesDirty) {
      setPendingRoute({ ...route });
      navigate({ section: 'roles', projectId }, { replace: true });
      setRolesGuardOpen(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [section]);

  const selectSection = useCallback((id: SectionId) => go({ section: id }), [go]);
  const { theme, toggle: toggleTheme } = useTheme();

  const stableSummary = useCallback((text: string) => setSummary(text), []);
  const stableNotice = useCallback((text: string) => pushToast(text), [pushToast]);
  const [projectFileRequest, setProjectFileRequest] = useState<{ projectId: string; path: string } | null>(null);
  const openProjectFile = useCallback((path: string) => {
    if (projectId === '') { pushToast(path); return; }
    setProjectFileRequest({ projectId, path });
    go({ section: 'projects' });
  }, [projectId, go, pushToast]);
  const clearProjectFileRequest = useCallback(() => setProjectFileRequest(null), []);
  const stableTasksLoaded = useCallback((tasks: TaskSummary[]) => setKnownTasks(tasks), []);

  useEffect(() => { initialTheme(); }, []);

  // Palette data: the selected project's recent tasks.
  useEffect(() => {
    if (projectId === '') { setKnownTasks(null); return; }
    let cancelled = false;
    void listTasks(projectId, { limit: 100 }).then((r) => { if (!cancelled && r.ok) setKnownTasks(r.value.rows); });
    return () => { cancelled = true; };
  }, [projectId]);

  // Ctrl/Cmd-K opens the palette; `/` outside a text field opens it in search mode.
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

  const openTask = useCallback((taskId: string, status?: string) => {
    const known = status ?? knownTasks?.find((t) => t.id === taskId)?.status;
    go({ section: 'tasks', taskId, taskTab: known === 'awaiting-review' ? 'changes' : 'overview' });
  }, [go, knownTasks]);

  const offlineFailure = pageLevelFailure(connection);
  // WUX-14: back online after an outage → refetch the page, unless a dialog holds unsaved input.
  const wasOffline = useRef(false);
  useEffect(() => {
    if (connection === 'unreachable') { wasOffline.current = true; return; }
    if (connection === 'online' && wasOffline.current) {
      wasOffline.current = false;
      if (!document.querySelector('[role="dialog"]')) setReloadNonce((n) => n + 1);
    }
  }, [connection]);
  const retryView = useCallback(() => {
    setReloadNonce((n) => n + 1);
    retryConnection();
  }, [retryConnection]);

  const openNewTask = useCallback(() => {
    go({ section: 'tasks' });
    setNewTaskOpen(true);
  }, [go]);

  const openSetupStep = useCallback((step: SetupStepId) => {
    setSetupStepRequest(step);
    go({ section: 'setup' });
  }, [go]);

  const viewInTasksInState = useCallback((state: string) => {
    go({ section: 'tasks', query: { state } });
  }, [go]);

  // First-run (M10-03, WUX-30): with no usable provider, Setup opens
  // automatically once per browser; afterwards the Overview banner and
  // the sidebar entry lead there.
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
  useEffect(() => {
    if (!showSetupBanner || section === 'setup') return;
    let opened = false;
    try { opened = localStorage.getItem(SETUP_AUTO_KEY) === '1'; localStorage.setItem(SETUP_AUTO_KEY, '1'); } catch { opened = true; }
    if (!opened && window.location.hash === '') navigate({ section: 'setup' }, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showSetupBanner]);

  // Update banner (notices addendum): fetch /v1/update once on load,
  // dismiss per version via localStorage; never show on 501/error.
  const [updateInfo, setUpdateInfo] = useState<UpdateInfo | null>(null);
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const result = await getJsonShared('/v1/update');
      if (!cancelled && result.ok) {
        const info = result.value as UpdateInfo;
        if (info.updateAvailable && !bannerDismissed(info.latest)) {
          setUpdateInfo(info);
        }
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const selectProject = useCallback((id: string) => {
    const next = id.trim();
    setStoredProject(next);
    if (next) rememberProject(next);
    setKnownTasks(null);
    // Project-scoped page: move the URL to the same page of the new project.
    if (route.projectId !== '' || formatRoute({ section, projectId: 'x' }).startsWith('#/p/')) {
      if (next !== route.projectId) navigate({ section: route.taskId ? 'tasks' : section, projectId: next, query: {} }, { replace: route.projectId === '' || next === '' });
    }
  }, [navigate, route.projectId, route.taskId, section]);

  const setTasksQuery = useCallback((query: Record<string, string>) => {
    lastTasksQuery.current = query;
    navigate({ section: 'tasks', projectId, query }, { replace: true });
  }, [navigate, projectId]);

  const openSession = (sessionId: string) => go({ section: 'sessions', sessionId });

  const view = (() => {
    if (section === 'dashboard') {
      return (
        <DashboardView
          key={`dash-${reloadNonce}-${projectId}`}
          projectId={projectId}
          onOpenTask={(id) => openTask(id)}
          onOpenSession={openSession}
          onViewTasksInState={viewInTasksInState}
          onOpenSetupStep={openSetupStep}
          onOpenProject={() => { ideaAfterRegister.current = false; setRegistrationCreate(false); setRegistrationRequest((n) => n + 1); }}
          onStartIdea={() => {
            if (projectId !== '') { go({ section: 'idea' }); return; }
            ideaAfterRegister.current = true;
            setRegistrationCreate(true);
            setRegistrationRequest((n) => n + 1);
          }}
          setupBanner={showSetupBanner ? { onOpenSetup: () => go({ section: 'setup' }) } : null}
          updateInfo={updateInfo}
          onDismissUpdate={() => { if (updateInfo !== null) { dismissBanner(updateInfo.latest); setUpdateInfo(null); } }}
        />
      );
    }
    if (section === 'idea') {
      // `chat/<ide_…>` is a requirements chat (web-chat-manage); other ids keep the older live-session deep link.
      return route.sessionId && !route.sessionId.startsWith('ide_')
        ? <SessionTerminal sessionId={route.sessionId} projectId={projectId} onOpenSession={openSession} onBack={() => go({ section: 'sessions' })} />
        : (
          <IdeationPanel
            projectId={projectId}
            sessionId={route.sessionId}
            onChatChange={(id, opts) => go({ section: 'idea', ...(id !== null ? { sessionId: id } : {}) }, opts)}
          />
        );
    }
    if (section === 'sessions') {
      return <SessionTerminal sessionId={route.sessionId} projectId={projectId} onOpenSession={openSession} onBack={() => go({ section: 'sessions' })} />;
    }
    if (section === 'projects') {
      return (
        <ProjectsPage
          key={`projects-${reloadNonce}-${projectsNonce}`}
          projectId={projectId}
          onSelectProject={selectProject}
          onOpenRegistration={() => setRegistrationRequest((n) => n + 1)}
          onToast={stableNotice}
          onProjectRemoved={() => setReloadNonce((n) => n + 1)}
          onOpenTask={(id) => openTask(id)}
          fileRequest={projectFileRequest}
          onFileRequestSpent={clearProjectFileRequest}
        />
      );
    }
    if (section === 'agents') {
      return <AgentsPage key={`agents-${reloadNonce}`} onOpenTask={(id) => openTask(id)} projectId={projectId} />;
    }
    if (section === 'vault') return <VaultContainer onNotice={stableNotice} />;
    if (section === 'router') return <RouterPageContainer key={`router-${reloadNonce}`} onNotice={stableNotice} onOpenVault={() => go({ section: 'vault' })} />;
    if (section === 'providers') {
      return (
        <ProvidersHub
          key={`providers-${reloadNonce}`}
          onOpenVault={() => go({ section: 'vault' })}
          onOpenAgents={() => go({ section: 'agents' })}
          onNotice={stableNotice}
        />
      );
    }
    if (section === 'accounts') return <AccountsHub key={`accounts-${reloadNonce}`} onNotice={stableNotice} />;
    if (section === 'setup') {
      return (
        <SetupRoute onExit={() => go({ section: 'dashboard' })}>
          <SetupWizard
            key={`setup-${reloadNonce}-${setupStepRequest ?? 'resume'}`}
            initialStep={setupStepRequest ?? undefined}
            onMounted={() => setSetupStepRequest(null)}
            onOpenVault={() => go({ section: 'vault' })}
            onNotice={stableNotice}
          />
        </SetupRoute>
      );
    }
    if (section === 'tasks' && route.taskId) {
      return (
        <TaskPageRoute
          key={route.taskId}
          taskId={route.taskId}
          tab={route.taskTab ?? 'overview'}
          projectId={projectId}
          onTabChange={(tab) => navigate({ section: 'tasks', projectId, taskId: route.taskId, taskTab: tab }, { replace: true })}
          onBack={() => go({ section: 'tasks', query: lastTasksQuery.current })}
          onNotice={stableNotice}
          // A task opened from Agents or Activity can belong to another project than the URL's.
          onEditChecks={(id) => {
            if (id === '' || id === projectId) return;
            storedRef.current = id;
            setStoredProject(id);
            rememberProject(id);
            setKnownTasks(null);
          }}
        />
      );
    }
    if (section === 'tasks') {
      return (
        <TasksView
          key={`tasks-${reloadNonce}-${projectId}`}
          projectId={projectId}
          onTasksLoaded={stableTasksLoaded}
          onNotice={stableNotice}
          initialFilter={normalizeStateFilter(route.query.state ?? null)}
          initialQuery={route.query.q ?? ''}
          onQueryState={setTasksQuery}
          onOpenTask={(t) => openTask(t.id, t.status)}
          newTaskOpen={newTaskOpen}
          onNewTaskOpenChange={setNewTaskOpen}
          liveTick={countTick}
        />
      );
    }
    if (section === 'logs') return <LogsView onSummary={stableSummary} projectId={projectId} onOpenTask={(id) => openTask(id)} />;
    if (section === 'approvals') return <ApprovalsView projectId={projectId} onNotice={stableNotice} onOpenTask={(id) => openTask(id, 'awaiting-review')} />;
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
    if (section === 'integrations') return <DesignCompanionsContainer />;
    if (section === 'knowledge') return <KnowledgeSearchContainer projectId={projectId} />;
    if (section === 'learn') return <LearnRoute projectId={projectId} missionId={route.missionId} />;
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
            setRolesGuardOpen(false);
            setPendingRoute(null);
          }}
          onLeave={() => {
            const next = pendingRoute;
            setRolesGuardOpen(false);
            setPendingRoute(null);
            setRolesDirty(false);
            if (next) navigate(next);
          }}
        />
      );
    }
    if (section === 'recipes') return <RecipesContainer onNotice={stableNotice} />;
    if (section === 'about') return <AboutView />;
    return null;
  })();

  return (
    <>
      <AppShell
        section={section}
        projectsTick={projectsNonce}
        onSelectSection={selectSection}
        hrefFor={(id) => formatRoute({ section: id, projectId })}
        projectId={projectId}
        onSelectProject={selectProject}
        projectRegistrationDisabledReason={projectRegistrationDisabledReason}
        registrationRequest={registrationRequest}
        registrationCreate={registrationCreate}
        onProjectRegistered={(id) => {
          setProjectsNonce((n) => n + 1);
          if (ideaAfterRegister.current) {
            ideaAfterRegister.current = false;
            navigate({ section: 'idea', projectId: id });
          }
        }}
        connection={connection}
        onRetryConnection={retryView}
        onOpenPalette={() => { setPaletteMode('search'); setPaletteOpen(true); }}
        theme={theme}
        onToggleTheme={toggleTheme}
        counts={counts}
        bareHeader={section === 'tasks' && route.taskId !== undefined}
      >
        {offlineFailure ? <FailureView failure={offlineFailure} onRetry={retryView} /> : null}
        {/* WUX-14: hidden, not unmounted, so a half-typed dialog survives the outage */}
        <div hidden={offlineFailure !== null} className="page-body">
          <ErrorBoundary label={`${section} page`} key={`${section}-${route.taskId ?? ''}`}>
            {view}
          </ErrorBoundary>
        </div>
        {section === 'logs' ? <p className="sr-only" role="status" aria-live="polite">{summary}</p> : null}
      </AppShell>
      <CommandPalette
        open={paletteOpen}
        onOpenChange={setPaletteOpen}
        tasks={knownTasks}
        mode={paletteMode}
        projectId={projectId}
        actions={{
          goToSection: selectSection,
          openTask: (id: string) => openTask(id),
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
      <ToastStack toasts={toasts} onPause={pauseToast} onResume={resumeToast} onDismiss={dismissToast} />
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
  registerServiceWorker();
}
