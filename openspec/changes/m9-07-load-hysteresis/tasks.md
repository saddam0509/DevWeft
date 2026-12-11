# Tasks: M9-07 load cap hysteresis; never starve dispatch (#89)

## 1. Specification

- [x] 1.1 Create change `m9-07-load-hysteresis`: `proposal.md`, `design.md`
  (capability `device-profile` owns concurrency; evidence and root cause in
  §0), ADDED requirement "Load cap uses hysteresis and never starves
  dispatch" with four scenarios; verify with
  `openspec validate m9-07-load-hysteresis --strict`

## 2. Hysteresis tracker (device)

- [x] 2.1 Failing-first: `packages/devweft/src/device/load-cap.test.ts` —
  fake clock/readings: oscillation inside the window ⇒ no transition;
  sustained high ⇒ engages once at the window; sustained low ⇒ releases
  once; dead band holds state; null readings neither engage nor release;
  custom thresholds/window/clock honoured; defaults 0.9 / 0.75 / 30 s
- [x] 2.2 `createLoadCapTracker` + `LoadCapOptions` in new
  `packages/devweft/src/device/load-cap.ts`; export from `device/index.ts`

## 3. Recommendation floor and engaged flag (device)

- [x] 3.1 Failing-first: `device/device.test.ts` — high load with running 0
  ⇒ workers ≥ 1; `loadCapEngaged: true` with running 0 ⇒ 1; engaged false
  with high instantaneous load ⇒ no load cap; existing high-load behaviour
  (running 2 ⇒ ≤ 2) preserved
- [x] 3.2 `recommendWorkers` in `device/recommend.ts`: optional
  `loadCapEngaged`, `loadHighPerCpu` (default 0.9), `loadLowPerCpu`;
  load bound floored at `max(running, 1)`; return never 0; reason strings
  name the sustained engagement. Types in `device/types.ts`

## 4. Serve wiring

- [x] 4.1 Failing-first: `cli/serve-device.test.ts` — injected tracker
  options (fake clock, short window, fake probe load): oscillating load
  across ticks ⇒ no `concurrency-changed` events and leasing proceeds;
  sustained high load ⇒ exactly one event to the floored cap and the
  first slot still leases
- [x] 4.2 `ServeHandler` options gain `loadCap?: LoadCapOptions`; one
  tracker per handler feeds `capacity()` in `cli/serve.ts`; default probe
  factory honours `DEVWEFT_LOAD1_OVERRIDE` for the real-serve e2e
- [x] 4.3 Types only: `recommendWorkers` input gains the load-cap fields
  in `device/types.ts` (done with 3.2)

## 5. End-to-end under simulated load

- [x] 5.1 `cli/project-e2e.test.ts` runbook test: set
  `DEVWEFT_LOAD1_OVERRIDE` to a sustained high load (≥ 0.9/CPU) in the
  serve env; assert the worker still launches on the task branch and the
  stored events contain no flapping `concurrency-changed` alternation;
  the M8-04 e2e keeps passing

## 6. Gates

- [x] 6.1 `npx tsc --noEmit -p .` 0 errors; `npm run check` green (also
  with `CI=true`); `openspec validate m9-07-load-hysteresis --strict`
  green; tests install-free (e2e skips with reason when git is missing)

- [ ] Lead architect reviews, archives and updates status
