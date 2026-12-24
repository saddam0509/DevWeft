// New-task dialog markup (M11-04, DW-003/DW-021/DW-024; ADR-041/019/
// 018): a modal form — template picker, labelled fields, create
// action — rendered JSX-free like `tasks-view.ts` so `node --test`
// can server-render it. The container (`task-dialog.tsx`) owns the
// fetch state and the dialog behaviour (focus trap, Escape, restore,
// one-create-in-flight); this view is pure props → markup. All text
// is inert data. Shell and standard fields use the shared R-U01c
// primitives (`ModalDialog`, `Field`); the template select and the
// OpenSpec change picker (R-U03b) stay hand-rolled because they need
// per-option disabled state and a sentinel value `Field` cannot
// express.
import { createElement, type ReactElement } from 'react';
import type { TaskTemplateView, NewTaskFields, ChangeSummaryView } from './task-templates.ts';
import { btnClass, Field, ModalDialog } from './primitives-view.ts';

const h = createElement;

export interface NewTaskDialogProps {
  fields: NewTaskFields;
  templates: readonly TaskTemplateView[];
  /** Selected template id, or '' for blank. */
  templateId: string;
  submitting: boolean;
  /** Server refusal message, shown while the dialog stays open. */
  error?: string | null;
  onFieldChange: (patch: Partial<NewTaskFields>) => void;
  onTemplateChange: (id: string) => void;
  onSubmit: () => void;
  /**
   * R-K20 F6: "Save as draft" — creates the task held as a draft so the
   * scheduler cannot promote/lease it until the owner marks it ready.
   */
  onSaveDraft?: () => void;
  /**
   * OpenSpec change picker (R-U03b; UF-14): existing changes (active
   * first; archived labelled and disabled — no new lines land there)
   * plus "New change" (a fresh name typed in, created as a stub
   * server-side). The selected name lives in `fields.changeName`;
   * `fields.specItemId` optionally names the `tasks.md` line.
   */
  changes?: readonly ChangeSummaryView[];
  /**
   * Own templates (custom-task-templates): save the fields as a new user
   * template, or — when the picked template is the user's own — update or
   * delete it. Bundled templates offer none of the update/delete controls.
   */
  onSaveTemplate?: () => void;
  onUpdateTemplate?: () => void;
  onDeleteTemplate?: () => void;
  /** Confirmation line after a template write (role=status). */
  notice?: string | null;
  onClose: () => void;
}

