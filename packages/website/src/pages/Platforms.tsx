// Platforms route (M14 task 4.3; DW-001/DW-024; ADR-022/023).
// Linux, macOS and Windows are all considered targets. The Windows
// card carries the README disclosure verbatim in substance: Windows
// runs at sandbox level L0 with reduced isolation.
const PLATFORM_CARDS = [
  {
    id: 'linux',
    title: 'Linux',
    level: 'L1 · bubblewrap',
    body: 'The reference platform. Linux workers run under bubblewrap at L1 today, with L2 available where the host supports it. L1 currently allows network egress — there is no allowlist yet (ADR-022).',
  },
  {
    id: 'macos',
    title: 'macOS',
    level: 'L1 · Seatbelt',
    body: 'macOS workers run under Seatbelt at L1, with L2 where supported. macOS L1 and L2 are proven on GitHub macOS runners; they are not yet proven on a real Mac running a real agent.',
  },
  {
    id: 'windows',
    title: 'Windows',
    level: 'L0 · reduced isolation',
    body: 'Windows runs at L0 only ("reduced isolation"): there is no L1 or L2 sandbox on Windows yet, so task processes run without the OS sandbox other platforms get. Consider this before running untrusted code on Windows.',
  },
] as const;

export function Platforms() {
  return (
    <section className="page wrap platforms-page" aria-labelledby="page-title">
      <h1 id="page-title" tabIndex={-1}>
        Linux, macOS and Windows — honestly labelled.
      </h1>
      <p className="lede">
        All three operating systems are considered in every design. What differs is
        how far the worker sandbox goes on each one.
      </p>

      <div className="platform-cards">
        {PLATFORM_CARDS.map((card) => (
          <article key={card.id} className="platform-card" data-platform={card.id}>
            <p className="platform-level">{card.level}</p>
            <h2>{card.title}</h2>
            <p>{card.body}</p>
          </article>
        ))}
      </div>

      <div className="platforms-note" role="note">
        <h2>Windows L0 disclosure</h2>
        <p>
          Windows is supported at sandbox level L0 only — reduced isolation, with no
          L1 or L2 available. Linux and macOS carry the stronger sandbox levels
          described above. If that gap matters for your threat model, run workers on
          Linux or macOS, or keep Windows tasks to code you already trust.
        </p>
      </div>

      <p className="page-copy" data-page-id="platforms">
        Node.js 24 and Git are the prerequisites on every platform; run{' '}
        <code>dw doctor</code> after install to see which sandbox levels your machine
        actually reports.
      </p>
    </section>
  );
}
