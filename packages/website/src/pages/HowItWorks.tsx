// How it works (M14 task 3.1; M15 task 3.4 craft pass — chapter
// progress strip + one idea per chapter, DESIGN.md messaging spine;
// M16 task 3.2 — dealt moment below). Four chapters only, copy traced
// to README.md "What it does today" + Quick start and VISION.md
// principles 2/5/9, with the setup and tasks screenshots placed where
// they reinforce serve (01) and plan (02). No scroll-jacking: chapters
// stack in document order so every step stays visible under
// prefers-reduced-motion (global kill-switch in styles.css).
import { PRODUCT_ASSETS } from '../assets.ts';
import { OrchestrationGraph } from '../components/modules/OrchestrationGraph.tsx';
import { SteeringChat } from '../components/modules/SteeringChat.tsx';
import { TuiStage } from '../components/TuiStage.tsx';

interface Step {
  id: string;
  numeral: string;
  title: string;
  progressLabel: string;
  body: string;
  command?: string;
  screenshot?: keyof typeof PRODUCT_ASSETS;
  screenshotAlt?: string;
  screenshotCaption?: string;
}

const STEPS: readonly Step[] = [
  {
    id: 'install-serve',
    numeral: '01',
    title: 'Install and serve',
    progressLabel: 'Serve',
    body: 'One local process — `devweft serve` — runs the controller on your machine and owns the store, so every command sees the same state. Leave it running, then open the web or terminal UI it serves.',
    command: 'dw serve',
    screenshot: 'setupDetectDark' as const,
    screenshotAlt: 'DevWeft guided setup, Detect step listing agents detected on this machine before serving',
    screenshotCaption: 'Guided setup — the Detect step lists what is on this machine before you serve.',
  },
  {
    id: 'plan-task',
    numeral: '02',
    title: 'Plan a task',
    progressLabel: 'Plan',
    body: 'Write down what’s wanted and how you’ll know it’s done — objective plus acceptance criteria. The task moves to ready and waits there until a runner your spend policy allows is actually eligible.',
    command: 'dw task plan --project demo --id t1 --change demo --objective "Add a greeting" --acceptance "README greets"',
    screenshot: 'tasksDark' as const,
    screenshotAlt: 'DevWeft tasks screen listing the seeded demo tasks with their state, owner and attempt',
    screenshotCaption: 'Tasks in the local web UI on a seeded demo project: integrated, reviewed, awaiting review, failed and blocked tasks.',
  },
  {
    id: 'worker-checkout',
    numeral: '03',
    title: 'A worker runs in its checkout',
    progressLabel: 'Worker',
    body: 'Every task gets its own checkout on its own branch, leased so two workers never collide on the same job. While the worker builds, nothing lands on the protected branch.',
    command: 'dw logs --events -f',
  },
  {
    id: 'human-review',
    numeral: '04',
    title: 'You review and merge',
    progressLabel: 'Review',
    body: 'Done means awaiting-review, with the evidence attached. Nothing merges to a protected branch on its own — you approve the work, and the merge itself is yours to do in Git.',
  },
];

// In-page jump only (the SPA router owns `#/…` hashes, so plain
// `#step` hrefs would be parsed as routes). Reduced-motion users get
// an instant jump; everyone else a short smooth scroll.
function jumpToStep(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
}

export function HowItWorks() {
  return (
    <section className="page wrap how-it-works" data-page-id="how-it-works" data-moment="pinned-chapters" aria-labelledby="page-title">
      <a id="architecture" tabIndex={-1} aria-hidden="true" />
      <a id="providers" tabIndex={-1} aria-hidden="true" />
      <a id="platforms" tabIndex={-1} aria-hidden="true" />
      <h1 id="page-title" tabIndex={-1}>
        How it works
      </h1>
      <p className="lede">
        Four steps, all on your machine: start the controller, plan the work, let a
        worker build it on its own branch, then review it yourself before it lands.
      </p>

      <nav className="how-progress" aria-label="Chapter progress">
        <ol className="how-progress-list">
          {STEPS.map((step) => (
            <li key={step.id} className="how-progress-item" data-how-progress={step.id}>
              <button
                type="button"
                className="how-progress-link"
                aria-label={`${step.numeral} — ${step.progressLabel}`}
                onClick={() => jumpToStep(step.id)}
              >
                <span className="how-progress-numeral" aria-hidden="true">{step.numeral}</span>{' '}
                <span className="how-progress-label">{step.progressLabel}</span>
              </button>
            </li>
          ))}
        </ol>
      </nav>

      <ol className="how-steps">
        {STEPS.map((step) => (
          <li
            key={step.id}
            id={step.id}
            data-how-step={step.id}
            className="how-step"
          >
            <p className="how-step-numeral" aria-hidden="true">
              {step.numeral}
            </p>
            <div className="how-step-body">
              <h2>{step.title}</h2>
              <p>{step.body}</p>
              {step.command ? <code className="how-step-command">{step.command}</code> : null}
              {step.screenshot ? (
                <figure className="app-frame how-step-frame">
                  <img src={PRODUCT_ASSETS[step.screenshot]} alt={step.screenshotAlt} />
                  <figcaption>{step.screenshotCaption}</figcaption>
                </figure>
              ) : null}
            </div>
          </li>
        ))}
      </ol>

      <div className="how-graph-section">
        <h2 className="how-tui-heading">The flow, node by node</h2>
        <p className="page-copy how-tui-lede">
          The four chapters above as one navigable flow: state the goal, the architect plans
          it into dependent tasks, workers build in parallel on different providers, and
          your review gates the merge. Tab to a node, arrow along the flow.
        </p>
        <OrchestrationGraph />
      </div>

      <div className="how-tui-section">
        <h2 className="how-tui-heading">The same loop, in the terminal</h2>
        <p className="page-copy how-tui-lede">
          Everything above, in a keyboard-first board: the controller running locally, a
          worker leased on its own branch, finished work waiting for your review — and
          the merge still held for you.
        </p>
        <TuiStage />
      </div>

      <div className="how-steering-section">
        <h2 className="how-tui-heading">Steer a worker mid-run</h2>
        <p className="page-copy how-tui-lede">
          The same loop, steered: leave the owner a note while work is running and it reaches
          the worker with its next prompt — or at its next checkpoint when the run is already
          under way. The architect reviews the result; you still hold the merge.
        </p>
        <SteeringChat />
      </div>

      <p className="page-copy how-closing">
        Want the hands-on version?{' '}
        <a href="https://github.com/saddam0509/DevWeft/blob/docs/foundation/README.md">The README Quick start</a>{' '}
        takes you from an empty DevWeft home through <code>dw serve</code> to one planned task — and
        you can follow the whole loop without a paid model call.
      </p>
    </section>
  );
}
