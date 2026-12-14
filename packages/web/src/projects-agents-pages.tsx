// Projects and Agents page containers (R-H06): load, poll, render the
// JSX-free views. Agents refreshes on the dashboard's 10 s cadence and
// on task events over the existing SSE stream.
import { useCallback, useEffect, useRef, useState } from 'react';
import { listTasks, type TaskSummary } from './api.ts';
import { loadProjects, type ProjectSummary } from './projects.ts';
import { projectRowsModel } from './projects-model.ts';
import { ProjectsView } from './projects-view.ts';
import { loadSupervision, type Supervision } from './agents-model.ts';
import { AgentsView } from './agents-view.ts';
import { DASHBOARD_POLL_MS, isTaskEventRefresh, loadDashboard, type DashboardAgent, type DashboardArchitect } from './dashboard.ts';
import type { FailureState } from './failure.ts';
import { loadHistory, type HistoryTransition } from './history-model.ts';
import { HistoryPanel } from './history-view.ts';

export function ProjectsPage({ projectId, onSelectProject }: { projectId: string; onSelectProject: (id: string) => void }) {
  const [projects, setProjects] = useState<ProjectSummary[] | null>(null);
  const [lists, setLists] = useState<Record<string, TaskSummary[] | null>>({});
  const [failure, setFailure] = useState<FailureState | null>(null);

  const load = useCallback(async () => {
    setFailure(null);
    const res = await loadProjects();
    if (!res.ok) { setFailure(res.failure); return; }
    setProjects(res.projects);
    const entries = await Promise.all(res.projects.map(async (p) => {
      const t = await listTasks(p.id);
      return [p.id, t.ok ? t.value : null] as const;
    }));
    setLists(Object.fromEntries(entries));
  }, []);
  useEffect(() => { void load(); }, [load]);

  return (
    <ProjectsView
      rows={projects === null ? null : projectRowsModel(projects, projectId, lists)}
      failure={failure}
      onRetry={() => { void load(); }}
      onSwitch={onSelectProject}
    />
  );
}

export function AgentsPage({ onOpenTask, projectId = '' }: { onOpenTask: (taskId: string) => void; projectId?: string }) {
  const [architects, setArchitects] = useState<DashboardArchitect[] | null>(null);
  const [agents, setAgents] = useState<DashboardAgent[]>([]);
  const [supervision, setSupervision] = useState<Supervision | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [failure, setFailure] = useState<FailureState | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [windowMs, setWindowMs] = useState(24 * 3600_000);
  const [history, setHistory] = useState<HistoryTransition[] | null>(null);
  const [historyFailure, setHistoryFailure] = useState<FailureState | null>(null);
  const inFlight = useRef(false);

  const reload = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    try {
      const [dash, sup, hist] = await Promise.all([
        loadDashboard(), loadSupervision(),
        projectId === '' ? Promise.resolve(null) : loadHistory(projectId, Date.now() - windowMs),
      ]);
      if (hist !== null) {
        if (hist.ok) { setHistory(hist.transitions); setHistoryFailure(null); } else setHistoryFailure(hist.failure);
      }
      // Fixture dashboards carry no real lease: never present them as one.
      if (dash.ok) {
        setArchitects(dash.source === 'live' ? (dash.data.architects ?? []) : []);
        setAgents(dash.source === 'live' ? dash.data.agents : []);
      }
      if (sup.ok) {
        setFailure(null);
        setUnavailable(!sup.available);
        if (sup.available) setSupervision(sup.data);
      } else {
        setFailure((prev) => prev ?? sup.failure);
        setSupervision((prev) => { if (prev !== null) setFailure(null); return prev; });
      }
      setNow(Date.now());
    } finally {
      inFlight.current = false;
    }
  }, [projectId, windowMs]);

  useEffect(() => { void reload(); }, [reload]);
  useEffect(() => {
    const poll = setInterval(() => { void reload(); }, DASHBOARD_POLL_MS);
    let source: EventSource | null = null;
    try {
      source = new EventSource('/v1/events');
      source.onmessage = (ev) => {
        try {
          if (isTaskEventRefresh(JSON.parse(ev.data) as unknown)) void reload();
        } catch { /* malformed event: the poll covers it */ }
      };
    } catch { source = null; }
    return () => { clearInterval(poll); source?.close(); };
  }, [reload]);

  return (
    <AgentsView
      architects={architects}
      agents={agents}
      supervision={supervision}
      supervisionUnavailable={unavailable}
      failure={failure}
      now={now}
      onRetry={() => { void reload(); }}
      onOpenTask={onOpenTask}
      history={<HistoryPanel projectId={projectId} transitions={history} failure={historyFailure} now={now} windowMs={windowMs} onWindow={(ms) => { if (ms !== windowMs) { setHistory(null); setWindowMs(ms); } }} onOpenTask={onOpenTask} />}
    />
  );
}
