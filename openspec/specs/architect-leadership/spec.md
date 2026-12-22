# architect-leadership Specification

## Purpose
Defines per-project architect leadership for DevWeft: leadership configuration, the single fenced leadership lease, handover on ineligibility, stored-state-only resumption, no-leader behaviour, anti-flap, and leadership events (DW-007, DW-010; ADR-021, ADR-017).

## Requirements

### Requirement: Leadership is configured per project

The system SHALL store, per project, either user-named architect candidates in order or automatic selection; a deputy is optional and no particular provider is required (DW-007; ADR-021).

#### Scenario: User-named candidates in order

- **WHEN** the user configures named architect candidates `A`, then `B` for a project
- **THEN** the stored leadership configuration records that order for succession

#### Scenario: Automatic selection configured

- **WHEN** no named candidates are configured for a project
- **THEN** the leader is selected automatically from the eligible set by merit ranking (see `merit-ranking`)

#### Scenario: No deputy configured

- **WHEN** exactly one candidate is configured for a project
- **THEN** no deputy exists, and the vacancy rules apply if that candidate becomes ineligible

### Requirement: Exactly one fenced leader per project

The system SHALL allow exactly one leadership lease holder per project; acquisition is compare-and-set, and only the current fencing token may act as leader (DW-010; ADR-017).

#### Scenario: Competing acquisitions leave one holder

- **WHEN** two candidates attempt to acquire leadership for the same project concurrently
- **THEN** exactly one compare-and-set succeeds and exactly one holder exists

#### Scenario: Stale leader writes are refused

- **WHEN** a former leader attempts a write carrying its old token after handover
- **THEN** the write is refused under the stale-writer rule in `controller-recovery` and no state changes

### Requirement: Handover when the leader becomes ineligible

The system SHALL pass leadership to the next eligible candidate when `eligible()` reports the leader ineligible (limit pause, signed out, or denied), issuing a new fencing token (DW-010; ADR-021).

#### Scenario: Limit pause transfers leadership

- **WHEN** the leader's account is limit-paused and the next candidate is eligible
- **THEN** the next candidate holds the lease with a new, higher token, and a `leadership.transferred` event records the reason

#### Scenario: Ineligible successors are skipped

- **WHEN** the next candidate in succession order is ineligible
- **THEN** that candidate is skipped and leadership passes to the next eligible candidate

#### Scenario: Automatic succession follows rank order

- **WHEN** the project uses automatic selection and the leader becomes ineligible
- **THEN** leadership passes to the next candidate in merit-rank order over the currently eligible set

### Requirement: New leader resumes from stored state only

The system SHALL resume a new leader from stored state only (plans, review queue); it SHALL NOT act on unrecorded decisions from the previous leader (DW-010; ADR-017).

#### Scenario: Queued reviews are resumed

- **WHEN** leadership transfers and reviews are waiting in the review queue
- **THEN** the new leader resumes by reading the stored plans and review queue

#### Scenario: Unrecorded decision is not relied on

- **WHEN** a previous leader's decision exists only in its own context and is not stored
- **THEN** the new leader does not rely on that decision, and any task needing it stays `blocked` until it is recorded

#### Scenario: Stored queue is what the successor can see

- **WHEN** leadership has transferred and the new leader reads the project's stored tasks and reviews
- **THEN** every queued review and task is visible from the store alone, with no context from the former leader

### Requirement: No eligible leader: work continues and vacancy is recorded

When no candidate is eligible, the system SHALL record `leadership.vacant` and apply the "Work continues without an architect" rule in `task-lifecycle`; no new architectural decisions are made (DW-010; ADR-021).

#### Scenario: Ready work continues with no leader

- **WHEN** no architect candidate is eligible and a `ready` task has an eligible worker
- **THEN** the scheduler leases the task to the worker, as specified in `task-lifecycle`

#### Scenario: Reviews stay queued with no leader

- **WHEN** no leader is eligible and completed tasks await review
- **THEN** the tasks remain in the review queue and no new architectural decision is made for them

