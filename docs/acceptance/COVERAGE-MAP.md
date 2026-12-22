# DevWeft acceptance scenario coverage map

> Architect review 2026-12-22: 85 citations checked mechanically against file:line; one non-existent test (`architect.test.ts:121`, cited for F02/F05/M03) removed; F02/F05 rest on `serve-dispatch.test.ts:181` alone. Names shortened with "..." are abbreviations of real tests.

Generated from `docs/acceptance/SCENARIO-CATALOGUE.md`. Every scenario whose Run column
contains `W` (worker-automated as a repeatable E2E test or script) or `A+W` /
`W+A` is mapped below, exactly once, to existing automated tests (file:line +
test name). Each "covered" claim cites a real assertion verified by opening the
test lines. Table rows are grouped by catalogue area. `Proposed IMPL waves`
follows, grouping gaps into non-overlapping file-scope tasks.

Conventions: `C` = covered (real assertion verified), `P` = partial (some
assertions verified, scenario not fully asserted), `N` = none (no test found).

## Coverage table

| Id | Class | Tests (file:line "name") | Gap (what an E2E must still assert) |

### A. Installation and lifecycle

| A05 | P | `packages/devweft/src/tui/app.test.ts:551` "every layout fits its terminal (scenario: Frame fits the terminal at every size)"; `packages/devweft/src/tui/model.test.ts:702` "MISSION CONTROL §08 widths (R-I01): 160 wide / 120–159 medium / 100–119 standard / <100 narrow (D2), exact fit at each PTY size" | No test runs the real `devweft start --tui` / `devweft tui` CLI in a PTY at 80×24, 120×40, 200×60; first frame < 2 s, no redraw storm, idle CPU < 2 %, clean quit are not asserted end-to-end |
| A06 | P | `packages/devweft/src/tui/learn-mission.test.ts:278` "non-TTY plain lines render enrolled states, unwired notes and catalogue verbatim"; `packages/devweft/src/tui/learn-mission.test.ts:284` "non-TTY plain lines (enrolled snapshot)"; `packages/devweft/src/tui/learn-mission.test.ts:301` "non-TTY plain lines (unwired and unavailable)" | No test runs `devweft tui | cat` or `devweft tui --json` and asserts bounded plain output, exit 0, valid JSON lines |
| A10 | N | — | No test launches two isolated instances via `--home`, asserts no port clash (livedata.json) and no cross-data leakage |

### B. Providers, accounts and keys

| B05 | C | `packages/devweft/src/cli/providers.test.ts:104` "providers test 401 keeps the rejected-key message and adds the key hint"; `packages/devweft/src/cli/providers.test.ts:123` "providers test without a controller reports unreachable (exit 4)" | — |
| B06 | C | `packages/devweft/src/cli/candidates.test.ts:348` "Reviewed file entry without cost stays unknown under free-only (fail-closed)" | — |
| B07 | C | `packages/devweft/src/cli/catalogue.test.ts:151` "catalogue refresh without opt-in is refused before any controller call (scenario: No refresh by default)" | — |
| B08 | C | `packages/devweft/src/cli/limit-fallback-e2e.test.ts:46` "a provider limit line in worker output pauses that provider account until the reset (stand-in agent)" | — |
| B09 | P | `packages/devweft/src/cli/candidates-registry.test.ts:56` "disabled provider candidate carries provider-disabled; event recorded once (scenario: Otherwise-eligible model on a disabled provider is withheld)"; `packages/devweft/src/cli/providers.test.ts:177` "providers enable/disable post once; refusal prints the server detail" | No test disables a provider mid-run and asserts a running attempt checkpoints or finishes and no new launches occur on it |
| B10 | P | `packages/devweft/src/cli/overlay.test.ts:95` "overlay add without --yes asks and refuses when declined (exit 2, no dial)"; `packages/devweft/src/cli/candidates.test.ts:340` "Without reviewed file evidence the runbook runner stays ineligible" | No test adds an overlay for an unlisted model and asserts it is listed as reviewed overlay and refused without evidence |

### C. Projects

