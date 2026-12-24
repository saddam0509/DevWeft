// Skill registry view markup (R-N04, DW-012; ADR-024/017): pure
// functions returning React elements WITHOUT JSX syntax — this file
// carries a `.ts` extension so Node's test runner can import it
// directly. Row actions are offered only when the entry's state allows
// them AND the session scope allows decides (plugin-scope helper, same
// gate as plugins-view); each command confirms inline with the model's
// confirmation text before one send. The container (state, fetches,
// single-flight send) lives in main.tsx; the command matrix lives in
// skill-registry.ts. React escapes every text child.
import { createElement, type ReactElement, type ReactNode } from 'react';
import type { FailureState } from './failure.ts';
import { canDecidePlugins } from './plugin-scope.ts';
import {
  canActivateEntry,
  canRevokeEntry,
  canRollbackEntry,
  confirmationText,
  registryRowText,
  rollbackCandidates,
  type RegistryCommand,
  type RegistryEntryView,
  type RegistryIntakeView,
  type SkillPathView,
} from './skill-registry.ts';
import { absoluteTime, relativeTime } from './time.ts';
import { btnClass, EmptyStateView } from './primitives-view.ts';
import { Sparkles } from 'lucide-react';
import { Pager, type PagerPageSize } from './pager.ts';

const h = createElement;

export interface RegistryConfirm {
  /** Registry row key: name@digest (for path confirms, name + agent). */
  rowKey: string;
  command: RegistryCommand;
  /** Entry the command targets (for promote flavours: the intake row). */
  entry: RegistryEntryView;
  intakeId?: string | undefined;
  toDigest?: string | undefined;
  agentId?: string | undefined;
  platform?: string | undefined;
}

export interface SkillRegistryViewProps {
  entries: RegistryEntryView[] | null;
  paths: SkillPathView[] | null;
  intakes?: readonly RegistryIntakeView[];
  failure: FailureState | null;
  scopes: readonly string[];
  confirming: RegistryConfirm | null;
  notice?: string | null;
  /** True while one command POST is in flight: Confirm disables. */
  sending?: boolean;
  /** Server-paged lists (web-ui-consistency 3.15): pagers show only
   *  when a filtered total overflows the loaded window. */
  entriesTotal?: number;
  entriesPage?: number;
  entriesPageSize?: PagerPageSize;
  onEntriesPageChange?: ((page: number) => void) | undefined;
  onEntriesPageSizeChange?: ((size: PagerPageSize) => void) | undefined;
  pathsTotal?: number;
  pathsPage?: number;
  pathsPageSize?: PagerPageSize;
  onPathsPageChange?: ((page: number) => void) | undefined;
  onPathsPageSizeChange?: ((size: PagerPageSize) => void) | undefined;
  onRetry?: (() => void) | undefined;
  onCommand?: ((confirm: RegistryConfirm) => void) | undefined;
  onConfirm?: ((confirm: RegistryConfirm) => void) | undefined;
  onCancel?: (() => void) | undefined;
  onMarkPathVerified?: ((path: SkillPathView) => void) | undefined;
}

function failurePanel(failure: FailureState, onRetry?: (() => void) | undefined): ReactElement {
  const heading =
    failure.kind === 'unreachable' ? 'Controller unreachable'
    : failure.kind === 'not-admitted' ? 'Not admitted'
    : failure.kind === 'empty' ? 'Empty'
    : 'Request failed';
  const children: ReactNode[] = [
    h('h2', { key: 'h' }, heading),
    h('p', { key: 'm' }, failure.message),
  ];
  if (failure.retryable && onRetry) {
    children.push(h('button', { key: 'r', type: 'button', className: btnClass('secondary'), onClick: onRetry }, 'Retry'));
  }
  return h('section', { className: 'panel', role: 'status', 'aria-label': 'Request state' }, children);
}

function stateLabel(entry: RegistryEntryView): string {
  if (entry.status === 'revoked') return 'revoked';
  return entry.active ? 'active' : 'inactive';
}

function confirmRow(
  confirm: RegistryConfirm,
  sending: boolean,
  onConfirm?: (confirm: RegistryConfirm) => void,
  onCancel?: () => void,
): ReactElement {
  const text = confirmationText(confirm.entry, confirm.command, {
    intakeId: confirm.intakeId,
    toDigest: confirm.toDigest,
    agentId: confirm.agentId,
    platform: confirm.platform,
  });
  return h('span', { className: 'kn-confirm' },
    h('span', { className: 'kn-confirm-text' }, `${text} `),
    h('button', { type: 'button', className: btnClass('primary'), disabled: sending, onClick: () => onConfirm?.(confirm) }, 'Confirm'),
    h('button', { type: 'button', className: btnClass('secondary'), onClick: () => onCancel?.() }, 'Cancel'),
  );
}

