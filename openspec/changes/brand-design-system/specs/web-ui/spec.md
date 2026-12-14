# Spec Delta: web-ui

## MODIFIED Requirements

### Requirement: Design-token system with checked contrast

The web UI SHALL style itself through semantic CSS custom-property tokens generated from or mechanically checked against the single canonical brand token source shared with the website and TUI (supplied Midnight/Electric/Cyan/Teal/Violet/Frost primitives, dark-first theme with selectable light theme, glass surfaces only where their composite still passes contrast, supplied spacing/radius/motion steps), with an automated contrast check asserting WCAG 2.2 AA ratios for the text/background pairs used in both themes — including status tints after mixing; state SHALL never be conveyed by colour alone (icon plus label). (DW-003, DW-021; ADR-041, ADR-019, ADR-036)

#### Scenario: Token pairs meet AA contrast
- **WHEN** the token contrast test runs over the shipped token table (now covering the shared brand pairs)
- **THEN** every text pair reports at least 4.5:1 and every non-text/large pair at least 3:1 in both dark and light themes

#### Scenario: Dark theme is the default, light theme selectable
- **WHEN** the UI loads without a stored preference
- **THEN** the dark theme applies, and the theme toggle switches to the light theme and back

#### Scenario: Token drift fails the check

- **WHEN** a shipped CSS token value differs from the canonical shared source
- **THEN** the parity/contrast check fails deterministically and names the drifting token

#### Scenario: Glass composite still passes

- **WHEN** text renders on a translucent glass panel over the shared canvas
- **THEN** the effective composite pair is present in the contrast table and meets its AA ratio

#### Scenario: Wordmark gradient meets AA
- **WHEN** the wordmark gradient stops are checked against each theme's canvas
- **THEN** both the dark (#3B82F6→#22D3EE) and light (#1D4ED8→#0E7490) gradients report at least 4.5:1 at every stop

#### Scenario: Interactive targets meet the size floor
- **WHEN** the audit script scans every reachable control at 1440 px and at 390 px
- **THEN** no enabled control measures below 40×40 px at 1440 px or below 44×44 px at 390 px (WD-03…WD-14, WD-16)
