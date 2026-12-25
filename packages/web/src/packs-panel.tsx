// R-Q05 Web UI pack storage and install-profile panel. Read-only until the
// user confirms an apply plan; every mutation goes through the loopback API
// (single-writer controller). Sizes that are unknown render as "unknown".
import { useCallback, useEffect, useState } from 'react';
import { buildPackStorageView, formatBytes, type PackStorageView, type PackStorageViewProfile } from './packs-view.ts';
import { sessionScopes } from './api.ts';
import { btnClass } from './primitives-view.ts';

interface PlanSummary {
  profileId: string;
  profileName: string;
  toAdd: Array<{ id: string; versions: string[]; measuredBytes: number | null }>;
  toKeep: Array<{ id: string; versions: string[]; sharedWith: string[]; measuredBytes: number | null }>;
  missing: Array<{ id: string; reason: string }>;
  toRemove: Array<{ id: string; version: string; blockers: string[] }>;
  blockers: string[];
  staging: { peakStagingBytes: number };
  runtime: { required: boolean; status: string; note: string };
  budget: { note: string };
}

async function getJson<T>(path: string): Promise<T> {
  const res = await fetch(path, { credentials: 'same-origin', headers: { accept: 'application/json' } });
  if (!res.ok) throw new Error(`request failed (${res.status})`);
  return (await res.json()) as T;
}

async function postJson<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(path, {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify(body),
  });
  const parsed = (await res.json().catch(() => null)) as { error?: { message?: string } } | T | null;
  if (!res.ok) {
    const message = parsed && typeof parsed === 'object' && parsed !== null && 'error' in parsed
      ? (parsed as { error?: { message?: string } }).error?.message
      : undefined;
    throw new Error(message ?? `request failed (${res.status})`);
  }
  return parsed as T;
}

