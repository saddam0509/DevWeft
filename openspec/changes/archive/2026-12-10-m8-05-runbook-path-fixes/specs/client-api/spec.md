# client-api Specification

## MODIFIED Requirements

### Requirement: SSE streams resume by event id
SSE streams SHALL use the `events` table id as the event `id`, resume with `Last-Event-ID`, and flush headers on stream open. After the synchronous replay the server SHALL send exactly one named `replay-complete` event carrying `{"lastId": <last replayed id or the resume id>}` and no `id:` line, so bounded one-shot readers can end deterministically while `onmessage` clients never see it and follower Last-Event-ID never moves (ADR-017, ADR-018; DW-024).

#### Scenario: Resume replays only missing events
- **WHEN** a client reconnects with `Last-Event-ID: <n>`
- **THEN** it receives exactly the events with id greater than `n`, after the response headers are flushed

#### Scenario: Resume after controller restart has no gap or duplicate
- **WHEN** the controller restarts and a client reconnects with its last seen event id
- **THEN** it receives each missing event exactly once, in id order, with no gap and no duplicate delivery

#### Scenario: replay-complete marker ends the replay
- **WHEN** a client opens `/v1/events` (with any resume id, including an empty replay)
- **THEN** it receives the replayed events in id order, then exactly one `event: replay-complete` frame whose data is `{"lastId": <last replayed id or the resume id>}` and which carries no `id:` line; a one-shot reader stops there, and a follower ignores it and keeps receiving live events
