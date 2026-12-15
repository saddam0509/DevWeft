// Story strip between the problem and the idea (website-v2-story task 2.2;
// design.md "Why DevWeft" story strip): a short first-person maintainer
// note. Unattributed beyond the role signature — no personal name, per the
// brief.

export function Why() {
  return (
    <section className="wrap story-chapter" data-story-chapter="why" aria-labelledby="why-title">
      <h2 id="why-title">Why DevWeft</h2>
      <blockquote className="why-note">
        <p>I pay for five AI subscriptions because real software needs them. Students can&rsquo;t. I built DevWeft so one person can make them all work together, and so the next generation can start with nothing but free models and a laptop.</p>
        <footer>— the DevWeft maintainer</footer>
      </blockquote>
    </section>
  );
}