export function PackStoragePanel({ onNotice }: { onNotice?: ((message: string) => void) | undefined }) {
  const [view, setView] = useState<PackStorageView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [canWrite, setCanWrite] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [capBusy, setCapBusy] = useState<string | null>(null);
  const [plan, setPlan] = useState<PlanSummary | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const payload = await getJson<unknown>('/v1/packs');
      setView(buildPackStorageView(payload));
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
    void sessionScopes().then((scopes) => setCanWrite(scopes.includes('local')));
  }, [reload]);

  const preview = useCallback(async (profile: PackStorageViewProfile) => {
    setBusy(profile.id);
    setError(null);
    setMessage(null);
    try {
      const res = await postJson<{ plan: PlanSummary }>('/v1/packs/profiles/plan', { id: profile.id });
      setPlan(res.plan);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(null);
    }
  }, []);

  const confirmApply = useCallback(async () => {
    if (!plan) return;
    setBusy(plan.profileId);
    setError(null);
    try {
      await postJson('/v1/packs/profiles/apply', { id: plan.profileId, approved: true });
      setMessage(`Applied profile ${plan.profileName}. Learner data is unchanged.`);
      setPlan(null);
      onNotice?.(`Profile ${plan.profileName} applied`);
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(null);
    }
  }, [plan, reload, onNotice]);

  const decideCapability = useCallback(async (prompt: { packId: string; version: string; digest: string; capability: string }, granted: boolean) => {
    const key = `${prompt.packId}\0${prompt.capability}`;
    setCapBusy(key);
    setError(null);
    try {
      await postJson('/v1/packs/grant', {
        id: prompt.packId,
        version: prompt.version,
        digest: prompt.digest,
        capability: prompt.capability,
        decision: granted ? 'granted' : 'denied',
        decidedVia: granted ? 'web-prompt' : 'web-prompt-declined',
      });
      setMessage(`${granted ? 'Granted' : 'Denied'} ${prompt.capability} for ${prompt.packId}.`);
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setCapBusy(null);
    }
  }, [reload]);

  const totals = view?.totals;

  return (
    <section className="pk-panel" aria-labelledby="packs-panel-title">
      {error !== null && <div className="pk-banner pk-banner-error" role="alert">{error}</div>}
      {message !== null && <div className="pk-banner pk-banner-ok" role="status">{message}</div>}

      {view === null ? (
        <div className="pk-skeleton" aria-hidden="true">
          <div className="pk-skel-card" />
          <div className="pk-skel-card" />
          <div className="pk-skel-card" />
        </div>
      ) : (
        <details className="pk-collapse">
          <summary>
            <h2 id="packs-panel-title" className="pk-title">Packs &amp; install profiles</h2>
          </summary>
          <header className="pk-head">
            <div>
              <p className="ov-muted pk-sub">
                Local-first packs stored in your data folder. Nothing is installed by default; learning path packs ship with DevWeft (install them under Learn).
              </p>
            </div>
            <button type="button" className={btnClass('secondary')} onClick={() => void reload()} disabled={loading}>
              {loading ? 'Refreshing…' : 'Refresh'}
            </button>
          </header>

          <div className="pk-stats" role="list" aria-label="Pack storage totals">
            <div className="pk-stat" role="listitem"><span className="pk-stat-label">Packs</span><span className="pk-stat-value">{totals?.packs ?? 0}</span></div>
            {([['Installed', totals?.installedBytes], ['Staging', totals?.stagingBytes], ['User data', totals?.userOwnedBytes]] as const)
              // Unmeasured sizes are hidden rather than shown as "unknown".
              .filter(([, bytes]) => typeof bytes === 'number')
              .map(([label, bytes]) => <div className="pk-stat" role="listitem" key={label}><span className="pk-stat-label">{label}</span><span className="pk-stat-value">{formatBytes(bytes ?? null)}</span></div>)}
          </div>

          {view.empty ? (
            <div className="pk-empty">
              <div className="pk-empty-orb" aria-hidden="true" />
              <p className="pk-empty-title">No packs installed yet</p>
              <p className="ov-muted">Install a local pack folder with <code>devweft pack install --from &lt;folder&gt;</code>. Essential needs none of them.</p>
            </div>
          ) : (
            <ul className="pk-grid" aria-label="Installed packs">
              {view.packs.map((p) => (
                <li key={`${p.id}@${p.version}`} className="pk-card">
                  <div className="pk-card-top">
                    <span className="pk-card-id">{p.id}</span>
                    <span className={`pk-chip pk-chip-${p.state}`}>{p.state}</span>
                  </div>
                  <div className="pk-card-meta">
                    <span>v{p.version}</span>
                    <span>{formatBytes(p.measuredBytes)}</span>
                    <span className="pk-chip pk-chip-tier">{p.tier}</span>
                  </div>
                  <code className="pk-digest">{p.digest.slice(0, 16)}</code>
                  {p.capabilityPrompts.length > 0 && (
                    <ul className="pk-prompts" aria-label={`Capability prompts for ${p.id}`}>
                      {p.capabilityPrompts.map((prompt) => {
                        const key = `${prompt.packId}\0${prompt.capability}`;
                        const busyThis = capBusy === key;
                        return (
                          <li key={key} className="pk-prompt">
                            <span className="pk-prompt-cap">{prompt.capability}</span>
                            <span className="ov-muted pk-prompt-effect">{prompt.effect} ({prompt.via})</span>
                            <div className="pk-prompt-actions">
                              <button type="button" className={btnClass('primary')} disabled={!canWrite || busyThis} onClick={() => void decideCapability(prompt, true)}>
                                {busyThis ? '…' : 'Grant'}
                              </button>
                              <button type="button" className={btnClass('secondary')} disabled={!canWrite || busyThis} onClick={() => void decideCapability(prompt, false)}>
                                Deny
                              </button>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
          )}

          <h3 className="pk-section-title">Install profiles</h3>
          <ul className="pk-profile-grid" aria-label="Install profiles">
            {view.profiles.map((profile) => (
              <li key={profile.id} className={`pk-profile${profile.applied ? ' pk-profile-applied' : ''}`}>
                <div className="pk-profile-head">
                  <span className="pk-profile-name">{profile.name}</span>
                  {profile.applied && <span className="pk-chip pk-chip-active">applied</span>}
                </div>
                <p className="pk-profile-packs ov-muted">
                  {profile.packs.length === 0 ? 'No packs selected — core only.' : profile.packs.map((p) => `${p.id}${p.shared ? ' (shared)' : ''} ${formatBytes(p.measuredBytes)}`).join(' · ')}
                </p>
                <button
                  type="button"
                  className={btnClass(profile.applied ? 'secondary' : 'primary')}
                  disabled={!canWrite || busy !== null}
                  onClick={() => void preview(profile)}
                >
                  {busy === profile.id ? 'Planning…' : profile.applied ? 'Re-apply plan' : 'Preview apply'}
                </button>
              </li>
            ))}
          </ul>
          {!canWrite && <p className="ov-muted pk-note">Read-only session: applying a profile needs local scope.</p>}

          {plan !== null && (
            <div className="pk-plan" role="dialog" aria-modal="false" aria-labelledby="pk-plan-title">
              <h3 id="pk-plan-title" className="pk-plan-title">Plan: {plan.profileName}</h3>
              <ul className="pk-plan-list">
                {plan.toAdd.map((p) => <li key={`add-${p.id}`}>Add {p.id} v{p.versions.join(', ')} — {formatBytes(p.measuredBytes)}</li>)}
                {plan.toKeep.map((p) => <li key={`keep-${p.id}`}>Keep {p.id} v{p.versions.join(', ')}{p.sharedWith.length > 0 ? ` (shared with ${p.sharedWith.join(', ')})` : ''}</li>)}
                {plan.missing.map((m) => <li key={`miss-${m.id}`}>Missing {m.id}: {m.reason}</li>)}
                {plan.toRemove.map((r) => <li key={`rm-${r.id}-${r.version}`}>Remove {r.id} v{r.version}{r.blockers.length > 0 ? ` — blocked: ${r.blockers.join('; ')}` : ''}</li>)}
              </ul>
              {plan.runtime.required && <p className="ov-muted">Runtime: {plan.runtime.status} — {plan.runtime.note}</p>}
              <p className="ov-muted">Peak temporary space: {formatBytes(plan.staging.peakStagingBytes)}. {plan.budget.note}</p>
              {plan.blockers.length > 0 && <div className="pk-banner pk-banner-error" role="alert">{plan.blockers.join('; ')}</div>}
              <div className="pk-plan-actions">
                <button type="button" className={btnClass('primary')} onClick={() => void confirmApply()} disabled={busy !== null || plan.blockers.length > 0}>Apply profile</button>
                <button type="button" className={btnClass('secondary')} onClick={() => setPlan(null)} disabled={busy !== null}>Cancel</button>
              </div>
            </div>
          )}
        </details>
      )}
    </section>
  );
}
