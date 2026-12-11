## ADDED Requirements

### Requirement: Overlay entry and recipe endpoints expose the guided-setup contract
The API SHALL expose `POST /v1/overlay/entries`, `GET /v1/recipes`, `GET /v1/recipes/:id`, `POST /v1/recipes/:id/plan`, `POST /v1/recipes/:id/apply` and `POST /v1/recipes/import` with the scopes and shapes of UX-API-CONTRACTS. (ADR-041 decisions 3–4; ADR-018; DW-005)

#### Scenario: Recipe reads are read-scope and list the bundled set
- **WHEN** a read-scope principal lists and shows recipes
- **THEN** summaries and the full recipe are returned with the contract shapes

#### Scenario: Overlay write and recipe mutations are local-scope and human-gated
- **WHEN** a non-human or read-only principal calls an overlay or recipe mutation route
- **THEN** admission or the human-principal check refuses it and nothing is written

#### Scenario: Unknown recipe id is not found
- **WHEN** a recipe is shown, planned or applied by an unknown id
- **THEN** the route answers the standard not-found envelope and nothing is written