function commandButtons(
  entry: RegistryEntryView,
  all: readonly RegistryEntryView[],
  allowed: boolean,
  confirming: RegistryConfirm | null,
  sending: boolean,
  onCommand?: (confirm: RegistryConfirm) => void,
  onConfirm?: (confirm: RegistryConfirm) => void,
  onCancel?: () => void,
): ReactNode {
  const rowKey = `${entry.name}@${entry.digest}`;
  if (!allowed) return null;
  if (confirming !== null && confirming.rowKey === rowKey) {
    return confirmRow(confirming, sending, onConfirm, onCancel);
  }
  const buttons: ReactNode[] = [];
  const add = (key: string, label: string, command: RegistryCommand, extra: Partial<RegistryConfirm> = {}): void => {
    buttons.push(h('button', {
      key,
      type: 'button',
      className: btnClass('secondary'),
      disabled: sending,
      onClick: () => onCommand?.({ rowKey, command, entry, ...extra }),
    }, label));
  };
  add('verify', 'Verify', 'verify');
  if (canRevokeEntry(entry)) add('revoke', 'Revoke', 'revoke');
  if (canActivateEntry(entry)) add('activate', 'Activate', 'activate');
  const candidates = rollbackCandidates(entry, all);
  if (canRollbackEntry(entry, all)) {
    for (const cand of candidates) {
      add(`rollback-${cand.digest}`, `Roll back to ${cand.digest.slice(0, 8)}`, 'rollback', { toDigest: cand.digest });
    }
  }
  return h('span', { className: 'kn-actions' }, buttons);
}

