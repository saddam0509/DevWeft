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
  onRetry?: (() => void) | undefined;
  onFilterChange?: ((filter: CatalogueFilter) => void) | undefined;
  onRefresh?: (() => void) | undefined;
  onFormChange?: ((form: OverlayFormInput) => void) | undefined;
  onOverlaySubmit?: (() => void) | undefined;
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
    children.push(h('button', { key: 'r', type: 'button', onClick: onRetry }, 'Retry'));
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
  label: string,
  issue: string | undefined,
  control: ReactNode,
): ReactElement {
  const children: ReactNode[] = [
    h('span', { className: 'kn-field-label' }, label),
    control,
  ];
  if (issue) children.push(h('span', { key: 'issue', className: 'kn-field-error', role: 'alert' }, issue));
  return h('label', { className: 'kn-field' }, children);
}

const textInput = (props: {
  value: string;
  onChange?: ((value: string) => void) | undefined;
  placeholder?: string | undefined;
}): ReactElement =>
  h('input', {
    className: 'kn-input',
    type: 'text',
    value: props.value,
    placeholder: props.placeholder,
    onChange: (e: { target: { value: string } }) => props.onChange?.(e.target.value),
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
    onRetry,
    onFilterChange,
    onRefresh,
    onFormChange,
    onOverlaySubmit,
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

  // Catalogue header: filters + refresh + snapshot age.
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
    h('button', {
      key: 'refresh',
      className: 'kn-btn-secondary kn-refresh',
      type: 'button',
      disabled: refreshing,
      onClick: () => onRefresh?.(),
    }, refreshing ? 'Refreshing…' : 'Refresh catalogue'),
  ];
  if (snapshotAt !== null) {
    headerControls.push(h('span', { key: 'age', className: 'ov-muted', title: absoluteTime(snapshotAt) || undefined },
      `snapshot ${relativeTime(snapshotAt)}`));
  }
  body.push(h('div', { key: 'controls', className: 'kn-controls' }, headerControls));

  if (rows === null) {
    body.push(h('p', { key: 'loading', role: 'status' }, 'Loading model catalogue…'));
  } else if (rows.length === 0) {
    body.push(h('div', { key: 'empty', className: 'gb-empty', role: 'status' },
      h('p', null, 'No models in the catalogue.'),
      h('p', { className: 'ov-muted' }, 'Refresh the catalogue, or review an overlay entry below so a model becomes visible.')));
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

  // Reviewed overlay entry form (inline validation, explicit confirm).
  // Heading first, then the description as a muted paragraph UNDER it
  // (architect review R-N04: it rendered inline beside the h3 because
  // the form is a flex row); the fields follow in a flex-wrap row.
  const formChildren: ReactNode[] = [
    h('h3', { key: 'fh', className: 'kn-subhead kn-form-heading' }, 'Add reviewed overlay entry'),
    h('p', { key: 'fn', className: 'ov-muted kn-form-note' },
      'Records reviewed provider facts (access, cost, training) so catalogue entries can be trusted. Evidence is stored with the entry.'),
    field('Provider', formIssues.provider, textInput({ value: form.provider, onChange: updated('provider'), placeholder: 'e.g. acme' })),
    field('Model', formIssues.model, textInput({ value: form.model, onChange: updated('model'), placeholder: 'e.g. fast-1' })),
    field('Access', formIssues.access,
      h('select', {
        className: 'kn-select',
        value: form.access,
        onChange: (e: { target: { value: string } }) => updated('access')(e.target.value),
      }, OVERLAY_ACCESS_CLASSES.map((a) => h('option', { key: a, value: a }, a)))),
    field('Cost input ($/Mtok)', formIssues.costInput, textInput({ value: form.costInput, onChange: updated('costInput'), placeholder: 'blank = unstated' })),
    field('Cost output ($/Mtok)', formIssues.costOutput, textInput({ value: form.costOutput, onChange: updated('costOutput'), placeholder: 'blank = unstated' })),
    field('Context tokens', formIssues.context, textInput({ value: form.context, onChange: updated('context'), placeholder: 'e.g. 32000' })),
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
    field('Evidence', formIssues.evidence,
      h('textarea', {
        className: 'kn-input',
        value: form.evidence,
        placeholder: 'What did you review (pricing page, terms)?',
        onChange: (e: { target: { value: string } }) => updated('evidence')(e.target.value),
      })),
  ];
  if (canSubmitOverlay) {
    formChildren.push(
      h('button', {
        key: 'submit',
        className: 'btn-primary kn-overlay-submit',
        type: 'button',
        disabled: submitting,
        onClick: () => onOverlaySubmit?.(),
      }, submitting ? 'Recording…' : 'Record reviewed entry'),
    );
  } else {
    formChildren.push(h('p', { key: 'scope-note', className: 'ov-muted' },
      'Your session cannot record overlay entries (needs local scope).'));
  }
  body.push(h('form', {
    key: 'form',
    className: 'kn-overlay-form',
    onSubmit: (e: { preventDefault: () => void }) => {
      e.preventDefault();
      onOverlaySubmit?.();
    },
  }, formChildren));

  return h('section', { className: 'panel', 'aria-labelledby': 'models-heading' },
    h('h2', { id: 'models-heading', className: 'page-title' }, 'Models'),
    body,
  );
}
