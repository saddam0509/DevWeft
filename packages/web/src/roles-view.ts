// Roles designer view markup (M10-04, DW-003; ADR-041 decision 6):
// pure functions returning React elements WITHOUT JSX syntax — this
// file carries a `.ts` extension so Node's test runner can import it
// directly (the render test server-renders it; `.tsx` imports fail
// under `node --test` with ERR_UNKNOWN_FILE_EXTENSION, as
// plugins-view.ts documents). React escapes every text child, so all
// server-supplied text stays inert data. State, fetches and event
// wiring live in the container (main.tsx); draft edit logic lives in
// roles.ts.
import { createElement, type DragEvent, type ReactElement, type ReactNode } from 'react';
import type { FailureState } from './failure.ts';
import {
  ROLES_EMPTY_HINT,
  ROLES_EMPTY_MESSAGE,
  availableCandidates,
  type RoleAssignment,
  type RoleId,
  type RoleModelCandidate,
  type RolesConfig,
  type RolesPreview,
} from './roles.ts';

export interface RolesViewProps {
  roles: RolesConfig | null;
  /** The editable draft; falls back to `roles` when absent. */
  draft?: RolesConfig | null;
  failure: FailureState | null;
  /** Server message for a save refusal, shown verbatim (design D4). */
  saveFailure?: string | null;
  saving?: boolean;
  dirty?: boolean;
  /** True while the unsaved-changes guard banner is showing. */
  guardOpen?: boolean;
  scopes: readonly string[];
  candidates: readonly RoleModelCandidate[];
  preview: RolesPreview | null;
  previewFailure: FailureState | null;
  previewLoading?: boolean;
  notice?: string | null;
  chainInputs: Record<string, string>;
  onRetry?: () => void;
  onRetryPreview?: () => void;
  onMove?: (role: RoleId, index: number, delta: -1 | 1) => void;
  onRemove?: (role: RoleId, index: number) => void;
  onAdd?: (role: RoleId, modelId: string) => void;
  onChainInput?: (role: RoleId, value: string) => void;
  onEnabled?: (role: RoleId, enabled: boolean) => void;
  onFreeOnly?: (role: RoleId, value: boolean) => void;
  onRequireToolCalls?: (role: RoleId, value: boolean) => void;
  onBudgetCeiling?: (role: RoleId, value: string) => void;
  onSave?: () => void;
  onReset?: () => void;
  onStay?: () => void;
  onLeave?: () => void;
  onDragStart?: (role: RoleId, index: number) => void;
  onDragOver?: (e: DragEvent) => void;
  onDrop?: (role: RoleId, index: number) => void;
}

const h = createElement;

function failurePanel(failure: FailureState, onRetry?: () => void, headingId?: string): ReactElement {
  const heading = failure.kind === 'unreachable' ? 'Controller unreachable' : failure.kind === 'not-admitted' ? 'Not admitted' : failure.kind === 'empty' ? 'Empty' : 'Request failed';
  const children: ReactNode[] = [
    h('h2', { key: 'h', id: headingId }, heading),
    h('p', { key: 'm' }, failure.message),
  ];
  if (failure.retryable && onRetry) {
    children.push(h('button', { key: 'r', type: 'button', onClick: onRetry }, 'Retry'));
  }
  return h('section', { className: 'panel', role: 'status', 'aria-label': 'Request state' }, children);
}

function roleHeading(role: RoleId): string {
  return `${role[0]!.toUpperCase()}${role.slice(1)}`;
}

function chainRow(
  role: RoleId,
  assignment: RoleAssignment,
  index: number,
  model: string,
  editable: boolean,
  handlers: RolesViewProps,
): ReactElement {
  const children: ReactNode[] = [
    h('span', { key: 'pos', className: 'chain-pos' }, `${index + 1}.`),
    h('span', { key: 'model', className: 'chain-model' }, model),
  ];
  if (editable) {
    children.push(
      h('span', { key: 'handle', className: 'chain-handle', draggable: true, 'aria-hidden': 'true', title: 'Drag to reorder', onDragStart: (e: DragEvent) => { e.dataTransfer?.setData('text/plain', String(index)); handlers.onDragStart?.(role, index); } }, '⠿'),
      h('button', { key: 'up', type: 'button', 'aria-label': `Move ${model} up in the ${role} chain`, disabled: index === 0, onClick: () => handlers.onMove?.(role, index, -1) }, 'Move up'),
      h('button', { key: 'down', type: 'button', 'aria-label': `Move ${model} down in the ${role} chain`, disabled: index === assignment.chain.length - 1, onClick: () => handlers.onMove?.(role, index, 1) }, 'Move down'),
      h('button', { key: 'remove', type: 'button', 'aria-label': `Remove ${model} from the ${role} chain`, onClick: () => handlers.onRemove?.(role, index) }, 'Remove'),
    );
  }
  return h(
    'li',
    {
      key: `${role}:${index}:${model}`,
      className: 'chain-row',
      onDragOver: handlers.onDragOver,
      onDrop: editable ? (e: DragEvent) => { e.preventDefault(); handlers.onDrop?.(role, index); } : undefined,
    },
    children,
  );
}

