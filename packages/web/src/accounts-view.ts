// Accounts markup (R-N02, DW-006/DW-024; ADR-018/019): pure JSX-free
// presentation over the accounts/quota join. Props-driven like
// `providers-view.ts` so `node --test` server-renders every state; the
// container owns fetches, the add/pause forms and account commands.
import { createElement, type ReactElement, type ReactNode } from 'react';
import type { FailureState } from './failure.ts';
import {
  ACCOUNTS_EMPTY_HINT, ACCOUNTS_EMPTY_MESSAGE,
  accountStatusLabel, accountToneClass, quotaCell,
  type AccountRow,
} from './accounts-model.ts';
import { statusToneOf } from './status-tone.ts';

export interface AccountsViewProps {
  rows: AccountRow[] | null;
  failure: FailureState | null;
  canWrite: boolean;
  busyId: string | null;
  notice: string | null;
  stale: boolean;
  now: number;
  onRetry: () => void;
  onSignIn: (id: string) => void;
  onSignOut: (id: string) => void;
  onPause: (id: string, pausedUntil: number, resetSource: string) => void;
  onClearPause: (id: string) => void;
  onOpenPause: (id: string | null) => void;
  pauseFor: string | null;
  addOpen: boolean;
  addFailure: FailureState | null;
  onToggleAdd: () => void;
  onAdd: (input: { id: string; provider: string; signedInNow: boolean }) => void;
}

const h = createElement;

function failurePanel(failure: FailureState, onRetry: () => void, canWrite: boolean): ReactElement {
  const denied = failure.kind === 'not-admitted';
  const children: ReactNode[] = [
    h('h2', { key: 'h', id: 'accounts-heading', className: 'page-title' }, 'Accounts'),
    h('p', { key: 'm' }, denied ? 'Needs local access — this session cannot read or change accounts. Re-run `devweft ui` for a fresh local session.' : failure.message),
  ];
  if (denied && !canWrite) {
    children.push(h('p', { key: 'hint', className: 'gp-sub' }, 'Read-only session — account commands need local scope.'));
  }
  if (failure.retryable) {
    children.push(h('button', { key: 'r', type: 'button', className: 'gp-action', onClick: onRetry }, 'Retry'));
  }
  return h('section', { className: 'panel acc-panel', role: 'status', 'aria-label': 'Request state' }, children);
}

function statusCell(row: AccountRow): ReactNode {
  const tone = statusToneOf(row.status === 'signed-in' ? 'running' : row.status === 'paused' ? 'blocked' : row.status === 'signed-out' ? 'draft' : '');
  return h('span', { className: accountToneClass(row) },
    h('span', { 'aria-hidden': 'true' }, tone.symbol),
    ` ${accountStatusLabel(row)}`);
}

function quotaContent(row: AccountRow, now: number): ReactNode {
  const cell = quotaCell(row.quota, now);
  const detail: ReactNode[] = [];
  if (cell.detail && cell.detail !== 'not reported') detail.push(` · ${cell.detail}`);
  else if (cell.detail === 'not reported') detail.push(h('span', { key: 'nr', className: 'gp-muted' }, ' · not reported'));
  return h('span', { title: cell.tooltip === '' ? undefined : cell.tooltip },
    cell.main,
    detail);
}

function rowActions(row: AccountRow, props: AccountsViewProps): ReactNode | null {
  if (!props.canWrite) return null;
  const busy = props.busyId === row.id;
  const btn = (label: string, action: () => void, aria: string): ReactNode =>
    h('button', {
      key: label, type: 'button', className: 'gp-action', disabled: busy,
      'aria-label': aria, onClick: action,
    }, busy ? 'Working…' : label);
  const out: ReactNode[] = [];
  if (row.status === 'signed-out') out.push(btn('Sign in', () => props.onSignIn(row.id), `Sign in ${row.id}`));
  if (row.status === 'signed-in') {
    out.push(btn('Sign out', () => props.onSignOut(row.id), `Sign out ${row.id}`));
    out.push(btn('Pause', () => props.onOpenPause(row.id), `Pause ${row.id}`));
  }
  if (row.status === 'paused') {
    out.push(btn('Clear pause', () => props.onClearPause(row.id), `Clear pause for ${row.id}`));
    if (row.signedInAt !== null) out.push(btn('Sign out', () => props.onSignOut(row.id), `Sign out ${row.id}`));
  }
  if (out.length === 0) return h('span', { className: 'gp-muted' }, '—');
  return h('span', { className: 'acc-row-actions' }, out);
}

