// New-task dialog markup (M11-04, DW-003/DW-021/DW-024; ADR-041/019/
// 018): a modal form — template picker, labelled fields, create
// action — rendered JSX-free like `tasks-view.ts` so `node --test`
// can server-render it. The container (`task-dialog.tsx`) owns the
// fetch state and the dialog behaviour (focus trap, Escape, restore,
// one-create-in-flight); this view is pure props → markup. All text
// is inert data.
import { createElement, type ReactElement } from 'react';
import { X } from 'lucide-react';
import type { TaskTemplateView, NewTaskFields } from './task-templates.ts';
import { btnClass } from './primitives-view.ts';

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
  onClose: () => void;
}

export function NewTaskDialog({
  fields, templates, templateId, submitting, error, onFieldChange, onTemplateChange, onSubmit, onSaveDraft, onClose,
}: NewTaskDialogProps): ReactElement {
  const field = (
    key: 'title' | 'objective' | 'acceptanceCriteria' | 'scopeIn' | 'scopeOut' | 'id',
    label: string,
    control: 'input' | 'textarea',
  ): ReactElement => {
    const controlId = `new-task-${key}`;
    const common = {
      id: controlId,
      value: fields[key],
      disabled: submitting,
      onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
        onFieldChange({ [key]: e.target.value } as Partial<NewTaskFields>),
    };
    return h(
      'div',
      { key, className: 'field' },
      h('label', { htmlFor: controlId }, label),
      control === 'input' ? h('input', { ...common, type: 'text' }) : h('textarea', common),
    );
  };

  return h(
    'div',
    { className: 'sheet-root' },
    h('div', { className: 'sheet-overlay', 'aria-hidden': 'true', onClick: onClose }),
    h(
      'form',
      {
        className: 'new-task-content br-glass',
        role: 'dialog',
        'aria-modal': 'true',
        'aria-labelledby': 'new-task-heading',
        onSubmit: (e: React.FormEvent) => { e.preventDefault(); onSubmit(); },
      },
      h(
        'div',
        { className: 'sheet-head' },
        h(
          'div',
          null,
          h('h2', { id: 'new-task-heading' }, 'New task'),
          h('p', { className: 'sheet-subtitle' }, 'Pick a template to pre-fill the draft, then create it.'),
        ),
        h(
          'button',
          { type: 'button', 'aria-label': 'Close new task dialog', className: 'sheet-close', onClick: onClose },
          h(X, { size: 18, 'aria-hidden': 'true' }),
        ),
      ),
      error
        ? h('p', { key: 'error', role: 'alert', className: 'new-task-error' }, error)
        : null,
      h(
        'div',
        { key: 'template', className: 'field' },
        h('label', { htmlFor: 'new-task-template' }, 'Template'),
        h(
          'select',
          {
            id: 'new-task-template',
            value: templateId,
            disabled: submitting,
            onChange: (e: React.ChangeEvent<HTMLSelectElement>) => onTemplateChange(e.target.value),
          },
          h('option', { value: '' }, 'Blank task'),
          templates.map((t) => h('option', { key: t.id, value: t.id }, `${t.title} — ${t.description}`)),
        ),
      ),
      field('title', 'Title', 'input'),
      field('objective', 'Objective', 'textarea'),
      field('acceptanceCriteria', 'Acceptance criteria', 'textarea'),
      field('scopeIn', 'Scope in (optional)', 'textarea'),
      field('scopeOut', 'Scope out (optional)', 'textarea'),
      field('id', 'Task id (generated when blank)', 'input'),
      h(
        'div',
        { key: 'actions', className: 'new-task-actions' },
        h(
          'button',
          { type: 'submit', className: btnClass('primary'), disabled: submitting },
          submitting ? 'Creating…' : 'Create task',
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
          { type: 'button', disabled: submitting, onClick: onClose },
          'Cancel',
        ),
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
