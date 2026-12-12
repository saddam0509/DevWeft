// Audiences (M14 task 3.2; DESIGN.md messaging spine #3).
// Copy is the VISION.md Audiences lines verbatim, expanded only with
// principle 11 (same platform, presets must not lock out advanced
// features). No testimonials, star ratings, or invented quotes.

interface Audience {
  id: string;
  title: string;
  line: string;
}

const AUDIENCES: readonly Audience[] = [
  {
    id: 'students',
    title: 'Students',
    line: 'Students: discover free models, learn by building, understand code and architecture, control costs.',
  },
  {
    id: 'independent-developers',
    title: 'Independent developers',
    line: 'Independent developers: use existing tools and accounts, execute several projects, recover failures.',
  },
  {
    id: 'professional-teams',
    title: 'Professional teams',
    line: 'Professional teams: reproducible requirements, independently assigned tasks, review and evidence, safe Git integration.',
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
            <h2 id={`${audience.id}-title`}>{audience.title}</h2>
            <p>{audience.line}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
