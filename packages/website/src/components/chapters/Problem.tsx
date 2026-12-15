// Story chapter 2 — the problem (website-v2-story task 2.2; design.md
// "The problem"): three short cards, then the quota-relay module (M1,
// R-J06 mount) plays the "Limits stop the work" card as a labelled
// illustration with fictional times. Real terminal screenshots arrive
// with the media task; nothing here is invented.
import { QuotaRelay } from '../modules/QuotaRelay.tsx';

export function Problem() {
  return (
    <section className="wrap story-chapter" data-story-chapter="problem" aria-labelledby="problem-title">
      <h2 id="problem-title">The problem: your AI tools work alone</h2>
      <p className="story-lede">
        Each AI coding tool runs in its own window, with its own memory of your project.
        Nothing coordinates them — so you become the coordinator.
      </p>
      <div className="story-cards">
        <article className="story-card">
          <h3>Your AI tools work alone</h3>
          <p>
            Five terminals, five contexts, five answers to the same question. The
            plan one tool wrote is invisible to the tool writing the code, and every
            handover is copy-and-paste through you.
          </p>
        </article>
        <article className="story-card">
          <h3>Limits stop the work</h3>
          <p>
            A quota-reached banner in the middle of a task means that run simply
            stops. The work waits for a timer instead of continuing somewhere else.
          </p>
        </article>
        <article className="story-card">
          <h3>Students can&rsquo;t pay for any of it</h3>
          <p>
            The strongest models sit behind subscriptions. A student with a laptop
            and talent has no team to learn on — just one tool, alone, waiting for
            the next reset.
          </p>
        </article>
      </div>
      <QuotaRelay />
    </section>
  );
}
