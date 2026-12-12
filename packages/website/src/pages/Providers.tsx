// Providers route (M14 task 4.2; DW-001/DW-024; ADR-021).
// Provider-neutral lanes plus the deterministic merit ordering the
// controller applies after eligibility filtering. No promise is made
// that any third-party model stays free, because eligibility is
// re-derived for every run from price and access evidence.
const LANES = [
  {
    id: 'free',
    title: 'Free',
    body: 'Models offered at no cost by their provider. A model counts here only while its price and access evidence say so — availability is checked at dispatch time, never assumed.',
  },
  {
    id: 'subscription',
    title: 'Subscription',
    body: 'Models covered by a plan you already pay for. The controller uses your existing accounts and signs in natively; it never routes a request to a different provider on your behalf.',
  },
  {
    id: 'metered',
    title: 'Metered',
    body: 'Pay-per-use API access. Metered runs happen only under an explicit spend policy you set — by default the spend policy is free-only, so metered candidates stay parked.',
  },
  {
    id: 'local',
    title: 'Local',
    body: 'Models running on your own hardware. Local candidates avoid network calls and per-token charges, at the cost of capability headroom your machine can actually supply.',
  },
] as const;

const MERIT_INPUTS = [
  { name: 'Capability', body: 'How well the candidate matches the capabilities this task needs.' },
  { name: 'Catalogue', body: 'Context headroom and harness strengths from the catalogue snapshot.' },
  { name: 'Pass rate', body: 'Recorded review outcomes for this provider and model.' },
  { name: 'Preference', body: 'Your own ordering of providers and models.' },
  { name: 'Headroom', body: 'Remaining quota headroom on the account that would run it.' },
] as const;

export function Providers() {
  return (
    <section className="page wrap providers-page" aria-labelledby="page-title">
      <h1 id="page-title" tabIndex={-1}>
        Provider-neutral. Your accounts, your call.
      </h1>
      <p className="lede">
        DevWeft runs on free, subscription, metered and local models. Selection is
        dynamic: eligibility first, then a deterministic merit ranking per task.
      </p>

      <div className="provider-lanes">
        {LANES.map((lane) => (
          <article key={lane.id} className="provider-lane" data-lane={lane.id}>
            <h2>{lane.title}</h2>
            <p>{lane.body}</p>
          </article>
        ))}
      </div>

      <h2 className="providers-h2">How a worker gets picked</h2>
      <p className="page-copy">
        Every dispatch runs the same two steps. First the eligibility filter: a
        candidate must have reviewed price and access evidence, must fit the spend
        policy, and must meet the task&apos;s minimum context. An unknown price counts
        as paid, so an unpriced model is never treated as free by accident.
      </p>
      <p className="page-copy">
        Second, the surviving candidates are ordered by merit — capability fit,
        catalogue headroom, recorded pass rate, your preference order, and account
        headroom — with canonical tie-breaks, so identical inputs always produce the
        identical pick. Ranking can never promote a candidate that eligibility
        already rejected.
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
          Third-party access terms change. A provider can reprice, rate-limit or
          withdraw a model at any time, so DevWeft makes no promise that any model
          stays free or available. Eligibility is re-derived from the catalogue
          snapshot, live listings and your reviewed overlay on every dispatch — and
          when nothing is eligible, work waits instead of spending unexpectedly.
        </p>
      </div>

      <p className="page-copy" data-page-id="providers">
        Local-first means the controller, store and scheduler run on your machine;
        only the model calls you have authorised leave it.
      </p>
    </section>
  );
}
