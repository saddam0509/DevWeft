## ADDED Requirements

### Requirement: Streaming chat reply
The Chat & spec page SHALL send messages through the streamed reply route and show the assistant bubble as soon as the first text arrives, appending text rendered with the safe chat Markdown renderer (no raw HTML). The thread SHALL follow the growing reply only while the reader is near the bottom.

#### Scenario: Reply grows in place
- **WHEN** the first delta arrives
- **THEN** the thinking dots are replaced by an assistant bubble whose Markdown grows with each delta

### Requirement: Stopping and falling back
While a reply streams, the composer SHALL offer a Stop button that aborts the request. Errors SHALL keep the inline Retry and Dismiss actions. A JSON, 404 or 501 answer SHALL fall back to the non-streaming behaviour.

#### Scenario: Stop
- **WHEN** the user presses Stop during a reply
- **THEN** the request is aborted, no assistant turn is kept, and the error line offers Retry

#### Scenario: Older controller
- **WHEN** the controller answers the streamed send with JSON, 404 or 501
- **THEN** the page shows the reply as the non-streaming send did
