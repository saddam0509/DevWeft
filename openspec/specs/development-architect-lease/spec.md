# development-architect-lease Specification

## Purpose

Development-time architect lease CLI for the DevWeft watchdog (ADR-040): cooperative leadership transfer must leave a resolvable, eligible Agent Manager session as holder without bypassing Git guards or rewriting Agent Manager state.

## Requirements

### Requirement: Cooperative handover writes a real holder ID

The cooperative `lease handover --to <roster-name>` command SHALL resolve the target's current Agent Manager session ID, write that ID as `holder`, write the roster name as `holder_name`, increment `epoch`, set `acked_epoch` to the previous epoch, and record history with non-null `to` and `to_name` (ADR-040).

#### Scenario: Successful handover to a live backup

- **WHEN** the current lease holder runs handover targeting an eligible roster name that maps to exactly one live non-archived Agent Manager session
- **AND** the integration worktree has no merge in progress and is clean
- **AND** the holder holds no in-progress REVIEW claim
- **THEN** the lease file is updated atomically with that session ID as `holder`, a new epoch, and history `to` equal to that ID
- **AND** an activation message is delivered to the new holder and a standby notice to the previous holder

#### Scenario: Invalid roster target is refused without write

- **WHEN** handover targets a name that is not in the configured architect roster
- **THEN** the command exits non-zero and the lease file is unchanged

#### Scenario: Missing or ambiguous target session is refused without write

- **WHEN** handover targets a roster name with zero matching non-archived sessions, or more than one live matching session
- **THEN** the command exits non-zero and the lease file is unchanged

#### Scenario: Unsafe checkpoint blocks handover

- **WHEN** a merge is in progress in the integration worktree, the integration worktree is dirty, or the current holder owns an in-progress REVIEW claim
- **THEN** the command exits non-zero and the lease file is unchanged

#### Scenario: Non-holder cannot handover

- **WHEN** a session that is not the lease `holder` runs handover
- **THEN** the command exits non-zero and the lease file is unchanged

#### Scenario: Unacked handover remains pending acknowledgement

- **WHEN** handover succeeds
- **THEN** `acked_epoch` is strictly less than the new `epoch` until the new holder runs `lease ack`
- **AND** the existing ack-timeout failover path remains responsible for recovery if acknowledgement never arrives

### Requirement: Ordered architect recovery and safe automatic handback

The watchdog SHALL prefer Claude, Codex and native Grok in that order. Voluntary transfers SHALL require checkpoint acknowledgement and a verified target. Availability SHALL use bounded recovery evidence after quota reset. Activations SHALL require epoch acknowledgement. Recovery SHALL preserve transfer limits and lease fencing (ADR-039, ADR-040). Tried-name exclusions SHALL cover only the current failed-activation sequence, not names from a successful failover that installed the holder.

#### Scenario: Codex recovers while the tertiary holds leadership

- **WHEN** Codex is verified available and Claude is unavailable
- **THEN** the watchdog requests a checkpoint from the current tertiary holder and transfers to Codex only after explicit readiness and fresh verification

#### Scenario: Claude recovers while a backup holds leadership

- **WHEN** Claude has verified recovery and the current backup acknowledges a safe checkpoint
- **THEN** Claude receives the new epoch and must acknowledge it

#### Scenario: Historical quota and ambiguous status

- **WHEN** the reset time has passed and a historical quota banner remains
- **THEN** the watchdog uses bounded fresh evidence to determine availability and idle alone does not verify recovery

#### Scenario: Activation is undelivered

- **WHEN** activation delivery is terminally unsuccessful or its acknowledgement deadline expires
- **THEN** the watchdog tries the next verified eligible target subject to transfer limits and deduplicates notifications

#### Scenario: All architects were unavailable

- **WHEN** a roster member later becomes verified available and the transfer limiter allows recovery
- **THEN** the watchdog activates the highest-priority verified member and requires epoch acknowledgement

#### Scenario: Target becomes unavailable after checkpoint

- **WHEN** the acknowledged target fails fresh validation before the lease transition
- **THEN** the watchdog preserves the current lease and invalidates the stale handback readiness

#### Scenario: Failed backup transfers to verified higher-priority member

- **WHEN** a backup holder is confirmed failed (`quota`, `context`, or `errored-sustained-candidate` after the confirmation window)
- **AND** a higher-priority member is verified available
- **THEN** the watchdog transfers leadership to that member without requiring a voluntary checkpoint acknowledgement from the failed holder

#### Scenario: Recovery with expired quota banner and correlated probe acknowledgement

- **WHEN** a target with quota history has an expired quota reset, is classified `quota` by the watchdog, and its Agent Manager session state is `idle` or `finished` (the two axes gate together at scripts/ops/devweft_watchdog.py:2632)
- **AND** the target returns a correlated probe acknowledgement (`lease probe-ack` with matching session ID and nonce) for the current epoch at or after the reset time
- **AND** the quota banner hash is unchanged and no later Agent Manager failure event postdates the acknowledgement
- **THEN** the watchdog classifies the target as `available` and preserves the verification across the epoch change caused by handback

#### Scenario: New quota error invalidates prior verification

- **WHEN** a previously verified target shows a new quota banner with a different signature and reset time
- **THEN** the watchdog SHALL discard the prior verification and classify the target according to the new error

#### Scenario: Epoch-9 style tried list does not block Codex recovery probes

- **WHEN** the current epoch's history includes a successful transfer from `architect-backup` (Codex) to `architect-backup-grok` whose `tried` array listed Codex
- **AND** the tertiary holds an acked active lease with `handback_requested` toward Codex
- **THEN** the planner SHALL still consider Codex eligible for bounded recovery probing / verification and SHALL NOT exclude Codex solely because it appeared in that transfer's `tried` list

### Requirement: Native Codex allocation stays within the subscription

