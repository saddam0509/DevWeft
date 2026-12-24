// Free router page markup (task 7.2): props-driven presentation over
// `routerRows`. No fetch, no hooks — the container owns data and callbacks.
// Server-rendered with `createElement as h` like `CliConnectionsView`.
import { createElement, type ReactElement, type ReactNode } from 'react';
import { btnClass, EmptyStateView, CodeBlock, SegmentedControl } from './primitives-view.ts';
import { StatusBadge } from './state-chip.ts';
import type { RouterSourceRow } from './router-model.ts';

const h = createElement;

/** Map view-model tone to StatusBadge tone (ok→done, warn→blocked, bad→failed, muted→cancelled). */
const TONE_OF: Record<RouterSourceRow['statusTone'], 'done' | 'blocked' | 'failed' | 'cancelled'> = {
  ok: 'done',
  warn: 'blocked',
  bad: 'failed',
  muted: 'cancelled',
};

export interface RouterPageProps {
  rows: RouterSourceRow[] | null;
  error: string | null;
  mode: 'auto' | 'manual';
  endpoint: { baseUrl: string; tokenMasked: string; snippets: Array<{ id: string; label: string; code: string }> } | null;
  routerOff: string | null;
  snapshotDate: string;
  onMode: (mode: 'auto' | 'manual') => void;
  onAction: (id: string, action: NonNullable<RouterSourceRow['action']>) => void;
  onToggle: (id: string, enabled: boolean) => void;
  onMove: (id: string, delta: -1 | 1) => void;
  onCopyToken: () => void;
  onRetry: () => void;
}

function badgeTone(tone: RouterSourceRow['statusTone']): 'done' | 'blocked' | 'failed' | 'cancelled' {
  return TONE_OF[tone];
}

/** One ordered source row. */
function sourceRow(row: RouterSourceRow, index: number, total: number, props: RouterPageProps): ReactElement {
  const manual = props.mode === 'manual';
  const isOff = row.statusLabel === 'Off';
  const primaryActions = new Set(['connect', 'consent', 'enable']);
  const actionVariant = row.action ? (primaryActions.has(row.action) ? 'primary' : 'secondary') : 'secondary';

  const head = h('div', { className: 'fr-source-head' },
    h('strong', { className: 'fr-source-label' }, row.label),
    h('span', { className: 'fr-source-tier' }, row.tierLabel),
    h(StatusBadge, { state: badgeTone(row.statusTone), label: row.statusLabel }),
  );

  // 'enable' is the switch's job; a second button would say the same thing.
  const actionButton = row.action && row.action !== 'enable'
    ? h('button', {
        type: 'button',
        className: btnClass(actionVariant),
        onClick: () => props.onAction(row.id, row.action as NonNullable<RouterSourceRow['action']>),
      }, row.actionLabel)
    : null;

  const toggle = h('input', {
    type: 'checkbox',
    role: 'switch',
    'aria-label': `Use ${row.label}`,
    checked: !isOff,
    onChange: (e: { target: { checked: boolean } }) => props.onToggle(row.id, e.target.checked),
  });

  const moves: ReactNode[] = manual
    ? [
        h('button', {
          key: 'up',
          type: 'button',
          className: btnClass('ghost'),
          disabled: index === 0,
          'aria-label': `Move ${row.label} up`,
          onClick: () => props.onMove(row.id, -1),
        }, 'Move up'),
        h('button', {
          key: 'down',
          type: 'button',
          className: btnClass('ghost'),
          disabled: index === total - 1,
          'aria-label': `Move ${row.label} down`,
          onClick: () => props.onMove(row.id, 1),
        }, 'Move down'),
      ]
    : [];

  const progress = row.usageShare !== null
    ? h('progress', {
        className: 'fr-source-progress',
        max: 1,
        value: row.usageShare,
        'aria-label': `${row.label} usage today`,
      })
    : null;

  const usageLine = h('div', { className: 'fr-source-usage' },
    h('span', { className: 'fr-source-usage-text' }, row.usageText),
    progress,
  );

  const limits = h('p', { className: 'fr-source-limits' },
    row.limitsNote ? h('span', { className: 'fr-source-limits-note' }, row.limitsNote) : null,
    row.limitsNote && row.verifiedText ? h('span', { className: 'fr-source-sep' }, ' · ') : null,
    row.verifiedText ? h('span', { className: 'fr-source-verified' }, row.verifiedText) : null,
  );

  const warning = row.warning
    ? h('p', { className: 'fr-warning', role: 'note' }, row.warning)
    : null;

  const reasons = row.statusLabel === 'Needs your OK' && row.consentReasons.length > 0
    ? h('ul', { className: 'fr-reasons' },
        row.consentReasons.map((r, i) => h('li', { key: i }, r)))
    : null;

  const links = row.links.length > 0
    ? h('div', { className: 'fr-links' },
        row.links.map((l, i) => h('a', {
          key: i,
          href: l.href,
          target: '_blank',
          rel: 'noopener noreferrer',
          className: 'fr-link',
        }, l.label)))
    : null;

  return h('li', { key: row.id, className: 'fr-source', role: 'listitem' },
    h('div', { className: 'fr-source-top' },
      head,
      h('div', { className: 'fr-source-controls' }, actionButton, ...moves, h('label', { className: 'fr-switch' }, toggle, h('span', { 'aria-hidden': 'true' }, isOff ? 'Off' : 'On')))),
    h('div', { className: 'fr-source-details' }, usageLine, limits, warning, reasons, links));
}

