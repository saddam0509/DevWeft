// Guided walkthrough (OpenSpec change website-guided-walkthroughs;
// DW-001, DW-021, DW-024; ADR-028, ADR-035). Plays a short, captioned
// tour over REAL product screenshots: a ring and a cursor move to the
// part of the picture the caption talks about. Everything is in the
// browser: no video, no GIF, no network, no new dependency. The
// screenshot itself is never edited.
//
// Behaviour rules (the spec scenarios test these):
// - It plays only while on screen and the tab is visible, and it never
//   loops: it stops on the last step and offers Replay (WCAG 2.2.2).
// - Under prefers-reduced-motion it does not auto-play and nothing
//   moves by itself; Previous and Next still work and every step is
//   readable as text.
// - Play/Pause, Previous, Next and the step buttons are real buttons
//   of at least 44px, so keyboard and touch users can drive it.
// - The cursor and ring are decorative (aria-hidden); the caption is
//   the accessible content and the full step list is always in the DOM.
import { useEffect, useState } from 'react';
import { PRODUCT_ASSETS } from '../assets.ts';
import { useInView, usePrefersReducedMotion } from '../motion.ts';
import {
  SHOT_ALT,
  STEP_MS,
  WALKTHROUGHS,
  clampIndex,
  nextIndex,
  rectToPercent,
} from './walkthrough-data.ts';
import './GuidedWalkthrough.css';

function useDocumentVisible(): boolean {
  const [visible, setVisible] = useState<boolean>(() => typeof document === 'undefined' || !document.hidden);
  useEffect(() => {
    const onChange = (): void => setVisible(!document.hidden);
    document.addEventListener('visibilitychange', onChange);
    return () => document.removeEventListener('visibilitychange', onChange);
  }, []);
  return visible;
}

export function GuidedWalkthrough({ headingId = 'walkthrough-title' }: { headingId?: string }) {
  const reduced = usePrefersReducedMotion();
  const tabVisible = useDocumentVisible();
  const { ref, inView } = useInView<HTMLElement>(0.35);
  const [walkId, setWalkId] = useState(WALKTHROUGHS[0]!.id);
  const [index, setIndex] = useState(0);
  const [wantsPlay, setWantsPlay] = useState(true);

  const walk = WALKTHROUGHS.find((w) => w.id === walkId) ?? WALKTHROUGHS[0]!;
  const count = walk.steps.length;
  const step = walk.steps[clampIndex(index, count)]!;
  const atEnd = index >= count - 1;

  // Auto-advance only while allowed to move and actually visible.
  const running = wantsPlay && !reduced && inView && tabVisible && !atEnd;
  useEffect(() => {
    if (!running) return;
    const timer = setTimeout(() => {
      const next = nextIndex(index, count);
      if (next === undefined) setWantsPlay(false);
      else setIndex(next);
    }, STEP_MS);
    return () => clearTimeout(timer);
  }, [running, index, count]);

  // Stop at the end so nothing loops forever.
  useEffect(() => {
    if (atEnd) setWantsPlay(false);
  }, [atEnd]);

  const choose = (id: string): void => {
    setWalkId(id);
    setIndex(0);
    setWantsPlay(!reduced);
  };
  const goto = (next: number): void => {
    setIndex(clampIndex(next, count));
    setWantsPlay(false);
  };
  const toggle = (): void => {
    if (atEnd) {
      setIndex(0);
      setWantsPlay(true);
    } else {
      setWantsPlay((value) => !value);
    }
  };

  const ring = rectToPercent(step.rect);
  const playLabel = atEnd ? 'Replay' : running ? 'Pause' : 'Play';

  return (
    <section
      ref={ref}
      className="walkthrough"
      aria-labelledby={headingId}
      data-walkthrough="true"
      data-playing={running ? 'true' : 'false'}
    >
      <header className="walkthrough-head">
        <h3 id={headingId}>Take a guided walkthrough</h3>
        <p className="page-copy">
          Real screenshots of the DevWeft web app on a demo project with 42 sample tasks. A ring
          and a short caption point at what matters. Nothing here is a live connection.
        </p>
        <div className="walkthrough-tabs" role="group" aria-label="Choose a walkthrough">
          {WALKTHROUGHS.map((item) => (
            <button
              key={item.id}
              type="button"
              className="walkthrough-tab"
              aria-pressed={item.id === walk.id}
              onClick={() => choose(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
      </header>

      <figure className="walkthrough-frame app-frame">
        <div className="app-frame-bar" aria-hidden="true">
          <span className="app-frame-title">DevWeft — {walk.label}</span>
          <span className="app-frame-status">
            <span className="app-frame-live-dot" />
            demo data · local
          </span>
        </div>
        <div className="walkthrough-stage">
          <img
            key={step.image}
            className="walkthrough-img"
            src={PRODUCT_ASSETS[step.image]}
            alt={SHOT_ALT[step.image] ?? 'DevWeft web app screenshot'}
            width={1920}
            height={1080}
            decoding="async"
          />
          <span className="walkthrough-ring" aria-hidden="true" style={ring} />
          <span
            className="walkthrough-cursor"
            aria-hidden="true"
            style={{
              left: `calc(${ring.left} + ${ring.width} * 0.7)`,
              top: `calc(${ring.top} + ${ring.height} * 0.6)`,
            }}
          />
        </div>
        <figcaption className="walkthrough-caption">
          <p className="walkthrough-count">
            {walk.intro} <span>Step {index + 1} of {count}</span>
          </p>
          <div aria-live={running ? 'off' : 'polite'} className="walkthrough-live">
            <strong>{step.title}</strong>
            <span>{step.text}</span>
          </div>
        </figcaption>
      </figure>

      <div className="walkthrough-controls" role="group" aria-label="Walkthrough controls">
        <button type="button" className="walkthrough-btn" onClick={() => goto(index - 1)} disabled={index === 0}>
          Previous
        </button>
        <button type="button" className="walkthrough-btn walkthrough-btn-primary" onClick={toggle}>
          {playLabel}
        </button>
        <button type="button" className="walkthrough-btn" onClick={() => goto(index + 1)} disabled={atEnd}>
          Next
        </button>
        <ol className="walkthrough-steps" aria-label="Steps">
          {walk.steps.map((item, position) => (
            <li key={item.id}>
              <button
                type="button"
                className="walkthrough-dot"
                aria-label={`Step ${position + 1}: ${item.title}`}
                aria-current={position === index ? 'step' : undefined}
                onClick={() => goto(position)}
              />
            </li>
          ))}
        </ol>
      </div>
      {reduced ? (
        <p className="walkthrough-note">Reduced motion is on, so the tour does not play by itself. Use Next to move on.</p>
      ) : null}
    </section>
  );
}
