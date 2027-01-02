// Task page (web-premium-shell, WUX-08; DW-003/DW-024, ADR-019): a task
// opens as a page at `#/p/:project/tasks/:id/:tab` with Overview ·
// Changes · Activity · Evidence. Changes is a file tree plus a per-file
// unified diff with line numbers and light syntax colouring; Activity
// carries the conversation, the task's live events and — when the
// controller has the route — the agent transcript. All task and patch
// text renders as React text nodes (inert by construction).
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Activity as ActivityIcon, AlertTriangle, ArrowLeft, LayoutList, ShieldCheck, CheckCircle2, CircleDashed, Clock, Eye, FileCode2, FileMinus2, FilePlus2, FileSymlink, GitCompare, Info, Loader2, type LucideIcon } from 'lucide-react';
import {
  getConversation, getLearningAids, getLearningExplanations, getTask, getTaskDiffWithSource, getTaskTranscript, postTaskNote,
  type ConversationEntry, type DiffSource, type LearningAidsView, type LearningExplanationView, type StoredEventView, type TaskDetail,
  type TranscriptResult,
} from './api.ts';
import { classifyFailure, type FailureState } from './failure.ts';
import { failedCheckIdFromEvents } from './learning.ts';
import { TaskSheet } from './tasks-view.ts';
import { TaskRuns } from './task-runs.ts';
import { FailedChecks } from './failed-checks.ts';
import { MarkdownWithDiagrams } from './markdown-view.ts';
import { splitMermaidBlocks } from './markdown.ts';
import { ConversationSection, composedText } from './conversation.ts';
import { highlightLine, parseDiffFiles, splitPath, type DiffFile } from './diff-files.ts';
import { StatusBadge } from './state-chip.ts';
import { diffSourceLabel, taskChangeLabel, taskModel, taskRole, taskTitle } from './tasks-model.ts';
import { agentHue } from './progress-board.ts';
import { EmptyStateView } from './primitives-view.ts';
import { TASK_TABS, type TaskTab } from './router.ts';
import { SkeletonRows, Tabs } from './ui.ts';
import { relativeTime } from './time.ts';
import { changesTaskDetail, EDIT_CHECKS_HREF, isEmptyDiff, statusBanner, TASK_STAGES, taskStage, transcriptStatus, type BannerTone } from './task-page-model.ts';

const TAB_LABELS: Record<TaskTab, string> = {
  overview: 'Overview',
  changes: 'Changes',
  activity: 'Activity',
  evidence: 'Evidence',
};

const TAB_ICONS: Record<TaskTab, LucideIcon> = { overview: LayoutList, changes: GitCompare, activity: ActivityIcon, evidence: ShieldCheck };

const BANNER_ICONS: Record<BannerTone, LucideIcon> = {
  info: Info, running: Loader2, waiting: Clock, review: Eye, failed: AlertTriangle, done: CheckCircle2, neutral: CircleDashed,
};

const FILE_ICONS = { added: FilePlus2, deleted: FileMinus2, renamed: FileSymlink, modified: FileCode2 } as const;

