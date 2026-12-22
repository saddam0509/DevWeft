# DevWeft acceptance scenario catalogue

Owner mandate 2026-12-22: install DevWeft on the owner's Ubuntu machine and prove it in real-life use — providers, new and existing projects, tasks, parallel workers, continuous development, architect failover, continuation after quota reset, and every failure path we can think of. Traces to MASTER-PROGRAMME MM-17/MM-18, [EXECUTION.md](../architecture/EXECUTION.md) §"Minimum end-to-end acceptance scenarios" (E1–E10), [PARALLEL-WORKERS.md](../operations/PARALLEL-WORKERS.md).

Results are recorded in [RESULTS.md](RESULTS.md), never here. A scenario passes only on the **installed** product (not the source tree), with evidence (command transcript, screenshot, store/event excerpt, commit id). A passing unit test is supporting evidence, not a pass.

**Run by:** `W` = a worker automates it as a repeatable E2E test or script (stand-in agent, loopback); `A` = the architect runs it live on the installed product; `O` = needs the owner (credentials, paid service, GitHub settings, physical action). **Pri:** P0 release blocker · P1 must pass before website captures · P2 should pass.

Conventions: `$H` = disposable `--home` for destructive cases; the real install uses the default data root. Free routes only (OmniRoute free models, subscription CLIs within their own limits); never deliberately exhaust a subscription — quota is simulated with the stand-in agent's limit lines unless a real stop happens naturally.

## A. Installation and lifecycle

| Id | Scenario | Pass criterion | Run | Pri |
|---|---|---|---|---|
| A01 | Fresh user-local install from a release build (SEA) into `~/.local/opt/devweft`, `~/.local/bin/devweft` on PATH | `devweft version` = built commit; `devweft doctor` green or honestly explained; nothing written outside `~/.local`, config and data roots | A | P0 |
| A02 | Upgrade over the existing 2026-12-13 review install that holds data | pre-migration snapshot created; data intact; `store check` clean; old binary kept for rollback | A | P0 |
| A03 | Rollback to the previous binary after upgrade | previous version starts on the snapshot without data loss (`backup recover`) | A | P1 |
| A04 | `devweft start`: reuses a running controller, prints a fresh Web UI URL, opens the browser unless `--no-open` | second `start` spawns no second controller; URL works | A | P0 |
| A05 | `devweft start --tui` / `devweft tui` in a real terminal at 80×24, 120×40, 200×60 | first frame < 2 s, no redraw storm, idle CPU < 2 %, quits cleanly | A+W | P0 |
| A06 | Non-TTY use (`devweft tui \| cat`, `--json` everywhere) | bounded plain output, exit 0, valid JSON lines | W | P1 |
| A07 | `doctor --bundle` support bundle | contains no key material | A | P1 |
| A08 | Uninstall (binary + symlink; data kept or removed on request) | documented commands work; nothing left running | A | P2 |
| A09 | Offline install and use | core commands work; catalogue refresh refused honestly | A | P2 |
| A10 | Two isolated instances via `--home` | no port clash (livedata.json), no cross-data leakage | W | P2 |
| A11 | Controller outlives terminal close and stops cleanly | no orphan `serve` after stop | A | P1 |

## B. Providers, accounts and keys

| Id | Scenario | Pass criterion | Run | Pri |
|---|---|---|---|---|
| B01 | `setup detect` finds local agents (opencode, claude, codex, grok) and the OmniRoute gateway | each found tool listed with version; absent ones (gemini) shown absent, not errored | A | P0 |
| B02 | `providers add` OmniRoute (OpenAI-compatible, loopback) + `providers test` | one-call connection test passes; models listed | A | P0 |
| B03 | `agents add` opencode (free route) and a subscription CLI | listed, enabled, usable by a task | A | P0 |
| B04 | Key vault `key add/verify/rotate/remove` with a dummy key | stored in the OS vault, never printed or logged | A | P1 |
| B05 | Wrong key / unreachable provider | actionable failure; no crash; scheduler skips it | W | P0 |
| B06 | Free-only policy: task cannot route to a paid model | refusal with reason; zero paid calls in events | W | P0 |
| B07 | Catalogue refresh is opt-in | refused without opt-in; updates with it | W | P2 |
| B08 | `quota` shows a provider stop and its reset time | account paused-until; clears after reset | A+W | P0 |
| B09 | Disable a provider mid-run | running attempt checkpoints or finishes; no new launches on it | W | P1 |
| B10 | Overlay for an unlisted model | listed as reviewed overlay; refused without evidence | W | P2 |

## C. Projects

