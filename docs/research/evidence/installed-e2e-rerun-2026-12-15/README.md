# R-K21: installed E2E re-run of R-K20 findings (F1–F8) — 2026-12-15

Evidence task `6a621101` (no OpenSpec change, no code). Base `21b03d8` on
`docs/foundation` (includes R-N13–R-N15, R-N17, R-N18). Previous run:
`docs/research/evidence/installed-e2e-2026-12-15/README.md`.

Method: `npm run sea` on Node v26.15.0 (`sea: built devweft (156368384 bytes,
unsigned)`), binary installed deliberately under `/tmp/opencode/rk21-e2e/bin`
to re-test F1, `sha256sum -c` OK, scratch `DEVWEFT_HOME` under the same
scratch dir, disposable git repo (`b593f44 initial demo`, branch `main`),
loopback `serve` on an ephemeral port, free route only
(`omniroute/coding-free-fallback`). The owner's install at
`~/.local/opt/devweft-review` was never touched; its pre-existing `serve`
process (PID 263293) was left alone. Only processes started by this run were
stopped, by recorded PID (no `pkill`). Screenshots are 1440×900 dark via
Playwright, each < 300 KB. Paths below are scrubbed to `<scratch>`.

## Results (per finding)

| Finding | Verdict | Evidence |
|---|---|---|
| **F1** MCP binary under `/tmp` invisible in L1 | **PASS** | `t1` reached `awaiting-review` on **attempt 1**; worker log (`home/logs/tasks/t1/1.log`) contains zero `does not exist`; commit `d87b3d7 feat: add multiply function` on `task/t1-t1`; `npm test` 3/3 inside the sandbox |
| **F7** `npm` broken inside L1 | **PASS** | `t2` ran `npm test` inside L1 and reported `pass 1 / fail 0`; no `command not found` in `home/logs/tasks/t2/` |
| **F2** `trainsOnPrompts` file edit shadowed by DB row | **PASS** (both paths) | (a) With the DB row reset to `NULL` (unknown) and only the file stating `false`, restart + `roles preview` showed no `training-consent-missing` for any role, DB untouched by the restart read path; (b) `overlay add … --trains-on-prompts no` accepted and stored (`trains_on_prompts=0`). Code: reviewed file wins per field (`cli/candidates.ts` R-N13 join) |
| **F3** Integrate is a real merge into `ai/integration`; SHA shown; checked-out refusal | **PASS with one display gap** (below) | `t1` reviewed → integrated via Web UI Approvals. Source repo: `main` unchanged (`b593f44`), `ai/integration` = `a26e5d4 Merge task/t1-t1 into ai/integration (DevWeft integrate)` containing the `t1` commit `d87b3d7`. Event `integration-recorded` payload carries `mergeSha a26e5d4…52419`. Checkout `ai/integration` in the source repo, re-integrate (`t2`): refused — `integration unavailable: ai/integration is checked out in a worktree; switch that worktree to another branch before integrating; task t2 stays reviewed`; no merge created. Switched back to `main` |
| **F4** Leadership-history columns overlap at 1440px | **PASS** (no overlap) | `screenshots/f4-agents-workers-1440-dark.png`: holder vacant at capture (scratch) so history renders as empty-state text with no table; no colliding columns. (With a holder + history rows this run, the table was not re-rendered — see note) |
| **F5** Knowledge search returns nothing | **PASS** | Immediately after `project add`, `knowledge search --project demo zebraquokka` and `multiply` both returned `README.md doc` with highlighted snippets (word invented for this run, present only in the README) |
| **F6** Edit raced the scheduler | **PASS** | New task via Web UI → **Save as draft** → held ≥5 s in Draft (attempt 0, not leased) → **Edit task** → title changed to `F6 edited title sticks`, saved, still Draft with the new title → **Mark ready** → only then leased/ran (attempt 1). List row keeps the edited title |
| **F8** Leadership lease churn (`lease-expired` transfers) | **PASS** | `leader set` acquired token 1 at 22:14; `serve` left running 22:20:38 → 22:30:38 (>10 min): token still 1, events only `leadership.configured` + `leadership.acquired` — no `leadership.transferred`/`lease-expired` rows (renew-in-place, R-N13) |
| Persistence across restart | **PASS** | Killed own `serve` PID and re-served the same home: all 4 tasks, states, branches, leader config and knowledge index intact (`t1 integrated`, `t2 reviewed`, F6 tasks `awaiting-review`). Note: restart recorded a `leadership.vacant` (candidate momentarily `access-unverified/not-listed/spend-unknown` in the startup probe) then re-acquired token 2 — not a `lease-expired` transfer |
| TUI PTY capture; header separator (R-N18) | **PASS** | tmux PTY captures render Overview/Activity with live state (`transcripts/tui-tmux-*.txt`); header shows the separator: `DevWeft / Mission Control     ◐0 ◆2 ●2 ✖0 · demo · …` and `> Architect · epoch 1` in the tree. Non-TTY `tui` replay exits 0 (`transcripts/tui-plain.txt`) |

## New / residual findings

- **F3 display gap (minor): merge SHA not rendered in the Web UI.**
  The task's `screenshots/f3-web-t1-detail3.png` detail-panel EVIDENCE list
  shows `integration-recorded — cli · 8 mins ago` by kind only, and the
  Approvals banner reads `Local integration recorded for t1: integrated.`
  with no SHA. The SHA *is* recorded (`integration-recorded` event payload +
  TUI plain replay line `integration-recorded 33 {"mergeSha":"a26e5d4…"}`),
  and both render models already format it (`web project-detail-model.ts`
  short SHA; `tui/model.ts` `✓t1 integrated into ai/integration · a26e5d4 …`)
  — but neither surface was reached in this run's captures: the TUI Activity
  pane shows conversation transitions (`reviewed -> integrated`), and the
  Web detail EVIDENCE list does not expand payloads. Repro: integrate any
  reviewed task, open its Web UI detail → EVIDENCE; SHA absent. TUI:
  `integration-recorded` renders with the short SHA wherever
  `humanEventText` lines are shown (plain replay verified); the
  interactive Activity pane did not surface that line in captures.
  Verdict for F3 as specified ("merge SHA shown in Web UI and TUI"):
  **FAIL for Web UI visibility, PASS for TUI model/plain replay** — the
  underlying merge, event and refusal all pass.
- **F4 residual:** at capture time the scratch project had no holder, so the
  leadership-history *table* (the original overlap site) was empty-state
  text. No overlap exists in what rendered; re-capture with history rows
  present before declaring the table itself fixed.
- **Runbook gotchas (no product bug):** (1) `serve` writes `livedata.json`
  into the `DEVWEFT_HOME` data root of the *launching* process — launching a
  restart without the env var silently serves the default home (this run
  caught and stopped that stray by PID; owner install untouched and its
  default home had no `livedata.json` clobbered). (2) The one-time UI link
  in `ui-url.txt` is stale after first use/restart; mint a fresh one with
  `devweft ui` (stdout) instead of re-reading the file. (3) `roles preview`
  and most task commands discover the controller via `livedata.json`;
  `--host/--port` alone does not authenticate CLI calls.

## Cleanup

Own `serve` stopped by recorded PID from `livedata.json` (final instance
PID 1043166); tmux session `rk21tui` quit; the stray default-home `serve`
and the blocked `script` PTY wrapper started during this run were stopped
by PID. No `pkill` used. Scratch under `/tmp/opencode/rk21-e2e/` left in
place for the architect (not in the repo). No product code changed; only
this evidence folder was added. Ubuntu/Linux Tier 1 only — no
macOS/Windows claim.
