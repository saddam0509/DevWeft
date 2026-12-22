## MODIFIED Requirements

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

## ADDED Requirements

### Requirement: A refused duplicate nudge is not a recovery

When the agent manager refuses a revive nudge to a live holder as an identical message, the watchdog SHALL NOT count it as a recovery attempt.

#### Scenario: Duplicate nudge refused

- **WHEN** the watchdog nudges a running holder and the send is refused with "identical message"
- **THEN** the task's revive count is unchanged
