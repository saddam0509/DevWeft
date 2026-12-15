// Learn route (M9, R-J07; website-v2-story task 3.4, brief WEB-02/
// WEB-03/WEB-06; DW-001/DW-003/DW-021/DW-026; ADR-028/035). A
// story-first explainer for Learn/Missions: the three-path selector
// (Learn, Build, Engineer shown equally), the browser-only
// illustrative apartment-maintenance demo, and a mission catalogue
// preview with honest available/planned labels. Reachable from the
// primary nav, the home Students chapter, the For students page and
// Get started. The demo makes no network requests and keeps no
// personal input; the flagship mission is available in the product,
// the rest of the catalogue stays labelled planned.
import { PRODUCT_ASSETS } from '../assets.ts';
import { ApartmentDemo } from '../components/modules/ApartmentDemo.tsx';
import { LearnPaths } from '../components/modules/LearnPaths.tsx';
import { MissionCatalogue } from '../components/modules/MissionCatalogue.tsx';
import '../components/modules/modules.css';

export function Learn() {
  return (
    <section className="page wrap learn-page" data-page-id="learn" aria-labelledby="page-title">
      <h1 id="page-title" tabIndex={-1}>
        Learn by solving
      </h1>
      <p className="lede">
        DevWeft is also a classroom: start from a real-world problem, work it end to
        end with agents at your side, and keep the explanations, specs and test
        evidence as you go. The flagship mission — a better way to run
        apartment maintenance — ships in DevWeft's Learn area today; the
        browser exercise further down this page is an illustrative demo.
      </p>

      <p className="page-copy learn-intro">
        Pick a starting point. <strong>Learn</strong> begins with the problem and the
        story. <strong>Build</strong> begins with free and local models so a first
        project needs no card. <strong>Engineer</strong> keeps every professional
        control. All three use the same workflow; none of them hides the others.
      </p>

      <LearnPaths />

      <figure className="learn-real-shots" data-learn-real-shots="true">
        <div className="proofs learn-proofs">
          <article>
            <h3>The real Learn area</h3>
            <p>
              A still capture of the shipped Learn area on a disposable demo
              project: the flagship mission, its pinned version and honest
              “not connected yet” notes for the seams with no route.
            </p>
            <img
              src={PRODUCT_ASSETS.learnDark}
              alt="DevWeft Learn area showing the A Better Place to Live mission (apartment-maintenance-001), 1 of 10 chapters verified or completed, pinned version 1.0.0, completion path local"
              width={1920}
              height={1080}
            />
          </article>
          <article>
            <h3>Chapter progress, verified on your artefacts</h3>
            <p>
              The same mission opened: Problem discovery is Completed with its
              recorded evidence; the next chapters wait for their own checks.
            </p>
            <img
              src={PRODUCT_ASSETS.missionProgressDark}
              alt="A Better Place to Live mission view: 1 of 10 chapters verified or completed, Problem discovery Completed with evidence problem-statement and stakeholder-map, remaining chapters Not started"
              width={1920}
              height={1080}
            />
          </article>
        </div>
        <figcaption>
          Real screenshots of the current build (2026-12-16), disposable demo
          project, synthetic mission data. Nothing here is telemetry — progress
          is stored locally by design.
        </figcaption>
      </figure>

      <ApartmentDemo />

      <div className="learn-outcomes">
        <h2>What a mission teaches</h2>
        <div className="proofs learn-proofs">
          <article>
            <h3>Discovery before code</h3>
            <p>
              Interview the stakeholders in the story, map who loses what, and weigh
              a spreadsheet or a process change against software. The apartment demo
              starts exactly there: read the chat, spot the gaps.
            </p>
          </article>
          <article>
            <h3>Specs you can inspect</h3>
            <p>
              The complaint lifecycle becomes an OpenSpec requirement with acceptance
              scenarios, traceable to tests. Change a criterion and the linked
              evidence is re-verified — history is kept, not rewritten.
            </p>
          </article>
          <article>
            <h3>Evidence, not promises</h3>
            <p>
              Roles enforced on the server, exact money in minor units, a missed
              visit that surfaces itself, and a backup whose restore was actually
              tested. Real runs show real output; simulations say so.
            </p>
          </article>
        </div>
      </div>

      <MissionCatalogue />

      <div className="cta-row">
        <a className="cta" href="#/get-started">
          Get set up
        </a>
        <a className="cta-secondary" href="#/for-students">
          For students
        </a>
        <a
          className="cta-secondary"
          href="https://github.com/saddam0509/DevWeft/blob/docs/foundation/ROADMAP.md"
        >
          Roadmap
        </a>
      </div>

      <p className="page-copy learn-note">
        Illustrative learning demo: the apartment exercise above is a simulation
        with fictional residents. It makes no network requests, keeps nothing you
        tick or choose, and works with a keyboard, touch, or reduced motion. The
        flagship mission in the catalogue is available in the product; the
        remaining missions are planned and link to the roadmap.
      </p>
    </section>
  );
}
