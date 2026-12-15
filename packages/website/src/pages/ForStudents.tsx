// For students route (website-v2-story task 1.1 foundation page;
// DW-001/DW-021; ADR-028/035): copy traced to VISION.md's student
// line and the existing audiences detail, split out of the retired
// /audiences route. Claims stay inside verified behaviour: free
// and local models, pay-per-use only when a spend policy allows it,
// explanations with evidence. The interactive storyboard (M7, R-J06
// mount) plays the six-step journey on this page.
import { PRODUCT_ASSETS } from '../assets.ts';
import { StudentStoryboard } from '../components/modules/StudentStoryboard.tsx';

export function ForStudents() {
  return (
    <section className="page wrap for-students" data-page-id="for-students" aria-labelledby="page-title">
      <h1 id="page-title" tabIndex={-1}>
        For students
      </h1>
      <p className="lede">
        Students: discover free models, learn by building, understand code and architecture, control costs.
      </p>

      <div className="proofs">
        <article>
          <h2>No card needed to start</h2>
          <p>
            Start with the free and local models you can reach today: guided setup
            detects what is on your machine, and the default spend policy is
            free-only — a model with unknown price counts as paid and stays parked
            until you allow it.
          </p>
        </article>
        <article>
          <h2>Learn by building</h2>
          <p>
            Plan something small, watch a worker build it in its own checkout, then
            read the evidence with the finished work. The full controls stay right
            there when you want them — the beginner-friendly path is a starting
            point, never a ceiling.
          </p>
        </article>
        <article>
          <h2>Control costs</h2>
          <p>
            Every dispatch re-checks price and access evidence, so nothing spends
            unexpectedly. Local models run on your own hardware with no per-token
            charges, and human approval still gates every merge.
          </p>
        </article>
      </div>

      <StudentStoryboard />

      <figure className="app-frame for-students-frame">
        <div className="app-frame-bar" aria-hidden="true">
          <span className="app-frame-title">DevWeft — guided setup</span>
          <span className="app-frame-status">local · loopback</span>
        </div>
        <img
          src={PRODUCT_ASSETS.setupDetectDark}
          alt="DevWeft guided setup, Detect step listing agents detected on this machine before serving"
        />
        <figcaption>
          Guided setup — the Detect step lists what is on this machine before you
          serve. Captured from the current build.
        </figcaption>
      </figure>

      <div className="cta-row">
        <a
          className="cta"
          href="https://github.com/saddam0509/DevWeft/blob/docs/foundation/docs/operations/FIRST-10-MINUTES.md"
        >
          First 10 minutes guide
        </a>
        <a className="cta-secondary" href="#/get-started">
          Get set up
        </a>
        <a className="cta-secondary" href="#/learn">
          Try the learning demo
        </a>
      </div>
    </section>
  );
}
