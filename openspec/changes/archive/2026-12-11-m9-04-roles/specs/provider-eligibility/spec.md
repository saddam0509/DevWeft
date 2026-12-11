## MODIFIED Requirements

### Requirement: Budget amounts and per-task cost ceilings are enforced outside eligible()
The system SHALL NOT enforce budget amounts or per-task cost ceilings inside `eligible()`; `ctx.policy` carries only the spend mode and approved-unknown keys. Amount and ceiling enforcement is owned by the scheduler and, for role chains, by the roles preview composition in change `m9-04-roles` (ADR-021; DW-023).

#### Scenario: Paid model under budget has no spend reason regardless of ceiling
- **WHEN** a paid candidate is evaluated under `budget`
- **THEN** `eligible()` reports no price reason, and any ceiling decision is left to the scheduler

### Requirement: Capability fits the role
The system SHALL require `entry.tool_call === true` for role `worker` (`no-tool-calls`); SHALL require `(entry.limit.context ?? 0) >= ctx.minContext` (`context-too-small`); SHALL require `entry.reasoning === true` when `ctx.requireReasoning` is set (`no-reasoning`); architects SHALL NOT be rejected for lacking tool calls by `eligible()` itself, though a role's `requireToolCalls` rule may exclude them in the roles composition (ADR-021; DW-007, DW-008).

#### Scenario: Worker needs tool calls
- **WHEN** `ctx.role` is `worker` and `entry.tool_call` is not true
- **THEN** reasons include `no-tool-calls`

#### Scenario: Architect without tool calls is allowed
- **WHEN** `ctx.role` is `architect` and `entry.tool_call` is false
- **THEN** `no-tool-calls` does not appear

#### Scenario: Small context is excluded
- **WHEN** the entry context is below `ctx.minContext`
- **THEN** reasons include `context-too-small`

#### Scenario: Missing reasoning when required
- **WHEN** `ctx.requireReasoning` is true and `entry.reasoning` is not true
- **THEN** reasons include `no-reasoning`
