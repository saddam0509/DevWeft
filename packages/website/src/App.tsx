// DevWeft marketing landing (M13; DW-001/DW-003/DW-024; ADR-019/035).
// Brand-first hero: mark, name, one headline, one supporting sentence
// from the confirmed vision, one CTA group, one dominant visual.
// Claims stay within VISION.md/README.md — no unverified capabilities,
// no analytics or telemetry (ADR-035).
export function App() {
  return (
    <div className="site">
      <main>
        <section className="hero" aria-labelledby="site-title">
          <div className="brand-row">
            <img
              className="brand-mark"
              src="/brand/devweft-mark.svg"
              alt=""
              role="img"
              aria-label="DevWeft brand mark: three threads woven into one band"
            />
            <span className="brand-name">DevWeft</span>
          </div>

          <h1 id="site-title">Many agents. One mission, woven on your machine.</h1>

          <p className="lede">
            DevWeft is a local-first, open-source platform that runs multiple AI agents
            together under a single controller, on the providers you already use.
          </p>

          <div className="cta-row">
            <a className="cta" href="https://github.com/saddam0509/DevWeft/blob/docs/foundation/README.md">
              Get started — read the README
            </a>
            <a className="cta-secondary" href="https://github.com/saddam0509/DevWeft/blob/docs/foundation/docs/operations/FIRST-10-MINUTES.md">
              First 10 minutes guide
            </a>
          </div>

          <figure className="dominant-visual">
            <svg
              className="weave-panel"
              viewBox="0 0 640 220"
              role="img"
              aria-label="Diagram: three agent threads — plan, build, review — woven through one controller into a single delivered change"
            >
              <rect x="4" y="4" width="632" height="212" rx="6" fill="#123524" />
              <path d="M40 60 C 200 20, 440 100, 600 60" fill="none" stroke="#e8f0e9" strokeWidth="3" />
              <path d="M40 110 C 200 70, 440 150, 600 110" fill="none" stroke="#d9a441" strokeWidth="3" />
              <path d="M40 160 C 200 120, 440 200, 600 160" fill="none" stroke="#e8f0e9" strokeWidth="3" />
              <rect x="276" y="52" width="88" height="116" rx="4" fill="#0e2a1d" stroke="#d9a441" strokeWidth="2" />
              <text className="weave-label" x="320" y="100" textAnchor="middle" fontFamily="Georgia, serif" fontSize="17" fill="#f7faf5">controller</text>
              <text className="weave-label" x="320" y="124" textAnchor="middle" fontFamily="Georgia, serif" fontSize="13" fill="#d9a441">one writer</text>
              <text className="weave-label" x="48" y="48" fontFamily="Georgia, serif" fontSize="15" fill="#e8f0e9">plan</text>
              <text className="weave-label" x="48" y="98" fontFamily="Georgia, serif" fontSize="15" fill="#d9a441">build</text>
              <text className="weave-label" x="48" y="148" fontFamily="Georgia, serif" fontSize="15" fill="#e8f0e9">review</text>
            </svg>
            <figcaption>Plan, build and review threads pass through one local controller — your code, your branches, your call.</figcaption>
          </figure>
        </section>

        <section className="proofs" aria-label="Principles">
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
      </main>

      <footer className="site-footer">
        <img src="/brand/devweft-wordmark.svg" alt="DevWeft wordmark" height="36" />
        <p>Apache-2.0 · Open source · No tracking on this site</p>
      </footer>
    </div>
  );
}
