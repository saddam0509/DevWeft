// Learning-path catalogue panel (learning-path-catalogue task 2.1): read-only
// GET /v1/learning/paths, honest availability labels, and goal selection
// through the goal-only career-paths record (GET/POST /v1/learning/goal).
// Selecting a path writes only that goal; it never writes progress. Install
// copies bundled packs through POST /v1/learning/paths/install.
import { useCallback, useEffect, useState } from 'react';
import {
  buildLearningPathsView,
  packAvailabilityLabel,
  parseLearningGoal,
  packUsers,
  pathAvailabilityLabel,
  sharedPackRows,
  type LearningPathPackView,
  type LearningPathView,
  type LearningPathsView,
} from './learning-paths-view.ts';
import type { MissionCatalogueEntry } from './learn-mission.ts';

interface PackActions {
  busy: boolean;
  onInstall: (body: { pathId: string } | { packId: string }) => void;
  onOpenMission: (mission: MissionCatalogueEntry) => void;
}

async function fetchJson(url: string, init?: RequestInit): Promise<{ ok: boolean; status: number; payload: unknown }> {
  const res = await fetch(url, {
    credentials: 'same-origin',
    ...init,
  });
  let payload: unknown = null;
  try {
    payload = (await res.json()) as unknown;
  } catch {
    payload = null;
  }
  return { ok: res.ok, status: res.status, payload };
}

function errorDetail(payload: unknown): string | null {
  if (typeof payload !== 'object' || payload === null) return null;
  const error = (payload as Record<string, unknown>).error;
  if (typeof error !== 'object' || error === null) return null;
  const message = (error as Record<string, unknown>).message;
  return typeof message === 'string' && message !== '' ? message : null;
}

function PackRow({ pack, usedBy, actions }: { pack: LearningPathPackView; usedBy?: string[]; actions: PackActions }) {
  return (
    <li className="lp-pack" data-availability={pack.availability}>
      <div className="lp-pack-main">
        <span className="lp-pack-id">
          {pack.packId}@{pack.version}
        </span>
        <span className={`lp-badge lp-badge-${pack.availability}`}>{packAvailabilityLabel(pack.availability)}</span>
        {pack.availability === 'bundled' && (
          <button type="button" className="btn btn-secondary btn-sm" disabled={actions.busy} aria-label={`Install ${pack.title}`} onClick={() => actions.onInstall({ packId: pack.packId })}>
            Install
          </button>
        )}
        {pack.mission !== undefined && (
          <button type="button" className="btn btn-primary btn-sm" aria-label={`Open mission ${pack.mission.title}`} onClick={() => actions.onOpenMission(pack.mission!)}>
            Open mission
          </button>
        )}
      </div>
      <details className="lp-pack-note">
        <summary>{pack.title}</summary>
        <p>
          {pack.note}
          {usedBy !== undefined ? ` Used by ${usedBy.join(', ')}.` : ''}
        </p>
      </details>
    </li>
  );
}

function PathCard({
  path,
  selected,
  onSelect,
  actions,
}: {
  path: LearningPathView;
  selected: boolean;
  onSelect: () => void;
  actions: PackActions;
}) {
  return (
    <li className={`lp-card${selected ? ' lp-card-selected' : ''}`} data-path-id={path.pathId}>
      <header className="lp-card-head">
        <div>
          <h4 className="lp-card-title">{path.title}</h4>
          <p className="lp-card-id">{path.pathId}</p>
        </div>
        <span className={`lp-badge lp-badge-${path.availability}`}>{pathAvailabilityLabel(path.availability)}</span>
      </header>
      <p className="lp-focus">{path.focus}</p>
      <div className="lp-card-actions">
        {path.availability !== 'installed' && (
          <button type="button" className="btn btn-primary btn-sm" disabled={actions.busy} aria-label={`Install ${path.title} path`} onClick={() => actions.onInstall({ pathId: path.pathId })}>
            Install path
          </button>
        )}
        <button
          type="button"
          className="btn btn-secondary btn-sm lp-goal-btn"
          aria-pressed={selected}
          onClick={onSelect}
        >
          {selected ? 'Current goal' : 'Set as goal'}
        </button>
      </div>
      <details className="lp-more">
        <summary>Skills and packs ({path.skills.length + path.packs.filter((p) => p.sharedWith.length === 0).length})</summary>
        <ul className="lp-skills" aria-label={`Skills for ${path.title}`}>
          {path.skills.map((skill) => (
            <li key={skill} className="lp-skill">
              {skill}
            </li>
          ))}
        </ul>
        <p className="lp-pack-heading">
          Packs ({path.installedCount} of {path.totalPacks} installed
          {path.packs.some((p) => p.sharedWith.length > 0) ? '; shared packs listed below' : ''})
        </p>
        <ul className="lp-packs">
          {path.packs.filter((p) => p.sharedWith.length === 0).map((pack) => (
            <PackRow key={`${pack.packId}@${pack.version}`} pack={pack} actions={actions} />
          ))}
        </ul>
      </details>
    </li>
  );
}

