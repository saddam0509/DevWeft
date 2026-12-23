## 1. Server
- [x] 1.1 Stream hooks in `requestIdeationReply` (http-openai SSE parse, JSON fallback, one delta for other adapters, abort signal)
- [x] 1.2 `sendMessageStream` on the ideation seam with the same gate and storage rules
- [x] 1.3 `?stream=1` on the messages route: lazy SSE open, delta/done/error events, redaction, keep-alive, disconnect abort
- [x] 1.4 Tests: ordered deltas + stored concatenation, JSON fallback, policy refusal with zero calls, provider errors, disconnect abort

## 2. Web
- [x] 2.1 `streamIdeationMessage` client (fetch body reader, JSON and 404/501 fallback)
- [x] 2.2 Growing Markdown bubble, Stop button, near-bottom auto-scroll, Retry/Dismiss on errors
- [x] 2.3 Web tests for the SSE reader, client fallbacks and the panel wiring

## Verification
- [x] Lead architect, Chrome 2026-12-24, local Ollama (qwen3:4b): reply grows live, Stop shows "Reply stopped." and stores no assistant row; full reply stored once.
