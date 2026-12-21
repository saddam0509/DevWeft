// Product tour route (website-v2-story tasks 1.1 + 4.3; DW-001/
// DW-024; ADR-028/035): the living route shell for the M4/M5 media
// modules, now wired to the R-J08 recording plan. The encoded
// recordings land in task 4.2, so both modules render honest
// Planned slots (with labelled still captures where verified ones
// ship in public/product) — nothing is invented, captioned or
// auto-played here.
import { PRODUCT_ASSETS } from '../assets.ts';
import { ProductTourTabs } from '../components/modules/ProductTour.tsx';
import { TuiRecording } from '../components/modules/TuiRecording.tsx';
import { GuidedWalkthrough } from '../components/GuidedWalkthrough.tsx';
import { ScreenshotGallery } from '../components/ScreenshotGallery.tsx';

export function ProductTour() {
  return (
    <section className="page wrap product-tour" data-page-id="product-tour" aria-labelledby="page-title">
      <h1 id="page-title" tabIndex={-1}>
        Product tour
      </h1>
      <p className="lede">
        The Web UI and terminal, shown as they ship: one local controller for plan,
        build and review. The recorded walkthroughs are wired to the media plan and
        arrive with task 4.2; until then each chapter carries an honest Planned label
        and, where a verified capture already ships, a labelled still.
      </p>

      <ProductTourTabs />

      <GuidedWalkthrough headingId="tour-walkthrough-title" />
      <ScreenshotGallery />

      <h2 id="product-tour-terminal-title">The terminal, recorded</h2>
      <p className="page-copy">
        The same loop in the TUI: five Web UI chapters above, then the real PTY
        session. The terminal slot is planned until task 4.2 encodes it — no
        terminal output is invented here.
      </p>
      <TuiRecording />

      <figure className="app-frame product-tour-frame">
        <div className="app-frame-bar" aria-hidden="true">
          <span className="app-frame-title">DevWeft — Overview</span>
          <span className="app-frame-status">local · loopback</span>
        </div>
        <img
          src={PRODUCT_ASSETS.dashboardDark}
          alt="DevWeft Overview with the orchestration flow and a seeded demo project: 10 of 42 tasks verified, 4 running, 5 awaiting review"
        />
        <figcaption>
          Overview — the orchestration flow and the review queue in one workspace.
          Captured from the current build on a seeded demo project (synthetic
          tasks, no real agent runs).
        </figcaption>
      </figure>

      <div className="cta-row">
        <a className="cta-secondary" href="#/how-it-works">
          How it works
        </a>
        <a
          className="cta-secondary"
          href="https://github.com/saddam0509/DevWeft/blob/docs/foundation/README.md"
        >
          Read the README
        </a>
      </div>
    </section>
  );
}
