## ADDED Requirements

### Requirement: TokenEconomizer empty state opens Setup Agent plugins

When TokenEconomizer measurements are absent, the dashboard panel SHALL offer a control labelled to open Setup > Agent plugins that switches the shell to the Setup section and presents the Agent plugins wizard step. A CLI hint MAY remain. A dead in-page hash that does not change section SHALL NOT be the sole action. (DW-006, DW-003, DW-021; ADR-041, ADR-042).

#### Scenario: Empty-state control opens the plugins step

- **WHEN** the TokenEconomizer panel has no reporting rows and the user activates “Setup > Agent plugins”
- **THEN** the shell shows the Setup section on the Agent plugins step (or equivalent labelled step) without requiring a separate nav click

### Requirement: Skip link to main content

The premium shell SHALL provide a skip link as an early focusable control that moves focus to the main content landmark. The main landmark SHALL expose a stable id targeted by that link. (DW-021; ADR-019, ADR-041; WCAG 2.2 Bypass Blocks).

#### Scenario: Skip link targets main

- **WHEN** a keyboard user tabs to the skip link and activates it
- **THEN** focus moves to the element identified as main content (`#main-content` or the documented equivalent id on `<main>`)
