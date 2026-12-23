## ADDED Requirements

### Requirement: Native CLI chat replies stream
When a chat reply is requested with streaming and the session uses a native CLI, the controller SHALL forward reply text as the CLI produces it: Claude Code through its stream-json partial messages, OpenCode through its JSON text parts, and any other CLI as raw output chunks. An explicit output-format flag in the configured command SHALL be kept, the stored reply SHALL be the CLI's full reply, and the non-streaming path SHALL be unchanged.

#### Scenario: Claude Code reply streams
- **WHEN** a streaming chat message is sent on a `claude -p` session
- **THEN** the CLI runs with stream-json partial messages and each text delta reaches the page in order

#### Scenario: Unknown CLI streams raw output
- **WHEN** a streaming chat message is sent on a CLI without a known stream format
- **THEN** stdout chunks reach the page as they are printed and the stored reply is the trimmed output

#### Scenario: Plain path unchanged
- **WHEN** a chat message is sent without streaming
- **THEN** the CLI runs with its configured arguments only and the reply arrives whole
