# Installed-SEA acceptance (R-L01) - human-style E2E on the review prefix

Date: 2026-12-13. Worker session `impl-r-l01-e2e` (Agent Manager task
`462bb94d`, IMPL R-L01, MASTER-PROGRAMME workstream L / MM-18). Base:
`f9afcdf` (`docs/foundation`), worktree
`/home/sadi/Projects/DevWeft-worktrees/r-l01-installed-e2e`, branch
`task/r-l01-installed-e2e`. No commit, push, publish, or paid provider
was used. No product code was changed.

Install under test (from R-K01, `docs/research/evidence/user-local-install-2026-12-13/INSTALL-RECORD.md`
in the main checkout):

- Binary: `~/.local/opt/devweft-review/bin/devweft` - SEA single executable,
  155,683,792 bytes, ELF x86-64, unsigned. SHA-256
  `f73b90a29034a7bce4ff694fa5dcf3b2eb104f0ac227d8efa0894b43cc41aa03`
  (verified identical before and after this run).
- `DEVWEFT_HOME=~/.local/opt/devweft-review/devweft-home` for every run in
  the prefix (0700; `config/api-token` mode 0600, content never printed).
  The real roots `~/.local/share/devweft` and `~/.config/devweft` were
  verified untouched before and after (`find -newer` empty; still dated
  Dec 10/11). The install was **not** deleted; it is left in place, stopped.
- Pre-existing disposable repo `~/.local/opt/devweft-review/disposable-repo`
  with project `disposable` already registered (from R-K01).

Method: real CLI by absolute path, real `serve`, real Playwright 1.65.1
headless Chromium (global install `~/.nvm/versions/node/v24.21.0/lib/node_modules/playwright`)
against the served UI, plus a second fresh-home D1 pass. Logs/screenshots
are in `logs/`, `screenshots/`, `traces/trace.zip` beside this file.
Harnesses: `playwright-rl01.mjs`, `playwright-d1.mjs`; structured results
in `results.json`, `results-d1.json`.

## Verdict matrix

| # | Check | Result | Evidence |
| --- | --- | --- | --- |
| 1 | `version --json` / `--version` / `version` | PASS | `{"devweft":"0.1.0","api":"1.0.0"}` exit 0; `devweft 0.1.0` exit 0 (`logs/cli-basic.log`) |
| 2 | `help` / `--help`; no-args; unknown command | PASS | help exit 0; no-args exit 2 "missing command"; bogus exit 2 "unknown command" (`logs/cli-basic.log`) |
| 3 | `doctor --json` + text | PASS | `supported:true`, Tier 1, L0/L1/L2 available, paths under prefix home, `outboundDestinations:[]` (`logs/cli-basic.log`) |
| 4 | `about --licences` (CLI, text + JSON) | PASS (D2 fixed) | 54 entries both forms, exit 0 (`logs/cli-basic.log`) |
| 5 | `serve` loopback bind | PASS | `devweft serve listening on http://127.0.0.1:35039`; `ss` shows `127.0.0.1:35039` only; LAN-IP curl refused (`logs/serve-auth.log`) |
| 6 | Unauthenticated `/v1/version` | PASS | HTTP 401 `{"error":{"code":"unauthenticated",...}}`; wrong bearer also 401; correct bearer 200 (`logs/serve-auth.log`) |
| 7 | `GET /` admission | PASS | no-auth 401; bearer 200 `<!doctype html> ... <title>DevWeft</title>` with hashed assets (`logs/serve-auth.log`) |
| 8 | `devweft ui` bootstrap | PASS | minted `http://127.0.0.1:35039/ui?t=...` (redacted in logs); browser followed it to `/` with `dw_session` cookie, title `DevWeft` (`logs/playwright.log`, `screenshots/00-landing.png`) |
| 9 | Project register/list on disposable repo | PASS | `project list` -> `disposable` -> `.../disposable-repo`, `main`; non-git and missing paths rejected exit 1 (`logs/cli-surface.log`) |
| 10 | Task create/list/status | PASS | see ?1 note - `task plan --project disposable --id rl01-refresh ...` -> draft; `tasks`/`status` agree, total 2 after both creates (`logs/task-create2.log`) |
| 11 | Tasks view with project (browser) | PASS | table + `All 2 / Draft 1 / ready 1` facets + New task; both seeded tasks listed (`screenshots/tasks-first-view.png`, `logs/playwright.log`) |
| 12 | Tasks view, no project selected (D1) | PASS (D1 fixed) | Fresh home, zero projects: `No projects yet` + `devweft project add <name> <path>`, no raw 400, zero failed requests (`screenshots/d1-noproject-tasks.png`, `logs/playwright-d1.log`) |
| 13 | About/licences in web UI (D2) | PASS (D2 fixed) | Full licence table renders (54 rows); API `GET /v1/about/licences` HTTP 200 with 54 entries; no-auth 401 (`screenshots/section-about-detail.png`, `logs/about-api.json`, `logs/api-probes.log`) |
| 14 | All 13 sections render | PASS | Dashboard, Tasks, Providers, Setup, Roles, Vault, Recipes, Logs, Approvals, Skills, Plugins, Settings, About each clicked and screenshotted (`screenshots/section-*.png`) |
| 15 | Palette (Ctrl/?K) + keyboard Tab | PASS | palette lists 13 sections + both tasks + actions; 15/15 Tab stops focusable (`screenshots/palette-open.png`, `logs/playwright.log`) |
| 16 | Mobile 390px | PASS | Dashboard renders at 390?844 (`screenshots/mobile-dashboard.png`) |
| 17 | New-task dialog open (not submitted) | PASS | dialog opens from Tasks with project selected; Escape closes; nothing submitted (`screenshots/newtask-dialog-open.png`) |
| 18 | Non-TTY `tui` one-shot (D4) | PASS (D4 fixed) | `timeout 15 ... tui --project disposable < /dev/null` exited 0 with 3 bounded replay lines (`logs/tui-nontty.out`) |
| 19 | Vault/skills/plugins/recipe/knowledge reads | PASS | `key list`, `skill list`, `plugin list` empty exit 0; `recipe list` shows bundled set; `knowledge search` empty exit 0 (`logs/cli-surface.log`) |
| 20 | Catalogue missing honesty | PASS (by design) | `provider list`/`model list` exit 1 naming the opt-in refresh / snapshot path. No catalogue refresh run, no paid call made (`logs/cli-surface.log`) |
| 21 | Clean stop | PASS | SIGTERM to the serve pid: process gone, port freed, `livedata.json` removed, subsequent `status` exits 4 "controller unreachable" (`logs/serve-auth.log` tail + ?Stop state) |
| 22 | Free-model execution (launch a task to a model) | SKIP | Deliberately not launched - would spend quota. Task states reached `ready` on their own; no model run attempted, no paid route touched |