The architectural workflow SHALL use deterministic tools first, the approved free OpenCode route for routine implementation, and bounded native Codex delegation only for verified account models at sufficient reasoning effort. It SHALL preserve the leader session and avoid paid fallback (ADR-039, ADR-040).

#### Scenario: Verified model and scope

- **WHEN** a Codex specialist is needed and its model is available under the existing allowance
- **THEN** the architect uses the named project role with its explicit model, effort and bounded context

#### Scenario: Native model unavailable

- **WHEN** the role model or allowance is unavailable
- **THEN** the architect retains the current verified session or delegates within the approved free route without automatic tier escalation

### Requirement: Independent development remains eligible

The watchdog SHALL surface independent ready tasks and reviews while workers or the architect wait. It SHALL preserve Agent Manager claim and dependency semantics and alert only the acknowledged lease holder. Queue emptiness SHALL prompt a roadmap check without implying completion (ADR-039, ADR-040).

#### Scenario: One or more workers are blocked

- **WHEN** workers await clarification or approval and unrelated tasks or reviews are ready
- **THEN** the architect receives both the actionable blocker and eligible work without unlocking any dependant task

#### Scenario: Architect is idle or waiting

- **WHEN** verified activity shows the holder is idle or waiting and ready work or completed implementation exists
- **THEN** the watchdog reports actionable work with task identity

#### Scenario: Empty and fully blocked queues

- **WHEN** a queue is empty or every task has unresolved dependencies
- **THEN** the assessment distinguishes a roadmap check from a consolidated blocker report

### Requirement: Durable notification and blocker recovery

The watchdog SHALL track delivery and acknowledgement durably, deduplicate unchanged findings, and preserve blockers and task ownership across restart and leadership transfer. It SHALL use supported Agent Manager interfaces without answering approvals (ADR-039, ADR-040).

#### Scenario: Duplicate or undelivered notification

- **WHEN** a finding repeats or its wake-up is queued, held or undelivered
- **THEN** the watchdog reconciles message status with bounded retries and does not resend an acknowledged unchanged finding

#### Scenario: Leadership transfer or context restart

- **WHEN** supervision restarts or another architect acknowledges the lease
- **THEN** blocker context and dependencies remain intact and only the current holder receives actionable alerts

#### Scenario: Owner resolves an action

- **WHEN** authorisation is recorded with the affected task and saved work context
- **THEN** the architect can resume that worker while the original dependency remains in force until review and integration

### Requirement: Worker cleanup requires completion evidence

The watchdog SHALL flag running workers with architect-verified integration or preserved audit evidence for cleanup. Finished status alone SHALL NOT authorise archiving. A worker whose IMPL task is done, or that holds no claim, MAY have its process stopped after an idle grace period while its claims, worktree and conversation are preserved and revivable (ADR-039, ADR-040).

#### Scenario: Integrated worker remains running

- **WHEN** a running worker has matching architect-recorded completion evidence and no outstanding work claim
- **THEN** the watchdog alerts the holder to verify and stop then archive the worker

#### Scenario: Finished worker still has pending work

- **WHEN** a worker is finished but awaiting review or has no matching completion evidence
- **THEN** the watchdog preserves it for review or supported recovery

#### Scenario: Finished worker awaiting review is stopped, not archived

- **WHEN** a dispatched worker's IMPL task is done and the session has not been working for the idle grace period
- **THEN** the watchdog stops the session's process without archiving it, and the worktree and conversation remain for review and revival

### Requirement: Durable quota-reset deadline

The watchdog SHALL anchor each quota reset time to the first observation of that episode and SHALL NOT let repeated polls drift the deadline. It SHALL track a banner-text hash so new errors start new episodes, and SHALL keep independent deadlines per roster name in durable state (ADR-040, DW-010).

#### Scenario: Relative reset time is stable across polls

- **WHEN** a quota banner states a relative reset (e.g., "resets in 45m")
- **AND** the watchdog polls the target repeatedly
- **THEN** the recorded reset time remains anchored to the episode start and does not drift forward

#### Scenario: Distinct quota errors start new episodes

- **WHEN** a target shows a second quota banner with different text and reset time
- **THEN** the watchdog SHALL record the new reset time and discard prior verification for that target

#### Scenario: Independent deadlines per architect

- **WHEN** Claude shows a future reset and Codex shows an expired or absent reset
- **THEN** Codex MAY be probed after its own reset while Claude remains gated until its own reset passes
- **AND** neither deadline overwrites, extends, or clears the other

#### Scenario: Deadline survives respawn under the same roster name

- **WHEN** an architect session is replaced by a new session ID under the same roster name during a quota episode
- **THEN** the roster name's anchored deadline, banner hash, and episode identity remain in force for the new session
- **AND** repeated polls of the unchanged banner do not re-anchor the deadline

### Requirement: Correlated probe acknowledgement

The watchdog SHALL require a correlated probe acknowledgement (matching session ID and per-probe nonce for the current epoch) before treating a quota-history target as recovered via probe, and that acknowledgement SHALL NOT confer architect authority (ADR-040, DW-010).

#### Scenario: Correlated probe acknowledgement records recovery

- **WHEN** the watchdog issues a probe to a quota-history target for the current epoch
- **AND** that exact session runs `lease probe-ack --nonce <nonce>`
- **AND** the acknowledgement time is at or after the recorded reset time
- **AND** the banner hash is unchanged since the episode anchor
- **AND** no later Agent Manager failure event for that session postdates the acknowledgement
- **THEN** the watchdog SHALL record the acknowledgement and use it as evidence for availability

#### Scenario: Non-target or wrong nonce is refused

- **WHEN** a non-target session or the target with an incorrect nonce attempts `lease probe-ack`
- **THEN** the command SHALL refuse without writing and SHALL NOT mark the target recovered

#### Scenario: Probe acknowledgement does not grant authority

