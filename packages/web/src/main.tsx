// DevWeft web UI (M5-01 + M5-02, ADR-019): React 19 SPA served same-origin
// behind admission. Views: tasks, task detail (+diff viewer), live logs,
// approvals (with diff summary), skills, about (licences). All untrusted
// content renders as text; Markdown is the single escaped-rendering
// exception, and Mermaid diagrams render as non-executing SVG images.
import { useCallback, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  getLicences,
  getPlugin,
  getTask,
  getTaskDiff,
  listPlugins,
  listReviewSkills,
  listTasks,
  postApproval,
  postPluginCommand,
  postSkillDecision,
  sessionScopes,
  type LicenceEntryView,
  type PluginDetailView,
  type PluginIntakeView,
  type SkillIntakeView,
  type StoredEventView,
  type TaskSummary,
} from './api.ts';
import { pluginCommandBody, sendPluginDecisionOnce, type PluginCommand } from './plugins.ts';
import { PluginsView } from './plugins-view.ts';
import { classifyDiff, diffSummary } from './diff.ts';
import { classifyFailure, type FailureState } from './failure.ts';
import { nextScrollTopAfterAppend, visibleRange } from './logwindow.ts';
import { renderMarkdown, splitMermaidBlocks } from './markdown.ts';
import { diagramSourceView } from './mermaid.ts';
import { canApprove } from './scope.ts';
import './styles.css';

type View = 'tasks' | 'logs' | 'approvals' | 'skills' | 'plugins' | 'about';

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
  failure: FailureState | null;
  selected: TaskSummary | null;
}

function useTasks(projectId: string) {
  const [state, setState] = useState<TasksState>({ tasks: null, failure: null, selected: null });
  const reload = useCallback(async () => {
    const result = await listTasks(projectId);
    if (result.ok) setState((s) => ({ ...s, tasks: result.value, failure: null }));
    else setState((s) => ({ ...s, tasks: null, failure: result.failure }));
  }, [projectId]);
  useEffect(() => { void reload(); }, [reload]);
  return { ...state, reload, setSelected: (t: TaskSummary | null) => setState((s) => ({ ...s, selected: t })) };
}

