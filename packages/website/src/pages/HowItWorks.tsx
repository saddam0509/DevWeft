// How it works (M14 task 3.1; M15 task 3.4 craft pass — chapter
// progress strip + one idea per chapter, DESIGN.md messaging spine;
// M16 task 3.2 — dealt moment below). Four chapters only, copy traced
// to README.md "What it does today" + Quick start and VISION.md
// principles 2/5/9, with the setup and tasks screenshots placed where
// they reinforce serve (01) and plan (02). No scroll-jacking: chapters
// stack in document order so every step stays visible under
// prefers-reduced-motion (global kill-switch in styles.css).
import { PRODUCT_ASSETS } from '../assets.ts';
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
    body: 'A single writer, `devweft serve`, owns the store on your machine; every CLI command goes through the loopback client. Leave it running, then open the web or terminal UI served same-origin behind admission.',
    command: 'dw serve',
    screenshot: 'setupDetectDark' as const,
    screenshotAlt: 'DevWeft guided setup detecting the local install before serving',
    screenshotCaption: 'Guided setup — detect your local install, then serve from the same machine.',
  },
  {
    id: 'plan-task',
    numeral: '02',
    title: 'Plan a task',
    progressLabel: 'Plan',
    body: 'Add a project, then plan a task with an objective and acceptance criteria. Tasks move draft to ready; a task stays ready until a runner is eligible under the free-only spend policy.',
    command: 'dw task plan --project demo --id t1 --objective "Add a greeting" --acceptance "README greets"',
    screenshot: 'tasksDark' as const,
    screenshotAlt: 'DevWeft tasks screen showing a planned task and its state',
    screenshotCaption: 'Planned tasks in the local web UI — draft to ready before a runner is eligible.',
  },
  {
    id: 'worker-checkout',
    numeral: '03',
    title: 'A worker runs in its checkout',
    progressLabel: 'Worker',
    body: 'Each task gets a shared checkout on its own branch, leased with bounded retries. Commits never touch the protected branch while the worker builds.',
    command: 'dw logs --events -f',
  },
  {
    id: 'human-review',
    numeral: '04',
    title: 'You review and merge',
    progressLabel: 'Review',
    body: 'Finished work moves to awaiting-review. Project state and Git own the durable truth, and no automatic protected-branch merge happens without your approval — merging is yours to do in Git.',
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
      <h1 id="page-title" tabIndex={-1}>
        How it works
      </h1>
      <p className="lede">
        Serve, plan, worker, review — one local controller, your checkout, your call.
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

      <div className="how-tui-section">
        <h2 className="how-tui-heading">Serve, lease, review — in the terminal board</h2>
        <p className="page-copy how-tui-lede">
          The same loop in the terminal: one local controller running, a worker leased on its
          own branch, work awaiting your review, and the merge held for you.
        </p>
        <TuiStage />
      </div>

      <p className="page-copy how-closing">
        Full walkthrough:{' '}
        <a href="https://github.com/saddam0509/DevWeft/blob/docs/foundation/README.md">the README Quick start</a>{' '}
        runs from a scratch DevWeft home through <code>dw serve</code> and one planned task — no paid model call
        needed to see the loop.
      </p>
    </section>
  );
}
