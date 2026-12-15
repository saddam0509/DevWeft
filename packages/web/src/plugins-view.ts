// Plugins view markup (M8-03, DW-012/DW-024; ADR-034/019/018): pure
// (decision controls gated by canDecidePlugins — local scope only,
// matching the endpoint; see plugin-scope.ts).
// functions returning React elements WITHOUT JSX syntax — this file
// carries a .ts extension so Node's test runner can import it directly
// (the render test server-renders it; `.tsx` imports fail under
// `node --test` with ERR_UNKNOWN_FILE_EXTENSION). React escapes every
// text child, so all plugin-supplied text stays inert data. The
// container (state, fetches, events) lives in main.tsx; decision logic
// lives in plugins.ts.
import { createElement, type ReactElement, type ReactNode } from 'react';
import type { FailureState } from './failure.ts';
import {
  canDecidePlugin,
  canRevokePlugin,
  confirmationText,
  findingLine,
  pluginRowText,
  requiresAcknowledgement,
  type PluginCommand,
  type PluginDetailView,
  type PluginIntakeView,
} from './plugins.ts';
import { canDecidePlugins } from './plugin-scope.ts';
import { btnClass } from './primitives-view.ts';
import { Pager, type PagerPageSize } from './pager.ts';

export interface PluginsViewProps {
  plugins: PluginIntakeView[] | null;
  failure: FailureState | null;
  scopes: readonly string[];
  details?: Record<string, PluginDetailView>;
  detailFailures?: Record<string, FailureState>;
  confirming?: { id: string; command: PluginCommand } | null;
  acknowledged?: boolean;
  /** True while a decision POST is in flight: Confirm is disabled so    */
  /** rapid repeats cannot fire a second request (M8-03 final review).  */
  sending?: boolean;
  notice?: string | null;
  /** Server-paged list (web-ui-consistency 3.15): the pager shows only
   *  when the filtered total overflows the loaded window. */
  total?: number;
  page?: number;
  pageSize?: PagerPageSize;
  onPageChange?: ((page: number) => void) | undefined;
  onPageSizeChange?: ((size: PagerPageSize) => void) | undefined;
  onRetry?: () => void;
  onSelect?: (id: string) => void;
  onApprove?: (id: string) => void;
  onReject?: (id: string) => void;
  onRevoke?: (id: string) => void;
  onConfirm?: (id: string, command: PluginCommand) => void;
  onCancel?: () => void;
  onAcknowledge?: (value: boolean) => void;
}

const h = createElement;

function failurePanel(failure: FailureState, onRetry?: () => void): ReactElement {
  const heading = failure.kind === 'unreachable' ? 'Controller unreachable' : failure.kind === 'not-admitted' ? 'Not admitted' : failure.kind === 'empty' ? 'Empty' : 'Request failed';
  const children: ReactNode[] = [
    h('h2', { key: 'h' }, heading),
    h('p', { key: 'm' }, failure.message),
  ];
  if (failure.retryable && onRetry) {
    children.push(h('button', { key: 'r', type: 'button', className: btnClass('secondary'), onClick: onRetry }, 'Retry'));
  }
  return h('section', { className: 'panel', role: 'status', 'aria-label': 'Request state' }, children);
}

