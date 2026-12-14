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
import { stateMeta, stateTone } from './dashboard.ts';
import { statusToneOf } from './status-tone.ts';
import { nextFollowUpId, taskAgeSource, taskTitle } from './tasks-model.ts';
import { absoluteTime, relativeTime } from './time.ts';
import { btnClass, RowMenu, type RowMenuItem } from './primitives-view.ts';

const h = createElement;

export type ReviewConfirmation =
  | { taskId: string; kind: 'review'; verdict: 'pass' | 'fail' }
  | { taskId: string; kind: 'integrate' }
  | { taskId: string; kind: 'request-changes'; note: string };

export interface ApprovalsTableProps {
  pending: readonly TaskSummary[];
  reviewed: readonly TaskSummary[];
  canReviewLocally: boolean;
  confirming: ReviewConfirmation | null;
  inFlight: boolean;
  summaries: Record<string, string>;
  notice: string | null;
  refusal: string | null;
  now?: number;
  onOpenReview: (taskId: string, verdict: 'pass' | 'fail') => void;
  onOpenIntegrate: (taskId: string) => void;
  /** R-N01: arms the request-changes confirmation (note required). */
  onOpenRequestChanges?: (taskId: string) => void;
  onCancel: () => void;
  onConfirmReview: (verdict: 'pass' | 'fail', taskId: string) => void;
  onConfirmIntegrate: (taskId: string) => void;
  onConfirmRequestChanges: (taskId: string, note: string) => void;
  /** R-N01: note draft for the request-changes confirmation. */
  requestChangesNote?: string;
  onRequestChangesNoteChange?: (note: string) => void;
  /** Diff viewer for the item under confirmation (container-owned). */
  diff?: ReactNode;
  /** Row kebab state (container-owned; absent ⇒ menus closed). */
  openMenuId?: string | null;
  onToggleMenu?: (id: string | null) => void;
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
      h('td', { className: 'gp-ellipsis', title: label }, label),
      h('td', null, h('span', { className: `ov-tone-${stateTone(t.status)} br-state-cell br-state-${statusToneOf(t.status).tone}` },
        h('span', { className: 'br-symbol', 'aria-hidden': 'true' }, statusToneOf(t.status).symbol),
        ' ',
        stateMeta(t.status).label)),
      h('td', { className: 'gp-muted' }, h('time', {
        dateTime: absolute === '' ? undefined : new Date(source as string | number).toISOString(),
        title: absolute || undefined,
      }, relativeTime(source, stamp))),
      h('td', { className: 'row-actions' }, actions),
    );
  };

  const confirmRow = (key: string, text: string, confirmLabel: string, onConfirm: () => void): ReactElement =>
    h('tr', { key, className: 'gp-confirm' }, h('td', { colSpan: 4 },
      h('span', null, text, ' '),
      // R-H20 loading state: spinner + aria-busy while in flight.
      h('button', { type: 'button', className: btnClass('primary'), autoFocus: true, disabled: inFlight, 'aria-busy': inFlight || undefined, onClick: onConfirm },
        inFlight ? h('span', { className: 'br-spinner', 'aria-hidden': 'true' }) : null,
        inFlight ? ' ' : null,
        confirmLabel),
      ' ',
      h('button', { type: 'button', disabled: inFlight, onClick: props.onCancel }, 'Cancel'),
    ));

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
    pendingRows.push(row(t, idle ? rowMenu(t.id, pendingItems, openId === t.id, inFlight, setOpenId) : null));
    if (canReviewLocally && confirming?.taskId === t.id && confirming.kind === 'review') {
      const verdict = confirming.verdict;
      pendingRows.push(confirmRow(`${t.id}-confirm`,
        `${verdict === 'pass' ? 'Pass' : 'Fail'} review ${t.id}?${summaries[t.id] ? ` ${summaries[t.id]}.` : ''} This records a local review verdict; it is not a protected-branch merge approval.`,
        inFlight ? 'Recording…' : `Confirm ${verdict} review`,
        () => props.onConfirmReview(verdict, t.id)));
    }
    if (canReviewLocally && confirming?.taskId === t.id && confirming.kind === 'request-changes') {
      const note = props.requestChangesNote ?? confirming.note ?? '';
      const followUpId = nextFollowUpId(t.id, [...pending, ...reviewed].map((x) => x.id));
      const noteReady = note.trim() !== '';
      pendingRows.push(
        h('tr', { key: `${t.id}-confirm`, className: 'gp-confirm' }, h('td', { colSpan: 4 },
          h('span', null, `Request changes on ${t.id}? This rejects the task and creates follow-up task ${followUpId}. `),
          h('textarea', {
            className: 'lc-note-input',
            'aria-label': `Changes requested for ${t.id}`,
            placeholder: 'What must change?',
            value: note,
            onChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => props.onRequestChangesNoteChange?.(e.target.value),
          }),
          ' ',
          h('button', {
            type: 'button',
            className: btnClass('primary'),
            disabled: inFlight || !noteReady,
            onClick: () => props.onConfirmRequestChanges(t.id, note),
          }, inFlight ? 'Sending…' : 'Confirm request changes'),
          ' ',
          h('button', { type: 'button', disabled: inFlight, onClick: props.onCancel }, 'Cancel'),
        )),
      );
    }
  }

  const reviewedRows: ReactElement[] = [];
  for (const t of reviewed) {
    const idle = canReviewLocally && confirming?.taskId !== t.id;
    const reviewedItems: RowMenuItem[] = [
      { label: `Integrate into ai/integration ${t.id}`, onSelect: () => props.onOpenIntegrate(t.id) },
    ];
    reviewedRows.push(row(t, idle ? rowMenu(t.id, reviewedItems, openId === t.id, inFlight, setOpenId) : null));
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
    h('h2', { id: 'approvals-heading' }, 'Approvals'),
    h('p', { className: 'gp-sub' }, 'Protected-branch merge is not available here — protected merges are approved and performed by the owner with git (ADR-028). Local review and integration into ai/integration are separate local actions.'),
    props.notice ? h('p', { role: 'status' }, props.notice) : null,
    props.refusal ? h('p', { role: 'alert', className: 'review-refusal' }, props.refusal) : null,
    canReviewLocally ? null : h('p', { className: 'gp-sub' }, 'Your session cannot review or integrate into ai/integration (needs local scope). Items are shown for review only.'),
    pending.length === 0 ? h('p', { className: 'gp-empty' }, 'Nothing awaiting review.') : table('pending', pendingRows),
    reviewed.length > 0 ? h('p', { className: 'gp-label' }, 'Reviewed') : null,
    reviewed.length > 0 ? table('reviewed', reviewedRows) : null,
    props.diff ?? null,
  );
}
