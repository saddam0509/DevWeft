# controller delta

## MODIFIED Requirements

### Requirement: Controller transition chokepoint
The system SHALL change `tasks.status` only through one controller chokepoint that allows exactly the declared edges (progress, interruption/recovery and owner-command edges of task-lifecycle) and refuses any other with an error, no status write, and a `transition-refused` event recording the attempted `{ from, to, reason }`; legal moves record a `transition` event with the store write. (PRD DW-010; ADR-014, ADR-017)

#### Scenario: Legal transition writes status and event
- **WHEN** the chokepoint is asked for a declared edge such as `draft→ready`
- **THEN** the status becomes `ready` and a `transition` event records `{ from, to }`

#### Scenario: Undeclared transition is refused
- **WHEN** any actor requests a status change not declared by the transition requirements, such as `ready→awaiting-review`
- **THEN** the request is refused, the status is unchanged and an events row records the refusal

#### Scenario: Terminal states have no outgoing edges
- **WHEN** any transition is requested from `failed`, `rejected` or `cancelled`
- **THEN** it is refused and the row remains readable with its events

#### Scenario: Refusal event names the attempted endpoints
- **WHEN** a refusal is recorded for an attempted transition
- **THEN** the `transition-refused` event payload carries `from` (the status at refusal), `to` (the attempted status) and `reason`

## ADDED Requirements

### Requirement: Owner lifecycle commands
The controller SHALL expose owner commands (cancel, hold, release-hold, pause, retry, request-changes, edit, delete) that each append a `task-command` audit event (actor, command, from→to, reason) in the same transaction as the state change, and refuse inapplicable commands naming the current state. (DW-009, DW-010, DW-024; ADR-017; task-lifecycle-controls)

#### Scenario: Cancel of a running task stops the attempt first
- **WHEN** an owner cancels a `running` task
- **THEN** the live attempt is stopped through the dispatcher's stop seam, the lease is released, the task is `cancelled` with its branch and checkout kept, and exactly one transition is recorded

#### Scenario: Retry and request-changes create linked follow-ups
- **WHEN** an owner retries a `failed`/`rejected`/`cancelled` task or requests changes on an `awaiting-review` task
- **THEN** a new task `<old>-r<N>` is created with `retryOf` set, attempts reset, the original dependencies kept, and the original stays terminal for audit
