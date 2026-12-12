// Audiences (M14 task 3.2; M15 task 3.4 craft pass — one idea per
// band, VISION.md lines kept, no invented quotes; M16 task 3.2 —
// dealt audience-rail moment below).
// Copy is the VISION.md Audiences lines verbatim, expanded only with
// principle 11 (same platform, presets must not lock out advanced
// features). The rail controls are real <button>s with aria-pressed
// driving one aria-live detail panel (mirroring Providers/Platforms),
// so keyboard, pointer and reduced-motion users keep full access; all
// three bands stay in the DOM below the rail.
import { useState } from 'react';

interface Audience {
  id: string;
  title: string;
  line: string;
  verb: string;
  linkLabel: string;
  linkHref: string;
  detail: string;
}

type AudienceId = (typeof AUDIENCES)[number]['id'];

const AUDIENCES: readonly Audience[] = [
  {
    id: 'students',
    title: 'Students',
    line: 'Students: discover free models, learn by building, understand code and architecture, control costs.',
    verb: 'Learn by building',
    detail:
      'Students discover free models, learn by building, understand code and architecture, and control costs — on the same platform as everyone else.',
    linkLabel: 'First 10 minutes guide',
    linkHref:
      'https://github.com/saddam0509/DevWeft/blob/docs/foundation/docs/operations/FIRST-10-MINUTES.md',
  },
  {
    id: 'independent-developers',
    title: 'Independent developers',
    line: 'Independent developers: use existing tools and accounts, execute several projects, recover failures.',
    verb: 'Run several projects',
    detail:
      'Independent developers use existing tools and accounts, execute several projects, and recover failures — presets never lock out advanced features.',
    linkLabel: 'Read the README',
    linkHref: 'https://github.com/saddam0509/DevWeft/blob/docs/foundation/README.md',
  },
  {
    id: 'professional-teams',
    title: 'Professional teams',
    line: 'Professional teams: reproducible requirements, independently assigned tasks, review and evidence, safe Git integration.',
    verb: 'Review and evidence',
    detail:
      'Professional teams get reproducible requirements, independently assigned tasks, review and evidence, and safe Git integration on the same platform.',
    linkLabel: 'How it works',
    linkHref: '#/how-it-works',
  },
];

export function Audiences() {
  const [activeId, setActiveId] = useState<AudienceId>(AUDIENCES[0].id);
  const active = AUDIENCES.find((audience) => audience.id === activeId) ?? AUDIENCES[0]!;
  const audienceIndex = AUDIENCES.findIndex((audience) => audience.id === activeId) + 1;

  return (
    <section
      className="page wrap audiences"
      aria-labelledby="page-title"
      data-page-id="audiences"
      data-moment="audience-rail"
    >
      <h1 id="page-title" tabIndex={-1}>
        Who it is for
      </h1>
      <p className="lede">
        Students and professionals use the same platform; optional learning support and
        operating presets must not lock out advanced features.
      </p>

      <div className="audience-rail" role="group" aria-label="Audiences">
        {AUDIENCES.map((audience) => (
          <button
            key={audience.id}
            type="button"
            className="audience-rail-btn"
            data-audience-btn={audience.id}
            aria-pressed={activeId === audience.id}
            onClick={() => setActiveId(audience.id)}
            onMouseEnter={() => setActiveId(audience.id)}
            onFocus={() => setActiveId(audience.id)}
          >
            {audience.title}
          </button>
        ))}
      </div>

      <div className="audience-rail-detail" aria-live="polite">
        <p className="audience-rail-kicker">
          Audience {audienceIndex} of {AUDIENCES.length}
        </p>
        <h2>{active.title}</h2>
        <p>{active.detail}</p>
        <p className="audience-link-row">
          <a className="audience-link" href={active.linkHref}>
            {active.linkLabel}
          </a>
        </p>
      </div>

      <div className="audience-bands">
        {AUDIENCES.map((audience) => (
          <article
            key={audience.id}
            id={audience.id}
            data-audience={audience.id}
            className="audience-band"
            aria-labelledby={`${audience.id}-title`}
          >
            <p className="audience-verb">{audience.verb}</p>
            <h2 id={`${audience.id}-title`}>{audience.title}</h2>
            <p>{audience.line}</p>
            <p className="audience-link-row">
              <a className="audience-link" href={audience.linkHref}>
                {audience.linkLabel}
              </a>
            </p>
          </article>
        ))}
      </div>
    </section>
  );
}
