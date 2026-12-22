# Manual test guide (owner)

A hands-on walkthrough of DevWeft 0.1 on your own machine, in the order a new user
meets it. Each step says what you should see. The formal release gate (scenarios 8–10
and the gate commands) is in [RELEASE-0.1-RUNBOOK](RELEASE-0.1-RUNBOOK.md); this guide
covers the whole product around it.

Report anything that differs from "you should see" as a GitHub issue, with the command,
its output and `devweft doctor --bundle` (the bundle is redacted; check it before
attaching).

## 0. Setup (5 minutes)

Use a scratch home so nothing touches your real DevWeft data, and a scratch Git
repository so nothing touches a real project.

```bash
cd ~/Projects/DevWeft            # the repository, on docs/foundation
npm ci --ignore-scripts && npm run web:build
alias dw="node $PWD/packages/devweft/src/main.ts"
export DEVWEFT_HOME=$(mktemp -d)  # scratch data, config and logs
mkdir -p /tmp/dw-repo && cd /tmp/dw-repo && git init -b main && echo hello > README.md \
  && git add . && git commit -m init && cd -
```

You should see: `dw version` prints `devweft 0.1.0`.

## 1. Health and read-only commands (no controller running)

| Command | You should see |
|---|---|
| `dw doctor` | Paths, `reviewed-overlay` (absent is fine), `remote-access: off`, sandbox levels. On Linux (verified on real hardware): `L1: available`, `L2 (sealed): available`, and under L1 the agent paths it will expose (your `~/.opencode/bin`, Node's `bin`, the DevWeft `src` tree, OpenCode's config and data folders). |
| `dw status` | Exit 4 with "no live controller … start one with: devweft serve". |
| `dw config explain --all` | Every setting with its value and where it comes from (`default`, `user`, `project`). |
| `dw about --licences` | Third-party notices. |
| `dw store check` | Schema version, integrity `ok`, foreign keys `0`, sizes, evidence counts and the snapshot list. Exit 0 when healthy. |
| `dw backup snapshots` | The pre-migration snapshots beside your store, each `verified` or `damaged` (none on a fresh home). |
| `dw backup rehearse` | `rehearsal ok` with the schema transition and copy counts, then `the live store was not changed`. |

Recovery checks are worth running once on each OS you use: start
`devweft serve` twice and confirm the second start is refused with the
holder's pid; then stop it, run `dw store export /tmp/dw-export` and
`dw --home /tmp/dw-fresh store import /tmp/dw-export`, and confirm
`dw --home /tmp/dw-fresh store check` reports the same task count.
See [Backup and restore](BACKUP-RESTORE.md).

## 2. Start the controller

```bash
dw serve          # leave it running in its own terminal
```

You should see: it prints the sandbox level (`sandbox L1` on Linux) and a loopback
address. In another terminal (same `DEVWEFT_HOME` and alias):

| Command | You should see |
|---|---|
| `dw status` | `controller: devweft 0.1.0 (api 1.0.0)` and task counts. |
| `dw provider list` | "catalogue missing" plus how to enable the opt-in refresh, exit 1 by design while the catalogue is missing. DevWeft fetches nothing unless you turn `catalogueRefresh` on. |
| `dw skill list` / `dw plugin list` | `(no skills)` / `(no plugins)`. |
| `dw device` | Your hardware profile and a worker-count recommendation. |
| `dw supervise` | No running attempts. |

## 3. Projects and the fake-runner flow (safe, no model calls)

