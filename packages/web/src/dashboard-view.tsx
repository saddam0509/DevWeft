// Dashboard view (M9-01, DW-003/DW-024; ADR-041/018/019; premium
// correction 1 + 2): live agent cards linked to their own board
// cards. At rest there is NO line — each pair carries a small
// matching colour dot. Hovering/focusing a card draws the ONE
// measured SVG thread for that pair, routed through the empty lane
// between the Live agents panel and the board (rects via
// ResizeObserver + scroll + resize, geometry in `threads.ts`), and
// only while both ends are measured and visible — a thread to a
// hidden column (phones) is never drawn. The dash flows while the
// agent runs (stylesheet keyframes) and settles when it stops;
// frozen under reduced motion.
//
// Built against the UX-API-CONTRACTS fixture until `GET /v1/dashboard`
// lands; `loadDashboard()` feature-detects and the fixture banner
// shows while the route is absent. State is icon + label, never
// colour alone. All agent/task text renders as inert React text.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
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
  boardColumnModel,
  DASHBOARD_POLL_MS,
  flowStages,
  isTaskEventRefresh,
  loadDashboard,
  overviewMetrics,
  providerHealthCopy,
  stateMeta,
  type Dashboard,
  type DashboardAgent,
  type RoleId,
} from './dashboard.ts';
import { TokenEconomizerPanel } from './tokeneconomizer-view.ts';
import type { FailureState } from './failure.ts';
import { transitionFor, SPRING_PRESETS } from './motion.ts';
import { buildThreadPaths, pairDotIndex, rectInViewport, type ThreadEnd, type ThreadPath } from './threads.ts';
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

/**
 * Measure agent-card and board-card rects relative to the host,
 * recomputing on resize, scroll (either axis — the page scrolls and
 * board columns may scroll internally), host/card size changes, and
 * after each render of new data. Elements the host cannot see
 * (display:none, off-viewport) report `visible: false`, so
 * `buildThreadPaths` drops their threads entirely.
 */
function useThreadPaths(
  hostRef: React.RefObject<HTMLDivElement | null>,
  agentRefs: React.RefObject<Map<string, HTMLElement | null>>,
  boardRefs: React.RefObject<Map<string, HTMLElement | null>>,
  agents: readonly DashboardAgent[],
  depKey: string,
  /** Hovered/focused pair (correction 2); null at rest draws nothing. */
  focusTaskId: string | null,
  /** Live agents panel + board elements bounding the thread lane. */
  laneRefs: { panel: React.RefObject<HTMLElement | null>; board: React.RefObject<HTMLElement | null> },
): ThreadPath[] {
  const [paths, setPaths] = useState<ThreadPath[]>([]);

  const measure = useCallback((): void => {
    const host = hostRef.current;
    if (!host) return;
    const hostRect = host.getBoundingClientRect();
    if (hostRect.width === 0 || hostRect.height === 0) return;
    const toEnd = (taskId: string, el: HTMLElement | null): ThreadEnd | null => {
      if (!el) return null;
      const rect = el.getBoundingClientRect();
      const local = {
        left: rect.left - hostRect.left,
        top: rect.top - hostRect.top,
        width: rect.width,
        height: rect.height,
      };
      const style = window.getComputedStyle(el);
      const visible =
        style.display !== 'none'
        && style.visibility !== 'hidden'
        && rectInViewport(local, hostRect.width, hostRect.height, 2)
        && rectInViewport(rect, window.innerWidth, window.innerHeight, 2);
      return { taskId, rect: local, visible };
    };
    const agentEnds: ThreadEnd[] = [];
    const boardEnds: ThreadEnd[] = [];
    for (const agent of agents) {
      const end = toEnd(agent.taskId, agentRefs.current?.get(agent.taskId) ?? null);
      if (end) agentEnds.push(end);
      const target = toEnd(agent.taskId, boardRefs.current?.get(agent.taskId) ?? null);
      if (target) boardEnds.push(target);
    }
    // Lane: the empty strip between the Live agents panel and the
    // board. The thread runs horizontally along its midpoint so it
    // never crosses card text (correction 2).
    let laneY: number | undefined;
    const panelEl = laneRefs.panel.current;
    const boardEl = laneRefs.board.current;
    if (panelEl && boardEl) {
      const panelRect = panelEl.getBoundingClientRect();
      const boardRect = boardEl.getBoundingClientRect();
      if (panelRect.height > 0 && boardRect.height > 0) {
        const panelBottom = panelRect.bottom - hostRect.top;
        const boardTop = boardRect.top - hostRect.top;
        if (boardTop > panelBottom) laneY = (panelBottom + boardTop) / 2;
      }
    }
    setPaths((prev) => {
      const next = buildThreadPaths({ agents: agentEnds, board: boardEnds, focusTaskId, laneY });
      const same =
        prev.length === next.length
        && prev.every((p, i) => p.taskId === next[i]?.taskId && p.d === next[i]?.d);
      return same ? prev : next;
    });
  }, [agentRefs, agents, boardRefs, focusTaskId, hostRef, laneRefs]);

  useLayoutEffect(() => {
    measure();
  }, [measure, depKey]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;
    const raf = (): void => {
      requestAnimationFrame(measure);
    };
    const observer = new ResizeObserver(raf);
    observer.observe(host);
    for (const el of agentRefs.current?.values() ?? []) if (el) observer.observe(el);
    for (const el of boardRefs.current?.values() ?? []) if (el) observer.observe(el);
    window.addEventListener('resize', raf);
    window.addEventListener('scroll', raf, true);
    raf();
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', raf);
      window.removeEventListener('scroll', raf, true);
    };
    // Re-subscribe when the measured set changes (depKey = data identity).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [measure, depKey]);

  return paths;
}

