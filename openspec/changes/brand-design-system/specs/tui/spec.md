# Spec Delta: tui

## MODIFIED Requirements

### Requirement: Themes and no-colour rendering

The TUI SHALL offer dark, light and high-contrast themes cycled with `t`, with the dark and light palettes derived from the single canonical brand token source shared with the website and Web UI (supplied theme roles and semantic status colours mapped onto the renderer's tones, truecolor where supported with ANSI degradation), and SHALL honour `NO_COLOR` and reduced-motion by rendering without colour and without animation while keeping every status visible without colour alone (glyph plus word); the header SHALL show the text wordmark `DevWeft` and require no image or custom icon font. (DW-003, DW-021; ADR-020, ADR-041 decision 7, ADR-036)

#### Scenario: Theme cycles on t
- **WHEN** a user presses `t`
- **THEN** the theme advances dark, light, high-contrast, and the help overlay names the active theme

#### Scenario: NO_COLOR renders without colour
- **WHEN** `NO_COLOR` is set in the environment
- **THEN** no ANSI colour sequence is emitted and pane focus is still shown by the text marker

#### Scenario: PALETTE tones match the shared source

- **WHEN** the TUI tone palette is compared with the canonical token source's dark and light status/semantic values
- **THEN** each tone maps to its shared token (allowing documented truecolor→ANSI quantisation) and a drift check fails otherwise

#### Scenario: Status survives no-colour and quantisation

- **WHEN** any status renders under `NO_COLOR` or on a 16-colour terminal
- **THEN** its glyph and word label still convey the state without relying on the colour difference