/** File tree + per-file diff (the GitHub "Files changed" pattern). */
export function ChangesView({ diff, taskId, sourceLabel }: { diff: string | null; taskId: string; sourceLabel: string | null }) {
  const files = useMemo(() => (diff ? parseDiffFiles(diff) : []), [diff]);
  const [selected, setSelected] = useState(0);
  useEffect(() => { setSelected(0); }, [diff]);
  if (diff === null) return <SkeletonRows count={6} label="Loading changes…" />;
  if (isEmptyDiff(diff)) {
    return <EmptyStateView icon={GitCompare} message="No changes on the task branch yet" body="When the agent commits work, the changed files and their diff appear here." />;
  }
  const added = files.reduce((n, f) => n + f.added, 0);
  const removed = files.reduce((n, f) => n + f.removed, 0);
  const file: DiffFile = files[Math.min(selected, files.length - 1)]!;
  return (
    <div className="changes">
      <div className="changes-summary" role="status">
        <span>{files.length} file{files.length === 1 ? '' : 's'} changed</span>
        <span className="diff-add-count">+{added}</span>
        <span className="diff-del-count">−{removed}</span>
        {sourceLabel ? <span className="changes-source">{sourceLabel}</span> : null}
      </div>
      <div className="changes-body">
        <nav className="file-tree" aria-label={`Changed files in ${taskId}`}>
          <ul>
            {files.map((f, i) => {
              const { dir, name } = splitPath(f.path);
              const Icon = FILE_ICONS[f.status];
              return (
                <li key={`${f.path}-${i}`}>
                  <button
                    type="button"
                    className={i === selected ? 'file-tree-item selected' : 'file-tree-item'}
                    aria-current={i === selected ? 'true' : undefined}
                    title={f.oldPath && f.status === 'renamed' ? `${f.oldPath} → ${f.path}` : f.path}
                    onClick={() => setSelected(i)}
                  >
                    <Icon size={14} aria-hidden="true" className={`file-icon file-${f.status}`} />
                    <span className="file-tree-name">
                      <span className="file-tree-base">{name}</span>
                      {dir ? <span className="file-tree-dir">{dir}</span> : null}
                    </span>
                    <span className="file-tree-stat">
                      {f.added > 0 ? <span className="diff-add-count">+{f.added}</span> : null}
                      {f.removed > 0 ? <span className="diff-del-count">−{f.removed}</span> : null}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>
        <section className="diff-file" aria-label={`Diff for ${file.path}`}>
          <header className="diff-file-head">
            <span className="diff-file-path">{file.status === 'renamed' && file.oldPath ? `${file.oldPath} → ${file.path}` : file.path}</span>
            <span className="diff-file-stat"><span className="diff-add-count">+{file.added}</span> <span className="diff-del-count">−{file.removed}</span></span>
          </header>
          {file.binary ? (
            <p className="diff-binary">Binary file — no text diff.</p>
          ) : (
            <div className="diff-table" role="table" aria-label={`Unified diff of ${file.path}`}>
              {file.rows.map((row, i) => (
                <div key={i} role="row" className={`diff-row diff-${row.kind}`}>
                  <span role="cell" className="diff-no" aria-label={row.oldNo === null ? undefined : `old line ${row.oldNo}`}>{row.oldNo ?? ''}</span>
                  <span role="cell" className="diff-no" aria-label={row.newNo === null ? undefined : `new line ${row.newNo}`}>{row.newNo ?? ''}</span>
                  <span role="cell" className="diff-mark" aria-hidden="true">{row.kind === 'add' ? '+' : row.kind === 'del' ? '−' : ''}</span>
                  <span role="cell" className="diff-code">
                    {row.kind === 'hunk' || row.kind === 'meta'
                      ? row.text
                      : highlightLine(row.text, file.path).map((t, j) => (t.kind === 'txt' ? t.text : <span key={j} className={`tok-${t.kind}`}>{t.text}</span>))}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

/** Agent transcript: shows the route's lines, or an honest "not yet". */
export function TranscriptView({ result }: { result: TranscriptResult | null }) {
  if (result === null) return <SkeletonRows count={3} label="Loading transcript…" />;
  const status = transcriptStatus(result);
  if (status !== null || !result.ok) return <p className="muted-note" role="status">{status}</p>;
  const { lines } = result;
  return (
    <pre className="transcript" aria-label="Agent transcript">
      {lines.map((l, i) => (
        <span key={i} className={`transcript-line${l.role ? ` role-${l.role.replace(/[^a-z-]/gi, '')}` : ''}`}>
          {l.role ? <span className="transcript-role">{l.role}</span> : null}
          {l.text}
          {'\n'}
        </span>
      ))}
    </pre>
  );
}

export interface TaskPageProps {
  taskId: string;
  tab: TaskTab;
  onTabChange: (tab: TaskTab) => void;
  onBack: () => void;
  /** Lifecycle/review actions for the current task (main.tsx owns the commands). */
  renderActions?: (task: TaskDetail, reload: () => void) => ReactNode;
  /** The diff a pass confirmation is pinned to. */
  pinnedDiff?: string | undefined;
  /** Bumped by the parent after a command to refetch the task. */
  reloadNonce?: number;
  /** Called before Edit checks opens Settings, which shows the current project. */
  onEditChecks?: (projectId: string) => void;
}

export function TaskPage({ taskId, tab, onTabChange, onBack, renderActions, reloadNonce = 0, onEditChecks, pinnedDiff }: TaskPageProps) {
  const [detail, setDetail] = useState<TaskDetail | null>(null);
  const [failure, setFailure] = useState<FailureState | null>(null);
  const [events, setEvents] = useState<StoredEventView[]>([]);
  const [learningAids, setLearningAids] = useState<LearningAidsView | null>(null);
  const [learningExplanations, setLearningExplanations] = useState<LearningExplanationView[]>([]);
  const [loadedDiff, setDiff] = useState<string | null>(null);
  const diff = pinnedDiff ?? loadedDiff;
  const [loadedSource, setDiffSource] = useState<DiffSource | null>(null);
  const diffSource = pinnedDiff !== undefined ? 'git' : loadedSource;
  const [conversation, setConversation] = useState<ConversationEntry[]>([]);
  const [transcript, setTranscript] = useState<TranscriptResult | null>(null);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [noteError, setNoteError] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);
  const reload = useCallback(() => setNonce((n) => n + 1), []);

  const loadConversation = useCallback(async (): Promise<void> => {
    const result = await getConversation(taskId);
    if (result.ok) setConversation(result.value.rows);
  }, [taskId]);

  useEffect(() => {
    let cancelled = false;
    void loadConversation();
    void (async () => {
      const result = await getTask(taskId);
      if (cancelled) return;
      if (result.ok) { setDetail(result.value); setFailure(null); } else setFailure(result.failure);
    })();
    void (async () => {
      const result = await getTaskDiffWithSource(taskId);
      if (cancelled) return;
      if (result.ok) { setDiff(result.value.diff); setDiffSource(result.value.source); } else setDiff('');
    })();
    void (async () => {
      const result = await getLearningExplanations(taskId);
      if (!cancelled && result.ok) setLearningExplanations(result.value.rows);
    })();
    void getTaskTranscript(taskId).then((r) => { if (!cancelled) setTranscript(r); });
    return () => { cancelled = true; };
  }, [taskId, loadConversation, nonce, reloadNonce]);

  useEffect(() => {
    if (!detail?.projectId) return;
    let cancelled = false;
    void getLearningAids(detail.projectId).then((r) => { if (!cancelled && r.ok) setLearningAids(r.value); });
    return () => { cancelled = true; };
  }, [detail?.projectId]);

  // Live events for this task; a status change refetches the detail.
  useEffect(() => {
    // Task-scoped: the global tail is mostly other tasks' events, which hid this task's model and history.
    const source = new EventSource(`/v1/events?tail=200&taskId=${encodeURIComponent(taskId)}`);
    source.onmessage = (ev) => {
      try {
        const parsed = JSON.parse(ev.data) as StoredEventView;
        if (parsed.taskId === taskId) {
          setEvents((prev) => [...prev.slice(-199), parsed]);
          void loadConversation();
          if (changesTaskDetail(parsed.kind)) reload();
        }
      } catch { /* malformed frame: ignore, stay inert */ }
    };
    return () => source.close();
  }, [taskId, loadConversation, reload]);

  const send = useCallback((): void => {
    const text = composedText(draft);
    if (text === '') return;
    setSending(true);
    setNoteError(null);
    void (async () => {
      const result = await postTaskNote(taskId, text);
      setSending(false);
      if (result.ok) { setDraft(''); void loadConversation(); } else setNoteError(result.serverMessage ?? result.failure.message);
    })();
  }, [draft, taskId, loadConversation]);

  if (failure && !detail) {
    return (
      <div className="task-page">
        <button type="button" className="btn btn-ghost btn-sm back-link" onClick={onBack}><ArrowLeft size={14} aria-hidden="true" /> Tasks</button>
        <EmptyStateView message={failure.kind === 'error' ? `Task ${taskId} was not found` : failure.message} body={failure.kind === 'error' ? failure.message : undefined} actionLabel="Back to tasks" onAction={onBack} />
      </div>
    );
  }
  if (!detail) {
    return (
      <div className="task-page">
        <div className="skeleton skeleton-title" aria-hidden="true" />
        <SkeletonRows count={6} label={`Loading task ${taskId}…`} />
      </div>
    );
  }

  const shown = detail;
  const contractText = [shown.objective, shown.acceptanceCriteria, shown.scopeIn, shown.scopeOut, shown.expectedTests]
    .filter((v): v is string => typeof v === 'string' && v !== '')
    .join('\n\n');
  const hasDiagrams = splitMermaidBlocks(contractText).some((p) => p.kind === 'mermaid');
  const files = diff ? parseDiffFiles(diff) : [];
  const title = taskTitle(shown);
  const sourceLabel = diffSourceLabel(diffSource, shown.branch);
  const sheetProps = {
    task: shown,
    diff,
    events,
    learningAids,
    learningExplanations,
    failedCheckId: failedCheckIdFromEvents(events),
    diffSource,
    diagramContent: hasDiagrams ? <MarkdownWithDiagrams source={contractText} /> : null,
  };
  const updated = shown.updatedAt ?? shown.createdAt ?? null;
  const model = taskModel(shown, events);
  const change = taskChangeLabel(shown);
  const stage = taskStage(shown.status);
  const banner = statusBanner(shown.status, shown.blockedReason ?? null);
  const BannerIcon = BANNER_ICONS[banner.tone];
  const checksFailed = shown.status === 'blocked' && shown.blockedReason === 'checks-failed';
  const facts: Array<[string, string]> = [
    ['ID', shown.id],
    ['Agent / model', model ?? 'Not assigned yet'],
    ['Role', taskRole(shown) ?? '—'],
    ['Change', change ?? 'None'],
    ...(shown.branch ? [['Branch', shown.branch] as [string, string]] : []),
    ['Attempts', String(shown.attempt ?? 0)],
    ...(shown.createdAt ? [['Created', relativeTime(shown.createdAt, Date.now())] as [string, string]] : []),
  ];

  return (
    <div className="task-page">
      <nav className="page-eyebrow breadcrumb" aria-label="Breadcrumb">
        <a href="#" onClick={(e) => { e.preventDefault(); onBack(); }}>Tasks</a>
        <span aria-hidden="true"> / </span>
        <span className="mono">{shown.id}</span>
      </nav>
      <header className="task-page-head">
        <div className="task-page-title">
          <h1 id="task-page-heading" className="page-title">{title}</h1>
          <div className="task-page-meta">
            <StatusBadge state={shown.status} blockedReason={shown.blockedReason ?? null} />
            {change ? <span className="tp-chip tp-chip-change" title="OpenSpec change · tasks.md line">{change}</span> : null}
            {model ? <span className={`tp-chip tp-chip-agent pb-hue-${agentHue(model.split('/')[0] ?? '')}`} title="Agent / model">{model}</span> : null}
            {updated !== null ? <span className="meta-item">Updated {relativeTime(updated, Date.now())}</span> : null}
          </div>
        </div>
      </header>
      <ol className={`tp-steps tp-tone-${stage.tone}`} aria-label={`Progress: ${TASK_STAGES[stage.index]}`}>
        {TASK_STAGES.map((label, i) => (
          <li key={label} className={i < stage.index ? 'tp-step done' : i === stage.index ? 'tp-step current' : 'tp-step'} aria-current={i === stage.index ? 'step' : undefined}>
            <span className="tp-step-dot" aria-hidden="true">{i < stage.index || (i === stage.index && stage.tone === 'done') ? '✓' : i + 1}</span>
            <span className="tp-step-label">{label}</span>
          </li>
        ))}
      </ol>
      <Tabs<TaskTab>
        label="Task sections"
        value={tab}
        items={TASK_TABS.map((t) => ({
          id: t,
          label: TAB_LABELS[t],
          icon: TAB_ICONS[t],
          count: t === 'changes' ? files.length : t === 'activity' ? conversation.length + events.length : undefined,
        }))}
        onChange={onTabChange}
        idPrefix="task-tab-"
        panelId="task-tabpanel"
      />
      <div className="task-page-body">
      <div id="task-tabpanel" role="tabpanel" aria-labelledby={`task-tab-${tab}`} className="task-tabpanel">
        {failure ? <p className="inline-alert" role="status">{classifyFailure({ kind: 'network' }).message}</p> : null}
        {tab === 'changes' ? <ChangesView diff={diff} taskId={shown.id} sourceLabel={sourceLabel} /> : null}
        {tab === 'overview' ? (
          <>
            <div className={`tp-banner tp-banner-${banner.tone}`} role="status">
              <BannerIcon size={18} aria-hidden="true" className="tp-banner-icon" />
              <div>
                <p className="tp-banner-title">{banner.title}</p>
                {banner.body ? <p className="tp-banner-body">{banner.body}</p> : null}
                {checksFailed ? (
                  <p className="tp-banner-body">
                    <a href={EDIT_CHECKS_HREF} onClick={() => onEditChecks?.(shown.projectId)}>Edit checks</a>
                  </p>
                ) : null}
              </div>
            </div>
            {checksFailed ? (
              <section className="sheet-section" aria-labelledby="task-failed-checks-heading">
                <h3 id="task-failed-checks-heading">Failed checks</h3>
                <FailedChecks taskId={shown.id} />
              </section>
            ) : null}
            {TaskSheet({ ...sheetProps, tab: 'overview' })}
          </>
        ) : null}
        {tab === 'activity' ? (
          <div className="activity-grid">
            {TaskSheet({
              ...sheetProps,
              tab: 'activity',
              conversation: ConversationSection({ entries: conversation, status: shown.status, draft, sending, error: noteError, onDraft: setDraft, onSend: send }),
            })}
            <section className="sheet-section" aria-labelledby="task-transcript-heading">
              <h3 id="task-transcript-heading">Agent transcript</h3>
              <TranscriptView result={transcript} />
            </section>
          </div>
        ) : null}
        {tab === 'evidence' ? (
          <>
            {TaskSheet({ ...sheetProps, tab: 'evidence' })}
            <section className="sheet-section"><TaskRuns taskId={shown.id} /></section>
          </>
        ) : null}
      </div>
      <aside className="task-page-side" aria-label="Task details and actions">
        <h2 className="tp-side-title">Details</h2>
        <dl className="tp-facts">
          {facts.map(([k, v]) => (
            <div key={k} className="tp-fact"><dt>{k}</dt><dd className={k === 'Branch' || k === 'ID' ? 'mono' : undefined}>{v}</dd></div>
          ))}
        </dl>
        {renderActions ? <div className="tp-actions">{renderActions(shown, reload)}</div> : null}
      </aside>
      </div>
    </div>
  );
}
