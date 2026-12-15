// Story chapter 4 — see it work (website-v2-story task 2.2; design.md
// "See it work"): the real product run. Recordings (M4/M5, media task 4.x)
// fill this chapter later; until then the verified Overview capture and
// the CSS terminal mock carry it, labelled. The `see-it` id is the
// "Watch it build" scroll target from the hero.
import { PRODUCT_ASSETS } from '../../assets.ts';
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
            alt="DevWeft Overview with the orchestration flow and a workstream of ten agent-run tasks, five reviewed and five awaiting review"
          />
          <figcaption>
            DevWeft Overview — one local controller for plan, build and review. Captured
            from the current build on a local test project whose tasks real agents ran.
          </figcaption>
        </figure>
        <TerminalStage />
        <UiFragment />
      </div>
    </section>
  );
}