function roleSection(
  assignment: RoleAssignment,
  editable: boolean,
  candidates: readonly RoleModelCandidate[],
  chainInputs: Record<string, string>,
  previewRow: RolesPreview['roles'][number] | undefined,
  handlers: RolesViewProps,
): ReactElement {
  const role = assignment.role;
  const available = availableCandidates(candidates, assignment.chain);
  const inputValue = chainInputs[role] ?? '';
  const selectId = `roles-add-${role}`;
  const typedId = `roles-typed-${role}`;
  const freeOnlyId = `roles-free-${role}`;
  const toolsId = `roles-tools-${role}`;
  const budgetId = `roles-budget-${role}`;
  const enabledId = `roles-enabled-${role}`;

  const chainChildren: ReactNode[] = [];
  if (assignment.chain.length === 0) {
    chainChildren.push(h('p', { key: 'empty-chain', className: 'note' }, 'No explicit chain — resolves from ranked eligible candidates.'));
  } else {
    chainChildren.push(
      h('ol', { key: 'list', className: 'chain-list' }, assignment.chain.map((model, i) => chainRow(role, assignment, i, model, editable, handlers))),
    );
  }
  if (editable) {
    const addChildren: ReactNode[] = [
      h('label', { key: 'pick-label', htmlFor: selectId }, 'Add a model'),
      h(
        'select',
        {
          key: 'pick',
          id: selectId,
          'aria-label': `Model to add to the ${role} chain`,
          value: '',
          onChange: (e: { target: { value: string } }) => { if (e.target.value) handlers.onAdd?.(role, e.target.value); },
        },
        [h('option', { key: 'none', value: '' }, 'Choose a model…'),
         ...available.map((c) => h('option', { key: c.id, value: c.id }, `${c.id} (${c.source})`))],
      ),
      h('label', { key: 'typed-label', htmlFor: typedId }, 'Or type a provider/model id'),
      h('input', {
        key: 'typed',
        id: typedId,
        type: 'text',
        inputMode: 'text',
        placeholder: 'provider/model',
        value: inputValue,
        onChange: (e: { target: { value: string } }) => handlers.onChainInput?.(role, e.target.value),
      }),
      h('button', { key: 'add-typed', type: 'button', 'aria-label': `Add the typed model to the ${role} chain`, disabled: inputValue.trim() === '', onClick: () => handlers.onAdd?.(role, inputValue) }, 'Add model'),
    ];
    chainChildren.push(h('div', { key: 'add', className: 'chain-add' }, addChildren));
  }

  const rulesChildren: ReactNode[] = [
    h('label', { key: 'enabled' }, h('input', { id: enabledId, type: 'checkbox', checked: assignment.enabled, disabled: !editable, onChange: (e: { target: { checked: boolean } }) => handlers.onEnabled?.(role, e.target.checked) }), ' Enabled'),
    h('label', { key: 'free' }, h('input', { id: freeOnlyId, type: 'checkbox', checked: assignment.rules.freeOnly, disabled: !editable, onChange: (e: { target: { checked: boolean } }) => handlers.onFreeOnly?.(role, e.target.checked) }), ' Free only'),
    h('label', { key: 'tools' }, h('input', { id: toolsId, type: 'checkbox', checked: assignment.rules.requireToolCalls, disabled: !editable, onChange: (e: { target: { checked: boolean } }) => handlers.onRequireToolCalls?.(role, e.target.checked) }), ' Require tool calls'),
    h('label', { key: 'budget-label', htmlFor: budgetId }, ' Budget ceiling'),
    h('input', {
      key: 'budget',
      id: budgetId,
      type: 'text',
      inputMode: 'decimal',
      placeholder: 'no ceiling',
      value: assignment.rules.budgetCeiling === null ? '' : String(assignment.rules.budgetCeiling),
      disabled: !editable,
      onChange: (e: { target: { value: string } }) => handlers.onBudgetCeiling?.(role, e.target.value),
    }),
  ];

  const previewChildren: ReactNode[] = [];
  if (previewRow) {
    previewChildren.push(
      h('p', { key: 'active' }, previewRow.active
        ? `Active: ${previewRow.active} — ${previewRow.reason}`
        : `Blocked: no eligible model — ${previewRow.reason}`),
    );
    if (previewRow.fallbacks.length > 0) {
      previewChildren.push(
        h('ul', { key: 'fallbacks', className: 'preview-fallbacks' }, previewRow.fallbacks.map((f, i) =>
          h('li', { key: i }, `${f.model}: ${f.eligible ? 'eligible' : f.reasons.join('; ') || 'ineligible'}`))),
      );
    }
  }

  return h('section', { className: 'panel role-card', 'aria-labelledby': `roles-${role}-heading` },
    h('h3', { id: `roles-${role}-heading` }, roleHeading(role)),
    chainChildren,
    h('div', { className: 'role-rules' }, rulesChildren),
    previewRow ? h('div', { className: 'role-preview' }, previewChildren) : null,
  );
}

