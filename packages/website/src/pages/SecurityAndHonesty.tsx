// Security & honesty route (website-v2-story task 1.1 foundation
// page; DW-001/DW-024; ADR-028/035): local-first storage, OS
// keychain/vault secrets, sandboxed workers and the honest limits
// already disclosed on the platforms page. Copy stays inside
// README/VISION claims — no telemetry, no unexpected spend, humans
// own merges.
export function SecurityAndHonesty() {
  return (
    <section
      className="page wrap security-and-honesty"
      data-page-id="security-and-honesty"
      aria-labelledby="page-title"
    >
      <h1 id="page-title" tabIndex={-1}>
        Security &amp; honesty
      </h1>
      <p className="lede">
        Local-first, no telemetry, secrets in the OS keychain/vault and sandboxed
        workers — with the known limits stated plainly.
      </p>

      <div className="proofs">
        <article>
          <h2>Local-first, no telemetry</h2>
          <p>
            One local process owns the store on your machine; the website sets no
            tracking either. The catalogue refresh stays off until you turn it on
            yourself, and <code>dw doctor</code> reports your paths, sandbox
            levels and overlay status without uploading anything.
          </p>
        </article>
        <article>
          <h2>Secrets stay in the vault</h2>
          <p>
            Provider keys are stored only through the operating system keychain:
            Linux <code>secret-tool</code>, macOS <code>security</code>, Windows
            DPAPI. The database holds metadata only, and without a usable
            keychain tool nothing is stored at all.
          </p>
        </article>
        <article>
          <h2>Sandboxed workers, honestly labelled</h2>
          <p>
            Linux is verified on real hardware (bubblewrap L1, L2 where supported,
            though L1 currently allows network egress). macOS runs under Seatbelt
            exercised in CI, not yet on a real Mac. Windows runs at L0 only —
            reduced isolation, with no L1 or L2 sandbox yet.
          </p>
        </article>
        <article>
          <h2>No unexpected spend</h2>
          <p>
            Bring whatever access you already have — free, subscription, metered
            or local models. Price and access evidence is re-checked at every
            dispatch: an unknown price counts as paid, the default policy is
            free-only, and paid lanes run only when you have allowed spending
            yourself.
          </p>
        </article>
        <article>
          <h2>Humans approve merges</h2>
          <p>
            Workers build in per-task clones on their own branches; finished work
            arrives awaiting review. Nothing merges to a protected branch on its
            own — you approve the work, and the merge itself is yours to do in Git.
          </p>
        </article>
      </div>

      <div className="cta-row">
        <a className="cta-secondary" href="#/open-source">
          Open source
        </a>
        <a className="cta-secondary" href="#/get-started">
          Get started
        </a>
      </div>
    </section>
  );
}