- **WHEN** a probed target has acknowledged its probe but is not the lease holder
- **THEN** `lease check` SHALL still refuse architect authority for that session

#### Scenario: Probe-ack before reset does not recover

- **WHEN** a target acknowledges a probe before its recorded reset time
- **THEN** the watchdog SHALL NOT classify the target as recovered on that acknowledgement alone
- **AND** the refusal reason SHALL be observable in `status`/logs

#### Scenario: Probe-ack superseded by a later failure event

- **WHEN** a correlated probe-ack is recorded and a later Agent Manager failure event for that session postdates it
- **THEN** the watchdog SHALL discard the verification and keep the architect classified by the new failure evidence

### Requirement: Native Grok tertiary architect

The watchdog SHALL recognise a single eligible native Grok tertiary behind Claude and Codex, observe its native activity, and verify queued delivery through Agent Manager. Migration SHALL preserve session history and the current lease and use the existing authorised account (ADR-039, ADR-040).

#### Scenario: Verified replacement in standby

- **WHEN** the replacement has verified identity, working and finished status, message delivery and a standby lease check
- **THEN** the configured tertiary slot can point to it as the sole tertiary while the active holder remains unchanged

#### Scenario: Resume or delivery validation fails

- **WHEN** the replacement cannot verify local history, account, status or delivery
- **THEN** the current tertiary remains available and the obsolete session and its inbox are preserved

#### Scenario: Obsolete messages remain queued

- **WHEN** the prior Cursor session is retired after validation
- **THEN** its session and inbox remain archived and superseded leadership commands are not replayed on Grok

### Requirement: Confirmed quota overrides a `working` report

The watchdog SHALL classify a roster architect with a confirmed quota episode as `quota` while the episode's deadline is still in the future and has not been cleared by correlated recovery evidence, even when Agent Manager reports the session as `working`. A worker message, a wake-up, or a bare `working` transition SHALL NOT clear a confirmed quota episode whose reset is still ahead (ADR-040, DW-010).

#### Scenario: Codex quota while Agent Manager reports working

- **WHEN** Codex has a confirmed quota episode with a recorded **future** reset
- **AND** Agent Manager reports the Codex session status as `working`
- **AND** no correlated post-reset recovery evidence exists
- **THEN** the watchdog SHALL classify the Codex architect as `quota`, not `available`
- **AND** the Codex architect SHALL NOT be eligible for failover, handback, or recovery activation on that `working` report alone

#### Scenario: Worker message does not clear confirmed quota

- **WHEN** a worker or watchdog message is delivered to a quota-classified architect with a **future** reset
- **AND** the architect subsequently reports `working`
- **THEN** the classification SHALL remain `quota` until correlated recovery evidence is recorded

#### Scenario: Confirmed quota clears only on correlated recovery

- **WHEN** the architect's reset time has passed
- **AND** a correlated probe acknowledgement (matching session ID, nonce, current epoch, ack at/after reset, unchanged banner hash, no later failure event) is recorded
- **THEN** the watchdog MAY classify the architect as `available` and preserve that verification across the epoch change caused by handback

#### Scenario: Ordinary working session without quota history

- **WHEN** a roster architect with no quota history reports `working`
- **THEN** the watchdog SHALL classify it as `available` as before

### Requirement: Past reset_ts does not overlay quota alone

A recorded `reset_ts` that is already in the past SHALL NOT by itself keep the quota overlay active; classification SHALL follow the live pane/class path (and may become `available`) until a new banner opens a new episode (ADR-040, DW-010).

#### Scenario: Past reset alone does not overlay quota

- **WHEN** durable quota evidence carries a `reset_ts` strictly in the past
- **AND** no new quota banner has opened a fresh episode
- **AND** `verified_ts` is absent
- **THEN** the watchdog SHALL NOT keep the quota overlay solely because of that past `reset_ts`
- **AND** SHALL NOT classify the architect as `quota` on that evidence alone

### Requirement: Active lease hold fences voluntary handback

While a lease `hold_until` timestamp is in the future, the watchdog SHALL NOT plan voluntary `handback-pending`, `handback-request`, or `handback` actions, and SHALL NOT plan involuntary failover transfers away from the holder. Planner output SHALL be a no-op with reason `hold` (ADR-040, DW-010). Owner-directed holds (for example weekly-limit periods) take precedence over ordered recovery toward a higher-priority roster member.

#### Scenario: Hold blocks handback-pending toward a verified primary

- **WHEN** a backup holds an acked lease with an active `hold_until` in the future
- **AND** a higher-priority roster member is verified `available`
- **THEN** the planner SHALL emit no `handback-pending`, `handback-request`, or `handback`
- **AND** SHALL emit `{kind: nothing, reason: hold}` (or equivalent no-op)

#### Scenario: Hold blocks involuntary failover

- **WHEN** the holder would otherwise meet the confirmation window for a failed class
- **AND** `hold_until` is still in the future
- **THEN** the planner SHALL NOT emit a `transfer` away from the holder

### Requirement: Lease hold cancels in-flight handback

When the acknowledged holder runs `lease hold` with a valid future `--until`, the watchdog SHALL cancel any in-flight voluntary handback state on that lease: clear `handback-pending` back to `active`, clear handback target/ready metadata, and clear `handback_requested` (ADR-040, DW-010).

#### Scenario: Hold clears handback-pending to a stuck backup

- **WHEN** the lease state is `handback-pending` toward a roster backup
- **AND** the holder runs `lease hold --until <future ISO> --reason <text>`
- **THEN** the lease state SHALL become `active`
- **AND** `handback_target` / `handback_target_id` / `handback_ready` / `handback_requested` SHALL be cleared
- **AND** `hold_until` and the hold reason SHALL be recorded

### Requirement: Codex and Claude reset-time parsing

