## Why

The real-agent rerun (R-K16, finding F4; `docs/research/evidence/steering-e2e-2026-12-14/RERUN-R-K16.md`) showed that a note posted to an `awaiting-review` task returned 201 but was never delivered. Notes are read only by a worker attempt, and the lifecycle lets `awaiting-review` move only to `reviewed` or `rejected`, so no attempt will ever read the note. Accepting it misleads the owner. Traces to R-H13 and R-H14, and brand guide §05 ("backed by actual controller evidence").

## What Changes

- The notes route, the web composer and the TUI accept a note only while another worker attempt can still run: `draft`, `ready`, `leased`, `running`, `checkpointed`, `blocked` or `retryable`.
- In every other state the route returns 409 `task-terminal`, and both surfaces disable steering with the reason "no further worker attempt will read a note".

## Impact

`packages/devweft/src/api/api.ts`, `packages/web/src/conversation.ts`, `packages/devweft/src/tui/conversation.ts`, `packages/devweft/src/tui/model.ts`, and their tests. No new dependency.
