// Three-path selector (M9, R-J07; website-v2-story task 3.4;
// DW-001/DW-003/DW-021/DW-026; ADR-028/035). Learn, Build and
// Engineer shown equally: same-size real <button> tabs with
// arrow-key traversal, a text panel per path, and an honest
// available/planned status word (colour never carries the meaning
// alone). Data and navigation helpers live in ./learn-paths.ts
// (pure, node-testable); styles live in ./modules.css. No network
// calls, no storage, no personal input.
import { useState } from 'react';
import './modules.css';
import {
  LEARN_PATHS,
  clampPathIndex,
  nextLearnPath,
  prevLearnPath,
} from './learn-paths.ts';
import type { LearnPathId } from './learn-paths.ts';

export { LEARN_PATHS, clampPathIndex, nextLearnPath, prevLearnPath };
export type { LearnPath, LearnPathId } from './learn-paths.ts';

export function LearnPaths() {
  const [activeId, setActiveId] = useState<LearnPathId>('learn');
  const activeIndex = Math.max(
    0,
    LEARN_PATHS.findIndex((path) => path.id === activeId),
  );
  const active = LEARN_PATHS[clampPathIndex(activeIndex, LEARN_PATHS.length)]!;

  const select = (id: LearnPathId) => setActiveId(id);

  const onTabKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
    event.preventDefault();
    const delta = event.key === 'ArrowRight' ? 1 : -1;
    const nextIndex =
      delta === 1
        ? nextLearnPath(activeIndex, LEARN_PATHS.length)
        : prevLearnPath(activeIndex, LEARN_PATHS.length);
    const path = LEARN_PATHS[nextIndex]!;
    select(path.id);
    document.getElementById(`learn-tab-${path.id}`)?.focus();
  };

  return (
    <figure className="learn-paths app-frame" data-learn-paths data-module="m9-paths">
      <div className="learn-paths-bar" aria-hidden="true">
        <span className="learn-paths-title">Pick a path — the same workflow, three starting points</span>
        <span className="learn-paths-swatch" data-illustration-label>
          Illustration
        </span>
      </div>

      <div
        className="learn-paths-tabs"
        role="tablist"
        aria-label="Learning paths"
        onKeyDown={onTabKeyDown}
      >
        {LEARN_PATHS.map((path) => (
          <button
            key={path.id}
            id={`learn-tab-${path.id}`}
            type="button"
            role="tab"
            aria-selected={activeId === path.id}
            aria-controls="learn-panel"
            data-learn-tab={path.id}
            className={
              activeId === path.id ? 'learn-paths-tab is-active' : 'learn-paths-tab'
            }
            onClick={() => select(path.id)}
          >
            {path.label}
            <span className="learn-paths-tab-status" data-learn-path-status={path.id}>
              {path.status === 'available' ? 'Available' : 'Planned'}
            </span>
          </button>
        ))}
      </div>

      <div
        id="learn-panel"
        role="tabpanel"
        aria-labelledby={`learn-tab-${active.id}`}
        data-learn-panel={active.id}
        className="learn-paths-panel"
      >
        <h3>
          {active.label}: {active.tagline}
        </h3>
        <p className="learn-paths-status" data-learn-path-status={active.id}>
          {active.status === 'available' ? 'Available today' : 'Planned — missions have not shipped yet'}
        </p>
        <p>{active.detail}</p>
        <p className="learn-paths-outcome">
          <strong>You walk away with:</strong> {active.outcome}
        </p>
      </div>

      <figcaption>
        Three paths, one workflow: learn by solving, build with fewer barriers, or
        engineer with the full controls. Statuses are labelled honestly — see the
        mission catalogue below.
      </figcaption>
    </figure>
  );
}