| Id | Scenario | Pass criterion | Run | Pri |
|---|---|---|---|---|
| C01 | New project from scratch: `project add alpha <path> --create` | repo with initial commit; visible in CLI, Web, TUI | A | P0 |
| C02 | Existing real project with history (a copy of a real owner repo, not DevWeft) | registered without touching the working tree or main | A | P0 |
| C03 | Existing project with a dirty working tree | warned; tasks never stash or overwrite the owner's changes | W | P0 |
| C04 | Existing project without OpenSpec → `onboard analyse/import/manual/skip/defer` | each path completes; analyse never writes without approval | A | P1 |
| C05 | Non-git folder, path with spaces/unicode, read-only path | clear refusal or works; never partial state | W | P1 |
| C06 | `project remove` | gone from DevWeft; repository on disk untouched | W | P1 |
| C07 | Two projects at once under a shared provider quota | both progress; caps respected; no data or branch leakage | A+W | P0 |
| C08 | Large repo (≥ 10 k files) | views stay responsive (perf gate) | A | P2 |

## D. Tasks and specs

| Id | Scenario | Pass criterion | Run | Pri |
|---|---|---|---|---|
| D01 | `task plan` from a bundled and an own template | task holds objective, acceptance, skills, scope | W | P0 |
| D02 | Dependencies: B depends on A | B unclaimable until A done; auto-unblocks | W | P0 |
| D03 | hold / release-hold / pause / resume / cancel / retry / edit / delete | legal transitions work, illegal refused, events recorded | W | P0 |
| D04 | `request-changes` → rework → `approve-merge` | merge only after approval; requested changes reach the worker | A+W | P0 |
| D05 | `spec sync` / `spec link` with an OpenSpec change | checkboxes track task state | W | P1 |
| D06 | Ideation → spec → tasks sync | created tasks linked; re-sync updates, never duplicates | W | P1 |
| D07 | Task whose acceptance check fails | stays in review/failed with evidence; never done | W | P0 |
| D08 | Same action from CLI, Web and TUI | identical state, counts, labels | A+W | P1 |

## E. Workers and parallelism

| Id | Scenario | Pass criterion | Run | Pri |
|---|---|---|---|---|
| E01 | Two workers in parallel on disjoint scopes (E1) | overlapping run times; both commit on their own branches | W+A | P0 |
| E02 | Overlapping file scopes | second waits (scope guard); no merge conflict | W | P0 |
| E03 | More ready tasks than `device` recommends | launches capped; rest queued; resumes as slots free | W | P0 |
| E04 | Worker asks a question (`needs-input`) | one event; the answer reaches it; it continues | W | P0 |
| E05 | Worker stalls past `stallMinutes` | stopped after checkpoint; checkout kept; re-queued | W | P0 |
| E06 | Worker crashes mid-task (E3) | another worker resumes from persisted state; no lost or duplicate writes | W | P0 |
| E07 | Worker loops | detected and stopped; bounded retries then escalation | W | P1 |
| E08 | Free-only single model, sequential (E4) | full cycle with one free model, zero paid calls | A | P0 |
| E09 | Low memory / high load | new launches deferred; nothing killed mid-write | W | P1 |
| E10 | Real agent (opencode free route) on a real small task (E10) | useful commit that passes the task's own check | A | P0 |

## F. Architect, leadership, failover and quota continuation

| Id | Scenario | Pass criterion | Run | Pri |
|---|---|---|---|---|
| F01 | `leader show/set/auto`, `architect status --weight` | right leader and model step per weight | W | P0 |
| F02 | Architect provider stop → deputy takes leadership (E2) | one `provider-stop-detected`; leadership moves; epoch increments | W+A | P0 |
| F03 | Disguised limit line (purchase/upgrade offer) | classified provider-stop, never a question; no purchase | W | P0 |
| F04 | All architects unavailable | ready tasks still finish and queue for review; status explains | W | P0 |
| F05 | Reset time reached → primary resumes (continuation) | pause auto-clears at reset; primary regains leadership at a safe checkpoint; no probe before reset | W+A | P0 |
| F06 | Unknown reset time | bounded probes only | W | P1 |
| F07 | Worker provider stop mid-task | checkpoint; moves to another eligible provider or waits; work kept | W | P0 |
| F08 | Split-brain race | exactly one leader after concurrent set/failover | W | P0 |
| F09 | No paid fallback | with all free routes stopped, tasks wait; zero paid calls | W | P0 |
| F10 | Dev-infra drill: watchdog failover Claude → Codex → Grok and handback (ADR-040) | lease moves on simulated quota; handback at safe checkpoint | A | P1 |

## G. Continuous development

