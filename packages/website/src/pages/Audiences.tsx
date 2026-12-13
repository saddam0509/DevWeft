// Audiences (M14 task 3.2; M15 task 3.4 craft pass — one idea per
// band, VISION.md lines kept, no invented quotes; M16 task 3.2 —
// dealt audience-rail moment below).
// Copy (R-J01 slice 3 review fix): ONE presentation — the rail, whose
// detail panel carries the VISION.md audience line verbatim as a
// subtitle plus its own concrete next-step sentence. The former
// second set of band cards duplicated every title and line, so it is
// gone. The "Students:"-style title prefix inside each line renders
// as a styled lead-in span, not a repeated title. The rail controls
// are real <button>s with aria-pressed driving one aria-live detail
// panel (mirroring Providers/Platforms), so keyboard, pointer and
// reduced-motion users keep full access.
import { useState } from 'react';

interface Audience {
  id: string;
  title: string;
  /** VISION.md line, verbatim ("Students: discover free models…"). */
  line: string;
  /** Same line without the leading "Title: " prefix, for the subtitle render. */
  lineBody: string;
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
    lineBody: 'discover free models, learn by building, understand code and architecture, control costs.',
    verb: 'Learn by building',
    detail:
      'Start with a guided first run: find models you can use for free, build something small, and see how the code fits together — without a bill creeping up behind you.',
    linkLabel: 'First 10 minutes guide',
    linkHref:
      'https://github.com/saddam0509/DevWeft/blob/docs/foundation/docs/operations/FIRST-10-MINUTES.md',
  },
  {
    id: 'independent-developers',
    title: 'Independent developers',
    line: 'Independent developers: use existing tools and accounts, execute several projects, recover failures.',
    lineBody: 'use existing tools and accounts, execute several projects, recover failures.',
    verb: 'Run several projects',
    detail:
      'Bring the tools and accounts you already have, run several projects side by side, and pull work back when a run fails. The beginner-friendly presets are a starting point, never a ceiling — the full controls stay right there when you want them.',
    linkLabel: 'Read the README',
    linkHref: 'https://github.com/saddam0509/DevWeft/blob/docs/foundation/README.md',
  },
  {
    id: 'professional-teams',
    title: 'Professional teams',
    line: 'Professional teams: reproducible requirements, independently assigned tasks, review and evidence, safe Git integration.',
    lineBody: 'reproducible requirements, independently assigned tasks, review and evidence, safe Git integration.',
    verb: 'Review and evidence',
    detail:
      'Requirements you can point back to, tasks handed to workers independently, and every result arriving with its review evidence attached — merged into Git only when a person says so.',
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
        One platform for everyone: first-timers get a guided path in, experienced
        developers get the full keyboard-first workspace — nobody gets a lesser version.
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

      <div
        className="audience-rail-detail audience-band"
        data-audience={active.id}
        aria-live="polite"
      >
        <p className="audience-rail-kicker">
          Audience {audienceIndex} of {AUDIENCES.length}
        </p>
        <p className="audience-verb">{active.verb}</p>
        <h2>{active.title}</h2>
        <p className="audience-line">
          <span className="audience-line-lead">{active.title}: </span>
          {active.lineBody}
        </p>
        <p>{active.detail}</p>
        <p className="audience-link-row">
          <a className="audience-link" href={active.linkHref}>
            {active.linkLabel}
          </a>
        </p>
      </div>
    </section>
  );
}