Console/page errors during the browser pass: **none** (`CONSOLE []`,
`PAGEERRORS []`). The only failed requests were four
`GET /v1/events net::ERR_ABORTED` - normal SSE teardown on navigation,
same observation as the prior app-E2E.

## Defect re-checks (D1/D2/D4) in the current tree and binary

Prior app-E2E (`docs/research/evidence/app-e2e-2026-12-13/REPORT.md`, base
`9603c6e`) filed D1/D2/D4 as OpenSpec drafts. All three fixes are in the
current tree and were re-verified against the **installed** binary at
`f9afcdf`:

- **D1 - Tasks-with-no-project raw 400: FIXED.** Fix `cf671e1`:
  `loadTasks('')` short-circuits to `[]` (`packages/web/src/tasks-model.ts:115`),
  `useTasks` comments it (`packages/web/src/main.tsx:135-138`), and the view
  renders `tasksEmptyCopy('')` guidance (`main.tsx:1188-1202`). Verified in
  browser (row 12): guidance, no 400, no failed requests. The API still
  correctly returns 400 `project query parameter is required` for a bare
  `GET /v1/tasks` - that is correct API behaviour now shielded by the UI.
  (Archived change: `2026-12-13-app-e2e-tasks-no-project-empty-state`.)
- **D2 - About/licences unusable in SEA: FIXED.** Fix `d551b87` embeds
  `THIRD-PARTY-NOTICES.md` as the `THIRD-PARTY-NOTICES.md` SEA asset
  (`scripts/sea.ts:42,138`; runtime probe `packages/devweft/src/cli/notices-sea.ts`).
  Verified three ways in the installed binary: CLI 54 lines/JSON objects
  (row 4), API 200 with 54 entries (row 13), web table renders (row 13).
  Independent retest evidence: `docs/research/evidence/sea-notices-retest-2026-12-13/REPORT.md`.
  (Archived change: `2026-12-13-app-e2e-sea-licences-notices-embed`.)
- **D4 - Non-TTY `tui` never exits: FIXED.** Fix `fbac2a0`: non-TTY stdout
  takes the bounded stored-event replay and exits 0
  (`packages/devweft/src/cli/tui.ts:538`; help text now says so).
  Verified (row 18): exit 0 well inside the 15 s timeout, 3 lines.
  (Archived change: `2026-12-13-app-e2e-tui-non-tty-oneshot`.)

## ?1 note - task-id shape (first attempt, worker error, recorded honestly)

