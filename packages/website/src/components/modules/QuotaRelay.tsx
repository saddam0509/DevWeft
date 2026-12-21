// M1 quota relay (website-v2-story task 3.1; design.md module M1).
// A timeline of three provider lanes: lane A runs the task, hits its
// limit, and the saved checkpoint moves to lane B, which continues the
// same work; at the reset lane A resumes standby. Play/Replay restarts
// the sequence, in-view autoplay runs only while the module is on
// screen, and under prefers-reduced-motion the module shows its end
// state with the controls still operable. Labels are generic
// (Provider A/B/C) so no real provider or price is implied; the times
// are fictional and the figcaption says so. No network requests.
import { useEffect, useRef, useState } from 'react';

interface RelayBeat {
  id: string;
  caption: string;
  /** Width of each lane's progress fill, as a percentage of its track. */
  fill: readonly [number, number, number];
  /** Lane states: label text shown at the right of each lane. */
  state: readonly [string, string, string];
  /** Lane (0-2) that holds the checkpoint in this beat. */
  checkpointLane: 0 | 1 | 2;
  /** Checkpoint marker x in SVG units: the right end of that lane's fill. */
  checkpointX: number;
}

const BEATS: readonly RelayBeat[] = [
  {
    id: 'a-runs',
    caption: 'Provider A runs the task from its checkpoint.',
    fill: [62, 0, 0],
    state: ['running', 'standby', 'standby'],
    checkpointLane: 0,
    checkpointX: 343,
  },
  {
    id: 'a-limit',
    caption: 'Provider A hits its limit — limit reached · resets 15:00. The checkpoint is saved, nothing is lost.',
    fill: [100, 0, 0],
    state: ['limit reached · resets 15:00', 'standby', 'standby'],
    checkpointLane: 0,
    checkpointX: 472,
  },
  {
    id: 'b-continues',
    caption: 'The checkpoint moves to Provider B and the same work continues there.',
    fill: [100, 48, 0],
    state: ['limit reached · resets 15:00', 'running', 'standby'],
    checkpointLane: 1,
    checkpointX: 295,
  },
  {
    id: 'a-standby',
    caption: 'At the reset, Provider A resumes standby, ready for the next handover.',
    fill: [0, 72, 0],
    state: ['standby — reset complete', 'running', 'standby'],
    checkpointLane: 1,
    checkpointX: 377,
  },
];

const LANES = [
  { id: 'a', label: 'Provider A', y: 36 },
  { id: 'b', label: 'Provider B', y: 104 },
  { id: 'c', label: 'Provider C', y: 172 },
] as const;

const TRACK_X = 132;
const TRACK_W = 340;

function useReducedMotion(): boolean {
  const [reduce] = useState(
    () =>
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  return reduce;
}

function useInView<T extends HTMLElement>() {
  const ref = useRef<T | null>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) setInView(entry.isIntersecting);
      },
      { threshold: 0.35 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return { ref, inView };
}

export function QuotaRelay() {
  const reduceMotion = useReducedMotion();
  const { ref, inView } = useInView<HTMLElement>();
  // Reduced motion starts on the end state; everyone else starts at beat 0.
  const [beat, setBeat] = useState(reduceMotion ? BEATS.length - 1 : 0);
  const [playing, setPlaying] = useState(false);

  // In-view autoplay: advance only while visible, motion is allowed and
  // the visitor pressed Play. Loops back to the first beat when done.
  useEffect(() => {
    if (!playing || !inView || reduceMotion) return;
    const timer = setInterval(() => {
      setBeat((current) => (current + 1) % BEATS.length);
    }, 1800);
    return () => clearInterval(timer);
  }, [playing, inView, reduceMotion]);

  const active = BEATS[beat]!;
  const isEnd = beat === BEATS.length - 1;

  function handlePlay() {
    if (isEnd) setBeat(0);
    setPlaying((value) => !value || isEnd);
  }

  return (
    <figure
      ref={ref}
      className="module-frame quota-relay"
      data-quota-relay="true"
      data-in-view={inView ? 'true' : 'false'}
      data-beat={active.id}
      data-playing={playing}
    >
      <div className="module-bar">
        <span className="module-title">When a provider runs out</span>
        <span className="module-badge">Illustration</span>
      </div>

      <div className="module-controls" role="group" aria-label="Quota relay controls">
        <button
          type="button"
          className="module-btn"
          data-quota-play="true"
          aria-label={isEnd ? 'Replay the quota relay illustration' : 'Play the quota relay illustration'}
          aria-pressed={playing}
          onClick={handlePlay}
        >
          {isEnd ? 'Replay' : 'Play'}
        </button>
        <button
          type="button"
          className="module-btn"
          data-quota-next="true"
          aria-label="Advance the quota relay to the next step"
          disabled={isEnd && !playing}
          onClick={() => {
            setPlaying(false);
            setBeat((current) => Math.min(current + 1, BEATS.length - 1));
          }}
        >
          Next step
        </button>
      </div>

      <svg
        className="module-svg quota-svg"
        viewBox="0 0 640 226"
        role="img"
        aria-label="Timeline: Provider A runs the task, hits its quota limit, and the saved checkpoint moves to Provider B, which continues the same work; at the reset Provider A resumes standby"
      >
        {LANES.map((lane, laneIndex) => (
          <g key={lane.id} className="quota-lane" data-quota-lane={lane.id}>
            <text className="quota-lane-label" x="8" y={lane.y + 20}>
              {lane.label}
            </text>
            <rect
              className="quota-track"
              x={TRACK_X}
              y={lane.y}
              width={TRACK_W}
              height="28"
              rx="4"
            />
            <rect
              className="quota-fill"
              data-quota-fill={lane.id}
              x={TRACK_X}
              y={lane.y}
              width={TRACK_W}
              height="28"
              rx="4"
              style={{
                transform: `scaleX(${active.fill[laneIndex]! / 100})`,
              }}
            />
            <text className="quota-lane-state" x={TRACK_X + TRACK_W + 14} y={lane.y + 20}>
              {active.state[laneIndex]}
            </text>
          </g>
        ))}
        <g
          className="quota-checkpoint"
          data-quota-checkpoint="true"
          style={{ transform: `translateX(${active.checkpointX - TRACK_X}px) translateY(${LANES[active.checkpointLane]!.y + 14}px)` }}
        >
          <circle className="quota-checkpoint-dot" cx={TRACK_X} cy="0" r="7" />
          <text className="quota-checkpoint-label" x={TRACK_X} y="-24" textAnchor="middle">
            checkpoint
          </text>
        </g>
      </svg>

      <p className="module-status" aria-live="polite" data-quota-status="true">
        {active.caption}
      </p>

      <div className="module-alt">
        <h3 className="module-alt-title">The relay, step by step</h3>
        <ol className="module-alt-list quota-alt-list">
          <li>
            <strong>Provider A runs</strong> the task from its saved checkpoint — work is
            never held only in a chat transcript.
          </li>
          <li>
            Provider A hits its limit: <strong>limit reached · resets 15:00</strong>. The
            checkpoint is saved before the handover.
          </li>
          <li>
            The checkpoint moves to Provider B, and <strong>Provider B continues</strong> the
            same task on another provider — the plan does not restart.
          </li>
          <li>
            At the reset, <strong>Provider A resumes standby</strong>, ready to take the next
            handover.
          </li>
        </ol>
      </div>

      <figcaption className="module-caption">
        Illustration of DevWeft's handover. Provider A, B and C and the 15:00 reset are
        fictional; the checkpoint behaviour mirrors how DevWeft resumes work after an
        interruption.
      </figcaption>
    </figure>
  );
}
