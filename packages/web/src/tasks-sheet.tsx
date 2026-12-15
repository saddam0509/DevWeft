// Task detail sheet container (M9-01 correction 1): owns the sheet's
// data (task detail fetch, recorded diff, lifecycle events over SSE)
// and its dialog behaviour — focus moved into the sheet on open,
// trapped while open, Escape closes, focus restored on close. The
// markup itself is the JSX-free `TaskSheet` in tasks-view.ts.
import { useCallback, useEffect, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { getConversation, getLearningAids, getLearningExplanations, getTask, postTaskNote, type ConversationEntry, getTaskDiffWithSource, type DiffSource, type TaskDetail, type LearningAidsView, type LearningExplanationView, type StoredEventView, type TaskSummary } from './api.ts';
import { classifyFailure, type FailureState } from './failure.ts';
import { classifyDiff, diffSummary } from './diff.ts';
import { failedCheckIdFromEvents } from './learning.ts';
import { TaskSheet } from './tasks-view.ts';
import { MarkdownWithDiagrams } from './markdown-view.ts';
import { splitMermaidBlocks } from './markdown.ts';
import { ConversationSection, canSend, composedText } from './conversation.ts';
import { deferredRestoreReturnFocus } from './focus-return.ts';

const FOCUSABLE = 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

export interface TaskSheetContainerProps {
  task: TaskSummary;
  onClose: () => void;
  /** Extra action controls (approve/reject flows stay in main.tsx). */
  children?: ReactNode;
}

export function TaskSheetContainer({ task, onClose, children }: TaskSheetContainerProps): ReactElement | null {
  const [detail, setDetail] = useState<TaskDetail | null>(null);
  const [failure, setFailure] = useState<FailureState | null>(null);
  const [events, setEvents] = useState<StoredEventView[]>([]);
  const [learningAids, setLearningAids] = useState<LearningAidsView | null>(null);
  const [learningExplanations, setLearningExplanations] = useState<LearningExplanationView[]>([]);
  const [diff, setDiff] = useState<string | null>(null);
  const [diffSource, setDiffSource] = useState<DiffSource | null>(null);
  const [conversation, setConversation] = useState<ConversationEntry[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [noteError, setNoteError] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const returnFocusRef = useRef<Element | null>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  const loadConversation = useCallback(async (): Promise<void> => {
    const result = await getConversation(task.id);
    if (result.ok) setConversation(result.value.rows);
  }, [task.id]);

  useEffect(() => {
    let cancelled = false;
    void loadConversation();
    void (async () => {
      const result = await getTask(task.id);
      if (cancelled) return;
      if (result.ok) { setDetail(result.value); setFailure(null); }
      else setFailure(result.failure);
    })();
    void (async () => {
      const result = await getTaskDiffWithSource(task.id);
      if (cancelled) return;
      if (result.ok) { setDiff(result.value.diff); setDiffSource(result.value.source); }
      else setDiff('');
    })();
    // M11-01: the learning panel hides itself when off or 501, so a
    // failed read simply leaves the aids unset.
    if (task.projectId) {
      void (async () => {
        const result = await getLearningAids(task.projectId);
        if (!cancelled && result.ok) setLearningAids(result.value);
      })();
    }
    void (async () => {
      const result = await getLearningExplanations(task.id);
      if (!cancelled && result.ok) setLearningExplanations(result.value.rows);
    })();
    const source = new EventSource('/v1/events');
    source.onmessage = (ev) => {
      try {
        const parsed = JSON.parse(ev.data) as StoredEventView;
        if (parsed.taskId === task.id) {
          setEvents((prev) => [...prev.slice(-199), parsed]);
          void loadConversation();
        }
      } catch { /* malformed frame: ignore, stay inert */ }
    };
    source.onerror = () => {
      if (!cancelled) setFailure(classifyFailure({ kind: 'network' }));
    };
    return () => { cancelled = true; source.close(); };
  }, [task.id, loadConversation]);

  // Focus management: move focus in on open, trap Tab, Escape closes,
  // restore focus to the opener on unmount.
  useEffect(() => {
    returnFocusRef.current = document.activeElement;
    const root = rootRef.current;
    const focusables = root
      ? Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => !el.hasAttribute('disabled'))
      : [];
    const first = focusables[0];
    if (first) first.focus();
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeRef.current();
        return;
      }
      if (e.key !== 'Tab' || !root) return;
      const els = Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE))
        .filter((el) => !el.hasAttribute('disabled'));
      if (els.length === 0) return;
      const head = els[0]!;
      const tail = els[els.length - 1]!;
      if (e.shiftKey && document.activeElement === head) {
        e.preventDefault();
        tail.focus();
      } else if (!e.shiftKey && document.activeElement === tail) {
        e.preventDefault();
        head.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      const target = returnFocusRef.current as HTMLElement | null;
      returnFocusRef.current = null;
      // WD-17: the opener row re-renders on close (the sheet's unmount
      // coincides with the parent commit replacing the row node), so a
      // synchronous focus on the captured node is lost again. Defer past
      // the commit and re-find the replacement opener by label; when the
      // opener is gone entirely (Overview reloaded its workstream), land
      // on <main> so focus is never left on <body>.
      if (target) deferredRestoreReturnFocus(target, document.getElementById('main-content'), document);
    };
  }, [task.id]);

  // Merge: the detail response carries the contract, the summary the timestamps.
  const shown: TaskDetail = { ...task, ...(detail ?? {}) };

  // R-N16: a fenced mermaid block in the task contract renders through the
  // lazy sanitised renderer; without one the sheet is unchanged.
  const contractText = [shown.objective, shown.acceptanceCriteria, shown.scopeIn, shown.scopeOut, shown.expectedTests]
    .filter((v): v is string => typeof v === 'string' && v !== '')
    .join('\n\n');
  const hasDiagrams = splitMermaidBlocks(contractText).some((p) => p.kind === 'mermaid');
  const diagramContent = hasDiagrams ? <MarkdownWithDiagrams source={contractText} /> : null;

  const diffContent = diff === null ? (
    <p role="status">Loading diff…</p>
  ) : diff === '' ? (
    <p>No changes on the task branch yet.</p>
  ) : (
    <div>
      <p role="status">+{diffSummary(diff).added} added, −{diffSummary(diff).removed} removed</p>
      <div className="diff-viewer" role="group" aria-label={`Diff for ${shown.id}`}>
        {classifyDiff(diff).map((line, i) => (
          <div key={i} className={`diff-line diff-${line.kind}`}>{line.text}</div>
        ))}
      </div>
    </div>
  );

  const send = useCallback((): void => {
    const text = composedText(draft);
    if (text === '') return;
    setSending(true);
    setNoteError(null);
    void (async () => {
      const result = await postTaskNote(task.id, text);
      setSending(false);
      if (result.ok) { setDraft(''); void loadConversation(); }
      else setNoteError(result.serverMessage ?? result.failure.message);
    })();
  }, [draft, task.id, loadConversation]);

  const close = useCallback(() => onClose(), [onClose]);

  return (
    <div ref={rootRef}>
      {TaskSheet({
        task: shown,
        diff,
        diffSource,
        diffContent: failure ? <p role="status">{failure.message}</p> : diffContent,
        events,
        onClose: close,
        learningAids,
        learningExplanations,
        failedCheckId: failedCheckIdFromEvents(events),
        conversation: ConversationSection({
          entries: conversation,
          status: shown.status,
          draft,
          sending,
          error: noteError,
          onDraft: setDraft,
          onSend: send,
        }),
        children,
        diagramContent,
      })}
    </div>
  );
}