| C03 | N | — | No test warns on a dirty working tree and asserts tasks never stash or overwrite the owner's changes |
| C05 | C | `packages/devweft/src/cli/project.test.ts:123` "project add refuses a non-git path (scenario: Invalid project refused)" | — |
| C06 | C | `packages/devweft/src/cli/project.test.ts:190` "project remove refuses while a non-terminal task exists (scenario: Remove refuses non-terminal tasks)"; `packages/devweft/src/cli/project.test.ts:208` "project remove succeeds with no live tasks and unauthenticated writes are refused" | — |
| C07 | N | — | No test runs two projects at once under a shared provider quota and asserts both progress, caps respected, no data or branch leakage |

### D. Tasks and specs

| D01 | C | `packages/devweft/src/cli/cli.test.ts:286` "happy paths against a live serve: status, tasks, task plan/status/review/resume/checkout, ui" (line 349–357: `task plan --template feature`) | — |
| D02 | N | — | No test asserts B depends on A: B unclaimable until A done, auto-unblocks |
| D03 | P | `packages/devweft/src/cli/cli.test.ts:286` "happy paths against a live serve..." (line 308: `task plan -> list -> status`); `packages/devweft/src/cli/cli.test.ts:396` "bad token exits 3 and performs no mutation; review/resume go through the controller" (resume); `packages/devweft/src/cli/supervise.test.ts:53` "human rendering lists running attempts and recent stalls/crashes/escalations" | No test asserts hold / release-hold / pause / cancel / retry / edit / delete legal transitions, illegal refused, events recorded |
| D04 | P | `packages/devweft/src/cli/cli.test.ts:425`–`427` review on a draft is an illegal transition; `packages/devweft/src/cli/cli.test.ts:530` "protected merge approval is unavailable in M1: CLI shows the item, exits 3, task unchanged" | No test asserts `request-changes` → rework → `approve-merge`: merge only after approval, requested changes reach the worker |
| D05 | N | — | No test for `spec sync` / `spec link` with an OpenSpec change; checkboxes tracking task state not asserted |
| D06 | N | — | No test for ideation → spec → tasks sync; created tasks linked, re-sync updates never duplicates not asserted |
| D07 | P | `packages/devweft/src/cli/project-e2e.test.ts:69` "runbook owner path ... launches a worker" (line 221: the exhausted task reaches the terminal failed state); `packages/devweft/src/cli/serve-dispatch.test.ts:105` "eligible fake run launches, records launch+exit evidence, and preserves the checkout" (silent clean exit → retryable) | No test asserts a task whose acceptance check fails stays in review/failed with evidence and never done |
| D08 | P | `packages/devweft/src/cli/journey-e2e.test.ts:61` "journey with a stand-in agent..." (line 133–146: web API `/v1/tasks` compared with CLI `task list` — web/terminal parity) | No test asserts identical state, counts, labels from CLI, Web and TUI for the same action |

### E. Workers and parallelism

| E01 | C | `packages/devweft/src/cli/journey-e2e.test.ts:61` "journey with a stand-in agent: scratch project, owner template, two parallel workers, a later task, web/CLI parity" (line 122–125: both stand-in workers committed "together") | — |
| E02 | N | — | No test asserts overlapping file scopes: second waits (scope guard), no merge conflict |
| E03 | N | — | No test asserts launches capped when more ready tasks than `device` recommends, rest queued, resume as slots free |
| E04 | N | — | No test asserts worker asks a question (`needs-input`): one event, the answer reaches it, it continues |
| E05 | P | `packages/devweft/src/cli/supervise.test.ts:123` "buildSupervisionView lists a stalled attempt and is read-only (scenario: View lists a stalled attempt)" | No test asserts worker stalls past `stallMinutes`: stopped after checkpoint, checkout kept, re-queued |
| E06 | C | `packages/devweft/src/execution/execution.test.ts:499` "crash keeps the checkout"; `packages/devweft/src/execution/agentmanager/agentmanager.test.ts:347` "stop kills then archives only the created session and exits killed with its reason"; `packages/devweft/src/store/interruption.test.ts:101` "interruption+release is atomic: task ready, lease gone, one event, checkpoint kept" | — |
| E07 | C | `packages/devweft/src/cli/serve.test.ts:612` "serve dispatch: a launch that keeps throwing records one refusal across repeated passes"; `packages/devweft/src/cli/project-e2e.test.ts:69` "runbook owner path..." (line 180–221: bounded retry attempts [1,2,3], task fails terminally, no relaunch loop) | — |
| E09 | C | `packages/devweft/src/cli/project-e2e.test.ts:69` "runbook owner path ... launches a worker" (line 104: `DEVWEFT_LOAD1_OVERRIDE: '64'`; line 235: worker still launches under sustained high load; no concurrency flap) | — |

