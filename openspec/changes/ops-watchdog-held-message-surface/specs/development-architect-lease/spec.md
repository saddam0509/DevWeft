# development-architect-lease delta (ops-watchdog-held-message-surface)

## ADDED Requirements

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
