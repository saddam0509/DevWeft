## ADDED Requirements

### Requirement: Roles endpoints expose and validate the roles configuration
`GET /v1/roles` (read) SHALL return `{ roles }`; `GET /v1/roles/preview` (read) SHALL return `{ preview }`; `PUT /v1/roles` (local) SHALL validate the body, write through the config write path, and return the validated `{ roles }`, refusing non-human principals without changing anything. (ADR-018; ADR-041 decision 6; DW-003)

#### Scenario: Roles read returns the effective configuration
- **WHEN** an admitted read-scope client calls `GET /v1/roles`
- **THEN** it receives `{ roles }` with the validated RolesConfig

#### Scenario: Roles preview returns who would run now
- **WHEN** an admitted read-scope client calls `GET /v1/roles/preview`
- **THEN** it receives `{ preview }` with the per-role active model and fallback reasons

#### Scenario: Roles write is human-gated and validated
- **WHEN** a non-human principal PUTs `/v1/roles`, or the body is malformed
- **THEN** the request is refused in the error envelope and the stored configuration is unchanged

#### Scenario: Unwired roles seam answers 501
- **WHEN** no roles seam is wired into the API server
- **THEN** the roles routes answer the `not-implemented` envelope, never a fabricated configuration