### F. Architect, leadership, failover and quota continuation

| F01 | C | `packages/devweft/src/cli/leader.test.ts:82` "leader set stores named candidates and show reads them back (scenario: Human sets named candidates)"; `packages/devweft/src/cli/architect.test.ts:25` "architect status prints the built-in plan as text and JSON" (`--weight heavy`) | — |
| F02 | C | `packages/devweft/src/cli/serve-dispatch.test.ts:181` "an architect task launches on the backup during a pause, then on the primary again" | — |
| F03 | P | `packages/devweft/src/architect/architect.test.ts:18` "known provider limit lines are recognised, with the reset time"; `packages/devweft/src/architect/architect.test.ts:58` "ordinary output and a real request for input never look like a limit" | No test asserts a disguised limit line (purchase/upgrade offer) is classified provider-stop, never a question, no purchase |
| F04 | P | `packages/devweft/src/cli/serve-dispatch.test.ts:233` "an architect task with no listed architect model is refused, never launched on a guess" | No test asserts all architects unavailable: ready tasks still finish and queue for review, status explains |
| F05 | C | `packages/devweft/src/cli/serve-dispatch.test.ts:181` "an architect task launches on the backup during a pause, then on the primary again" (line 219–228: pause cleared, primary leads again, handbackAt null) | — |
| F06 | P | `packages/devweft/src/architect/architect.test.ts:64` "reset time forms parse deterministically" | No test asserts unknown reset time: bounded probes only |
| F07 | C | `packages/devweft/src/cli/limit-fallback-e2e.test.ts:46` "a provider limit line in worker output pauses that provider account until the reset (stand-in agent)" | — |
| F08 | P | `packages/devweft/src/store/leadership.test.ts:57` "acquire is compare-and-set with one holder (scenario: Leadership acquire is compare-and-set)" | No test asserts split-brain race: exactly one leader after concurrent set/failover at E2E level |
| F09 | P | `packages/devweft/src/cli/candidates.test.ts:348` "Reviewed file entry without cost stays unknown under free-only (fail-closed)"; `packages/devweft/src/cli/serve.test.ts:521` "M1-14: merged overlay candidate is eligible for a fake runner under free-only" | No test asserts with all free routes stopped, tasks wait; zero paid calls |

### G. Continuous development

| G01 | P | `packages/devweft/src/cli/journey-e2e.test.ts:61` "journey with a stand-in agent..." (line 114–130: three tasks planned, two parallel workers, third dispatched after they finish) | No test asserts ≥ 6 tasks with dependencies drain without nudges, all reach review/done, no idle gap with ready work |
| G02 | N | — | No test asserts blocked task blocks only dependants, independent tasks keep running |
| G03 | P | `packages/devweft/src/cli/cli.test.ts:781` "logs -f resumes after controller restart with no gap or duplicate (--events alias)" (line 836: resume delivered new events after restart) | No test asserts controller restart mid-run: leases, checkpoints, pending work reconciled, no double dispatch |
| G06 | N | — | No test asserts empty queue: honest idle status, no busy loop |

### H. Git safety

| H01 | C | `packages/devweft/src/cli/project-e2e.test.ts:250` "real serve dispatches a planned task to the fake opencode on the task branch (scenario: Real serve launches a worker end-to-end)" (line 176: `assert.equal(git(['rev-parse', 'main'], repo), mainBefore, 'target branch unchanged until approval')`) | — |
| H02 | P | `packages/devweft/src/cli/cli.test.ts:530` "protected merge approval is unavailable in M1: CLI shows the item, exits 3, task unchanged" | No test asserts merge conflict at approve-merge: refused with explanation, nothing half-merged |
| H03 | P | `packages/devweft/src/cli/cli.test.ts:530` "protected merge approval is unavailable in M1: CLI shows the item, exits 3, task unchanged" | No test asserts no force push / history rewrite / deletion of unmerged branches, audited in events and reflog |