export function RouterPage(props: RouterPageProps): ReactElement {
  const head: ReactNode[] = [
    h('h3', { key: 'h', id: 'fr-heading' }, 'Free router'),
    h('p', { key: 'sub', className: 'fr-sub' },
      'One local address for OpenCode, OpenDesign and any OpenAI-compatible tool. DevWeft tries your free sources in order and moves on when one is busy.'),
  ];

  if (props.error) {
    head.push(h(EmptyStateView, {
      key: 'error',
      message: 'Could not load free router sources.',
      body: props.error,
      actionLabel: 'Retry',
      onAction: props.onRetry,
    }));
    return h('section', { className: 'panel', 'aria-labelledby': 'fr-heading' }, head);
  }

  if (props.rows === null) {
    head.push(h('div', { key: 'load', className: 'fr-skeleton', 'aria-hidden': 'true' },
      h('div', { className: 'fr-skeleton-line' }),
      h('div', { className: 'fr-skeleton-line' }),
      h('span', { className: 'sr-only', role: 'status' }, 'Loading free router…')));
    return h('section', { className: 'panel', 'aria-labelledby': 'fr-heading' }, head);
  }

  if (props.rows.length === 0) {
    head.push(h(EmptyStateView, {
      key: 'empty',
      message: 'No free sources yet.',
      hint: 'Turn on Kilo or add a key for a free provider.',
    }));
    return h('section', { className: 'panel', 'aria-labelledby': 'fr-heading' }, head);
  }

  // Endpoint card — shown only when the router is on.
  const endpointCard = props.routerOff
    ? h('div', { key: 'endpoint', className: 'fr-endpoint' },
        h('p', { className: 'fr-router-off', role: 'status' }, props.routerOff))
    : props.endpoint === null ? null : (() => {
        const ep = props.endpoint as NonNullable<RouterPageProps['endpoint']>;
        return h('div', { key: 'endpoint', className: 'fr-endpoint' },
          h('div', { className: 'fr-endpoint-body' },
            h('div', { className: 'fr-endpoint-field' },
              h('span', { className: 'fr-endpoint-label' }, 'Address'),
              h('code', { className: 'fr-endpoint-base' }, ep.baseUrl)),
            h('div', { className: 'fr-endpoint-field' },
              h('span', { className: 'fr-endpoint-label' }, 'Router token'),
              h('code', { className: 'fr-endpoint-token' }, ep.tokenMasked)),
            h('button', { type: 'button', className: btnClass('secondary'), onClick: props.onCopyToken }, 'Copy token')),
          ep.snippets.length > 0
            ? h('div', { className: 'fr-snippets' },
                h('p', { className: 'fr-endpoint-label' }, 'Connect a tool (paste the token where it says <router-token>)'),
                ep.snippets.map((s) => h('details', { key: s.id, className: 'fr-snippet' },
                  h('summary', null, s.label),
                  h(CodeBlock, { code: s.code, label: s.label, language: s.id === 'opencode' ? 'json' : s.id === 'opendesign' ? 'settings' : 'shell' }))))
            : null);
      })();

  // Order control.
  const isAuto = props.mode === 'auto';
  const orderControl = h('div', { key: 'order', className: 'fr-order' },
    h(SegmentedControl, {
      label: 'Order',
      value: props.mode,
      options: [
        { value: 'auto', label: 'Automatic' },
        { value: 'manual', label: 'My order' },
      ],
      onChange: (props.onMode as (value: string) => void),
    }),
    h('p', { className: 'fr-order-help' },
      isAuto
        ? `Ordered by availability, remaining quota, accuracy, popularity, fit and speed (rankings from ${props.snapshotDate}).`
        : 'Sources are tried top to bottom. Use the arrows to reorder.'));

  // Source list — rows narrowed to non-null by the guards above.
  const sources = props.rows as RouterSourceRow[];
  const sourceList = h('ul', { key: 'sources', className: 'fr-sources', role: 'list', 'aria-label': 'Free router sources' },
    sources.map((row, i) => sourceRow(row, i, sources.length, props)));

  return h('section', { className: 'panel', 'aria-labelledby': 'fr-heading' },
    [...head, endpointCard, orderControl, sourceList]);
}
