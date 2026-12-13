# R-K12 acceptance run on the installed build (2026-12-14)

QA evidence only; no product code changed. Left uncommitted.

## Environment
- Binary: `~/.local/opt/devweft-review/bin/devweft` (build of commit 79ff009). `sha256sum -c SHA256SUMS` -> `devweft: OK`. Version: devweft 0.1.0 (api 1.0.0).
- Own controller: `DEVWEFT_HOME=<scratch home> devweft serve` (PID 3059805, 127.0.0.1:43875, sandbox L1), stopped by PID at the end. Owner's controller (PID 3050699) and the 4173 preview were never touched.
- Disposable project: scratch git repo (README.md + tiny package.json, one commit), registered as `demo`.
- Playwright headless Chromium (repo node_modules), viewports 1440x900 and 390x844; PTY via Python `pty` reusing `Screen` from the established `pty_harness.py`, TERM=xterm-256color, 150x42 and 100x30, plus NO_COLOR=1 runs.
- No agent was started; no traces/HAR saved; one-time `devweft ui` links used in memory only; network was loopback only.

## Commands (tokens elided)
```
devweft serve                                   # own scratch DEVWEFT_HOME, backgrounded
devweft project add demo <scratch>/proj
devweft task plan --project demo --id t1 --title "Add a greeting" --objective "Add a greeting to the README" --acceptance "README greets the user"
devweft task plan --project demo --id t2 --title "Package scripts" ...   # t3 "Docs pass" likewise
devweft status --project demo                   # project demo: 3 task(s)  draft: 3
devweft ui                                      # -> http://127.0.0.1:43875/ui?t=<elided>   (one per browser run)
devweft tui                                     # under PTY
```
`devweft task plan` accepted `--title`; CLI lists tasks as `draft`, UI/TUI show them as `ready` (see findings).

## Results
| # | Result | Evidence |
|---|---|---|
| W1 | PASS | Fresh `devweft ui` link lands on "Development overview", token stripped from URL; `reload()` stays signed in. |
| W2 | PASS | Eyebrow "CONTROL CENTER / OVERVIEW · ALL PROJECTS"; tiles Verified 0 / Running 0 / Ready for review 0 / Blocked 0 (zeros are the true counts, no agent ran); flow Plan 3, Implement 0, Review 0, Verified 0 = CLI `draft: 3`; "WORKSTREAM · DEMO" lists t2, t3, t1; inspectors Needs attention, Current architect, Provider health present. |
| W3 | PASS | All 15 sections open with no error state (dark and light runs). Keyboard from page start: Tab order skip link > project > Search > theme > Overview..Skills (sidebar); Enter on sidebar "Tasks" opened Tasks. Ctrl+K opens dialog with focused input; Escape closes. |
| W4 | PASS | demo + Active marker, path, branch main, "3 (3 ready)", Registered "1 min ago", "Selected". |
| W5 | PASS | Columns ID/TITLE/STATE/OWNER/ATTEMPT/UPDATED; all rows 37 px (one line) at 1440; search "t2" leaves only t2; sheet shows "Add a greeting"/t1, TASK CONTRACT (objective + acceptance), DIFF "No changes on the task branch yet." |
| W6 | PASS | Architect, Running workers, "Recent stalls, crashes and escalations" render with empty-state text; no errors. |
| W7 | PASS | Bottom bar (Overview, Tasks, Logs, Approvals, Skills, More); More sheet reaches Projects and Agents; scrollWidth 390 = clientWidth on Overview, Projects, Agents, Tasks, Logs, Approvals, Skills. |
| W8 | PASS | localStorage `devweft-theme=light` renders light (bg rgb(245,247,252)); toggle switches to dark (rgb(9,14,28)) and stores `dark`. Default (no key) is dark. |
| T1 | PASS (note) | Starts at 150x42 and 100x30; header "0 running / 0 review / 0 done / 0 failed ... all projects ● connected"; tasks one line each (selected row adds an "attempt" sub-line); `?` opens help; `q` exits with code 0 in all four runs. |
| T2 | PASS (note) | Detail column: "next action 3 tasks ready to start" for ready tasks, consistent with states; text is project-level, not per task. |
| T3 | PASS | NO_COLOR=1: 0 colour SGR (38/48 and 30-37/40-47/90-97/100-107); only attribute SGR remain. Control run without NO_COLOR has 3339 colour SGR (150x42), so the check is meaningful. |

## Findings
1. Low: state vocabulary mismatch. CLI `task list` says `draft`; UI and TUI say `ready` (TUI log: "draft -> ready (scheduler) draft-complete"). Repro: plan a task, compare `devweft task list` with the Tasks page. Status guide in the UI lists "Unknown / draft" but not "ready".
2. Low: eyebrow inconsistency. Overview, Projects and Agents have "AREA / PAGE" eyebrows; Tasks, Approvals, Providers, Roles, Vault, Recipes, Skills, Plugins, Logs, Setup, Settings, About show no eyebrow in the body text (regex on page text; confirmed visually for Tasks).
3. Low: command palette lists 12 sections (Overview..Skills) without Plugins, Settings, About (visible list; may be capped or scrollable, not checked).
4. Low: task sheet timeline repeats state ("ready / ready", "Planned / t1"); evidence rows run text together ("scheduler1 min ago").
5. Low: TUI "next action" is project-level ("3 tasks ready to start") even when one task is selected; with the selected task detail it could be per task.
6. Info: on phone 390 the inspector panels (Needs attention, Architect, Provider health) render above the stat tiles, and the "Connected" badge is not visible in the header (behind the "..." menu).
7. Info: TUI header at 100 columns drops the "failed" count (shown at 150). The detail pane shows the scratch checkout path (expected).
8. Known, not re-tested: j/k selection movement (see earlier tui-pty evidence).

## Not covered
Any state beyond `ready` (running, review, failed, done, approvals, merge, real diffs, incidents, provider health with data, architect lease), because no agent was started; Providers/Roles/Vault/Recipes/Skills/Plugins/Logs/Setup/Settings/About were checked only for "opens without an error state", not content; phone light theme; phone overflow on Roles/Setup; TUI palette, filter, theme cycling, approve/integrate flows; remote mode; keyboard on phone; screen-reader checks. TUI frames come from a minimal VT interpreter (derived text, not a real terminal render). Screenshots were each viewed and contain no tokens, emails, keys or /home paths (paths shown are under /tmp scratch only); grep of this folder for token patterns and the home path found nothing.
