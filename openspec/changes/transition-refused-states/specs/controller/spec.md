# Spec Delta

## MODIFIED Requirements

### Requirement: Controller transition chokepoint
The system SHALL change `tasks.status` only through one controller chokepoint that allows exactly the declared edges (progress and interruption/recovery) and refuses any other with an error, no status write, and a `transition-refused` event recording the attempted `{ from, to, reason }`; legal moves record a `transition` event with the store write. (PRD DW-010; ADR-014, ADR-017)

#### Scenario: Legal transition writes status and event
- **WHEN** the chokepoint is asked for a declared edge such as `draft→ready`
- **THEN** the status becomes `ready` and a `transition` event records `{ from, to }`

#### Scenario: Undeclared transition is refused
- **WHEN** any actor requests a status change not declared by the transition requirements, such as `ready→awaiting-review`
- **THEN** the request is refused, the status is unchanged and an events row records the refusal

#### Scenario: Terminal states have no outgoing edges
- **WHEN** any transition is requested from `failed` or `rejected`
- **THEN** it is refused and the row remains readable with its events

#### Scenario: Refusal event names the attempted endpoints
- **WHEN** a refusal is recorded for an attempted transition
- **THEN** the `transition-refused` event payload carries `from` (the status at refusal), `to` (the attempted status) and `reason`

## ADDED Requirements

### Requirement: Protected-approval refusal records from/to
The serve-layer protected-merge approval refusal (ADR-028) SHALL record a `transition-refused` event with `from` = the task's current status, `to` = `approved-merge` and `reason` = `protected-approval-unavailable`, matching every controller refusal. (ADR-014, ADR-017, ADR-028)

#### Scenario: Protected approval refused with endpoints recorded
- **WHEN** any client posts to `approve-merge` on an existing task
- **THEN** the response is refused unchanged and the recorded `transition-refused` event carries `from`, `to: approved-merge` and the reason

### Requirement: Renderers never fabricate unknown states
Event renderers SHALL show a refusal's `from → to` pair only when the event carries both endpoints; a refusal without them SHALL render its reason alone, never `? → ?`. (PRD DW-024; ADR-020)

#### Scenario: Refusal without endpoints renders reason only
- **WHEN** a `transition-refused` event carries a reason but no `from`/`to`
- **THEN** the rendered line names the task and reason and contains no `? → ?`

#### Scenario: Refusal with endpoints renders the pair
- **WHEN** a `transition-refused` event carries `from` and `to`
- **THEN** the rendered line shows `from → to` with the reason, as before
