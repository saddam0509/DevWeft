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

const WEIGHTS = ['trivial', 'small', 'standard', 'heavy', 'critical'] as const;

type Weight = typeof WEIGHTS[number];

export function ArchitecturePanel() {
  const [weight, setWeight] = useState<Weight>('standard');
  const [view, setView] = useState<ArchitecturePlanView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async (w: Weight = weight) => {
    setLoading(true);
    setError(null);
    try {
      const payload = await getJson<unknown>(`/v1/architecture?weight=${encodeURIComponent(w)}`);
      setView(buildArchitectureView(payload));
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, [weight]);

  useEffect(() => {
    void reload(weight);
  }, [reload, weight]);

  return (
    <section className="pk-panel" aria-labelledby="architecture-panel-title">
      <header className="pk-head">
        <div>
          <h2 id="architecture-panel-title" className="pk-title">Architect plan</h2>
          <p className="ov-muted pk-sub">
            Who plans, which model step it uses, and when a backup hands the role back. Read-only.
          </p>
        </div>
        {/* WUX-31: label, select and action stay together as one control row. */}
        <div className="pk-controls">
          <label className="ov-muted" htmlFor="arch-weight">Task weight</label>
          <select id="arch-weight" value={weight} onChange={(e) => setWeight(e.target.value as Weight)} disabled={loading}>
            {WEIGHTS.map((w) => <option key={w} value={w}>{w}</option>)}
          </select>
          <button type="button" className={btnClass('secondary')} onClick={() => void reload()} disabled={loading}>
            {loading ? 'Checking…' : 'Check again'}
          </button>
        </div>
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
            {view.stateLabel === null && view.note !== null && <p>{view.note}</p>}
          </div>

          <ul className="pk-grid" aria-label="Architect plan">
            {view.stateLabel !== null && (<>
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
            </>)}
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

          {view.stateLabel !== null && view.note !== null && <p className="ov-muted pk-note">{view.note}</p>}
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
