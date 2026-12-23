# Chat streaming

## Why
Owner request (2026-12-24): "add streaming chat replies". The Chat & spec page waits for the whole model reply before showing anything, so a slow local model looks frozen. Traces to PRD DW-021 (web UI), DW-011 (free-only cost policy), ADR-019 (inert rendering, strict CSP) and ADR-036 (OpenSpec).

## What Changes
- Additive API: `POST /v1/ideation/sessions/:id/messages?stream=1` answers `text/event-stream` with `delta` {text}, `done` {message, session, messages} and `error` {code, message} events. The plain route is unchanged (TUI, CLI and tests use it).
- http-openai asks the provider for `stream: true` and forwards each content delta; a provider that answers JSON gives one delta. native-cli and http-anthropic deliver the whole reply as one delta at the end (no CLI argv change).
- Same free-only gate, user-turn de-duplication and assistant storage (once, full text, only on success). Failures before any text keep their JSON status; a client disconnect aborts the provider call and stores no assistant turn.
- Web: the assistant bubble grows as text arrives (safe Markdown renderer), a Stop button aborts, errors keep Retry/Dismiss, auto-scroll only near the bottom, and JSON/404/501 answers fall back to the plain call.

## Impact
- Specs: client-api (ADDED streamed ideation reply), web-ui (ADDED streaming chat reply).
- Code: packages/devweft/src (ideation/index.ts, ideation/seam.ts, api/api.ts, api/ideation-stream.test.ts); packages/web/src (ideation.ts, ideation-panel.tsx; test/chat-streaming.test.ts).
- No new dependency.