### I. Interfaces

| I01 | C | `packages/web/test/dashboard.test.ts:44` "404 on the dashboard route renders fixtures with the banner (scenario: Fixture banner while the route is absent)"; `packages/web/test/dashboard.test.ts:57` "200 on the dashboard route renders live data without the banner"; `packages/web/test/tasks-model.test.ts`, `packages/web/test/projects.test.ts` cover other Web UI sections | — |
| I03 | C | `packages/web/test/a11y-m11-02.test.ts:33` "btn-primary pair is tabled and meets AA in both themes (M11-02)"; `packages/devweft/src/tui/model.test.ts:677` "NO_COLOR shape: focus stays textual, no ANSI (scenario: NO_COLOR renders without colour)"; `packages/devweft/src/tui/app.test.ts:551` "every layout fits its terminal (scenario: Frame fits the terminal at every size)" | — |
| I04 | C | `packages/devweft/src/cli/remote-access.test.ts:82` "pair prints the issued code and its 5-minute expiry (scenario: Pairing codes are local, single-use, 5-minute)"; `packages/devweft/src/cli/remote-access.test.ts:133` "status shows off when remote mode is disabled (scenario: Remote mode off is shown as off)"; `packages/devweft/src/cli/remote-access.test.ts:145` "revoke <idHash> posts the hash and confirms (scenario: Revoking one session closes its streams)" | — |

### J. Security and trust

| J01 | C | `packages/devweft/src/cli/skill.test.ts:262` "skill CLI add lands, inspects and decides through the loopback controller, nothing activated (scenario: Owner adds a local skill folder)"; `packages/devweft/src/store/skills.test.ts:42` "skill intake, findings, scan runs and approvals round-trip through the store accessors"; `packages/devweft/src/store/registry-store.test.ts:56` "registry entries round-trip and the newest promotion becomes active" | — |
| J02 | N | — | No test runs an untrusted or undeclared pack through a worker and asserts it is refused before execution with an explanation. Nearest adjacent coverage (not pack trust): `packages/devweft/src/cli/serve-dispatch-untrusted-repeat.test.ts:91` refuses an untrusted agent executable before launch, and `packages/devweft/src/packs/trust.test.ts:159` covers untrusted content labelling only |
| J03 | C | `packages/devweft/src/execution/execution.test.ts:419` "secret-shaped output is redacted in the log and the streamed copy"; `packages/devweft/src/store/remotes.test.ts:115` "a known credential token value appears nowhere in the store file (scenario: Credential absent from store and config)"; `packages/devweft/src/cli/cli.test.ts:597` "doctor --bundle lists contents first and writes redacted copies only on request" | — |
| J04 | C | `packages/devweft/src/execution/l1-paths.test.ts:664` "L1 real sandbox: protected cache bin refuses writes while the cache log stays writable"; `packages/devweft/src/execution/execution.test.ts:531` "sandbox-unavailable level exits sandbox-unavailable with no process" | — |
| J05 | C | `packages/devweft/src/cli/client.test.ts:38` "connect refuses a non-loopback host before reading the token or dialling"; `packages/devweft/src/cli/cli.test.ts:675` "loopback boundary: non-loopback --host refuses before token read or dial (normal and SSE entries)"; `packages/devweft/src/cli/quota.test.ts:264` "GET /v1/quota refuses an unauthenticated request" | — |

### K. Data and recovery

| K01 | C | `packages/devweft/src/cli/backup.test.ts:26` "backup CLI: create, verify, restore into fresh home, and prune events"; `packages/devweft/src/store/backup.test.ts:24` "online backup captures tasks, events and evidence with a verified sidecar (F3)"; `packages/devweft/src/store/backup.test.ts:64` "restore into a fresh home matches counts; a tampered backup is refused (F3)" | — |
| K02 | C | `packages/devweft/src/store/recovery.test.ts:251` "openStoreWithRecovery restores a damaged store from the newest verified snapshot"; `packages/devweft/src/store/recovery.test.ts:50` "a damaged snapshot is listed as unverified and is never used for recovery" | — |
| K03 | C | `packages/devweft/src/store/recovery.test.ts:160` "export then import round-trips user data into a fresh store" | — |
| K04 | C | `packages/devweft/src/store/events.test.ts:133` "pruneEvents deletes only old events and records one audit event (F11)" | — |