The watchdog SHALL parse quota reset times from Claude and Codex banners, anchored to the first observation of the episode, including Codex absolute `try again at` dates and Claude calendar resets with explicit timezones, alongside existing relative and clock forms (ADR-040, DW-010).

#### Scenario: Codex absolute reset with ordinal date

- **WHEN** a Codex pane tail shows `You've hit your usage limit. … try again at Dec 13th, 2026 3:12 AM`
- **THEN** `parse_quota_reset` SHALL return the epoch for 2026-12-13 03:12 in the configured quota timezone (or the explicitly named zone when present)
- **AND** a wrapped banner (split after `try again at`) SHALL parse identically

#### Scenario: Claude calendar reset with explicit timezone

- **WHEN** a Claude pane tail shows `You've hit your weekly limit · resets Dec 13, 3pm (Asia/Dhaka)`
- **THEN** `parse_quota_reset` SHALL return the epoch for that date/time in `Asia/Dhaka`, independent of the host local zone

#### Scenario: Invalid reset never overwrites a valid anchor

- **WHEN** a later poll of the same episode yields an unparsable, out-of-range, or unknown-timezone reset
- **THEN** the previously anchored deadline SHALL be preserved unchanged

#### Scenario: Unparsable reset yields no deadline

- **WHEN** a quota banner contains no parsable reset time
- **THEN** the watchdog SHALL record the episode and banner hash with no reset deadline, and SHALL NOT invent one

### Requirement: No probe before reset

The watchdog SHALL NOT probe a quota-history architect before that architect's own known future reset. When `reset_ts` is missing or unparsable, it SHALL use bounded periodic recovery verification (same per-target per-epoch budget and interval) instead of permanently gating. Known future deadlines SHALL still suppress premature probes. A due reset SHALL make the next probe due without resetting the per-epoch budget (ADR-040, DW-010).

#### Scenario: Probe gated until own reset passes

- **WHEN** an architect has a recorded future reset deadline
- **THEN** the planner SHALL emit no probe for that architect in any pass before the deadline

#### Scenario: Missing reset does not authorise an early probe

- **WHEN** an architect is quota-classified with no recorded reset deadline
- **THEN** the watchdog SHALL NOT treat the missing deadline as unrestricted immediate availability
- **AND** SHALL NOT permanently refuse all future probes solely because `reset_ts` is null
- **AND** MAY issue a bounded recovery probe subject to per-target per-epoch budget and interval
- **AND** the verification outcome SHALL remain observable as a refusal or probe result in `status`/logs

#### Scenario: Probe budget remains bounded after reset

- **WHEN** a reset passes and a probe becomes due
- **THEN** at most one probe SHALL be outstanding per configured interval and the per-epoch probe budget SHALL still apply

### Requirement: Strict quota-evidence architect identity

Quota evidence lookup and `status` reporting SHALL bind records to the intended roster name and, when known, session ID. The watchdog SHALL NOT return or display another architect's legacy quota evidence (banner hash, first/last detection timestamps, or reset) under a different roster name. When contaminated or ambiguous legacy evidence is detected, the watchdog SHALL safely reconcile or drop the mismatched fields rather than cross-attributing them (ADR-040, DW-010, DW-024).

#### Scenario: No cross-architect legacy fallback when sid is absent

- **WHEN** `_quota_evidence_for_name` (or equivalent) is asked for roster name A with `sid` null/absent and no authoritative by-name record for A exists
- **THEN** it SHALL NOT return a legacy per-session record belonging to roster name B

#### Scenario: Contaminated by-name evidence is reconciled

- **WHEN** a by-name quota record for Grok carries Codex's banner hash / detection timestamps that are authoritatively owned by Codex's session
- **THEN** status for Grok SHALL NOT present those Codex-owned fields as Grok's quota episode
- **AND** Codex's authoritative record remains intact under Codex's roster name

### Requirement: Historical banner is not recovery and not a new episode

The watchdog SHALL distinguish a fresh quota banner from a historical banner remaining in scrollback by banner hash, episode anchoring, and ordering against acknowledgement and failure-event evidence. An unchanged banner whose anchored reset has passed SHALL neither prove recovery by itself nor roll forward into a new deadline on later polls (ADR-040, DW-010, DW-024).

#### Scenario: Expired unchanged banner alone is not recovery

- **WHEN** a quota-history architect is idle or finished, its reset time has passed, and the pane still shows only the unchanged historical banner with no correlated probe evidence
- **THEN** the watchdog SHALL NOT classify it as recovered on the banner or idleness alone

#### Scenario: Unchanged banner past reset does not roll to tomorrow

- **WHEN** the same banner is observed again after its anchored reset instant has passed
- **THEN** the recorded deadline SHALL remain the anchored instant, not the next day's clock time

#### Scenario: Changed banner after verification invalidates it

- **WHEN** a previously verified architect shows a new quota banner with a different signature and reset time
- **THEN** the watchdog SHALL discard the prior verification, anchor a new episode deadline, and classify according to the new error

### Requirement: No notification to exhausted architects

The watchdog SHALL NOT deliver notifications, continuation wake-ups, probes, standby notices, or activation messages to an architect classified `quota`, `context`, `dead`, or `errored-sustained-candidate`, except for a bounded post-reset availability probe that satisfies the no-probe-before-reset and budget rules. Every suppressed delivery SHALL be logged and surfaced in `status` as an observable refusal with its reason (ADR-040, DW-010, DW-024).

#### Scenario: Continuation suppressed for quota-classified holder

- **WHEN** the lease holder is classified `quota` and a continuation condition exists
- **THEN** the watchdog SHALL NOT message the holder
- **AND** `status`/logs SHALL record a refusal naming the target, classification, and reason

#### Scenario: Post-reset probe is the only permitted wake

- **WHEN** an exhausted architect's own reset has passed and a bounded probe is due
- **THEN** the watchdog MAY send the single correlated probe message for that epoch/target
- **AND** no other notification SHALL be sent to that architect in the same pass

