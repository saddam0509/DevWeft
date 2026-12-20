## ADDED Requirements

### Requirement: Setup step navigation does not overflow on phones

The web UI SHALL render the setup wizard step navigation without horizontal overflow of its container at viewport widths of 320px and 390px. Unreachable steps SHALL keep their reason available (for example via a tooltip) without inlining it into the step label. (DW-003, DW-024; ADR-019)

#### Scenario: Step nav fits the viewport

- **WHEN** the setup view is rendered at a viewport width of 390px
- **THEN** the step navigation container scrolls horizontally only when its content exceeds the container width, and no step label inlines a long reason string

### Requirement: Overview KPI values fit their cards on phones

The web UI SHALL render overview KPI values without overflowing their cards at a viewport width of 320px. (DW-003, DW-024; ADR-019)

#### Scenario: KPI value fits the card

- **WHEN** the dashboard is rendered at a viewport width of 320px
- **THEN** each KPI value stays within its card and does not overflow the viewport