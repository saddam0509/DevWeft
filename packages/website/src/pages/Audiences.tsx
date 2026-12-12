// Audiences (M14 task 3.2; M15 task 3.4 craft pass — one idea per
// band, VISION.md lines kept, no invented quotes.)
// Copy is the VISION.md Audiences lines verbatim, expanded only with
// principle 11 (same platform, presets must not lock out advanced
// features). No testimonials, star ratings, or invented quotes.

interface Audience {
  id: string;
  title: string;
  line: string;
  verb: string;
  linkLabel: string;
  linkHref: string;
}

const AUDIENCES: readonly Audience[] = [
  {
    id: 'students',
    title: 'Students',
    line: 'Students: discover free models, learn by building, understand code and architecture, control costs.',
    verb: 'Learn by building',
    linkLabel: 'First 10 minutes guide',
    linkHref:
      'https://github.com/saddam0509/DevWeft/blob/docs/foundation/docs/operations/FIRST-10-MINUTES.md',
  },
  {
    id: 'independent-developers',
    title: 'Independent developers',
    line: 'Independent developers: use existing tools and accounts, execute several projects, recover failures.',
    verb: 'Run several projects',
    linkLabel: 'Read the README',
    linkHref: 'https://github.com/saddam0509/DevWeft/blob/docs/foundation/README.md',
  },
  {
    id: 'professional-teams',
    title: 'Professional teams',
    line: 'Professional teams: reproducible requirements, independently assigned tasks, review and evidence, safe Git integration.',
    verb: 'Review and evidence',
    linkLabel: 'How it works',
    linkHref: '#/how-it-works',
  },
];

export function Audiences() {
  return (
    <section className="page wrap audiences" aria-labelledby="page-title" data-page-id="audiences">
      <h1 id="page-title" tabIndex={-1}>
        Who it is for
      </h1>
      <p className="lede">
        Students and professionals use the same platform; optional learning support and
        operating presets must not lock out advanced features.
      </p>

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