| K05 | N | — | No test fills the volume (ENOSPC) mid-write and asserts the store/journal is not corrupted and the error is clear; `serve.test.ts:645` only shows a checkout failure surfaces as `checkout-failed: disk full` |

### L. Learning

| L01 | P | `packages/devweft/src/cli/learn.test.ts:78` "learn status prints the learning layer state (human mode)"; `packages/devweft/src/cli/learning-paths.test.ts:34` "devweft learn paths requests GET /v1/learning/paths and prints honest lines"; `packages/devweft/src/tui/learn-mission.test.ts:76` "palette lists the learn action (task 5.2)"; `packages/devweft/src/tui/learning.test.ts:40` "detail pane shows the generated label, task/diff reference and Git aid when learning is on (scenario: Explanation line in task detail)" | No test asserts `learn paths` goal saved and shown in Web and TUI |

### M. Real-life journeys

| M03 | P | `packages/devweft/src/cli/limit-fallback-e2e.test.ts:46` "a provider limit line in worker output pauses that provider account until the reset (stand-in agent)"; `packages/devweft/src/cli/serve-dispatch.test.ts:181` "an architect task launches on the backup during a pause, then on the primary again" | No test asserts the full mid-journey M03 E2E: event trail shows stop, transfer, reset, handback; nothing lost |

## Summary

Total W/A+W scenarios in catalogue: **60**
- Covered (C): 27
- Partial (P): 20
- None (N): 13

Rows are unique: every W/A+W id appears exactly once.

## Proposed IMPL waves

Group gaps into non-overlapping file-scope tasks. New test files go under
`packages/devweft/src/cli/acceptance/` or `scripts/acceptance/` as standalone
E2E tests/scripts (stand-in agent, loopback), one wave per area so file scopes
do not collide.

### Wave 1 — Area A (installation/lifecycle)
- `packages/devweft/src/cli/acceptance/tui-e2e.test.ts`: A05 — real `devweft start --tui` / `devweft tui` in a PTY at 80×24, 120×40, 200×60; first frame < 2 s, no redraw storm, idle CPU < 2 %, clean quit.
- `packages/devweft/src/cli/acceptance/tty-e2e.test.ts`: A06 — `devweft tui | cat` and `devweft tui --json`; bounded plain output, exit 0, valid JSON lines.
- `packages/devweft/src/cli/acceptance/two-home-e2e.test.ts`: A10 — two isolated instances via `--home`; no port clash (livedata.json), no cross-data leakage.

### Wave 2 — Area C (projects)
- `packages/devweft/src/cli/acceptance/dirty-tree-e2e.test.ts`: C03 — existing project with dirty working tree; warned, tasks never stash or overwrite owner changes.
- `packages/devweft/src/cli/acceptance/two-project-quota-e2e.test.ts`: C07 — two projects at once under shared provider quota; both progress, caps respected, no data/branch leakage.

### Wave 3 — Area D (tasks/specs)
- `packages/devweft/src/cli/acceptance/deps-e2e.test.ts`: D02 — B depends on A; B unclaimable until A done, auto-unblocks.
- `packages/devweft/src/cli/acceptance/transitions-e2e.test.ts`: D03 — hold/release-hold/pause/resume/cancel/retry/edit/delete legal transitions, illegal refused, events recorded.
- `packages/devweft/src/cli/acceptance/request-changes-e2e.test.ts`: D04 — `request-changes` → rework → `approve-merge`; merge only after approval.
- `packages/devweft/src/cli/acceptance/spec-sync-e2e.test.ts`: D05 — `spec sync` / `spec link` with OpenSpec change; checkboxes track task state.
- `packages/devweft/src/cli/acceptance/ideation-sync-e2e.test.ts`: D06 — ideation → spec → tasks sync; created tasks linked, re-sync updates never duplicates.
- `packages/devweft/src/cli/acceptance/acceptance-fail-e2e.test.ts`: D07 — task whose acceptance check fails stays in review/failed with evidence, never done.
- `packages/devweft/src/cli/acceptance/cli-web-tui-parity-e2e.test.ts`: D08 — same action from CLI, Web, TUI; identical state, counts, labels.