### Requirement: Short continuation messages

The watchdog SHALL send continuation wake-ups as one short aggregated line (bounded length), deduplicated per condition fingerprint and epoch, and SHALL NOT resend an unchanged acknowledged condition (ADR-039, ADR-040).

#### Scenario: Single bounded continuation line

- **WHEN** multiple actionable items exist for the acked holder
- **THEN** the wake-up SHALL be a single `Continuation:` line within the configured length bound, naming the actionable task ids without embedding full findings text

#### Scenario: Unchanged condition is not resent

- **WHEN** the same condition fingerprint was already delivered and acknowledged for the current epoch/holder
- **THEN** the watchdog SHALL NOT send the continuation again

### Requirement: Stale REVIEW does not block unrelated work

The watchdog SHALL surface a stale or superseded `REVIEW` claim (owner dead, quota-exhausted, or no longer the lease holder) as an observable finding for the current acked holder, without blocking unrelated ready `IMPL` or `REVIEW` tasks, queue eligibility, or failover/handback planning for other work (ADR-039, DW-009, DW-010).

#### Scenario: Stale REVIEW surfaced without blocking ready work

- **WHEN** a `REVIEW` task is claimed by a session that is dead, quota-classified, or not the current holder
- **AND** unrelated tasks are ready
- **THEN** the watchdog SHALL report the stale claim to the current holder
- **AND** the unrelated ready tasks SHALL remain eligible and surfaced in the same pass

#### Scenario: Stale REVIEW does not strand handback of other work

- **WHEN** the current holder considers a voluntary checkpoint
- **THEN** another architect's stale `REVIEW` claim SHALL NOT be treated as the holder's own review block
- **AND** only the holder's own in-progress `REVIEW` claims SHALL gate its voluntary handback

### Requirement: Failover preserves a dirty integration worktree

The watchdog SHALL preserve the integration worktree exactly as found across failover and handback. A voluntary handback SHALL still require a clean checkpoint, but an involuntary failover from a confirmed failed or exhausted holder SHALL proceed without discarding, stashing, committing, or cleaning the dirty tree, and SHALL record the dirty state in lease history and logs (ADR-040, DW-010).

#### Scenario: Involuntary failover with dirty tree

- **WHEN** the holder is confirmed failed (`quota`, `context`, or sustained-errored after its confirmation window)
- **AND** the integration worktree is dirty
- **AND** a verified higher-priority or next eligible architect exists
- **THEN** the watchdog SHALL transfer leadership without requiring a clean tree
- **AND** no working-tree file SHALL be discarded, stashed, or committed by the transfer

#### Scenario: Voluntary handback still requires clean checkpoint

- **WHEN** a healthy holder is asked to hand back voluntarily
- **AND** the integration worktree is dirty or a merge is in progress
- **THEN** the handback SHALL NOT proceed until the checkpoint is clean
- **AND** the refusal reason SHALL be observable

### Requirement: Observable classifications, deadlines, and refusals

The watchdog SHALL expose, per roster architect, its current classification, recorded reset deadline (when known), banner-hash/episode identity, probe budget use for the current epoch, last recovery evidence, and last refusal reason (suppressed probe/notification/handback with reason) in `status` output and structured logs (DW-024, ADR-040).

#### Scenario: Status explains why an architect is ineligible

- **WHEN** an operator runs `devweft_watchdog.py status` while an architect is quota-classified
- **THEN** the output SHALL show that architect's classification, reset deadline or `none`, banner hash prefix, probe count/budget, and the most recent refusal reason affecting it

#### Scenario: Refusals are logged deterministically

- **WHEN** the watchdog suppresses a probe, notification, or handback
- **THEN** a structured log record SHALL name the event kind, target roster name/session, classification, deadline when known, and reason code

### Requirement: Watchdog regressions are gated in CI

The deterministic unittest suite for `scripts/ops/devweft_watchdog.py` SHALL run
as a named CI gate on every pull request and push to the integration branch, so
a quota, lease, or failover regression cannot land unnoticed (DW-024, DW-022;
ADR-040; IMPL-AUDIT-04 FINDINGS F5(a)).

#### Scenario: A failing watchdog test blocks the change

- **WHEN** a change to the watchdog or its tests breaks a unittest case
- **THEN** the `watchdog` CI job SHALL fail
- **AND** the change SHALL NOT be considered green until the suite passes

#### Scenario: The gate adds no cost or nondeterminism

- **WHEN** the watchdog gate runs
- **THEN** it SHALL remain deterministic and zero-token: no AI calls, no network
  services, and no paid services

### Requirement: Correlated acknowledgement verifies recovery after the banner scrolls away

A correlated probe acknowledgement (same session, nonce and epoch) recorded at or after the anchored reset, with no later failure event, SHALL verify recovery when the architect's pane currently shows no quota banner or only the unchanged historical banner. Only a new banner with a different signature SHALL withhold verification (ADR-040, DW-010).

#### Scenario: Banner no longer visible after a post-reset acknowledgement

- **WHEN** an architect with an expired quota episode acknowledges a probe after the reset and its pane no longer contains any quota banner
- **THEN** the watchdog SHALL record `verified_ts` and SHALL NOT keep classifying it as `quota`

#### Scenario: New banner after acknowledgement

- **WHEN** the pane shows a quota banner whose signature differs from the recorded episode
- **THEN** the watchdog SHALL NOT record verification from that acknowledgement

#### Scenario: Holder's epoch acknowledgement after the reset

- **WHEN** the current holder (never probed) acknowledged its epoch at or after its anchored reset, with no later failure and no new banner
- **THEN** the watchdog SHALL treat that acknowledgement as correlated recovery evidence, record `verified_ts`, and SHALL NOT fail the holder over as `quota`

### Requirement: Held deliveries are surfaced to the lease holder

