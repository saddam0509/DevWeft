## MODIFIED Requirements

### Requirement: Training on prompts requires per-project consent, asked once at setup
The system SHALL treat a provider as may-train when the overlay states `trainsOnPrompts` is true, and SHALL treat free-tier providers with no training statement as may-train. When may-train and `ctx.project.trainingConsent` is false, the reason SHALL be `training-consent-missing` (ADR-021; DW-023).

#### Scenario: Free tier without statement needs consent
- **WHEN** a candidate has access `free-tier`, no `trainsOnPrompts` statement, and the project has not consented
- **THEN** reasons include `training-consent-missing`

#### Scenario: Overlay-stated training on an api-key provider needs consent
- **WHEN** a candidate has access `api-key` with overlay `trainsOnPrompts: true`, and the project has not consented
- **THEN** reasons include `training-consent-missing`

#### Scenario: Consent given makes the model eligible
- **WHEN** the same may-train candidate is evaluated with `project.trainingConsent` true
- **THEN** `training-consent-missing` does not appear

#### Scenario: Consent is asked once at project setup
- **WHEN** a new project is created
- **THEN** training consent is asked once and stored in the project context, and later task runs do not ask again
