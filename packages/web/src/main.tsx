// DevWeft web UI (M5-01, ADR-019): React 19 SPA served same-origin behind
// admission. Views: tasks, task detail, live logs, approvals. Mermaid and
// the diff viewer are later slices (see design.md). All untrusted content
// renders as text; Markdown is the single escaped-rendering exception.
import { useCallback, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  getTask,
  listTasks,
  postApproval,
  sessionScopes,
  type StoredEventView,
  type TaskSummary,
} from './api.ts';
import { classifyFailure, type FailureState } from './failure.ts';
import { nextScrollTopAfterAppend, visibleRange } from './logwindow.ts';
import { renderMarkdown } from './markdown.ts';
import { canApprove } from './scope.ts';
import './styles.css';

type View = 'tasks' | 'logs' | 'approvals';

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

function ApprovalsView({ projectId }: { projectId: string }) {
  const { tasks, failure, reload } = useTasks(projectId);
  const [scopes, setScopes] = useState<readonly string[]>([]);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  useEffect(() => { void sessionScopes().then(setScopes); }, []);
  const allowed = canApprove(scopes);
  const pending = (tasks ?? []).filter((t) => t.status === 'awaiting-review');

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
                  <span>Approve {t.id}? </span>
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
      <p className="note">Diffs are not shown yet — the diff viewer arrives in a later slice.</p>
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

function MarkdownNote() {
  const html = renderMarkdown('# Evidence renders inertly\n\nRaw HTML like `<script>` stays text.');
  return (
    <section className="panel" aria-labelledby="markdown-heading">
      <h2 id="markdown-heading">Markdown</h2>
      <div dangerouslySetInnerHTML={{ __html: html }} />
    </section>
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
      </nav>
      <main>
        {view === 'tasks' ? <TasksView projectId={projectId} /> : null}
        {view === 'logs' ? <LogsView onSummary={stableSummary} /> : null}
        {view === 'approvals' ? <ApprovalsView projectId={projectId} /> : null}
        <MarkdownNote />
        <p className="sr-only" role="status" aria-live="polite">{summary}</p>
      </main>
    </>
  );
}

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(<App />);
}
