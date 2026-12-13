# R-H02 docs accuracy evidence (2026-12-13)

Task `074d6538` (IMPL R-H02), worktree branch `task/r-h02-docs-accuracy` from
`7027e9a`. Files changed: `README.md`,
`docs/operations/FIRST-10-MINUTES.md`, `docs/operations/MANUAL-TEST-GUIDE.md`,
this report. No product code. No OpenSpec (documentation accuracy fix, exempt
under AGENTS.md).

## Method

- Binary: installed `~/.local/opt/devweft-review/bin/devweft` (`devweft 0.1.0`),
  plus `node packages/devweft/src/main.ts` from the worktree for the
  source-build spelling. Scratch home
  `~/.local/opt/devweft-review/devweft-home-rh02` (mode 0700) via
  `DEVWEFT_HOME`. Scratch repo `~/.local/opt/devweft-review/rh02-repo`
  (one `init` commit on `main`).
- `serve` ran only on loopback ephemeral ports (system-assigned free ports;
  each instance stopped by its own PID): 40335, 36221, 39199, 40447, 44917.
  The owner instances (35169, 4173, the TUI) were never touched. Discovery is
  per-home via `data/livedata.json`, so the ephemeral port is the "free
  loopback port" for these runs.
- No model execution and no catalogue refresh were performed. Commands that
  could spend quota are marked **not run (quota)** below. The one provider
  test that was run (`providers test omniroute`) refused at the local gateway
  with HTTP 401/403 in 5 ms — no model call, no token spent.
- Tokens: `dw ui` output and `livedata.json` pids are never reproduced; every
  `?t=` value is shown redacted.
- Gate commands were run from the worktree root. `npm ci --ignore-scripts`
  (installs dependencies) was **not** run: installs are out of scope for this
  task; the pre-linked `node_modules` was used instead. The alias and
  `DEVWEFT_HOME` exports were run in equivalent form (`DW` path, explicit
  export) in each shell invocation.

## Command table

Exit codes are the process exit codes. "matches doc" compares the observed
output with what the (pre-edit) doc claimed; `fixed` means the doc was
corrected to match the observed behaviour.

### Setup (README quick start, FIRST-10 §0, MANUAL §0)