function pauseForm(row: AccountRow, props: AccountsViewProps): ReactNode {
  return h('div', { className: 'acc-inline-form', role: 'group', 'aria-label': `Pause ${row.id}` },
    h('label', { key: 'l', htmlFor: `acc-pause-${row.id}` }, 'Pause until'),
    h('input', {
      key: 'i', id: `acc-pause-${row.id}`, type: 'datetime-local',
      'aria-describedby': `acc-pause-hint-${row.id}`,
    }),
    h('span', { key: 'h', id: `acc-pause-hint-${row.id}`, className: 'gp-muted' }, 'Source: manual. Local time.'),
    h('button', {
      key: 'go', type: 'button', className: 'gp-action',
      onClick: () => {
        const el = document.getElementById(`acc-pause-${row.id}`) as HTMLInputElement | null;
        const value = el?.value ?? '';
        const ms = value === '' ? NaN : new Date(value).getTime();
        if (!Number.isNaN(ms)) props.onPause(row.id, ms, 'manual');
      },
    }, 'Confirm pause'));
}

function addForm(props: AccountsViewProps): ReactNode {
  const onSubmit = (e: { preventDefault: () => void }): void => {
    e.preventDefault();
    const form = (e as unknown as { currentTarget: HTMLFormElement }).currentTarget;
    const data = new FormData(form);
    const id = String(data.get('acc-id') ?? '').trim();
    const provider = String(data.get('acc-provider') ?? '').trim();
    const signedInNow = data.get('acc-signed-in') === 'on';
    if (id !== '' && provider !== '') props.onAdd({ id, provider, signedInNow });
  };
  return h('form', { key: 'addform', className: 'gp-form acc-add-form', onSubmit },
    h('div', { key: 'f1', className: 'gp-field' },
      h('label', { key: 'l', htmlFor: 'acc-add-id' }, 'Account id (label)'),
      h('input', { key: 'i', id: 'acc-add-id', name: 'acc-id', type: 'text', required: true, placeholder: 'runner account id', autoComplete: 'off' })),
    h('div', { key: 'f2', className: 'gp-field' },
      h('label', { key: 'l', htmlFor: 'acc-add-provider' }, 'Provider'),
      h('input', { key: 'i', id: 'acc-add-provider', name: 'acc-provider', type: 'text', required: true, placeholder: 'provider id', autoComplete: 'off' })),
    h('label', { key: 'chk' },
      h('input', { key: 'i', type: 'checkbox', name: 'acc-signed-in' }),
      ' Signed in now'),
    h('p', { key: 'note', className: 'gp-sub' }, 'Records the account your runner signs in with — never takes secrets; keys stay in Keys.'),
    props.addFailure
      ? h('p', { key: 'err', role: 'alert', className: 'acc-error' },
          props.addFailure.kind === 'not-admitted'
            ? 'Needs local access — account commands need a local session.'
            : props.addFailure.message)
      : null,
    h('div', { key: 'acts' },
      h('button', { key: 'add', type: 'submit', className: 'btn-primary' }, 'Add account'),
      h('button', { key: 'cancel', type: 'button', className: 'gp-action', onClick: props.onToggleAdd }, 'Cancel')));
}

