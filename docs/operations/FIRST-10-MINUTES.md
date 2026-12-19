# First 10 minutes

A short path from a fresh clone to a planned safe task, using only a
scratch home and a scratch repository. Nothing here touches your real
DevWeft data or a real project, and nothing makes a paid model call.

For the full walkthrough (health checks, TUI, review and restart, a
real agent run) see the [Manual test guide](MANUAL-TEST-GUIDE.md).
For the formal release scenarios see the
[Release 0.1 runbook](RELEASE-0.1-RUNBOOK.md).

## 0. Build and scratch space (about 2 minutes)

```bash
cd ~/Projects/DevWeft            # the repository
npm ci --ignore-scripts && npm run web:build
alias dw="node $PWD/packages/devweft/src/main.ts"
export DEVWEFT_HOME=$(mktemp -d)  # scratch data, config and logs
mkdir -p /tmp/dw-repo && cd /tmp/dw-repo && git init -b main && echo hello > README.md \
  && git add . && git commit -m init && cd -
dw version                       # you should see: devweft 0.1.0
dw doctor                        # paths, sandbox levels, reviewed-overlay status
```

Keep the same `DEVWEFT_HOME` and alias in every terminal you open for
this walkthrough; each new terminal otherwise starts a fresh scratch
home and sees no controller.

## 1. Start the controller and open the web UI (about 1 minute)

```bash
dw serve          # leave it running in its own terminal
```

You should see the sandbox line (`sandbox L1` on Linux) and a loopback
address. In a second terminal (same `DEVWEFT_HOME` and alias):

```bash
dw status         # controller: devweft 0.1.0 (api 1.0.0) plus task counts
dw ui             # prints a fresh one-time sign-in URL for the browser
```

Open the URL `dw ui` prints. It is single-use: if you lose the tab or
see a “run `devweft ui` again” page, mint a new one with `dw ui`. The
**Overview** page is the landing view.

> Packaged-binary note: the source build (`npm run web:build` +
> `node …/main.ts`) and the SEA binary (`npm run sea` on Node 26)
> both serve the web UI. The SEA embeds `packages/web/dist` at build
> time, so packaged `GET /` returns the DevWeft SPA from the binary
> alone after bootstrap (`sea-embed-web-ui-assets`). Use either path
> for steps 1–3; for release-candidate checks prefer a fresh SEA
> install under an isolated `DEVWEFT_HOME`.

## 2. Glance at Overview (about 1 minute)

![Overview: four real-count tiles (Verified tasks, Running workers, Ready for review, Blocked tasks), Live agents, provider health and recent escalations, with the grouped sidebar](../../packages/website/public/product/dashboard-1440-dark.png)

The sidebar is grouped as **Work** (Tasks, Approvals), **Agents &
providers** (Providers, Roles), **Knowledge** (Vault, Recipes, Skills,
Plugins), **Activity** (Logs) and **Settings** (Setup, Settings), with
Overview pinned first and About last. Surfaces are flat.

Overview shows four real-count tiles — **Verified tasks**, **Running
workers**, **Ready for review** and **Blocked tasks** — each counted
from real task rows (an empty scratch store shows an unknown `—`,
never a guessed zero) and each drilling into Tasks filtered to that
state. The header line also reports free-model and paid-model run
totals. “No providers reported” and “No recent escalations” are the
normal scratch state. On a phone the tiles stack and navigation moves
to a bottom bar (Overview, Tasks, Logs, Approvals, Skills and **More**);
the **More** sheet follows the same sidebar groups, and every section
stays reachable through the command palette (`Ctrl`/`Cmd`-`K`):

![Command palette open over Tasks, listing every section (Overview highlighted) to jump to](../../packages/website/public/product/command-palette-1440-dark.png)

## 3. Run the setup wizard (about 3 minutes)

Open **Setup** under the **Settings** sidebar group (desktop), or press
`Ctrl`/`Cmd`-`K`, type `Setup` and press `Enter` (works at any width).
The wizard has five steps; you can use **Skip for now** on any step and
come back later. **Start over** resets the wizard’s own progress only.

![Setup Detect step: detected agent cards with paths, sign-in state and model counts, under the five-step wizard strip](../../packages/website/public/product/setup-detect-1440-dark.png)

1. **Detect** — “Detect what is on this machine”. DevWeft looks only
   on this machine (loopback): agent CLIs found (with version, path
   and sign-in state), gateways (a gateway that needs a key says so),
   local model servers, and your device line. **Rescan** re-runs the
   scan; the same result is available from the CLI with
   `dw setup detect` (`--refresh` to force a fresh scan).
2. **Recipe** — “Pick a recipe”. Recipes are starting points (for
   example free/student, offline/private, or a gateway). Picking one
   shows its plan first; nothing is written until you apply it from
   the web UI or the CLI (`dw recipe list`, then
   `dw recipe plan <id>` before `dw recipe apply <id>`). You may skip
   this step entirely for the ten-minute path.
