// Interactive architecture weave/hub (M14 task 4.1; M15 task 3.3;
// M16-03 task 3.3). Hover, focus or the step buttons select a stage;
// the diagram node highlights and the detail panel next to it changes.
// Step buttons are real <button> elements: Tab reaches each one,
// Enter/Space activates it, and aria-pressed exposes the active step.
// Strengthened CSS-only hub pulse lives in the /* M16-03 arch/providers
// */ block (per-thread flow delay + controller stroke pulse, both
// gated on no-preference). Under prefers-reduced-motion every
// animation there is forced to none and the full static diagram —
// solid threads, nodes, labels, controls and live panel — stays
// visible; selection still works instantly.
import { useState } from 'react';

type StepId = 'controller' | 'plan' | 'build' | 'review' | 'store';

interface ArchStep {
  id: StepId;
  label: string;
  title: string;
  body: string;
}

// Copy stays inside ARCHITECTURE.md / README.md (R-J01 slice 3 voice):
// one local controller owns the durable store, plan/build/review work
// runs around it, and a human owns protected-branch merges.
const STEPS: readonly ArchStep[] = [
  {
    id: 'controller',
    label: 'Local controller',
    title: 'Local controller — one process owns the store',
    body: 'devweft serve runs on your machine and owns the store. The CLI, TUI and web UI drive it over loopback; it keeps leases and heartbeats straight and schedules work deterministically, so approved work keeps moving even with no model session active.',
  },
  {
    id: 'plan',
    label: 'Plan',
    title: 'Plan — ready work first',
    body: 'Tasks are lined up ahead with their dependencies. The controller dispatches whatever is unblocked and already approved: an exhausted architect quota pauses new planning, but workers already eligible keep going.',
  },
  {
    id: 'build',
    label: 'Build',
    title: 'Build — an isolated checkout per task',
    body: 'A worker adapter starts a native coding CLI, or a compatible harness, in a per-task clone on its own branch. Progress is checkpointed back to the controller, and the sandbox strength follows your operating system — see Platforms.',
  },
  {
    id: 'review',
    label: 'Review',
    title: 'Review — a human owns the merge',
    body: 'Finished work lands in the review queue with its test evidence attached. Merging to a protected branch is yours to approve and do in Git — DevWeft never merges there on its own.',
  },
  {
    id: 'store',
    label: 'One-writer store',
    title: 'One store, one writer — durable truth',
    body: 'Tasks and events live in a durable node:sqlite store behind a DevWeft Store port, with one writer behind it (ADR-017). Project state and Git hold the truth — not a chat transcript — so a restart picks up from leases and checkpoints instead of re-running finished work.',
  },
];

function nodeClass(active: StepId, id: StepId): string {
  return active === id ? 'arch-node is-active' : 'arch-node';
}

export function ArchitectureDiagram() {
  const [activeId, setActiveId] = useState<StepId>('controller');
  const active = STEPS.find((step) => step.id === activeId) ?? STEPS[0]!;
  const stepIndex = STEPS.findIndex((step) => step.id === activeId) + 1;

  return (
    <figure className="arch-hub" data-interactive="true">
      <svg
        className="arch-svg"
        data-hub-pulse="true"
        viewBox="0 0 640 300"
        role="img"
        aria-label="Diagram: plan, build and review workers weave through one local controller into a single-writer store, ending with a human merge"
      >
        {/* Threads from the three worker roles into the hub. The thread
            index lets the M16-03 CSS stagger the flow delay per thread
            without any JS motion or extra DOM. */}
        <path className="arch-thread" data-thread="1" d="M156 62 C 210 62, 220 128, 268 140" fill="none" />
        <path className="arch-thread" data-thread="2" d="M156 150 C 200 150, 224 150, 268 150" fill="none" />
        <path className="arch-thread" data-thread="3" d="M156 238 C 210 238, 220 168, 268 160" fill="none" />
        {/* Hub down to the store, and out to the human merge. */}
        <path className="arch-thread" data-thread="4" d="M343 196 C 343 220, 343 228, 343 246" fill="none" />
        <path className="arch-thread" data-thread="5" d="M418 150 C 446 150, 452 150, 472 150" fill="none" />

        <rect className={nodeClass(activeId, 'plan')} x="24" y="40" width="132" height="44" rx="4" />
        <text className="arch-label" x="90" y="67" textAnchor="middle">plan</text>

        <rect className={nodeClass(activeId, 'build')} x="24" y="128" width="132" height="44" rx="4" />
        <text className="arch-label" x="90" y="155" textAnchor="middle">build</text>

        <rect className={nodeClass(activeId, 'review')} x="24" y="216" width="132" height="44" rx="4" />
        <text className="arch-label" x="90" y="243" textAnchor="middle">review</text>

        <rect className={nodeClass(activeId, 'controller')} data-hub-node="controller" x="268" y="112" width="150" height="84" rx="4" />
        <text className="arch-label" x="343" y="145" textAnchor="middle">controller</text>
        <text className="arch-label arch-label-accent" x="343" y="170" textAnchor="middle">one writer</text>

        <rect className={nodeClass(activeId, 'store')} x="268" y="246" width="150" height="40" rx="4" />
        <text className="arch-label" x="343" y="271" textAnchor="middle">store</text>

        <rect className={nodeClass(activeId, 'review')} x="472" y="122" width="144" height="56" rx="4" />
        <text className="arch-label" x="544" y="147" textAnchor="middle">you merge</text>
        <text className="arch-label arch-label-accent" x="544" y="168" textAnchor="middle">protected branches</text>
      </svg>

      <div className="arch-controls" role="group" aria-label="Architecture steps">
        {STEPS.map((step) => (
          <button
            key={step.id}
            type="button"
            className="arch-step-btn"
            data-step-btn={step.id}
            aria-pressed={activeId === step.id}
            onClick={() => setActiveId(step.id)}
            onMouseEnter={() => setActiveId(step.id)}
            onFocus={() => setActiveId(step.id)}
          >
            {step.label}
          </button>
        ))}
      </div>

      <div className="arch-detail" aria-live="polite">
        <p className="arch-kicker">
          Step {stepIndex} of {STEPS.length}
        </p>
        <h3>{active.title}</h3>
        <p>{active.body}</p>
      </div>
    </figure>
  );
}
