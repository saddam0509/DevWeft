// Automatic integration: Settings card and the review wording. JSX-free so tests can render it.
import { createElement as h, useEffect, useState, type ReactElement } from 'react';
import { getAutoIntegrate, getPinnedDiff, sessionScopes, setAutoIntegrate, undoIntegration, type AutoIntegration } from './api.ts';
import { btnClass } from './primitives-view.ts';
import { withReconfirm } from './phone.ts';

export const AUTO_LABEL = 'Integrate automatically after a passed review';
export const AUTO_HELP = 'Merges the task into ai/integration when you pass its review. Merging into the target branch stays manual.';

export type AutoLoad = { ok: true; enabled: boolean } | { ok: false; error: string };

async function settle(call: Promise<Awaited<ReturnType<typeof setAutoIntegrate>>>): Promise<AutoLoad> {
  const r = await call;
  if (!r.ok) return { ok: false, error: r.serverMessage ?? r.failure.message };
  const enabled = (r.value as { enabled?: unknown } | null)?.enabled;
  return typeof enabled === 'boolean' ? { ok: true, enabled } : { ok: false, error: 'The controller sent an unexpected answer.' };
}

export const loadAutoIntegrate = (projectId: string): Promise<AutoLoad> => settle(getAutoIntegrate(projectId));

export const changeAutoIntegrate = (projectId: string, enabled: boolean): Promise<AutoLoad> =>
  settle(enabled ? withReconfirm('auto-integrate-enable', (headers) => setAutoIntegrate(projectId, true, headers)) : setAutoIntegrate(projectId, false));

/** Extra sentence for a pass confirmation; null means the setting is unknown. */
export function autoConfirmText(enabled: boolean | null): string {
  if (enabled === null) return ' The task may also be integrated into ai/integration if automatic integration is on.';
  return enabled ? ' The task will also be integrated into ai/integration.' : '';
}

/** What a pass confirmation promises and which commit it sends. */
export interface PassPlan { note: string; loading?: boolean; headSha?: string; diff?: string }
export const LOADING_PLAN: PassPlan = { note: ' Checking the work…', loading: true };
export const STALE_TEXT = 'The work changed since you looked. Review the reloaded changes, then confirm again.';

export async function loadPassPlan(projectId: string, taskId: string, shown?: { diff: string; headSha: string } | null): Promise<PassPlan> {
  const r = await loadAutoIntegrate(projectId);
  if (!r.ok) return { note: autoConfirmText(null) };
  if (!r.enabled) return { note: '' };
  const pinned = shown ?? await getPinnedDiff(taskId);
  if (!pinned) return { note: ' No pinned diff is available, so the task will be passed without automatic integration.' };
  return { ...pinned, note: `${autoConfirmText(true)} Commit ${pinned.headSha.slice(0, 7)}.` };
}

export const reviewBody = (verdict: 'pass' | 'fail', plan: PassPlan | null | undefined) =>
  ({ command: 'review' as const, verdict, ...(verdict === 'pass' && plan?.headSha ? { headSha: plan.headSha } : {}) });

export const undoText = (taskId: string): string =>
  `Undo the integration of ${taskId}? A revert commit is added to ai/integration and the task becomes rejected. Later work may rely on it even without a declared dependency.`;

export async function sendUndo(taskId: string, reason: string): Promise<{ ok: boolean; text: string }> {
  const r = await withReconfirm('undo-integration', (h) => undoIntegration(taskId, reason.trim(), h));
  if (!r.ok) return { ok: false, text: r.serverMessage ?? r.failure.message };
  return { ok: true, text: `Integration of ${taskId} undone · ${String((r.value as { revertSha?: unknown }).revertSha ?? '').slice(0, 7)}.` };
}

export function UndoIntegration({ taskId, onDone }: { taskId: string; onDone: (text: string) => void }): ReactElement {
  const [reason, setReason] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const send = async (): Promise<void> => {
    setBusy(true); setError(null);
    const r = await sendUndo(taskId, reason ?? '');
    setBusy(false);
    if (r.ok) onDone(r.text); else setError(r.text);
  };
  if (reason === null) return h('button', { type: 'button', className: btnClass('secondary', 'btn-sm'), onClick: () => { setReason(''); setError(null); } }, 'Undo integration');
  return h('div', { className: 'lc-confirm', role: 'group', 'aria-label': 'Confirm undo' },
    h('p', null, undoText(taskId)),
    h('textarea', { className: 'lc-note-input', 'aria-label': 'Reason for undoing', placeholder: 'Why undo it?', maxLength: 1000, autoFocus: true, value: reason, onChange: (e: { target: { value: string } }) => setReason(e.target.value) }),
    h('p', null,
      h('button', { type: 'button', className: btnClass('primary', 'btn-sm'), disabled: busy || reason.trim() === '', onClick: () => void send() }, busy ? 'Sending…' : 'Confirm undo'), ' ',
      h('button', { type: 'button', className: btnClass('secondary', 'btn-sm'), disabled: busy, onClick: () => setReason(null) }, 'Cancel')),
    error ? h('p', { role: 'alert', className: 'review-refusal' }, error) : null);
}

export function reviewResultText(taskId: string, result: { status: string; autoIntegration?: AutoIntegration | undefined }): string {
  const auto = result.autoIntegration;
  if (auto?.status === 'integrated') return `Review passed for ${taskId} and integrated automatically into ai/integration · ${auto.mergeSha.slice(0, 7)}.`;
  if (auto?.status === 'refused') return `Review passed for ${taskId}, but integration did not happen: ${auto.message}`;
  return `Local review recorded for ${taskId}: ${result.status}.`;
}

export function AutoIntegrateView(p: { enabled: boolean | null; canWrite: boolean; busy: boolean; error: string | null; onChange: (on: boolean) => void }): ReactElement {
  return h('div', { className: 'ov-entry checks-card', role: 'region', 'aria-label': 'Automatic integration' },
    h('h3', { className: 'ov-label ov-caps' }, 'Automatic integration'),
    p.enabled === null
      ? (p.error === null ? h('p', { className: 'ov-muted' }, 'Loading…') : null)
      : h('label', { className: 'qs-row' },
        h('input', { type: 'checkbox', checked: p.enabled, disabled: !p.canWrite || p.busy, onChange: (e: { target: { checked: boolean } }) => p.onChange(e.target.checked) }),
        h('span', null, AUTO_LABEL)),
    h('p', { className: 'ov-muted' }, AUTO_HELP),
    p.canWrite ? null : h('p', { className: 'note' }, 'Your session is read-only — changing this needs operate scope.'),
    p.error !== null ? h('p', { role: 'alert', className: 'review-refusal' }, p.error) : null);
}

export function AutoIntegrate({ projectId }: { projectId: string }): ReactElement {
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [canWrite, setCanWrite] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const apply = (r: AutoLoad): void => { if (r.ok) { setEnabled(r.enabled); setError(null); } else setError(r.error); };
  useEffect(() => {
    let live = true;
    void sessionScopes().then((s) => { if (live) setCanWrite(s.includes('local') || s.includes('operate')); });
    void loadAutoIntegrate(projectId).then((r) => { if (live) apply(r); });
    return () => { live = false; };
  }, [projectId]);
  const change = async (on: boolean): Promise<void> => {
    setBusy(true); setError(null);
    apply(await changeAutoIntegrate(projectId, on));
    setBusy(false);
  };
  return h(AutoIntegrateView, { enabled, canWrite, busy, error, onChange: (on) => void change(on) });
}
