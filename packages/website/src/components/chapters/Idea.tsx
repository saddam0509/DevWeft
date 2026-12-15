// Story chapter 3 — the idea (website-v2-story task 2.2; design.md
// "The idea"): one coordinator turns a goal into an ordered team run. The
// scroll-scrubbed orchestration graph (M2) arrives with the modules task;
// until then the goal → plan → execute → verify flow panel carries the
// sequence as plain text, with an honest illustration label.

export function Idea() {
  return (
    <section className="wrap story-chapter" data-story-chapter="idea" aria-labelledby="idea-title">
      <h2 id="idea-title">The idea: one team of agents, one coordinator</h2>
      <p className="story-lede">
        You state the goal. An architect turns it into tasks with dependencies,
        workers on different providers build them in parallel, a reviewer checks
        the result, and nothing ships until you say so.
      </p>
      <figure className="flow-panel" aria-label="The idea, as a four-step flow">
        <p className="story-illustration-label">Illustration of the workflow — the interactive graph arrives with the modules pass.</p>
        <ol className="flow">
          <li><strong>Goal</strong><small>Owner</small></li>
          <li><strong>Plan</strong><small>Architect</small></li>
          <li><strong>Execute</strong><small>Workers</small></li>
          <li><strong>Verify</strong><small>Review</small></li>
        </ol>
        <figcaption>
          Goal → architect plans → tasks with dependencies → workers on different
          providers in parallel → review → verified.
        </figcaption>
      </figure>
    </section>
  );
}