export function DashboardView({
  onOpenTask,
  onViewTasksInState,
  onOpenSetupStep,
  setupBanner,
}: {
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
  const [showAllDone, setShowAllDone] = useState(false);
  const reloadInFlight = useRef(false);
  // Correction 2: the hovered/focused pair whose thread is drawn.
  const [hoveredTaskId, setHoveredTaskId] = useState<string | null>(null);
  const reducedMotion = useReducedMotion() ?? false;

  const hostRef = useRef<HTMLDivElement | null>(null);
  const agentRefs = useRef<Map<string, HTMLElement | null>>(new Map());
  const boardRefs = useRef<Map<string, HTMLElement | null>>(new Map());
  const agentsPanelRef = useRef<HTMLDivElement | null>(null);
  const boardRef = useRef<HTMLDivElement | null>(null);
  const laneRefs = useMemo(
    () => ({ panel: agentsPanelRef, board: boardRef }),
    [],
  );

  const reload = useCallback(async () => {
    if (reloadInFlight.current) return;
    reloadInFlight.current = true;
    try {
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
  }, []);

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

  const columns = useMemo(() => (data ? boardColumnModel(data) : []), [data]);

  const depKey = useMemo(
    () => (data ? data.agents.map((a) => `${a.taskId}:${a.state}`).join('|') : ''),
    [data],
  );
  const threads = useThreadPaths(hostRef, agentRefs, boardRefs, data?.agents ?? [], depKey, hoveredTaskId, laneRefs);

  // Pair handlers (correction 2): hovering or keyboard-focusing either
  // card of a pair draws its thread and highlights both cards. Blur
  // only clears when focus leaves the card entirely (focus-within).
  const pairHandlers = (taskId: string) => ({
    onMouseEnter: () => setHoveredTaskId(taskId),
    onMouseLeave: () => setHoveredTaskId((cur) => (cur === taskId ? null : cur)),
    onFocus: () => setHoveredTaskId(taskId),
    onBlur: (e: React.FocusEvent) => {
      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
        setHoveredTaskId((cur) => (cur === taskId ? null : cur));
      }
    },
  });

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
      <p className="overview-eyebrow">Control center / Overview</p>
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

      <div className="thread-host" ref={hostRef}>
        {/* ONE overlay for the whole dashboard: the hovered/focused
            pair's thread only (correction 2); at rest the pair dots
            on the cards carry the linkage. */}
        <svg className="thread-svg" aria-hidden="true" focusable="false">
          {threads.map((path) => (
            <path
              key={path.taskId}
              className={`thread-path ${data.agents.find((a) => a.taskId === path.taskId)?.state === 'running' ? 'thread-active' : 'thread-settled'}`}
              d={path.d}
            />
          ))}
        </svg>

        <div className="panel" ref={agentsPanelRef}>
          <h3 className="section-label">
            <HeartPulse size={16} aria-hidden="true" /> Live agents
          </h3>
          <ul className="agent-grid">
            {data.agents.map((agent) => (
              <motion.li
                key={agent.taskId}
                ref={(el: HTMLLIElement | null) => { agentRefs.current.set(agent.taskId, el); }}
                {...pairHandlers(agent.taskId)}
                className={`agent-card${hoveredTaskId === agent.taskId ? ' is-linked' : ''}`}
                data-running={agent.state === 'running' ? 'true' : 'false'}
                initial={{ opacity: 0, y: reducedMotion ? 0 : 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={layoutTransition}
              >
                <div className="agent-head">
                  <AgentAvatar role={agent.role} />
                  {/* Correction 2: at rest a small matching dot marks
                      the pair; the same-coloured dot sits on this
                      task's board card. Running/Review agents only —
                      the others have no board card to pair with. */}
                  {agent.state === 'running' || agent.state === 'awaiting-review' || agent.state === 'review' ? (
                    <span className={`thread-dot thread-dot-${pairDotIndex(agent.taskId)}`} aria-hidden="true" />
                  ) : null}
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

        <div className="board" role="group" aria-label="Task board by state" ref={boardRef}>
          {columns.map((column) => {
            const { state, count: total, agents, kind } = column;
            const isDone = state === 'done' || state === 'completed';
            const shown = isDone && !showAllDone ? agents.slice(0, 5) : agents;
            const hidden = agents.length - shown.length;
            return (
              <div key={state} className="board-column">
                <h3>
                  <StateChip state={state} />{' '}
                  <span className="board-count counter">{total}</span>
                </h3>
                {shown.map((agent) => (
                  <motion.div
                    key={agent.taskId}
                    ref={(el: HTMLDivElement | null) => { boardRefs.current.set(agent.taskId, el); }}
                    {...pairHandlers(agent.taskId)}
                    className={`board-card${hoveredTaskId === agent.taskId ? ' is-linked' : ''}`}
                    layout={!reducedMotion}
                    transition={layoutTransition}
                  >
                    {/* Correction 2: matching pair dot (see agent card). */}
                    <span className={`thread-dot thread-dot-${pairDotIndex(agent.taskId)} board-card-dot`} aria-hidden="true" />
                    <button type="button" className="board-card-title" onClick={() => onOpenTask(agent.taskId)}>
                      {agent.taskId} — {agent.title}
                    </button>
                    <div className="board-card-meta">
                      {agent.model ? (
                        <span className="model-chip">{agent.model}</span>
                      ) : (
                        <span className="model-chip" aria-label="model unknown" title="model unknown">—</span>
                      )}
                      <RelativeTime value={agent.startedAt} />
                    </div>
                  </motion.div>
                ))}
                {/* M10-05 architect fix: a positive count with no cards
                    (the live builder only cards leased/running tasks)
                    links to Tasks instead of claiming the state is
                    empty. The empty text stays only for a genuine 0. */}
                {kind === 'link' ? (
                  <p className="note">
                    <span className="counter">{total}</span> tasks —{' '}
                    {onViewTasksInState ? (
                      <button type="button" onClick={() => onViewTasksInState(state)}>
                        view in Tasks
                      </button>
                    ) : (
                      <a href={`#/tasks?state=${encodeURIComponent(state)}`}>view in Tasks</a>
                    )}
                  </p>
                ) : null}
                {kind === 'empty' ? <p className="note">No tasks in this state.</p> : null}
                {isDone && total > 0 ? (
                  <p className="board-more">
                    <span className="counter">{total}</span> total ·{' '}
                    {showAllDone ? (
                      <button type="button" onClick={() => setShowAllDone(false)}>show less</button>
                    ) : (
                      <button type="button" onClick={() => setShowAllDone(true)}>view all</button>
                    )}
                    {hidden > 0 && !showAllDone ? <span> ({hidden} more in this preview)</span> : null}
                  </p>
                ) : null}
              </div>
            );
          })}
        </div>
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
