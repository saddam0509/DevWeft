// Projects and Agents page containers (R-H06): load, poll, render the
// JSX-free views. Agents refreshes on the dashboard's 10 s cadence and
// on task events over the existing SSE stream. R-N03 adds the project
// detail container (remote/push/GitHub/onboarding/removal writes).
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  getLeadership, getRolesPreview, getTask, listAgents, listModels, listTasks, postLeadership, sessionScopes, setAgentEnabled,
  type AgentRecordView, type TaskSummary,
} from './api.ts';
import { loadProjects, type ProjectSummary } from './projects.ts';
import { projectRowsModel, summarizeTasks } from './projects-model.ts';
import { ProjectsView } from './projects-view.ts';
import { ProjectDetailView, type BusyAction, type ConnectFormState, type DetailTab, type FilesTabState, type ProjectDetailViewProps } from './project-detail-view.ts';
import { getJsonShared } from './http-get.ts';
import {
  connectRemote,
  disconnectRemote,
  getRemote,
  pushProjectBranch,
  removeProject,
  runGithubOp,
  runOnboarding,
  setRemoteScopes,
  type GithubOpInput,
} from './project-detail.ts';
import {
  EMPTY_GITHUB_FORM,
  branchesToPush,
  commentRequest,
  type GithubFormState,
  githubOutcomeMessage,
  pushOutcomeMessage,
  pushPreviewRows,
  recentActivityModel,
  type GithubOutcomeView,
  type PushOutcomeView,
  type RemoteView,
  type StoredEventLike,
} from './project-detail-model.ts';
import { loadSupervision, type Supervision } from './agents-model.ts';
import { AgentsView } from './agents-view.ts';
import { AgentsRegistrySection } from './provider-agent-registry-view.ts';
import { RegistryDialogs, type RegistryDialog } from './provider-agent-dialogs.tsx';
import { registryActionPolicy } from './provider-agent-model.ts';
import { DASHBOARD_POLL_MS, isTaskEventRefresh, loadDashboard, type DashboardAgent, type DashboardArchitect } from './dashboard.ts';
import type { FailureState } from './failure.ts';
import { loadHistory, type HistoryTransition } from './history-model.ts';
import { HistoryPanel } from './history-view.ts';
import {
  addCandidate, candidatePool, moveCandidate, removeCandidate,
  type ArchitectPreviewWire, type LeadershipWire,
} from './leadership-model.ts';
import { LeadershipView } from './leadership-view.ts';
import type { PagerPageSize } from './pager.ts';
import { canApprove } from './scope.ts';
import { captureReturnFocus, deferredRestoreReturnFocus } from './focus-return.ts';
import { ReleaseReadinessPanel } from './release-lifecycle.tsx';

export interface ProjectsPageProps {
  projectId: string;
  onSelectProject: (id: string) => void;
  /** R-N03: open the existing switcher registration form (AppShell). */
  onOpenRegistration?: () => void;
  /** R-N03: shell toast sink for action confirmations. */
  onToast?: (text: string) => void;
  /** R-N03: bump the App reload nonce after removal (shell re-resolves). */
  onProjectRemoved?: () => void;
  /** project-files-and-overview: navigate to a task from a Files `touchedBy` link. */
  onOpenTask?: (taskId: string) => void;
  /** Global search (§4.1/4.2): a file hit asks this project page to open
   *  its Files view at one repository-relative path. */
  fileRequest?: { projectId: string; path: string } | null;
  /** Called once the detail page has consumed the file request, so App
   *  can clear it — never before the detail has actually mounted it. */
  onFileRequestSpent?: () => void;
}