The first `task plan` in this run was invoked positionally
(`task plan --project disposable "R-L01 installed-e2e refresh task"`),
which the CLI accepts as `--id` (`index.ts:854`: `id = --id ?? positionals[0]`).
That created a draft task whose **id is the whole spaced string**
(`id: "R-L01 installed-e2e refresh task"`, `title: null`). It appears in
`tasks` lists and in the web UI, but `GET /v1/tasks/<enc(id)>` returns
404 and `task status <that string>` reports "not found" (exit 1) -
`logs/api-probes.log`, `logs/cli-surface.log`. The documented form
`--project <id> --id <id> [--title ...]` works correctly (row 10,
`logs/task-create2.log`).

Assessment: this is a **worker invocation error against the documented
interface**, not a product defect under the spec (the usage line requires
`--id`; "no silent ids" per `index.ts:862`). Two residual observations for
the architect, neither filed as a defect here:

1. The API accepts any non-empty string as a task id (`serve.ts:3190` only
   rejects empty `projectId`/`id`), so a spaced id can be created that the
   single-task GET route then cannot resolve. If ids are meant to be
   URL-safe slugs, a charset/length guard at creation would close this.
2. `task status` with `--project` is still usage error exit 2
   ("Unknown option '--project'", `index.ts:911` `parseSub(rest, [])`) -
   **D3 (minor papercut) reproduced unchanged**; positional form works.
   No separate draft was opened for D3 in the prior app-E2E either; noted
   here for a future CLI-consistency change.

## Other observations (not defects)

- The `rl01-refresh` task moved `draft -> ready` between the create call
  and the later `GET` with no command from this worker (queue
  reconciliation). Its sibling spaced-id task stayed `draft`. Recorded as
  observed behaviour; the non-TTY `tui` replay corroborates both states.
- `learn explanation --project disposable` without `--task` exits 2 with
  usage - by design (`--task <id> is required`), not a failure.
- Serve banner honestly reports browser checks unavailable in the SEA
  (optional Playwright externalises; supported source/npm mode named) -
  known gap from R-K01, unchanged.
- The npm-prefix entry point in the prefix remains unusable
  (`ERR_UNSUPPORTED_NODE_MODULES_TYPE_STRIPPING` under `node_modules`) -
  known R-K01 gap ?4.1, unchanged; the SEA binary is the working install.
  Not re-executed here (would only re-confirm the recorded failure).

## Stop state

The verification `serve` (pid from `livedata.json`, port 35039) was
stopped with SIGTERM after the checks: port freed, `livedata.json`
removed, store checkpointed. The D1 scratch serve (port 35139, fresh home
under `/tmp/opencode/r-l01-installed-e2e/home-noproject`) exited 0 on
SIGTERM. The install at `~/.local/opt/devweft-review` is left intact and
**not running**; binary SHA-256 unchanged. To review interactively:

```sh
export DEVWEFT_HOME=~/.local/opt/devweft-review/devweft-home
~/.local/opt/devweft-review/bin/devweft serve &   # loopback, ephemeral port in data/livedata.json
~/.local/opt/devweft-review/bin/devweft ui        # fresh one-time web UI URL
~/.local/opt/devweft-review/bin/devweft tui --project disposable
```

## Artifacts

- `REPORT.md` - this file.
- `screenshots/` - 22 PNGs (landing, all 13 sections, About detail, Tasks
  first/with-project, New-task dialog, palette, mobile, D1 no-project pair).
- `traces/trace.zip` - Playwright trace of the main pass
  (`npx playwright show-trace traces/trace.zip`).
- `logs/` - `cli-basic.log`, `serve.log`, `serve-auth.log`, `project-task.log`,
  `task-create2.log`, `cli-surface.log`, `api-probes.log`, `api-probes2.log`,
  `playwright.log`, `playwright-d1.log`, `tui-nontty.out/.err`, `about-api.json`.
- `results.json`, `results-d1.json` - structured harness results (tokens
  redacted; no cookies committed).
- `playwright-rl01.mjs`, `playwright-d1.mjs` - harnesses (scratch copies
  under `/tmp/opencode/r-l01-installed-e2e/` were the execution copies).

## Reproduce (summary)

```sh
export DEVWEFT_HOME=~/.local/opt/devweft-review/devweft-home
~/.local/opt/devweft-review/bin/devweft version --json
~/.local/opt/devweft-review/bin/devweft doctor --json
~/.local/opt/devweft-review/bin/devweft about --licences | wc -l   # 54
~/.local/opt/devweft-review/bin/devweft serve &                    # loopback, ephemeral port
~/.local/opt/devweft-review/bin/devweft ui                         # fresh one-time URL
~/.nvm/versions/node/v24.21.0/bin/node playwright-rl01.mjs
~/.nvm/versions/node/v24.21.0/bin/node playwright-d1.mjs           # D1 fresh-home pass
```

Skills applied: see the finish report.