export function AccountsView(props: AccountsViewProps): ReactElement {
  if (props.failure) return failurePanel(props.failure, props.onRetry, props.canWrite);
  const head: ReactNode[] = [
    h('h2', { key: 't', id: 'accounts-heading', className: 'page-title' }, 'Accounts'),
    h('p', { key: 'intro', className: 'gp-sub' },
      'The authorised accounts DevWeft records for each provider — sign-in state, pause and quota from the controller. Only the account id and provider are recorded; secrets stay in Keys.'),
  ];
  if (!props.canWrite) {
    head.push(h('p', { key: 'ro', className: 'gp-sub' }, 'Read-only session — account changes need local scope.'));
  }
  if (props.notice) head.push(h('p', { key: 'notice', role: 'status' }, props.notice));
  if (props.stale) {
    head.push(h('p', { key: 'stale', role: 'status', className: 'acc-stale' }, 'Quota is unavailable right now — showing the last known accounts.'));
  }

  if (props.canWrite) {
    head.push(h('button', {
      key: 'addbtn', type: 'button', className: 'gp-action acc-add-toggle',
      'aria-expanded': props.addOpen, onClick: props.onToggleAdd,
    }, props.addOpen ? 'Close add account' : 'Add account'));
  }
  if (props.addOpen && props.canWrite) head.push(addForm(props));

  if (props.rows === null) {
    head.push(
      h('div', { key: 'load', 'aria-hidden': 'true', className: 'setup-skeleton' },
        h('div', { className: 'skeleton skeleton-row' }),
        h('div', { className: 'skeleton skeleton-row' }),
        h('span', { className: 'sr-only', role: 'status' }, 'Loading accounts…')),
    );
    return h('section', { className: 'panel acc-panel', 'aria-labelledby': 'accounts-heading' }, head);
  }
  if (props.rows.length === 0) {
    head.push(
      h('div', { key: 'empty', className: 'empty-state', role: 'status' },
        h('p', null, ACCOUNTS_EMPTY_MESSAGE),
        h('p', { className: 'empty-hint' }, h('code', null, ACCOUNTS_EMPTY_HINT)),
        h('p', { className: 'empty-hint' }, h('code', null, 'devweft serve'))),
    );
    return h('section', { className: 'panel acc-panel', 'aria-labelledby': 'accounts-heading' }, head);
  }

  const bodyRows: ReactNode[] = [];
  for (const row of props.rows) {
    bodyRows.push(h('tr', { key: row.id },
      h('td', { 'data-label': 'Provider', className: 'gp-ellipsis gp-mono' }, row.provider),
      h('td', { 'data-label': 'Account', className: 'gp-ellipsis' },
        h('span', { className: 'ov-strong' }, row.label),
        row.signedInAt !== null ? h('span', { key: 'since', className: 'gp-muted acc-since' }, ` · ${new Date(row.signedInAt).toLocaleTimeString()}`) : null),
      h('td', { 'data-label': 'Status' }, statusCell(row)),
      h('td', { 'data-label': 'Quota' }, quotaContent(row, props.now)),
      h('td', { 'data-label': 'Actions', className: 'gp-actions' }, rowActions(row, props))));
    if (props.pauseFor === row.id) {
      bodyRows.push(h('tr', { key: `${row.id}-pause`, className: 'gp-confirm acc-pause-row' },
        h('td', { colSpan: 5 }, pauseForm(row, props))));
    }
  }
  head.push(h('div', { key: 'rows', className: 'gp-wrap' },
    h('table', { className: 'gp-table acc-table', 'aria-label': 'Provider accounts' },
      h('thead', null, h('tr', null,
        h('th', { scope: 'col' }, 'Provider'),
        h('th', { scope: 'col' }, 'Account'),
        h('th', { scope: 'col' }, 'Status'),
        h('th', { scope: 'col' }, 'Quota'),
        h('th', { scope: 'col', className: 'gp-col-actions' }, h('span', { className: 'sr-only' }, 'Actions')))),
      h('tbody', null, bodyRows))));
  return h('section', { className: 'panel acc-panel', 'aria-labelledby': 'accounts-heading' }, head);
}
