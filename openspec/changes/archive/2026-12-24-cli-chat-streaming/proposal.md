# Stream CLI chat replies

## Why
Owner 2026-12-24: "stream the CLI chat replies too". chat-streaming streamed only the http-openai adapter; native CLIs (Claude Code, OpenCode, Codex…) delivered one block at the end.

## What Changes
- On the streaming path only, a native CLI runs under `spawn` and its output is forwarded as it arrives:
  - `claude -p` gets `--output-format stream-json --include-partial-messages --verbose`; text deltas stream; the stored reply is the final `result`.
  - `opencode run` gets `--format json`; each finished text part streams (OpenCode emits whole parts, not tokens).
  - any other CLI streams raw stdout chunks.
- An explicit format flag in the configured command is respected. If a structured stream yields no text, the raw output is used. The non-streaming path (TUI, CLI) is unchanged.

## Impact
packages/devweft/src/ideation/index.ts, ideation/cli-stream.test.ts. Builds on chat-streaming.
