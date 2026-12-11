# Proposal: M9-07 load cap hysteresis; never starve dispatch

## Why

On a busy shared machine the load-based concurrency cap flaps and can
starve dispatch entirely (GitHub #89). Verified in
`packages/devweft/src/device/recommend.ts`: whenever the one-minute load
average per CPU reaches 0.9, `recommendWorkers` caps the recommendation at
the *currently running* count — which is 0 when nothing runs — and it does
so instantly, on a single reading. The controller
(`controller/controller.ts` `announceCapacity`) records a
`concurrency-changed` event whenever the value changes, so on an 8-core
machine sitting at load 7–9 the effective cap alternates between 0
("CPU load … is at or above 0.9; capped at 0 running attempt(s)") and the
configured cap ("configured maxWorkers cap (2) is the binding constraint")
every few seconds. While the cap is 0, nothing leases, so
`cli/project-e2e.test.ts` ("runbook owner path … launches a worker") times
out whenever the host is loaded (full suite, other workers), and the flood
fills `logs --events`, the TUI and SSE.

## What Changes

- **Hysteresis in the device load cap (DW-016; DW-021; ADR-023):** the load
  cap engages only after load per CPU stays at or above the high threshold
  (default 0.9) for a sustained window (default 30 s), and releases only
  after load stays below the low threshold (default 0.75 per CPU) for a
  sustained window (default 30 s). The cap state therefore cannot flip
  faster than the window, and the effective `workers` value cannot flap.
  A new stateful tracker (`createLoadCapTracker`) in `device/` consumes
  `(load1, cpus, nowMs)` readings; thresholds and windows are injectable
  for tests, and the clock is injectable so tests are deterministic.
- **Never starve dispatch:** while the load cap is engaged the
  recommendation is floored by the running count but never below 1, so one
  attempt always runs and a busy shared machine still progresses — the cap
  limits only *additional* parallel attempts. This applies to
  `recommendWorkers` itself, which can no longer return 0.
- **Event hygiene (M8-05 rule):** `concurrency-changed` continues to be
  recorded only when the effective cap actually changes after the
  hysteresis — once per change, never per tick. The hysteresis is what
  makes the effective cap stable; the scheduler does not otherwise change.
- **Serve wiring:** `ServeHandler` owns one tracker per handler, feeds it
  on every `capacity()` call, and exposes it through injectable options so
  tests can drive a fake load source and a fake clock. The pure
  `recommendWorkers` also gains an injectable `loadHigh`/`loadLow`
  thresholds and an injectable `loadCapEngaged` flag so the recommendation
  is testable without timing. `GET /v1/device` keeps rendering the raw
  recommendation (it reports, it does not schedule).
- **End-to-end coverage under simulated load:** the runbook e2e test
  spawns the real `devweft serve`; a `DEVWEFT_LOAD1_OVERRIDE` environment
  seam in the serve probe factory lets the test pin a high load reading
  (per-CPU ≥ 0.9, sustained) on the real host without touching the real
  CPU, proving a worker still launches — and no flapping events appear.

## Out of Scope

- `packages/devweft/src/controller/**` scheduler logic beyond reading the
  already-hysteresis-adjusted `capacity()` value (the existing
  once-per-change `announceCapacity` rule stands unchanged).
- RAM/CPU-count bounds, the `maxWorkers` config key, presets, and the
  override clamp — unchanged.
- Making the thresholds/window user config keys; they are code defaults
  with test injection only (spec documents the defaults).
- Any store schema, event-kind, or API-shape change.

## Capabilities

### Modified Capabilities

- `device-profile`: adds the requirement "Load cap uses hysteresis and
  never starves dispatch" — sustained-window engage/release with separate
  thresholds, a floor of 1 running attempt, one event per effective-cap
  change, injectable thresholds/window/clock. The existing requirements
  ("Concurrency recommendation never exceeds the configured caps",
  "Scheduler adapts live worker concurrency to the device") keep their
  text and scenarios; the high-load scenario's "does not exceed the number
  of running attempts" is satisfied by the new floor of 1 when running is
  0 only in the sense the new requirement states (the cap never forces
  0). No MODIFIED block: no existing requirement text changes.

## Impact

- Affected code: `device/recommend.ts` (floor of 1; injectable thresholds
  and engaged flag), new `device/load-cap.ts` (tracker),
  `device/types.ts` (input options), `device/index.ts` (exports),
  `cli/serve.ts` (tracker ownership + probe seam options), plus tests:
  `device/device.test.ts`, new `device/load-cap.test.ts`,
  `cli/serve-device.test.ts`, `cli/project-e2e.test.ts` (load override env
  only). No controller change.
- Traceability: PRD DW-016, DW-021; ADR-023, ADR-036, ADR-039. GitHub #89.
  EXECUTION.md — no scenario change (scenario 8 behaviour preserved and
  hardened).
- Owner approval required: none (no new dependency, ADR change, spend,
  install or GitHub setting). No `main` change.