#### Scenario: Vacancy is recorded with reasons

- **WHEN** the last eligible leader becomes ineligible and no successor is eligible
- **THEN** a `leadership.vacant` event is recorded with the eligibility reasons for the candidates

#### Scenario: Vacancy is recorded once per vacancy

- **WHEN** leadership is reconciled repeatedly while no candidate is eligible
- **THEN** exactly one `leadership.vacant` event exists for that vacancy

### Requirement: Anti-flap minimum hold time

The system SHALL NOT reclaim leadership for a recovered candidate before the configured minimum hold time expires; recovery alone does not displace the current leader (DW-010).

#### Scenario: Recovered former leader waits

- **WHEN** a former leader becomes eligible again before the minimum hold time expires
- **THEN** the current leader retains leadership and no transfer occurs

#### Scenario: Recovered candidate may lead again after the hold

- **WHEN** the minimum hold time has expired and a handover point is reached
- **THEN** the recovered candidate may lead again according to the succession order

#### Scenario: Hold never traps an ineligible leader

- **WHEN** the current leader becomes ineligible during the minimum hold time
- **THEN** handover proceeds immediately to the next eligible candidate

### Requirement: Leadership events are recorded

The system SHALL record `leadership.acquired`, `leadership.transferred` and `leadership.vacant` events in the events table, each with the reason and the token(s) involved (DW-010; ADR-017).

#### Scenario: Acquisition is recorded

- **WHEN** a candidate acquires the leadership lease for a project
- **THEN** a `leadership.acquired` event is recorded with the holder and token

#### Scenario: Transfer records old holder, new holder and reason

- **WHEN** leadership passes from one candidate to another
- **THEN** a `leadership.transferred` event records both holders, the reason, and the tokens involved

#### Scenario: Vacancy records candidate reasons

- **WHEN** leadership becomes vacant
- **THEN** the `leadership.vacant` event payload carries each candidate's ineligibility reasons

### Requirement: Leadership lease expiry and restart

The system SHALL expire an unrenewed leadership lease and reconcile it on controller restart like task leases, so a crashed leader cannot block leadership (ADR-017; DW-010).

#### Scenario: Lease expiry transfers leadership

- **WHEN** the leader process crashes and does not renew, so the lease expires
- **THEN** the next eligible candidate acquires the lease with a new token, and `leadership.transferred` records reason `lease-expired`

#### Scenario: Expired token writes are refused

- **WHEN** the old holder writes with its expired token
- **THEN** the write is refused under the stale-writer rule in `controller-recovery` and no state changes

#### Scenario: Restart reconciles the leadership lease

- **WHEN** the controller restarts
- **THEN** the leadership lease is kept if unexpired and the holder is eligible, otherwise leadership is handed over or the vacancy is recorded

#### Scenario: Live holder renews in place without churn (F8)

- **WHEN** the current holder is still live and eligible and reconcile runs before its lease expiry
- **THEN** the lease renews in place with the same fencing token and no `leadership.transferred` event is recorded

#### Scenario: Renewals at the interval keep one epoch over many TTLs (F8)

- **WHEN** reconcile renews a live holder repeatedly at the renewal interval across ten TTL durations under a fake clock
- **THEN** the fencing token never changes and no transfer history row is written

### Requirement: Leadership configuration is validated and durable

The system SHALL refuse a leadership configuration with a blank project id, duplicate or blank candidate ids, or a non-positive hold or TTL, and SHALL persist valid configurations across restarts (DW-007; ADR-017).

#### Scenario: Invalid configuration is refused

- **WHEN** a configuration repeats a candidate id or sets a zero hold time
- **THEN** the configuration is refused and the previously stored configuration is unchanged

#### Scenario: Configuration survives reopen

- **WHEN** the store is closed and reopened on the same file
- **THEN** the stored candidate order and hold time are read back unchanged

