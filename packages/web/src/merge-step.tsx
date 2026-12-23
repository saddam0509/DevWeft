// Merge step for integrated tasks (web-only-journey; ADR-028 kept): DevWeft
// never writes the target branch, so the page hands the person the exact git
// command, can type it into a project shell in the web terminal (they press
// Enter), and then records the approval through approve-merge.
import { useEffect, useState } from 'react';
import { getJsonShared, postJson } from './api.ts';
import { btnClass } from './primitives-view.ts';

export const mergeCommand = (target: string): string => `git checkout ${target} && git merge --ff-only ai/integration`;

export function MergeStep({ taskId, projectId, onDone }: { taskId: string; projectId: string; onDone: () => void }) {
  const [target, setTarget] = useState('main');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    void getJsonShared('/v1/projects').then((r) => {
      if (!r.ok) return;
      const row = ((r.value as { rows?: Array<{ id: string; targetBranch?: string }> }).rows ?? []).find((p) => p.id === projectId);
      if (row?.targetBranch) setTarget(row.targetBranch);
    });
  }, [projectId]);

  const command = mergeCommand(target);
  const openTerminal = async () => {
    setBusy(true);
    const made = await postJson('/v1/sessions', { projectId, agentId: 'shell' });
    const id = made.ok ? (made.value as { session?: { id?: string } }).session?.id : undefined;
    if (id === undefined) { setBusy(false); setMessage(made.ok ? 'The shell session did not start.' : made.serverMessage ?? made.failure.message); return; }
    // Typed, not run: the person reads it and presses Enter.
    await postJson(`/v1/sessions/${encodeURIComponent(id)}/input`, { text: command });
    window.location.hash = `#/agents/sessions/${encodeURIComponent(id)}`;
  };
  const approve = async () => {
    setBusy(true);
    const r = await postJson(`/v1/tasks/${encodeURIComponent(taskId)}/approve-merge`, {});
    setBusy(false);
    if (r.ok) { setMessage(null); onDone(); } else setMessage(r.serverMessage ?? r.failure.message);
  };

  return (
    <div className="merge-step" aria-label="Merge into the target branch">
      <strong>Merge into {target}</strong>
      <p className="note">DevWeft never writes {target}. Merge <code>ai/integration</code> yourself, then approve.</p>
      <code className="merge-step-cmd">{command}</code>
      <button type="button" className={btnClass('secondary', 'btn-sm')} disabled={busy} onClick={() => void openTerminal()}>Open terminal with this command</button>
      <button type="button" className={btnClass('primary', 'btn-sm')} disabled={busy} onClick={() => void approve()}>Approve merge</button>
      {message ? <p role="alert" className="review-refusal">{message}</p> : null}
    </div>
  );
}
