// Merge step for integrated tasks (web-only-journey, one-click-merge; ADR-028
// amendment 2026-12-23): one confirmed click asks the controller to merge
// ai/integration into the target branch and approve the merged tasks. The
// git command stays available to run by hand in the web terminal.
import { useEffect, useState } from 'react';
import { getJsonShared, getMergePreview, postJson, type MergePreview } from './api.ts';
import { UndoIntegration } from './auto-integrate.ts';
import { withReconfirm } from './phone.ts';
import { btnClass } from './primitives-view.ts';

export const mergeCommand = (target: string): string => `git checkout ${target} && git merge --ff-only ai/integration`;

export function MergeStep({ taskId, projectId, onDone, onUndone }: { taskId: string; projectId: string; onDone: () => void; onUndone?: (text: string) => void }) {
  const [target, setTarget] = useState('main');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [manual, setManual] = useState(false);
  const [preview, setPreview] = useState<MergePreview | null>(null);
  const openConfirm = async () => {
    setBusy(true);
    const p = await getMergePreview(projectId);
    setBusy(false);
    setPreview(p);
    if (p === null) setMessage('Could not read ai/integration. Try again.');
    else if (!p.sha) setMessage('Nothing to merge: ai/integration does not exist.');
    setConfirming(!!p?.sha);
  };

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
    const r = await withReconfirm('approve-merge', (h) => postJson(`/v1/tasks/${encodeURIComponent(taskId)}/approve-merge`, {}, h));
    setBusy(false);
    if (r.ok) { setMessage(null); onDone(); } else setMessage(r.serverMessage ?? r.failure.message);
  };

  const mergeNow = async () => {
    setBusy(true);
    setConfirming(false);
    const r = await withReconfirm('merge-integration', (h) => postJson(`/v1/projects/${encodeURIComponent(projectId)}/merge-integration`, preview?.sha ? { expectedSha: preview.sha } : {}, h));
    setBusy(false);
    if (r.ok) {
      const skipped = (r.value as { skipped?: Array<{ taskId: string; reason: string }> }).skipped ?? [];
      if (skipped.length > 0) {
        setMessage(`Merged into ${target}. Not approved: ${skipped.map((s) => s.taskId).join(', ')} — ${skipped[0]?.reason ?? ''}`);
      } else {
        setMessage(null);
      }
      onDone();
    } else {
      setMessage(r.serverMessage ?? r.failure.message);
      if (r.code === 'integration-moved') await openConfirm();
    }
  };

  return (
    <div className="merge-step" aria-label="Merge into the target branch">
      <strong>Merge into {target}</strong>
      <p className="note">Merges everything integrated in <code>ai/integration</code> into {target} and approves the merged tasks.</p>
      {confirming ? (
        <div className="merge-step-confirm" role="group" aria-label="Confirm merge">
          <p className="note">Merge ai/integration into {target} in this project's repository? Uncommitted changes or conflicts stop it with nothing changed.</p>
          {preview?.sha ? <p className="note">Commit <code>{preview.sha.slice(0, 7)}</code>{preview.tasks.length > 0 ? ` · ${preview.tasks.map((t) => t.id).join(', ')}` : ''}</p> : null}
          <button type="button" className={btnClass('primary', 'btn-sm')} autoFocus disabled={busy} onClick={() => void mergeNow()}>{busy ? 'Merging…' : `Merge into ${target}`}</button>
          <button type="button" className={btnClass('ghost', 'btn-sm')} disabled={busy} onClick={() => setConfirming(false)}>Cancel</button>
        </div>
      ) : (
        <button type="button" className={btnClass('primary', 'btn-sm')} disabled={busy} onClick={() => { setMessage(null); void openConfirm(); }}>{busy ? 'Merging…' : `Merge into ${target}`}</button>
      )}
      <button type="button" className={btnClass('ghost', 'btn-sm')} aria-expanded={manual} onClick={() => setManual(!manual)}>{manual ? 'Hide manual merge' : 'Merge by hand instead'}</button>
      {manual ? (
        <>
          <code className="merge-step-cmd">{command}</code>
          <button type="button" className={btnClass('secondary', 'btn-sm')} disabled={busy} onClick={() => void openTerminal()}>Open terminal with this command</button>
          <button type="button" className={btnClass('secondary', 'btn-sm')} disabled={busy} onClick={() => void approve()}>Approve merge</button>
        </>
      ) : null}
      {onUndone ? <UndoIntegration taskId={taskId} onDone={onUndone} /> : null}
      {message ? <p role="alert" className="review-refusal">{message}</p> : null}
    </div>
  );
}
