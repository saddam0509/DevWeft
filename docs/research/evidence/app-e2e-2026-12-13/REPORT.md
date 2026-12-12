# App E2E — installed SEA as a new user (2026-12-13)

AM task `08958c51` (IMPL APP-E2E) · Base `9603c6e1e1976418ba8cf84680b900c0367186b7` (`docs/foundation`)
Build: fresh SEA under `/tmp/devweft-app-e2e-$USER` from this base (`node scripts/sea.ts`, Node v26.15.0) — 155,685,744 bytes, unsigned, SHA256SUMS `5c007519…b` (`bin/SHA256SUMS` beside artefact; full hash in logs). Isolated home `/tmp/devweft-app-e2e-sadi/home` on port **4199** (loopback). The website preview on **:4173 was never touched** (verified listening before and after).

Method: Playwright 1.65.2 (headless Chromium — `DISPLAY` unset in this session; Wayland present but no X display for headed, so headed = SKIP, headless used and recorded), real CLI, real PTY (`pty.fork`). No mocks: every browser check hit the live SEA server. No paid routes used; no OmniRoute/DSH config edited. Product code unchanged; defects filed as OpenSpec drafts (not archived).

## Verdict matrix

| # | Area | Result | Evidence |
|---|---|---|---|
| 1 | Install / SEA build | PASS | `sea-build.log`: built with Node v26.15.0; `devweft --version` → `devweft 0.1.0` |
| 2 | `version` / `--version` / `help` / `--help` | PASS | all exit 0 with expected output (bare-`help`/`--version` fixed by archived `ubuntu-packaged-install-cli-version-help`) |
| 3 | No-args / unknown command | PASS | exit 2 usage on stderr (`noargs.err`, `bogus.err`) |
| 4 | `doctor` (text/JSON/--bundle) | PASS | Tier 1, L0/L1/L2 available, paths under isolated home, bundle written |
| 5 | `serve` + `devweft ui` bootstrap | PASS | listens `http://127.0.0.1:4199`; one-time URL → 303 → `/` sets HttpOnly cookie; reuse → 401 |
| 6 | Browser open, onboarding state | PASS | title `DevWeft`, “No projects yet”, Connected, 13 sections (`screenshots/00-landing.png`) |
| 7 | Dashboard | PASS | counters, Live Agents/Provider Health/TokenEconomizer/Escalations empty states (`section-dashboard.png`); with project: ready count + per-project TE rows (`p2-dashboard.png`) |
| 8 | Tasks — no project selected | **FAIL (D1)** | `Request failed / project query parameter is required`, HTTP 400 (`section-tasks.png`) |
| 9 | Tasks — with project | PASS | table + filters + New-task button; dialog with templates/fields (`p2-tasks.png`, `p2-newtask-dialog.png`) |
| 10 | Providers | PASS | OmniRoute “Needs a key”, Magpie not reachable, Ollama reachable + model, LM Studio not reachable (`p2-providers.png`) |
| 11 | Setup wizard (Detect) | PASS | agents/gateways/servers/device; OpenCode model list is one long comma line in UI (CLI summarises — copy inconsistency, see Notes) (`section-setup.png`) |
| 12 | Roles | PASS | 6 role cards, ranked-default blocked preview, Save/Reset (`section-roles.png`) |
| 13 | Vault (locked) | PASS | “Backend: Unavailable … refusing to store secrets”, add-key form gated (`p2-vault.png`); CLI `key list` → `(no vault keys)` |
| 14 | Recipes | PASS | list renders (`section-recipes.png`); CLI `recipe list/show/plan` OK |
| 15 | Logs | PASS | live log view renders (`section-logs.png`); CLI `logs` OK |
| 16 | Approvals | PASS | protected-merge fence copy + “Nothing awaiting review.” (`p2-approvals.png`) |
| 17 | Skills / Plugins | PASS | empty states render (`section-skills.png`, `section-plugins.png`); CLI `(no skills)` / `(no plugins)` |
| 18 | Settings | PASS | device, project, doctor checks + paths, read-only note (`section-settings.png`) |
| 19 | About / licences | **FAIL (D2)** | `Request failed / write handler not wired` + HTTP 501; CLI `about --licences` exit 1 (`section-about.png`, `p2-about.png`) |
| 20 | Palette (Ctrl/⌘K) + keyboard Tab | PASS | palette lists 13 sections + actions; 15/15 Tab stops focusable (`palette-open.png`) |
| 21 | Mobile 390px | PASS* | bottom bar + More sheet render; screenshot was taken on About so it shows D2, not dashboard (`mobile-dashboard.png`) |
| 22 | Project add/list/remove (CLI) | PASS | rejects non-git/missing paths exit 1; registers git repo, prints onboard hint |
| 23 | Task plan/list/status (CLI) | PASS | `task plan` creates draft → ready; `task list`, `tasks`, `status --project` agree. UX papercut: `task status --project …` errors “Unknown option '--project'” (status takes positional id) — **D3 (minor)** |
| 24 | Onboard / knowledge / learn | PASS | `onboard skip/analyse`, `knowledge search` → `(no results)`, `learn explanation` → none stored |
| 25 | Catalogue/provider missing | PASS (by design) | `provider list`/`model list` exit 1 with opt-in instructions; `catalogue refresh` refuses while disabled. No paid call made |
| 26 | TUI in real PTY | PASS | Ink UI: header counters, tabs, task `t1 ready`, detail pane, keyboard nav (↓/Enter), Ctrl-C exits 0. Raw capture `tui-pty.raw` (not committed; `.py` kept) |
| 27 | TUI outside TTY | **FAIL/minor (D4)** | `tui` streams raw event lines forever (timeout-killed), despite help “degrades to plain lines when not a TTY” — never exits |
| 28 | Restart persistence + clean shutdown | PASS | SIGTERM exits <1s, port freed; after restart project + task persist (`status --project` shows 1 ready) |
| 29 | Security: loopback-only bind | PASS | `ss`: `127.0.0.1:4199` only; LAN-IP curl → connection refused |
| 30 | Security: auth + no credential prints | PASS | no/wrong bearer → 401 `unauthenticated`; correct → 200; `api-token` mode 600, not in serve logs; doctor shows only “no gateway token file” |
| 31 | Sandbox doctor levels | PASS | L0/L1/L2 available; serve banner `sandbox L1`; agent L1 paths honestly `(none on this host)` in isolated home |
| 32 | Free OpenCode route execution | SKIP | No task was launched to a model (would spend quota); discovery lists free models only as catalogue data. No paid route attempted |

