## ADDED Requirements

### Requirement: Phone content keeps a readable gutter

At phone widths (<=720px) the main content SHALL have at least `--space-3` horizontal padding on each side plus any safe-area inset, so cards never touch the screen edge. (DW-003, DW-021; ADR-041, ADR-019)

#### Scenario: Overview cards clear the screen edge at 390px

- **WHEN** the viewport is 390px wide and Overview is shown
- **THEN** the leftmost card edge is at least `--space-3` (12px) from the screen edge, with the bottom bar and 2x2 tile grid unchanged
