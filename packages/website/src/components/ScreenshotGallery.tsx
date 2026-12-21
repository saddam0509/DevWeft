// Product screenshot gallery (website polish, 2026-12-18): the nine real
// captures in public/product, shown in framed cards with a scroll-linked
// reveal. Captures come from the current build on a disposable demo; no
// image is generated, borrowed or simulated. Motion is CSS-only and is
// disabled under prefers-reduced-motion. No network request beyond the
// same-origin image files.
import { PRODUCT_ASSETS, type ProductAssetKey } from '../assets.ts';
import './ScreenshotGallery.css';

interface Shot {
  key: ProductAssetKey;
  title: string;
  caption: string;
}

const SHOTS: readonly Shot[] = [
  { key: 'dashboardDark', title: 'Overview', caption: 'Verified, running and awaiting-review counts for a seeded 42-task demo project.' },
  { key: 'tasksDark', title: 'Tasks', caption: 'Tasks in every state (approved, integrated, failed, cancelled, on hold, ready) in the seeded demo.' },
  { key: 'taskDetailDark', title: 'Task detail', caption: 'Objective, acceptance, evidence and review controls for one task.' },
  { key: 'learnDark', title: 'Learn', caption: 'Missions and the flagship learning path. Shown before enrolling, so every pack reads missing locally.' },
  { key: 'missionProgressDark', title: 'Mission progress', caption: 'Chapter states and evidence on the learner\'s own project.' },
  { key: 'setupDetectDark', title: 'Setup detect', caption: 'Guided setup shows detected agents, editors and local models.' },
  { key: 'providersDark', title: 'Providers', caption: 'Providers and free-only eligibility, with models listed honestly.' },
  { key: 'settingsDark', title: 'Settings', caption: 'Configuration and reviewed facts, all stored on this machine.' },
  { key: 'commandPaletteDark', title: 'Command palette', caption: 'Keyboard-first navigation across every area of the app.' },
];

export function ScreenshotGallery() {
  return (
    <section className="shot-gallery" aria-labelledby="shot-gallery-title" data-shot-gallery="true">
      <header className="shot-gallery-head">
        <h2 id="shot-gallery-title">Screenshots from the current build</h2>
        <p className="page-copy">
          Real captures at 1920×1080 from a local loopback run over a disposable demo
          project. Dark theme is shown; all data is synthetic. Select a capture to open it at full size.
        </p>
      </header>
      <ul className="shot-grid">
        {SHOTS.map((shot, index) => (
          <li key={shot.key} className="shot-card" style={{ '--shot-index': index } as React.CSSProperties}>
            <figure>
              <div className="shot-frame">
                <div className="shot-bar" aria-hidden="true">
                  <span className="shot-dots" />
                  <span className="shot-bar-title">DevWeft — {shot.title}</span>
                  <span className="shot-bar-tag">local · loopback</span>
                </div>
                <a
                  className="shot-open"
                  href={PRODUCT_ASSETS[shot.key]}
                  target="_blank"
                  rel="noopener"
                  aria-label={`Open the ${shot.title} capture at full size (1920 by 1080), new tab`}
                >
                  <img
                    src={PRODUCT_ASSETS[shot.key]}
                    alt={`DevWeft ${shot.title}: ${shot.caption}`}
                    width={1920}
                    height={1080}
                    loading="lazy"
                    decoding="async"
                  />
                </a>
              </div>
              <figcaption>
                <span className="shot-title">{shot.title}</span>
                <span className="shot-caption">{shot.caption}</span>
              </figcaption>
            </figure>
          </li>
        ))}
      </ul>
    </section>
  );
}
