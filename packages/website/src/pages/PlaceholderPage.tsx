// Placeholder route pages (M14 task 1.3).
// Later page workers (tasks 2.x–5.x) replace each slot's contents
// with the real explainer copy from VISION/README. Until then every
// hash route renders a labelled section so the router is testable
// end-to-end and no nav link dead-ends.
export interface PlaceholderPageProps {
  /** Route id, also the section id asserted by tests. */
  pageId: string;
  title: string;
  summary: string;
}

export function PlaceholderPage({ pageId, title, summary }: PlaceholderPageProps) {
  return (
    <section className="page wrap" aria-labelledby="page-title">
      <h1 id="page-title" tabIndex={-1}>
        {title}
      </h1>
      <div className="placeholder-panel">
        <p>{summary}</p>
      </div>
      <p className="page-copy" data-page-id={pageId} hidden>
        {pageId}
      </p>
    </section>
  );
}
