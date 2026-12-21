// New-task dialog container (M11-04, DW-003/DW-021/DW-024;
// ADR-041/019/018): owns the template catalogue fetch, the draft
// fields, and the dialog behaviour — focus moved in on open,
// trapped while open, Escape closes without creating, focus
// restored to the opener on close (the `tasks-sheet.tsx` pattern).
// Submit sends exactly one `POST /v1/tasks`; success closes and the
// caller reloads the list (no second create); a refusal shows the
// server message and keeps every edit. The markup is the JSX-free
// `NewTaskDialog` in `task-dialog-view.ts`.
import { useCallback, useEffect, useRef, useState, type ReactElement } from 'react';
import { createTask, listSpecChanges, listTaskTemplates } from './api.ts';
import {
  BLANK_FIELDS,
  fillFieldsFromTemplate,
  generateTaskId,
  isValidChangeName,
  newTaskBody,
  templateBody,
  templateIdFromTitle,
  type ChangeSummaryView,
  type NewTaskFields,
  type TaskTemplateView,
} from './task-templates.ts';
import { NewTaskDialog } from './task-dialog-view.ts';
import { createUserTemplate, removeUserTemplate, updateUserTemplate } from './template-api.ts';

const FOCUSABLE = 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

export interface NewTaskDialogContainerProps {
  projectId: string;
  onClose: () => void;
  /** Called with the created task id after a successful create. */
  onCreated: (taskId: string) => void;
}

export function NewTaskDialogContainer({ projectId, onClose, onCreated }: NewTaskDialogContainerProps): ReactElement {
  const [fields, setFields] = useState<NewTaskFields>(BLANK_FIELDS);
  const [templates, setTemplates] = useState<TaskTemplateView[]>([]);
  // OpenSpec changes for the picker (R-U03b): metadata from the project
  // tree (`GET /v1/spec/changes`), fetched alongside the templates.
  const [changes, setChanges] = useState<ChangeSummaryView[]>([]);
  const [templateId, setTemplateId] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const rootRef = useRef<HTMLFormElement | null>(null);
  const returnFocusRef = useRef<Element | null>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const submittingRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const result = await listTaskTemplates();
      if (!cancelled && result.ok) setTemplates(result.value.rows);
    })();
    void (async () => {
      const result = await listSpecChanges(projectId);
      if (!cancelled && result.ok) setChanges(result.value);
    })();
    return () => { cancelled = true; };
  }, [projectId]);

  // Focus management: move focus in on open, trap Tab, Escape closes
  // (without creating), restore focus to the opener on unmount.
  useEffect(() => {
    returnFocusRef.current = document.activeElement;
    const root = rootRef.current;
    const focusables = root
      ? Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => !el.hasAttribute('disabled'))
      : [];
    const first = focusables[0];
    if (first) first.focus();
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeRef.current();
        return;
      }
      if (e.key !== 'Tab' || !root) return;
      const els = Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE))
        .filter((el) => !el.hasAttribute('disabled'));
      if (els.length === 0) return;
      const head = els[0]!;
      const tail = els[els.length - 1]!;
      if (e.shiftKey && document.activeElement === head) {
        e.preventDefault();
        tail.focus();
      } else if (!e.shiftKey && document.activeElement === tail) {
        e.preventDefault();
        head.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      const target = returnFocusRef.current;
      if (target instanceof HTMLElement) target.focus();
      returnFocusRef.current = null;
    };
  }, []);

  const onFieldChange = useCallback((patch: Partial<NewTaskFields>) => {
    setFields((prev) => ({ ...prev, ...patch }));
  }, []);

  const onTemplateChange = useCallback((id: string) => {
    setTemplateId(id);
    if (id === '') return;
    const template = templates.find((t) => t.id === id);
    if (template) setFields((prev) => fillFieldsFromTemplate(template, prev));
  }, [templates]);

  // Own templates (custom-task-templates): one write, then reload the list
  // so the picker shows it. A refusal shows the server message verbatim and
  // keeps every edit.
  const reloadTemplates = useCallback(async () => {
    const result = await listTaskTemplates();
    if (result.ok) setTemplates(result.value.rows);
  }, []);

  const writeTemplate = useCallback(async (kind: 'save' | 'update' | 'delete') => {
    if (submittingRef.current) return;
    if (kind !== 'delete' && fields.title.trim() === '') {
      setNotice(null);
      setError('A template needs a title');
      return;
    }
    submittingRef.current = true;
    setSubmitting(true);
    setError(null);
    setNotice(null);
    const id = kind === 'save' ? templateIdFromTitle(fields.title) : templateId;
    const result = kind === 'save'
      ? await createUserTemplate(templateBody(id, fields))
      : kind === 'update'
        ? await updateUserTemplate(id, templateBody(id, fields))
        : await removeUserTemplate(id);
    submittingRef.current = false;
    setSubmitting(false);
    if (!result.ok) {
      setError(result.serverMessage ?? result.failure.message);
      return;
    }
    await reloadTemplates();
    if (kind === 'delete') {
      setTemplateId('');
      setNotice(`Deleted template ${id}`);
    } else {
      setTemplateId(id);
      setNotice(kind === 'save' ? `Saved template ${id}` : `Updated template ${id}`);
    }
  }, [fields, templateId, reloadTemplates]);

  const pickedUser = templates.find((t) => t.id === templateId)?.source === 'user';

  const submit = useCallback(async (asDraft: boolean) => {
    if (submittingRef.current) return; // one create in flight, never two
    // OpenSpec link (R-U03b): a change name is required on every manual
    // create — refuse locally with the same words the server uses, so
    // the edits stay put either way.
    if (!isValidChangeName(fields.changeName)) {
      setError('OpenSpec change is required (name it ^[a-z0-9][a-z0-9-]*$ — every new task names its change)');
      return;
    }
    const id = fields.id.trim() !== '' ? fields.id.trim() : generateTaskId(fields.title, String(Date.now()).slice(-6));
    const effective: NewTaskFields = { ...fields, id };
    submittingRef.current = true;
    setSubmitting(true);
    setError(null);
    const result = await createTask(newTaskBody(projectId, effective, asDraft ? { draftHeld: true } : undefined));
    submittingRef.current = false;
    setSubmitting(false);
    if (result.ok) {
      onCreated(result.value.id);
      onClose();
    } else {
      // Refusal: show the server message; the edits stay untouched.
      setError(result.serverMessage ?? result.failure.message);
    }
  }, [fields, projectId, onClose, onCreated]);

  return (
    <div ref={(el) => { rootRef.current = el?.querySelector('form') ?? null; }}>
      <NewTaskDialog
        fields={fields}
        templates={templates}
        templateId={templateId}
        submitting={submitting}
        error={error}
        onFieldChange={onFieldChange}
        onTemplateChange={onTemplateChange}
        onSubmit={() => void submit(false)}
        onSaveDraft={() => void submit(true)}
        changes={changes}
        onSaveTemplate={() => void writeTemplate('save')}
        {...(pickedUser ? { onUpdateTemplate: () => void writeTemplate('update'), onDeleteTemplate: () => void writeTemplate('delete') } : {})}
        notice={notice}
        onClose={onClose}
      />
    </div>
  );
}