When Agent Manager reports a tracked watchdog message (activation, continuation
wake-up, standby, handback-request, or probe) as `held`, the watchdog SHALL
surface a durable `held-delivery` finding to the current lease holder naming the
affected session, the queued message id, and the held reason when available,
instead of silently waiting (ADR-039, ADR-040, DW-010, DW-024).

#### Scenario: Persisted held activation is reported with its session and message id

- **WHEN** a tracked activation message id is reported `held` by `message-status`
- **THEN** the assessment SHALL include a `held-delivery` finding and `status`
  SHALL list the held delivery with its session, message id, and delivery key

#### Scenario: Held continuation wake-up is reported, not only waited on

- **WHEN** the holder's continuation wake-up message is reported `held`
- **THEN** the holder SHALL receive the `held-delivery` finding through the normal
  findings/notification path, not only a log line

#### Scenario: Held reason is shown when available

- **WHEN** the `message-status` result for a held message carries a reason
- **THEN** the finding and `status` entry SHALL include that reason text

#### Scenario: Unacknowledged holder is still reported

- **WHEN** the only held delivery is an activation for a holder who has not yet
  acked the current epoch
- **THEN** the held finding SHALL still be surfaced and visible in `status`,
  never gated on acknowledgement

### Requirement: Held findings are not-spammy and always clear on release

Each held delivery SHALL produce at most one surfaced episode: a transient
`held` report SHALL NOT wake the holder, and the finding SHALL clear
automatically when the delivery leaves `held` (ADR-039, ADR-040, DW-024).

#### Scenario: Transient held does not wake

- **WHEN** a message is reported `held` once and then promptly delivers
- **THEN** no `held-delivery` notification SHALL have been sent for it

#### Scenario: Parked held wakes once per message

- **WHEN** a tracked message stays `held` across repeated passes
- **THEN** exactly one `held-delivery` finding episode SHALL be surfaced per
  message, with no repeat while it remains held

#### Scenario: Release clears the finding

- **WHEN** a held message is later reported `delivered` or `answered`
- **THEN** its `held-delivery` finding and `status` entry SHALL clear and no
  further held wake SHALL be sent for that message

#### Scenario: Dropped held delivery clears without a stuck alert

- **WHEN** a held message becomes `dropped`
- **THEN** the held finding SHALL clear and the existing terminal-delivery
  handling alone SHALL govern what happens next

### Requirement: No resend or dialog action while held

While a tracked delivery is `held`, the watchdog SHALL NOT resend that message,
queue a duplicate copy, or answer the blocking dialog; a held wake-up SHALL NOT
be sent to the very session whose pane holds the message (ADR-039, ADR-040).

#### Scenario: Held activation is never resent

- **WHEN** an activation message is `held` and the ack deadline passes
- **THEN** no duplicate activation SHALL be sent to that session; the existing
  ack-deadline/failover rules alone SHALL govern transfer

#### Scenario: Held continuation is never duplicated

- **WHEN** the continuation wake-up is `held` past its ack deadline
- **THEN** the continuation SHALL NOT be resent while it remains held

#### Scenario: Held finding is not posted to the blocked session

- **WHEN** the current holder's own pane is holding the delivery
- **THEN** the held finding SHALL be surfaced in `status`/logs and any holder
  notification SHALL be recorded as refused with its reason, not queued behind
  the same dialog

### Requirement: Held surfacing is honest under unknown delivery

A refresh that cannot reach Agent Manager SHALL neither create nor clear a held
finding, and a held record SHALL remain surfaced on its last proven state
(ADR-040, DW-024).

#### Scenario: Unreachable manager preserves the last verdict

- **WHEN** `message-status` returns `unknown` for a message previously reported
  `held`
- **THEN** the held finding SHALL remain surfaced and SHALL NOT be cleared

#### Scenario: Held record without a message id still surfaces

- **WHEN** a tracked delivery is recorded `held` but has no usable message id
- **THEN** the finding SHALL still name the affected session and delivery key,
  with the message id shown as unavailable rather than omitted silently

### Requirement: Working candidate is probed via queued delivery

The watchdog SHALL admit a higher-priority roster member that is `working` with quota history (reset passed) to the existing bounded per-target per-epoch probe, and SHALL deliver that probe only via Agent Manager queued `send`, never direct `type` or keys, so it is received at the next rest (ADR-040, DW-010).

#### Scenario: Working primary receives a queued bounded probe

- **WHEN** a backup holds an acked lease and a higher-priority member with quota history is `working` with its reset passed, no new banner, and probe budget remaining
- **THEN** the planner SHALL emit exactly one bounded `probe-primary` for that member
- **AND** the probe SHALL be sent via queued `send` (via=`send`), never via direct `type`

#### Scenario: Working candidate is not re-probed inside the interval or over budget

- **WHEN** a probe for the working member was sent inside `probe_interval_s`, or the per-epoch budget is spent
- **THEN** the planner SHALL NOT emit another probe for that member in that pass

### Requirement: Sustained working verifies recovery without a new banner

When a quota-history member's reset has passed, it has been classified `available` while `working` for at least `handback_stable_s`, shows no new quota banner, and has no later failure event, the watchdog SHALL record `verified_ts` and classify it `available`, making it eligible for handback (ADR-040, DW-010).

#### Scenario: Sustained working primary with no new banner is verified and hands back

- **WHEN** the primary has quota history with a passed reset, has been working/`available` for at least `handback_stable_s`, and shows no quota banner or only the unchanged historical banner
- **THEN** the watchdog SHALL record `verified_ts`, classify it `available`, and the ordered handback path SHALL proceed

#### Scenario: Working primary showing a new banner is not verified

- **WHEN** the pane shows a quota banner whose signature differs from the recorded episode
- **THEN** the watchdog SHALL NOT record verification from sustained working
- **AND** SHALL classify the member according to the new episode

#### Scenario: Brief working does not verify

