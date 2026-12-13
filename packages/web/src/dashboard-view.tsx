// Dashboard view (M9-01, DW-003/DW-024; ADR-041/018/019; R-H08): stat
// tiles, orchestration flow, the project workstream table, live agent
// cards, TokenEconomizer and recent escalations. The old state board
// and the agent-to-board thread overlay were removed in R-H08 — the
// workstream table and the flow panel cover them.
//
// Built against the UX-API-CONTRACTS fixture until `GET /v1/dashboard`
// lands; `loadDashboard()` feature-detects and the fixture banner
// shows while the route is absent. State is icon + label, never
// colour alone. All agent/task text renders as inert React text.
import { useCallback, useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  AlertTriangle,
  BadgeCheck,
  Ban,
  Circle,
  Code2,
  Compass,
  Eye,
  FileText,
  FlaskConical,
  Hammer,
  HeartPulse,
  Hourglass,
  Play,
  Server,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import {
  attentionItems,
  architectCopy,
  DASHBOARD_POLL_MS,
  flowStages,
  isTaskEventRefresh,
  loadDashboard,
  overviewMetrics,
  providerHealthCopy,
  stateMeta,
  type Dashboard,
  type RoleId,
} from './dashboard.ts';
import { TokenEconomizerPanel } from './tokeneconomizer-view.ts';
import type { FailureState } from './failure.ts';
import { transitionFor, SPRING_PRESETS } from './motion.ts';
import { WorkstreamPanel } from './workstream-view.ts';
import { listTasks, type TaskSummary } from './api.ts';
import { loadTasks } from './tasks-model.ts';
import { elapsedLabel } from './time.ts';
import { StatTile, RelativeTime } from './primitives.tsx';

function stateIcon(state: string): LucideIcon {
  switch (state) {
    case 'running': return Play;
    case 'awaiting-review':
    case 'review': return Hourglass;
    case 'failed': return Ban;
    case 'done':
    case 'completed': return BadgeCheck;
    default: return Circle;
  }
}

export function StateChip({ state }: { state: string }) {
  const meta = stateMeta(state);
  const Icon = stateIcon(state);
  return (
    <span className={`state-chip ${meta.className}`}>
      <Icon size={13} aria-hidden="true" />
      <span>{meta.label}</span>
    </span>
  );
}

const ROLE_GLYPHS: Record<Exclude<RoleId, never>, { Icon: LucideIcon; letter: string; className: string }> = {
  architect: { Icon: Compass, letter: 'A', className: 'agent-avatar-role-architect' },
  planner: { Icon: Compass, letter: 'P', className: 'agent-avatar-role-planner' },
  coder: { Icon: Code2, letter: 'C', className: 'agent-avatar-role-coder' },
  reviewer: { Icon: Eye, letter: 'R', className: 'agent-avatar-role-reviewer' },
  tester: { Icon: Hammer, letter: 'T', className: 'agent-avatar-role-tester' },
  docs: { Icon: FileText, letter: 'D', className: 'agent-avatar-role-docs' },
};

/** Role-coloured glyph avatar: the role's icon in a tinted circle. */
function AgentAvatar({ role }: { role: RoleId | null }) {
  const glyph = role ? ROLE_GLYPHS[role] : null;
  const Icon = glyph?.Icon ?? Wrench;
  return (
    <span className={`agent-avatar ${glyph?.className ?? 'agent-avatar-role-none'}`} aria-hidden="true">
      <Icon size={18} />
    </span>
  );
}

/** Live ticking elapsed timer for a running agent (1 s cadence). */
function AgentTimer({ startedAt }: { startedAt: string | null }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  return (
    <span className="agent-timer counter" aria-label={`Elapsed ${elapsedLabel(startedAt, now)}`}>
      {elapsedLabel(startedAt, now)}
    </span>
  );
}

export function DashboardView({
  projectId = '',
  onOpenTask,
  onViewTasksInState,
  onOpenSetupStep,
  setupBanner,
}: {
  /** Selected project for the workstream table ('' = none). */
  projectId?: string;
  onOpenTask: (taskId: string) => void;
  /**
   * Open Setup on the given wizard step (M12-01 deep-link from the
   * TokenEconomizer empty state). Optional: when absent the panel's
   * control is inert and only the CLI hint acts.
   */
  onOpenSetupStep?: (step: import('./setup-model.ts').SetupStepId) => void;
  /**
   * Navigate to Tasks filtered to a board state (M10-05). Optional:
   * when absent the count-only columns link via `?state=` in the URL
   * (design D5 — applying the filter on load is a follow-up task).
   */
  onViewTasksInState?: (state: string) => void;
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
  const reloadInFlight = useRef(false);
  const reducedMotion = useReducedMotion() ?? false;

  const reload = useCallback(async () => {
    if (reloadInFlight.current) return;
    reloadInFlight.current = true;
    try {
      // Workstream rows ride the same reload (poll + SSE); a task
      // failure never blocks the dashboard itself.
      void loadTasks(projectId, listTasks).then((r) => {
        if (r.ok) { setTasks(r.value); setTasksFailure(null); } else { setTasksFailure(r.failure); }
      });
      const result = await loadDashboard();
      if (result.ok) {
        setData(result.data);
        setSource(result.source);
        setFailure(null);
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
        <p role="status">Loading overview…</p>
      </section>
    );
  }

  const layoutTransition = transitionFor(SPRING_PRESETS.layout!, reducedMotion);
  // R-H01 / MM-14 (DESIGN §06): the four Overview metrics come from
  // `taskCounts` only (see `overviewMetrics` in dashboard.ts) — a
  // state with no key is unknown (`—`), never a guessed zero, and no
  // sparkline is drawn: no endpoint returns a real series today, so
  // the old seed-derived trend (fabricated from the tile total) is
  // gone. Tiles drill into Tasks via the existing state-filter path.
  const metrics = overviewMetrics(data);
  const attention = attentionItems(data);
  const refreshStamp = new Date().toLocaleTimeString();

  return (
    <section aria-labelledby="dashboard-heading">
      <p className="overview-eyebrow">Control center / Overview · all projects</p>
      <h2 id="dashboard-heading" className="page-title">Development overview</h2>
      <p className="overview-refresh">
        Last refresh <span className="counter">{refreshStamp}</span> · free-model runs{' '}
        <span className="counter">{data.freeRuns}</span> · paid-model runs{' '}
        <span className="counter">{data.paidRuns}</span>
      </p>
      {setupBanner ? (
        <div className="setup-banner panel" role="status" aria-label="Finish setup">
          <p>
            <strong>No working model setup yet.</strong> Run the guided setup to connect a
            free model on this machine — it takes a couple of minutes and needs no CLI.
          </p>
          <button type="button" className="btn-primary" onClick={setupBanner.onOpenSetup}>
            Start guided setup
          </button>
        </div>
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

      <div className="overview-grid">
      <div className="overview-main">
      <div className="kpi-row" role="group" aria-label="Overview metrics">
        {metrics.map((metric) => {
          const iconByKey = {
            verified: <BadgeCheck size={18} aria-hidden="true" />,
            running: <Play size={18} aria-hidden="true" />,
            review: <Hourglass size={18} aria-hidden="true" />,
            blocked: <Ban size={18} aria-hidden="true" />,
          }[metric.key];
          const tintByKey = {
            verified: 'stat-icon-tint-done',
            running: 'stat-icon-tint-running',
            review: 'stat-icon-tint-review',
            blocked: 'stat-icon-tint-failed',
          }[metric.key];
          return (
            <StatTile
              key={metric.key}
              icon={iconByKey}
              value={metric.value}
              label={metric.label}
              tintClass={tintByKey}
              onActivate={
                metric.drillState && onViewTasksInState
                  ? () => onViewTasksInState(metric.drillState!)
                  : undefined
              }
            />
          );
        })}
      </div>

      <div className="panel flow-panel" aria-labelledby="flow-heading">
        <h3 id="flow-heading" className="section-label">Orchestration flow</h3>
        <ol className="flow">
          {flowStages(data).map((stage) => (
            <li key={stage.key} className={`flow-node flow-${stage.key}`}>
              <button
                type="button"
                disabled={!onViewTasksInState}
                onClick={() => onViewTasksInState?.(stage.drillState)}
                aria-label={`${stage.label}: ${stage.value ?? 'unknown'}`}
              >
                <span className="flow-label">{stage.label}</span>
                <span className="flow-count counter">{stage.value ?? '—'}</span>
              </button>
            </li>
          ))}
        </ol>
      </div>

      <WorkstreamPanel
        projectId={projectId}
        tasks={tasks}
        failure={tasksFailure}
        onOpenTask={onOpenTask}
        onViewAll={onViewTasksInState ? () => onViewTasksInState('all') : undefined}
      />

      <div className="panel">
          <h3 className="section-label">
            <HeartPulse size={16} aria-hidden="true" /> Live agents
          </h3>
          <ul className="agent-grid">
            {data.agents.map((agent) => (
              <motion.li
                key={agent.taskId}
                className="agent-card"
                data-running={agent.state === 'running' ? 'true' : 'false'}
                initial={{ opacity: 0, y: reducedMotion ? 0 : 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={layoutTransition}
              >
                <div className="agent-head">
                  <AgentAvatar role={agent.role} />
                  <div className="agent-identity">
                    <button
                      type="button"
                      className="agent-title-link"
                      onClick={() => onOpenTask(agent.taskId)}
                      aria-label={`Open task ${agent.taskId}: ${agent.title}`}
                    >
                      {agent.taskId} — {agent.title}
                    </button>
                  </div>
                  <StateChip state={agent.state} />
                </div>
                <div className="agent-meta">
                  {agent.model ? (
                    <span className="model-chip">{agent.model}</span>
                  ) : (
                    <span className="model-chip" aria-label="model unknown" title="model unknown">—</span>
                  )}
                  {agent.role ? <span className="role-chip">{agent.role}</span> : null}
                  {agent.state === 'running' ? <AgentTimer startedAt={agent.startedAt} /> : null}
                  <span className="agent-attempt">attempt {agent.attempt}</span>
                </div>
                {agent.state === 'running' ? <div className="agent-shimmer" aria-hidden="true" /> : null}
              </motion.li>
            ))}
          </ul>
          {data.agents.length === 0 ? <p>No agents are running.</p> : null}
        </div>

      <TokenEconomizerPanel
        rows={data.tokenEconomizer}
        onOpenAgentPlugins={onOpenSetupStep ? () => onOpenSetupStep('plugins') : undefined}
      />

      <div className="panel">
        <h3 className="section-label">
          <AlertTriangle size={16} aria-hidden="true" /> Recent escalations
        </h3>
        {data.recentEscalations.length === 0 ? (
          <p>No recent escalations.</p>
        ) : (
          <ul className="events">
            {data.recentEscalations.map((e) => (
              <li key={`${e.taskId}-${e.at}`}>
                <button type="button" className="task-link" onClick={() => onOpenTask(e.taskId)}>{e.taskId}</button>
                <span> — </span>
                <RelativeTime value={e.at} />
                <span> — {e.reason}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
      </div>
      <aside className="overview-inspector" aria-label="Needs attention and providers">
        <div className="panel attention-panel" aria-labelledby="attention-heading">
          <h3 id="attention-heading" className="section-label">
            <AlertTriangle size={16} aria-hidden="true" /> Needs attention
          </h3>
          {attention.length === 0 ? (
            <p className="attention-empty">Nothing needs attention right now.</p>
          ) : (
            <ul className="attention-list">
              {attention.map((item) => (
                <li key={item.key}>
                  {item.taskId ? (
                    <button type="button" className="task-link" onClick={() => onOpenTask(item.taskId!)}>
                      {item.text}
                    </button>
                  ) : item.drillState && onViewTasksInState ? (
                    <button type="button" className="task-link" onClick={() => onViewTasksInState(item.drillState!)}>
                      {item.text}
                    </button>
                  ) : (
                    <span>{item.text}</span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="panel architect-panel">
          <h3 className="section-label">
            <Compass size={16} aria-hidden="true" /> Current architect
          </h3>
          {(data.architects ?? []).length === 0 ? (
            <p>No architect lease reported.</p>
          ) : (
            <ul className="tasks">
              {(data.architects ?? []).map((a) => {
                const copy = architectCopy(a, Date.now());
                return (
                  <li key={a.projectId} className="architect-row">
                    <strong>{copy.holder}</strong>
                    <span className="architect-epoch">{a.projectId} · {copy.epochLabel}</span>
                    <span className={`architect-status ${copy.className}`}>{copy.status}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="panel">
          <h3 className="section-label">
            <Server size={16} aria-hidden="true" /> Provider health
          </h3>
          {data.providers.length === 0 ? (
            <p>No providers reported.</p>
          ) : (
            <ul className="tasks">
              {data.providers.map((p) => {
                // R-H01 / OP-8: honest copy only — `healthy: true` means
                // signed-in with no pause reported (see providerHealth-
                // Copy); a missing percent is "quota — unknown", never
                // an invented figure, and never the word "Healthy".
                const health = providerHealthCopy(p);
                return (
                  <li key={p.id}>
                    <span>{p.id}</span>
                    <span className={`state-chip ${health.className}`}>
                      <span aria-hidden="true">{health.symbol}</span> {health.label}
                    </span>
                    {p.quotaUsedPct !== null ? (
                      <span className="counter">quota used {p.quotaUsedPct}%</span>
                    ) : (
                      <span aria-label="quota unknown" title="quota unknown">quota — unknown</span>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>

      </aside>
      </div>
    </section>
  );
}
