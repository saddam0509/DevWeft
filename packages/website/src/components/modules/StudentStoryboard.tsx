// Student storyboard (M7, R-J05f; openspec/changes/website-v2-story
// tasks.md 3.3 + design.md chapter 5; DW-003/DW-021; ADR-021/035).
// The six-step student journey — install → free-and-local-only policy
// → first project → plan a task → explanation → review → commit — as
// horizontal step cards with small CSS/SVG looping illustrations and
// a progress rail. Keyboard (buttons, arrow keys), touch (scroll-
// snap swipe) and reduced-motion users all reach the same content:
// every card is in the DOM from first paint, the ordered-list text
// alternative below names each step, and no animation gates anything.
//
// Honesty: this module is an illustration (labelled as such). It
// claims no free third-party models — "free and local only" means
// DevWeft's free-only policy (unknown price counts as paid, ADR-021)
// plus local runners the student configures (Ollama, LM Studio).
// No network calls, no third-party media, no invented metrics.
//
// Data and step helpers live in ./student-steps.ts (pure, node-testable);
// this component renders from it. Styles live in ./modules.css.
import { useRef, useState } from 'react';
import './modules.css';
import {
  STUDENT_STEPS,
  clampStepIndex,
  nextStudentStep,
  prevStudentStep,
} from './student-steps.ts';

export { STUDENT_STEPS, clampStepIndex, nextStudentStep, prevStudentStep };
export type { StudentStep } from './student-steps.ts';

export function StudentStoryboard() {
  const [activeIndex, setActiveIndex] = useState(0);
  const trackRef = useRef<HTMLDivElement>(null);
  const clamped = clampStepIndex(activeIndex, STUDENT_STEPS.length);
  const active = STUDENT_STEPS[clamped]!;

  const goTo = (index: number) => {
    const next = clampStepIndex(index, STUDENT_STEPS.length);
    setActiveIndex(next);
    const track = trackRef.current;
    const card = track?.children[next] as HTMLElement | undefined;
    card?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'start' });
  };

  const onTrackKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      goTo(nextStudentStep(clamped, STUDENT_STEPS.length));
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      goTo(prevStudentStep(clamped, STUDENT_STEPS.length));
    }
  };

  return (
    <figure
      className="student-storyboard app-frame"
      data-student-storyboard
      data-module="m7"
      aria-label="Student journey: from first install to a reviewed commit"
    >
      <div className="student-storyboard-bar" aria-hidden="true">
        <span className="student-storyboard-title">For students — your first project, step by step</span>
        <span className="student-storyboard-swatch" data-illustration-label>
          Illustration
        </span>
      </div>

      <div className="student-storyboard-controls">
        <button
          type="button"
          className="student-story-btn"
          data-story-prev
          aria-label="Previous step"
          disabled={clamped === 0}
          onClick={() => goTo(prevStudentStep(clamped, STUDENT_STEPS.length))}
        >
          Previous
        </button>
        <p className="student-story-progress" data-story-progress aria-live="polite">
          Step {clamped + 1} of {STUDENT_STEPS.length}: {active.title}
        </p>
        <button
          type="button"
          className="student-story-btn"
          data-story-next
          aria-label="Next step"
          disabled={clamped === STUDENT_STEPS.length - 1}
          onClick={() => goTo(nextStudentStep(clamped, STUDENT_STEPS.length))}
        >
          Next
        </button>
      </div>

      <div
        className="student-story-track"
        data-story-track
        ref={trackRef}
        tabIndex={0}
        role="group"
        aria-label="Student journey steps — use the arrow keys or swipe"
        onKeyDown={onTrackKeyDown}
      >
        {STUDENT_STEPS.map((step, index) => (
          <article
            key={step.id}
            data-story-step={step.id}
            className={
              index === clamped
                ? 'student-story-card is-active'
                : 'student-story-card'
            }
            aria-current={index === clamped ? 'step' : undefined}
          >
            <svg
              className="student-story-illustration"
              viewBox="0 0 120 64"
              role="img"
              aria-label={`Illustration: ${step.illustration}`}
              data-story-illustration={step.illustration}
            >
              <rect x="6" y="10" width="108" height="44" rx="6" className="story-illo-frame" />
              <path d="M14 22 C 40 14, 80 30, 106 22" className="story-illo-thread story-illo-thread-a" fill="none" />
              <path d="M14 34 C 40 26, 80 42, 106 34" className="story-illo-thread story-illo-thread-b" fill="none" />
              <path d="M14 46 C 40 38, 80 54, 106 46" className="story-illo-thread story-illo-thread-c" fill="none" />
              <circle cx={20 + index * 14} cy="32" r="5" className="story-illo-dot" />
            </svg>
            <h3>
              <span className="student-story-numeral">{index + 1}.</span> {step.title}
            </h3>
            <p>{step.body}</p>
          </article>
        ))}
      </div>

      <ol className="student-story-alternative" data-story-alternative>
        {STUDENT_STEPS.map((step) => (
          <li key={step.id}>
            <strong>{step.title}</strong> — {step.body}
          </li>
        ))}
      </ol>

      <p className="student-story-callouts">
        <span>No card needed</span>
        <span>Runs on your laptop with Ollama or LM Studio</span>
        <span>Explains every step</span>
      </p>

      <figcaption>
        Illustration of the student journey — install, free-and-local policy,
        first project, task, explanation, review and your commit.
      </figcaption>
    </figure>
  );
}
