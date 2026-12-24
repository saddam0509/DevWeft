// Leadership markup (R-N02, DW-007/DW-010/DW-024; ADR-018/019):
// pure JSX-free presentation for the Architect section of Agents >
// Workers — current holder/epoch/state/acquired time, next
// candidate, probe/refusal honesty, handover history and the
// "Choose architects" ordered editor (button-only reorder, confirm
// naming the next-handover effect). The container owns fetches and
// the save POST.
import { createElement, type ReactElement, type ReactNode } from 'react';
import type { FailureState } from './failure.ts';
import {
  NOT_REPORTED, historyFromTo, leadershipEventLabel, leadershipViewModel,
  type ArchitectPreviewWire, type LeadershipHistoryRow, type LeadershipWire,
} from './leadership-model.ts';
import { absoluteTime, relativeTime } from './time.ts';
import { statusToneOf } from './status-tone.ts';
import { btnClass } from './primitives-view.ts';
import { Pager, type PagerPageSize } from './pager.ts';

export interface LeadershipViewProps {
  data: LeadershipWire | null;
  failure: FailureState | null;
  canWrite: boolean;
  now: number;
  draft: string[] | null;
  pool: string[];
  editing: boolean;
  confirming: boolean;
  saveFailure: { message: string } | null;
  savedNotice: string | null;
  preview?: ArchitectPreviewWire | null;
  projectId?: string;
  /** Server-paged handover history (web-ui-consistency 3.15): when
   *  `historyTotal` exceeds the loaded window, turning a page asks
   *  the container for the next slice. */
  historyPage?: number;
  historyPageSize?: PagerPageSize;
  onHistoryPageChange?: ((page: number) => void) | undefined;
  onHistoryPageSizeChange?: ((size: PagerPageSize) => void) | undefined;
  onRetry: () => void;
  onEdit: () => void;
  onMove: (index: number, delta: -1 | 1) => void;
  onRemove: (index: number) => void;
  onAddCandidate: (candidateId: string) => void;
  onSave: () => void;
  onConfirm: () => void;
  onCancelEdit: () => void;
  onCancelConfirm: () => void;
}

const h = createElement;

function when(value: number | null, now: number): ReactNode {
  if (value === null) return h('span', { className: 'gp-muted', title: 'not reported' }, NOT_REPORTED);
  const abs = absoluteTime(value);
  if (abs === '') return '—';
  return h('time', { dateTime: new Date(value).toISOString(), title: abs }, relativeTime(value, now));
}

function field(label: string, value: ReactNode, muted = false): ReactElement {
  return h('div', { key: label, className: 'acc-field' },
    h('span', { className: 'acc-field-label' }, label),
    h('span', { className: muted ? 'gp-muted' : undefined, title: value === NOT_REPORTED ? 'not reported' : undefined }, value));
}

/**
 * Acquired-time value. Vacant with a past lease reads
 * "8 mins ago · expired 8 mins ago" so the recent time does not
 * contradict "Vacant" (architect review R-N02 correction 3).
 */
function acquiredValue(vm: ReturnType<typeof leadershipViewModel>, now: number): ReactNode {
  const acquired = when(vm.acquiredAt, now);
  if (vm.acquiredLabel !== 'Last acquired' || vm.expiresAt === null) return acquired;
  const expired = when(vm.expiresAt, now);
  return h('span', null, acquired, ' · expired ', expired);
}

/** Holder id cell: mono when present; a vacant row reads its reason, never a dash row. */
function holderCell(r: LeadershipHistoryRow): ReactNode {
  const id = r.holder ?? r.toHolder;
  if (id !== null) return h('span', { className: 'gp-mono' }, id);
  if (r.event === 'leadership.vacant') {
    return h('span', null, r.reason ?? 'No holder');
  }
  return '—';
}