- **WHEN** the member has been working/`available` for less than `handback_stable_s` since its last failed class
- **THEN** the watchdog SHALL NOT verify recovery from sustained working alone

### Requirement: Instruction revision digest

The watchdog SHALL compute a deterministic sha256 digest over `AGENTS.md`, `docs/planning/MASTER-PROGRAMME.md`, `docs/operations/ARCHITECT-HANDOVER.md`, and `docs/operations/WORKER-PROCEDURE.md` in that fixed order, where each file contributes its relative path and file bytes (DW-010, ADR-040).

#### Scenario: Digest is stable and order-fixed

- **WHEN** `instructions digest` runs twice on an unchanged tree
- **THEN** both runs print the identical aggregate digest
- **AND** each of the four files is listed with its own sha256

#### Scenario: Digest changes when any listed file changes

- **WHEN** any one of the four listed files changes by one byte
- **THEN** the aggregate digest differs from the digest of the unchanged tree
- **AND** only that file's per-file hash differs

### Requirement: Instructions digest command is read-only

`python3 scripts/ops/devweft_watchdog.py instructions digest` SHALL print the aggregate digest and per-file hashes without writing the lease file, watchdog state, or any Agent Manager record (DW-024, ADR-040).

#### Scenario: Digest command writes nothing

- **WHEN** `instructions digest` runs against a scratch watchdog home
- **THEN** no lease file is created or modified
- **AND** the command exits 0

### Requirement: Lease ack records acknowledged instructions

`lease ack --instructions <digest>` SHALL record lease field `acked_instructions` equal to the supplied digest alongside `acked_epoch`; `lease ack` without the argument SHALL leave `acked_instructions` unset (ADR-040, DW-010).

#### Scenario: Ack with instructions records the digest

- **WHEN** the current holder runs `lease ack --instructions <current-digest>`
- **THEN** the lease file contains `acked_instructions` equal to that digest
- **AND** `acked_epoch` equals the current epoch

#### Scenario: Legacy ack without instructions still works

- **WHEN** the current holder runs `lease ack` with no `--instructions` argument
- **THEN** the ack succeeds and `acked_epoch` equals the current epoch
- **AND** `acked_instructions` remains unset or null

### Requirement: Lease check and status report instruction match

For the current holder, `lease check` and `status` SHALL report whether `acked_instructions` matches the current tree digest: `matched`, `mismatch`, or `not acknowledged` when no digest was acked (DW-024, ADR-040).

#### Scenario: Matching ack is reported as matched

- **WHEN** the holder acked the current digest and no listed file has changed
- **THEN** `lease check` for the holder reports instructions matched
- **AND** `status` reports the same state for the lease holder

#### Scenario: Legacy ack is reported but not punished

- **WHEN** the holder acked without `--instructions`
- **THEN** `lease check` and `status` report `instructions: not acknowledged`
- **AND** the holder keeps full architect authority with no failover, revocation, or fencing on that ground alone

#### Scenario: Stale ack is reported as mismatch

- **WHEN** the holder acked a digest and a listed file has since changed
- **THEN** `lease check` and `status` report instructions mismatch naming the changed files

### Requirement: Bounded mismatch notice, never failover

On a digest mismatch the watchdog SHALL send the holder exactly one bounded notice per new digest through the existing queued notify path with no keys, text "instructions changed since your ack: re-read <changed files> and re-ack"; mismatch alone SHALL NOT fail over, revoke, or fence the lease (ADR-040, DW-010, DW-024).

#### Scenario: Exactly one notice per new digest

- **WHEN** the holder's acked digest differs from the current tree digest and the watchdog assesses repeatedly
- **THEN** exactly one mismatch notice is queued to the holder for that new digest
- **AND** no further notice is sent for the same digest on later passes

#### Scenario: Mismatch never fails over

- **WHEN** the holder's acked digest differs from the current tree digest and the holder is otherwise healthy
- **THEN** no transfer, handback, freeze, or no-architect action is planned for the holder on mismatch grounds
- **AND** the lease epoch and holder are unchanged

#### Scenario: Re-ack clears the mismatch

- **WHEN** the holder runs `lease ack --instructions <current-digest>` after a mismatch notice
- **THEN** `lease check` and `status` report instructions matched
- **AND** no further mismatch notice is sent for that digest

### Requirement: Lease holder integrates through a checked git helper
A standby architect holding the lease SHALL commit, merge and push through a helper installed outside the repository. The helper SHALL require the caller to hold the lease with matched instructions. It SHALL allow only add, commit, no-fast-forward merge, and non-force push of `dev` or `website`, on those branches or `task/*`, never `main`. (OA-23, R-B05, ADR-040)

#### Scenario: Force push refused
- **WHEN** the lease holder runs the helper's push with `--force`, `main`, or an extra refspec
- **THEN** the helper refuses before running git

### Requirement: Architect-authored dispatch list

The watchdog SHALL keep a machine-local dispatch list of existing IMPL tasks with slug, branch and worktree under the configured worktrees root, editable only through validated `dispatch add|list|remove|pause|resume` commands. It SHALL launch nothing that is not on the list (ADR-039).

#### Scenario: Invalid entry is refused

- **WHEN** `dispatch add` names an unknown or done task, a worktree outside the worktrees root, or a malformed slug or branch
- **THEN** the command exits non-zero and the list is unchanged

### Requirement: Resource-gated automatic launch

In active, unpaused mode with a valid lease, each check SHALL launch at most one OpenCode worker on `omniroute/coding-free-fallback`, for the oldest dispatch entry whose IMPL task is pending with dependencies done. It SHALL launch only when memory is normal after the per-worker reserve, the 1-minute load is below the CPU count, live workers are below `max_workers`, and the launch spacing has elapsed.

#### Scenario: Low memory defers launch

- **WHEN** free memory minus the worker reserve is below the reduce threshold
- **THEN** no worker is launched and status records the memory deferral reason

