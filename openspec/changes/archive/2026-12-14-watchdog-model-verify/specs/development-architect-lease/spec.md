## ADDED Requirements

### Requirement: Spawned worker model is verified before work proceeds

After spawning a worker, the watchdog SHALL verify within a bounded wait that the session runs `omniroute/coding-free-fallback`, using the exact model label shown for the session; an unobservable model after the wait SHALL NOT pass (ADR-039, ADR-040).

#### Scenario: Correct model verified

- **WHEN** a spawned worker session shows the `omniroute/coding-free-fallback` label
- **THEN** the launch stands and the worker proceeds

#### Scenario: Wrong model fails closed

- **WHEN** a spawned worker session shows any other model label, or no label within the bounded wait
- **THEN** the watchdog kills and archives that session, logs `dispatch-model-mismatch` with the observed model, and does not relaunch automatically

#### Scenario: Mismatch notifies the architect once and spends recovery

- **WHEN** a model mismatch is handled
- **THEN** the lease holder is notified once with an escalation, and the mismatch counts toward the task recovery limit so repeats escalate instead of retrying

### Requirement: Live dispatched workers are re-verified on every check

On every watchdog check the watchdog SHALL re-read the footer label of each live session recorded on a launched dispatch entry. An observed label other than `omniroute/coding-free-fallback` (including a mid-session switch) SHALL fail closed as a runtime mismatch; an unobservable label on a periodic check SHALL NOT kill the session (ADR-039, ADR-040).

#### Scenario: Mid-session switch to another model fails closed

- **WHEN** a live dispatched worker's observed footer label changes to another model
- **THEN** the watchdog kills and archives it, logs `dispatch-model-mismatch` with `phase=runtime`, escalates the entry with no relaunch, and notifies the architect once

#### Scenario: Unobservable periodic check leaves the session alone

- **WHEN** no footer label is observable on a periodic check (e.g. the screen scrolled)
- **THEN** the session is not killed; only the spawn check fails closed on `unobservable`

#### Scenario: Correct runtime label is left alone

- **WHEN** a live dispatched worker's observed label is `omniroute/coding-free-fallback`
- **THEN** no action is taken on that session

### Requirement: One live session per dispatched task

Before relaunching a task or reviving its session, the watchdog SHALL kill any earlier session recorded for that task that is still alive, so no two live sessions exist for one IMPL task (ADR-039, ADR-040).

#### Scenario: Stale earlier session killed before relaunch

- **WHEN** a relaunch is about to spawn while an earlier session for the same task is still running
- **THEN** the watchdog kills the earlier session first and logs it, then spawns the replacement

#### Scenario: Stale earlier session killed before revive

- **WHEN** a revive is about to act while another session recorded for the same task is still running
- **THEN** the watchdog kills that earlier session first and logs it
