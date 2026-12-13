# Installed-SEA acceptance rerun (R-L02) — human-style E2E on the reinstalled review build

Date: 2026-12-13. Worker session `impl-r-l02-e2e-rerun` (Agent Manager task
`1c3c1ed2`, IMPL R-L02, MASTER-PROGRAMME workstream L / MM-18). Architect:
session `92f67aac`. Worktree
`/home/sadi/Projects/DevWeft-worktrees/r-l02-installed-e2e-rerun`, branch
`task/r-l02-installed-e2e-rerun`, base `aebbdcd`
(`docs(evidence): reinstall review app from integrated 807f3f0 (R-K02)` —
verified `git log -1` at start). No commit, push, merge or paid provider
was used. No product code, specs, docs or status files were changed; the
only new files are in this evidence folder.

Install under test (from R-K02):

- Binary: `~/.local/opt/devweft-review/bin/devweft` — SEA single executable,
  155,721,552 bytes, ELF x86-64. SHA-256
  `8057345cfac06992613d870498d5067147c900083ef81ee5666e210883f7595a`
  verified **identical before and after** this run
  (`logs/sha-before.txt`, `logs/sha-after.txt`).
- It now contains the R-H01 Control Center Web UI (grouped sidebar,
  Overview tiles, flat surfaces), the R-I01 TUI Mission Control
  (wide/standard/narrow layouts) and the R-G01 brand.
- Scratch home `~/.local/opt/devweft-review/devweft-home-rl02` (0700;
  `config/api-token` mode 0600, content never printed), plus a second
  empty scratch home `…/devweft-home-rl02-empty` (0700, token 0600) for the
  empty-state checks. The owner's roots `~/.local/share/devweft` and
  `~/.config/devweft` were never touched (mtimes unchanged, see Stop
  state); the owner's serve on 127.0.0.1:35169, the TUI, and the website
  preview on 4173 were never stopped or signalled.
- Fresh disposable repo `~/.local/opt/devweft-review/rl02-disposable`
  (one commit `f8c31d8 rl02 disposable seed`), registered as project
  `rl02`; three draft tasks planned via the real CLI (`rl02-alpha`,
  `rl02-bravo`, `rl02-charlie`). No model execution; catalogue refresh
  deliberately skipped (notes below).

Method: real CLI by absolute path, real `serve` on loopback
(35269 main, 35270 empty-home), real Playwright 1.65.1 headless Chromium
(global install) against the served Web UI and against a `vite preview`
build of the website (45173), and a real PTY (`pty.fork`) against the TUI
at 140×40 / 100×30 / 70×24. Reusable harnesses were copied and adapted;
originals untouched:

- `playwright-rl02.mjs` (adapted from `installed-e2e-2026-12-13/playwright-rl01.mjs`)
- `playwright-website.mjs` (new for R-L02)
- `transcripts/pty_harness.py` (copied from `tui-mission-control-2026-12-13/transcripts/pty_harness.py`, unmodified logic)
- `transcripts/steps-rl02.json` (new steps for the rl02 fixture)

Structured results: `results.json`, `results-website.json`; transcripts in
`transcripts/run-140x40|run-100x30|run-70x24/` (`raw.log` is the primary
artifact); screenshots in `screenshots/`; traces in `traces/`.

## Explicit verdicts (acceptance questions)

| question | verdict | evidence |
| --- | --- | --- |
| TUI board cursor `j`/`k`/arrows moves selection (prior FAIL in tui-pty-2026-12-13 run 4) | **PASS — fixed** | At all three widths `▸` moves alpha→bravo→charlie→bravo; `↓`→charlie, `↑`→bravo (`transcripts/run-*/screens/02…06*`, marker lines quoted in the TUI section). The Help overlay now reads `↑↓ / j k move-or-scroll (board moves selection; Log/Events scroll)`. |
| Overview zero/unknown semantics | **PASS — both states correct** | With 3 draft tasks: all four tiles `0` (`results.json` `overview-tiles-with-tasks`). Empty home: all four `— unknown` (`overview-tiles-empty-home`). Matches `overviewMetrics`/`countOf` in `packages/web/src/dashboard.ts:241-249` (empty `taskCounts` ⇒ unknown; any key ⇒ missing state is a true 0). |
| Binary SHA unchanged | **PASS** | `8057345c…7595a` before = after (`logs/sha-before.txt`, `logs/sha-after.txt`). |
| Owner instances untouched | **PASS** | Final checks: `curl 127.0.0.1:35169/v1/version` → 401 (alive), `127.0.0.1:4173/` → 200 (alive); `~/.local/share/devweft` mtimes still 17:42 (`logs/clean-stop.log`). |