#### Scenario: Eligible task launches with the fixed route

- **WHEN** all gates pass and an eligible entry exists
- **THEN** the watchdog creates the worktree from `dev` if missing and spawns exactly one OpenCode worker on the free route with the standard worker prompt

### Requirement: Worker continuation without the architect

The watchdog SHALL relaunch a dispatched task that returned to pending and revive a session that ended while holding its unfinished claim, at most twice per task, then escalate to the lease holder. It SHALL never claim, release or finish tasks, and SHALL continue while the holder is unavailable (WORKER-PROCEDURE § Recovery).

#### Scenario: Released task continues

- **WHEN** a worker released its task with a progress note and its session ended
- **THEN** a new worker is launched in the same worktree with the continuation prompt

#### Scenario: Recovery limit escalates

- **WHEN** a task has used two relaunches or revives and stalls again
- **THEN** the entry is marked escalated and the holder is notified once

### Requirement: Idle sessions release resources

The watchdog SHALL stop worker sessions named `impl-*` that hold no unfinished claim and have not been working for the idle grace period. It SHALL never stop architect sessions, terminals or a working session holding an unfinished claim.

#### Scenario: Architect sessions are never stopped

- **WHEN** an architect or backup-architect session is idle
- **THEN** idle release does not stop it

### Requirement: Spawned worker model is verified before work proceeds

After spawning a worker, the watchdog SHALL verify within a bounded wait that the session runs `omniroute/coding-free-fallback`, using the exact model label shown for the session; an unobservable model after the wait SHALL NOT pass. A spawn-phase mismatch SHALL be retried automatically once; a repeat escalates (ADR-039, ADR-040).

#### Scenario: Correct model verified

- **WHEN** a spawned worker session shows the `omniroute/coding-free-fallback` label
- **THEN** the launch stands and the worker proceeds

#### Scenario: Wrong model fails closed

- **WHEN** a spawned worker session shows any other model label, or no label within the bounded wait
- **THEN** the watchdog kills and archives that session and logs `dispatch-model-mismatch` with the observed model before any retry

#### Scenario: First spawn mismatch retries once

- **WHEN** the first model mismatch of a dispatch entry happens at spawn
- **THEN** the entry returns to the queue and relaunches through the normal launch gates, and the architect is told once that it is retrying

#### Scenario: Mismatch notifies the architect once and spends recovery

- **WHEN** a second model mismatch on the same entry is handled
- **THEN** the entry is escalated with no relaunch, the lease holder is notified once, and every mismatch counts toward the task recovery limit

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

### Requirement: A worker holding several claims is reported

The watchdog SHALL report, once per session and task set, any non-architect session that holds more than one in-progress non-REVIEW task, naming the tasks; it SHALL NOT release, claim or finish tasks itself (ADR-039).

#### Scenario: Two claims by one worker

- **WHEN** a worker session holds two in-progress IMPL tasks
- **THEN** the lease holder receives one `multi-claim` notice naming both tasks, and it is not repeated while the set is unchanged

#### Scenario: Architect review claims are exempt

- **WHEN** the lease holder holds several REVIEW tasks
- **THEN** no `multi-claim` notice is raised

### Requirement: Provider capacity errors are transient for workers

When an errored, finished or idle worker's recent output lines end in a provider capacity error (413, 429, request too large, all models failed, rate limit or quota), the watchdog SHALL NOT count a recovery attempt; it SHALL nudge the worker to continue at most once per 10 minutes for at most one hour, then apply normal recovery. Prompt-box padding SHALL NOT hide the error.

#### Scenario: Oversized request on a free route

- **WHEN** a worker holding an IMPL task is errored with "[413]: Request too large"
- **THEN** no `worker-failed` notice is sent, the worker receives one continue nudge, and no recovery attempt is counted

#### Scenario: Idle after a failed compaction switch

- **WHEN** a worker holding an IMPL task is idle and its last output lines, above the prompt box, show a 413 compaction error
- **THEN** no `worker-idle-holding` notice is sent and the worker receives one continue nudge

#### Scenario: Provider error persists for an hour

- **WHEN** the same worker is still errored with a provider error one hour later
- **THEN** the wait expires and the normal `worker-failed` recovery applies

### Requirement: Free fallback models are accepted at runtime

The runtime worker model check SHALL accept, besides the dispatch model and the listed fallback labels, any model whose footer label ends in "(Free)"; the spawn check SHALL remain strict and local models SHALL still fail closed.

#### Scenario: Worker rescued onto a free model

- **WHEN** the failover plugin moves a running worker to a model labelled "Big Pickle (Free)"
- **THEN** the watchdog does not report a model mismatch

### Requirement: A refused duplicate nudge is not a recovery

When the agent manager refuses a revive nudge to a live holder as an identical message, the watchdog SHALL NOT count it as a recovery attempt.

#### Scenario: Duplicate nudge refused

- **WHEN** the watchdog nudges a running holder and the send is refused with "identical message"
- **THEN** the task's revive count is unchanged

### Requirement: Lease check runs on native Windows
`devweft_watchdog.py lease check` SHALL run on native Windows using a portable exclusive file lock (`fcntl.flock` on Linux and macOS, `msvcrt.locking` on Windows) with the same lease semantics; supervisor commands that need `/proc`, POSIX signals or managed terminals MAY remain Linux/macOS only. (ADR-040, ADR-023)

#### Scenario: Lease check on Windows
- **WHEN** an architect runs `python scripts/ops/devweft_watchdog.py lease check` on native Windows with no lease file
- **THEN** the script imports without `fcntl` and reports that no lease file exists, exit 0

#### Scenario: Linux locking is unchanged
- **WHEN** the watchdog runs on Linux
- **THEN** lease and run locks use `fcntl.flock` exactly as before, and the CI watchdog unit tests pass
