# Provider accounts delta

## ADDED Requirements

### Requirement: A provider plan-limit line is a stop, never user input

The system SHALL recognise the published plan-limit messages of Claude, Codex,
Cursor, Grok, Antigravity and Gemini in worker output. A line that names a limit
and offers a purchase, upgrade or wait SHALL be marked as a disguised prompt and
treated as a provider stop. Published reset forms SHALL be resolved, and a line
with no reset SHALL report none. A line with no limit phrase SHALL NOT be a stop.
(PRD DW-006, DW-008; ADR-021, ADR-035)

#### Scenario: A purchase offer is a stop

- **WHEN** Codex prints "You've hit your usage limit. … purchase more credits or
  try again at 3:42 PM."
- **THEN** the detector reports the Codex provider, a quota-limit stop, a
  disguised prompt and the 3:42 PM reset

#### Scenario: A real question is not a stop

- **WHEN** the worker prints "Which branch should I use? Please tell me."
- **THEN** the detector reports no stop

#### Scenario: No reset time is invented

- **WHEN** Cursor prints a limit line with no time
- **THEN** the stop is reported with a null reset time

### Requirement: A detected stop pauses the matching accounts for its reset

On the first detected stop in an attempt, the system SHALL record one
`provider-stop-detected` event with the provider, kind, disguised flag, reset and
evidence, and pause every matching account until the reported reset. A stop with
no reset SHALL record the event and set no pause. (PRD DW-006, DW-008; ADR-021)

#### Scenario: The account is paused until the reset

- **WHEN** a Claude attempt prints a session limit that resets at a known time
- **THEN** one event is recorded and the matching account is paused until that
  time

#### Scenario: A repeated prompt records one event

- **WHEN** the same limit line appears again in the same attempt
- **THEN** no second event is recorded and no pause is overwritten
