## ADDED Requirements

### Requirement: Config writes over the API are allowlisted
`PUT /v1/config/:key` SHALL require a local human principal and SHALL write only `allowedRunners`; other schema keys answer 403 and unknown keys 400. A change to `config.json` reloads the running controller; an invalid file is recorded as `config-rejected` and the old view stays. (DW-022; ADR-018, ADR-021)

#### Scenario: Spend policy refused
- **WHEN** a client puts `spendPolicy`
- **THEN** the response is 403 and nothing is written

### Requirement: Fresh event streams replay a bounded tail
An events stream opened without `Last-Event-ID` or `since` SHALL replay only the newest events (default 200, `tail` up to 10000); a resume SHALL replay everything after the given id. (DW-024; ADR-018)

#### Scenario: Fresh connection
- **WHEN** more than 200 events exist and a client connects without a resume id
- **THEN** it receives the newest 200 and then `replay-complete`
