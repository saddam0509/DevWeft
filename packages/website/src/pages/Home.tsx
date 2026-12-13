// Home route (M14 task 2.1; M16 task 3.1; R-J03 brand-guide §02): centred hero with
// brand-level DevWeft signal, one h1, one hard fact from VISION/README,
// absolute GitHub docs/foundation CTAs, then the four-node flow panel and
// the verified dashboard screenshot in an app-frame, full content width.
// The hero carries the one-shot enter marker; TerminalStage, the live
// UiFragment board, and the tasks screenshot each sit in their own
// section below. Claims stay inside VISION.md/README.md.
import { PRODUCT_ASSETS } from '../assets.ts';
import { TerminalStage } from '../components/TerminalStage.tsx';
import { UiFragment } from '../components/UiFragment.tsx';

export function Home() {
  return (
    <>
      <section className="hero hero-center wrap" aria-labelledby="page-title" data-enter>
        <p className="eyebrow">Open-source AI development orchestration</p>
        <h1 id="page-title" tabIndex={-1}>
          One workflow. Many agents.<br />
          <span className="accent">You stay in control.</span>
        </h1>
        <p className="lede">
          Coordinate AI coding agents, manage development tasks and inspect progress
          from one workspace — on the providers you already use.
        </p>
        <div className="cta-row">
          <a
            className="cta"
            href="https://github.com/saddam0509/DevWeft/blob/docs/foundation/README.md"
          >
            Get started
          </a>
          <a className="cta-secondary" href="#/how-it-works">
            See it in action
          </a>
        </div>
        <p className="hero-fact">
          A single local controller owns the task store on your machine — no mandatory
          cloud account and no paid DevWeft subscription.
        </p>
        <p className="capture-note">
          Screenshots on this page are captured from the current build.
        </p>
      </section>

      <section className="wrap flow-section" aria-labelledby="flow-title">
        <div className="flow-panel">
          <h2 id="flow-title" className="flow-title">How orchestration works</h2>
          <ol className="flow">
            <li><strong>Goal</strong><small>Owner</small></li>
            <li><strong>Plan</strong><small>Architect</small></li>
            <li><strong>Execute</strong><small>Workers</small></li>
            <li><strong>Verify</strong><small>Review</small></li>
          </ol>
        </div>
      </section>

      <section className="wrap home-shot-section" aria-label="Product screenshot">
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
      </section>

      <section className="wrap terminal-wrap" aria-labelledby="terminal-title">
        <h2 id="terminal-title" className="terminal-heading">
          Work in progress, on your machine
        </h2>
        <TerminalStage />
      </section>

      <section className="wrap home-fragment-section" aria-labelledby="home-fragment-title">
        <h2 id="home-fragment-title" className="home-fragment-heading">
          The task board, in the local web UI
        </h2>
        <p className="page-copy home-fragment-lede">
          Live HTML in the same app-frame chrome as the dashboard above — sample rows for
          illustration, with one local controller owning the store.
        </p>
        <UiFragment />
      </section>

      <section className="wrap home-tasks-section" aria-labelledby="home-tasks-title">
        <h2 id="home-tasks-title" className="home-tasks-heading">
          Tasks, in the local web UI
        </h2>
        <p className="page-copy home-tasks-lede">
          The tasks screen captured from the current build, in its own section below the fold
          so the hero keeps a single dominant visual.
        </p>
        <figure className="app-frame home-tasks-frame">
          <div className="app-frame-bar" aria-hidden="true">
            <span className="app-frame-title">DevWeft — tasks</span>
            <span className="app-frame-status">
              <span className="app-frame-live-dot" />
              local · loopback
            </span>
          </div>
          <img
            src={PRODUCT_ASSETS.tasksDark}
            alt="DevWeft tasks screen listing ten tasks with their state, owner, attempt and last update"
          />
          <figcaption>
            DevWeft tasks — ten tasks real agents ran on your machine, five reviewed
            and five awaiting review. Captured from the current build.
          </figcaption>
        </figure>
      </section>

      <section className="wrap" aria-labelledby="home-weave-title">
        <h2 id="home-weave-title" hidden>
          How the threads fit together
        </h2>
        <figure className="dominant-visual">
          <svg
            className="weave-panel"
            viewBox="0 0 640 220"
            role="img"
            aria-label="Diagram: three agent threads — plan, build, review — woven through one controller into a single delivered change"
          >
            <rect x="4" y="4" width="632" height="212" rx="6" fill="#111A2C" />
            <path d="M40 60 C 200 20, 440 100, 600 60" fill="none" stroke="#F1F5FF" strokeWidth="3" />
            <path d="M40 110 C 200 70, 440 150, 600 110" fill="none" stroke="#22D3EE" strokeWidth="3" />
            <path d="M40 160 C 200 120, 440 200, 600 160" fill="none" stroke="#F1F5FF" strokeWidth="3" />
            <rect x="276" y="52" width="88" height="116" rx="4" fill="#090E1C" stroke="#2563EB" strokeWidth="2" />
            <text className="weave-label" x="320" y="100" textAnchor="middle" fontSize="17" fill="#F1F5FF">controller</text>
            <text className="weave-label" x="320" y="124" textAnchor="middle" fontSize="13" fill="#80B2FF">one writer</text>
            <text className="weave-label" x="48" y="48" fontSize="15" fill="#F1F5FF">plan</text>
            <text className="weave-label" x="48" y="98" fontSize="15" fill="#22D3EE">build</text>
            <text className="weave-label" x="48" y="148" fontSize="15" fill="#F1F5FF">review</text>
          </svg>
          <figcaption>Plan, build and review threads pass through one local controller — your code, your branches, your call.</figcaption>
        </figure>
      </section>

      <section className="proofs wrap" aria-label="Principles">
        <article>
          <h2>Local-first, by design</h2>
          <p>
            One local controller owns the task store; nothing leaves your machine unless
            you configure it to. No telemetry, no mandatory cloud account.
          </p>
        </article>
        <article>
          <h2>Provider-neutral</h2>
          <p>
            Bring the models you already have access to — free, subscription, metered or
            local. DevWeft adds scheduling, leases and review, not another subscription.
          </p>
        </article>
        <article>
          <h2>Human ownership</h2>
          <p>
            Tasks run in per-task clones on their own branches. Merging to a protected
            branch is yours to approve and do — never automatic.
          </p>
        </article>
      </section>
    </>
  );
}