export function NewTaskDialog({
  fields, templates, templateId, submitting, error, onFieldChange, onTemplateChange, onSubmit, onSaveDraft, changes, onSaveTemplate, onUpdateTemplate, onDeleteTemplate, notice, onClose,
}: NewTaskDialogProps): ReactElement {
  // WUX-24: a refused submit with no title marks the field itself.
  const titleError = error && fields.title.trim() === '' ? 'Give the task a title.' : undefined;

  const field = (
    key: 'title' | 'objective' | 'acceptanceCriteria' | 'scopeIn' | 'scopeOut' | 'id',
    label: string,
    control: 'input' | 'textarea',
  ): ReactElement =>
    h(Field, {
      key,
      id: `new-task-${key}`,
      label,
      value: fields[key],
      disabled: submitting,
      multiline: control === 'textarea',
      ...(key === 'title' && titleError !== undefined ? { error: titleError } : {}),
      onChange: (value: string) => onFieldChange({ [key]: value } as Partial<NewTaskFields>),
    });

  const templateBlock =
  h(
    'div',
    { key: 'template', className: 'field' },
    h('label', { htmlFor: 'new-task-template', className: 'field-label' }, 'Template'),
    h(
      'select',
      {
        id: 'new-task-template',
        value: templateId,
        disabled: submitting,
        onChange: (e: React.ChangeEvent<HTMLSelectElement>) => onTemplateChange(e.target.value),
      },
      h('option', { value: '' }, 'Blank task'),
      templates.map((t) => h('option', { key: t.id, value: t.id }, `${t.title} — ${t.description}${t.source === 'user' ? ' (yours)' : ''}`)),
    ),
  );

  const changeBlock =
  // OpenSpec change picker (R-U03b): every new task names its
  // change. The select lists the project's changes (active first;
  // archived labelled and disabled); the free-text input is the
  // source of truth (typing a fresh name = a new change, created
  // as a stub server-side), so the select mirrors the field when
  // it names a listed change and otherwise sits on "New change…".
  h(
    'div',
    { key: 'change', className: 'field' },
    h('label', { htmlFor: 'new-task-change', className: 'field-label' }, 'OpenSpec change'),
    h(
      'select',
      {
        id: 'new-task-change',
        'aria-label': 'OpenSpec change',
        value:
          (changes ?? []).some((c) => c.name === fields.changeName)
            ? fields.changeName
            : fields.changeName === ''
              ? ''
              : '__new__',
        disabled: submitting,
        onChange: (e: React.ChangeEvent<HTMLSelectElement>) => {
          const v = e.target.value;
          if (v === '__new__') onFieldChange({ changeName: '' });
          else onFieldChange({ changeName: v });
        },
      },
      h('option', { value: '' }, 'Pick a change…'),
      ...(changes ?? []).map((c) =>
        h(
          'option',
          { key: c.name, value: c.name, disabled: c.archived },
          c.archived ? `${c.name} (archived)` : `${c.name} — ${c.ticked}/${c.total} ticked`,
        ),
      ),
      h('option', { value: '__new__' }, 'New change…'),
    ),
    h('input', {
      'aria-label': 'New change name',
      placeholder: 'New change name (a-z, 0-9, -)',
      value: fields.changeName,
      disabled: submitting,
      onChange: (e: React.ChangeEvent<HTMLInputElement>) => onFieldChange({ changeName: e.target.value }),
    }),
    h(
      'label',
      { htmlFor: 'new-task-spec-item', className: 'new-task-sublabel field-label' },
      'tasks.md line id (optional)',
    ),
    h('input', {
      id: 'new-task-spec-item',
      placeholder: 'e.g. 1.3 (blank = next free id)',
      value: fields.specItemId,
      disabled: submitting,
      onChange: (e: React.ChangeEvent<HTMLInputElement>) => onFieldChange({ specItemId: e.target.value }),
    }),
  );

  return h(
    ModalDialog,
    {
      labelledBy: 'new-task-heading',
      title: 'New task',
      onClose,
      className: 'new-task-content',
      onSubmit: (e: { preventDefault: () => void }) => { e.preventDefault(); onSubmit(); },
    },
    h('p', { key: 'subtitle', className: 'sheet-subtitle' }, 'Say what the task should do. Templates, the OpenSpec change and scope are under More options.'),
    error
      ? h('p', { key: 'error', role: 'alert', className: 'new-task-error' }, error)
      : null,
    notice ? h('p', { key: 'notice', role: 'status', className: 'sheet-subtitle' }, notice) : null,
    field('title', 'Title', 'input'),
    field('objective', 'Objective', 'textarea'),
    field('acceptanceCriteria', 'Acceptance criteria', 'textarea'),
    // WUX-24: everything optional folds away; open when a template is in use.
    h(
      'details',
      { key: 'more', className: 'new-task-more', open: templateId !== '' },
      h('summary', null, 'More options'),
      templateBlock,
      changeBlock,
      field('scopeIn', 'Scope in (optional)', 'textarea'),
      field('scopeOut', 'Scope out (optional)', 'textarea'),
      field('id', 'Task id (generated when blank)', 'input'),
      // Own templates: the fields above become a reusable template. The id is
      // the title as a slug; the server refuses a clash with a bundled id.
      onSaveTemplate || onUpdateTemplate || onDeleteTemplate
        ? h(
            'div',
            { key: 'template-actions', className: 'lc-actions', role: 'group', 'aria-label': 'Your templates' },
            onSaveTemplate
              ? h('button', { type: 'button', className: btnClass('secondary'), disabled: submitting, onClick: onSaveTemplate }, 'Save as template')
              : null,
            onUpdateTemplate
              ? h('button', { type: 'button', className: btnClass('secondary'), disabled: submitting, onClick: onUpdateTemplate }, 'Update template')
              : null,
            onDeleteTemplate
              ? h('button', { type: 'button', className: btnClass('secondary'), disabled: submitting, onClick: onDeleteTemplate }, 'Delete template')
              : null,
          )
        : null,
    ),
    h(
      'div',
      { key: 'actions', className: 'new-task-actions' },
      h(
        'button',
        { className: 'btn btn-secondary', type: 'button', disabled: submitting, onClick: onClose },
        'Cancel',
      ),
      onSaveDraft
        ? h(
            'button',
            { type: 'button', className: btnClass('secondary'), disabled: submitting, onClick: onSaveDraft },
            'Save as draft',
          )
        : null,
      h(
        'button',
        { type: 'submit', className: btnClass('primary'), disabled: submitting },
        submitting ? 'Creating…' : 'Create task',
      ),
    ),
  );
}

/** The "New task" toolbar control (also the empty-state entry point). */
export function NewTaskButton({ onClick, disabled }: { onClick: () => void; disabled?: boolean }): ReactElement {
  return h(
    'button',
    {
      type: 'button',
      className: btnClass('primary', 'new-task-button'),
      onClick,
      disabled: disabled ?? false,
    },
    'New task',
  );
}
