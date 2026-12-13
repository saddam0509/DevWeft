# Spec Delta — development-architect-lease

## MODIFIED Requirements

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

## ADDED Requirements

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
