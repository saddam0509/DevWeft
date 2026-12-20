// Architect plan panel (architect-tiers): read-only view of the active
// architect, its model step and the hand-back time, from
// `GET /v1/architecture`. The same facts `devweft architect status` prints.
import { useCallback, useEffect, useState } from 'react';
import { buildArchitectureView, type ArchitecturePlanView } from './architecture-view.ts';
import { btnClass } from './primitives-view.ts';

async function getJson<T>(path: string): Promise<T> {
  const res = await fetch(path, { credentials: 'same-origin', headers: { accept: 'application/json' } });
  if (!res.ok) throw new Error(`request failed (${res.status})`);
  return (await res.json()) as T;
}

export function ArchitecturePanel() {
  const [view, setView] = useState<ArchitecturePlanView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const payload = await getJson<unknown>('/v1/architecture');
      setView(buildArchitectureView(payload));
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  return (
    <section className="pk-panel" aria-labelledby="architecture-panel-title">
      <header className="pk-head">
        <div>
          <h2 id="architecture-panel-title" className="pk-title">Architect plan</h2>
          <p className="ov-muted pk-sub">
            Who plans, which model step it uses, and when a backup hands the role back. Read-only.
          </p>
        </div>
        <button type="button" className={btnClass('secondary')} onClick={() => void reload()} disabled={loading}>
          {loading ? 'Checking…' : 'Check again'}
        </button>
      </header>

      {error !== null && <div className="pk-banner pk-banner-error" role="alert">{error}</div>}

      {view === null ? (
        <div className="pk-skeleton" aria-hidden="true">
          <div className="pk-skel-card" />
          <div className="pk-skel-card" />
        </div>
      ) : (
        <>
          <div className="pk-banner" role="status">
            <strong>{view.headline}</strong>
            <p className="ov-muted">
              source: <code>{view.sourceLabel}</code> · {view.weightLabel} · {view.stepLabel}
            </p>
          </div>

          <ul className="pk-grid" aria-label="Architect plan">
            <li className="pk-card">
              <div className="pk-card-top">
                <span className="pk-card-id">Active architect</span>
                <span className={view.stateLabel === 'backup' ? 'pk-chip pk-chip-tier' : 'pk-chip pk-chip-active'}>
                  {view.stateLabel}
                </span>
              </div>
              <p className="ov-strong">{view.activeLabel}</p>
              <p className="ov-muted pk-card-meta">{view.modelLabel}</p>
            </li>
            <li className="pk-card">
              <div className="pk-card-top">
                <span className="pk-card-id">Hand-back</span>
              </div>
              <p className="ov-muted pk-card-meta">
                {view.handbackLabel ?? 'The primary is active; no hand-back is pending.'}
              </p>
            </li>
            {view.reviewerLabel !== null && (
              <li className="pk-card">
                <div className="pk-card-top">
                  <span className="pk-card-id">Reviewer</span>
                </div>
                <p className="ov-muted pk-card-meta">{view.reviewerLabel}</p>
              </li>
            )}
            {view.workersLabel !== null && (
              <li className="pk-card">
                <div className="pk-card-top">
                  <span className="pk-card-id">Workers</span>
                </div>
                <p className="ov-muted pk-card-meta">{view.workersLabel}</p>
              </li>
            )}
          </ul>

          {view.note !== null && <p className="ov-muted pk-note">{view.note}</p>}
          {view.problems.length > 0 && (
            <div className="pk-banner pk-banner-error" role="alert">
              <ul className="pk-plan-list">
                {view.problems.map((problem) => <li key={problem}>{problem}</li>)}
              </ul>
            </div>
          )}
        </>
      )}
    </section>
  );
}
