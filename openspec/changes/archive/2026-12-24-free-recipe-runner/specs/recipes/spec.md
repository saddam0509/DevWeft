## ADDED Requirements

### Requirement: Recipes pick a discovered, evidence-bound runner
A recipe MAY carry evidence-bound `runnerCandidates`; planning SHALL add, as an overlay change, the first candidate listed by an installed required agent in the discovery report, or SHALL name a missing item of kind `runner` with a fix. (ADR-041; ADR-021; DW-005; DW-016; DW-023)

#### Scenario: First discovered candidate becomes the runner
- **WHEN** a recipe lists candidates A then B and discovery shows the required agent installed with models listing B and A
- **THEN** the plan contains exactly one runner overlay change, for A, and no `runner` missing item

#### Scenario: No candidate is listed
- **WHEN** discovery lists none of the recipe's runner candidates (or the agent is not installed)
- **THEN** the plan contains no runner overlay change and names a missing item of kind `runner` with a fix

#### Scenario: Confirmed apply makes the runner eligible
- **WHEN** the plan is applied with `confirmOverlay: true`
- **THEN** the chosen candidate's key is in `allowedRunners` and the doctor runner check is ok

#### Scenario: Unconfirmed apply writes no runner
- **WHEN** the plan is applied without overlay confirmation
- **THEN** `allowedRunners` is unchanged and the runner change stays named in the result

#### Scenario: Candidate without public free evidence is refused at validation
- **WHEN** a runner candidate sets `claimedFree: true` without evidence text and a public evidence URL
- **THEN** recipe validation reports an issue and the recipe does not load
