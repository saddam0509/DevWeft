## ADDED Requirements

### Requirement: Ideation chat route switch
The controller SHALL expose `POST /v1/ideation/sessions/:id/route` at local scope. It SHALL replace a session's adapter, model, base URL, command, cost class and policy, keeping its title, project and messages. The body SHALL be parsed exactly as for session create. The free-only policy SHALL refuse paid or unknown-price routes with `403 policy-refused` before anything is stored or any provider is called. An unknown session SHALL answer 404. (DW-011; ADR-019)

#### Scenario: Switch to a free route
- **WHEN** a client posts a free native-cli route for an existing session
- **THEN** the response is 200 with the updated session and its unchanged messages

#### Scenario: Paid route refused under free-only
- **WHEN** a client posts a `paid` route with policy `free-only`
- **THEN** the response is 403 `policy-refused`, the session keeps its previous route and no provider call is made
