# IMPL-BROWSER-INTERACT — Playwright click/form evidence on installed app

**Task:** IMPL-BROWSER-INTERACT (Agent Manager `88617a1f`) · **Phase:** audit-gap / browser evidence (extends AUDIT-05)
**Date:** 2026-12-13 (run clock: 2026-12-12T20:41Z) · **Base:** `origin/docs/foundation` @ `3313248`
**Objective:** prove click/form driving against the *packaged* app (not a fixture):
bootstrap a session, navigate Setup/Tasks/Settings, fill fields, click CTAs,
capture desktop + mobile screenshots. **OA-17 is not marked passed by this task**
(this is scenario-7 prep evidence only). No publish, no credential changes,
no product code changed, no commit/push.

## Verdict

Click/form driving works end-to-end on the installed SEA app: the documented
`devweft ui` one-time bootstrap yields a session (`dw_session`), all three
target sections navigate by real button clicks, the Tasks search filter and
New-task dialog accept typed input with visible UI/host state change, Setup
*Rescan* fires `POST /v1/setup/discovery/refresh` and advances the scan stamp,
and Settings renders device/project/doctor correctly. **15/15 harness checks
passed, exit `0`, zero failed requests, zero console errors.** The probe task
was filled but deliberately *not* submitted (dialog cancelled); verified
afterwards via CLI that only the pre-existing `t1` draft exists.