function historyTable(rows: readonly LeadershipHistoryRow[], now: number): ReactNode {
  if (rows.length === 0) {
    return h('p', { className: 'gp-sub' }, 'No leadership handovers recorded yet.');
  }
  return h('div', { className: 'gp-wrap' },
    h('table', { className: 'gp-table acc-history', 'aria-label': 'Leadership history' },
      h('thead', null, h('tr', null,
        h('th', { scope: 'col' }, 'Event'),
        h('th', { scope: 'col' }, 'Epoch'),
        h('th', { scope: 'col' }, 'Holder'),
        h('th', { scope: 'col' }, 'From → to'),
        h('th', { scope: 'col' }, 'Time'),
        h('th', { scope: 'col' }, 'Reason'))),
      h('tbody', null, rows.map((r, i) => {
        // F4 (R-K20): clip long cells inside their column (CSS ellipsis);
        // the full text stays available as the cell title.
        const holderText = r.holder ?? r.toHolder ?? (r.event === 'leadership.vacant' ? (r.reason ?? 'No holder') : null);
        const fromTo = historyFromTo(r);
        return h('tr', { key: `${r.at}:${i}` },
          h('td', { 'data-label': 'Event' }, leadershipEventLabel(r.event)),
          h('td', { 'data-label': 'Epoch' }, r.epoch === null ? '—' : String(r.epoch)),
          h('td', { 'data-label': 'Holder', title: holderText ?? undefined }, holderCell(r)),
          h('td', { 'data-label': 'From → to', title: fromTo }, fromTo),
          h('td', { 'data-label': 'Time' }, when(r.at, now)),
          h('td', { 'data-label': 'Reason', title: r.reason ?? undefined }, r.reason ?? '—'));
      }))));
}

function editor(props: LeadershipViewProps): ReactNode {
  const draft = props.draft ?? [];
  const available = props.pool.filter((id) => !draft.includes(id));
  const children: ReactNode[] = [
    h('p', { key: 'intro', className: 'gp-sub' },
      'Ordered architect candidates. The first eligible one leads; the rest follow in order at handover.'),
  ];
  if (draft.length === 0) {
    children.push(h('p', { key: 'empty', className: 'gp-sub' }, 'Automatic selection — add a model to pin an order.'));
  } else {
    children.push(h('ol', { key: 'list', className: 'acc-chain' },
      draft.map((model, i) => h('li', { key: `${i}:${model}`, className: 'acc-chain-row' },
        h('span', { className: 'acc-chain-pos' }, `${i + 1}.`),
        h('span', { className: 'acc-chain-model gp-mono' }, model),
        h('button', {
          key: 'up', type: 'button', className: btnClass('secondary'),
          'aria-label': `Move ${model} up`, disabled: i === 0,
          onClick: () => props.onMove(i, -1),
        }, 'Move up'),
        h('button', {
          key: 'down', type: 'button', className: btnClass('secondary'),
          'aria-label': `Move ${model} down`, disabled: i === draft.length - 1,
          onClick: () => props.onMove(i, 1),
        }, 'Move down'),
        h('button', {
          key: 'rm', type: 'button', className: btnClass('secondary'),
          'aria-label': `Remove ${model}`, onClick: () => props.onRemove(i),
        }, 'Remove')))));
  }
  if (props.canWrite) {
    children.push(h('div', { key: 'add', className: 'acc-add-candidate' },
      h('label', { key: 'l', htmlFor: 'acc-add-select' }, 'Add a model'),
      h('select', {
        key: 's', id: 'acc-add-select', 'aria-label': 'Model to add as architect candidate',
        defaultValue: '',
        onChange: (e: { target: { value: string } }) => {
          if (e.target.value !== '') props.onAddCandidate(e.target.value);
        },
      }, [h('option', { key: 'none', value: '' }, 'Choose a model…'),
          ...available.map((id) => h('option', { key: id, value: id }, id))])));

    if (props.confirming) {
      children.push(h('div', { key: 'confirm', className: 'acc-confirm', role: 'alertdialog', 'aria-label': 'Confirm architect order' },
        h('p', null, 'Save this architect order? It takes effect at the next handover — the current holder keeps the lease until then.'),
        h('p', { className: 'gp-mono' }, draft.length === 0 ? 'Automatic selection' : draft.join(' → ')),
        h('button', { key: 'yes', type: 'button', className: btnClass('primary'), onClick: props.onConfirm }, 'Confirm save'),
        h('button', { key: 'no', type: 'button', className: btnClass('secondary'), onClick: props.onCancelConfirm }, 'Cancel')));
    } else {
      children.push(h('div', { key: 'acts', className: 'acc-editor-actions' },
        h('button', { key: 'save', type: 'button', className: btnClass('primary'), disabled: draft.length === 0 && (props.data?.candidateIds?.length ?? 0) === 0, onClick: props.onSave }, 'Save order'),
        h('button', { key: 'cancel', type: 'button', className: btnClass('secondary'), onClick: props.onCancelEdit }, 'Cancel')));
    }
  }
  if (props.saveFailure) {
    children.push(h('p', { key: 'err', role: 'alert', className: 'acc-error' }, props.saveFailure.message));
  }
  return h('div', { className: 'acc-editor', role: 'group', 'aria-label': 'Choose architects' }, children);
}