\* Mobile PASS is for rendering/navigation only; the captured page was About (D2).

## Confirmed product defects (OpenSpec drafts opened, not archived)

### D1 — Tasks view crashes with a raw 400 when no project is selected
First-run state: sidebar Tasks → “Request failed / project query parameter is required” (HTTP 400 `GET /v1/tasks?project=`). The empty-state copy for this case exists (`tasksEmptyCopy`) but is unreachable because `useTasks('')` fetches anyway and the failure branch wins. New user with zero projects gets an error panel instead of “add a project” guidance. Draft: `openspec/changes/app-e2e-tasks-no-project-empty-state/`.

### D2 — About/licences unusable in the packaged SEA (501 + CLI exit 1)
Web About: “Request failed / write handler not wired”, `Licence entries are unavailable…`, HTTP 501 `GET /v1/about/licences`. CLI `devweft about --licences` exits 1 (`no THIRD-PARTY-NOTICES.md found in /tmp`). Root cause (verified in source): both paths resolve the notices file from `import.meta.url` on the filesystem (`cli/about.ts:defaultNoticesDir`, `cli/serve.ts:4586` seam); the SEA bundle embeds only the web UI assets (`collectWebDistAssets`), so the file is absent in the packaged binary and the seam returns `null` → 501 (message mapping `api.ts:751` mislabels it “write handler not wired”). The failure occurs in exactly the distribution this task validates. Draft: `openspec/changes/app-e2e-sea-licences-notices-embed/`.

### D3 — `task status --project <id>` is a usage error (minor CLI papercut)
`devweft task status t1 --project e2eproj` → exit 2 “Unknown option '--project'” with full global usage. `task status t1` works (positional). Inconsistent with `status --project`, `task list --project`, `onboard --project`. **Decision: no separate draft for D3 alone (papercut); recorded here for the architect to fold into a CLI consistency change if desired.**

### D4 — Non-TTY `tui` never exits (minor)
Help promises degradation to plain lines; actual: event lines stream indefinitely (had to be timeout-killed in both invocations). Scripts/CI cannot use it as a one-shot. Draft: `openspec/changes/app-e2e-tui-non-tty-oneshot/`.

## Notes / non-defects observed

- Setup UI prints all 43 OpenCode models as one comma-joined line, while the CLI spec explicitly requires a summarised count in human output. Visual clutter on a real machine; candidate follow-up, not opened as a defect (no spec scenario names the web Setup step for this).
- Serve banner warns browser checks unavailable (optional Playwright external in SEA) — honest, expected.
- `GET /v1/events` aborted on page teardown — normal SSE close, not counted as failure.
- Roles “Save roles” appears enabled while all roles blocked/no candidates; clicking was not tested (avoid mutating config). Recorded as observation only.

## Artifacts

- `screenshots/` — 24 PNGs (pass 1 sections + pass 2 with seeded project).
- `traces/trace.zip`, `traces/trace2.zip` — Playwright traces (open with `npx playwright show-trace`).
- `playwright.log`, `playwright2.log`, `results.json` — run logs (tokens redacted; no session cookies committed).
- `playwright-pass1.mjs`, `playwright-pass2.mjs`, `tui-pty.py` — harnesses.
- SEA binary, home, tokens, cookies: only under `/tmp/devweft-app-e2e-sadi/`, never committed.

## Reproduce (summary)

```bash
export PATH="$HOME/.nvm/versions/node/v26.15.0/bin:$PATH"
npm ci --ignore-scripts
node scripts/sea.ts --out /tmp/devweft-app-e2e-$USER/bin --node "$HOME/.nvm/versions/node/v26.15.0/bin/node"
/tmp/devweft-app-e2e-$USER/bin/devweft --home /tmp/devweft-app-e2e-$USER/home serve --port 4199
/tmp/devweft-app-e2e-$USER/bin/devweft --home /tmp/devweft-app-e2e-$USER/home ui   # fresh one-time URL
```