### Requirement: Leadership is configured through the controller by a human
Per-project leadership configuration SHALL be read through `GET /v1/projects/:id/leadership` and changed only through `POST /v1/projects/:id/leadership` by a local human principal; `devweft leader show|set|auto` SHALL use these routes and never open the store (ADR-017, ADR-018; DW-007).

#### Scenario: Human sets named candidates
- **WHEN** a human runs `devweft leader set --project p1 A B`
- **THEN** the stored configuration for `p1` lists `A` then `B`, and a leadership event is recorded

#### Scenario: Non-human principal cannot change leadership
- **WHEN** an agent or remote principal posts to `/v1/projects/p1/leadership`
- **THEN** the request is refused and the stored configuration is unchanged

#### Scenario: Leader CLI without a controller
- **WHEN** `devweft leader show` runs while no controller is running
- **THEN** it reports the controller unreachable without opening the store

### Requirement: Automatic succession uses merit ranking over eligible architects
In automatic mode the controller SHALL choose the next leader as the top of `rank()` over architect candidates that pass `eligible()` with the architect role, using the same stored evidence as worker scheduling; when the architect role configures a non-empty chain, the candidate pool SHALL be that chain's eligible members instead (DW-007, DW-008; ADR-021; ADR-041 decision 6).

#### Scenario: Limit pause hands leadership to the ranked deputy
- **WHEN** the current leader's account gets a limit pause and another architect candidate is eligible
- **THEN** after the anti-flap hold, leadership transfers to the highest-ranked eligible candidate with a new fencing token

#### Scenario: No eligible architect records vacancy
- **WHEN** every architect candidate is ineligible
- **THEN** the project's leadership becomes vacant, ready tasks continue, and finished work waits in the review queue

#### Scenario: Architect chain bounds the leadership pool
- **WHEN** the architect role configures a chain and leadership reconciles
- **THEN** only chain members are leadership candidates, a non-chain candidate never leads, and vacancy is recorded when no chain member is eligible

### Requirement: Leadership is opt-in per project
A project with no stored leadership configuration SHALL have no architect gate: the controller SHALL NOT reconcile, elect or record vacancy for it, and reviews proceed as without leadership (DW-007; ADR-021).

#### Scenario: Unconfigured project keeps M1 behaviour
- **WHEN** a project has no leadership configuration and the controller ticks
- **THEN** no leadership lease or leadership event exists for it, and a review is not refused for lack of a leader

### Requirement: Leadership events never stall the scheduler tick

Leadership reconciliation (acquire, transfer, renew, vacancy) SHALL complete without delaying,
skipping or aborting the scheduling phases of the same tick: a vacancy, a contested transfer, or
an expired leadership lease SHALL NOT prevent lease-expiry sweeps, draft promotion, retry
exhaustion or leasing of runnable tasks in that tick. (DW-009, DW-010; ADR-017, ADR-021)

#### Scenario: Vacancy tick still leases ready work

- **WHEN** leadership becomes vacant in a tick where a `ready` task is runnable
- **THEN** the scheduler still leases the task that tick and records `leadership.vacant` once for the vacancy

#### Scenario: Transfer tick still sweeps and leases

- **WHEN** leadership transfers because the former leader became ineligible and an expired lease awaits sweep
- **THEN** both the transfer (new fencing token) and the expiry sweep + leasing complete in the same tick

#### Scenario: Reviews wait, work does not

- **WHEN** no leader is eligible and work is `awaiting-review` while other tasks are `ready`
- **THEN** reviews stay queued with no architectural decision recorded, and the ready tasks still lease and may complete into the review queue

### Requirement: Provider stop detection is proven end-to-end

A real `devweft serve` on a temporary home, driven by a stand-in agent, SHALL record exactly one `provider-stop-detected` event per limit line, mark purchase-offer limit lines `disguised: true` without a `worker-needs-input` event, and pause the account until the named reset (acceptance F02 detection part, F03).

#### Scenario: Provider limit line pauses the account (F02, detection)

- **WHEN** the agent prints a provider-limit line with a reset time
- **THEN** exactly one `provider-stop-detected` event with `disguised: false` is recorded and `account status` shows the account paused until a future reset with source `runner-output:quota-limit`

