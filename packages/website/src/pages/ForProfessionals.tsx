// For professionals route (website-v2-story task 1.1 foundation
// page; DW-001/DW-023; ADR-028/035): the professional half of the
// retired /audiences page, carrying VISION.md's professional-teams
// line. DevWeft uses the accounts you already hold — it never pools
// or shares them, and each provider's terms stay its own. The
// subscriptions composer (M6) and steering chat (M3, R-J06 mounts)
// play on this page.
import { PRODUCT_ASSETS } from '../assets.ts';
import { SteeringChat } from '../components/modules/SteeringChat.tsx';
import { SubscriptionsComposer } from '../components/modules/SubscriptionsComposer.tsx';

export function ForProfessionals() {
  return (
    <section
      className="page wrap for-professionals"
      data-page-id="for-professionals"
      aria-labelledby="page-title"
    >
      <h1 id="page-title" tabIndex={-1}>
        For professionals
      </h1>
      <p className="lede">
        Reproducible requirements, independently assigned tasks, review and
        evidence, safe Git integration.
      </p>

      <div className="proofs">
        <article>
          <h2>Your subscriptions, one queue</h2>
          <p>
            Bring the tools and accounts you already have — free, subscription,
            metered or local. DevWeft signs in natively through your existing
            accounts and never sends a request to a different provider on your
            behalf.
          </p>
        </article>
        <article>
          <h2>Assigned by merit, re-checked every dispatch</h2>
          <p>
            Eligibility is re-derived for every run from price and access
            evidence, then candidates compete on capability, catalogue fit,
            recorded review outcomes, your preference and remaining headroom.
            When one provider hits its limit, the task hands over and continues
            elsewhere.
          </p>
        </article>
        <article>
          <h2>Review evidence before anything lands</h2>
          <p>
            Requirements you can point back to, tasks handed to workers
            independently, and every result arriving with its evidence attached
            — merged into Git only when a person says so.
          </p>
        </article>
      </div>

      <SubscriptionsComposer />

      <SteeringChat />

      <figure className="app-frame for-professionals-frame">
        <div className="app-frame-bar" aria-hidden="true">
          <span className="app-frame-title">DevWeft — Tasks</span>
          <span className="app-frame-status">local · loopback</span>
        </div>
        <img
          src={PRODUCT_ASSETS.tasksDark}
          alt="DevWeft tasks screen listing agent-run tasks with their state, owner and attempt, some reviewed and some awaiting review"
        />
        <figcaption>
          Tasks in the local web UI after agent runs. Captured from the current
          build on a local test project.
        </figcaption>
      </figure>

      <div className="cta-row">
        <a className="cta-secondary" href="#/how-it-works">
          How it works
        </a>
        <a
          className="cta-secondary"
          href="https://github.com/saddam0509/DevWeft/blob/docs/foundation/README.md"
        >
          Read the README
        </a>
      </div>
    </section>
  );
}
