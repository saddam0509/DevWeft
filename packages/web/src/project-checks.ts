// Automatic checks card (task-acceptance-gate): the project's confirmed check
// commands, run before a task goes to review. JSX-free like quality-stack.ts.
import { createElement as h, useEffect, useState, type ReactElement } from 'react';
import { detectProjectChecks, getProjectChecks, putProjectChecks, type ProjectCheck, type ProjectChecksState } from './api.ts';
import { btnClass } from './primitives-view.ts';

/** One editable row: the command as the text the user types. */
export interface CheckDraft { name: string; text: string }

// shortcut: splits on whitespace, so quoted arguments are not kept; upgrade to a shell-words parser when a project needs them.
export const splitCommand = (text: string): string[] => text.trim().split(/\s+/).filter((x) => x !== '');
export const minutesToMs = (minutes: number): number => Math.round(Math.min(60, Math.max(1, minutes)) * 60000);
export const savedMessage = (checks: readonly ProjectCheck[]): string => (checks.length === 0 ? 'Automatic checks are off.' : 'Saved.');
export const draftsOf = (checks: readonly ProjectCheck[]): CheckDraft[] => checks.map((c) => ({ name: c.name, text: c.command.join(' ') }));
const same = (a: readonly CheckDraft[], b: readonly CheckDraft[]): boolean =>
  a.length === b.length && a.every((d, i) => d.name === b[i]!.name && splitCommand(d.text).join(' ') === splitCommand(b[i]!.text).join(' '));

export interface ProjectChecksViewProps {
  saved: ProjectChecksState | null;
  drafts: CheckDraft[];
  minutes: number;
  aiReview: boolean;
  canWrite: boolean;
  busy: boolean;
  message: { ok: boolean; text: string } | null;
  onDetect: () => void;
  onEdit: (index: number, text: string) => void;
  onRemove: (index: number) => void;
  onMinutes: (minutes: number) => void;
  onAiReview: (on: boolean) => void;
  onSave: () => void;
}

export function ProjectChecksView(p: ProjectChecksViewProps): ReactElement {
  const off = !p.canWrite || p.busy;
  const dirty = p.saved !== null && (!same(p.drafts, draftsOf(p.saved.checks)) || minutesToMs(p.minutes) !== p.saved.timeoutMs || p.aiReview !== p.saved.aiReview);
  const turnsOff = p.saved !== null && p.saved.checks.length > 0 && p.drafts.length === 0;
  const canSave = p.drafts.length > 0 || turnsOff;
  const status = p.saved === null ? 'Loading…'
    : p.saved.confirmedAt !== null ? `Confirmed ${new Date(p.saved.confirmedAt).toLocaleString()}.`
      : p.drafts.length > 0 ? 'Not confirmed yet: nothing runs until you press Save and confirm.' : null;
  return h('div', { className: 'ov-entry checks-card', role: 'region', 'aria-label': 'Automatic checks' },
    h('h3', { className: 'ov-label ov-caps' }, 'Automatic checks'),
    h('p', { className: 'ov-muted' }, "DevWeft runs these commands in the task's folder before a task goes to review. A failing check goes back to the worker, twice at most; after that the task waits for you."),
    p.drafts.length === 0 ? h('p', { className: 'ov-muted' }, 'No checks yet. Press Detect checks to find them in this project.') : null,
    ...p.drafts.map((d, i) => h('div', { key: d.name, className: 'qs-row' },
      h('span', { className: 'qs-name' }, d.name),
      h('input', { className: 'input', type: 'text', value: d.text, 'aria-label': `Command for ${d.name}`, disabled: off, onChange: (e: { target: { value: string } }) => p.onEdit(i, e.target.value) }),
      h('button', { type: 'button', className: btnClass('secondary', 'btn-sm'), disabled: off, onClick: () => p.onRemove(i) }, 'Remove'))),
    h('label', { className: 'run-settings-field' }, h('span', null, 'Time limit per check (minutes)'),
      h('input', { className: 'input', type: 'number', min: 1, max: 60, value: p.minutes, disabled: off, onChange: (e: { target: { value: string } }) => p.onMinutes(Number(e.target.value)) })),
    h('label', { className: 'qs-row' },
      h('input', { type: 'checkbox', checked: p.aiReview, disabled: off, onChange: (e: { target: { checked: boolean } }) => p.onAiReview(e.target.checked) }),
      h('span', null, 'Also ask the reviewer model for a second opinion (off by default)')),
    h('div', { className: 'qs-row' },
      h('button', { type: 'button', className: btnClass('secondary', 'btn-sm'), disabled: off, onClick: p.onDetect }, 'Detect checks'),
      h('button', { type: 'button', className: btnClass('primary', 'btn-sm'), disabled: off || !canSave, onClick: p.onSave }, turnsOff ? 'Turn off checks' : 'Save and confirm')),
    status !== null ? h('p', { className: 'ov-muted', role: 'status' }, status) : null,
    dirty ? h('p', { className: 'ov-muted' }, 'Unsaved changes.') : null,
    p.canWrite ? null : h('p', { className: 'note' }, 'Your session is read-only — changing checks needs operate scope.'),
    p.message !== null ? h('p', { role: p.message.ok ? 'status' : 'alert', className: p.message.ok ? 'ov-muted' : 'review-refusal' }, p.message.text) : null);
}