### Wave 4 — Area E (workers/parallelism)
- `packages/devweft/src/cli/acceptance/scope-guard-e2e.test.ts`: E02 — overlapping file scopes; second waits (scope guard), no merge conflict.
- `packages/devweft/src/cli/acceptance/dispatch-cap-e2e.test.ts`: E03 — more ready tasks than `device` recommends; launches capped, rest queued, resume as slots free.
- `packages/devweft/src/cli/acceptance/needs-input-e2e.test.ts`: E04 — worker asks a question (`needs-input`); one event, answer reaches it, continues.
- `packages/devweft/src/cli/acceptance/stall-e2e.test.ts`: E05 — worker stalls past `stallMinutes`; stopped after checkpoint, checkout kept, re-queued.
- `packages/devweft/src/cli/acceptance/empty-queue-e2e.test.ts`: G06 — empty queue; honest idle status, no busy loop. (Grouped with E wave as scheduler scope.)

### Wave 5 — Area F (architect/failover/quota)
- `packages/devweft/src/cli/acceptance/disguised-limit-e2e.test.ts`: F03 — disguised limit line (purchase/upgrade offer); classified provider-stop, never a question, no purchase.
- `packages/devweft/src/cli/acceptance/all-architects-unavailable-e2e.test.ts`: F04 — all architects unavailable; ready tasks finish and queue for review, status explains.
- `packages/devweft/src/cli/acceptance/unknown-reset-e2e.test.ts`: F06 — unknown reset time; bounded probes only.
- `packages/devweft/src/cli/acceptance/split-brain-e2e.test.ts`: F08 — split-brain race; exactly one leader after concurrent set/failover.
- `packages/devweft/src/cli/acceptance/no-paid-fallback-e2e.test.ts`: F09 — all free routes stopped; tasks wait, zero paid calls.

### Wave 6 — Area G (continuous development)
- `packages/devweft/src/cli/acceptance/six-task-drain-e2e.test.ts`: G01 — ≥ 6 tasks with dependencies drain without nudges; all reach review/done, no idle gap.
- `packages/devweft/src/cli/acceptance/blocked-dependants-e2e.test.ts`: G02 — blocked task blocks only dependants; independent tasks keep running.
- `packages/devweft/src/cli/acceptance/controller-restart-e2e.test.ts`: G03 — controller restart mid-run; leases, checkpoints, pending work reconciled, no double dispatch.

### Wave 7 — Area H (git safety)
- `packages/devweft/src/cli/acceptance/merge-conflict-e2e.test.ts`: H02 — merge conflict at approve-merge; refused with explanation, nothing half-merged.
- `packages/devweft/src/cli/acceptance/no-force-push-e2e.test.ts`: H03 — no force push / history rewrite / deletion of unmerged branches; audited in events and reflog.

### Wave 8 — Area L (learning)
- `packages/devweft/src/cli/acceptance/learn-goal-e2e.test.ts`: L01 — `learn paths`; TUI Learn goal persists; goal saved and shown in Web and TUI.

### Wave 9 — Area M (real-life journeys)
- `scripts/acceptance/m03-e2e.mjs`: M03 — mid-journey architect provider stop → deputy → reset → primary returns; event trail shows stop, transfer, reset, handback; nothing lost.

### Wave 10 — Area B residual
- `packages/devweft/src/cli/acceptance/disable-provider-e2e.test.ts`: B09 — disable a provider mid-run; running attempt checkpoints or finishes, no new launches on it.
- `packages/devweft/src/cli/acceptance/unlisted-overlay-e2e.test.ts`: B10 — overlay for an unlisted model; listed as reviewed overlay, refused without evidence.

### Wave 11 — Area J residual (trust)
- `packages/devweft/src/cli/acceptance/untrusted-pack-e2e.test.ts`: J02 — untrusted/undeclared pack launched through a worker is refused before execution with an explanation; no code runs, no new lease.

### Wave 12 — Area K residual (disk full)
- `packages/devweft/src/cli/acceptance/disk-full-e2e.test.ts`: K05 — fill the volume (ENOSPC) mid-write; store and journal not corrupted, clear error, task/lease state consistent.
