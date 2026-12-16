# website delta

## ADDED Requirements

### Requirement: Motion-gate forces entering content visible
`[data-motion-gate="paused"] *` and `[data-motion-gate="reduced"] *` SHALL force `opacity: 1 !important; transform: none !important;` so no content stays hidden behind an unfinished animation when motion is paused or reduced. (R-H20, R-N01–R-N06; ADR-019; gap-analysis-uncommitted)

#### Scenario: Paused motion shows all content
- **WHEN** `data-motion-gate="paused"` is set on the root
- **THEN** all entering content has `opacity: 1` and `transform: none`, nothing remains hidden

#### Scenario: Reduced motion shows all content
- **WHEN** `data-motion-gate="reduced"` is set on the root
- **THEN** all entering content has `opacity: 1` and `transform: none`, nothing remains hidden
