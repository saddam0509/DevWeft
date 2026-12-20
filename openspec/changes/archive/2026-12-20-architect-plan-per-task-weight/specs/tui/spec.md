## ADDED Requirements

### Requirement: The TUI architect plan supports a per-task weight

The TUI architect plan overlay SHALL accept a task weight (via an optional token in the palette text, e.g. `architect heavy`) and render the plan for that weight. Pressing `w` in the overlay cycles to the next weight and refetches the plan. When no weight is given it defaults to `standard`. (ADR-020)

#### Scenario: A weight token selects that plan

- **WHEN** the user confirms `architect heavy` in the palette
- **THEN** the overlay shows the plan for the `heavy` weight