export function LearningPathsPanel({ onOpenMission = () => {} }: { onOpenMission?: (mission: MissionCatalogueEntry) => void } = {}) {
  const [view, setView] = useState<LearningPathsView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [goalError, setGoalError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [pathsRes, goalRes] = await Promise.all([
        fetchJson('/v1/learning/paths', { headers: { accept: 'application/json' } }),
        fetchJson('/v1/learning/goal', { headers: { accept: 'application/json' } }),
      ]);
      if (!pathsRes.ok) throw new Error(`request failed (${pathsRes.status})`);
      setView(buildLearningPathsView(pathsRes.payload));
      if (goalRes.ok) {
        setSelected(parseLearningGoal(goalRes.payload));
        setGoalError(null);
      } else {
        setSelected(null);
        setGoalError(
          `Goal record unavailable (${goalRes.status}). ${errorDetail(goalRes.payload) ?? 'Selecting a path is disabled until the controller serves it.'}`,
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'learning paths unavailable');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const [installing, setInstalling] = useState(false);
  const install = async (body: { pathId: string } | { packId: string }) => {
    setInstalling(true);
    setGoalError(null);
    setNotice(null);
    try {
      const res = await fetchJson('/v1/learning/paths/install', {
        method: 'POST',
        headers: { accept: 'application/json', 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        setGoalError(`Could not install: ${errorDetail(res.payload) ?? `request failed (${res.status})`}`);
        return;
      }
      await load();
      setNotice('Installed from the bundled folder. Use “Open mission” on a pack to start learning.');
    } catch (err) {
      setGoalError(`Could not install: ${err instanceof Error ? err.message : 'request failed'}`);
    } finally {
      setInstalling(false);
    }
  };
  const actions: PackActions = { busy: installing, onInstall: (body) => void install(body), onOpenMission };

  const select = async (path: LearningPathView) => {
    if (saving !== null) return;
    setSaving(path.pathId);
    setGoalError(null);
    setNotice(null);
    try {
      const res = await fetchJson('/v1/learning/goal', {
        method: 'POST',
        headers: { accept: 'application/json', 'content-type': 'application/json' },
        body: JSON.stringify({ pathId: path.pathId }),
      });
      if (!res.ok) {
        setGoalError(`Could not set the goal: ${errorDetail(res.payload) ?? `request failed (${res.status})`}`);
        return;
      }
      const goal = parseLearningGoal(res.payload);
      if (goal === null) {
        setGoalError('Could not set the goal: the controller answered without a goal.');
        return;
      }
      setSelected(goal);
      setNotice(`Goal set to ${path.title} in your learner goal record. Progress and evidence stay unchanged, and nothing was installed.`);
    } catch (err) {
      setGoalError(`Could not set the goal: ${err instanceof Error ? err.message : 'request failed'}`);
    } finally {
      setSaving(null);
    }
  };

  return (
    <section className="lp-panel" aria-labelledby="lp-title" data-learning-paths="true">
      <header className="lp-head">
        <div>
          <h3 id="lp-title" className="lp-title">Learning paths</h3>
          <p className="lp-sub">
            Five paths built over shared packs and skills. Their packs ship with DevWeft; installing downloads nothing.
          </p>
        </div>
        {view !== null && (
          <p className="lp-totals">
            {view.totals.paths} paths · {view.totals.packs} packs · {view.totals.installedPacks} installed ·{' '}
            {view.totals.bundledPacks} ready to install
          </p>
        )}
      </header>

      {error !== null && (
        <div className="lp-banner lp-banner-error" role="alert">
          <span>Could not load learning paths: {error}</span>
          <button type="button" className="btn lp-retry" onClick={() => void load()}>
            Retry
          </button>
        </div>
      )}
      {goalError !== null && (
        <p className="lp-banner lp-banner-error" role="alert">
          {goalError}
        </p>
      )}
      {notice !== null && (
        <p className="lp-banner lp-banner-ok" role="status">
          {notice}
        </p>
      )}

      {loading && view === null ? (
        <ul className="lp-grid" aria-label="Loading learning paths">
          {[0, 1, 2].map((i) => (
            <li key={i} className="lp-card lp-skeleton" aria-hidden="true">
              <span className="skeleton skeleton-line lp-skeleton-title" />
              <span className="skeleton skeleton-line" />
              <span className="skeleton skeleton-line lp-skeleton-short" />
            </li>
          ))}
        </ul>
      ) : view === null ? null : view.paths.length === 0 ? (
        <p className="lp-empty">No learning paths are listed. Nothing was downloaded.</p>
      ) : (
        <ul className="lp-grid">
          {view.paths.map((path) => (
            <PathCard
              key={path.pathId}
              path={path}
              selected={selected === path.pathId}
              onSelect={() => void select(path)}
              actions={actions}
            />
          ))}
        </ul>
      )}

      {view !== null && sharedPackRows(view.paths).length > 0 && (
        <section className="lp-shared" aria-labelledby="lp-shared-title">
          <h4 id="lp-shared-title" className="lp-pack-heading">Shared packs</h4>
          <ul className="lp-packs">
            {sharedPackRows(view.paths).map((pack) => (
              <PackRow key={`${pack.packId}@${pack.version}`} pack={pack} usedBy={packUsers(view.paths, pack)} actions={actions} />
            ))}
          </ul>
        </section>
      )}

      <p className="lp-note">
        {view?.note ?? 'Selecting a path sets a goal only. Instances, evidence and progress stay unchanged.'}
      </p>
    </section>
  );
}