function TaskDetail({ task }: { task: TaskSummary }) {
  const [detail, setDetail] = useState<TaskSummary | null>(task);
  const [failure, setFailure] = useState<FailureState | null>(null);
  const [events, setEvents] = useState<StoredEventView[]>([]);
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const result = await getTask(task.id);
      if (cancelled) return;
      if (result.ok) { setDetail(result.value); setFailure(null); }
      else setFailure(result.failure);
    })();
    const source = new EventSource('/v1/events');
    source.onmessage = (ev) => {
      try {
        const parsed = JSON.parse(ev.data) as StoredEventView;
        if (parsed.taskId === task.id) {
          setEvents((prev) => [...prev.slice(-199), parsed]);
        }
      } catch { /* malformed frame: ignore, stay inert */ }
    };
    source.onerror = () => {
      if (!cancelled) setFailure(classifyFailure({ kind: 'network' }));
    };
    return () => { cancelled = true; source.close(); };
  }, [task.id]);
  const shown = detail ?? task;
  return (
    <section className="panel" aria-labelledby="task-detail-heading">
      <h2 id="task-detail-heading">Task {shown.id}</h2>
      {failure ? <FailureView failure={failure} /> : (
        <>
          <p>Status: {shown.status}</p>
          {shown.objective ? <p>{shown.objective}</p> : null}
          <DiffViewer taskId={shown.id} />
          <h3>Events</h3>
          {events.length === 0 ? <p>No events yet for this task.</p> : (
            <ul className="events">
              {events.map((e) => (
                <li key={e.id}>{e.kind} — {e.actor}</li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}

const LOG_ROW_HEIGHT = 20;

function LogsView({ onSummary }: { onSummary: (text: string) => void }) {
  const [lines, setLines] = useState<string[]>([]);
  const [unseen, setUnseen] = useState(0);
  const [scrollTop, setScrollTop] = useState(0);
  const [viewportHeight, setViewportHeight] = useState(400);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const linesRef = useRef<string[]>([]);
  const scrollTopRef = useRef(0);

  useEffect(() => {
    const source = new EventSource('/v1/events');
    let batch: StoredEventView[] = [];
    let timer: ReturnType<typeof setTimeout> | null = null;
    const flush = () => {
      if (batch.length === 0) return;
      const events = batch;
      batch = [];
      const formatted = events.map((e) => `${e.kind} ${e.actor} ${e.id}`);
      const prevTotal = linesRef.current.length;
      const nextLines = [...linesRef.current, ...formatted].slice(-100_000);
      linesRef.current = nextLines;
      setLines(nextLines);
      const el = containerRef.current;
      if (el) {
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

  const range = visibleRange({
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
      {unseen > 0 ? <p role="status">{unseen} new line{unseen === 1 ? '' : 's'} — scroll to the bottom to follow</p> : null}
      <div
        ref={containerRef}
        className="log-viewport"
        tabIndex={0}
        aria-label="Log lines"
        onScroll={(e) => {
          const el = e.currentTarget;
          scrollTopRef.current = el.scrollTop;
          setScrollTop(el.scrollTop);
          setViewportHeight(el.clientHeight);
        }}
      >
        {spacer(range.start, 'top')}
        {visible.map((line, i) => (
          <div key={range.start + i} className="log-line">{line}</div>
        ))}
        {spacer(lines.length - range.end, 'bot')}
      </div>
      {lines.length === 0 ? <p>No log lines yet.</p> : null}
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
      <div className="diff-viewer" aria-label={`Diff for ${taskId}`}>
        {classifyDiff(diff).map((line, i) => (
          <div key={i} className={`diff-line diff-${line.kind}`}>{line.text}</div>
        ))}
      </div>
    </div>
  );
}

/** One Mermaid diagram block (M5-02 correction): rendering is
 * unavailable (ADR-028 licence gate refuses mermaid's bundled deps), so
 * the source shows as inert code with a visible note. */
function MermaidDiagram({ source }: { source: string }) {
  const view = diagramSourceView(source);
  return (
    <div className="diagram-source">
      <p>{view.message}</p>
      <pre>{view.source}</pre>
    </div>
  );
}

/** Markdown with Mermaid blocks routed to the sandboxed renderer (M5-02).
 * Retained for real evidence content: no production view currently
 * renders Markdown (the hardcoded demo panel that was its only caller
 * was removed in M8-03); keep it exported-ready rather than deleted so
 * evidence surfaces can reuse the inert pipeline. */
export function MarkdownWithDiagrams({ source }: { source: string }) {
  return (
    <>
      {splitMermaidBlocks(source).map((part, i) => part.kind === 'mermaid'
        ? <MermaidDiagram key={i} source={part.source} />
        : <div key={i} dangerouslySetInnerHTML={{ __html: renderMarkdown(part.source) }} />)}
    </>
  );
}

function ApprovalsView({ projectId }: { projectId: string }) {
  const { tasks, failure, reload } = useTasks(projectId);
  const [scopes, setScopes] = useState<readonly string[]>([]);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [summaries, setSummaries] = useState<Record<string, string>>({});
  useEffect(() => { void sessionScopes().then(setScopes); }, []);
  const allowed = canApprove(scopes);
  const pending = (tasks ?? []).filter((t) => t.status === 'awaiting-review');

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

  if (failure) return <FailureView failure={failure} onRetry={() => void reload()} />;
  if (!tasks) return <p role="status">Loading approvals…</p>;

  return (
    <section className="panel" aria-labelledby="approvals-heading">
      <h2 id="approvals-heading">Approvals</h2>
      {notice ? <p role="status">{notice}</p> : null}
      {!allowed ? <p>Your session cannot approve (needs local or approve scope). Items are shown for review only.</p> : null}
      {pending.length === 0 ? <p>Nothing awaiting review.</p> : (
        <ul className="tasks">
          {pending.map((t) => (
            <li key={t.id}>
              <span>{t.id} — {t.status}</span>
              {t.objective ? <span> — {t.objective}</span> : null}
              {allowed && confirmingId !== t.id ? (
                <button type="button" onClick={() => setConfirmingId(t.id)}>Approve {t.id}</button>
              ) : null}
              {allowed && confirmingId === t.id ? (
                <span>
                  <span>Approve {t.id}?{summaries[t.id] ? ` ${summaries[t.id]}.` : ''} Requester: {t.id}. </span>
                  <button
                    type="button"
                    onClick={async () => {
                      const result = await postApproval(t.id, 'merge');
                      setConfirmingId(null);
                      setNotice(result.ok ? `Approval recorded for ${t.id}.` : result.failure.message);
                      if (result.ok) void reload();
                    }}
                  >
                    Confirm approval
                  </button>
                  <button type="button" onClick={() => setConfirmingId(null)}>Cancel</button>
                </span>
              ) : null}
            </li>
          ))}
        </ul>
      )}
      {pending.map((t) => (confirmingId === t.id ? <DiffViewer key={`diff-${t.id}`} taskId={t.id} /> : null))}
    </section>
  );
}

function SkillsView() {
  const [skills, setSkills] = useState<SkillIntakeView[] | null>(null);
  const [failure, setFailure] = useState<FailureState | null>(null);
  const [scopes, setScopes] = useState<readonly string[]>([]);
  const [confirming, setConfirming] = useState<{ id: string; command: 'approve' | 'reject' } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const reload = useCallback(async () => {
    const result = await listReviewSkills();
    if (result.ok) { setSkills(result.value); setFailure(null); }
    else if (result.failure.kind === 'empty') { setSkills([]); setFailure(null); }
    else setFailure(result.failure);
  }, []);
  useEffect(() => { void reload(); }, [reload]);
  useEffect(() => { void sessionScopes().then(setScopes); }, []);
  const allowed = canApprove(scopes);

  if (failure) return <FailureView failure={failure} onRetry={() => void reload()} />;
  if (skills === null) return <p role="status">Loading skill intakes…</p>;

  return (
    <section className="panel" aria-labelledby="skills-heading">
      <h2 id="skills-heading">Skills awaiting review</h2>
      {notice ? <p role="status">{notice}</p> : null}
      {!allowed ? <p>Your session cannot decide skills (needs local or approve scope). Items are shown for review only.</p> : null}
      {skills.length === 0 ? <p>No skill intakes awaiting review.</p> : (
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
                    onClick={async () => {
                      const command = confirming.command;
                      const result = await postSkillDecision(s.id, command);
                      setConfirming(null);
                      setNotice(result.ok ? `Skill ${s.id} ${command}d.` : result.failure.message);
                      if (result.ok) void reload();
                    }}
                  >
                    Confirm
                  </button>
                  <button type="button" onClick={() => setConfirming(null)}>Cancel</button>
                </span>
              ) : allowed ? (
                <>
                  <button type="button" onClick={() => setConfirming({ id: s.id, command: 'approve' })}>Approve {s.id}</button>
                  <button type="button" onClick={() => setConfirming({ id: s.id, command: 'reject' })}>Reject {s.id}</button>
                </>
              ) : null}
            </li>
          ))}
        </ul>
      )}
      <p className="note">Plugin approvals live in the Plugins view.</p>
    </section>
  );
}

function PluginsContainer() {
  const [plugins, setPlugins] = useState<PluginIntakeView[] | null>(null);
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
    const result = await listPlugins();
    if (result.ok) { setPlugins(result.value); setFailure(null); }
    else if (result.failure.kind === 'empty') { setPlugins([]); setFailure(null); }
    else setFailure(result.failure);
  }, []);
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

  const beginConfirm = useCallback((id: string, command: PluginCommand) => {
    setConfirming({ id, command });
    setAcknowledged(false);
  }, []);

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
        setNotice(result.ok ? `Plugin ${id} ${command}d.` : result.failure.message);
        if (result.ok) void reload();
      } finally {
        setSending(false);
      }
    });
  }, [details, acknowledged, reload]);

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
      onRetry={() => void reload()}
      onSelect={(id) => void onSelect(id)}
      onApprove={(id) => beginConfirm(id, 'approve')}
      onReject={(id) => beginConfirm(id, 'reject')}
      onRevoke={(id) => beginConfirm(id, 'revoke')}
      onConfirm={(id, command) => void onConfirm(id, command)}
      onCancel={() => { setConfirming(null); setAcknowledged(false); }}
      onAcknowledge={setAcknowledged}
    />
  );
}

