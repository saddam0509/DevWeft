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
  flowStages,
  isTaskEventRefresh,
  loadDashboard,
  loadQuotaRows,
  nextRecovery,
  overviewKpiTiles,
  overviewMetrics,
  type Dashboard,
} from './dashboard.ts';
import type { FailureState } from './failure.ts';
import { DependencyFlow, OverviewRail, OverviewStats, RecentActivity, WorkstreamTable } from './workstream-view.ts';
import { listTasks, type TaskSummary } from './api.ts';
import { loadTasks } from './tasks-model.ts';
import { SkeletonRows } from './shell.tsx';
import { loadProjects } from './projects.ts';

export function DashboardView({
  projectId = '',
  onOpenTask,
  onViewTasksInState,
  onOpenSetupStep,
  onOpenProject,
  onStartIdea,
  setupBanner,
}: {
  /** Selected project for the workstream table ('' = none). */
  projectId?: string;
  onOpenTask: (taskId: string) => void;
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
      const result = await loadDashboard();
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
      source = new EventSource('/v1/events');
      source.onmessage = (ev) => {
        let parsed: unknown = null;
        try {
          parsed = JSON.parse(ev.data) as unknown;
        } catch {
          return;
        }
        if (isTaskEventRefresh(parsed)) void reload();
      };
    } catch {
      source = null;
    }
    return () => {
      clearInterval(poll);
      source?.close();
    };
  }, [reload]);

  if (failure) {
    return (
      <section className="panel" role="status" aria-label="Request state">
        <h2>Overview</h2>
        <p>{failure.message}</p>
        {failure.retryable ? (
          <button type="button" onClick={() => { setReloadNonce((n) => n + 1); setFailure(null); }}>
            Retry
          </button>
        ) : null}
      </section>
    );
  }
  if (!data) {
    return (
      <section className="panel" aria-labelledby="dashboard-heading">
        <h2 id="dashboard-heading">Overview</h2>
        {/* R-H20: shimmering skeletons instead of bare loading text;
            the sr-only status inside SkeletonRows keeps the summary. */}
        <SkeletonRows label="Loading overview…" />
      </section>
    );
  }

  const now = Date.now();
  const architects = data.architects ?? [];
  const architect = architects.find((a) => a.projectId === projectId) ?? architects[0] ?? null;
  const meta = [
    branch,
    refreshedAt === null ? null : `last refresh ${new Date(refreshedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
  ].filter((v): v is string => v !== null && v !== '');

  return (
    <section className="ov" aria-labelledby="dashboard-heading">
      <div className="ov-workspace">
        <p className="ov-eyebrow ov-caps">{projectId === '' ? 'All projects / Overview' : 'Project / Overview'}</p>
        <h2 id="dashboard-heading" className="ov-title">Development overview</h2>
        {meta.length > 0 ? <p className="ov-meta">{meta.join(' · ')}</p> : null}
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
        ) : (
          <nav className="panel" aria-label="Project lifecycle" style={{ padding: 'var(--space-3)', marginBottom: 'var(--space-3)', display: 'flex', flexWrap: 'wrap', gap: 'var(--space-2)', alignItems: 'center' }}>
            <strong style={{ fontSize: 'var(--text-sm)' }}>Lifecycle:</strong>
            {onStartIdea ? <button type="button" className="btn btn-ghost" onClick={onStartIdea}>1. Idea &amp; BRS</button> : <span className="chip">1. Idea &amp; BRS</span>}
            <span aria-hidden="true">→</span>
            <span className="chip">2. OpenSpec</span>
            <span aria-hidden="true">→</span>
            {onViewTasksInState ? <button type="button" className="btn btn-ghost" onClick={() => onViewTasksInState('running')}>3. Build ({data.taskCounts.running ?? '—'})</button> : <span className="chip">3. Build</span>}
            <span aria-hidden="true">→</span>
            {onViewTasksInState ? <button type="button" className="btn btn-ghost" onClick={() => onViewTasksInState('awaiting-review')}>4. Review ({data.taskCounts['awaiting-review'] ?? '—'})</button> : <span className="chip">4. Review</span>}
            <span aria-hidden="true">→</span>
            <span className="chip">5. Deploy (human-approved)</span>
          </nav>
        )}
        {source === 'fixture' ? (
          <p className="fixture-banner" role="status">
            <FlaskConical size={16} aria-hidden="true" />
            <span>
              Showing contract fixture data — the live <code>GET /v1/dashboard</code> route is not
              available yet (404/501). Everything below is inert sample data.
            </span>
          </p>
        ) : null}
        {/* Metrics come from taskCounts only (overviewMetrics): unknown is `—`, never a guessed zero. */}
        <OverviewStats metrics={overviewMetrics(data)} onDrill={onViewTasksInState} />
        {/* Shared overview KPIs render verbatim from the server payload (D7);
            absent on older controllers => no tiles (honest absence). */}
        {data.overview ? (
          <div className="ov-kpis" role="group" aria-label="Overview KPIs">
            {overviewKpiTiles(data).map((tile) => (
              <button
                key={tile.key}
                type="button"
                className={`ov-kpi ov-kpi-${tile.key} br-glass`}
                disabled={!onViewTasksInState || !tile.drillState}
                aria-label={`${tile.label}: ${tile.display}${tile.detail ? ` (${tile.detail})` : ''}`}
                onClick={tile.drillState ? () => onViewTasksInState?.(tile.drillState as string) : undefined}
              >
                <span className="ov-label">{tile.label}</span>
                <strong className="ov-value">{tile.display}</strong>
                {tile.detail ? <span className="ov-detail">{tile.detail}</span> : null}
              </button>
            ))}
          </div>
        ) : null}
        {data.overview?.integrations ? (
          <p className="ov-trend" aria-label="Integrations trend, last 14 days">
            {data.overview.integrations.trend.map((t) => `${t.day}: ${t.count}`).join(' · ')}
          </p>
        ) : null}
        <DependencyFlow stages={flowStages(data)} onDrill={onViewTasksInState} />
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
        attention={attentionItems(data)}
        architect={architect}
        recovery={nextRecovery(quotaRows, now)}
        providers={data.providers}
        tokenEconomizer={data.tokenEconomizer}
        now={now}
        onDrill={onViewTasksInState}
        onOpenSetupPlugins={onOpenSetupStep ? () => onOpenSetupStep('plugins') : undefined}
      />
    </section>
  );
}
