# Spec Delta

## ADDED Requirements

### Requirement: Doctor report read endpoint

The system SHALL expose `GET /v1/doctor` under read scope that returns the `Platform.doctor()` report (supported flag, paths, warnings, checks with ok/warn/fail, outbound destinations) without modifying settings or files and without inventing checks outside the platform registry. (ADR-018, ADR-032, ADR-035; DW-002, DW-023, DW-024)

#### Scenario: Admitted read returns doctor report
- **WHEN** an admitted principal with read scope calls `GET /v1/doctor`
- **THEN** the response is 200 JSON containing `supported`, `paths`, `warnings`, `checks` and `outboundDestinations` matching the platform report

#### Scenario: Unadmitted caller is refused
- **WHEN** an unadmitted caller requests `GET /v1/doctor`
- **THEN** admission refuses with the standard error envelope and no doctor payload is returned

#### Scenario: Doctor endpoint is read-only
- **WHEN** `GET /v1/doctor` is called
- **THEN** no settings, roots or registered check state are modified