/**
 * The section heading is the fb-entry label from `agents-view.ts`
 * ("Architect" eyebrow over this section) — this view carries no
 * heading of its own, so exactly one "ARCHITECT" renders (architect
 * review R-N02 correction 1).
 */
function leadershipSection(children: ReactNode[]): ReactElement {
  return h('section', { className: 'acc-leadership', 'aria-label': 'Architect leadership' }, children);
}

export function LeadershipView(props: LeadershipViewProps): ReactElement {
  const projectId = props.projectId ?? props.data?.projectId ?? '';
  if (projectId === '' && props.data === null && props.failure === null) {
    return leadershipSection([
      h('p', { key: 'm', className: 'gp-sub' }, 'Select a project to see its architect leadership.'),
    ]);
  }
  if (props.failure) {
    const denied = props.failure.kind === 'not-admitted';
    return leadershipSection([
      h('p', { key: 'm', role: 'status' },
        denied ? 'Needs local access — this session cannot read leadership. Re-run `devweft ui` for a fresh local session.' : props.failure.message),
      props.failure.retryable ? h('button', { key: 'r', type: 'button', className: btnClass('secondary'), onClick: props.onRetry }, 'Retry') : null,
    ]);
  }
  if (props.data === null) {
    return leadershipSection([
      h('p', { key: 'm', className: 'gp-sub', role: 'status' }, 'Loading leadership…'),
    ]);
  }
  // (project selection guard above covers the no-project case)

  const vm = leadershipViewModel(props.data, props.now, props.preview ?? null);
  const tone = statusToneOf(vm.state === 'live' ? 'leased' : vm.state === 'expired' ? 'blocked' : 'draft');
  // A slot never held is one sentence, not eight fields of dashes (WUX-32); a lapsed lease keeps its fields.
  const head: ReactNode[] = vm.state === 'vacant' && vm.history.length === 0 ? [
    h('p', { key: 'vacant', className: 'gp-sub' },
      'No architect holds the lease right now.',
      vm.nextCandidate !== NOT_REPORTED ? ` Next candidate: ${vm.nextCandidate}.` : ''),
  ] : [
    h('div', { key: 'fields', className: 'acc-fields' },
      field('Holder', vm.holder),
      field('Epoch', vm.epoch === null ? NOT_REPORTED : `epoch ${vm.epoch}`),
      field('State', h('span', { className: vm.toneClass },
        vm.state === 'vacant' ? null : h('span', { 'aria-hidden': 'true' }, `${tone.symbol} `), vm.stateLabel)),
      field('Role', vm.role, true),
      field(vm.acquiredLabel, acquiredValue(vm, props.now)),
      field('Next candidate', vm.nextCandidate, vm.nextCandidate === NOT_REPORTED),
      field('Last successful probe', vm.lastProbe, true),
      field('Last handover refusal', vm.lastRefusal, true)),
  ];
  if (!props.canWrite) {
    head.push(h('p', { key: 'ro', className: 'gp-sub' }, 'Read-only session — choosing architects needs local scope.'));
  }
  if (props.savedNotice) head.push(h('p', { key: 'saved', role: 'status' }, props.savedNotice));
  if (!props.editing && props.canWrite) {
    head.push(h('button', {
      key: 'edit', type: 'button', className: btnClass('secondary'),
      onClick: props.onEdit,
    }, 'Choose architects'));
  }
  if (props.editing) head.push(editor(props));
  if (vm.history.length > 0) {
    head.push(h('h4', { key: 'hh', className: 'acc-history-heading' }, 'Leadership history'));
    head.push(h('div', { key: 'hist' }, historyTable(vm.history, props.now)));
  }
  const historyTotal = props.data.historyTotal ?? vm.history.length;
  if (historyTotal > vm.history.length && props.onHistoryPageChange && props.onHistoryPageSizeChange) {
    head.push(h('div', { key: 'hist-pager' },
      h(Pager, {
        total: historyTotal,
        page: props.historyPage ?? 0,
        pageSize: props.historyPageSize ?? 25,
        onPageChange: props.onHistoryPageChange,
        onPageSizeChange: props.onHistoryPageSizeChange,
      })));
  }
  return leadershipSection(head);
}
