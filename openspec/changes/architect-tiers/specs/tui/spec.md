# TUI delta

## ADDED Requirements

### Requirement: The TUI shows the architect plan

The TUI SHALL offer a read-only architect-plan overlay from the palette
(`architect`) over `GET /v1/architecture`. It SHALL show the active architect
(primary or backup), its model, the model step for the task weight and the
hand-back time when a backup is active. Esc SHALL close the overlay. An unwired
or failed read SHALL show an honest message, never invented data. (PRD DW-011)

#### Scenario: The backup and its hand-back are visible

- **WHEN** the plan reports a backup architect with a hand-back time and the
  overlay is opened
- **THEN** the lines name the backup, its model, the step and the hand-back time

#### Scenario: The overlay closes with Esc and writes nothing

- **WHEN** the overlay is open and Esc is pressed
- **THEN** it closes, and no store or config write happens