export function RolesView(props: RolesViewProps): ReactElement {
  const {
    roles, draft, failure, saveFailure = null, saving = false, dirty = false, guardOpen = false,
    scopes, candidates, preview, previewFailure, previewLoading = false, notice = null,
    chainInputs, onRetry, onRetryPreview,
  } = props;
  const editable = scopes.includes('local');
  const heading = h('h2', { id: 'roles-heading' }, 'Roles');

  if (failure) {
    return h('div', null, heading, failurePanel(failure, onRetry, 'roles-state-heading'));
  }
  if (roles === null) {
    return h('section', { className: 'panel', 'aria-labelledby': 'roles-heading' },
      heading,
      h('p', { role: 'status' }, 'Loading roles…'),
    );
  }

  const effective = draft ?? roles;
  const body: ReactNode[] = [];
  if (notice) body.push(h('p', { key: 'notice', role: 'status' }, notice));
  if (!editable) {
    body.push(h('p', { key: 'scope-note' }, 'Your session cannot edit roles (needs local scope). Chains and rules are shown for review only.'));
  }
  if (saveFailure) {
    body.push(h('p', { key: 'save-failure', role: 'alert', className: 'save-refusal' }, saveFailure));
  }
  if (guardOpen) {
    body.push(
      h('div', { key: 'guard', className: 'unsaved-guard', role: 'alertdialog', 'aria-label': 'Unsaved changes' },
        h('p', null, 'You have unsaved role changes. Save them, or reset to the saved roles, before leaving.'),
        h('button', { type: 'button', onClick: props.onStay }, 'Stay and keep editing'),
        h('button', { type: 'button', onClick: props.onReset }, 'Reset to saved'),
        h('button', { type: 'button', onClick: props.onLeave }, 'Leave without saving'),
      ),
    );
  }
  if (effective.assignments.length === 0) {
    body.push(
      h('div', { key: 'empty', className: 'empty-state', role: 'status' },
        h('p', null, ROLES_EMPTY_MESSAGE),
        h('p', { className: 'empty-hint' }, h('code', null, ROLES_EMPTY_HINT)),
      ),
    );
  } else {
    body.push(
      h('div', { key: 'grid', className: 'roles-grid' },
        effective.assignments.map((a) => roleSection(
          a,
          editable,
          candidates,
          chainInputs,
          preview?.roles.find((r) => r.role === a.role),
          props,
        )),
      ),
    );
  }

  const saveBarChildren: ReactNode[] = [
    h('span', { key: 'state', role: 'status' }, dirty ? 'Unsaved changes' : 'Saved roles shown'),
  ];
  if (editable) {
    saveBarChildren.push(
      h('button', { key: 'save', type: 'button', className: 'btn-primary', disabled: !dirty || saving, onClick: props.onSave }, saving ? 'Saving…' : 'Save roles'),
      h('button', { key: 'reset', type: 'button', disabled: !dirty || saving, onClick: props.onReset }, 'Reset to saved'),
    );
  }
  body.push(h('div', { key: 'savebar', className: 'save-bar' }, saveBarChildren));

  const previewRegionChildren: ReactNode[] = [
    h('h3', { key: 'h', id: 'roles-preview-heading' }, 'Preview'),
    h('p', { key: 'note', className: 'note' }, 'Preview of the saved roles — save to apply edits, then the preview updates.'),
  ];
  if (previewLoading) previewRegionChildren.push(h('p', { key: 'loading', role: 'status' }, 'Updating preview…'));
  if (previewFailure) {
    previewRegionChildren.push(
      h('p', { key: 'failure', role: 'status' }, `${previewFailure.message} `),
      previewFailure.retryable && onRetryPreview
        ? h('button', { key: 'retry', type: 'button', onClick: onRetryPreview }, 'Retry preview')
        : null,
    );
  } else if (preview) {
    previewRegionChildren.push(
      h('ul', { key: 'list', className: 'preview-list' }, preview.roles.map((r) =>
        h('li', { key: r.role }, r.active
          ? `${r.role}: ${r.active} — ${r.reason}`
          : `${r.role}: blocked — ${r.reason} (${r.fallbacks.map((f) => `${f.model}: ${f.reasons.join('; ') || 'ineligible'}`).join('; ') || 'no candidates'})`))),
    );
  }
  body.push(h('section', { key: 'preview', className: 'panel', 'aria-labelledby': 'roles-preview-heading' },
    previewRegionChildren,
  ));

  return h('section', { className: 'panel', 'aria-labelledby': 'roles-heading' },
    heading,
    body,
  );
}

export type { RoleAssignment };