Follow the runbook's [eligible runner prerequisite](RELEASE-0.1-RUNBOOK.md#prerequisite-for-scenarios-8-and-10-an-eligible-runner)
with `local/fake-runner`, and put a fake `opencode` first on `PATH` that makes one
commit and exits (the runbook's scenario 8 setup). Restart `dw serve`, then:

```bash
dw project add demo /tmp/dw-repo
dw task plan --project demo --id t1 --change demo --objective "Add a greeting" --acceptance "README greets"
dw logs --events          # one-shot: prints stored events and exits
dw logs --events -f       # follows live; Ctrl-C to stop
```

You should see, within a few seconds: `draft→ready→leased→running`, `attempt-launched`.
A fake that exits **without** reporting completion is treated as worker loss:
`running→retryable` (reason `exited-without-report`), a fresh lease each time, three
attempts in total, then `failed` with one `supervision.escalated`. It is never relaunched
in a loop. `git -C /tmp/dw-repo log main` still shows only `init`.

## 4. Review, merge refusal and restart

With a task that reached `awaiting-review` (a runner that calls the `task_complete` MCP
tool, such as a real agent in step 6):

| Command | You should see |
|---|---|
| `dw task review t1 --verdict pass` | Status `reviewed`. A bare `dw task review t1` is a usage error (exit 2). |
| `dw task checkout t1` | Where to inspect the task branch. |
| `dw task approve-merge t1` | Exit 3: protected-branch merges stay with you in Git (ADR-028). `main` is unchanged. |
| Stop and restart `dw serve`, then `dw task status t1` | The same state as before the restart (reconciled, not re-run). |

## 5. Web UI (Control Center) and terminal UI (Mission Control)

| Command | You should see |
|---|---|
| `dw ui` | A one-time sign-in link for the browser. Opening a used link shows a short page telling you to run `devweft ui` again, which mints a fresh one. |
| Web views | The first page is **Overview**: four real-count tiles — Verified tasks, Running workers, Ready for review, Blocked tasks — each drilling into Tasks filtered to that state, plus Live agents, provider health and recent escalations. The sidebar is grouped as Work, Agents & providers, Knowledge, Activity and Settings, with About pinned last; surfaces are flat and phones get a bottom bar (Overview, Tasks, Logs, Approvals, Skills, **More**). Tasks with live status (updates without reload), task detail with diff and evidence, Plugins (decisions need the local scope; full-network access needs the acknowledgement checkbox). |
| `dw tui --project demo` | Mission Control: a connected header, a task board grouped Running · Awaiting review · Reviewed · Queued · Blocked · Failed · Rejected · Done · Archived (integrated / approved-merge work) · Other, and a live event pane. Resizing wider than 120 cols switches to the wide layout (task tree beside the inspector, machine/runs band below); 80–119 uses the standard layout (one tabbed pane, Tasks stacking the tree over the detail); below 80 cols uses the narrow layout (exactly one pane) with ASCII status symbols instead of dots. In a pipe (`dw tui \| cat`) it prints bounded plain lines and exits 0 instead of the live view. |

Mission Control keys (the footer help line shows the short form; press `?`
for the full on-screen list):

| Key | Action |
|---|---|
| `q` / `Ctrl-C` | Quit |
| `Tab` / `Shift-Tab` | Cycle panes (Tasks · Detail · Log · Events) |
| `1` / `2` / `3` / `4` | Jump to Tasks · Detail · Log · Events |
| `↑`/`k`, `↓`/`j` | Move the ▸ board selection when Tasks is focused; scroll the held window in Log/Events |
| `PageUp` / `PageDown` | Scroll |
| `Enter` | Open the selected task's detail (timeline · diff · evidence · raw JSON) |
| `f` | Toggle focus mode (the inspector hides at wide; only the selected pane shows at standard/narrow). Inside a review confirmation, `f` means verdict fail instead |
| `:` / `Ctrl-K` | Command palette (approve · integrate · review · retry · pause · switch project · filter · setup) |
| `/` | Filter the board and agents |
| `?` | This help overlay |
| `t` | Cycle theme (dark · light · high-contrast) |
| `a` | Approve (two-step confirm) |
| `i` | Integrate locally (two-step confirm) |
| `r` | Review (two-step confirm; `p` pass / `f` fail inside the confirmation) |
| `R` / `p` | Retry / pause the selected task |

## 6. A real agent task (your acceptance run)

This is the step automated testing cannot do for you: it makes real model calls. Use
only a runner you have verified free (the runbook's scenario 10 rules) and a scratch
repository.

1. Add your runner to `allowedRunners` and a reviewed overlay entry for it (same
   runbook section; state zero cost only if you verified it).
2. `dw doctor`: the overlay shows your entry and L1 lists the agent paths.
3. Restart `dw serve`, plan a small task (for example "Add a CONTRIBUTING.md with one
   paragraph"), and watch `dw logs --events -f` and `dw logs --task <id> -f`.

You should see: the agent starts inside L1 (it uses its own OpenCode sign-in; it cannot
read `~/.ssh` or other projects), commits on its task branch, calls `task_complete`, and
the task reaches `awaiting-review` with one launch. Then do step 4.

## Known limits in 0.1

- Protected-branch merges are yours to do in Git; `approve-merge` always refuses (exit 3).
- Windows runs at L0 only ("reduced isolation"); L1 and L2 are Linux and macOS.
- L1 allows network egress (no allowlist yet, ADR-022).
- The catalogue is empty until you opt in to `catalogue refresh`; eligibility then relies
  on your reviewed overlay.
- Linux is the only platform verified on real hardware so far. macOS L1 and L2 are proven
  on GitHub's macOS runners (CI-only evidence), not yet on a real Mac with a real agent.
