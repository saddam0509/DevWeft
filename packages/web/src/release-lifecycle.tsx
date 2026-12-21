// Release & Deploy Readiness panel (default-quality-stack-and-deploy-lifecycle):
// read-only view of real gates. Protected-branch merge and production deploy
// stay human actions; nothing here auto-merges or auto-deploys.
import { useEffect, useState } from 'react';
import { getProjectReadiness, type ReadinessView } from './ideation.ts';

export function ReleaseReadinessPanel({ projectId }: { projectId: string }) {
  const [data, setData] = useState<ReadinessView | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    void getProjectReadiness(projectId).then(
      (res) => {
        if (!live) return;
        if (res.ok) setData(res.value);
        else setError(res.message);
      },
      () => { if (live) setError('readiness unavailable — request failed'); },
    );
    return () => { live = false; };
  }, [projectId]);

  return (
    <section className="panel" aria-label="Release and deploy readiness" style={{ padding: 'var(--space-3)', marginTop: 'var(--space-3)' }}>
      <h3 style={{ marginTop: 0 }}>Release &amp; deploy readiness</h3>
      {error ? <p role="alert" className="review-refusal">{error}</p> : null}
      {data === null && error === null ? <p className="note">Loading readiness…</p> : null}
      {data !== null ? (
        <>
          <p role="status" className={data.ready ? 'ok' : 'note'}>
            <strong>{data.ready ? 'Ready for human release steps' : 'Not ready to deploy'}</strong> — {data.summary}
          </p>
          <p className="note">
            Tasks: {data.counts.total} total · {data.counts.running} running · {data.counts.awaitingReview} awaiting review · {data.counts.integrated} integrated.
          </p>
          <ul style={{ listStyle: 'none', padding: 0, display: 'grid', gap: '6px' }}>
            {data.gates.map((g) => (
              <li key={g.id} className="panel" style={{ padding: 'var(--space-2)' }}>
                <strong>{g.label}</strong> — <span className="chip">{g.status}</span>
                <div className="note">{g.detail}</div>
              </li>
            ))}
          </ul>
          <p className="note">
            Repo facts: {data.facts.hasGit ? 'Git repository' : 'no Git repository'}
            {data.facts.branch ? ` on ${data.facts.branch}` : ''} · {data.facts.hasOpenSpec ? 'OpenSpec present' : 'no OpenSpec'} · {data.facts.hasGraphify ? 'Graphify graph present' : 'no Graphify graph'}.
          </p>
          <p className="note">Auto-merge and auto-deploy are always off. Merge and deploy are human-triggered.</p>
        </>
      ) : null}
    </section>
  );
}
