## ADDED Requirements

### Requirement: Windows Terminal renders truecolor
The TUI SHALL treat a Windows Terminal session (`WT_SESSION` set) as truecolor-capable, so Windows users get the same palette as Linux terminals that advertise `COLORTERM=truecolor`; `NO_COLOR` SHALL still force plain text. (DW-003; ADR-020, ADR-023)

#### Scenario: Windows Terminal without COLORTERM
- **WHEN** `WT_SESSION` is set and `COLORTERM` and `TERM` are unset
- **THEN** the colour depth is truecolor

#### Scenario: NO_COLOR wins in Windows Terminal
- **WHEN** `WT_SESSION` and `NO_COLOR` are both set
- **THEN** the colour depth is none and no colour sequence is emitted
