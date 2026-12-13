// Open source route (M14 task 5.1; M15 task 3.4 craft pass; M16 task 3.4
// — dealt moment `licence-reveal` on the section; spine #6
// made concrete: licence file, `dw doctor`, catalogue opt-in, Git
// merge ownership). Claims stay inside README/VISION: Apache-2.0
// licence, no telemetry (ADR-035), no mandatory paid DevWeft
// subscription, and human ownership of protected-branch merges.
// Third-party providers set their own terms — DevWeft promises
// nothing about their pricing.
export function OpenSource() {
  return (
    <section className="page wrap" aria-labelledby="page-title" data-page-id="open-source" data-moment="licence-reveal">
      <h1 id="page-title" tabIndex={-1}>
        Open source
      </h1>
      <p className="lede">
        DevWeft is Apache-2.0 open source — free and open for everyone to inspect,
        use and build on, on their own machine.
      </p>

      <div className="oss-principles">
        <article className="oss-principle">
          <h2>Licence: Apache-2.0</h2>
          <p>
            The licence text ships in the repository (
            <a href="https://github.com/saddam0509/DevWeft/blob/docs/foundation/LICENSE">
              LICENSE
            </a>
            ). Read every line, run it on your own machine, and modify it under the
            licence terms — no account, no DevWeft paywall in the way.
          </p>
        </article>

        <article className="oss-principle">
          <h2>No telemetry</h2>
          <p>
            No telemetry: no usage statistics, crash reports or identifiers leave
            your machine, and there is no tracking on this site either (ADR-035).
            Even the catalogue refresh stays off until you turn it on yourself.
          </p>
        </article>

        <article className="oss-principle">
          <h2>No mandatory paid subscription</h2>
          <p>
            DevWeft runs as a local-first controller with no mandatory paid
            DevWeft subscription and no mandatory cloud account — use the model
            access you already have: free, subscription, metered or local.
            Providers set their own terms and prices; DevWeft makes no promise about what any provider charges.
          </p>
        </article>

        <article className="oss-principle">
          <h2>Human ownership of merges</h2>
          <p>
            Agents work in per-task clones on their own branches, so nothing reaches
            your mainline by accident. The human owns the merge: protected branches never merge without you, and
            <code> approve-merge </code>
            always refuses — you approve the work, and the merge itself is yours to do in Git.
          </p>
        </article>
      </div>

      <figure className="oss-brand-block">
        <span className="logo-inset">
          <img
            className="logo-inset-img"
            src="/DevWeft%20Logo.png"
            alt="DevWeft logo — woven pathways converging into a D"
            width="160"
          />
        </span>
        <figcaption className="oss-brand-caption">
          This is the original DevWeft logo, on the light surface the brand guidelines
          require. Until a simplified vector emblem is approved, the header and footer
          carry the text wordmark instead.
        </figcaption>
      </figure>

      <p className="page-copy oss-doctor">
        Don’t take our word for it — run <code>dw doctor</code> on your own machine to see
        the paths, sandbox levels and overlay status DevWeft reports locally. Nothing is
        uploaded to make that check work.
      </p>

      <div className="cta-row">
        <a className="cta" href="https://github.com/saddam0509/DevWeft">
          Browse the repository on GitHub
        </a>
        <a
          className="cta-secondary"
          href="https://github.com/saddam0509/DevWeft/blob/docs/foundation/README.md"
        >
          Read the README
        </a>
        <a
          className="cta-secondary"
          href="https://github.com/saddam0509/DevWeft/blob/docs/foundation/docs/operations/FIRST-10-MINUTES.md"
        >
          First 10 minutes guide
        </a>
      </div>
    </section>
  );
}
