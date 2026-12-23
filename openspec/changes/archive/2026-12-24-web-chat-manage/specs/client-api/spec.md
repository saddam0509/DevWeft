## ADDED Requirements

### Requirement: Ideation chat rename
The controller SHALL expose `POST /v1/ideation/sessions/:id/title` at local scope with body `{ title }`. The title SHALL be trimmed and SHALL be 1–120 characters, otherwise the response SHALL be `400 bad-request`. A valid title SHALL replace the session title and keep its route and messages. An unknown session SHALL answer 404. (DW-021; ADR-019)

#### Scenario: Rename a chat
- **WHEN** a client posts `{ "title": "  Habit tracker ideas  " }` for an existing session
- **THEN** the response is 200 and the session title is `Habit tracker ideas` with its route unchanged

#### Scenario: Empty or long title refused
- **WHEN** a client posts a blank title or one longer than 120 characters
- **THEN** the response is 400 and the title is unchanged

### Requirement: Ideation chat delete
The controller SHALL expose `DELETE /v1/ideation/sessions/:id` at local scope. It SHALL delete the session and all its messages in one transaction and SHALL NOT delete or change any file in the project (saved BRS, drafted OpenSpec change). An unknown session SHALL answer 404. (DW-021)

#### Scenario: Delete a chat
- **WHEN** a client deletes an existing session
- **THEN** the response is 200, the session and its messages are gone, other sessions keep their messages and project files remain

#### Scenario: Delete an unknown chat
- **WHEN** a client deletes a session id that does not exist
- **THEN** the response is 404

### Requirement: Ideation retry without a duplicate turn
`POST /v1/ideation/sessions/:id/messages` SHALL NOT store the user turn again when the session's last stored message is a user turn with the same content (a retry after a provider error). It SHALL then request the reply for the existing turn. (DW-021)

#### Scenario: Retry after a provider error
- **WHEN** a message fails at the provider and the client sends the same content again
- **THEN** the transcript holds that user turn once, followed by the assistant reply
