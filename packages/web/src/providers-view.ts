// Providers hub markup (M10-03, DW-003/DW-006; ADR-041): pure JSX-free
// presentation over discovery + reviewed overlay. Props-driven like
// `plugins-view.ts` so `node --test` server-renders every state; the
// container (`providers-hub.tsx`) owns fetches and the per-row test.
import { createElement, type ReactElement, type ReactNode } from 'react';
import type { FailureState } from './failure.ts';
import { PROVIDERS_EMPTY_HINT, PROVIDERS_EMPTY_MESSAGE, PROVIDER_QUOTA_UNKNOWN_LABEL, healthLabel, type ProviderRow } from './providers-model.ts';
import { failureHeading, testOutcome, type ConnectionTestResult } from './setup-model.ts';
import { RowMenu, EmptyStateView, btnClass } from './primitives-view.ts';
import { StatusBadge } from './state-chip.ts';

export interface ProvidersHubViewProps {
  rows: ProviderRow[] | null;
  failure: FailureState | null;
  /** Discovery failure shown separately when overlay alone loaded (partial). */
  canWrite: boolean;
  testResults: Record<string, ConnectionTestResult>;
  testFailures: Record<string, FailureState>;
  testingId: string | null;
  notice: string | null;
  onRetry: () => void;
  onTest: (id: string) => void;
  onOpenVault: () => void;
  /** Per-row kebab open state (container-owned, one open at a time). */
  openMenuId?: string | null;
  onToggleMenu?: (id: string | null) => void;
}

const h = createElement;

function failurePanel(failure: FailureState, onRetry: () => void): ReactElement {
  const children: ReactNode[] = [
    h('h2', { key: 'h' }, failureHeading(failure)),
    h('p', { key: 'm' }, failure.message),
  ];
  if (failure.retryable) {
    children.push(h('button', { key: 'r', type: 'button', className: btnClass('secondary'), onClick: onRetry }, 'Retry'));
  }
  return h('section', { className: 'panel', role: 'status', 'aria-label': 'Request state' }, children);
}

function row(row: ProviderRow, props: ProvidersHubViewProps): ReactElement[] {
  const result = props.testResults[row.id];
  const failure = props.testFailures[row.id];
  const testing = props.testingId === row.id;
  const out = [h(
    'tr',
    { key: row.id },
    h('td', { className: 'gp-ellipsis' },
      h('span', { className: 'ov-strong' }, row.name),
      // Additive overlay badge: muted, never a health claim.
      row.reviewed ? h('span', { className: 'gp-muted' }, ` · Reviewed overlay (${row.overlayAccess.join(', ')})`) : null),
    h('td', null, row.kind === 'gateway' ? 'Gateway' : 'Local server'),
    h('td', { className: 'gp-ellipsis gp-mono', title: row.url ?? undefined }, row.url ?? h('span', { className: 'gp-muted' }, '—')),
    h('td', { title: row.models.length > 0 ? `Models: ${row.models.join(', ')}` : undefined },
      // One status style across pages: the shared badge, not text glyphs (WUX-20).
      h(StatusBadge, { state: row.needsKey ? 'blocked' : row.reachable ? 'done' : 'failed', label: healthLabel(row) })),
    // R-H01 / OP-8: no quota figure exists on this contract — say so plainly.
    h('td', { className: 'gp-muted', 'aria-label': PROVIDER_QUOTA_UNKNOWN_LABEL }, 'unknown'),
    h('td', { className: 'row-actions' }, props.canWrite
      ? h(RowMenu, {
          label: `More actions for ${row.name}`,
          open: (props.openMenuId ?? null) === row.id,
          disabled: testing,
          items: [{ label: testing ? 'Testing…' : `Test ${row.name}`, onSelect: () => props.onTest(row.id) }],
          onToggle: () => props.onToggleMenu?.((props.openMenuId ?? null) === row.id ? null : row.id),
          onClose: () => props.onToggleMenu?.(null),
        })
      : h('button', { type: 'button', className: btnClass('secondary'), disabled: true, title: 'Needs local scope.', 'aria-label': `Test ${row.name} — needs local scope` }, 'Test')),
  )];
  if (result || failure) {
    const o = result ? testOutcome(result) : null;
    out.push(h('tr', { key: `${row.id}-outcome`, className: 'gp-confirm' }, h('td', { colSpan: 6 },
      o ? h('p', { role: 'status', className: `setup-test-outcome setup-test-${o.kind}` }, `${row.name} — ${o.label}: ${o.detail}`) : null,
      failure ? h('p', { role: 'status' }, failure.message) : null)));
  }
  return out;
}