export function ProjectsPage({ projectId, onSelectProject, onOpenRegistration, onToast, onProjectRemoved, onOpenTask, fileRequest, onFileRequestSpent }: ProjectsPageProps) {
  const [projects, setProjects] = useState<ProjectSummary[] | null>(null);
  const [lists, setLists] = useState<Record<string, TaskSummary[] | null>>({});
  const [failure, setFailure] = useState<FailureState | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [sessionScopeList, setSessionScopeList] = useState<readonly string[]>([]);

  const load = useCallback(async () => {
    setFailure(null);
    const res = await loadProjects();
    if (!res.ok) { setFailure(res.failure); return; }
    setProjects(res.projects);
    const entries = await Promise.all(res.projects.map(async (p) => {
      const t = await listTasks(p.id);
      return [p.id, t.ok ? t.value.rows : null] as const;
    }));
    setLists(Object.fromEntries(entries));
  }, []);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => { void sessionScopes().then(setSessionScopeList); }, []);

  const detailProject = detailId !== null ? projects?.find((p) => p.id === detailId) ?? null : null;
  // Global search (§4.2): a file hit names its project — open that
  // project's detail (Files tab) instead of leaving the list up.
  useEffect(() => {
    if (fileRequest && fileRequest.projectId !== '' && detailId === null
      && projects !== null && projects.some((p) => p.id === fileRequest.projectId)) {
      setDetailId(fileRequest.projectId);
    }
  }, [fileRequest, detailId, projects]);
  if (detailId !== null && detailProject !== null) {
    return (
      <ProjectDetailPage
        project={detailProject}
        active={detailProject.id === projectId}
        scopes={sessionScopeList}
        taskList={lists[detailProject.id] ?? null}
        initialTab={fileRequest !== null && fileRequest !== undefined && fileRequest.projectId === detailProject.id ? 'files' : undefined}
        initialFilePath={fileRequest !== null && fileRequest !== undefined && fileRequest.projectId === detailProject.id ? fileRequest.path : undefined}
        onFileRequestSpent={onFileRequestSpent}
        onBack={() => setDetailId(null)}
        onToast={onToast}
        onRemoved={() => { setDetailId(null); onProjectRemoved?.(); }}
        onOpenTask={onOpenTask}
      />
    );
  }

  return (
    <ProjectsView
      rows={projects === null ? null : projectRowsModel(projects, projectId, lists)}
      failure={failure}
      onRetry={() => { void load(); }}
      onSwitch={onSelectProject}
      onOpen={(id) => setDetailId(id)}
      openMenuId={openMenuId}
      onToggleMenu={setOpenMenuId}
      onRegisterProject={onOpenRegistration ? () => onOpenRegistration() : undefined}
      registerDisabledReason={sessionScopeList.includes('local') ? null : 'Registering a project needs local scope. Re-run `devweft ui`.'}
    />
  );
}

interface ProjectDetailPageProps {
  project: ProjectSummary;
  active: boolean;
  scopes: readonly string[];
  taskList: readonly TaskSummary[] | null;
  /** Global search (§4.1/4.2): open on the Files tab at this path. */
  initialTab?: DetailTab;
  initialFilePath?: string;
  onFileRequestSpent?: () => void;
  onBack: () => void;
  onToast?: (text: string) => void;
  onRemoved: () => void;
  onOpenTask?: (taskId: string) => void;
}

/**
 * Project detail container (R-N03): owns every write's busy/error/
 * notice state. The controller re-authorises each POST (ADR-018/028);
 * the view's disabled states are presentation only. Recent activity
 * subscribes to the existing SSE stream (the only events read) and
 * keeps a bounded, project-filtered buffer.
 */
