# Spec Delta — development-architect-lease

## ADDED Requirements

### Requirement: Correlated acknowledgement verifies recovery after the banner scrolls away

A correlated probe acknowledgement (same session, nonce and epoch) recorded at or after the anchored reset, with no later failure event, SHALL verify recovery when the architect's pane currently shows no quota banner or only the unchanged historical banner. Only a new banner with a different signature SHALL withhold verification (ADR-040, DW-010).

#### Scenario: Banner no longer visible after a post-reset acknowledgement

- **WHEN** an architect with an expired quota episode acknowledges a probe after the reset and its pane no longer contains any quota banner
- **THEN** the watchdog SHALL record `verified_ts` and SHALL NOT keep classifying it as `quota`

#### Scenario: New banner after acknowledgement

- **WHEN** the pane shows a quota banner whose signature differs from the recorded episode
- **THEN** the watchdog SHALL NOT record verification from that acknowledgement

#### Scenario: Holder's epoch acknowledgement after the reset

- **WHEN** the current holder (never probed) acknowledged its epoch at or after its anchored reset, with no later failure and no new banner
- **THEN** the watchdog SHALL treat that acknowledgement as correlated recovery evidence, record `verified_ts`, and SHALL NOT fail the holder over as `quota`
