// Story chapter 5 — for students (website-v2-story task 2.2; design.md
// path 5): install, a free-and-local-only policy, the first project, and
// the explanation panel that teaches what the agent did. The storyboard
// module (M7, R-J06 mount) plays the six-step journey below the cards.
import { StudentStoryboard } from '../modules/StudentStoryboard.tsx';

export function Students() {
  return (
    <section className="wrap story-chapter" data-story-chapter="students" aria-labelledby="students-title">
      <h2 id="students-title">For students: learn by building, on a laptop</h2>
      <p className="story-lede">
        Start free and local, then work your way up. Install DevWeft, choose the
        free-and-local-only policy, and run your first project with a team of
        agents you can watch, steer and question.
      </p>
      <div className="story-cards">
        <article className="story-card">
          <h3>No card needed</h3>
          <p>
            DevWeft itself needs no account and no paid DevWeft subscription. A
            &ldquo;free and local only&rdquo; policy fails closed on any provider
            whose price is unknown, so students can discover free models, learn by building,
            and never wake up to a bill.
          </p>
        </article>
        <article className="story-card">
          <h3>Runs on your laptop</h3>
          <p>
            Local models run entirely on your machine with Ollama or LM Studio
            — no cloud account, mandatory or otherwise, stands between a student
            and their first run.
          </p>
        </article>
        <article className="story-card">
          <h3>Explains every step</h3>
          <p>
            The explanation panel teaches what the agent did and why — plan,
            build, review — so every task is also a lesson in how software gets
            built, not just a diff to accept.
          </p>
        </article>
      </div>
      <StudentStoryboard />
      <p className="story-link-row">
        <a className="audience-link" href="#/learn">Try the illustrative learning demo</a>
        {' · '}
        <a className="audience-link" href="https://github.com/saddam0509/DevWeft/blob/docs/foundation/README.md">Read the student path in the README</a>
      </p>
    </section>
  );
}
