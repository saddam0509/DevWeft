// TokenEconomizer panel (M10-05, DW-006; ADR-042): the plugin's own
// measurements from `dashboard.tokenEconomizer`, rendered verbatim —
// sessions, effective/overhead tokens, facts injected, nudges and the
// tool-prune proposal count. Savings are NEVER estimated or derived;
// the propose-only text is always shown. When the field is absent the
// panel is a calm empty state naming Setup > Agent plugins; the
// control opens the Setup wizard on the Agent plugins step via the
// `onOpenAgentPlugins` callback (M12-01 — the Setup section exists
// since M10-03, so the old dead hash link is gone),
// and the CLI hint stays as the terminal alternative. JSX-free like
// plugins-view.ts so node --test can server-render it; every value is
// inert React text.
import { createElement, type ReactElement, type ReactNode } from 'react';
import { Leaf } from 'lucide-react';
import type { TokenEconomizerRow } from './dashboard.ts';

const h = createElement;

/** A numeric cell: verbatim numbers; anything else is the honest dash. */
function numCell(value: unknown): string {
  return typeof value === 'number' && Number.isFinite(value) ? String(value) : '—';
}

function textCell(value: unknown): string {
  return typeof value === 'string' && value !== '' ? value : '—';
}

export function TokenEconomizerPanel({
  rows,
  onOpenAgentPlugins,
}: {
  rows: TokenEconomizerRow[] | undefined | null;
  /**
   * Open Setup on the Agent plugins step (M12-01). When present the
   * empty-state control is a `<button>` that invokes it; when absent
   * the label renders as inert text and only the CLI hint acts.
   */
  onOpenAgentPlugins?: () => void;
}): ReactElement {
  const list = Array.isArray(rows) ? rows : [];
  const body: ReactNode[] = [];
  if (list.length === 0) {
    body.push(
      h('p', { key: 'empty' },
        'TokenEconomizer is not reporting yet. Enable it under ',
        onOpenAgentPlugins
          ? h('button', {
              key: 'link',
              type: 'button',
              className: 'task-link',
              onClick: () => onOpenAgentPlugins(),
            }, 'Setup > Agent plugins')
          : 'Setup > Agent plugins',
        ', then its own measurements for each project appear here.',
      ),
      h('p', { key: 'hint', className: 'note' },
        h('code', null, 'devweft setup plugins'),
      ),
    );
  } else {
    body.push(
      h('ul', { key: 'rows', className: 'tasks' }, list.map((row, i) => {
        const proposals = Array.isArray(row.toolpruneProposal) ? row.toolpruneProposal.length : null;
        const cells: Array<[string, string]> = [
          ['Sessions', numCell(row.sessions)],
          ['Effective tokens', numCell(row.effectiveTokens)],
          ['Overhead tokens', numCell(row.overheadTokens)],
          ['Facts injected', numCell(row.factsInjected)],
          ['Nudges', numCell(row.nudges)],
          ['Tool-prune proposals', proposals === null ? '—' : String(proposals)],
        ];
        return h('li', { key: `${textCell(row.projectId)}-${textCell(row.host)}-${i}` },
          h('span', null, `${textCell(row.projectId)} — ${textCell(row.host)}`),
          ' ',
          cells.map(([label, value]) => h('span', { key: label }, `${label}: ${value}`)),
        );
      })),
      h('p', { key: 'propose', className: 'note' }, 'Tool-prune proposals are never applied automatically.'),
    );
  }
  return h('div', { className: 'panel', role: 'group', 'aria-labelledby': 'tokeneconomizer-heading' },
    h('h3', { id: 'tokeneconomizer-heading', className: 'section-label' },
      h(Leaf as never, { size: 16, 'aria-hidden': 'true' }),
      ' TokenEconomizer',
    ),
    body,
  );
}
