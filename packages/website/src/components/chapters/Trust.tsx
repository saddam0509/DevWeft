// Story chapter 7 — trust and honesty (website-v2-story task 2.2;
// design.md path 7): only verified behaviour is claimed here — local-first,
// no telemetry, secrets in the OS key vault, sandboxed workers, unknown
// price counts as paid, protected-branch merges stay yours. The linked
// Known limits section in the README is the honest long form.

export function Trust() {
  return (
    <section className="wrap story-chapter" data-story-chapter="trust" aria-labelledby="trust-title">
      <h2 id="trust-title">Trust and honesty: local-first, and explicit about limits</h2>
      <div className="story-cards">
        <article className="story-card">
          <h3>Local-first, by design</h3>
          <p>
            One local controller owns the task store; nothing leaves your machine
            unless you configure it to. No telemetry, no mandatory cloud account.
          </p>
        </article>
        <article className="story-card">
          <h3>Secrets stay yours</h3>
          <p>
            API keys are held in the OS keychain key vault rather than in project
            files, and workers run sandboxed — per-task clones on their own
            branches, never straight at your checkout.
          </p>
        </article>
        <article className="story-card">
          <h3>No unexpected spend</h3>
          <p>
            An unknown price is treated as paid, and free-only mode fails closed:
            if DevWeft cannot prove a model is free, it does not use it. Merging to
            a protected branch always stays yours to approve and do.
          </p>
        </article>
      </div>
      <p className="story-link-row">
        Honest limits, in the open:{' '}
        <a className="audience-link" href="https://github.com/saddam0509/DevWeft/blob/docs/foundation/README.md#known-limits">Known limits in the README</a>
      </p>
    </section>
  );
}
