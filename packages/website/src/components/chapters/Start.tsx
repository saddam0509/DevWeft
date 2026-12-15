// Story chapter 8 — start (website-v2-story task 2.2; design.md path 8):
// prerequisites and the verified docs. The install picker (M8, R-J06
// mount) carries the verbatim OS commands with its copy control;
// no invented commands appear anywhere in this chapter.
import { InstallPicker } from '../modules/InstallPicker.tsx';

export function Start() {
  return (
    <section className="wrap story-chapter" data-story-chapter="start" aria-labelledby="start-title">
      <h2 id="start-title">Start: your first run in minutes</h2>
      <p className="story-lede">
        DevWeft runs on Node.js 24 with Git. Install it, take the guided first ten
        minutes, and put your first task in front of a team you can watch and steer.
      </p>
      <div className="story-cards">
        <article className="story-card">
          <h3>Prerequisites</h3>
          <p>
            Node.js 24 and Git. On Linux, bubblewrap provides the L1 sandbox level.
          </p>
        </article>
        <article className="story-card">
          <h3>First 10 minutes</h3>
          <p>
            The guided walkthrough takes you from install to your first reviewed
            task on a disposable project.
          </p>
        </article>
        <article className="story-card">
          <h3>Open source</h3>
          <p>
            Apache-2.0, no telemetry, no mandatory paid DevWeft subscription. Read
            the source, fork it, or star it.
          </p>
        </article>
      </div>
      <InstallPicker />
      <div className="cta-row story-start-ctas">
        <a className="cta" href="https://github.com/saddam0509/DevWeft/blob/docs/foundation/README.md">Install DevWeft</a>
        <a className="cta-secondary" href="https://github.com/saddam0509/DevWeft/blob/docs/foundation/docs/operations/FIRST-10-MINUTES.md">First 10 minutes</a>
        <a className="cta-secondary" href="https://github.com/saddam0509/DevWeft">Star DevWeft on GitHub</a>
      </div>
    </section>
  );
}
