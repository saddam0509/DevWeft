// Learn route (M9, R-J07; website-v2-story task 3.4, brief WEB-02/
// WEB-03/WEB-06; DW-001/DW-003/DW-021/DW-026; ADR-028/035). A
// story-first explainer for Learn/Missions: the three-path selector
// (Learn, Build, Engineer shown equally), the browser-only
// illustrative apartment-maintenance demo, and a mission catalogue
// preview with honest available/planned labels. Reachable from the
// primary nav, the home Students chapter, the For students page and
// Get started. The demo makes no network requests and keeps no
// personal input; missions are labelled planned until they ship.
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
        evidence as you go. The flagship mission below — a better way to run
        apartment maintenance — is an illustrative learning demo until missions ship.
      </p>

      <p className="page-copy learn-intro">
        Pick a starting point. <strong>Learn</strong> begins with the problem and the
        story. <strong>Build</strong> begins with free and local models so a first
        project needs no card. <strong>Engineer</strong> keeps every professional
        control. All three use the same workflow; none of them hides the others.
      </p>

      <LearnPaths />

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
        missions in the catalogue preview are planned and link to the roadmap.
      </p>
    </section>
  );
}
