// Product tour route (website-v2-story task 1.1 foundation stub;
// DW-001/DW-024; ADR-028/035): the living route shell for the M4
// recordings module (task 4.3). Until real recordings land, the
// tour links the verified screenshots already shipped in
// public/product via assets.ts — nothing is invented, captioned or
// auto-played here.
import { PRODUCT_ASSETS } from '../assets.ts';

export function ProductTour() {
  return (
    <section className="page wrap product-tour" data-page-id="product-tour" aria-labelledby="page-title">
      <h1 id="page-title" tabIndex={-1}>
        Product tour
      </h1>
      <p className="lede">
        The Web UI and terminal, shown as they ship: one local controller for plan,
        build and review. Recorded walkthroughs land with the media task; the
        verified screenshots below are from real agent runs on a local test project.
      </p>

      <figure className="app-frame product-tour-frame">
        <div className="app-frame-bar" aria-hidden="true">
          <span className="app-frame-title">DevWeft — Overview</span>
          <span className="app-frame-status">local · loopback</span>
        </div>
        <img
          src={PRODUCT_ASSETS.dashboardDark}
          alt="DevWeft Overview with the orchestration flow and a workstream of agent-run tasks, some reviewed and some awaiting review"
        />
        <figcaption>
          Overview — the orchestration flow and the review queue in one workspace.
          Captured from the current build on a local test project whose tasks real
          agents ran.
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
