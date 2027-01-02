// Approvals markup (R-H18; brand guide §03 table language, DESIGN §06
// "Tasks and review"): two plain guide tables (awaiting review,
// reviewed) with "ID · title" on one line, coloured state text,
// relative time and quiet row actions. JSX-free so node --test can
// server-render it; the container in main.tsx keeps the fetches,
// confirmations and the local command sends (m12-review-workflow;
// ADR-019/028/041). Openers only arm a confirmation — nothing sends
// from a row button.
import { createElement, type ReactElement, type ReactNode } from 'react';
import type { TaskSummary } from './api.ts';
import { undoText, type PassPlan } from './auto-integrate.ts';
import { StatusBadge } from './state-chip.ts';
import { nextFollowUpId, taskAgeSource, taskTitle } from './tasks-model.ts';
import { absoluteTime, relativeTime } from './time.ts';
import { btnClass, EmptyStateView, RowMenu, type RowMenuItem } from './primitives-view.ts';
import { CheckCheck } from 'lucide-react';

const h = createElement;

export type ReviewConfirmation =
  | { taskId: string; kind: 'review'; verdict: 'pass' | 'fail'; plan?: PassPlan }
  | { taskId: string; kind: 'undo' }
  | { taskId: string; kind: 'integrate' }
  | { taskId: string; kind: 'conflict'; action: ConflictAction }
  | { taskId: string; kind: 'request-changes'; note: string }
  | { taskId: string; kind: 'redo'; note: string };

export type ConflictAction = 'redo-on-latest' | 'conflict-reject';

/** integration-conflict-redo: the row line for a refused integration. */
export function conflictLine(paths: readonly string[]): string {
  return `Conflicts with ai/integration at ${paths.length > 0 ? paths.join(', ') : 'unknown paths'}`;
}

/** redo-with-note: confirmation copy for a redo without a conflict. */
export function redoNoteText(taskId: string): string {
  return `Redo ${taskId} on latest? The current work is kept on a backup branch, the task branch restarts from ai/integration, and the task runs again with your note.`;
}

/** Confirmation copy for the two conflict actions (Reviews row and task page). */
export function conflictConfirmText(taskId: string, action: ConflictAction, paths: readonly string[]): string {
  return action === 'redo-on-latest'
    ? `Redo ${taskId} on latest? The current work is kept on a backup branch, the task branch restarts from ai/integration, and the task runs again with a note naming ${paths.join(', ') || 'the conflicting paths'}.`
    : `Reject ${taskId}? The task closes; its branch is kept and nothing is integrated.`;
}

export interface ApprovalsTableProps {
  pending: readonly TaskSummary[];
  reviewed: readonly TaskSummary[];
  /** web-only-journey: integrated tasks waiting for the person's merge into the target branch. */
  integrated?: readonly TaskSummary[];
  canReviewLocally: boolean;
  confirming: ReviewConfirmation | null;
  inFlight: boolean;
  summaries: Record<string, string>;
  notice: string | null;
  refusal: string | null;
  now?: number;
  onOpenReview: (taskId: string, verdict: 'pass' | 'fail') => void;
  onOpenIntegrate: (taskId: string) => void;
  /** integration-conflict-redo: arm / send Redo on latest or Reject for a conflicted row. */
  onOpenConflict?: (taskId: string, action: ConflictAction) => void;
  onConfirmConflict?: (taskId: string, action: ConflictAction) => void;
  /** R-N01: arms the request-changes confirmation (note required). */
  onOpenRequestChanges?: (taskId: string) => void;
  onCancel: () => void;
  onConfirmReview: (verdict: 'pass' | 'fail', taskId: string) => void;
  onConfirmIntegrate: (taskId: string) => void;
  onConfirmRequestChanges: (taskId: string, note: string) => void;
  /** redo-with-note: arm / send Redo on latest with a required reviewer note. */
  onOpenRedo?: (taskId: string) => void;
  onConfirmRedo?: (taskId: string, note: string) => void;
  /** R-N01: note draft for the request-changes and redo confirmations. */
  requestChangesNote?: string;
  onRequestChangesNoteChange?: (note: string) => void;
  onOpenUndo?: (taskId: string) => void;
  onConfirmUndo?: (taskId: string, reason: string) => void;
  /** Diff viewer for the item under confirmation (container-owned). */
  diff?: ReactNode;
  /** Row kebab state (container-owned; absent ⇒ menus closed). */
  openMenuId?: string | null;
  onToggleMenu?: (id: string | null) => void;
  /** Open the task page (Changes tab) for a row. */
  onOpenTask?: (taskId: string) => void;
}