3. **Add a key** — only needed when a gateway you want to use reports
   that it needs a key. Paste the key into the labelled password
   field and press **Save**, then **Test** to check the connection.
   The key is sent once to the local vault and is never shown back;
   only a last-4 fingerprint is kept. With no gateway key, skip.
4. **Agent plugins** — optional agent plugins with per-agent install
   state. Installing changes that agent’s own configuration, so
   nothing happens until you confirm; skipping is fine.
5. **Done** — “You are set up”, with a roles preview showing which
   roles are currently runnable. Treat a blocked role here as
   information, not an error: it usually just means no eligible
   runner has been configured yet.

What success looks like here: you reached **Done** (or skipped
through), and you can say which agents/gateways/servers were detected
and whether any of them is flagged “Needs a key”.

## 4. Add the scratch project and plan one safe task (about 3 minutes)

Register the scratch repository and plan a task against it:

```bash
dw project add demo /tmp/dw-repo
dw task plan --project demo --id t1 --change demo --objective "Add a greeting" --acceptance "README greets"
dw logs --events -f   # follows live events; Ctrl-C to stop
```

`dw task plan` creates the task in `draft`; the controller moves it to
`ready` on its own (`draft → ready` fires without a runner). It stays
`ready` until an eligible runner exists. That is the safe default: no
unknown-price model ever runs under the default `free-only` policy. To
watch the dispatch machinery end-to-end with **no model calls at all**,
use the documented fake runner from the runbook’s eligible-runner
prerequisite
([details](RELEASE-0.1-RUNBOOK.md#prerequisite-for-scenarios-8-and-10-an-eligible-runner)):

1. Allow it and record zero-cost reviewed evidence:

   ```bash
   dw config set allowedRunners '["local/fake-runner"]'
   ```

   Then write `<config root>/reviewed-overlay.json` (the config root
   printed by `dw doctor`; under a scratch `DEVWEFT_HOME` it is
   `$DEVWEFT_HOME/config/`) with the runbook’s `local/fake-runner`
   entry (`access: "local"`, `cost: { "input": 0, "output": 0 }`),
   make it owner-only with `chmod 600 reviewed-overlay.json`, and
   confirm with `dw doctor` that it reports `reviewed-overlay: ok`.
   DevWeft never writes this file for you.

   For a real agent: the sandbox hides your home folder, including
   tools installed there (nvm's `node`, pyenv, rustup). `dw doctor` lists
   them under `toolchain (L1/L2)` with a ready-made command:
   `dw config set sandboxToolchainPaths '["/home/you/.nvm/versions/node/v24.21.0"]'`.
   Those folders become read-only inside the sandbox. Only your user
   config can set this; a repository cannot. Without it, the agent cannot
   run your project's tests.
2. Put a fake `opencode` first on `PATH`: a small script that answers
   `--version` and `models` (printing `local/fake-runner`) and
   otherwise makes one commit on the current branch and exits. The
   runbook’s scenario 8 setup describes the shape; the same fake is
   exercised by the automated tests.
3. Restart `dw serve` (the overlay is read once at startup), re-run
   the `dw project add` / `dw task plan` commands above, and watch
   `dw logs --events -f`.

What success looks like: the task moves `draft → ready → leased →
running` and launches once per attempt. A fake that exits without
reporting completion is treated as worker loss (`running →
retryable`, at most three attempts, then `failed` with one
escalation) — it is never relaunched in a loop. `main` in
`/tmp/dw-repo` is unchanged: any worker commit lands on the task
branch only, and protected-branch merges stay yours to do in Git
(`dw task approve-merge` always refuses, exit 3).

## Your data is protected (about 1 minute)

DevWeft copies your store before every schema upgrade. You can also
check it, rehearse an upgrade and recover:

```bash
dw store check                  # health, sizes, evidence files, snapshots
dw backup snapshots             # the copies beside your store
dw backup rehearse              # migrate a copy and check it, live data untouched
dw backup recover --yes         # newest verified copy; keeps the damaged file
```

Restoring needs the controller stopped. The Web UI shows the same
report under Settings, and the TUI has a `recovery` palette command.
Details: [Backup and restore](BACKUP-RESTORE.md).

## Where to go next

- Something looks wrong? Report it as a GitHub issue with the
  command, its output and `dw doctor --bundle` (redacted; check
  before attaching).
- The full product walkthrough — review/restart, the terminal UI and
  a real (verified-free) agent run — is the
  [Manual test guide](MANUAL-TEST-GUIDE.md) §§4–6.
- The formal gate commands and scenarios are in the
  [Release 0.1 runbook](RELEASE-0.1-RUNBOOK.md).

Screenshots in this guide and in the [README](../../README.md) are the
refreshed desktop-dark product images under
`packages/website/public/product/` (1440×900), captured against a
scratch `DEVWEFT_HOME` (project `demo`). Detection details (agent
versions, model lists, device line) are that machine’s real answers
and will differ on yours.