| Command | Exit | Matches doc |
|---|---|---|
| `npm ci --ignore-scripts && npm run web:build` — `web:build` part only (`npm ci` not run, no installs) | 0 | yes (built; chunk-size warning only) |
| `alias dw="node $PWD/packages/devweft/src/main.ts"` (equivalent `DW` assignment) | 0 | yes |
| `export DEVWEFT_HOME=$(mktemp -d)` (equivalent: explicit scratch path, mode 0700) | 0 | yes |
| scratch repo: `mkdir -p … && git init -b main && echo hello > README.md && git add . && git commit -m init` | 0 | yes (plain `git commit` form works; global identity present) |
| `dw version` → `devweft 0.1.0` | 0 | yes |
| `dw doctor` (README/FIRST-10 line) | 0 | yes — paths, sandbox L0/L1/L2, `reviewed-overlay: ok`, `remote-access: off` (see MANUAL row for the full expected text) |
| `node packages/devweft/src/main.ts version` (source spelling) | 0 | yes |
| `node packages/devweft/src/cli/main.ts` (brief's alternate spelling) | — | no such file; correct entry is `src/main.ts`. Doc already uses `src/main.ts`; no change needed |

### Before any controller (MANUAL §1)

| Command | Exit | Matches doc |
|---|---|---|
| `dw doctor` | 0 | fixed (wording) — observed heading `Reviewed overlay:` with `reviewed-overlay: ok — no overlay file (no reviewed candidates)`; Linux `L1: available`, `L2 (sealed): available`; L1 paths are the machine's opencode/agent-manager/tokeneconomizer paths (not only `~/.opencode/bin`) |
| `dw status` | 4 | yes — `controller unreachable: no live controller at …/livedata.json (start one with: devweft serve)` |
| `dw config explain --all` | 0 | yes — every setting with value and `(source: default)`; note the built-in `roles` row renders `[object Object]`, a CLI display quirk, not a doc error |
| `dw about --licences` | 0 | yes — third-party notices printed |
| `dw doctor --bundle` (MANUAL intro, FIRST-10 next steps) | 0 | yes — prints the doctor report (same content as `dw doctor` in this build) |

Controller-dependent commands before `serve` all exit 4 (unreachable):
`device`, `supervise`, `provider list`, `skill list`, `plugin list`,
`recipe list`, `setup detect`, `task approve-merge t1`, `logs --events`,
`quota`, `logs --task t1`.

### Controller running (MANUAL §2, README quick start, FIRST-10 §1)

| Command | Exit | Matches doc |
|---|---|---|
| `dw serve` (first line `devweft serve: sandbox L1`, then `devweft serve listening on http://127.0.0.1:<port>`; also prints a browser-checks-unavailable note when Playwright is absent) | 0 (runs until SIGTERM) | yes — sandbox line + loopback address as documented |
| `dw status` | 0 | yes — `controller: devweft 0.1.0 (api 1.0.0)` + capabilities line; task counts appear once tasks exist |
| `dw provider list` | 1 | fixed — prints `devweft provider: catalogue missing` + opt-in refresh instructions, exit 1 by design (added to README quick start with that note; MANUAL row now states exit 1) |
| `dw skill list` | 0 | yes — `(no skills)` |
| `dw plugin list` | 0 | yes — `(no plugins)` |
| `dw device` | 0 | yes — hardware profile + worker recommendation (`workers: 2 … maxWorkers cap`) |
| `dw supervise` | 0 | yes — `Running attempts: (none running)`, recent section `(none)` |
| `dw quota` (not shown in the three files; run for completeness) | 0 | n/a — `(no accounts)` |

### Projects, tasks, logs (README, FIRST-10 §4, MANUAL §3)

| Command | Exit | Matches doc |
|---|---|---|
| `dw project add demo <scratch-repo>` | 0 | yes — prints `demo <path> main` plus `onboard: devweft onboard --project demo skip\|analyse\|import\|manual` (onboarding choices noted) |
| `dw task plan --project demo --id t1 --objective "Add a greeting" --acceptance "README greets"` | 0 | yes — `t1 draft task/t1-t1 attempt 0` |
| same, `--id t2` / `--id t3` (extra dispatch checks) | 0 | yes |
| `dw task status t1/t2/t3` | 0 | yes |
| `dw task list --project demo` / `dw tasks --project demo` | 0 | yes — alias identical |
| `dw task list` (no `--project`) | 2 | n/a — usage error; docs always pass `--project <id>` |
| `dw logs --events` (one-shot) | 0 | yes — prints stored events, exits; empty on a fresh store before any event |
| `dw logs --events -f` | still following at timeout (124 by `timeout`) | yes — replays stored events then follows live; events observed: `transition draft→ready (draft-complete)`, `no-eligible-candidate`, `queue-reconciled`; after the fake-runner run: `attempt-launched`, `attempt-exited`, `running→retryable (exited-without-report)`, `supervision.escalated` |
| `dw logs --task t1` | 1 | fixed — pre-edit docs imply task logs exist; observed `devweft logs: no logs exist for task t1 (looked under …/logs/tasks/t1)` exit 1 immediately (no `-f` wait). MANUAL §6's `dw logs --task <id> -f` is now the only task-log form shown and is correct once the task has run; the no-logs exit is recorded here |
| `dw logs --task t1 -f` | 1 | same as above |
| `dw logs --events --task t1` | 1 | same |
| `git -C <scratch-repo> log main` | 0 | yes — still only `init` after all fake runs |

### Fake-runner flow (FIRST-10 §4 steps 1–3, MANUAL §3)

| Command | Exit | Matches doc |
|---|---|---|
| `dw config set allowedRunners '["local/fake-runner"]'` | 0 | yes — prints `allowedRunners = local/fake-runner`; `config get` returns `local/fake-runner` |
| write `<config>/reviewed-overlay.json` (`local/fake-runner`, zero cost, `access: "local"`), `chmod 600 reviewed-overlay.json` | 0 | yes — `dw doctor` then reports `reviewed-overlay: ok — loaded 1 reviewed overlay entry` / `entry: local/fake-runner (owner, 2026-12-13)` |
| fake `opencode` first on `PATH`: `--version` | 0 | fixed (evidence note) — dispatch refuses a fake whose `--version` is outside the tested `>=2.4.0 <2.5.0` range (`attempt-refused … version 0.0.0 is outside tested range`); an in-range `--version` (e.g. `2.4.4`) dispatches. The docs' "answers `--version`" wording stays true; the range requirement is recorded here |
| fake `opencode` `models` → `local/fake-runner` | 0 | yes |
| restart `dw serve` (overlay read at startup), re-plan | 0 | yes — new instance binds a fresh loopback port; prior task state reconciles (t1/t2 `leased attempt 1` with lease tokens, then `retryable`) |
| fake lifecycle end-to-end (t3) | 0 | yes — `draft→ready→leased→running`, `attempt-launched`, `attempt-exited (completed)`, `running→retryable (exited-without-report)` ×3 attempts, then `failed (retries-exhausted)` with exactly one `supervision.escalated`; task branches `task/t1-t1`, `task/t2-t2`, `task/t3-t3` exist at `init`; `main` unchanged |
| `dw task approve-merge t1` | 3 | yes — prints the ADR-028 refusal, exit 3, task unchanged (`ready`) |

### Review / restart (MANUAL §4)

| Command | Exit | Matches doc |
|---|---|---|
| `dw task review t1` (task only `ready`) | 1 | yes (as documented precondition) — `transition ready -> reviewed is not declared for task t1`; the doc scopes this row to a task at `awaiting-review` |
| `dw task checkout t1` | 0 | yes — prints branch + checkout dir under the data root |
| `dw task approve-merge t1` | 3 | yes (see above) |
| stop/restart `dw serve`, then `dw task status t1/t2` | 0 | yes — same reconciled state, no re-run (lease tokens increase, attempt history preserved) |
| `dw task resume t1` (not shown; checked for completeness) | 1 | n/a — `transition ready -> ready is not declared` |

### Web UI link (FIRST-10 §1, MANUAL §5)

| Command | Exit | Matches doc |
|---|---|---|
| `dw ui` | 0 | yes — prints one fresh `http://127.0.0.1:<port>/ui?t=<redacted>` URL per run |
| first `GET /ui?t=…` | 303 | yes — redirects to `/`, sets the session cookie |
| reused `GET /ui?t=…` | 401 | yes — page `This DevWeft UI link has expired … Run devweft ui … for a fresh one-time link.` (docs now say run `dw ui` again) |
| `GET /` without sign-in | 401 | yes — `unauthenticated` JSON; the SPA is served only after bootstrap |

### TUI (MANUAL §5)

| Command | Exit | Matches doc |
|---|---|---|
| `dw tui --project demo` piped (non-TTY) | 0 | yes — bounded plain-lines replay of stored events, exits 0 (help text claims "non-TTY stdout: bounded plain-lines replay, exits 0") |
| `dw tui --project demo` under a PTY at 50 / 100 / 130 cols | still running at timeout (124 by `timeout`) | **fixed in docs** — see the PTY note below |
| `dw tui` with no controller | 4 | yes — `controller unreachable … start one with: devweft serve` |

PTY note: under `script` the pane width did not follow `COLUMNS` in this
harness (all three widths rendered the tabbed single-pane frame), so the
130-col wide layout was not visually confirmed here. The documented
layouts/keys come from the running build's own sources, which the brief
designates as the reference ("as the running build shows them"):
`layoutForCols` (wide ≥120, standard 80–119, narrow <80), `TUI_HELP_LINE`,
`TUI_KEYS`, `helpText()` (`?` overlay), `statusAscii` (ASCII below 80
cols) and `TASK_GROUP_ORDER` (Archived group). The rendered frames did
confirm: header counts, the `[tasks] detail log events` tab bar, the
`▸` board selection, and the footer hint row (`Mission · i integrate ·
r review · f focus · Tab pane · q quit`).

Key behaviours verified in source (model.ts): `f` toggles focus mode
outside overlays/confirmations (inside a review confirmation `f` is
verdict-fail, `p` verdict-pass); `↑`/`k` and `↓`/`j` move the board
selection when Tasks is focused and scroll in Log/Events; `1/2/3/4`
jump to Tasks/Detail/Log/Events; `Tab`/`Shift-Tab` cycle panes;
`PageUp`/`PageDown` scroll; `Enter` opens detail; `:`/`Ctrl-K` opens
the palette; `/` filters; `t` cycles theme; `a`/`i`/`r`/`R`/`p` are
approve/integrate/review/retry/pause (two-step confirms).

### Setup wizard CLI (FIRST-10 §3)

| Command | Exit | Matches doc |
|---|---|---|
| `dw setup detect` | 0 | yes — agents (with version, path, sign-in state, model counts), gateways (omniroute "needs a key to list models (`devweft key add omniroute`)", magpie unreachable), local servers, no environment keys, device line |
| `dw setup detect --refresh` | 0 | yes — fresh scan (requires a running controller; exit 4 otherwise) |
| `dw recipe list` | 0 | yes — five recipes (free-student, offline-private, omniroute-gateway, magpie-gateway, subscription-power-user) |
| `dw recipe show free-student` | 0 | yes |
| `dw recipe plan free-student` | 0 | yes — prints the plan and missing items before anything is written |
| `dw recipe apply free-student` | 0 | yes — applies config/roles, prints `applied (no overlay entries written; pass --confirm-overlay to write them)`; nothing touches model execution |
| `dw onboard --project demo skip` | 0 | yes — `onboard skip project demo` |

### README development gates (README.md §Development)

| Command | Exit | Matches doc |
|---|---|---|
| `npm run check` | 0 | yes — 2122 pass, 0 fail, 29 skipped |
| `npx tsc --noEmit -p .` | 0 | yes |
| `npm run lint` | 0 | yes |
| `npm run web:test` | 0 | yes — 379 pass |
| `openspec validate --all --strict` | 0 | yes — 47 passed, 0 failed (before and after the doc edits) |
| `npm run web:build` | 0 | yes |
| `npm run website:build` (README architecture-map inline) | 0 | yes |
| `npm run sea` | **not run (quota)** | n/a — builds the packaged binary; installs/SEA packaging are out of scope. The README claim about SEA embedding is unchanged and was not re-verified here |

### Not run (quota) — model execution and catalogue refresh

| Command | Status |
|---|---|
| `devweft catalogue refresh` (opt-in refresh; README/MANUAL describe it only) | **not run (quota)** — run only far enough to confirm the opt-in guard: exit 1 `catalogue refresh is not enabled (set "catalogueRefresh": true …)`. No fetch performed |
| `dw providers test <id>` | run once against the local gateway only: exit 1, `The endpoint rejected the key (HTTP 401/403) … (5 ms)` — no model call. Any test against a real provider: **not run (quota)** |
| Real agent run (MANUAL §6, FIRST-10 fake-runner alternative) | **not run (quota)** — no model executed; the fake-runner dispatch path was exercised instead (local only) |
| `npm run sea` | **not run (quota)** — packaging/installs out of scope |

## Changed statements (old → new)

1. README "What it does today", Web UI bullet:
   `Web UI — views for tasks, logs, approvals, skills, plugins and about…`
   → **Web UI (Control Center)** paragraph: first page is Overview, four
   real-count tiles drilling into Tasks, grouped sidebar, phone bottom bar.
2. README "What it does today", Terminal UI bullet:
   `bounded live view (devweft tui) that degrades to plain lines outside a TTY`
   → **Terminal UI (Mission Control)** paragraph: wide/standard/narrow
   widths, `f` focus mode, Archived group, ASCII below 80 cols, `?` for keys.
3. README sandbox bullet:
   `Linux bubblewrap, macOS Seatbelt, Windows L0 …`
   → `verified on real Linux hardware with bubblewrap; macOS Seatbelt is
   CI-only evidence so far; Windows runs L0 only`.
4. README quick-start block: added `dw provider list` with
   `exits 1 by design while the catalogue is missing`.
5. README status line: added `Linux verified on real hardware (macOS CI-only,
   Windows L0 only)`.
6. README screenshots: two `first-10-minutes-2026-12-11` images + manifest
   line → four refreshed images under `packages/website/public/product/`
   (setup-detect, dashboard=Overview, tasks, command-palette) with
   descriptive alt text; capture note rewritten.
7. README known limits: `macOS L1 and L2 are proven on GitHub's macOS
   runners…` → prefixed `Linux is the only platform verified on real
   hardware so far.` and `(CI-only evidence)`.
8. FIRST-10 §1: `The dashboard is the landing view.` → `The **Overview**
   page is the landing view.` (reused-link note kept and now matches the
   observed expired page).
9. FIRST-10 §2 heading + body: `Glance at the dashboard` + old four-counter
   text → `Glance at Overview`: grouped sidebar list, flat surfaces, the
   four real-count tiles (Verified / Running workers / Ready for review /
   Blocked, unknown `—` on empty store, drill into Tasks), free/paid run
   totals in the header line, phone bottom bar + More sheet, refreshed
   Overview and command-palette images.
10. FIRST-10 §3: `Open **Setup** in the sidebar` → `under the **Settings**
    sidebar group`; screenshot → `packages/website/public/product/setup-detect-1440-dark.png`
    with descriptive alt text; the trailing sentence pointing at the old
    evidence manifest removed.
11. FIRST-10 §4: `The task stays ready until…` → states `dw task plan`
    creates `draft` and the controller moves it to `ready` itself
    (`draft → ready` without a runner), then stays `ready`.
12. FIRST-10 closing paragraph: old evidence-manifest screenshot note →
    refreshed `packages/website/public/product/` images (1440×900, scratch
    `demo` home).
13. MANUAL §1 doctor row: added `On Linux (verified on real hardware):` and
    the observed heading/`reviewed-overlay: ok` wording.
14. MANUAL §2 provider row: added `exit 1 by design while the catalogue is
    missing`.
15. MANUAL §5 heading: `Web UI and terminal UI` → `Web UI (Control Center)
    and terminal UI (Mission Control)`.
16. MANUAL §5 web row: added the Overview landing page (four tiles drilling
    into Tasks), the grouped sidebar, flat surfaces, phone bottom bar.
17. MANUAL §5 TUI row: `Connected header, task list and event pane… help
    line lists the keys` → Mission Control description (board groups incl.
    Archived, wide/standard/narrow layouts, ASCII below 80 cols, piped
    bounded replay exits 0) plus a full key table (`q`/`Ctrl-C`, `Tab`,
    `1–4`, `↑↓`/`j`/`k`, `PageUp`/`PageDown`, `Enter`, `f` focus, `:`/`Ctrl-K`
    palette, `/` filter, `?` help, `t` theme, `a`/`i`/`r`/`R`/`p` actions).
18. MANUAL known limits: macOS bullet → `Linux is the only platform verified
    on real hardware so far. macOS … (CI-only evidence) …`.

Screenshot paths now used:

- README (repo root): `packages/website/public/product/setup-detect-1440-dark.png`,
  `dashboard-1440-dark.png` (Overview), `tasks-1440-dark.png`,
  `command-palette-1440-dark.png`.
- FIRST-10-MINUTES (`docs/operations/`):
  `../../packages/website/public/product/dashboard-1440-dark.png`,
  `…/command-palette-1440-dark.png`, `…/setup-detect-1440-dark.png`.

All four images viewed directly: setup Detect cards, Overview tiles +
grouped sidebar, Tasks table (six ready tasks), command palette over Tasks.

## Link check

Every relative link target in the three files was resolved against the file's
directory and checked for existence before and after the edits.

- README.md: 27 relative links — all OK after the edit (the two old
  `first-10-minutes-2026-12-11/*.png` image links and the manifest link were
  replaced; the four new `packages/website/public/product/*.png` targets
  exist). One pre-existing future-dated path,
  `docs/research/evidence/docs-release-reconcile-2026-12-14/RELEASE-READINESS.md`,
  already resolves; left unchanged (out of scope).
- docs/operations/FIRST-10-MINUTES.md: 10 relative links — all OK. The two
  old evidence image links and two manifest links were replaced/removed; the
  `RELEASE-0.1-RUNBOOK.md#prerequisite-for-scenarios-8-and-10-an-eligible-runner`
  anchor was re-verified against the runbook headings (slug exists).
- docs/operations/MANUAL-TEST-GUIDE.md: 2 relative links — all OK (runbook +
  same verified anchor).

No `Dashboard` references remain for the Web UI first page in the three files
(grep clean), and no references to `first-10-minutes-2026-12-11` remain.