export function ProjectChecks({ projectId, canWrite }: { projectId: string; canWrite: boolean }): ReactElement {
  const [saved, setSaved] = useState<ProjectChecksState | null>(null);
  const [drafts, setDrafts] = useState<CheckDraft[]>([]);
  const [minutes, setMinutes] = useState(10);
  const [aiReview, setAiReview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const load = (v: ProjectChecksState): void => { setSaved(v); setDrafts(draftsOf(v.checks)); setMinutes(Math.round(v.timeoutMs / 60000)); setAiReview(v.aiReview); };
  useEffect(() => {
    let live = true;
    setSaved(null); setMessage(null);
    void getProjectChecks(projectId).then((r) => {
      if (!live) return;
      if (r.ok) load(r.value); else setMessage({ ok: false, text: r.serverMessage ?? r.failure.message });
    });
    return () => { live = false; };
  }, [projectId]);
  const detect = async (): Promise<void> => {
    setBusy(true); setMessage(null);
    const r = await detectProjectChecks(projectId);
    setBusy(false);
    if (!r.ok) { setMessage({ ok: false, text: r.serverMessage ?? r.failure.message }); return; }
    setDrafts(draftsOf(r.value.proposed));
    setMessage({ ok: true, text: r.value.proposed.length === 0 ? 'No checks found in this project.' : `Found ${r.value.proposed.length} check(s). Review them, then press Save and confirm.` });
  };
  const save = async (): Promise<void> => {
    setBusy(true); setMessage(null);
    const r = await putProjectChecks(projectId, { checks: drafts.map((d) => ({ name: d.name, command: splitCommand(d.text) })), timeoutMs: minutesToMs(minutes), aiReview });
    setBusy(false);
    if (r.ok) { load(r.value); setMessage({ ok: true, text: savedMessage(r.value.checks) }); } else setMessage({ ok: false, text: r.serverMessage ?? r.failure.message });
  };
  return h(ProjectChecksView, {
    saved, drafts, minutes, aiReview, canWrite, busy, message,
    onDetect: () => void detect(),
    onEdit: (i, text) => setDrafts((ds) => ds.map((d, j) => (j === i ? { ...d, text } : d))),
    onRemove: (i) => setDrafts((ds) => ds.filter((_, j) => j !== i)),
    onMinutes: setMinutes,
    onAiReview: setAiReview,
    onSave: () => void save(),
  });
}
