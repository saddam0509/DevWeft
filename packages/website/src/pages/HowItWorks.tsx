// How it works (M14 task 3.1; DESIGN.md pinned-chapters moment).
// Four chapters only, copy traced to README.md "What it does today"
// + Quick start and VISION.md principles 2/5/9. No scroll-jacking:
// chapters stack in document order so every step stays visible under
// prefers-reduced-motion (global kill-switch in styles.css).

interface Step {
  id: string;
  numeral: string;
  title: string;
  body: string;
  command?: string;
}

const STEPS: readonly Step[] = [
  {
    id: 'install-serve',
    numeral: '01',
    title: 'Install and serve',
    body: 'A single writer, `devweft serve`, owns the store on your machine; every CLI command goes through the loopback client. Leave it running, then open the web or terminal UI served same-origin behind admission.',
    command: 'dw serve',
  },
  {
    id: 'plan-task',
    numeral: '02',
    title: 'Plan a task',
    body: 'Add a project, then plan a task with an objective and acceptance criteria. Tasks move draft to ready; a task stays ready until a runner is eligible under the free-only spend policy.',
    command: 'dw task plan --project demo --id t1 --objective "Add a greeting" --acceptance "README greets"',
  },
  {
    id: 'worker-checkout',
    numeral: '03',
    title: 'A worker runs in its checkout',
    body: 'Each task gets a shared checkout on its own branch, leased with bounded retries. Commits never touch the protected branch while the worker builds.',
  },
  {
    id: 'human-review',
    numeral: '04',
    title: 'You review and merge',
    body: 'Finished work moves to awaiting-review. Project state and Git own the durable truth, and no automatic protected-branch merge happens without your approval — merging is yours to do in Git.',
  },
];

export function HowItWorks() {
  return (
    <section className="page wrap how-it-works" data-page-id="how-it-works" aria-labelledby="page-title">
      <h1 id="page-title" tabIndex={-1}>
        How it works
      </h1>
      <p className="lede">
        Serve, plan, worker, review — one local controller, your checkout, your call.
      </p>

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
            </div>
          </li>
        ))}
      </ol>

      <p className="page-copy how-closing">
        Full walkthrough: the README Quick start runs from a scratch DevWeft home through{' '}
        <code>dw serve</code> and one planned task — no paid model call needed to see the loop.
      </p>
    </section>
  );
}
