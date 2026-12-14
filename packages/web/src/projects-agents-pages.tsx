// Projects and Agents page containers (R-H06): load, poll, render the
// JSX-free views. Agents refreshes on the dashboard's 10 s cadence and
// on task events over the existing SSE stream.
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  getLeadership, getRolesPreview, listModels, postLeadership, sessionScopes,
  type TaskSummary,
} from './api.ts';
import { loadProjects, type ProjectSummary } from './projects.ts';
import { projectRowsModel } from './projects-model.ts';
import { ProjectsView } from './projects-view.ts';
import { loadSupervision, type Supervision } from './agents-model.ts';
import { AgentsView } from './agents-view.ts';
import { DASHBOARD_POLL_MS, isTaskEventRefresh, loadDashboard, type DashboardAgent, type DashboardArchitect } from './dashboard.ts';
import type { FailureState } from './failure.ts';
import { loadHistory, type HistoryTransition } from './history-model.ts';
import { HistoryPanel } from './history-view.ts';
import {
  addCandidate, candidatePool, moveCandidate, removeCandidate,
  type ArchitectPreviewWire, type LeadershipWire,
} from './leadership-model.ts';
import { LeadershipView } from './leadership-view.ts';
import { canApprove } from './scope.ts';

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
      leadership={<LeadershipSection projectId={projectId} now={now} />}
      history={<HistoryPanel projectId={projectId} transitions={history} failure={historyFailure} now={now} windowMs={windowMs} onWindow={(ms) => { if (ms !== windowMs) { setHistory(null); setWindowMs(ms); } }} onOpenTask={onOpenTask} />}
    />
  );
}

/**
 * Architect leadership section (R-N02, DW-007/DW-010; ADR-018/019):
 * loads the project leadership read + models + roles preview, owns
 * the "Choose architects" draft, and saves through POST leadership
 * after an explicit confirm naming the next-handover effect. Save
 * refusals keep the draft and show the server message verbatim.
 */
function LeadershipSection({ projectId, now }: { projectId: string; now: number }) {
  const [data, setData] = useState<LeadershipWire | null>(null);
  const [failure, setFailure] = useState<FailureState | null>(null);
  const [canWrite, setCanWrite] = useState(false);
  const [preview, setPreview] = useState<ArchitectPreviewWire | null>(null);
  const [poolModels, setPoolModels] = useState<Array<{ provider: string; model: string }>>([]);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<string[] | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [saveFailure, setSaveFailure] = useState<{ message: string } | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const saveInFlightRef = useRef(false);

  useEffect(() => {
    void sessionScopes().then((scopes) => setCanWrite(canApprove(scopes) && scopes.includes('local')));
  }, []);

  const reload = useCallback(async () => {
    if (projectId === '') { setData(null); return; }
    const [lead, models, roles] = await Promise.all([getLeadership(projectId), listModels(), getRolesPreview()]);
    if (lead.ok) { setData(lead.value); setFailure(null); }
    else { setFailure(lead.failure); }
    if (models.ok) setPoolModels(models.value);
    if (roles.ok) {
      const arch = roles.value.roles.find((r) => r.role === 'architect');
      setPreview(arch ? { role: 'architect', active: arch.active, reason: arch.reason, fallbacks: arch.fallbacks } : null);
    }
  }, [projectId]);

  useEffect(() => { void reload(); }, [reload]);

  const pool = candidatePool(draft ?? data?.candidateIds ?? [], poolModels, preview);

  const doConfirm = useCallback(async () => {
    if (draft === null || saveInFlightRef.current) return;
    saveInFlightRef.current = true;
    try {
      const result = await postLeadership(projectId, draft.length === 0 ? null : draft);
      if (result.ok) {
        setData(result.value);
        setEditing(false);
        setConfirming(false);
        setDraft(null);
        setSaveFailure(null);
        setSavedNotice('Architect order saved — it takes effect at the next handover.');
        // The POST response omits history/acquired times; refresh from
        // the GET read so the section keeps showing them.
        void reload();
      } else {
        setSaveFailure({ message: result.serverMessage ?? result.failure.message });
        setConfirming(false);
      }
    } finally {
      saveInFlightRef.current = false;
    }
  }, [draft, projectId]);

  return (
    <LeadershipView
      data={data}
      failure={failure}
      canWrite={canWrite}
      now={now}
      draft={draft}
      pool={pool}
      editing={editing}
      confirming={confirming}
      saveFailure={saveFailure}
      savedNotice={savedNotice}
      preview={preview}
      projectId={projectId}
      onRetry={() => void reload()}
      onEdit={() => {
        setDraft(data?.candidateIds ? [...data.candidateIds] : []);
        setSaveFailure(null);
        setConfirming(false);
        setEditing(true);
      }}
      onMove={(index, delta) => setDraft((prev) => (prev ? moveCandidate(prev, index, delta) : prev))}
      onRemove={(index) => setDraft((prev) => (prev ? removeCandidate(prev, index) : prev))}
      onAddCandidate={(id) => setDraft((prev) => addCandidate(prev ?? [], id))}
      onSave={() => { setSaveFailure(null); setConfirming(true); }}
      onConfirm={() => void doConfirm()}
      onCancelEdit={() => { setEditing(false); setConfirming(false); setDraft(null); setSaveFailure(null); }}
      onCancelConfirm={() => setConfirming(false)}
    />
  );
}