export function SkillRegistrySection(props: SkillRegistryViewProps): ReactElement {
  const {
    entries,
    paths,
    intakes = [],
    failure,
    scopes,
    confirming,
    notice = null,
    sending = false,
    entriesTotal,
    entriesPage = 0,
    entriesPageSize = 25,
    onEntriesPageChange,
    onEntriesPageSizeChange,
    pathsTotal,
    pathsPage = 0,
    pathsPageSize = 25,
    onPathsPageChange,
    onPathsPageSizeChange,
    onRetry,
    onCommand,
    onConfirm,
    onCancel,
    onMarkPathVerified,
  } = props;
  const allowed = canDecidePlugins(scopes);

  if (failure) {
    return h('div', null,
      h('h3', { id: 'skill-registry-heading', className: 'kn-subhead' }, 'Skill registry'),
      failurePanel(failure, onRetry),
    );
  }
  if (entries === null) {
    return h('section', { className: 'kn-registry', role: 'status', 'aria-labelledby': 'skill-registry-heading' },
      h('h3', { id: 'skill-registry-heading', className: 'kn-subhead' }, 'Skill registry'),
      h('p', null, 'Loading skill registry…'),
    );
  }

  const body: ReactNode[] = [];
  if (notice) body.push(h('p', { key: 'notice', role: 'status' }, notice));
  if (!allowed) {
    body.push(h('p', { key: 'scope-note' }, 'Your session cannot change the registry (needs local scope). Entries are shown for review only.'));
  }

  if (entries.length === 0 && (entriesTotal ?? 0) === 0) {
    body.push(h(EmptyStateView, { key: 'empty', icon: Sparkles, message: 'No skills in the registry yet.',
      body: 'An approved intake promotes into the registry and is pinned by digest.' }));
  } else {
    body.push(h('table', { key: 'registry', className: 'kn-table' },
      h('thead', null, h('tr', null,
        h('th', { scope: 'col' }, 'Skill'),
        h('th', { scope: 'col' }, 'State'),
        h('th', { scope: 'col' }, 'Source · licence'),
        h('th', { scope: 'col' }, 'Approved'),
        h('th', { scope: 'col' }, 'Actions'),
      )),
      h('tbody', null, entries.map((entry) => {
        const rowKey = `${entry.name}@${entry.digest}`;
        const approved = entry.approvedAt > 0
          ? `${entry.approver} · ${relativeTime(entry.approvedAt)}`
          : '—';
        return h('tr', { key: rowKey, 'data-row-text': registryRowText(entry) },
          h('td', { className: 'kn-cell-name', title: entry.pinnedPath }, `${entry.name}@${entry.digest.slice(0, 12)}`),
          h('td', null,
            h('span', { className: entry.status === 'revoked' ? 'kn-tag kn-tag-revoked' : entry.active ? 'kn-tag kn-tag-active' : 'kn-tag' }, stateLabel(entry))),
          h('td', null, `${entry.origin ?? 'unknown'} · ${entry.licence ?? 'unknown'}`),
          h('td', { title: absoluteTime(entry.approvedAt) || undefined }, approved),
          h('td', null, commandButtons(entry, entries, allowed, confirming, sending, onCommand, onConfirm, onCancel)),
        );
      })),
    ));
    if (entriesTotal !== undefined && entriesTotal > entries.length && onEntriesPageChange && onEntriesPageSizeChange) {
      body.push(h(Pager, {
        key: 'entries-pager',
        total: entriesTotal,
        page: entriesPage,
        pageSize: entriesPageSize,
        onPageChange: onEntriesPageChange,
        onPageSizeChange: onEntriesPageSizeChange,
        busy: sending,
      }));
    }
  }

  // Promote flavours ride on intake rows (approve/promote binds there).
  const promotable = intakes.filter((i) => i.status === 'approved' || i.status === 'inspected' || i.status === 'review');
  if (promotable.length > 0 && allowed) {
    body.push(h('h3', { key: 'promote-h', className: 'kn-subhead' }, 'Promote an intake'));
    body.push(h('ul', { key: 'promote', className: 'kn-promote' }, promotable.map((intake) => {
      const rowKey = `intake:${intake.id}`;
      const synth: RegistryEntryView = {
        name: intake.sourceName,
        digest: intake.treeDigest ?? '',
        origin: null,
        licence: intake.licence,
        status: intake.status,
        active: false,
        approver: '',
        approvedAt: 0,
        intakeId: intake.id,
        pinnedPath: '',
        createdAt: 0,
        updatedAt: 0,
      };
      if (confirming !== null && confirming.rowKey === rowKey) {
        return h('li', { key: intake.id },
          h('span', null, `${intake.sourceName} (${intake.licence ?? 'unknown licence'}) `),
          confirmRow(confirming, sending, onConfirm, onCancel));
      }
      const command = intake.status === 'approved' ? 'promote' : 'approve-promote';
      return h('li', { key: intake.id },
        h('span', null, `${intake.sourceName} (${intake.licence ?? 'unknown licence'}) `),
        h('span', { className: 'kn-actions' },
          h('button', {
            type: 'button',
            className: btnClass('secondary'),
            disabled: sending,
            onClick: () => onCommand?.({ rowKey, command, entry: synth, intakeId: intake.id }),
          }, command === 'promote' ? `Promote ${intake.id}` : `Approve + promote ${intake.id}`)));
    })));
  }

  body.push(h('h3', { key: 'paths-h', className: 'kn-subhead' }, 'Skill paths'));
  if (paths === null) {
    body.push(h('p', { key: 'paths-loading', role: 'status' }, 'Loading skill paths…'));
  } else if (paths.length === 0 && (pathsTotal ?? 0) === 0) {
    body.push(h('p', { key: 'paths-empty', className: 'ov-muted' }, 'No agent skill paths reported yet.'));
  } else {
    body.push(h('table', { key: 'paths', className: 'kn-table' },
      h('thead', null, h('tr', null,
        h('th', { scope: 'col' }, 'Agent'),
        h('th', { scope: 'col' }, 'Platform'),
        h('th', { scope: 'col' }, 'Path'),
        h('th', { scope: 'col' }, 'Verified'),
        h('th', { scope: 'col' }, 'Actions'),
      )),
      h('tbody', null, paths.map((p) => {
        const rowKey = `path:${p.agentId}/${p.platform}`;
        return h('tr', { key: rowKey },
          h('td', null, p.agentId),
          h('td', null, p.platform),
          h('td', { className: 'kn-cell-path' }, p.path),
          h('td', null,
            h('span', { className: p.verified ? 'kn-tag kn-tag-verified' : 'kn-tag' }, p.verified ? 'verified' : 'not verified')),
          h('td', null, allowed && !p.verified
            ? confirming !== null && confirming.rowKey === rowKey
              ? confirmRow(confirming, sending, onConfirm, onCancel)
              : h('button', {
                  type: 'button',
                  className: btnClass('secondary'),
                  disabled: sending,
                  onClick: () => onMarkPathVerified?.(p),
                }, 'Mark verified')
            : null),
        );
      })),
    ));
    if (pathsTotal !== undefined && pathsTotal > paths.length && onPathsPageChange && onPathsPageSizeChange) {
      body.push(h(Pager, {
        key: 'paths-pager',
        total: pathsTotal,
        page: pathsPage,
        pageSize: pathsPageSize,
        onPageChange: onPathsPageChange,
        onPageSizeChange: onPathsPageSizeChange,
        busy: sending,
      }));
    }
  }

  return h('section', { className: 'kn-registry', 'aria-labelledby': 'skill-registry-heading' },
    h('h3', { id: 'skill-registry-heading', className: 'kn-subhead' }, 'Skill registry'),
    body,
  );
}
