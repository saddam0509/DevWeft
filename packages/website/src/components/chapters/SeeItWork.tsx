// Story chapter 4 — see it work (website-v2-story tasks 2.2 + 4.3;
// design.md "See it work"): the real product run. The M4 product
// tour and M5 TUI recording are wired to the R-J08 media plan and
// render honest Planned slots until the encoded media lands in
// task 4.2; the verified Overview capture and the CSS terminal
// mock remain, labelled. The `see-it` id is the "Watch it build"
// scroll target from the hero.
import { PRODUCT_ASSETS } from '../../assets.ts';
import { GuidedWalkthrough } from '../GuidedWalkthrough.tsx';
import { ProductTourTabs } from '../modules/ProductTour.tsx';
import { TuiRecording } from '../modules/TuiRecording.tsx';
import { TerminalStage } from '../TerminalStage.tsx';
import { UiFragment } from '../UiFragment.tsx';

export function SeeItWork() {
  return (
    <section className="wrap story-chapter" data-story-chapter="see-it-work" aria-labelledby="see-it-work-title">
      <h2 id="see-it-work-title">See it work</h2>
      <p className="story-lede">
        A real run on one local controller: the Overview, the task board and the
        terminal — the same work three ways, on your machine.
      </p>
      <div id="see-it" className="story-see-it" data-see-it>
        <figure className="app-frame home-app-frame">
          <div className="app-frame-bar" aria-hidden="true">
            <span className="app-frame-title">DevWeft — local controller</span>
            <span className="app-frame-status">
              <span className="app-frame-live-dot" />
              local · loopback
            </span>
          </div>
          <img
            src={PRODUCT_ASSETS.dashboardDark}
            alt="DevWeft Overview of a seeded demo project: 10 of 42 tasks verified, 4 running, 5 awaiting review, with blocked, failed and cancelled tasks listed below"
          />
          <figcaption>
            DevWeft Overview — one local controller for plan, build and review. Captured
            from the current build on a seeded demo project (synthetic tasks, no real agent runs).
          </figcaption>
        </figure>
        <GuidedWalkthrough headingId="home-walkthrough-title" />
        <TerminalStage />
        <UiFragment />
        <ProductTourTabs />
        <TuiRecording />
      </div>
    </section>
  );
}
