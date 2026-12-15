// Get started route (M14 task 5.2; M15 task 3.4 craft pass; M16 task 3.4
// — dealt moment `cta-enter` on the CTA row + settings screenshot;
// every step names the exact command that proves it, spine #7).
// Short install outline only: the canonical walkthroughs live on
// GitHub (README quick start + First 10 minutes guide), linked with
// absolute URLs. The command sample is copied from the README quick
// start — no secrets, no paid model call needed to follow it.
import { PRODUCT_ASSETS } from '../assets.ts';
import { InstallPicker } from '../components/modules/InstallPicker.tsx';

const INSTALL_SAMPLE = `# In the DevWeft repository
npm ci --ignore-scripts
npm run web:build
alias dw="node $PWD/packages/devweft/src/main.ts"
export DEVWEFT_HOME=$(mktemp -d)   # scratch data, config and logs
dw doctor                          # shows paths, sandbox levels, overlay status
dw serve                           # leave running in its own terminal`;

export function GetStarted() {
  return (
    <section className="page wrap" aria-labelledby="page-title" data-page-id="get-started" data-moment="cta-enter">
      <h1 id="page-title" tabIndex={-1}>
        Get started
      </h1>
      <p className="lede">
        From a fresh clone to a running local controller in a few minutes. You’ll
        need Node.js 24 and Git — that’s all.
      </p>

      <ol className="install-steps">
        <li data-get-started-step="install">
          <h2>1. Install dependencies and build the web UI</h2>
          <p>
            Clone the repository, then install and build with{' '}
            <code>npm ci --ignore-scripts</code> and <code>npm run web:build</code> — exactly as
            shown below.
          </p>
          <p className="install-step-proof">
            Proves: dependencies installed and the web UI built locally.
          </p>
        </li>
        <li data-get-started-step="scratch-home">
          <h2>2. Point DevWeft at a scratch home</h2>
          <p>
            Point <code>DEVWEFT_HOME</code> at a fresh directory so this walkthrough
            never touches your real data, and alias <code>dw</code> to the entry point.
          </p>
          <p className="install-step-proof">
            Proves: every command below reads and writes only that scratch home.
          </p>
        </li>
        <li data-get-started-step="doctor-serve">
          <h2>3. Check the setup, then start the controller</h2>
          <p>
            Run <code>dw doctor</code> first — it reports your paths, sandbox levels
            and overlay status. Then start <code>dw serve</code> in its own terminal
            and leave it running.
          </p>
          <p className="install-step-proof">
            Proves: <code>dw doctor</code> reports your paths and sandbox levels;
            <code> dw serve</code> stays up as the single local controller.
          </p>
        </li>
        <li data-get-started-step="first-task">
          <h2>4. Plan your first task</h2>
          <p>
            In a second terminal with the same <code>DEVWEFT_HOME</code>, add a
            scratch project and plan a safe first task. It will sit at{' '}
            <code>ready</code> until a runner is eligible — adding one takes a
            reviewed overlay entry, which the guides below walk through.
          </p>
          <p className="install-step-proof">
            Proves: <code>dw status</code> shows the planned task waiting,
            ready to lease once an eligible runner is configured.
          </p>
        </li>
      </ol>

      <InstallPicker />

      <figure className="install-sample">
        <figcaption>The short version. The README has the full quick start.</figcaption>
        <pre tabIndex={0}>
          <code>{INSTALL_SAMPLE}</code>
        </pre>
      </figure>

      <figure className="app-frame get-started-settings">
        <div className="app-frame-bar" aria-hidden="true">
          <span className="app-frame-title">DevWeft — Settings</span>
          <span className="app-frame-status">
            <span className="app-frame-live-dot" />
            local · loopback
          </span>
        </div>
        <img
          src={PRODUCT_ASSETS.settingsDark}
          alt="DevWeft Settings showing this device and the selected project after dw serve is running"
        />
        <figcaption>
          Settings, captured from the current build on seeded local data and served by{' '}
          <code>dw serve</code> on this machine.
        </figcaption>
      </figure>

      <div className="cta-row">
        <a
          className="cta"
          href="https://github.com/saddam0509/DevWeft/blob/docs/foundation/README.md"
        >
          Read the README quick start
        </a>
        <a
          className="cta-secondary"
          href="https://github.com/saddam0509/DevWeft/blob/docs/foundation/docs/operations/FIRST-10-MINUTES.md"
        >
          First 10 minutes guide
        </a>
      </div>

      <p className="page-copy get-started-note">
        Prefer to be walked through it? The First 10 minutes guide takes a fresh clone
        from a scratch <code>DEVWEFT_HOME</code> through <code>dw serve</code>, the setup
        wizard and one safe task — no paid model call needed.
      </p>

      <p className="page-copy get-started-learn-note">
        New to building with agents? The{' '}
        <a href="#/learn">Learn page</a> starts with a real-world problem and an
        illustrative apartment-maintenance demo — no install needed to try the
        first steps.
      </p>
    </section>
  );
}
