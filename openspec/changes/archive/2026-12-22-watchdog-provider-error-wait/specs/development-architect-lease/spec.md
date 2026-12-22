## ADDED Requirements

### Requirement: Provider capacity errors are transient for workers

When an errored worker's screen ends in a provider capacity error (413, 429, request too large, all models failed, rate limit or quota), the watchdog SHALL NOT count a recovery attempt; it SHALL nudge the worker to continue at most once per 10 minutes for at most one hour, then apply normal recovery.

#### Scenario: Oversized request on a free route

- **WHEN** a worker holding an IMPL task is errored with "[413]: Request too large"
- **THEN** no `worker-failed` notice is sent, the worker receives one continue nudge, and no recovery attempt is counted

#### Scenario: Provider error persists for an hour

- **WHEN** the same worker is still errored with a provider error one hour later
- **THEN** the wait expires and the normal `worker-failed` recovery applies

### Requirement: Free fallback models are accepted at runtime

The runtime worker model check SHALL accept, besides the dispatch model and the listed fallback labels, any model whose footer label ends in "(Free)"; the spawn check SHALL remain strict and local models SHALL still fail closed.

#### Scenario: Worker rescued onto a free model

- **WHEN** the failover plugin moves a running worker to a model labelled "Big Pickle (Free)"
- **THEN** the watchdog does not report a model mismatch
