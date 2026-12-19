// Learning-path catalogue panel (learning-path-catalogue task 2.1): read-only
// GET /v1/learning/paths, honest availability labels, local goal selection.
// Selecting a path sets only a browser-local goal; it never writes progress,
// installs or downloads a pack, and the panel says so.
import { useCallback, useEffect, useState } from 'react';
import {
  buildLearningPathsView,
  packAvailabilityLabel,
  pathAvailabilityLabel,
  type LearningPathPackView,
  type LearningPathView,
  type LearningPathsView,
} from './learning-paths-view.ts';

const GOAL_STORAGE_KEY = 'devweft.learning-path.goal';

function readGoal(): string | null {
  try {
    return window.localStorage.getItem(GOAL_STORAGE_KEY);
  } catch {
    return null;
  }
}

function writeGoal(pathId: string): void {
  try {
    window.localStorage.setItem(GOAL_STORAGE_KEY, pathId);
  } catch {
    /* local goal is a convenience only */
  }
}

function PackRow({ pack }: { pack: LearningPathPackView }) {
  return (
    <li className="lp-pack" data-availability={pack.availability}>
      <div className="lp-pack-main">
        <span className="lp-pack-id">
          {pack.packId}@{pack.version}
        </span>
        <span className={`lp-badge lp-badge-${pack.availability}`}>{packAvailabilityLabel(pack.availability)}</span>
      </div>
      <p className="lp-pack-note">
        {pack.title}. {pack.note}
        {pack.sharedWith.length > 0 ? ` Shared with ${pack.sharedWith.join(', ')}.` : ''}
      </p>
    </li>
  );
}

function PathCard({
  path,
  selected,
  onSelect,
}: {
  path: LearningPathView;
  selected: boolean;
  onSelect: () => void;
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
      <ul className="lp-skills" aria-label={`Skills for ${path.title}`}>
        {path.skills.map((skill) => (
          <li key={skill} className="lp-skill">
            {skill}
          </li>
        ))}
      </ul>
      <p className="lp-pack-heading">
        Packs ({path.installedCount} of {path.totalPacks} installed)
      </p>
      <ul className="lp-packs">
        {path.packs.map((pack) => (
          <PackRow key={`${pack.packId}@${pack.version}`} pack={pack} />
        ))}
      </ul>
      <div className="lp-card-actions">
        <button
          type="button"
          className="lp-goal-btn"
          aria-pressed={selected}
          onClick={onSelect}
        >
          {selected ? 'Current goal' : 'Set as goal'}
        </button>
        <span className="lp-goal-hint">Goal only. Progress and evidence stay unchanged.</span>
      </div>
    </li>
  );
}

export function LearningPathsPanel() {
  const [view, setView] = useState<LearningPathsView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<string | null>(() => readGoal());
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/v1/learning/paths', {
        credentials: 'same-origin',
        headers: { accept: 'application/json' },
      });
      if (!res.ok) throw new Error(`request failed (${res.status})`);
      const payload = (await res.json()) as unknown;
      setView(buildLearningPathsView(payload));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'learning paths unavailable');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const select = (path: LearningPathView) => {
    writeGoal(path.pathId);
    setSelected(path.pathId);
    setNotice(`Goal set to ${path.title}. Progress and evidence stay unchanged, and no pack was downloaded.`);
  };

  return (
    <section className="lp-panel" aria-labelledby="lp-title" data-learning-paths="true">
      <header className="lp-head">
        <div>
          <h3 id="lp-title" className="lp-title">Learning paths</h3>
          <p className="lp-sub">
            Five paths built over shared packs and skills. Availability comes from this machine only.
          </p>
        </div>
        {view !== null && (
          <p className="lp-totals">
            {view.totals.paths} paths · {view.totals.packs} packs · {view.totals.installedPacks} installed ·{' '}
            {view.totals.plannedPacks} planned · {view.totals.missingPacks} missing locally
          </p>
        )}
      </header>

      {error !== null && (
        <div className="lp-banner lp-banner-error" role="alert">
          <span>Could not load learning paths: {error}</span>
          <button type="button" className="lp-retry" onClick={() => void load()}>
            Retry
          </button>
        </div>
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
              <span className="lp-skeleton-line lp-skeleton-title" />
              <span className="lp-skeleton-line" />
              <span className="lp-skeleton-line lp-skeleton-short" />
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
              onSelect={() => select(path)}
            />
          ))}
        </ul>
      )}

      <p className="lp-note">
        {view?.note ?? 'Selecting a path sets a goal only. Instances, evidence and progress stay unchanged, and no pack is downloaded.'}
      </p>
    </section>
  );
}