This closes the AUDIT-05 honest limitation ("click/form behaviour was not
driven through the adapter") for the *hosted UI* path. It does not by itself
pass OA-17 scenario 7 (which concerns the in-product Playwright adapter
driving an external target through the Browser Manager) — that remains for
the architect to judge.

## Target (packaged app, pre-existing instance — untouched lifecycle)

| Item | Value |
|---|---|
| URL | `http://127.0.0.1:44851/` (loopback only) |
| Binary | `/tmp/devweft-sea-reinstall-sadi/bin/devweft` — `devweft 0.1.0`, 155,697,568 bytes, sha256 `05a2aa0e9a5e938e7954b4717d8813fd6dd1ad61b919242ec10a5e13a9c95a88` |
| Home | `DEVWEFT_HOME=/tmp/devweft-sea-reinstall-sadi/home` (scratch; project `demo`, draft task `t1`) |
| Serve pid | 381933 (`serve --host 127.0.0.1 --port 44851`) — **pre-existing; not started/stopped/signalled by this run** |
| Website `:4173` | 200 before, during, and after (never touched) |
| Unauthenticated | `GET /` → `401 {"error":{"code":"unauthenticated",…}}` (expected; asserted as check 1) |

Session was obtained the documented way: `DEVWEFT_HOME=… devweft ui` mints a
fresh one-time URL; navigating Playwright to it sets the HttpOnly `dw_session`
cookie and lands on `/`. The token value is never printed or committed
(host-only logging: `http://127.0.0.1:44851/ui?t=REDACTED`).

## What ran (checks)

Harness: [`run-browser-interact.mjs`](./run-browser-interact.mjs) (real
`playwright@1.65.2` package + Chromium `chromium-1255`, headless — `DISPLAY`
unset on this host, Wayland-only session, so headed mode was unavailable and
headless is recorded honestly; same constraint as `app-e2e-2026-12-13`).
Machine-readable output: [`run-summary.json`](./run-summary.json).

| # | Check | Result | Evidence |
|---|---|---|---|
| 1 | Unauthenticated baseline → 401 | PASS | `GET /` without session → 401 |
| 2 | Bootstrap → landing | PASS | title `DevWeft`, Dashboard counters, project `demo`, Connected (`01-desktop-landing.png`) |
| 3 | Navigate Setup (sidebar click) | PASS | Setup wizard, Detect step rendered (`02-desktop-setup.png`) |
| 4 | Setup renders agents/gateways/servers | PASS | OpenCode/Claude/Codex/Cursor detected; OmniRoute needs-key; Ollama reachable |
| 5 | Setup *Rescan* CTA click | PASS | `POST /v1/setup/discovery/refresh` observed; stamp `2026-12-12T20:40:23.044Z` → `20:40:46.070Z` (`03-desktop-setup-after-rescan.png`) |
| 6 | Navigate Tasks (sidebar click) | PASS | task table with `t1 — Add a greeting`, Draft, worker, attempt 0 (`04-desktop-tasks.png`) |
| 7 | Tasks search field fill (no-match) | PASS | filled `zzz-no-such-task-88617a1f` → `t1` row hidden (`05-desktop-tasks-search-nomatch.png`) |
| 8 | Tasks search clear restores row | PASS | clearing the field brings `t1` back |
| 9 | *New task* CTA click → dialog | PASS | template select + Title/Objective/Acceptance/Scope-in/Scope-out/Task-id fields (`06-desktop-newtask-dialog.png`) |
| 10 | Dialog Objective fill | PASS | `Browser-interact evidence probe (do not submit) 88617a1f` visible in field, focus ring shown (`07-desktop-newtask-dialog-filled.png`) |
| 11 | Dialog closed *without* submitting | PASS | Cancel/Escape → task list; CLI `task list --project demo` still shows only `t1 draft` |
| 12 | Navigate Settings (sidebar click) | PASS | DEVICE/PROJECT/DOCTOR, scratch-home paths, read-only note (`08-desktop-settings.png`) |
| 13 | Mobile 390px Tasks via bottom-bar click | PASS | card layout, `t1` details, bottom bar with Tasks active (`09-mobile-tasks.png`) |
| 14 | Network hygiene | PASS | 0 failed requests (≥400), 0 page errors, 0 console errors across the whole run |
| 15 | Session cookie present | PASS | `dw_session` set by bootstrap (name only recorded; value never logged) |

Method notes (honest): navigation used *visible* exact-name buttons
(`getByRole('button', {name})` filtered visible) — on mobile the sidebar
button is hidden behind the bottom bar, and an early attempt that clicked the
hidden sidebar button silently stayed on Settings; that attempt was discarded
and the run repeated cleanly. Likewise the first Rescan assertion (fixed
sleep) raced the refresh; a separate probe confirmed the refresh request +
stamp advance, and the final harness asserts on the request and stamp
directly. Only the final clean run's artifacts are committed here.

## Commands (exact, reproducible in this worktree)

```bash
# 1) reset + claim (done at session start; task 88617a1f)
git fetch origin --prune
git reset --hard origin/docs/foundation        # HEAD 3313248

# 2) graphify before exploring
graphify query "browser playwright serve ui admission"

# 3) point at an already-installed playwright 1.65.2 (no install performed)
ln -sfn /home/sadi/Projects/DevWeft-worktrees/website-qa-defects/node_modules node_modules

# 4) the evidence run (Node v24.21.0; takes the live :44851 instance as-is)
~/.nvm/versions/node/v24.21.0/bin/node \
  docs/research/evidence/browser-interact-2026-12-13/run-browser-interact.mjs
# → 15/15 checks passed; failedRequests=[]; consoleErrors=[] ; EXIT=0

# 5) prove the probe was never submitted + neighbours undisturbed
DEVWEFT_HOME=/tmp/devweft-sea-reinstall-sadi/home \
  /tmp/devweft-sea-reinstall-sadi/bin/devweft task list --project demo
# → t1  draft  task/t1-t1  attempt 0        (no probe task)
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:4173/   # → 200
```

## Evidence artifacts

All PNGs are real full-page renders (`file`-verified; desktop 1280px wide,
mobile 390×844). Hashes are also recorded machine-readably in
[`run-summary.json`](./run-summary.json).

| File | Bytes | sha256 |
|---|---|---|
| `screenshots/01-desktop-landing.png` | 189417 | `9df73d35d56f3f817330805dddda3ebc601651f97bc017d3341a4613704f17d8` |
| `screenshots/02-desktop-setup.png` | 381452 | `2e6971771c88fe462c2b4297c424d2312c73e65554b0f391da54c1478a3ebdfe` |
| `screenshots/03-desktop-setup-after-rescan.png` | 388707 | `3b919c4fe05b755f800c06939b98e5c7de61a8a93048e93c4418525c30eb1fce` |
| `screenshots/04-desktop-tasks.png` | 142223 | `fcc8361ac6c72e8a0456f882f658317394ef672b215e8e3d86f833624508123d` |
| `screenshots/05-desktop-tasks-search-nomatch.png` | 134015 | `91e7f339da7bdcd2b9a00b658321b696017e8ef0c75d70bedbb730a1c395ca90` |
| `screenshots/06-desktop-newtask-dialog.png` | 111749 | `31fcad9d888dccf48d01d4b210730db7847ccc61318d30580983de81e3a5568f` |
| `screenshots/07-desktop-newtask-dialog-filled.png` | 118645 | `5b543b1ff5b03d26e6789a7710ed0edc825a39d55e9740a874b018a4c4cd682d` |
| `screenshots/08-desktop-settings.png` | 169446 | `afd01cd6ba4fe61214845aeed3762b47682e93d7396b0e986c694a31c64c6739` |
| `screenshots/09-mobile-tasks.png` | 68802 | `d20408eab2311013fc09a05aa54088aea5111a3e1ffa53456d3b0d9d3a3d98d7` |

## Environment

- Node `v24.21.0` (`~/.nvm/versions/node/v24.21.0/bin/node`).
- Playwright `1.65.2` (the version pinned as `optionalDependencies` in
  `packages/devweft/package.json`), Chromium "Google Chrome for Testing"
  from the existing `~/.cache/ms-playwright` install (`chromium-1255`).
  **Nothing was installed** — the harness only symlinked an existing
  `node_modules` tree for the run (symlink removed afterwards; not part of
  the deliverable). Headless (`--no-sandbox`); headed unavailable (no
  `DISPLAY`), recorded honestly.
- Network: loopback only (`127.0.0.1:44851`). No provider credentials read
  or changed; Setup *Rescan* only re-runs local loopback detection.
  The `:4173` website preview and the pre-existing `:44851` serve process
  were never signalled.

## Honest limitations

- Driven interactions are read-mostly by design: search filtering, dialog
  fill-then-cancel, and a detection refresh. No task was created, no config
  saved, no role/skill/provider state mutated — proving those writes is
  deliberately left to a task that owns the consequences.
- This exercises the *hosted UI* from an external Playwright driver. The
  in-product Browser Manager adapter (page-driving external sites) remains
  covered by `browser-real-run-2026-12-13`; neither run alone passes OA-17.
- One mobile-layout observation (not a failure): on the 390px Settings view
  the fixed bottom bar overlays the scrolling content mid-page in full-page
  captures. Tasks mobile view is clean. Flagged for the architect; no
  OpenSpec change opened from this evidence-only task.

## Files (all under this directory; no product code touched)

- `REPORT.md` (this file), `run-browser-interact.mjs`, `run-summary.json`,
  `screenshots/` (9 PNGs).
- `git status` after the run: only
  `docs/research/evidence/browser-interact-2026-12-13/` untracked (plus the
  temporary `node_modules` symlink, removed). No commit/push (per task).