function AboutView() {
  const [entries, setEntries] = useState<LicenceEntryView[] | null>(null);
  const [failure, setFailure] = useState<FailureState | null>(null);
  const reload = useCallback(async () => {
    const result = await getLicences();
    if (result.ok) { setEntries(result.value); setFailure(null); }
    else setFailure(result.failure);
  }, []);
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
  if (entries === null) return <p role="status">Loading licences…</p>;
  return (
    <section className="panel" aria-labelledby="about-heading">
      <h2 id="about-heading">About — third-party licences</h2>
      {entries.length === 0 ? <p>No third-party components are bundled.</p> : (
        <table>
          <thead>
            <tr><th scope="col">Name</th><th scope="col">Version</th><th scope="col">Licence</th></tr>
          </thead>
          <tbody>
            {entries.map((e) => (
              <tr key={`${e.name}@${e.version}`}>
                <td>{e.name}</td><td>{e.version}</td><td>{e.license}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

function TasksView({ projectId }: { projectId: string }) {
  const { tasks, failure, selected, reload, setSelected } = useTasks(projectId);
  if (failure) return <FailureView failure={failure} onRetry={() => void reload()} />;
  if (!tasks) return <p role="status">Loading tasks…</p>;
  return (
    <>
      <section className="panel" aria-labelledby="tasks-heading">
        <h2 id="tasks-heading">Tasks</h2>
        <ul className="tasks">
          {tasks.map((t) => (
            <li key={t.id}>
              <button type="button" onClick={() => setSelected(t)} aria-pressed={selected?.id === t.id}>
                {t.id} — {t.status}
              </button>
              {t.objective ? <span> {t.objective}</span> : null}
            </li>
          ))}
        </ul>
      </section>
      {selected ? <TaskDetail task={selected} /> : <p>Select a task to see its detail and events.</p>}
    </>
  );
}

function App() {
  const [view, setView] = useState<View>('tasks');
  const [projectId, setProjectId] = useState('default');
  const [summary, setSummary] = useState('');
  const [draft, setDraft] = useState('default');
  const stableSummary = useCallback((text: string) => setSummary(text), []);

  return (
    <>
      <header>
        <h1>DevWeft</h1>
        <form
          onSubmit={(e) => { e.preventDefault(); setProjectId(draft.trim() || 'default'); }}
        >
          <label htmlFor="project-id">Project</label>
          <input
            id="project-id"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
          />
          <button type="submit">Load project</button>
        </form>
      </header>
      <nav aria-label="Views">
        <button type="button" aria-current={view === 'tasks' ? 'page' : undefined} onClick={() => setView('tasks')}>Tasks</button>
        <button type="button" aria-current={view === 'logs' ? 'page' : undefined} onClick={() => setView('logs')}>Logs</button>
        <button type="button" aria-current={view === 'approvals' ? 'page' : undefined} onClick={() => setView('approvals')}>Approvals</button>
        <button type="button" aria-current={view === 'skills' ? 'page' : undefined} onClick={() => setView('skills')}>Skills</button>
        <button type="button" aria-current={view === 'plugins' ? 'page' : undefined} onClick={() => setView('plugins')}>Plugins</button>
        <button type="button" aria-current={view === 'about' ? 'page' : undefined} onClick={() => setView('about')}>About</button>
      </nav>
      <main>
        {view === 'tasks' ? <TasksView projectId={projectId} /> : null}
        {view === 'logs' ? <LogsView onSummary={stableSummary} /> : null}
        {view === 'approvals' ? <ApprovalsView projectId={projectId} /> : null}
        {view === 'skills' ? <SkillsView /> : null}
        {view === 'plugins' ? <PluginsContainer /> : null}
        {view === 'about' ? <AboutView /> : null}
        <p className="sr-only" role="status" aria-live="polite">{summary}</p>
      </main>
    </>
  );
}

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(<App />);
}
