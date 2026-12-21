// Story hero (website-v2-story task 2.1; DW-001/DW-021; MM-16): centred
// eyebrow, headline and accent line, subhead, two CTAs, the woven-thread
// visual drawn once at the hero motion token, and the recording slot in a
// glass app frame. The slot holds the verified Overview capture until the
// media pass (tasks 4.1-4.3) records the real tour into it; nothing is
// faked. The H1 is the first content on the page and the LCP candidate.
import type { MouseEvent } from 'react';
import { PRODUCT_ASSETS } from '../assets.ts';

function scrollToSeeIt(event: MouseEvent<HTMLAnchorElement>) {
  // In-page anchor only: the hash router owns `#/` routes, so a bare
  // `#see-it` href would be parsed as the `/see-it` route. Prevent the
  // hash change and scroll instead; behaviour follows reduced motion.
  event.preventDefault();
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  document
    .getElementById('see-it')
    ?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
}

export function Hero() {
  return (
    <section className="hero hero-center wrap" aria-labelledby="page-title" data-enter>
      <p className="eyebrow">Open source · free to start</p>
      <h1 id="page-title" tabIndex={-1}>
        One workflow. Many agents.<br />
        <span className="accent">You stay in control.</span>
      </h1>
      <p className="lede">
        DevWeft turns free models, local models and the AI subscriptions you already pay for into one development team, with an architect that plans, workers that build in parallel, and you approving what ships.
      </p>
      <div className="cta-row">
        <a className="cta" href="https://github.com/saddam0509/DevWeft/blob/docs/foundation/README.md">Install DevWeft</a>
        <a className="cta-secondary" href="#see-it" onClick={scrollToSeeIt}>Watch it build</a>
      </div>
      <p className="hero-fact">
        A single local controller owns the task store on your machine — no mandatory
        cloud account and no paid DevWeft subscription.
      </p>
      <figure className="hero-threads">
        <svg
          className="weave-panel hero-threads-svg"
          viewBox="0 0 640 220"
          role="img"
          aria-label="Diagram: three threads — plan, build and review — converge into one team: free models, local models and your subscriptions"
        >
          <path className="hero-thread-plan" pathLength={100} d="M40 50 C 220 50, 400 110, 520 110" fill="none" stroke="#2563EB" strokeWidth="4" strokeLinecap="round" />
          <path className="hero-thread-build" pathLength={100} d="M40 110 C 220 110, 400 110, 520 110" fill="none" stroke="#14B8A6" strokeWidth="4" strokeLinecap="round" />
          <path className="hero-thread-review" pathLength={100} d="M40 170 C 220 170, 400 110, 520 110" fill="none" stroke="#8B5CF6" strokeWidth="4" strokeLinecap="round" />
          <circle className="hero-knot" cx="540" cy="110" r="16" fill="#2563EB" stroke="#14B8A6" strokeWidth="3" />
          <text className="weave-label" x="48" y="38" fontSize="15" fill="#F1F5FF">plan</text>
          <text className="weave-label" x="48" y="100" fontSize="15" fill="#67E8F9">build</text>
          <text className="weave-label" x="48" y="192" fontSize="15" fill="#F1F5FF">review</text>
          <text className="weave-label" x="540" y="146" textAnchor="middle" fontSize="15" fill="#F1F5FF">one team</text>
          <text className="weave-label" x="540" y="168" textAnchor="middle" fontSize="13" fill="#80B2FF">controller</text>
        </svg>
        <figcaption>Three threads — plan, build and review — converge into one team: free models, local models and your subscriptions, coordinated by one local controller.</figcaption>
      </figure>
      <figure className="app-frame hero-recording-slot" data-recording-slot="overview">
        <div className="app-frame-bar" aria-hidden="true">
          <span className="app-frame-title">DevWeft — local controller</span>
          <span className="app-frame-status">
            <span className="app-frame-live-dot" />
            local · loopback
          </span>
        </div>
        <img
          src={PRODUCT_ASSETS.dashboardDark}
          alt="DevWeft Overview of a seeded demo project: 10 of 42 tasks verified, 4 running, 5 awaiting review, with blocked, failed and cancelled tasks listed below"
        />
        <figcaption>
          DevWeft Overview — Captured from the current build on a seeded demo project
          (synthetic tasks, no real agent runs). A guided walkthrough follows below.
        </figcaption>
      </figure>
    </section>
  );
}
