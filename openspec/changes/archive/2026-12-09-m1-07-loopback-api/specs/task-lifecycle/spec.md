# Spec Delta

## MODIFIED Requirements

### Requirement: Loopback HTTP/JSON and SSE task endpoints
The system SHALL expose task endpoints over loopback HTTP/JSON (POST commands, GET reads) and SSE for live progress whose event id is the event-table id, with resume via `Last-Event-ID` and flushed headers on stream open. (ADR-018)

#### Scenario: SSE resume replays only missing events
- **WHEN** a client reconnects an SSE stream with `Last-Event-ID: <n>`
- **THEN** it receives exactly the events with id greater than `n`, and the stream opens only after headers are flushed

#### Scenario: Task status via GET
- **WHEN** a client GETs the task endpoint for an existing task id
- **THEN** it receives the task's status, lease token, expiry and attempt as JSON
