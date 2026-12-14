# tui-inspector Specification

## Purpose
Right inspector component (28–34 columns, shown at ≥120 columns) — displays NEXT ACTION, PROVIDERS, RESOURCES, and LAST UPDATE age.

## Requirements

### Requirement: Inspector sections

The inspector SHALL show NEXT ACTION, PROVIDERS (name · state · "Reset HH:MM"), RESOURCES (CPU, RAM, Temp if available else "--"), and LAST UPDATE age. Unknown values SHALL show "--", never fabricated. (DW-024; ADR-020)

#### Scenario: Inspector renders all sections
- **WHEN** the terminal is at least 120 columns wide and data is available
- **THEN** the inspector shows NEXT ACTION, PROVIDERS with reset times, RESOURCES with CPU/RAM, and LAST UPDATE age

#### Scenario: Unknown temperature
- **WHEN** machine sampling has no temperature reading
- **THEN** the inspector shows Temp as `--`

### Requirement: Inspector visibility

The inspector SHALL be visible only at widths ≥120 cols and SHALL be hidden at 80–119 cols. Focus mode at wide width SHALL hide the inspector. (DW-003, DW-024; ADR-020)

#### Scenario: Hidden below 120 cols
- **WHEN** the terminal is 100 columns wide
- **THEN** no inspector column is rendered

#### Scenario: Hidden in focus mode
- **WHEN** focus mode is active at 160 cols
- **THEN** the inspector is hidden and the tree fills the width
