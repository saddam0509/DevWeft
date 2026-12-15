// Product tour tabs (M4, R-J09; website-v2-story task 4.3 +
// design.md module table M4; DW-001/DW-003/DW-021/DW-024;
// ADR-028/035). Five recording chapters (Overview, Tasks, Review,
// Agents, Providers — the R-J08 plan) as keyboard-operable tabs
// with an ordered-list text alternative. Each panel reserves a
// 16:9 frame: while a chapter's media status is 'planned' (the
// encoded WebM/MP4 + posters + WebVTT land in task 4.2) the frame
// carries an honest Planned label plus the verified still capture
// where one ships today, clearly labelled as a still — never a
// fake video; once a chapter flips to 'recorded' the panel renders
// the real TourVideo instead. No network calls; the only media
// loaded is the bundled product stills and (later) recordings.
import { useState } from 'react';
import './modules.css';
import { PRODUCT_ASSETS } from '../../assets.ts';
import {
  TOUR_CHAPTERS,
  clampTourIndex,
  nextTourChapter,
  prevTourChapter,
} from './product-tour.ts';
import type { TourChapterId } from './product-tour.ts';
import { TourVideo } from './TourVideo.tsx';

export { TOUR_CHAPTERS, clampTourIndex, nextTourChapter, prevTourChapter };
export type { TourChapter, TourChapterId, TourMedia, MediaStatus } from './product-tour.ts';

export function ProductTourTabs() {
  const [activeId, setActiveId] = useState<TourChapterId>('overview');
  const activeIndex = Math.max(
    0,
    TOUR_CHAPTERS.findIndex((chapter) => chapter.id === activeId),
  );
  const active = TOUR_CHAPTERS[clampTourIndex(activeIndex, TOUR_CHAPTERS.length)]!;
  const mediaStatus = active.media.status;

  const select = (id: TourChapterId) => setActiveId(id);

  const onTabKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
    event.preventDefault();
    const delta = event.key === 'ArrowRight' ? 1 : -1;
    const nextIndex =
      delta === 1
        ? nextTourChapter(activeIndex, TOUR_CHAPTERS.length)
        : prevTourChapter(activeIndex, TOUR_CHAPTERS.length);
    const chapter = TOUR_CHAPTERS[nextIndex]!;
    select(chapter.id);
    document.getElementById(`tour-tab-${chapter.id}`)?.focus();
  };

  return (
    <figure className="product-tour-tabs app-frame" data-product-tour="true" data-module="m4">
      <div className="product-tour-bar" aria-hidden="true">
        <span className="product-tour-title">DevWeft, as it ships — five recorded chapters</span>
        <span className="product-tour-swatch" data-tour-status={active.id}>
          {mediaStatus === 'recorded' ? 'Recorded' : 'Planned'}
        </span>
      </div>

      <div
        className="product-tour-tabs-list"
        role="tablist"
        aria-label="Product tour chapters"
        onKeyDown={onTabKeyDown}
      >
        {TOUR_CHAPTERS.map((chapter) => (
          <button
            key={chapter.id}
            id={`tour-tab-${chapter.id}`}
            type="button"
            role="tab"
            aria-selected={activeId === chapter.id}
            aria-controls="tour-panel"
            data-tour-tab={chapter.id}
            className={
              activeId === chapter.id ? 'product-tour-tab is-active' : 'product-tour-tab'
            }
            onClick={() => select(chapter.id)}
          >
            {chapter.title}
            <span className="product-tour-tab-status" data-tour-status={chapter.id}>
              {chapter.media.status === 'recorded' ? 'Recorded' : 'Planned'}
            </span>
          </button>
        ))}
      </div>

      <div
        id="tour-panel"
        role="tabpanel"
        aria-labelledby={`tour-tab-${active.id}`}
        data-tour-panel={active.id}
        className="product-tour-panel"
      >
        <h3>
          {active.title}: {active.note}
        </h3>
        <p className="product-tour-notice">{active.notice}</p>

        {mediaStatus === 'recorded' ? (
          <TourVideo
            id={active.id}
            title={active.title}
            media={active.media}
            alt={active.alt}
            transcript={[active.note, active.notice, active.alt]}
          />
        ) : (
          <div className="tour-slot" data-tour-media-slot={active.id}>
            <p className="tour-slot-label" data-tour-status={active.id}>
              Planned — the recorded {active.title} walkthrough is not yet encoded. It
              arrives with task 4.2; until then this frame stays empty rather than fake.
            </p>
            {active.screenshot ? (
              <figure className="tour-still" data-tour-still={active.id}>
                <img
                  src={PRODUCT_ASSETS[active.screenshot]}
                  alt={active.alt}
                  width={1440}
                  height={900}
                />
                <figcaption>
                  Still capture — {active.screenshotCaption}
                </figcaption>
              </figure>
            ) : (
              <p className="tour-slot-none">{active.screenshotCaption}</p>
            )}
          </div>
        )}
      </div>

      <div className="product-tour-alternative" data-tour-alternative="true">
        <h3 className="product-tour-alt-title">The tour, chapter by chapter</h3>
        <ol className="product-tour-alt-list">
          {TOUR_CHAPTERS.map((chapter) => (
            <li key={chapter.id}>
              <strong>{chapter.title}</strong> — {chapter.alt}{' '}
              <span data-tour-status={chapter.id}>
                ({chapter.media.status === 'recorded' ? 'Recorded' : 'Planned'})
              </span>
            </li>
          ))}
        </ol>
      </div>

      <figcaption>
        Real recordings only (owner decision): each chapter plays the Web UI as it ships,
        recorded on a disposable demo project. Chapters are labelled Planned until their
        encoded media lands — the still captures shown meanwhile are labelled as stills,
        never as video.
      </figcaption>
    </figure>
  );
}
