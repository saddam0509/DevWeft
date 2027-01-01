// Overview (R-H17; brand guide §03 "Development overview" mock, DESIGN
// §06): workspace (eyebrow, title, branch + last refresh, three stat
// tiles, dependency flow, workstream table, recent activity) beside
// one continuous right rail (Needs attention, current architect, next
// recovery, providers). Running workers live on the Agents page; the
// TokenEconomizer panel became one line in the rail's providers entry.
//
// Built against the UX-API-CONTRACTS fixture until `GET /v1/dashboard`
// lands; `loadDashboard()` feature-detects and the fixture banner
// shows while the route is absent. State is a word, never colour
// alone. All agent/task text renders as inert React text.
import { useCallback, useEffect, useRef, useState } from 'react';
import { FlaskConical } from 'lucide-react';
import {
  attentionItems,
  DASHBOARD_POLL_MS,
  isTaskEventRefresh,
  loadDashboard,
  loadQuotaRows,
  nextRecovery,
  overviewKpiTiles,
  type Dashboard,
} from './dashboard.ts';
import type { FailureState } from './failure.ts';
import { OverviewRail, RecentActivity, WorkstreamTable } from './workstream-view.ts';
import { activityLine, boardCards, ProgressBoard, TILE_GROUPS, tileCounts, type BoardSession } from './progress-board.ts';
import { listTasks, type TaskSummary } from './api.ts';
import { loadTasks } from './tasks-model.ts';
import { SkeletonRows } from './ui.ts';
import { loadProjects } from './projects.ts';
import { updateBannerText, type UpdateInfo } from './update-banner.ts';