#### Scenario: Disguised limit line is a stop, never a question (F03)

- **WHEN** the agent prints a limit line that also offers to purchase credits
- **THEN** exactly one `provider-stop-detected` event with `disguised: true` is recorded and no `worker-needs-input` event exists

### Requirement: Architect command warns on missing ladder models
The architect CLI command SHALL report any architecture ladder model keys absent from `allowedRunners` via a stderr note in human mode and `missingAllowedRunners` in `--json` mode, so operators see why ladder steps cannot match before dispatch fails. (DW-007; ADR-021)

#### Scenario: Unlisted ladder model emits warning
- **WHEN** `devweft architect` executes and a ladder model is absent from `allowedRunners`
- **THEN** stderr names the missing ladder models and `--json` includes them in `missingAllowedRunners`

#### Scenario: All ladder models listed emits no warning
- **WHEN** `devweft architect` executes and every ladder model is present in `allowedRunners`
- **THEN** no missing-ladder warning is emitted to stderr and `missingAllowedRunners` is empty

### Requirement: Leadership handback is proven end-to-end

A real `devweft serve` with two architect candidates and a stand-in agent SHALL show a provider stop transferring leadership to the deputy with a higher token, no reclaim by the recovered primary inside the minimum hold, and a `succession` handback with a higher token after it, while the stopped task resumes on the deputy (F02, F05, M03).

#### Scenario: Stop transfers leadership (F02)

- **WHEN** the primary's account is paused by a limit line during a task
- **THEN** `leadership.transferred` names primary to deputy with reason `limit-paused` and `leader show --json` reports the deputy with a higher token

#### Scenario: Handback after reset and hold (F05)

- **WHEN** the reset passes before the minimum hold expires
- **THEN** the deputy keeps leadership until the hold expires, then a `succession` transfer returns it to the primary with a higher token

#### Scenario: Combined journey loses no task (M03)

- **WHEN** one run goes through stop, transfer, reset and handback
- **THEN** the event trail is ordered stop, transfer, handback and the task reaches `awaiting-review` from an attempt on the deputy

### Requirement: Failover launches the leased candidate's own model

When a task is leased to a candidate with an account, dispatch SHALL launch that candidate's provider and model, matching the full lease owner `provider/model/account`, and SHALL NOT fall back to the first candidate. (DW-010; ADR-040)

#### Scenario: Retry after a provider stop runs on the deputy

- **WHEN** the primary's account is limit-paused and the retry is leased to the deputy `openai/gpt-5-mini/codex-main`
- **THEN** the stand-in is launched with the deputy's model, and the task reaches the review queue

### Requirement: Committed work survives a provider stop

A real `devweft serve` with a stand-in agent SHALL record one `provider-stop-detected`, pause the account until the named reset, and keep the agent's commit exactly once on the task branch, also after a retry (acceptance F07).

#### Scenario: Stop after a commit

- **WHEN** the agent commits, prints a limit line, and the task is retried
- **THEN** the commit exists exactly once on the task branch and not on the default branch

### Requirement: Concurrent leader writes keep one fenced holder

`leader set` processes running concurrently with a provider-stop failover SHALL each exit 0 or 3, and SHALL leave exactly one holder carrying the highest issued token, with strictly increasing transfer tokens (acceptance F08).

#### Scenario: Writers race the failover

- **WHEN** concurrent `leader set` commands run while the leader's account becomes limit-paused
- **THEN** leadership transfers to the eligible candidate and `leader show` names it with the highest token

### Requirement: The plan note names a paused backup

When no architect is available and a listed backup is limit-paused, the architecture plan's note SHALL name that backup and its reset time, and SHALL NOT say that no backup model is listed.

#### Scenario: Primary and backup both paused

- **WHEN** the primary's provider is paused for three hours and the backup's provider for one hour
- **THEN** the note reads "backup codex is limit-paused until <reset>" and contains no "no backup model is listed"
