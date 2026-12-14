// Model catalogue view markup (R-N04, DW-005/DW-021; ADR-021): pure
// functions returning React elements WITHOUT JSX syntax — this file
// carries a `.ts` extension so Node's test runner can import it
// directly. Every model-supplied text renders as a React text child
// (inert). The container (filters state, fetches, refresh, overlay
// submit) lives in main.tsx; price class / eligibility / overlay
// validation live in models-catalogue.ts.
import { createElement, type ReactElement, type ReactNode } from 'react';
import type { FailureState } from './failure.ts';
import {
  OVERLAY_ACCESS_CLASSES,
  priceClassLabel,
  type CatalogueFilter,
  type CatalogueRow,
  type OverlayFormInput,
  type OverlayFormIssues,
} from './models-catalogue.ts';
import { absoluteTime, relativeTime } from './time.ts';
import { PageHeader, Field, ModalDialog, EmptyStateView, btnClass } from './primitives-view.ts';

const h = createElement;

export interface ModelsViewProps {
  rows: CatalogueRow[] | null;
  failure: FailureState | null;
  /** Catalogue snapshot epoch ms (evidence age), or null. */
  snapshotAt?: number | null;
  filter: CatalogueFilter;
  form: OverlayFormInput;
  formIssues: OverlayFormIssues;
  /** Overlay commands need local scope; the submit hides otherwise. */
  canSubmitOverlay: boolean;
  refreshing?: boolean;
  submitting?: boolean;
  notice?: string | null;
  /** Overlay-entry modal open state (container-owned). */
  overlayOpen?: boolean;
  onRetry?: (() => void) | undefined;
  onFilterChange?: ((filter: CatalogueFilter) => void) | undefined;
  onRefresh?: (() => void) | undefined;
  onFormChange?: ((form: OverlayFormInput) => void) | undefined;
  onOverlaySubmit?: (() => void) | undefined;
  onOpenOverlay?: (() => void) | undefined;
  onCloseOverlay?: (() => void) | undefined;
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

function toolLabel(support: 'yes' | 'no' | 'unknown'): string {
  return support === 'yes' ? 'tools: yes' : support === 'no' ? 'tools: no' : 'tools: unknown';
}

function eligibilityCell(row: CatalogueRow): ReactNode {
  if (row.eligible) {
    return h('span', { className: 'kn-tag kn-tag-eligible' }, 'eligible');
  }
  return h('span', { className: 'kn-tag kn-tag-blocked', title: row.reasons.join(', ') },
    `not eligible — ${row.reasons.join(', ')}`);
}

function field(
  id: string,
  label: string,
  issue: string | undefined,
  inputProps: Record<string, unknown>,
  multiline = false,
): ReactElement {
  return h(Field, {
    id, label, error: issue ?? null, multiline,
    ...inputProps,
  });
}

const textInput = (props: {
  id: string;
  value: string;
  onChange?: ((value: string) => void) | undefined;
  placeholder?: string | undefined;
}): Record<string, unknown> => ({
  value: props.value,
  placeholder: props.placeholder,
  onChange: props.onChange,
});

export function ModelsView(props: ModelsViewProps): ReactElement {
  const {
    rows,
    failure,
    snapshotAt = null,
    filter,
    form,
    formIssues,
    canSubmitOverlay,
    refreshing = false,
    submitting = false,
    notice = null,
    overlayOpen = false,
    onRetry,
    onFilterChange,
    onRefresh,
    onFormChange,
    onOverlaySubmit,
    onOpenOverlay,
    onCloseOverlay,
  } = props;

  if (failure) {
    return h('div', null,
      h('h2', { id: 'models-heading' }, 'Models'),
      failurePanel(failure, onRetry),
    );
  }

  const body: ReactNode[] = [];
  if (notice) body.push(h('p', { key: 'notice', role: 'status' }, notice));

  const updated = (key: keyof OverlayFormInput) => (value: string): void => {
    onFormChange?.({ ...form, [key]: value });
  };

  // Catalogue footer controls: filters + snapshot age. Refresh is the
  // header secondary and the overlay entry opens a modal (3.4).
  const headerControls: ReactNode[] = [
    h('label', { key: 'free', className: 'kn-check' },
      h('input', {
        type: 'checkbox',
        checked: filter.freeOnly,
        onChange: (e: { target: { checked: boolean } }) =>
          onFilterChange?.({ ...filter, freeOnly: e.target.checked }),
      }),
      ' Free only'),
    h('label', { key: 'elig', className: 'kn-check' },
      h('input', {
        type: 'checkbox',
        checked: filter.eligibleOnly,
        onChange: (e: { target: { checked: boolean } }) =>
          onFilterChange?.({ ...filter, eligibleOnly: e.target.checked }),
      }),
      ' Eligible only'),
  ];
  if (snapshotAt !== null) {
    headerControls.push(h('span', { key: 'age', className: 'ov-muted', title: absoluteTime(snapshotAt) || undefined },
      `snapshot ${relativeTime(snapshotAt)}`));
  }
  body.push(h('div', { key: 'controls', className: 'kn-controls' }, headerControls));

  if (rows === null) {
    body.push(h('p', { key: 'loading', role: 'status' }, 'Loading model catalogue…'));
  } else if (rows.length === 0) {
    body.push(h(EmptyStateView, {
      key: 'empty',
      message: 'No models in the catalogue.',
      hint: 'Refresh the catalogue, or add a reviewed overlay entry so a model becomes visible.',
    }));
  } else {
    body.push(h('table', { key: 'table', className: 'kn-table' },
      h('thead', null, h('tr', null,
        h('th', { scope: 'col' }, 'Provider'),
        h('th', { scope: 'col' }, 'Model'),
        h('th', { scope: 'col' }, 'Price'),
        h('th', { scope: 'col' }, 'Eligibility'),
        h('th', { scope: 'col' }, 'Tools'),
        h('th', { scope: 'col' }, 'Source'),
      )),
      h('tbody', null, rows.map((row) => {
        const key = `${row.provider}/${row.model}`;
        const priceCls = row.priceClass === 'free' ? 'kn-tag kn-tag-free' : row.priceClass === 'paid' ? 'kn-tag kn-tag-paid' : 'kn-tag kn-tag-unknown';
        return h('tr', { key },
          h('td', null, row.provider),
          h('td', { className: 'kn-cell-name' }, row.model),
          h('td', null, h('span', { className: priceCls }, priceClassLabel(row.priceClass))),
          h('td', null, eligibilityCell(row)),
          h('td', null, toolLabel(row.toolSupport)),
          h('td', null, row.source),
        );
      })),
    ));
  }

  // Reviewed overlay entry modal (3.4): field-attached errors; the
  // container validates and keeps values on refusal.
  const overlayDialog = overlayOpen
    ? h(ModalDialog, {
        key: 'overlay-dialog',
        labelledBy: 'models-overlay-heading',
        title: 'Add reviewed overlay entry',
        onClose: () => onCloseOverlay?.(),
        onSubmit: () => { onOverlaySubmit?.(); },
      },
      h('p', { key: 'fn', className: 'ov-muted' },
        'Records reviewed provider facts (access, cost, training) so catalogue entries can be trusted. Evidence is stored with the entry.'),
      field('models-overlay-provider', 'Provider', formIssues.provider, textInput({ id: 'models-overlay-provider', value: form.provider, onChange: updated('provider'), placeholder: 'e.g. acme' })),
      field('models-overlay-model', 'Model', formIssues.model, textInput({ id: 'models-overlay-model', value: form.model, onChange: updated('model'), placeholder: 'e.g. fast-1' })),
      field('models-overlay-access', 'Access class', formIssues.access, {
        value: form.access,
        onChange: updated('access'),
        options: OVERLAY_ACCESS_CLASSES,
      }),
      field('models-overlay-cost-input', 'Cost input ($/Mtok)', formIssues.costInput, textInput({ id: 'models-overlay-cost-input', value: form.costInput, onChange: updated('costInput'), placeholder: 'blank = unstated' })),
      field('models-overlay-cost-output', 'Cost output ($/Mtok)', formIssues.costOutput, textInput({ id: 'models-overlay-cost-output', value: form.costOutput, onChange: updated('costOutput'), placeholder: 'blank = unstated' })),
      field('models-overlay-context', 'Context tokens', formIssues.context, textInput({ id: 'models-overlay-context', value: form.context, onChange: updated('context'), placeholder: 'e.g. 32000' })),
      h('label', { key: 'tools', className: 'kn-check' },
        h('input', {
          type: 'checkbox',
          checked: form.toolCall,
          onChange: (e: { target: { checked: boolean } }) => onFormChange?.({ ...form, toolCall: e.target.checked }),
        }),
        ' Supports tool calls'),
      h('label', { key: 'trains', className: 'kn-check' },
        h('input', {
          type: 'checkbox',
          checked: form.trainsOnPrompts,
          onChange: (e: { target: { checked: boolean } }) => onFormChange?.({ ...form, trainsOnPrompts: e.target.checked }),
        }),
        ' Trains on prompts'),
      field('models-overlay-evidence', 'Evidence', formIssues.evidence, textInput({ id: 'models-overlay-evidence', value: form.evidence, onChange: updated('evidence'), placeholder: 'What did you review (pricing page, terms)?' }), true),
      canSubmitOverlay
        ? h('div', { key: 'acts', className: 'modal-actions' },
            h('button', { key: 'submit', type: 'submit', className: btnClass('primary'), disabled: submitting }, submitting ? 'Recording…' : 'Record reviewed entry'),
            h('button', { key: 'cancel', type: 'button', className: btnClass('secondary'), onClick: () => onCloseOverlay?.() }, 'Cancel'))
        : h('p', { key: 'scope-note', className: 'ov-muted' },
            'Your session cannot record overlay entries (needs local scope).'),
    )
    : null;

  return h('section', { className: 'panel', 'aria-labelledby': 'models-heading' },
    h(PageHeader, {
      id: 'models-heading',
      title: 'Models',
      primary: canSubmitOverlay ? { label: 'Add reviewed overlay entry', onClick: () => onOpenOverlay?.() } : null,
      secondary: { label: refreshing ? 'Refreshing…' : 'Refresh catalogue', onClick: () => onRefresh?.(), disabled: refreshing },
    }),
    body,
    overlayDialog,
  );
}
