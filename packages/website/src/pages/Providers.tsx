// Providers route (M14 task 4.2; DW-001/DW-024; ADR-021; M15 task 3.1;
// M16-03 task 3.3). Provider-neutral lanes plus the deterministic
// merit ordering the controller applies after eligibility filtering.
// The lane controls are real <button> elements with aria-pressed
// driving one aria-live detail panel, mirroring the architecture hub
// (M14-04): keyboard, pointer and focus all select a lane. The page
// carries the dealt moment data-moment="lane-focus"; the pressed
// lane also marks its summary card is-active (/* M16-03 arch/providers
// */ block), so button, detail panel and card stay in sync without
// any extra motion. No promise is made that any third-party model
// stays free, because eligibility is re-derived for every run from
// price and access evidence.
import { useState } from 'react';
import { QuotaRelay } from '../components/modules/QuotaRelay.tsx';
import { SubscriptionsComposer } from '../components/modules/SubscriptionsComposer.tsx';

const LANES = [
  {
    id: 'free',
    title: 'Free',
    body: 'Models their provider offers at no cost. A model stays in this lane only while its price and access evidence back that up — checked fresh at dispatch, never assumed.',
    detail:
      'A model earns the free lane only while reviewed price and access evidence say it costs nothing — re-checked at every dispatch, with an unknown price treated as paid, so an unpriced model never slips in by accident. And DevWeft makes no promise that any provider keeps a model free: when the evidence changes, the lane changes or the work waits.',
  },
  {
    id: 'subscription',
    title: 'Subscription',
    body: 'Models covered by a plan you already pay for. DevWeft uses your existing accounts and signs in natively — it never sends a request to a different provider on your behalf.',
    detail:
      'These run through accounts you already hold, signed in the normal way. DevWeft never routes a request to a different provider behind your back. And once a candidate passes eligibility, it competes on merit with every other lane — your plan doesn’t buy it a better rank.',
  },
  {
    id: 'metered',
    title: 'Metered',
    body: 'Pay-per-use API access. Metered models run only when you’ve explicitly allowed spending — the default policy is free-only, so they stay parked until you opt in.',
    detail:
      'Metered means pay-per-use, and it only ever runs under a spend policy you set yourself. Out of the box that policy is free-only: metered candidates stay parked until you opt in, and missing price evidence counts as paid — so nothing can spend unexpectedly.',
  },
  {
    id: 'local',
    title: 'Local',
    body: 'Models running on your own hardware. No network model calls and no per-token charges — in exchange for whatever capability your machine can actually supply.',
    detail:
      'Local models run on your hardware, so there are no network calls and no per-token charges. They pass the same eligibility filter as every other lane — capability, context fit, reviewed evidence — then compete on merit at dispatch like everyone else.',
  },
] as const;

type LaneId = (typeof LANES)[number]['id'];

const MERIT_INPUTS = [
  { name: 'Capability', body: 'How well the candidate matches the capabilities this task needs.' },
  { name: 'Catalogue', body: 'Context headroom and harness strengths from the catalogue snapshot.' },
  { name: 'Pass rate', body: 'Recorded review outcomes for this provider and model.' },
  { name: 'Preference', body: 'Your own ordering of providers and models.' },
  { name: 'Headroom', body: 'Remaining quota headroom on the account that would run it.' },
] as const;

export function Providers() {
  const [activeId, setActiveId] = useState<LaneId>('free');
  const active = LANES.find((lane) => lane.id === activeId) ?? LANES[0]!;
  const laneIndex = LANES.findIndex((lane) => lane.id === activeId) + 1;

  return (
    <section className="page wrap providers-page" data-moment="lane-focus" aria-labelledby="page-title">
      <h1 id="page-title" tabIndex={-1}>
        Provider-neutral. Your accounts, your call.
      </h1>
      <p className="lede">
        Bring whatever access you already have — free, subscription, metered or local
        models. For every task, DevWeft first filters out anything ineligible, then
        ranks what’s left by merit. The same pick, every time, for the same inputs.
      </p>

      <div className="provider-controls" role="group" aria-label="Provider lanes">
        {LANES.map((lane) => (
          <button
            key={lane.id}
            type="button"
            className="provider-lane-btn"
            data-lane-btn={lane.id}
            aria-pressed={activeId === lane.id}
            onClick={() => setActiveId(lane.id)}
            onMouseEnter={() => setActiveId(lane.id)}
            onFocus={() => setActiveId(lane.id)}
          >
            {lane.title}
          </button>
        ))}
      </div>

      <div className="provider-detail" aria-live="polite">
        <p className="provider-kicker">
          Provider lane {laneIndex} of {LANES.length}
        </p>
        <h2>{active.title} lane</h2>
        <p>{active.detail}</p>
        <p>
          Every lane goes through the same two steps: eligibility first — reviewed
          price and access evidence, your spend policy, minimum context — then a
          merit ranking. An unknown price counts as paid. And when nothing qualifies,
          the work waits rather than spending by accident.
        </p>
      </div>

      <div className="provider-lanes">
        {LANES.map((lane) => (
          <article
            key={lane.id}
            className={activeId === lane.id ? 'provider-lane is-active' : 'provider-lane'}
            data-lane={lane.id}
            aria-current={activeId === lane.id ? 'true' : undefined}
          >
            <h2>{lane.title}</h2>
            <p>{lane.body}</p>
          </article>
        ))}
      </div>

      <QuotaRelay />

      <SubscriptionsComposer />

      <h2 className="providers-h2">How a worker gets picked</h2>
      <p className="page-copy">
        Every dispatch runs the same two steps. First, the eligibility filter: reviewed
        price and access evidence, a fit with your spend policy, and enough context for
        the task. An unknown price counts as paid, so an unpriced model is never
        mistaken for a free one.
      </p>
      <p className="page-copy">
        Then the survivors are ranked by merit — capability fit, catalogue headroom,
        recorded pass rate, your preference order, and the headroom left on the account
        that would run it — with fixed tie-breaks, so the same inputs always produce
        the same pick. Ranking can never resurrect a candidate eligibility rejected.
      </p>

      <ul className="merit-list" aria-label="The five merit inputs">
        {MERIT_INPUTS.map((input) => (
          <li key={input.name}>
            <strong>{input.name}</strong> — {input.body}
          </li>
        ))}
      </ul>

      <div className="providers-note" role="note">
        <h2>What DevWeft does not promise</h2>
        <p>
          Provider terms change whenever the provider wants: a model can be repriced,
          rate-limited or withdrawn at any time. So DevWeft promises nothing about any
          model staying free or available. Instead, eligibility is re-derived on every
          dispatch — from the catalogue snapshot, live listings and your reviewed
          overlay — and when nothing qualifies, the work waits.
        </p>
      </div>

      <p className="page-copy" data-page-id="providers">
        The controller, store and scheduler all run on your machine. The only traffic
        that leaves it is the model calls you have authorised.
      </p>
    </section>
  );
}
