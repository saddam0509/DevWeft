# development-architect-lease — delta: ops-watchdog-quota-hardening

## MODIFIED Requirements

### Requirement: Durable quota-reset deadline

The watchdog SHALL anchor quota reset times to the first observation of a quota episode and SHALL NOT allow repeated polls to drift the deadline. It SHALL distinguish new errors from historical banners by tracking a hash of the banner text (ADR-040, DW-010). Reset times SHALL be held independently per roster name (Claude primary, Codex backup, native Grok tertiary) in durable state keyed by roster name, surviving a session respawn under the same roster name, so one architect's deadline never gates or ungates another architect's probe (ADR-040, DW-010).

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

The watchdog SHALL require a correlated acknowledgement for recovering a target with quota history via a probe. The acknowledgement MUST match the target's session ID and a per-probe nonce for the current epoch, and SHALL NOT confer architect authority (ADR-040, DW-010). A probe-ack SHALL count as recovery evidence only when its time is at or after that architect's recorded reset time, the banner hash is unchanged since the episode anchor, and no later Agent Manager failure event postdates the acknowledgement.

#### Scenario: Correlated probe acknowledgement records recovery

- **WHEN** the watchdog issues a probe to a quota-history target for the current epoch
- **AND** that exact session runs `lease probe-ack --nonce <nonce>`
- **AND** the acknowledgement time is at or after the recorded reset time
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

## ADDED Requirements

### Requirement: Confirmed quota overrides a `working` report

The watchdog SHALL classify a roster architect with a confirmed quota episode as `quota` while the episode's deadline has not been cleared by correlated recovery evidence, even when Agent Manager reports the session as `working`. A worker message, a wake-up, or a bare `working` transition SHALL NOT clear a confirmed quota episode (ADR-040, DW-010).

#### Scenario: Codex quota while Agent Manager reports working

- **WHEN** Codex has a confirmed quota episode with a recorded future reset
- **AND** Agent Manager reports the Codex session status as `working`
- **AND** no correlated post-reset recovery evidence exists
- **THEN** the watchdog SHALL classify the Codex architect as `quota`, not `available`
- **AND** the Codex architect SHALL NOT be eligible for failover, handback, or recovery activation on that `working` report alone

#### Scenario: Worker message does not clear confirmed quota

- **WHEN** a worker or watchdog message is delivered to a quota-classified architect
- **AND** the architect subsequently reports `working`
- **THEN** the classification SHALL remain `quota` until correlated recovery evidence is recorded

#### Scenario: Confirmed quota clears only on correlated recovery

- **WHEN** the architect's reset time has passed
- **AND** a correlated probe acknowledgement (matching session ID, nonce, current epoch, ack at/after reset, unchanged banner hash, no later failure event) is recorded
- **THEN** the watchdog MAY classify the architect as `available` and preserve that verification across the epoch change caused by handback

#### Scenario: Ordinary working session without quota history

- **WHEN** a roster architect with no quota history reports `working`
- **THEN** the watchdog SHALL classify it as `available` as before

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

The watchdog SHALL NOT send an availability probe to a quota-history architect before that architect's own recorded reset time, and SHALL NOT probe on the basis of a missing or unparsable reset (ADR-040, DW-010). Probes SHALL remain bounded per target and epoch by count and interval, and a due reset SHALL make the next probe due without resetting the per-epoch budget (ADR-040).

#### Scenario: Probe gated until own reset passes

- **WHEN** an architect has a recorded future reset deadline
- **THEN** the planner SHALL emit no probe for that architect in any pass before the deadline

#### Scenario: Missing reset does not authorise an early probe

- **WHEN** an architect is quota-classified with no recorded reset deadline
- **THEN** the watchdog SHALL NOT probe it as quota recovery on that evidence alone
- **AND** the gate SHALL be observable as a refusal reason in `status`/logs

#### Scenario: Probe budget remains bounded after reset

- **WHEN** a reset passes and a probe becomes due
- **THEN** at most one probe SHALL be outstanding per configured interval and the per-epoch probe budget SHALL still apply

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
