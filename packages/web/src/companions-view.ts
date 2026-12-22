// Design companions panel view markup (R-P01j, DW-025; ADR-021/023/028;
// brief QA-06/QA-07; change design-companions task 4.1): pure functions
// returning React elements WITHOUT JSX syntax — this file carries a `.ts`
// extension so Node's test runner can import it directly (the render test
// server-renders it). React escapes every text child, so catalogue and
// probe text stays inert data. The container (fetch of the read-only
// `GET /v1/design-companions*` seam) lives in main.tsx; outcome wording
// lives in companions.ts. The panel displays state only: it never
// launches, installs, downloads or connects — those actions stay behind
// their existing explicit-action / specialist gates server-side.
import { createElement, type ReactElement, type ReactNode } from 'react';
import {
  companionCapabilities,
  companionCostLine,
  companionReason,
  companionsSummary,
  manualRouteCopy,
  routeRefusalCopy,
  type CompanionCatalogueRow,
  type CompanionDetectionView,
  type CompanionGuidanceView,
} from './companions.ts';
import type { FailureState } from './failure.ts';
import { btnClass } from './primitives-view.ts';

const h = createElement;

export interface DesignCompanionsViewProps {
  /** Catalogue rows in server order, or null while loading / on failure. */
  rows: CompanionCatalogueRow[] | null;
  /** Probe verdicts by companion id (rows not yet fetched simply omit). */
  detections: Record<string, CompanionDetectionView>;
  loading?: boolean;
  failure?: FailureState | null | undefined;
  /** Owner-run guidance for the selected companion, when fetched. */
  guidance?: CompanionGuidanceView | null | undefined;
  onRetry?: () => void;
  onShowGuidance?: (id: string) => void;
}

function statePanel(title: string, body: string, onRetry?: () => void): ReactElement {
  const children: ReactNode[] = [
    h('p', { key: 't' }, title),
    h('p', { key: 'b', className: 'ov-muted' }, body),
  ];
  if (onRetry !== undefined) {
    children.push(h('button', { key: 'r', type: 'button', className: btnClass('secondary'), onClick: onRetry }, 'Retry'));
  }
  return h('div', { className: 'gb-empty', role: 'status' }, children as ReactNode);
}

export function DesignCompanionsView(props: DesignCompanionsViewProps): ReactElement {
  const { rows, detections, loading = false, failure, guidance, onRetry, onShowGuidance } = props;
  const children: ReactNode[] = [
    h('h2', { key: 'h', id: 'design-companions-heading', className: 'page-title' }, 'Design companions'),
  ];

  if (loading && rows === null) {
    children.push(h('div', { key: 'loading', className: 'gb-empty', role: 'status' },
      h('p', null, 'Checking for design companions…')));
  } else if (failure !== undefined && failure !== null && rows === null) {
    children.push(h('div', { key: 'error' },
      statePanel('Design companions unavailable', failure.message, failure.retryable ? onRetry : undefined) as ReactNode));
  } else if (rows !== null) {
    const summary = companionsSummary(rows, detections);
    const manual = manualRouteCopy(Object.values(detections));

    const listRows = summary.map((s) => {
      const caps = companionCapabilities(s.row, s.detection);
      const refusal = routeRefusalCopy(s.row);
      const cell: ReactNode[] = [
        h('span', { key: 'n', className: 'dc-name' }, s.name),
      ];
      if (s.row.isDefault) {
        cell.push(h('span', { key: 'd', className: 'kn-tag kn-tag-eligible' }, 'Default'));
      }
      cell.push(h('span', { key: 'c', className: 'dc-cost' }, companionCostLine(s.row)));
      cell.push(h('p', { key: 'r', className: 'dc-role' }, s.row.role));
      cell.push(h('p', { key: 'v', className: 'dc-verdict' },
        h('span', { className: 'dc-verdict-label' }, 'Detection: '),
        companionReason(s.detection) === '' ? s.verdictLine : `${s.verdictLine} — ${companionReason(s.detection)}`));
      if (s.evidenceText !== '') {
        cell.push(h('details', { key: 'e', className: 'dc-evidence ov-muted' },
          h('summary', null, 'Full detection detail'),
          h('p', null, s.evidenceText)));
      }
      if (caps.hasMcp && caps.mcpNote !== null) {
        cell.push(h('p', { key: 'm', className: 'dc-mcp ov-muted' }, caps.mcpNote));
      }
      if (refusal !== null) {
        const alt = refusal.alternatives.map((a, i) => h('li', { key: i }, a));
        cell.push(h('div', { key: 'q', className: 'dc-refusal', role: 'note' },
          h('p', { className: 'dc-refusal-title' }, refusal.title),
          h('p', null, refusal.detail),
          h('ul', { className: 'dc-alternatives' }, alt as ReactNode)));
      }
      if (onShowGuidance !== undefined) {
        cell.push(h('button', {
          key: 'g',
          type: 'button',
          className: btnClass('secondary', 'dc-guidance-btn'),
          'aria-label': `How to install ${s.name} yourself`,
          onClick: () => onShowGuidance(s.id),
        }, 'How to install it yourself'));
      }
      return h('li', { key: s.id, className: 'dc-row' }, cell as ReactNode);
    });

    children.push(h('ul', { key: 'list', className: 'dc-list' }, listRows as ReactNode));

    // QA-06: the manual route is always offered — import + Mermaid.
    children.push(h('div', { key: 'manual', className: 'dc-manual', role: 'status' },
      h('p', { className: 'dc-manual-status' }, manual.status),
      h('p', null, manual.message),
      h('p', { className: 'ov-muted' },
        `Importable: ${manual.importFormats.join(', ')}. Mermaid is built in and always offered — no install is started.`)));

    if (guidance !== undefined && guidance !== null) {
      const steps = guidance.steps.map((step, i) => h('li', { key: i }, step));
      const warnings = guidance.warnings.map((w, i) => h('li', { key: `w${i}` }, w));
      children.push(h('div', { key: 'guidance', className: 'dc-guidance' },
        h('h3', { className: 'kn-subhead' }, guidance.title),
        h('p', { className: 'ov-muted' }, guidance.licenceLine),
        h('ol', { className: 'dc-guidance-steps' }, steps as ReactNode),
        warnings.length > 0 ? h('ul', { className: 'dc-guidance-warnings' }, warnings as ReactNode) : null));
    }
  }

  return h(
    'section',
    { className: 'panel dc-panel', 'aria-labelledby': 'design-companions-heading' },
    children as ReactNode,
  );
}