export function DashboardView({
  projectId = '',
  onOpenTask,
  onOpenSession,
  onViewTasksInState,
  onOpenSetupStep,
  onOpenProject,
  onStartIdea,
  setupBanner,
  updateInfo,
  onDismissUpdate,
}: {
  /** Selected project for the workstream table ('' = none). */
  projectId?: string;
  onOpenTask: (taskId: string) => void;
  /** Open a live session in the web terminal (web-session-terminal). */
  onOpenSession?: (sessionId: string) => void;
  /**
   * Open Setup on the given wizard step (M12-01 deep-link from the
   * TokenEconomizer line in the rail). Optional: when absent the
   * line shows no Set up control.
   */
  onOpenSetupStep?: (step: import('./setup-model.ts').SetupStepId) => void;
  /**
   * Navigate to Tasks filtered to a board state (M10-05). Optional:
   * when absent the count-only columns link via `?state=` in the URL
   * (design D5 — applying the filter on load is a follow-up task).
   */
  onViewTasksInState?: (state: string) => void;
  /** Open the folder-browsing Open / Register project modal (guided-onboarding-and-plain-ux). */
  onOpenProject?: () => void;
  /** Open the AI Requirements & Idea Chat panel (ai-requirements-chat-and-spec-pipeline). */
  onStartIdea?: () => void;
  /**
   * First-run setup banner (M10-03): non-null only when discovery
   * reports no usable provider (pure decision in `setup-model.ts`,
   * fetched by `main.tsx`). Null hides it entirely.
   */
  setupBanner?: { onOpenSetup: () => void } | null;
  /**
   * Update notice (notices addendum): latest release info when an
   * update is available. Fetched once by `main.tsx`; null hides the
   * banner entirely. Dismissed per version via localStorage.
   */
  updateInfo?: UpdateInfo | null;
  /** Dismiss the update notice: writes localStorage (per version) and
   * clears the banner so it hides immediately without a reload. */
  onDismissUpdate?: () => void;
}) {
  const [data, setData] = useState<Dashboard | null>(null);
  const [source, setSource] = useState<'live' | 'fixture' | null>(null);
  const [failure, setFailure] = useState<FailureState | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [tasks, setTasks] = useState<TaskSummary[] | null>(null);
  const [tasksFailure, setTasksFailure] = useState<FailureState | null>(null);
  const [quotaRows, setQuotaRows] = useState<unknown[] | null>(null);
  const [refreshedAt, setRefreshedAt] = useState<number | null>(null);
  const [branch, setBranch] = useState<string | null>(null);
  const reloadInFlight = useRef(false);
  const [sessions, setSessions] = useState<BoardSession[]>([]);
  const [registered, setRegistered] = useState<Array<{ id: string; enabled: boolean }>>([]);
  const [routerReady, setRouterReady] = useState<number | null>(null);
  const [activity, setActivity] = useState<ReadonlyMap<string, string>>(new Map());
  const [clockNow, setClockNow] = useState(() => Date.now());

  const reload = useCallback(async () => {
    if (reloadInFlight.current) return;
    reloadInFlight.current = true;
    try {
      // Workstream rows and quota recovery ride the same reload (poll +
      // SSE); their failures never block the dashboard itself.
      void loadTasks(projectId, listTasks).then((r) => {
        if (r.ok) { setTasks(r.value.rows); setTasksFailure(null); } else { setTasksFailure(r.failure); }
      });
      void loadQuotaRows().then(setQuotaRows);
      void fetch('/v1/router/sources').then((r) => (r.ok ? r.json() : null)).then((body: unknown) => {
        const sources = (body as { sources?: unknown } | null)?.sources;
        setRouterReady(Array.isArray(sources) ? sources.filter((s) => (s as { status?: unknown }).status === 'ready').length : null);
      }).catch(() => setRouterReady(null));
      void fetch('/v1/providers').then((r) => (r.ok ? r.json() : null)).then((body: unknown) => {
        const rows = (body as { rows?: unknown } | null)?.rows;
        if (Array.isArray(rows)) setRegistered(rows.map((r) => ({ id: String((r as { id?: unknown }).id), enabled: (r as { enabled?: unknown }).enabled === true })));
      }).catch(() => undefined);
      void fetch('/v1/sessions').then((r) => (r.ok ? r.json() : null)).then((body: unknown) => {
        const list = (body as { sessions?: unknown } | null)?.sessions;
        if (Array.isArray(list)) setSessions(list as BoardSession[]);
      }).catch(() => undefined);
      const result = await loadDashboard(projectId);
      if (result.ok) {
        setData(result.data);
        setSource(result.source);
        setFailure(null);
        setRefreshedAt(Date.now());
      } else {
        // Keep last-known data on a refresh failure (the connection
        // pill already signals reachability); only a first-load
        // failure replaces the view with the failure state.
        setData((prev) => {
          if (prev === null) setFailure(result.failure);
          return prev;
        });
      }
    } finally {
      reloadInFlight.current = false;
    }
  }, [projectId]);

  useEffect(() => {
    void reload();
  }, [reload, reloadNonce]);

  // Header branch: the selected project's registered target branch (real value only).
  useEffect(() => {
    if (projectId === '') { setBranch(null); return; }
    let live = true;
    void loadProjects().then((r) => {
      if (live && r.ok) setBranch(r.projects.find((p) => p.id === projectId)?.targetBranch ?? null);
    });
    return () => { live = false; };
  }, [projectId]);

  // Live refresh (M10-05): task events over the existing SSE stream,
  // plus a 10 s poll as the safety net. Both funnel into the
  // single-flight reload above.
  useEffect(() => {
    const poll = setInterval(() => { void reload(); }, DASHBOARD_POLL_MS);
    let source: EventSource | null = null;
    try {
      source = new EventSource('/v1/events?tail=0');
      source.onmessage = (ev) => {
        let parsed: unknown = null;
        try {
          parsed = JSON.parse(ev.data) as unknown;
        } catch {
          return;
        }
        const live = parsed as { taskId?: unknown; kind?: unknown } | null;
        if (live && typeof live.taskId === 'string') {
          const line = activityLine(live);
          if (line !== null) setActivity((prev) => new Map(prev).set(live.taskId as string, line));
        }
        if (isTaskEventRefresh(parsed) || (typeof live?.kind === 'string' && live.kind.startsWith('session-'))) void reload();
      };
    } catch {
      source = null;
    }
    return () => {
      clearInterval(poll);
      source?.close();
    };
  }, [reload]);

  // Elapsed times on the board tick once a second.
  useEffect(() => {
    const t = setInterval(() => setClockNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  if (failure) {
    return (
      <section className="panel" role="status" aria-label="Request state">
        <h1 className="page-title">Overview</h1>
        <p>{failure.message}</p>
        {failure.retryable ? (
          <button className="btn btn-secondary" type="button" onClick={() => { setReloadNonce((n) => n + 1); setFailure(null); }}>
            Retry
          </button>
        ) : null}
      </section>
    );
  }
  if (!data) {
    return (
      <section className="panel" aria-labelledby="dashboard-heading">
        <h1 id="dashboard-heading" className="page-title">Overview</h1>
        {/* R-H20: shimmering skeletons instead of bare loading text;
            the sr-only status inside SkeletonRows keeps the summary. */}
        <SkeletonRows label="Loading overview…" />
      </section>
    );
  }

  const now = clockNow;
  const counts = tileCounts(projectId === '' ? null : tasks, projectId === '' ? data.taskCounts : null);
  const kpis = data.overview ? overviewKpiTiles(data).filter((k) => k.display !== '—' && k.key !== 'utilisation') : [];
  const architects = data.architects ?? [];
  const architect = architects.find((a) => a.projectId === projectId) ?? architects[0] ?? null;
  const meta = [
    branch,
    tasks && projectId !== '' ? `${tasks.length} task${tasks.length === 1 ? '' : 's'}` : null,
    refreshedAt === null ? null : `refreshed ${new Date(refreshedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
  ].filter((v): v is string => v !== null && v !== '');

  return (
    <section className="ov" aria-labelledby="dashboard-heading">
      <div className="ov-workspace">
        <header className="ov-hero">
          <h1 id="dashboard-heading" className="page-title">{projectId === '' ? 'All projects' : projectId}</h1>
          {meta.length > 0 ? <p className="ov-meta">{meta.join(' · ')}</p> : null}
        </header>
        {updateInfo ? (
          <div className="setup-banner panel" role="status" aria-label="Update available">
            <p>
              {updateBannerText(updateInfo)}{' '}
              <a href={updateInfo.url} target="_blank" rel="noopener noreferrer">What's new</a>{' · '}
              <a href="https://devweft.pages.dev/docs/updating/" target="_blank" rel="noopener noreferrer">How to update</a>
            </p>
            <button type="button" className="btn btn-secondary" aria-label="Dismiss update notice" onClick={onDismissUpdate}>
              Dismiss
            </button>
          </div>
        ) : null}
        {setupBanner ? (
          <div className="setup-banner panel" role="status" aria-label="Finish setup">
            <p>
              <strong>No working model setup yet.</strong> Run the guided setup to connect a
              free or paid AI provider on this machine — takes a couple of minutes.
            </p>
            <button type="button" className="btn btn-primary" onClick={setupBanner.onOpenSetup}>
              Start guided setup
            </button>
          </div>
        ) : null}
        {(projectId === '' || setupBanner) ? (
          <section className="panel" aria-label="Start here" style={{ padding: 'var(--space-4)', marginBottom: 'var(--space-4)' }}>
            <h3 style={{ margin: '0 0 var(--space-2)' }}>Start here</h3>
            <p className="note" style={{ margin: '0 0 var(--space-3)' }}>
              DevWeft covers the full loop: Idea &amp; BRS → OpenSpec → Build → Test &amp; Review → Deploy. You can start at any step.
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 'var(--space-3)' }}>
              <div className="panel" style={{ padding: 'var(--space-3)' }}>
                <strong>1. Discuss an idea</strong>
                <p className="note" style={{ margin: '6px 0 10px' }}>Chat with any AI (free or paid), save a BRS/PRD doc, and draft an OpenSpec change.</p>
                {onStartIdea ? (
                  <button type="button" className="btn btn-primary" onClick={onStartIdea}>Start from an idea</button>
                ) : null}
              </div>
              <div className="panel" style={{ padding: 'var(--space-3)' }}>
                <strong>2. Open existing work</strong>
                <p className="note" style={{ margin: '6px 0 10px' }}>Browse folders to resume any Git repository, OpenSpec change, or existing project.</p>
                {onOpenProject ? (
                  <button type="button" className="btn btn-secondary" onClick={onOpenProject}>Open existing project</button>
                ) : null}
              </div>
              <div className="panel" style={{ padding: 'var(--space-3)' }}>
                <strong>3. Connect an AI provider</strong>
                <p className="note" style={{ margin: '6px 0 10px' }}>Use OmniRoute, OpenCode, Claude, Codex, Gemini, Ollama, or your own API key (free-only by default).</p>
                {onOpenSetupStep ? (
                  <button type="button" className="btn btn-secondary" onClick={() => onOpenSetupStep('detect')}>Set up AI provider</button>
                ) : null}
              </div>
            </div>
          </section>
        ) : null}
        {source === 'fixture' ? (
          <p className="fixture-banner" role="status">
            <FlaskConical size={16} aria-hidden="true" />
            <span>
              Showing contract fixture data — the live <code>GET /v1/dashboard</code> route is not
              available yet (404/501). Everything below is inert sample data.
            </span>
          </p>
        ) : null}
        <div className="ov-tiles" role="group" aria-label="Task states">
          {TILE_GROUPS.map((g) => {
            const n = counts[g.key];
            return (
              <button key={g.key} type="button" className={`ov-tile ov-tile-${g.key}`} disabled={!onViewTasksInState}
                aria-label={`${g.label}: ${n ?? 'unknown'}`} onClick={() => onViewTasksInState?.(g.drill)}>
                <span className="ov-tile-label">{g.label}</span>
                <strong className="ov-tile-value">{n ?? '—'}</strong>
              </button>
            );
          })}
        </div>
        {kpis.length > 0 ? (
          <p className="ov-kpi-line" aria-label="Delivery KPIs">
            {kpis.map((k, i) => (
              <span key={k.key}>
                {i > 0 ? <span className="ov-kpi-sep" aria-hidden="true">·</span> : null}
                {k.drillState && onViewTasksInState
                  ? <button type="button" className="ov-kpi-link" onClick={() => onViewTasksInState(k.drillState as string)}>{k.label} <strong>{k.display}</strong></button>
                  : <>{k.label} <strong>{k.display}</strong></>}
              </span>
            ))}
          </p>
        ) : null}
        <ProgressBoard
          cards={boardCards({ projectId, tasks, agents: data.agents, sessions, activity })}
          now={clockNow}
          projectLabel={projectId === '' ? 'any project' : projectId}
          onOpenTask={onOpenTask}
          onOpenSession={onOpenSession}
          onViewReady={onViewTasksInState ? () => onViewTasksInState('ready') : undefined}
        />
        {projectId !== '' ? <h3 className="pb-title ov-section-title">Recent tasks</h3> : null}
        <WorkstreamTable
          projectId={projectId}
          tasks={tasks}
          failure={tasksFailure}
          onOpenTask={onOpenTask}
          onViewAll={onViewTasksInState ? () => onViewTasksInState('all') : undefined}
        />
        <RecentActivity events={data.recentEscalations} onOpenTask={onOpenTask} />
      </div>
      <OverviewRail
        attention={attentionItems(projectId !== '' && tasks !== null
          // Same scope as the tiles: this project's own tasks, not every project's.
          ? { ...data, taskCounts: tasks.reduce<Record<string, number>>((m, t) => ({ ...m, [t.status]: (m[t.status] ?? 0) + 1 }), {}) }
          : data)}
        architect={architect}
        recovery={nextRecovery(quotaRows, now)}
        providers={data.providers}
        registered={registered}
        routerReady={routerReady}
        tokenEconomizer={data.tokenEconomizer}
        now={now}
        onDrill={onViewTasksInState}
        onOpenSetupPlugins={onOpenSetupStep ? () => onOpenSetupStep('plugins') : undefined}
      />
    </section>
  );
}
