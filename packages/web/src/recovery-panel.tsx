// Store recovery panel (store recovery follow-ups): read-only health and the
// pre-migration snapshots beside the store. Restoring is deliberately not a
// button here — the controller holds the store, so the panel shows the exact
// command to run with the controller stopped. Reuses the pk-* panel styles.
import { useCallback, useEffect, useState } from 'react';
import { buildRecoveryView, type RecoveryHealthView } from './recovery-view.ts';
import { btnClass } from './primitives-view.ts';

async function getJson<T>(path: string): Promise<T> {
  const res = await fetch(path, { credentials: 'same-origin', headers: { accept: 'application/json' } });
  if (!res.ok) throw new Error(`request failed (${res.status})`);
  return (await res.json()) as T;
}

function checkClass(state: 'ok' | 'warn' | 'fail'): string {
  return state === 'ok' ? 'pk-chip pk-chip-active' : state === 'warn' ? 'pk-chip pk-chip-tier' : 'pk-chip pk-chip-error';
}

export function RecoveryPanel() {
  const [view, setView] = useState<RecoveryHealthView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const payload = await getJson<unknown>('/v1/recovery');
      setView(buildRecoveryView(payload));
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
    <section className="pk-panel" aria-labelledby="recovery-panel-title">
      <header className="pk-head">
        <div>
          <h2 id="recovery-panel-title" className="pk-title">Store recovery</h2>
          <p className="ov-muted pk-sub">
            Your store is copied before every schema upgrade. This view is read-only and never changes the store.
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
              <code>{view.storeFile}</code> · {view.schemaLabel} · {view.sizeLabel}
            </p>
            <p className="ov-muted">{view.countsLabel}</p>
          </div>

          <ul className="pk-grid" aria-label="Store checks">
            {view.checks.map((check) => (
              <li key={check.label} className="pk-card">
                <div className="pk-card-top">
                  <span className="pk-card-id">{check.label}</span>
                  <span className={checkClass(check.state)}>{check.state}</span>
                </div>
                <p className="ov-muted pk-card-meta">{check.detail}</p>
              </li>
            ))}
          </ul>

          {view.problems.length > 0 && (
            <div className="pk-banner pk-banner-error" role="alert">
              <ul className="pk-plan-list">
                {view.problems.map((problem) => <li key={problem}>{problem}</li>)}
              </ul>
            </div>
          )}

          <h3 className="pk-section-title">Pre-migration snapshots</h3>
          {view.snapshots.length === 0 ? (
            <p className="ov-muted">{view.snapshotsEmptyText}</p>
          ) : (
            <ul className="pk-profile-grid" aria-label="Pre-migration snapshots">
              {view.snapshots.map((snapshot) => (
                <li key={snapshot.file} className="pk-profile">
                  <div className="pk-profile-head">
                    <span className="pk-profile-name">schema v{snapshot.version}</span>
                    <span className={snapshot.verified ? 'pk-chip pk-chip-active' : 'pk-chip pk-chip-error'}>{snapshot.state}</span>
                  </div>
                  <p className="ov-muted pk-profile-packs">
                    {snapshot.createdLabel} · {snapshot.sizeLabel}
                  </p>
                  <code className="pk-digest">{snapshot.file}</code>
                </li>
              ))}
            </ul>
          )}

          <p className="ov-muted pk-note">
            To restore: stop the controller (Ctrl-C in <code>devweft serve</code>), then run{' '}
            <code>devweft backup verify &lt;snapshot&gt;</code> and <code>{view.restoreCommand}</code>.
            {view.snapshots.some((s) => s.verified) ? '' : ' No verified snapshot exists yet.'}
          </p>
          <p className="ov-muted pk-note">{view.evidenceNote}</p>
        </>
      )}
    </section>
  );
}
