// Platforms route (M14 task 4.3; DW-001/DW-024; ADR-022/023; M15 task 3.2;
// M16 task 3.4 — dealt moment `os-matrix` on the section; R-J01 slice 2
// — OA-20 honesty pass).
// Linux, macOS and Windows are all considered targets. Only Linux is
// verified on hardware today; macOS L1/L2 evidence comes from GitHub
// runner CI, not a real Mac, and Windows carries no verified sandbox
// behaviour beyond the L0 disclosure below. The Windows card carries
// the README disclosure verbatim in substance: Windows runs at sandbox
// level L0 with reduced isolation. Each card is a real <button> in a
// pressed group so keyboard tab + Enter/Space and pointer users can
// highlight any OS; the note below always states the Windows L0
// disclosure regardless of selection.
import { useState } from 'react';

const PLATFORM_CARDS = [
  {
    id: 'linux',
    title: 'Linux',
    level: 'L1 · bubblewrap',
    body: 'The reference platform — the only OS verified on real hardware today. Linux workers run under bubblewrap at L1, with L2 available where the host supports it. L1 currently allows network egress — there is no allowlist yet (ADR-022).',
    detail:
      'Linux is the reference platform — the only OS verified on real hardware today: workers run under bubblewrap at L1, with L2 available where the host supports it. L1 currently allows network egress — there is no allowlist yet (ADR-022).',
  },
  {
    id: 'macos',
    title: 'macOS',
    level: 'L1 · Seatbelt',
    body: 'macOS workers run under Seatbelt at L1, with L2 where supported. L1 and L2 are exercised on GitHub macOS runners in CI; they are not yet verified on a real Mac running a real agent.',
    detail:
      'macOS workers run under Seatbelt at L1, with L2 where supported. L1 and L2 are exercised on GitHub macOS runners in CI; they are not yet verified on a real Mac running a real agent.',
  },
  {
    id: 'windows',
    title: 'Windows',
    level: 'L0 · reduced isolation',
    body: 'Windows runs at L0 only ("reduced isolation"): there is no L1 or L2 sandbox on Windows yet, so task processes run without the OS sandbox other platforms get. Consider this before running untrusted code on Windows.',
    detail:
      'Windows is the honest exception: it runs at sandbox level L0 only — reduced isolation, with no L1 or L2 available on Windows yet. Task processes run without the OS sandbox other platforms get, so keep Windows tasks to code you already trust.',
  },
] as const;

type PlatformId = (typeof PLATFORM_CARDS)[number]['id'];

export function Platforms() {
  const [activeId, setActiveId] = useState<PlatformId>('linux');
  const active = PLATFORM_CARDS.find((card) => card.id === activeId) ?? PLATFORM_CARDS[0]!;

  return (
    <section className="page wrap platforms-page" aria-labelledby="page-title" data-moment="os-matrix">
      <h1 id="page-title" tabIndex={-1}>
        Linux, macOS and Windows — honestly labelled.
      </h1>
      <p className="lede">
        All three operating systems are considered in every design. What differs is
        how far the worker sandbox goes on each one — and how far it is actually
        verified: Linux on real hardware, macOS in CI only, Windows at L0.
      </p>

      <div className="platform-controls" role="group" aria-label="Operating systems">
        {PLATFORM_CARDS.map((card) => (
          <button
            key={card.id}
            type="button"
            className="platform-btn"
            data-platform-btn={card.id}
            aria-pressed={activeId === card.id}
            onClick={() => setActiveId(card.id)}
            onMouseEnter={() => setActiveId(card.id)}
            onFocus={() => setActiveId(card.id)}
          >
            {card.title} — <span className="platform-btn-level">{card.level}</span>
          </button>
        ))}
      </div>

      <p className="platform-detail" aria-live="polite">
        {active.title}: {active.detail}
      </p>

      <div className="platform-cards">
        {PLATFORM_CARDS.map((card) => (
          <article
            key={card.id}
            className={activeId === card.id ? 'platform-card is-active' : 'platform-card'}
            data-platform={card.id}
            aria-current={activeId === card.id ? 'true' : undefined}
          >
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
          L1 or L2 available. Linux carries the stronger, hardware-verified sandbox
          levels described above; macOS levels are CI-only evidence for now. If that
          gap matters for your threat model, run workers on verified Linux, or keep
          Windows tasks to code you already trust.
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
