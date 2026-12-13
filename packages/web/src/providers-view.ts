// Providers hub markup (M10-03, DW-003/DW-006; ADR-041): pure JSX-free
// presentation over discovery + reviewed overlay. Props-driven like
// `plugins-view.ts` so `node --test` server-renders every state; the
// container (`providers-hub.tsx`) owns fetches and the per-row test.
import { createElement, type ReactElement, type ReactNode } from 'react';
import type { FailureState } from './failure.ts';
import { PROVIDERS_EMPTY_HINT, PROVIDERS_EMPTY_MESSAGE, PROVIDER_QUOTA_UNKNOWN_LABEL, healthLabel, type ProviderRow } from './providers-model.ts';
import { failureHeading, testOutcome, type ConnectionTestResult } from './setup-model.ts';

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
}

const h = createElement;

function failurePanel(failure: FailureState, onRetry: () => void): ReactElement {
  const children: ReactNode[] = [
    h('h2', { key: 'h' }, failureHeading(failure)),
    h('p', { key: 'm' }, failure.message),
  ];
  if (failure.retryable) {
    children.push(h('button', { key: 'r', type: 'button', onClick: onRetry }, 'Retry'));
  }
  return h('section', { className: 'panel', role: 'status', 'aria-label': 'Request state' }, children);
}

function rowCard(row: ProviderRow, props: ProvidersHubViewProps): ReactElement {
  const result = props.testResults[row.id];
  const failure = props.testFailures[row.id];
  const children: ReactNode[] = [
    h('p', { key: 'title', className: 'setup-card-title' }, row.name),
    h(
      'p',
      { key: 'meta', className: 'setup-card-meta' },
      `${row.kind === 'gateway' ? 'Gateway' : 'Local server'}${row.url ? ` — ${row.url}` : ''}`,
    ),
    h(
      'p',
      { key: 'badges', className: 'providers-badges' },
      h(
        'span',
        { className: `state-chip ${row.needsKey ? 'state-review' : row.reachable ? 'state-done' : 'state-failed'}` },
        h('span', { 'aria-hidden': 'true' }, row.needsKey ? '⚠' : row.reachable ? '✓' : '✕'),
        ` ${healthLabel(row)}`,
      ),
      row.reviewed
        ? h('span', { className: 'state-chip state-running', key: 'reviewed' }, `✓ Reviewed overlay (${row.overlayAccess.join(', ')})`)
        : null,
    ),
  ];
  if (row.models.length > 0) {
    children.push(h('p', { key: 'models', className: 'setup-card-meta' }, `Models: ${row.models.join(', ')}`));
  }
  // R-H01 / OP-8: no quota percent exists on this contract — say so
  // plainly instead of implying a health figure.
  children.push(
    h('p', { key: 'quota', className: 'setup-card-meta provider-quota-note' }, PROVIDER_QUOTA_UNKNOWN_LABEL),
  );
  if (props.canWrite) {
    children.push(
      h(
        'button',
        {
          key: 'test',
          type: 'button',
          disabled: props.testingId === row.id,
          onClick: () => props.onTest(row.id),
          'aria-label': props.testingId === row.id ? `Testing ${row.name}…` : `Test ${row.name}`,
        },
        props.testingId === row.id ? 'Testing…' : `Test ${row.name}`,
      ),
    );
  } else {
    children.push(h('span', { key: 'readonly', className: 'note' }, 'Read-only session — testing needs local scope.'));
  }
  if (result) {
    const o = testOutcome(result);
    children.push(h('p', { key: 'outcome', role: 'status', className: `setup-test-outcome setup-test-${o.kind}` }, `${o.label}: ${o.detail}`));
  }
  if (failure) {
    children.push(h('p', { key: 'tfail', role: 'status' }, failure.message));
  }
  return h('li', { className: 'setup-card providers-row' }, children);
}

/** The providers hub view: cards + Vault link + explicit states. */
export function ProvidersHubView(props: ProvidersHubViewProps): ReactElement {
  if (props.failure) return failurePanel(props.failure, props.onRetry);
  const head: ReactNode[] = [
    h('h2', { key: 't', className: 'page-title' }, 'Providers'),
    h(
      'p',
      { key: 'intro' },
      'Gateways and local servers detected on this machine, plus reviewed overlay entries. A test makes one minimal call to that provider only.',
    ),
    h('button', { key: 'vault', type: 'button', onClick: props.onOpenVault }, 'Open the Vault'),
  ];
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
    head.push(
      h(
        'div',
        { key: 'empty', className: 'empty-state', role: 'status' },
        h('p', null, PROVIDERS_EMPTY_MESSAGE),
        h('p', { className: 'empty-hint' }, h('code', null, PROVIDERS_EMPTY_HINT)),
        h('p', { className: 'empty-hint' }, h('code', null, 'devweft serve')),
      ),
    );
    return h('section', { className: 'panel providers-hub', 'aria-labelledby': 'providers-heading' }, head);
  }
  head.push(h('ul', { key: 'rows', className: 'setup-cards providers-list' }, props.rows.map((r) => rowCard(r, props))));
  return h('section', { className: 'panel providers-hub', 'aria-labelledby': 'providers-heading' }, head);
}