/** Row kebab (3.2/D6) carrying the opener items for one approvals row. */
function rowMenu(
  taskId: string,
  items: readonly RowMenuItem[],
  open: boolean,
  disabled: boolean,
  onToggle: (id: string | null) => void,
): ReactElement {
  return h(RowMenu, {
    label: `More actions for ${taskId}`,
    open,
    disabled,
    items,
    onToggle: () => onToggle(open ? null : taskId),
    onClose: () => onToggle(null),
  });
}

function head(): ReactElement {
  return h('thead', null, h('tr', null,
    h('th', { className: 'gp-col-task' }, 'Task'),
    h('th', { className: 'gp-col-state' }, 'State'),
    h('th', { className: 'gp-col-time' }, 'Updated'),
    h('th', { className: 'gp-col-actions' }, h('span', { className: 'sr-only' }, 'Actions')),
  ));
}

export function ApprovalsTable(props: ApprovalsTableProps): ReactElement {
  const { pending, reviewed, canReviewLocally, confirming, inFlight, summaries } = props;
  const integrated = props.integrated ?? [];
  const openId = props.openMenuId ?? null;
  const setOpenId = (id: string | null): void => {
    props.onToggleMenu?.(id);
  };
  const stamp = props.now ?? Date.now();

  const row = (t: TaskSummary, actions: ReactNode): ReactElement => {
    const source = taskAgeSource(t);
    const absolute = absoluteTime(source);
    const title = taskTitle(t);
    const label = title === t.id ? t.id : `${t.id} · ${title}`;
    return h('tr', { key: t.id },
      h('td', { className: 'gp-ellipsis cell-task', title: label },
        props.onOpenTask
          ? h('button', { type: 'button', className: 'link-quiet row-link', onClick: () => props.onOpenTask?.(t.id) },
              h('span', { className: 'mono cell-id' }, t.id), title === t.id ? null : h('span', { className: 'cell-title' }, title))
          : label),
      h('td', null, h(StatusBadge, { state: t.status, blockedReason: t.blockedReason ?? null })),
      h('td', { className: 'gp-muted' }, h('time', {
        dateTime: absolute === '' ? undefined : new Date(source as string | number).toISOString(),
        title: absolute || undefined,
      }, relativeTime(source, stamp))),
      h('td', { className: 'row-actions' }, actions),
    );
  };

  const confirmRow = (key: string, text: string, confirmLabel: string, onConfirm: () => void, wait = false): ReactElement =>
    h('tr', { key, className: 'gp-confirm' }, h('td', { colSpan: 4 },
      h('span', null, text, ' '),
      // R-H20 loading state: spinner + aria-busy while in flight.
      h('button', { type: 'button', className: btnClass('primary'), autoFocus: true, disabled: inFlight || wait, 'aria-busy': inFlight || undefined, onClick: onConfirm },
        inFlight ? h('span', { className: 'br-spinner', 'aria-hidden': 'true' }) : null,
        inFlight ? ' ' : null,
        confirmLabel),
      ' ',
      h('button', { className: 'btn btn-secondary', type: 'button', disabled: inFlight, onClick: props.onCancel }, 'Cancel'),
    ));

  // Confirmation row with a required note (request changes, redo on latest).
  const noteRow = (key: string, text: string, label: string, placeholder: string, confirmLabel: string, note: string, onConfirm: () => void): ReactElement =>
    h('tr', { key, className: 'gp-confirm' }, h('td', { colSpan: 4 },
      h('span', null, text),
      h('textarea', {
        className: 'lc-note-input',
        'aria-label': label,
        placeholder,
        maxLength: 2000,
        value: note,
        onChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => props.onRequestChangesNoteChange?.(e.target.value),
      }),
      ' ',
      h('button', {
        type: 'button',
        className: btnClass('primary'),
        disabled: inFlight || note.trim() === '',
        onClick: onConfirm,
      }, inFlight ? 'Sending…' : confirmLabel),
      ' ',
      h('button', { className: 'btn btn-secondary btn-sm', type: 'button', disabled: inFlight, onClick: props.onCancel }, 'Cancel'),
    ));

  const redoItem = (id: string): RowMenuItem[] =>
    props.onOpenRedo ? [{ label: `Redo on latest… ${id}`, onSelect: () => props.onOpenRedo?.(id) }] : [];
  const redoRow = (id: string, note: string): ReactElement =>
    noteRow(`${id}-confirm`, `${redoNoteText(id)} `, `Note for redoing ${id}`, 'What should be rebuilt differently?', 'Confirm redo on latest',
      note, () => props.onConfirmRedo?.(id, note));

  const pendingRows: ReactElement[] = [];
  for (const t of pending) {
    const idle = canReviewLocally && confirming?.taskId !== t.id;
    const pendingItems: RowMenuItem[] = [
      { label: `Pass review ${t.id}`, onSelect: () => props.onOpenReview(t.id, 'pass') },
      { label: `Fail review ${t.id}`, onSelect: () => props.onOpenReview(t.id, 'fail') },
    ];
    if (props.onOpenRequestChanges) {
      pendingItems.push({ label: `Request changes ${t.id}`, onSelect: () => props.onOpenRequestChanges?.(t.id) });
    }
    pendingItems.push(...redoItem(t.id));
    // WUX-44: the verdicts sit inline; the kebab keeps the rarer action.
    const inline = idle
      ? h('span', { className: 'row-inline-actions' },
          props.onOpenTask ? h('button', { type: 'button', className: btnClass('ghost', 'btn-sm'), onClick: () => props.onOpenTask?.(t.id) }, 'View changes') : null,
          h('button', { type: 'button', className: btnClass('secondary', 'btn-sm'), disabled: inFlight, 'aria-label': `Pass review ${t.id}`, onClick: () => props.onOpenReview(t.id, 'pass') }, 'Pass'),
          h('button', { type: 'button', className: btnClass('ghost', 'btn-sm btn-danger-text'), disabled: inFlight, 'aria-label': `Fail review ${t.id}`, onClick: () => props.onOpenReview(t.id, 'fail') }, 'Fail'),
          rowMenu(t.id, pendingItems.slice(2), openId === t.id, inFlight, setOpenId))
      : null;
    pendingRows.push(row(t, inline));
    if (canReviewLocally && confirming?.taskId === t.id && confirming.kind === 'review') {
      const verdict = confirming.verdict;
      pendingRows.push(confirmRow(`${t.id}-confirm`,
        `${verdict === 'pass' ? 'Pass' : 'Fail'} review ${t.id}?${summaries[t.id] ? ` ${summaries[t.id]}.` : ''} This records a local review verdict; it is not a protected-branch merge approval.${confirming.plan?.note ?? ''}`,
        inFlight ? 'Recording…' : `Confirm ${verdict} review`,
        () => props.onConfirmReview(verdict, t.id), confirming.plan?.loading === true));
    }
    if (canReviewLocally && confirming?.taskId === t.id && confirming.kind === 'request-changes') {
      const note = props.requestChangesNote ?? confirming.note ?? '';
      const followUpId = nextFollowUpId(t.id, [...pending, ...reviewed].map((x) => x.id));
      pendingRows.push(noteRow(`${t.id}-confirm`,
        `Request changes on ${t.id}? This rejects the task and creates follow-up task ${followUpId}. `,
        `Changes requested for ${t.id}`, 'What must change?', 'Confirm request changes',
        note, () => props.onConfirmRequestChanges(t.id, note)));
    }
    if (canReviewLocally && confirming?.taskId === t.id && confirming.kind === 'redo') {
      pendingRows.push(redoRow(t.id, props.requestChangesNote ?? confirming.note));
    }
  }

  const reviewedRows: ReactElement[] = [];
  for (const t of reviewed) {
    const idle = canReviewLocally && confirming?.taskId !== t.id;
    const reviewedItems: RowMenuItem[] = [
      { label: `Integrate into ai/integration ${t.id}`, onSelect: () => props.onOpenIntegrate(t.id) },
    ];
    const conflict = t.lastIntegrationConflict ?? null;
    if (conflict && props.onOpenConflict) {
      reviewedRows.push(row(t, idle
        ? h('span', { className: 'row-inline-actions' },
            h('button', { type: 'button', className: btnClass('secondary', 'btn-sm'), disabled: inFlight, 'aria-label': `Redo ${t.id} on latest`, onClick: () => props.onOpenConflict?.(t.id, 'redo-on-latest') }, 'Redo on latest'),
            h('button', { type: 'button', className: btnClass('ghost', 'btn-sm btn-danger-text'), disabled: inFlight, 'aria-label': `Reject ${t.id}`, onClick: () => props.onOpenConflict?.(t.id, 'conflict-reject') }, 'Reject'))
        : null));
      reviewedRows.push(h('tr', { key: `${t.id}-conflict`, className: 'gp-conflict' }, h('td', { colSpan: 4 },
        h('span', { role: 'note', className: 'review-refusal' }, conflictLine(conflict.paths)))));
      if (canReviewLocally && confirming?.taskId === t.id && confirming.kind === 'conflict') {
        const action = confirming.action;
        reviewedRows.push(confirmRow(`${t.id}-confirm`,
          conflictConfirmText(t.id, action, conflict.paths),
          inFlight ? 'Sending…' : action === 'redo-on-latest' ? 'Confirm redo on latest' : 'Confirm reject',
          () => props.onConfirmConflict?.(t.id, action)));
      }
      continue;
    }
    const redo = redoItem(t.id);
    reviewedRows.push(row(t, idle
      ? h('span', { className: 'row-inline-actions' },
          h('button', { type: 'button', className: btnClass('secondary', 'btn-sm'), disabled: inFlight, 'aria-label': reviewedItems[0]!.label, onClick: () => props.onOpenIntegrate(t.id) }, 'Integrate'),
          redo.length > 0 ? rowMenu(t.id, redo, openId === t.id, inFlight, setOpenId) : null)
      : null));
    if (canReviewLocally && confirming?.taskId === t.id && confirming.kind === 'redo') {
      reviewedRows.push(redoRow(t.id, props.requestChangesNote ?? confirming.note));
    }
    if (canReviewLocally && confirming?.taskId === t.id && confirming.kind === 'integrate') {
      reviewedRows.push(confirmRow(`${t.id}-confirm`,
        `Integrate ${t.id} into ai/integration? This merges the reviewed task branch into ai/integration; it is not a protected-branch merge approval.`,
        inFlight ? 'Integrating…' : 'Confirm integration',
        () => props.onConfirmIntegrate(t.id)));
    }
  }

  const table = (key: string, rows: ReactElement[]): ReactElement =>
    h('div', { key, className: 'gp-wrap' }, h('table', { className: 'gp-table gp-approvals br-row-in' }, head(), h('tbody', null, rows)));

  return h('section', { className: 'panel gp-page', 'aria-labelledby': 'approvals-heading' },
    h('div', { className: 'page-header' },
      h('div', { className: 'page-header-title' },
        h('h1', { id: 'approvals-heading', className: 'page-title' }, 'Reviews'),
        h('p', { className: 'page-lede' }, 'Pass or fail finished work, then integrate it into ai/integration. Nothing reaches your main branch until you press Merge into main: Merge and approve below, or on the task page.'))),
    props.notice ? h('p', { role: 'status' }, props.notice) : null,
    props.refusal ? h('p', { role: 'alert', className: 'review-refusal' }, props.refusal) : null,
    canReviewLocally ? null : h('p', { className: 'gp-sub' }, 'Your session cannot review or integrate into ai/integration (needs local scope). Items are shown for review only.'),
    h('h2', { className: 'section-title' }, 'Awaiting review', h('span', { className: 'count-badge' }, String(pending.length))),
    pending.length === 0 ? h(EmptyStateView, { icon: CheckCheck, message: 'Nothing awaiting review', body: 'Tasks that finish implementation appear here for a verdict.' }) : table('pending', pendingRows),
    reviewed.length > 0 ? h('h2', { className: 'section-title' }, 'Ready to integrate', h('span', { className: 'count-badge' }, String(reviewed.length))) : null,
    reviewed.length > 0 ? table('reviewed', reviewedRows) : null,
    integrated.length > 0 ? h('h2', { className: 'section-title' }, 'Waiting for your merge', h('span', { className: 'count-badge' }, String(integrated.length))) : null,
    integrated.length > 0 ? table('integrated', integrated.flatMap((t) => {
      const undoing = confirming?.taskId === t.id && confirming.kind === 'undo';
      const main = row(t, [
        props.onOpenTask ? h('button', { key: 'm', type: 'button', className: btnClass('secondary', 'btn-sm'), 'aria-label': `Merge and approve ${t.id}`, onClick: () => props.onOpenTask?.(t.id) }, 'Merge and approve') : null,
        ' ',
        props.onOpenUndo && !undoing ? h('button', { key: 'u', type: 'button', className: btnClass('ghost', 'btn-sm'), 'aria-label': `Undo integration of ${t.id}`, onClick: () => props.onOpenUndo?.(t.id) }, 'Undo integration') : null,
      ]);
      const reason = props.requestChangesNote ?? '';
      return undoing ? [main, noteRow(`${t.id}-confirm`, undoText(t.id), `Reason for undoing ${t.id}`, 'Why undo it?', 'Confirm undo', reason, () => props.onConfirmUndo?.(t.id, reason))] : [main];
    })) : null,
    props.diff ?? null,
  );
}
