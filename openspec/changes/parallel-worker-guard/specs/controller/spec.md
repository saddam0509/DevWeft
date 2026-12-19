# Controller delta

## ADDED Requirements

### Requirement: A worker question is recorded; a limit is not a question

When worker output asks the user a real question, the system SHALL record one
`worker-needs-input` event per attempt with the reason and evidence. A known
provider limit line SHALL be classified as a provider stop even when it offers
an upgrade or asks a wait, and SHALL NOT be recorded as a question. Plain output
SHALL record nothing. (PRD DW-002, DW-025; ADR-021)

#### Scenario: A real question is visible

- **WHEN** a worker prints `Which branch should I use?`
- **THEN** one `worker-needs-input` event is recorded for that attempt

#### Scenario: A disguised limit is a stop

- **WHEN** a worker prints `You've hit your usage limit. Upgrade for more usage.`
- **THEN** it is classified as a provider stop, not as a question, and no
  `worker-needs-input` event is recorded

#### Scenario: Ordinary output is not a prompt

- **WHEN** a worker prints a normal progress line
- **THEN** no `worker-needs-input` event is recorded