| Id | Scenario | Pass criterion | Run | Pri |
|---|---|---|---|---|
| G01 | ≥ 6 tasks with dependencies drain without nudges | all reach review/done; no idle gap with ready work | W+A | P0 |
| G02 | Blocked task blocks only dependants | independent tasks keep running | W | P0 |
| G03 | Controller restart mid-run (E9) | leases, checkpoints, pending work reconciled; no double dispatch | W | P0 |
| G04 | Reboot / tmux loss | after `devweft start` work resumes from the store | A | P1 |
| G05 | Long run (≥ 2 h) with natural provider pauses | progress continues; events bounded; memory stable | A | P1 |
| G06 | Empty queue | honest idle status; no busy loop | W | P2 |

## H. Git safety

| Id | Scenario | Pass criterion | Run | Pri |
|---|---|---|---|---|
| H01 | Target branch unchanged until approval (E8) | main SHA identical before approval; task branches recoverable | W+A | P0 |
| H02 | Merge conflict at approve-merge | refused with explanation; nothing half-merged | W | P0 |
| H03 | No force push / history rewrite / deletion of unmerged branches | audited in events and reflog | W | P0 |
| H04 | Remote connect / push / open-pr to GitHub | works with owner credentials; off by default | O | P2 |

## I. Interfaces

| Id | Scenario | Pass criterion | Run | Pri |
|---|---|---|---|---|
| I01 | Every Web UI section on real data | no console errors; Playwright journey green | W+A | P0 |
| I02 | Live updates in Web and TUI while workers run | changes appear within seconds without reload | A | P0 |
| I03 | Keyboard-only / WCAG 2.2 AA (Web); NO_COLOR and 80×24 (TUI) | axe clean on key pages; TUI readable | W | P1 |
| I04 | Remote access off by default; pair and revoke | loopback only by default; revoked token refused | W | P1 |

## J. Security and trust

| Id | Scenario | Pass criterion | Run | Pri |
|---|---|---|---|---|
| J01 | New skill scanned, pinned, approved or quarantined (E6) | unsafe skill never activates | W | P0 |
| J02 | Plugin / pack trust prompts | untrusted pack cannot run code | W | P1 |
| J03 | Secrets never in logs, events, bundles, screenshots | secret scan over data root and evidence clean | W+A | P0 |
| J04 | Worker sandbox | worker cannot write outside its checkout | W | P0 |
| J05 | API bearer token, loopback only | unauthenticated request refused | W | P0 |

## K. Data and recovery

| Id | Scenario | Pass criterion | Run | Pri |
|---|---|---|---|---|
| K01 | `backup create/verify/restore` | restored store equal; controller runs on it | W+A | P0 |
| K02 | Corrupted store → `backup recover` | recovers from newest verified snapshot; loss window reported | W | P0 |
| K03 | `store export/import` to a second `--home` | identical data; conflicts handled as documented | W | P1 |
| K04 | `events prune` | only older events removed | W | P2 |
| K05 | Disk full during a write | store not corrupted; clear error | W | P2 |

## L. Learning

| Id | Scenario | Pass criterion | Run | Pri |
|---|---|---|---|---|
| L01 | `learn paths`; TUI Learn goal persists | goal saved and shown in Web and TUI | W+A | P1 |
| L02 | Flagship mission pack on first boot; a chapter verifies | mission available; progress recorded | A | P2 |

## M. Real-life journeys (the owner's day)

| Id | Journey | Pass criterion | Run | Pri |
|---|---|---|---|---|
| M01 | Install → detect → connect OmniRoute + opencode → new project → 3 tasks from a template → 2 parallel workers → review → approve-merge | merged work on main; all three interfaces agree | A | P0 |
| M02 | Existing real project: add, onboard (analyse), plan a bug-fix and a docs task, run, request changes once, approve | useful, correct commits; owner tree untouched until approval | A | P0 |
| M03 | Mid-journey architect provider stop → deputy → reset → primary returns | event trail shows stop, transfer, reset, handback; nothing lost | A+W | P0 |
| M04 | Controller killed during M01 → `devweft start` → resume | no duplicate commits; tasks finish | A | P0 |
| M05 | M01 and M02 simultaneously under one quota | both complete; no leakage | A | P1 |

## Execution order

1. W-scenarios become E2E tests/scripts in IMPL waves grouped by area, so file scopes do not collide.
2. A-scenarios: the architect installs the product (A01/A02) first, then runs B → C → M01 live, then M02–M05. Every failure becomes an IMPL task immediately.
3. Website captures only after M01–M04 pass, using real screenshots of the installed Web UI and real terminal recordings.