/** The providers hub view: guide table + Manage keys link + explicit states. */
export function ProvidersHubView(props: ProvidersHubViewProps): ReactElement {
  if (props.failure) return failurePanel(props.failure, props.onRetry);
  const head: ReactNode[] = [
    h('h2', { key: 't', id: 'providers-heading', className: 'page-title' }, 'Providers'),
    h(
      'p',
      { key: 'intro', className: 'gp-sub' },
      'Gateways and local servers detected on this machine, plus reviewed overlay entries. A test makes one minimal call to that provider only. ',
      h('button', { type: 'button', className: btnClass('secondary'), onClick: props.onOpenVault }, 'Manage keys'),
    ),
  ];
  if (!props.canWrite) {
    head.push(h('p', { key: 'readonly', className: 'gp-sub' }, 'Read-only session — testing needs local scope.'));
  }
  if (props.notice) {
    head.push(h('p', { key: 'notice', role: 'status' }, props.notice));
  }
  if (props.rows === null) {
    head.push(
      h(
        'div',
        { key: 'load', 'aria-hidden': 'true', className: 'setup-skeleton' },
        h('div', { className: 'skeleton skeleton-row' }),
        h('div', { className: 'skeleton skeleton-row' }),
        h('span', { className: 'sr-only', role: 'status' }, 'Loading providers…'),
      ),
    );
    return h('section', { className: 'panel providers-hub', 'aria-labelledby': 'providers-heading' }, head);
  }
  if (props.rows.length === 0) {
    head.push(h(EmptyStateView, {
      key: 'empty',
      message: PROVIDERS_EMPTY_MESSAGE,
      hint: PROVIDERS_EMPTY_HINT,
    }));
    return h('section', { className: 'panel providers-hub', 'aria-labelledby': 'providers-heading' }, head);
  }
  head.push(h('div', { key: 'rows', className: 'gp-wrap', role: 'region', 'aria-label': 'Provider connections table', tabIndex: 0 }, h('table', { className: 'gp-table gp-providers' },
    h('thead', null, h('tr', null,
      h('th', null, 'Provider'),
      h('th', null, 'Kind'),
      h('th', null, 'Endpoint'),
      h('th', null, 'Status'),
      h('th', null, 'Quota'),
      h('th', { className: 'gp-col-test' }, h('span', { className: 'sr-only' }, 'Actions')),
    )),
    h('tbody', null, props.rows.flatMap((r) => row(r, props))),
  )));
  return h('section', { className: 'panel providers-hub', 'aria-labelledby': 'providers-heading' }, head);
}

/** One coding CLI from `GET /v1/agents/clis`, joined with its registered worker record (WUX-11). */
export interface CliConnectionRow {
  id: string;
  label: string;
  binary: string;
  installed: boolean;
  version: string | null;
  paid: boolean;
  models: number;
  /** Registered worker state: enabled, disabled, or not registered on this controller. */
  worker: 'enabled' | 'disabled' | 'none';
}

const WORKER_BADGE: Record<CliConnectionRow['worker'], [string, string]> = {
  enabled: ['done', 'Worker enabled'],
  disabled: ['cancelled', 'Worker disabled'],
  none: ['cancelled', 'Not a worker'],
};

/** Coding CLIs on this machine: they sign in themselves, so there is nothing to connect, only to see and use. */
export function CliConnectionsView({ rows, onOpenAgents }: { rows: CliConnectionRow[] | null; onOpenAgents: () => void }): ReactElement {
  const head: ReactNode[] = [
    h('h3', { key: 'h', id: 'clis-heading' }, 'Coding CLIs on this machine'),
    h('p', { key: 'sub', className: 'gp-sub' },
      'Each CLI signs in on its own. Installed ones become workers automatically; enable, disable or add a custom CLI on ',
      h('a', { href: '#/agents', onClick: (e: { preventDefault: () => void }) => { e.preventDefault(); onOpenAgents(); } }, 'Agents'), '.'),
  ];
  if (rows === null) {
    head.push(h('div', { key: 'load', 'aria-hidden': 'true', className: 'setup-skeleton' }, h('div', { className: 'skeleton skeleton-row' }),
      h('span', { className: 'sr-only', role: 'status' }, 'Loading CLIs…')));
  } else if (rows.length === 0) {
    head.push(h(EmptyStateView, { key: 'empty', message: 'No coding CLIs found.', hint: 'Install OpenCode for free models, then reload.' }));
  } else {
    head.push(h('div', { key: 'rows', className: 'gp-wrap', role: 'region', 'aria-label': 'Coding CLIs table', tabIndex: 0 }, h('table', { className: 'gp-table gp-clis' },
      h('thead', null, h('tr', null, h('th', null, 'CLI'), h('th', null, 'Installed'), h('th', null, 'Cost'), h('th', null, 'Models'), h('th', null, 'Worker'))),
      h('tbody', null, rows.map((r) => {
        const [state, label] = WORKER_BADGE[r.worker];
        return h('tr', { key: r.id },
          h('td', { className: 'gp-ellipsis' }, h('span', { className: 'ov-strong' }, r.label), h('span', { className: 'gp-muted gp-mono' }, ` ${r.binary}`)),
          h('td', null, r.installed
            ? h(StatusBadge, { state: 'done', label: r.version !== null ? `v${r.version.replace(/^v/, '')}` : 'Installed' })
            : h(StatusBadge, { state: 'cancelled', label: 'Not installed' })),
          h('td', null, r.paid ? 'Your subscription' : 'Free'),
          h('td', null, r.models > 0 ? String(r.models) : h('span', { className: 'gp-muted' }, '—')),
          h('td', null, r.installed ? h(StatusBadge, { state, label }) : h('span', { className: 'gp-muted' }, '—')));
      })),
    )));
  }
  return h('section', { className: 'panel clis-connections', 'aria-labelledby': 'clis-heading' }, head);
}