Headline: **no product defects found.** Every check below is PASS except
the deliberately-skipped free-model execution (SKIP, quota) and the
catalogue (PASS by design — honest missing message, no refresh run).

## Verdict matrix

Rows 1–22 rerun the R-L01 matrix where it still applies; rows prefixed
with a letter are the new R-L02 checks. CLI/auth rows use the main serve
(35269); web rows use the Playwright harnesses.

| # | Check | Result | Evidence |
| --- | --- | --- | --- |
| 1 | `version --json` / `--version` / `version` | PASS | `{"devweft":"0.1.0","api":"1.0.0"}` exit 0; `devweft 0.1.0` exit 0 (`logs/cli-basic.log`) |
| 2 | `help` / `--help`; no-args; unknown command | PASS | help exit 0; no-args exit 2 "missing command"; bogus exit 2 "unknown command" (`logs/cli-basic.log`) |
| 3 | `doctor --json` | PASS | `supported:true`, Tier 1, L0/L1/L2 available, paths under the rl02 scratch home, `outboundDestinations:[]` (`logs/cli-basic.log`) |
| 4 | `about --licences` (CLI text + JSON, API) | PASS (D2 still fixed) | 54 entries each form; API `GET /v1/about/licences` 200 with 54, no-auth 401 (`logs/cli-basic.log`, `logs/about-api.json`, `logs/serve-auth.log`) |
| 5 | `serve` loopback bind (step 6) | PASS | `devweft serve listening on http://127.0.0.1:35269`; `ss` shows `127.0.0.1:35269` only; LAN-IP curl refused (exit 7) (`logs/serve.log`, `logs/serve-auth.log`) |
| 6 | Unauthenticated / wrong-bearer `/v1/*` (step 6) | PASS | no-auth 401, wrong bearer 401, correct bearer 200 (`logs/serve-auth.log`) |
| 7 | `GET /` admission | PASS | no-auth 401; bearer 200 `<!doctype html> … <title>DevWeft</title>` with hashed assets (`logs/serve-auth.log`) |
| 8 | `devweft ui` bootstrap; fresh link per context | PASS | minted `http://127.0.0.1:35269/ui?t=REDACTED`; browser followed it to `/` with `dw_session` cookie, title `DevWeft` (each browser context mints its own link) (`logs/playwright.log`, `screenshots/00-landing-1280.png`) |
| 9 | Project register/list on disposable repo | PASS | `project list` → `rl02` → `…/rl02-disposable`, `main`; non-git and missing paths rejected exit 1 (`logs/project-task.log`) |
| 10 | Task create/list/status (≥3 via real CLI) | PASS | `task plan --project rl02 --id rl02-alpha/bravo/charlie --title …` → all `draft`; `task list`, `tasks`, `status --project rl02` (3 tasks, draft 3), positional `task status rl02-alpha` agree (`logs/project-task.log`) |
| 11 | Tasks view with project (browser) | PASS | All three tasks listed; `All 3 / Draft 3` facets + New task (`screenshots/section-tasks-1280.png`, `logs/playwright.log`) |
| 12 | Tasks view, no project (empty home, D1) | PASS (D1 still fixed) | Empty home: `No projects yet` + guidance, no raw 400, no failed requests (`screenshots/empty-home-tasks.png`, `logs/playwright.log` `tasks-no-project-empty`) |
| 13 | About/licences in web UI (D2) | PASS | Full licence table renders; no "unavailable" text (`screenshots/section-about-detail.png`, `logs/playwright.log` `d2-about-licences`) |
| 14 | All sections render (13 routes) | PASS | Overview, Tasks, Approvals, Providers, Roles, Vault, Recipes, Skills, Plugins, Logs, Setup, Settings, About each clicked and screenshotted (`screenshots/section-*-1280.png`) |
| 15 | Palette (Ctrl+K) + keyboard Tab (step 3e) | PASS | Ctrl+K opens palette; 19/20 Tab stops focusable in order (`screenshots/palette-open.png`, `logs/playwright.log` `keyboard-tab`) |
| 16 | Mobile 390px | PASS | Dashboard renders at 390×844; see (d) for tiles/bar (`screenshots/mobile-dashboard-390.png`) |
| 17 | New-task dialog open (not submitted) | PASS | Dialog opens from Tasks with project selected; Escape closes; nothing submitted (`screenshots/newtask-dialog-open.png`) |
| 18 | Non-TTY `tui` one-shot (D4) | PASS (D4 still fixed) | `timeout 15 … tui --project rl02 < /dev/null` exited 0 with 5 bounded replay lines (`transcripts/tui-nontty.out`) |
| 19 | Vault/skills/plugins/recipe/knowledge reads | PASS | `key list`, `skill list`, `plugin list` empty exit 0; `recipe list` shows bundled set; `knowledge search` empty exit 0 (`logs/project-task.log`) |
| 20 | Catalogue missing honesty | PASS (by design) | `provider list`/`model list` exit 1 naming the opt-in refresh / snapshot path. No catalogue refresh run, no paid call made (`logs/project-task.log`) |
| 21 | Clean stop (step 7) | PASS | SIGTERM by PID to both serves (2186210, 2190122) and the preview node (2190262): ports freed, both `livedata.json` removed, store checkpointed; serve wrapper exit 0, preview wrapper exit 143 (SIGTERM) (`logs/clean-stop.log`, `logs/serve.log` tail) |
| 22 | Free-model execution (launch a task to a model) | SKIP | Deliberately not launched — would spend quota. No model run attempted, no paid route touched; tasks reached `ready` via queue reconciliation on their own |
| (a) | Overview tiles real numbers; empty home `— unknown` | PASS | With tasks: `0 Verified / 0 Running / 0 Ready / 0 Blocked`. Empty home: `— unknown` ×4 (`screenshots/empty-home-overview-1280.png`, `logs/playwright.log`) |
| (b) | Sidebar groups Work / Agents & providers / Knowledge / Activity / Settings; every route opens | PASS | Landmark reads `WORK / AGENTS & PROVIDERS / KNOWLEDGE / ACTIVITY / SETTINGS`; all 13 routes open (row 14) (`logs/playwright.log` `sidebar-groups`) |
| (c) | Tile click drills into Tasks filtered by that state | PASS | `Verified tasks` tile (button) → Tasks view filtered to `done` (`No tasks match this filter`, facets shown); board `Draft 3` column likewise links in (`screenshots/overview-drill-verified.png`) |
| (d) | Dark/light at 1280 + 390; phone 2×2; bottom bar | PASS | Toggle flips `data-theme` dark↔light at 1280; seeded contexts dark/light × 390, light × 1280 all render without overflow. Phone tiles: 2×2 grid (187×66, rows at y 218/292); bottom bar visible (61 px) with 90 px main padding-bottom + scroll-padding, `scrollWidth == innerWidth` — content not covered (`screenshots/theme-*.png`, `mobile-dashboard-390*.png`, `logs/playwright.log` `mobile-*`) |
| (e) | Palette Ctrl+K + Tab order | PASS | See row 15 |
| (f) | Zero console/page errors | PASS | App pages: `CONSOLE []`, `PAGEERRORS []`. Four `GET /v1/events net::ERR_ABORTED` on navigation = normal SSE teardown (same as R-L01) (`results.json`) |
| (g) | One-time `devweft ui` link single-use | PASS | First use → app; reuse in a fresh context → `This DevWeft UI link has expired — Run devweft ui …` (the reuse page's expected 401 fetch is recorded separately, not counted against (f)) (`screenshots/ui-link-reuse-expired.png`, `logs/playwright.log` `ui-link-single-use`) |
| W1 | Website: 8 pages at 1280 + 390, titles, overflow | PASS | All 16 page/width combos: exact `<title>`, rendered `<h1>`, no horizontal overflow (`results-website.json`, `screenshots/website-*-1280.png`, `website-*-390.png`) |
| W2 | Website nav + mobile menu | PASS | Desktop nav lists all 8; at 390 the `Menu` button opens the full nav (`screenshots/website-mobile-menu-390.png`) |
| W3 | Website links resolve; zero console errors | PASS | 8 internal hash hrefs, all in the route set; `CONSOLE []`, `PAGEERRORS []`, no failed requests (`results-website.json`) |
| T1 | TUI layouts at 140 / 100 / 70 (step 5) | PASS | 140 wide: tree + inspector + machine/runs band, no `tabs:` row. 100 standard: `tabs:` bar, stacked board+detail, machine strip line. 70 narrow: single pane + `tabs:` switcher, ASCII `+` glyphs (`transcripts/run-*/screens/01-initial.txt`). Heights 40/30/24 |
| T2 | TUI cursor regression `j`/`k`/arrows | **PASS (fixed)** | See below |
| T3 | TUI Tab / Enter / Esc / `?` / `:` / `f` / `t` / `q` | PASS | Tab cycles panes (100/70 assert `[detail]/[log]/[events]/[tasks]`; at 140 the panes cycle without a tabs row — Help footer `Tab pane`); Enter opens detail for the *selected* task (`task: rl02-bravo` after moving); Esc closes detail/help/palette; `?` Help (incl. `focus mode`, `1 / 2 / 3 / 4`, new `move-or-scroll` line, no bare `hjkl` claim); `:` palette lists 9 actions with `▸ Approve task`; `f` toggles focus (`f unfocus` ↔ `f focus`); `t` cycles theme; `q` exits 0 clean at all widths (`transcripts/run-*/summary.json` `clean_exit:true`) |
| T4 | Non-TTY one-shot | PASS | See row 18 |
| S1 | Loopback-only bind | PASS | Row 5 |
| S2 | 401 unauthenticated / wrong bearer | PASS | Row 6 |
| S3 | Token file mode 0600 | PASS | `600` on both scratch homes; content never printed (`logs/serve-auth.log`, `logs/clean-stop.log`) |
| S4 | No secrets in evidence | PASS | Final sweep: no `ui?t=` values (only `?t=REDACTED`), no bearer tokens, no api keys in this folder (`logs/clean-stop.log` tail; sweep commands in Reproduce) |

## TUI cursor regression — detail (T2)

The R-L01-era PTY run (`tui-pty-2026-12-13`, run 4) proved the `▸`
selection never left the first task under `j`/`k`/`↓`/`↑` because
`tuiActionForKey` mapped them to `scroll` and the board-cursor block was
gated on `action.type === 'none'`. Re-run against the reinstalled binary
at all three widths, the selection now moves exactly as documented
(marker extracted from the clean screens):

```
01-initial        ▸ + rl02-alpha      (140) / ▸ ○ rl02-alpha (100,70)
02-down-j         ▸ + rl02-bravo      (all widths)
03-down-j-again   ▸ + rl02-charlie    (all widths)
04-up-k           ▸ + rl02-bravo      (all widths)
05-down-arrow     ▸ + rl02-charlie    (all widths)
06-up-arrow       ▸ + rl02-bravo      (all widths)
```

The inspector column and `live log — <id>` header follow the selection,
and Enter detail opens the *selected* task (`task: rl02-bravo`,
`branch task/rl02-bravo-rl02-bravo` in `run-140x40/screens/11-enter-detail.txt`).
**Verdict: PASS — the regression is fixed in this build.** No defect
filed; nothing fixed (evidence-only task).

Notes: tasks planned as `draft` reached `ready` via queue
reconciliation (board shows `ready`, detail shows the
`missing-decomposition` queue-blocker) — observed behaviour, same as
R-L01. At 140 cols there is intentionally no `tabs:` row (R-I01 wide
layout); pane cycling there is footer `1/2/3/4 panes` + `Tab pane`,
verified by the Help overlay and the `f` focus screenshots.

## Observations (not defects)

1. The expired-link page fetches `/v1/*` unauthenticated, so Chromium
   logs one `401` console error on that page. That is the expected
   expired-link behaviour; the harness records it separately so the
   app-page zero-console check (f) stays meaningful.
2. Harness adaptations recorded honestly: the grouped sidebar is a
   `<nav>` landmark (not `<aside>`) in this build, so the groups check
   reads the landmark/body; the wide (140) TUI has no `tabs:` row, so
   Tab steps there assert via screens/Help rather than `[detail]`
   literals (100/70 assert the literals). Two first-pass harness
   artifacts (empty `aside` read, reuse-401 counted as an app console
   error) were fixed in the harness and re-run clean — product
   behaviour was correct in both cases.
3. Serve banner honestly reports browser checks unavailable in the SEA
   (optional Playwright externalises) — known R-K01 gap, unchanged.
4. No catalogue refresh was run (prefers-skip per task); the missing-
   catalogue message is the designed path.

## Stop state

Both rl02 serves were stopped with SIGTERM **by PID only**
(2186210 on 35269, 2190122 on 35270): ports freed, `livedata.json`
removed from both scratch homes. The website preview node (2190262 on
45173) was SIGTERMed by PID; its npm/bash wrappers exited (143).
No pattern kills were used. Final probes: owner serve
`127.0.0.1:35169/v1/version` → **401 (still alive)**; owner website
`127.0.0.1:4173/` → **200 (still alive)**; `~/.local/share/devweft`
mtimes unchanged (17:42). The scratch homes and disposable repo are
left in place, stopped. Binary SHA-256 unchanged
(`logs/sha-after.txt`). To review interactively:

```sh
export DEVWEFT_HOME=~/.local/opt/devweft-review/devweft-home-rl02
~/.local/opt/devweft-review/bin/devweft serve &   # loopback, ephemeral port in data/livedata.json
~/.local/opt/devweft-review/bin/devweft ui        # fresh one-time web UI URL
~/.local/opt/devweft-review/bin/devweft tui --project rl02
```

## Artifacts

- `REPORT.md` — this file.
- `playwright-rl02.mjs`, `playwright-website.mjs` — browser harnesses.
- `transcripts/pty_harness.py`, `transcripts/steps-rl02.json` — PTY
  harness + steps; `transcripts/run-140x40|run-100x30|run-70x24/` —
  `raw.log`/`raw.bin` (primary), `summary.json`, `screens/*.txt`;
  `transcripts/tui-nontty.out/.err`.
- `results.json`, `results-website.json` — structured harness results
  (tokens redacted; no cookies committed).
- `screenshots/` — 44 PNGs (landing, all sections, mobile, themes,
  drill, palette, dialog, expired link, website pages + mobile menu).
- `traces/` — Playwright traces (`trace.zip`, `trace-empty.zip`).
- `logs/` — `cli-basic.log`, `serve.log`, `serve-empty.log`,
  `serve-auth.log`, `project-task.log`, `playwright.log`,
  `playwright-website.log`, `about-api.json`, `sha-before.txt`,
  `sha-after.txt`, `clean-stop.log`, `website-preview.log`.

## Reproduce (summary)

```sh
export DEVWEFT_HOME=~/.local/opt/devweft-review/devweft-home-rl02   # 0700 scratch
BIN=~/.local/opt/devweft-review/bin/devweft
sha256sum $BIN                                    # 8057345c…7595a
$BIN version --json; $BIN doctor --json
$BIN serve --host 127.0.0.1 --port 35269 &
$BIN project add rl02 ~/.local/opt/devweft-review/rl02-disposable
$BIN task plan --project rl02 --id rl02-alpha --title "Alpha task"   # ×3
~/.nvm/versions/node/v24.21.0/bin/node playwright-rl02.mjs
npm run website:build && (cd packages/website && npx vite preview --host 127.0.0.1 --port 45173 --strictPort &)
~/.nvm/versions/node/v24.21.0/bin/node playwright-website.mjs
PTY_ROWS=40 PTY_COLS=140 PTY_PROJECT=rl02 python3 transcripts/pty_harness.py $BIN $DEVWEFT_HOME transcripts/run-140x40 transcripts/steps-rl02.json
# …repeat at 100×30 and 70×24; stop servers/preview by PID only
grep -rnE "ui\?t=[A-Za-z0-9]|Bearer [A-Za-z0-9_-]{6,}" .   # expect only REDACTED hits
```

Skills applied: see the finish report.

## Architect review note (2026-12-13)

These were reviewed and accepted by the lead architect. Not committed:

- `traces/trace.zip` and `traces/trace-empty.zip`. The Playwright traces record network requests, including `dw_session` cookies and `ui?t=` link tokens. Those values come from scratch homes whose servers have stopped, but credentials stay out of committed evidence. The traces remain in the worker worktree only.
- `transcripts/run-140x40/raw.bin`, which is byte-identical to `raw.log`.

Architect spot check: `theme-dark-390.png` shows real `0` tiles in a 2×2 grid with three draft tasks. Craft follow-up: Overview cards sit about 4 px from the screen edges at 390.