function pluginDetail(
  detail: PluginDetailView,
  allowed: boolean,
  confirming: { id: string; command: PluginCommand } | null,
  acknowledged: boolean,
  sending: boolean,
  handlers: {
    onApprove?: ((id: string) => void) | undefined;
    onReject?: ((id: string) => void) | undefined;
    onRevoke?: ((id: string) => void) | undefined;
    onConfirm?: ((id: string, command: PluginCommand) => void) | undefined;
    onCancel?: (() => void) | undefined;
    onAcknowledge?: ((value: boolean) => void) | undefined;
  },
): ReactElement {
  const isConfirming = confirming !== null && confirming.id === detail.id;
  const needsAck = isConfirming && confirming.command === 'approve' && requiresAcknowledgement(detail);
  const confirmDisabled = (needsAck && !acknowledged) || sending;
  const children: ReactNode[] = [
    h('p', { key: 'summary' }, `${detail.name} ${detail.version} — port ${detail.port} (${detail.protocol}), ${detail.pluginKind} — risk ${detail.risk}`),
    h('p', { key: 'paths' }, `Read paths: ${detail.readPaths.length > 0 ? detail.readPaths.join(', ') : '(none)'} — write paths: ${detail.writePaths.length > 0 ? detail.writePaths.join(', ') : '(none)'}`),
    h('p', { key: 'origins' }, `Declared origins: ${detail.origins.length > 0 ? detail.origins.join(', ') : '(none)'}`),
  ];
  if (detail.fullNetwork) {
    children.push(h('p', { key: 'warning', className: 'plugin-warning' }, 'Full network access: this plugin declares network origins, but DevWeft cannot restrict network to those origins — the plugin gets full network access.'));
  }
  if (detail.warnings.length > 0) {
    children.push(h('ul', { key: 'warnings', className: 'plugin-warnings' }, detail.warnings.map((w, i) => h('li', { key: i }, w))));
  }
  children.push(h('pre', { key: 'text', className: 'plugin-text' }, detail.text));
  if (detail.findings.length > 0) {
    children.push(h('ul', { key: 'findings', className: 'plugin-findings' }, detail.findings.map((f, i) => h('li', { key: i }, findingLine(f)))));
  }
  if (allowed && !isConfirming && canDecidePlugin(detail)) {
    children.push(h('button', { key: 'approve', type: 'button', className: btnClass('secondary'), onClick: () => handlers.onApprove?.(detail.id) }, `Approve ${detail.id}`));
    children.push(h('button', { key: 'reject', type: 'button', className: btnClass('secondary'), onClick: () => handlers.onReject?.(detail.id) }, `Reject ${detail.id}`));
  }
  if (allowed && !isConfirming && canRevokePlugin(detail)) {
    children.push(h('button', { key: 'revoke', type: 'button', className: btnClass('secondary'), onClick: () => handlers.onRevoke?.(detail.id) }, `Revoke ${detail.id}`));
  }
  if (allowed && isConfirming && confirming !== null) {
    const confirmChildren: ReactNode[] = [
      h('span', { key: 'prompt' }, `${confirmationText(detail, confirming.command)} `),
    ];
    if (needsAck) {
      confirmChildren.push(
        h('label', { key: 'ack' },
          h('input', { type: 'checkbox', autoFocus: true, checked: acknowledged, onChange: (e: { target: { checked: boolean } }) => handlers.onAcknowledge?.(e.target.checked) }),
          ' I acknowledge this plugin gets full network access',
        ),
      );
    }
    const command = confirming.command;
    confirmChildren.push(h('button', { key: 'confirm', type: 'button', className: btnClass('primary'), autoFocus: !needsAck, disabled: confirmDisabled, onClick: () => handlers.onConfirm?.(detail.id, command) }, 'Confirm'));
    confirmChildren.push(h('button', { key: 'cancel', type: 'button', className: btnClass('secondary'), onClick: () => handlers.onCancel?.() }, 'Cancel'));
    children.push(h('span', { key: 'confirm-row' }, confirmChildren));
  }
  return h('div', { className: 'plugin-detail' }, children);
}

export function PluginsView(props: PluginsViewProps): ReactElement {
  const {
    plugins,
    failure,
    scopes,
    details = {},
    detailFailures = {},
    confirming = null,
    acknowledged = false,
    sending = false,
    notice = null,
    total,
    page = 0,
    pageSize = 25,
    onPageChange,
    onPageSizeChange,
    onRetry,
    onSelect,
    onApprove,
    onReject,
    onRevoke,
    onConfirm,
    onCancel,
    onAcknowledge,
  } = props;
  const allowed = canDecidePlugins(scopes);
  if (failure) {
    return h('div', null,
      h('h2', { id: 'plugins-heading' }, 'Plugins'),
      failurePanel(failure, onRetry),
    );
  }
  if (plugins === null) return h('p', { role: 'status' }, 'Loading plugins…');
  const handlers = { onApprove, onReject, onRevoke, onConfirm, onCancel, onAcknowledge };
  const body: ReactNode[] = [];
  if (notice) body.push(h('p', { key: 'notice', role: 'status' }, notice));
  if (!allowed) body.push(h('p', { key: 'scope-note' }, 'Your session cannot decide plugins (needs local scope). Items are shown for review only.'));
  if (plugins.length === 0 && (total ?? 0) === 0) {
    body.push(h('div', { key: 'empty', className: 'gb-empty', role: 'status' },
      h('p', null, 'No plugin intakes recorded.'),
      h('p', { className: 'ov-muted' }, 'A plugin appears here when it is submitted for intake; it runs only after you approve it.')));
  } else {
    body.push(h('ul', { key: 'list', className: 'tasks' }, plugins.map((p) => {
      const detail = details[p.id];
      const detailFailure = detailFailures[p.id];
      const rowChildren: ReactNode[] = [
        h('span', { key: 'row' }, pluginRowText(p)),
        ' ',
        h('button', { key: 'details', type: 'button', className: btnClass('secondary'), onClick: () => onSelect?.(p.id), 'aria-label': `Details for ${p.id}` }, 'Details'),
      ];
      if (detailFailure) {
        const failureChildren: ReactNode[] = [h('span', { key: 'msg', role: 'status' }, ` ${detailFailure.message}`)];
        if (detailFailure.retryable && onRetry) {
          failureChildren.push(h('button', { key: 'retry', type: 'button', className: btnClass('secondary'), onClick: onRetry }, 'Retry'));
        }
        rowChildren.push(h('span', { key: 'detail-failure' }, failureChildren));
      }
      if (detail) {
        rowChildren.push(pluginDetail(detail, allowed, confirming, acknowledged, sending, handlers));
      }
      return h('li', { key: p.id }, rowChildren);
    })));
    if (total !== undefined && total > plugins.length && onPageChange && onPageSizeChange) {
      body.push(h(Pager, {
        key: 'pager',
        total,
        page,
        pageSize,
        onPageChange,
        onPageSizeChange,
        busy: sending,
      }));
    }
  }
  return h('section', { className: 'panel', 'aria-labelledby': 'plugins-heading' },
    h('h2', { id: 'plugins-heading', className: 'page-title' }, 'Plugins'),
    body,
  );
}
