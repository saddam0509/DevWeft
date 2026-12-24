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
import { PageHeader, Field, ModalDialog, EmptyStateView, RowMenu, btnClass } from './primitives-view.ts';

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
  /** Back-compat: legacy toggle alias for onOpenAdd/onCloseAdd. */
  onToggleAdd?: () => void;
  onOpenAdd?: () => void;
  onCloseAdd?: () => void;
  onAdd: (input: { id: string; provider: string; signedInNow: boolean }) => void;
  /** Row kebab open state (one open at a time); absent ⇒ menus closed. */
  openMenuId?: string | null;
  onToggleMenu?: (id: string | null) => void;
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
    children.push(h('button', { key: 'r', type: 'button', className: btnClass('secondary'), onClick: onRetry }, 'Retry'));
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
  const items: { label: string; onSelect: () => void; destructive?: boolean }[] = [];
  if (row.status === 'signed-out') items.push({ label: 'Sign in', onSelect: () => props.onSignIn(row.id) });
  if (row.status === 'signed-in') {
    items.push({ label: 'Sign out', onSelect: () => props.onSignOut(row.id) });
    items.push({ label: 'Pause', onSelect: () => props.onOpenPause(row.id) });
  }
  if (row.status === 'paused') {
    items.push({ label: 'Clear pause', onSelect: () => props.onClearPause(row.id) });
    if (row.signedInAt !== null) items.push({ label: 'Sign out', onSelect: () => props.onSignOut(row.id) });
  }
  if (items.length === 0) return h('span', { className: 'gp-muted' }, '—');
  return h(RowMenu, {
    label: `More actions for ${row.id}`,
    open: (props.openMenuId ?? null) === row.id,
    disabled: busy,
    items,
    onToggle: () => props.onToggleMenu?.((props.openMenuId ?? null) === row.id ? null : row.id),
    onClose: () => props.onToggleMenu?.(null),
  });
}

function pauseForm(row: AccountRow, props: AccountsViewProps): ReactNode {
  const close = (): void => props.onOpenPause(null);
  return h(ModalDialog, {
    labelledBy: `acc-pause-heading-${row.id}`,
    title: `Pause ${row.id}`,
    onClose: close,
  },
    h('form', {
      onSubmit: (e: { preventDefault: () => void }) => {
        e.preventDefault();
        const el = document.getElementById(`acc-pause-${row.id}`) as HTMLInputElement | null;
        const value = el?.value ?? '';
        const ms = value === '' ? NaN : new Date(value).getTime();
        if (!Number.isNaN(ms)) props.onPause(row.id, ms, 'manual');
      },
    },
      h(Field, {
        key: 'f',
        id: `acc-pause-${row.id}`,
        label: 'Pause until',
        type: 'datetime-local',
        hint: 'Source: manual. Local time.',
      }),
      h('div', { key: 'acts', className: 'modal-actions' },
        h('button', { key: 'go', type: 'submit', className: btnClass('primary') }, 'Confirm pause'),
        h('button', { key: 'cancel', type: 'button', className: btnClass('secondary'), onClick: close }, 'Cancel'))));
}

function addForm(props: AccountsViewProps): ReactNode {
  const close = (): void => props.onCloseAdd?.();
  return h(ModalDialog, {
    labelledBy: 'acc-add-heading',
    title: 'Add account',
    onClose: close,
  },
    h('form', {
      key: 'addform',
      onSubmit: (e: { preventDefault: () => void }) => {
        e.preventDefault();
        const form = (e as unknown as { currentTarget: HTMLFormElement }).currentTarget;
        const data = new FormData(form);
        const id = String(data.get('acc-id') ?? '').trim();
        const provider = String(data.get('acc-provider') ?? '').trim();
        const signedInNow = data.get('acc-signed-in') === 'on';
        if (id !== '' && provider !== '') props.onAdd({ id, provider, signedInNow });
      },
    },
      h(Field, {
        key: 'f1', id: 'acc-add-id', label: 'Account id (label)',
        placeholder: 'runner account id', autoComplete: 'off', required: true,
      }),
      h(Field, {
        key: 'f2', id: 'acc-add-provider', label: 'Provider',
        placeholder: 'provider id', autoComplete: 'off', required: true,
      }),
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
      h('div', { key: 'acts', className: 'modal-actions' },
        h('button', { key: 'add', type: 'submit', className: btnClass('primary') }, 'Add account'),
        h('button', { key: 'cancel', type: 'button', className: btnClass('secondary'), onClick: close }, 'Cancel'))));
}

export function AccountsView(props: AccountsViewProps): ReactElement {
  if (props.failure) return failurePanel(props.failure, props.onRetry, props.canWrite);
  // onOpenAdd returns void, so `??` used to run onToggleAdd too and close the form it had just opened (WUX-02).
  const openAdd = (): void => { if (props.onOpenAdd) props.onOpenAdd(); else props.onToggleAdd?.(); };
  const body: ReactNode[] = [
    h('p', { key: 'intro', className: 'gp-sub' },
      'The authorised accounts DevWeft records for each provider — sign-in state, pause and quota from the controller. Only the account id and provider are recorded; secrets stay in Keys.'),
  ];
  if (!props.canWrite) {
    body.push(h('p', { key: 'ro', className: 'gp-sub' }, 'Read-only session — account changes need local scope.'));
  }
  if (props.notice) body.push(h('p', { key: 'notice', role: 'status' }, props.notice));
  if (props.stale) {
    body.push(h('p', { key: 'stale', role: 'status', className: 'acc-stale' }, 'Quota is unavailable right now — showing the last known accounts.'));
  }
  const head: ReactNode[] = [
    h(PageHeader, {
      key: 'header',
      id: 'accounts-heading',
      title: 'Accounts',
      primary: props.canWrite
        ? { label: 'Add account', onClick: openAdd, disabled: props.addOpen }
        : null,
    }),
    ...body,
  ];

  const dialogs: ReactNode[] = [];
  if (props.addOpen && props.canWrite) dialogs.push(addForm(props));
  const pauseRow = props.pauseFor ? (props.rows ?? []).find((r) => r.id === props.pauseFor) : null;
  if (pauseRow) dialogs.push(pauseForm(pauseRow, props));

  if (props.rows === null) {
    head.push(
      h('div', { key: 'load', 'aria-hidden': 'true', className: 'setup-skeleton' },
        h('div', { className: 'skeleton skeleton-row' }),
        h('div', { className: 'skeleton skeleton-row' }),
        h('span', { className: 'sr-only', role: 'status' }, 'Loading accounts…')),
    );
    return h('section', { className: 'panel acc-panel', 'aria-labelledby': 'accounts-heading' }, head, dialogs);
  }
  if (props.rows.length === 0) {
    head.push(
      h(EmptyStateView, {
        key: 'empty',
        message: ACCOUNTS_EMPTY_MESSAGE,
        hint: ACCOUNTS_EMPTY_HINT,
      }),
    );
    return h('section', { className: 'panel acc-panel', 'aria-labelledby': 'accounts-heading' }, head, dialogs);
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
      h('td', { 'data-label': 'Actions', className: 'row-actions' }, rowActions(row, props))));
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
  return h('section', { className: 'panel acc-panel', 'aria-labelledby': 'accounts-heading' }, head, dialogs);
}
