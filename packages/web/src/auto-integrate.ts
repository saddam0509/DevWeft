// Automatic integration: Settings card and the review wording. JSX-free so tests can render it.
import { createElement as h, useEffect, useState, type ReactElement } from 'react';
import { getAutoIntegrate, sessionScopes, setAutoIntegrate, type AutoIntegration } from './api.ts';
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

export async function readAutoConfirmText(projectId: string): Promise<string> {
  const r = await loadAutoIntegrate(projectId);
  return autoConfirmText(r.ok ? r.enabled : null);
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
