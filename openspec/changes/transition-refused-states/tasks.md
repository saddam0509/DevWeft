# Tasks

- [x] 1.1 `packages/devweft/src/cli/serve.ts`: protected-approval `transition-refused` payload gains `from: task.status, to: 'approved-merge'`. Proved by `packages/devweft/src/cli/serve.test.ts` assertions on the SSE event text.
- [x] 1.2 `packages/devweft/src/tui/model.ts`: `humanEventText` omits the `from → to` pair when either endpoint is absent. Proved by `packages/devweft/src/tui/model.test.ts` sentences test (both forms pinned).
- [x] 1.3 `packages/devweft/src/tui/app.test.ts`: bounded-events harness test waits on rendered output with a bounded deadline instead of fixed sleeps (test-only; no behaviour change, no delta).
- [x] 1.4 `openspec validate transition-refused-states --strict` clean; `npm run check` green (see finish report for counts).
- Architect integration (not worker): archive this change, refresh living specs/status/handover — workers do not edit those (WORKER-PROCEDURE).