export function ProjectDetailPage({ project, active, scopes, taskList, initialTab, initialFilePath, onFileRequestSpent, onBack, onToast, onRemoved, onOpenTask }: ProjectDetailPageProps) {
  const [tab, setTab] = useState<DetailTab>(initialTab ?? 'overview');
  const [remote, setRemote] = useState<RemoteView | null>(null);
  const [remoteLoading, setRemoteLoading] = useState(true);
  const [branch, setBranch] = useState<string | null>(null);
  const [busy, setBusy] = useState<BusyAction>(null);
  const [error, setError] = useState<string | null>(null);
  const [events, setEvents] = useState<StoredEventLike[]>([]);
  const [connectForm, setConnectForm] = useState<ConnectFormState>({ url: '', scopes: [], authMethod: 'gh' });
  const [pushSelected, setPushSelected] = useState<string[]>([]);
  const [githubForm, setGithubForm] = useState<GithubFormState>(EMPTY_GITHUB_FORM);
  const [taskBranches, setTaskBranches] = useState<readonly string[]>([]);
  const [selectedScopes, setSelectedScopes] = useState<string[] | null>(null);
  const [pushConfirm, setPushConfirm] = useState(false);
  const [pushShowAll, setPushShowAll] = useState(false);
  const [pushOutcomes, setPushOutcomes] = useState<Readonly<Record<string, PushOutcomeView>>>({});
  const [disconnectConfirm, setDisconnectConfirm] = useState(false);
  const [githubOutcome, setGithubOutcome] = useState<GithubOutcomeView | null>(null);
  const [issues, setIssues] = useState<readonly { number?: unknown; title?: unknown; state?: unknown; url?: unknown }[]>([]);
  const [onboardingResult, setOnboardingResult] = useState<ProjectDetailViewProps['onboardingResult']>(null);
  const [onboardingSource, setOnboardingSource] = useState<'openspec' | 'markdown' | 'issues'>('openspec');
  const [onboardingPath, setOnboardingPath] = useState('');
  const [confirmText, setConfirmText] = useState('');
  const [now, setNow] = useState(() => Date.now());
  const busyRef = useRef(false);

  // --- Files tab (project-files-and-overview; D7) ---------------------
  // Read-only tree + preview over the same-origin GETs; "Open in editor"
  // POSTs to the controller (the only write, and it writes no file).
  const [files, setFiles] = useState<FilesTabState | null>(null);
  const filesLoadedFor = useRef<string | null>(null);

  const toast = useCallback((text: string) => { onToast?.(text); }, [onToast]);

  const loadFiles = useCallback(async (after: string | null) => {
    setFiles((prev) => prev ?? {
      loading: true, entries: [], truncated: false, nextCursor: null, error: null,
      selectedPath: null, preview: null, previewLoading: false, previewError: null, openError: null,
    });
    const path = after
      ? `/v1/projects/${encodeURIComponent(project.id)}/files?after=${encodeURIComponent(after)}`
      : `/v1/projects/${encodeURIComponent(project.id)}/files`;
    const res = await getJsonShared(path);
    if (!res.ok) {
      setFiles((prev) => prev ? { ...prev, loading: false, error: res.failure.message } : prev);
      return;
    }
    const body = res.value as { entries?: FilesTabState['entries']; nextCursor?: string | null; truncated?: boolean };
    const page = Array.isArray(body.entries) ? body.entries : [];
    setFiles((prev) => {
      const merged = after && prev ? [...prev.entries, ...page.filter((e) => !prev.entries.some((a) => a.path === e.path))] : page;
      return {
        loading: false,
        entries: merged,
        truncated: body.truncated === true,
        nextCursor: body.nextCursor ?? null,
        error: null,
        selectedPath: prev?.selectedPath ?? null,
        preview: prev?.preview ?? null,
        previewLoading: false,
        previewError: null,
        openError: null,
      };
    });
  }, [project.id]);

  const selectFile = useCallback(async (relPath: string) => {
    setFiles((prev) => prev ? { ...prev, selectedPath: relPath, previewLoading: true, previewError: null, openError: null } : prev);
    const res = await getJsonShared(`/v1/projects/${encodeURIComponent(project.id)}/files/preview?path=${encodeURIComponent(relPath)}`);
    if (!res.ok) {
      setFiles((prev) => prev && prev.selectedPath === relPath ? { ...prev, previewLoading: false, previewError: res.failure.message } : prev);
      return;
    }
    const body = res.value as { kind?: string; content?: string; truncated?: boolean };
    const preview = body.kind === 'text'
      ? { kind: 'text' as const, content: typeof body.content === 'string' ? body.content : '', truncated: body.truncated === true }
      : body.kind === 'binary'
        ? { kind: 'binary' as const, truncated: body.truncated === true }
        : { kind: 'secret' as const, truncated: body.truncated === true };
    setFiles((prev) => prev && prev.selectedPath === relPath ? { ...prev, previewLoading: false, preview: preview as FilesTabState['preview'] } : prev);
  }, [project.id]);

  const openFileInEditor = useCallback(async (relPath: string) => {
    setFiles((prev) => prev ? { ...prev, openError: null } : prev);
    let res: Response;
    try {
      res = await fetch(`/v1/projects/${encodeURIComponent(project.id)}/files/open`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ path: relPath }),
      });
    } catch {
      setFiles((prev) => prev ? { ...prev, openError: 'Could not reach the controller to open the editor.' } : prev);
      return;
    }
    if (res.ok) {
      toast(`Opened ${relPath} in your editor.`);
      return;
    }
    let message = `request failed (${res.status})`;
    try {
      const body = (await res.json()) as { error?: { message?: string } };
      if (body.error?.message) message = body.error.message;
    } catch { /* keep the status text */ }
    // Refusals (naming `set editor.command`) are shown verbatim.
    setFiles((prev) => prev ? { ...prev, openError: message } : prev);
  }, [project.id, toast]);

  useEffect(() => {
    if (tab === 'files' && filesLoadedFor.current !== project.id) {
      filesLoadedFor.current = project.id;
      void loadFiles(null);
    }
  }, [tab, project.id, loadFiles]);

  // Global search (§4.2): a file hit lands on the Files tab and selects
  // the file (preview loads through the same selectFile path). One-shot:
  // once spent, the detail reports back so App clears the request.
  const fileRequestSpent = useRef(false);
  useEffect(() => {
    if (fileRequestSpent.current || tab !== 'files') return;
    if (initialFilePath === undefined || initialFilePath === '') return;
    fileRequestSpent.current = true;
    void selectFile(initialFilePath);
    onFileRequestSpent?.();
  }, [tab, initialFilePath, selectFile, onFileRequestSpent]);

  // Toast callback is declared above loadFiles so openInEditor captures it cleanly.
  // eslint-disable-next-line react-hooks/exhaustive-deps

  const loadRemote = useCallback(async () => {
    setRemoteLoading(true);
    const res = await getRemote(project.id);
    setRemoteLoading(false);
    if (res.ok) {
      setRemote(res.value);
      setSelectedScopes(res.value ? [...res.value.scopes] : null);
      setTaskBranches(res.value?.branches ?? []);
      if (res.value?.url && connectForm.url === '') {
        setConnectForm((f) => (f.url === '' ? { ...f, url: res.value?.url ?? '' } : f));
      }
    } else {
      setError(res.failure.message);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project.id]);

  // The remote record carries every task branch; without one, only the
  // overview's last branch is looked up.
  const loadBranches = useCallback(async () => {
    if (!taskList) return;
    const res = await getRemote(project.id);
    if (res.ok && res.value) {
      const all = res.value.branches ?? [];
      setTaskBranches(all);
      setBranch(all[0] ?? null);
      return;
    }
    const details = await Promise.all(taskList.slice(0, 20).map(async (t) => {
      const d = await getTask(t.id);
      return d.ok ? (d.value.branch ?? null) : null;
    }));
    setBranch(details.find((b) => b !== null) ?? null);
  }, [taskList, project.id]);

  useEffect(() => { void loadRemote(); void loadBranches(); }, [loadRemote, loadBranches]);
  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), 30_000);
    let source: EventSource | null = null;
    try {
      source = new EventSource('/v1/events?tail=200');
      source.onmessage = (ev) => {
        try {
          const parsed = JSON.parse(ev.data) as StoredEventLike;
          if (typeof parsed?.kind !== 'string') return;
          setEvents((prev) => [...prev.filter((e) => e.projectId === project.id), parsed].slice(-40));
        } catch { /* malformed event: the next poll covers it */ }
      };
    } catch { source = null; }
    return () => { clearInterval(tick); source?.close(); };
  }, [project.id]);

  const run = useCallback(async (action: Exclude<BusyAction, null>, fn: () => Promise<void>): Promise<void> => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(action);
    setError(null);
    try {
      await fn();
    } finally {
      busyRef.current = false;
      setBusy(null);
    }
  }, []);

  const failText = (serverMessage: string | undefined, message: string): string => serverMessage ?? message;

  const handleConnect = (): void => {
    void run('connect', async () => {
      const res = await connectRemote({ projectId: project.id, ...connectForm });
      if (!res.ok) { setError(failText(res.serverMessage, res.failure.message)); return; }
      setRemote(res.value);
      setSelectedScopes([...res.value.scopes]);
      void loadBranches();
      toast(`Remote connected for ${project.id}.`);
    });
  };

  const handleSaveScopes = (): void => {
    void run('scopes', async () => {
      const res = await setRemoteScopes(project.id, selectedScopes ?? []);
      if (!res.ok) { setError(failText(res.serverMessage, res.failure.message)); return; }
      setRemote(res.value);
      setSelectedScopes([...res.value.scopes]);
      toast('Remote scopes updated.');
    });
  };

  const handleDisconnect = (): void => {
    void run('disconnect', async () => {
      const res = await disconnectRemote(project.id);
      if (!res.ok) { setError(failText(res.serverMessage, res.failure.message)); return; }
      setRemote(null);
      setPushSelected([]);
      setPushOutcomes({});
      setGithubForm(EMPTY_GITHUB_FORM);
      setGithubOutcome(null);
      setIssues([]);
      setSelectedScopes(null);
      setDisconnectConfirm(false);
      toast('Remote disconnected. Local branches and commits are kept.');
    });
  };

  const previewSource = taskBranches.map((b) => ({ id: b, branch: b }));
  const preview = pushPreviewRows({ tasks: previewSource, remote, repositoryPath: project.repositoryPath ?? '' });

  const handlePushConfirm = (): void => {
    void run('push', async () => {
      const outcomes: Record<string, PushOutcomeView> = {};
      for (const b of branchesToPush(preview, pushSelected)) {
        if (!project.repositoryPath) continue;
        const res = await pushProjectBranch(project.id, project.repositoryPath, b);
        if (!res.ok) { setError(failText(res.serverMessage, res.failure.message)); continue; }
        outcomes[b] = res.value;
        toast(pushOutcomeMessage(res.value));
      }
      setPushOutcomes(outcomes);
      setPushConfirm(false);
    });
  };

  const handleGithub = (input: GithubOpInput): void => {
    void run('github', async () => {
      const res = await runGithubOp(project.id, input);
      if (!res.ok) { setError(failText(res.serverMessage, res.failure.message)); return; }
      setGithubOutcome(res.value);
      if (res.value.ok && 'issues' in res.value) {
        setIssues(res.value.issues as typeof issues);
      }
      if (res.value.ok && 'issue' in res.value) setGithubForm((f) => ({ ...f, comment: '' }));
      toast(githubOutcomeMessage(res.value));
    });
  };

  const handleOnboarding = (choice: 'analyse' | 'import' | 'skip'): void => {
    void run('onboarding', async () => {
      const res = await runOnboarding(project.id, {
        choice,
        ...(choice === 'import' ? { source: onboardingSource } : {}),
        ...(choice === 'import' && onboardingSource === 'markdown' && onboardingPath.trim() !== '' ? { path: onboardingPath } : {}),
      });
      if (!res.ok) { setError(failText(res.serverMessage, res.failure.message)); return; }
      setOnboardingResult({
        choice: res.value.choice,
        ...(res.value.sync ? { sync: res.value.sync } : {}),
        imported: res.value.imported,
        tasks: res.value.tasks,
      });
      const summary = res.value.sync
        ? `Scan complete: ${res.value.sync.added} added.`
        : res.value.imported.length > 0
          ? `Imported ${res.value.imported.length} item(s).`
          : `Onboarding choice “${res.value.choice}” recorded.`;
      toast(summary);
      void loadBranches();
    });
  };

  const handleRemove = (): void => {
    void run('remove', async () => {
      const res = await removeProject(project.id);
      if (!res.ok) { setError(failText(res.serverMessage, res.failure.message)); return; }
      toast(`Project ${project.id} removed from DevWeft. Checkouts and branches on disk are kept.`);
      onRemoved();
    });
  };

  return (
    <ProjectDetailView
      project={project}
      active={active}
      branch={branch}
      taskSummary={summarizeTasks(taskList)}
      remote={remote}
      remoteLoading={remoteLoading}
      activity={recentActivityModel(events, project.id)}
      scopes={scopes}
      tab={tab}
      busy={busy}
      error={error}
      notice={null}
      connectForm={connectForm}
      selectedScopes={selectedScopes ?? undefined}
      pushPreview={preview}
      pushShowAll={pushShowAll}
      pushOutcomes={pushOutcomes}
      pushConfirm={pushConfirm}
      pushSelected={pushSelected}
      onPushSelect={setPushSelected}
      githubForm={githubForm}
      onGithubFormChange={setGithubForm}
      githubOutcome={githubOutcome}
      issues={issues}
      onboardingResult={onboardingResult}
      onboardingSource={onboardingSource}
      onboardingPath={onboardingPath}
      confirmText={confirmText}
      disconnectConfirm={disconnectConfirm}
      now={now}
      files={files ?? undefined}
      readiness={<ReleaseReadinessPanel projectId={project.id} />}
      onFilesOpenTask={(taskId) => {
        if (onOpenTask) onOpenTask(taskId);
        else toast(`Open task ${taskId} from the Tasks view.`);
      }}
      onOpenFileInEditor={(p) => { void openFileInEditor(p); }}
      onSelectFile={(p) => { void selectFile(p); }}
      onLoadMoreFiles={() => { const c = files?.nextCursor; if (c) void loadFiles(c); }}
      onTab={setTab}
      onBack={onBack}
      onConnectChange={setConnectForm}
      onConnect={handleConnect}
      onScopesChange={setSelectedScopes}
      onSaveScopes={handleSaveScopes}
      onDisconnectAsk={() => setDisconnectConfirm(true)}
      onDisconnectCancel={() => setDisconnectConfirm(false)}
      onDisconnect={handleDisconnect}
      onPushPreview={() => setPushConfirm(true)}
      onTogglePushList={setPushShowAll}
      onPushConfirm={handlePushConfirm}
      onPushCancel={() => setPushConfirm(false)}
      onGithubOpenPr={(b) => handleGithub({ op: 'open-pr', branch: b })}
      onGithubComment={() => { const req = commentRequest(githubForm); if (req) handleGithub(req); }}
      onGithubReadIssues={() => handleGithub({ op: 'read-issues' })}
      onOnboarding={handleOnboarding}
      onOnboardingSource={setOnboardingSource}
      onOnboardingPath={setOnboardingPath}
      onConfirmText={setConfirmText}
      onRemove={handleRemove}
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
  // Server-paged data table (web-ui-consistency 3.15): the timeline
  // keeps the full-window load; the table pages via `offset` (explicit
  // `offset=0` included) against the filtered total.
  const [historyTotal, setHistoryTotal] = useState(0);
  const [tablePage, setTablePage] = useState(0);
  const [tablePageSize, setTablePageSize] = useState<PagerPageSize>(25);
  const [pagedTransitions, setPagedTransitions] = useState<HistoryTransition[] | null>(null);
  const [pagedFailure, setPagedFailure] = useState<FailureState | null>(null);
  const inFlight = useRef(false);
  // R-U02b registered-agent registry (additive; supervision above is
  // untouched). Its list failure degrades per-section. Notice toasts
  // ride the shell's task-event refresh? No — a local status line.
  const [registeredAgents, setRegisteredAgents] = useState<AgentRecordView[] | null>(null);
  const [registeredFailure, setRegisteredFailure] = useState<FailureState | null>(null);
  const [registeredScopes, setRegisteredScopes] = useState<readonly string[]>([]);
  const [registeredDialog, setRegisteredDialog] = useState<RegistryDialog>(null);
  const [openAgentMenuId, setOpenAgentMenuId] = useState<string | null>(null);
  const [registryNotice, setRegistryNotice] = useState<string | null>(null);

  const loadTablePage = useCallback(async (page: number, size: PagerPageSize) => {
    if (projectId === '') return;
    const result = await loadHistory(projectId, Date.now() - windowMs, size, page * size);
    if (result.ok) {
      setPagedTransitions(result.transitions);
      setPagedFailure(null);
      setHistoryTotal(result.total);
    } else {
      setPagedFailure(result.failure);
    }
  }, [projectId, windowMs]);

  const reload = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    try {
      const [dash, sup, hist] = await Promise.all([
        loadDashboard(), loadSupervision(),
        projectId === '' ? Promise.resolve(null) : loadHistory(projectId, Date.now() - windowMs),
      ]);
      if (hist !== null) {
        if (hist.ok) { setHistory(hist.transitions); setHistoryTotal(hist.total); setHistoryFailure(null); } else setHistoryFailure(hist.failure);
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
      source = new EventSource('/v1/events?tail=0');
      source.onmessage = (ev) => {
        try {
          if (isTaskEventRefresh(JSON.parse(ev.data) as unknown)) void reload();
        } catch { /* malformed event: the poll covers it */ }
      };
    } catch { source = null; }
    return () => { clearInterval(poll); source?.close(); };
  }, [reload]);

  const reloadRegistered = useCallback(async () => {
    const [agentsResult, scopesResult] = await Promise.all([listAgents(), sessionScopes()]);
    if (!agentsResult.ok) {
      setRegisteredFailure(agentsResult.failure);
      return;
    }
    setRegisteredAgents(agentsResult.value);
    setRegisteredFailure(null);
    setRegisteredScopes(scopesResult);
  }, []);

  useEffect(() => { void reloadRegistered(); }, [reloadRegistered]);

  return (
    <>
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
        history={<HistoryPanel
          projectId={projectId}
          transitions={history}
          failure={pagedFailure ?? historyFailure}
          now={now}
          windowMs={windowMs}
          onWindow={(ms) => { if (ms !== windowMs) { setHistory(null); setPagedTransitions(null); setPagedFailure(null); setTablePage(0); setWindowMs(ms); } }}
          onOpenTask={onOpenTask}
          tableRows={pagedTransitions ?? undefined}
          total={historyTotal}
          page={tablePage}
          pageSize={tablePageSize}
          onPageChange={(p) => { setTablePage(p); void loadTablePage(p, tablePageSize); }}
          onPageSizeChange={(size) => { setTablePageSize(size); setTablePage(0); void loadTablePage(0, size); }}
        />}
        registry={(
          <>
            {registryNotice !== null ? <p role="status" className="gp-muted">{registryNotice}</p> : null}
            <AgentsRegistrySection
              agents={registeredAgents}
              failure={registeredFailure}
              policy={registryActionPolicy(registeredScopes)}
              openMenuId={openAgentMenuId}
              onRetry={() => void reloadRegistered()}
              onAdd={() => setRegisteredDialog({ type: 'agent-create' })}
              onEnable={(id) => void (async () => {
                const result = await setAgentEnabled(id, true);
                setRegistryNotice(result.ok ? `${id} enabled.` : (result.serverMessage ?? result.failure.message));
                if (result.ok) void reloadRegistered();
              })()}
              onDisable={(id) => void (async () => {
                const result = await setAgentEnabled(id, false);
                setRegistryNotice(result.ok ? `${id} disabled.` : (result.serverMessage ?? result.failure.message));
                if (result.ok) void reloadRegistered();
              })()}
              onEdit={(id) => {
                const row = registeredAgents?.find((a) => a.id === id) ?? null;
                if (row !== null) setRegisteredDialog({ type: 'agent-edit', record: row });
              }}
              onDelete={(id) => {
                const row = registeredAgents?.find((a) => a.id === id) ?? null;
                if (row !== null) setRegisteredDialog({ type: 'agent-delete', record: row });
              }}
              onToggleMenu={setOpenAgentMenuId}
            />
            <RegistryDialogs
              dialog={registeredDialog}
              providers={[]}
              onClose={() => setRegisteredDialog(null)}
              onChanged={(text) => { setRegistryNotice(text); void reloadRegistered(); void reload(); }}
            />
          </>
        )}
      />
    </>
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
  // Server-paged handover history (web-ui-consistency 3.15).
  const [historyPage, setHistoryPage] = useState(0);
  const [historyPageSize, setHistoryPageSize] = useState<PagerPageSize>(25);
  const saveInFlightRef = useRef(false);
  // R-N12 (RD-03/WD-17): the editor and its save-confirm replace the
  // focused opener (Edit / Save order); capture it on open and
  // restore after the cancelling render, like main.tsx's confirms.
  const returnRef = useRef<unknown>(null);
  const restoreFocus = useCallback((): void => {
    const target = returnRef.current as HTMLElement | null;
    returnRef.current = null;
    if (target) deferredRestoreReturnFocus(target, null, document);
  }, []);

  useEffect(() => {
    void sessionScopes().then((scopes) => setCanWrite(canApprove(scopes) && scopes.includes('local')));
  }, []);

  const reload = useCallback(async () => {
    if (projectId === '') { setData(null); return; }
    const [lead, models, roles] = await Promise.all([
      getLeadership(projectId, { limit: historyPageSize, offset: historyPage * historyPageSize }),
      listModels(), getRolesPreview(),
    ]);
    if (lead.ok) { setData(lead.value); setFailure(null); }
    else { setFailure(lead.failure); }
    if (models.ok) setPoolModels(models.value);
    if (roles.ok) {
      const arch = roles.value.roles.find((r) => r.role === 'architect');
      setPreview(arch ? { role: 'architect', active: arch.active, reason: arch.reason, fallbacks: arch.fallbacks } : null);
    }
  }, [projectId, historyPage, historyPageSize]);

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
      historyPage={historyPage}
      historyPageSize={historyPageSize}
      onHistoryPageChange={(p) => setHistoryPage(p)}
      onHistoryPageSizeChange={(size) => { setHistoryPageSize(size); setHistoryPage(0); }}
      onRetry={() => void reload()}
      onEdit={() => {
        returnRef.current = captureReturnFocus(document as never);
        setDraft(data?.candidateIds ? [...data.candidateIds] : []);
        setSaveFailure(null);
        setConfirming(false);
        setEditing(true);
      }}
      onMove={(index, delta) => setDraft((prev) => (prev ? moveCandidate(prev, index, delta) : prev))}
      onRemove={(index) => setDraft((prev) => (prev ? removeCandidate(prev, index) : prev))}
      onAddCandidate={(id) => setDraft((prev) => addCandidate(prev ?? [], id))}
      onSave={() => { returnRef.current = captureReturnFocus(document as never); setSaveFailure(null); setConfirming(true); }}
      onConfirm={() => void doConfirm()}
      onCancelEdit={() => { setEditing(false); setConfirming(false); setDraft(null); setSaveFailure(null); restoreFocus(); }}
      onCancelConfirm={() => { setConfirming(false); restoreFocus(); }}
    />
  );
}
