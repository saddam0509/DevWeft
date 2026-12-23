## ADDED Requirements

### Requirement: Streamed ideation reply
`POST /v1/ideation/sessions/:id/messages?stream=1` SHALL answer `text/event-stream` with `delta` events carrying reply text in arrival order, then one `done` event carrying the stored assistant message, or an `error` event with `code` and `message`. Failures before any reply text SHALL answer the plain route's JSON status. The plain route without `stream=1` SHALL be unchanged.

#### Scenario: OpenAI-compatible stream
- **WHEN** the http-openai provider answers an SSE body of content deltas ending in `data: [DONE]`
- **THEN** the client receives each delta in order and a `done` event whose message content equals their concatenation, and that message is the stored assistant turn

#### Scenario: Provider ignores streaming
- **WHEN** the provider answers plain JSON, or the adapter is native-cli or http-anthropic
- **THEN** the whole reply arrives as one `delta` followed by `done`

### Requirement: Streamed reply storage and policy
The streamed route SHALL apply the same free-only policy gate, user-turn de-duplication and redaction as the plain route. It SHALL store the assistant turn once, with the full concatenated text, only on success, and SHALL abort the provider request when the client disconnects.

#### Scenario: Policy refusal
- **WHEN** the session's route is refused by the free-only policy
- **THEN** the route answers 403 `policy-refused` JSON and no provider call is made

#### Scenario: Provider error
- **WHEN** the provider fails before any text, or after some deltas
- **THEN** the client receives the JSON error status, or an `error` event, and no assistant turn is stored

#### Scenario: Client disconnect
- **WHEN** the client closes the connection mid-reply
- **THEN** the provider request is aborted and no assistant turn is stored
