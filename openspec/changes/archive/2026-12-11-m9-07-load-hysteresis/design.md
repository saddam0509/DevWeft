# Design: M9-07 load cap hysteresis; never starve dispatch

Traceability: PRD DW-016, DW-021; ADR-023, ADR-036, ADR-039. GitHub #89.
Capability: `device-profile` (the capability that owns the worker
recommendation and the load cap).

## 0. Evidence and root cause

`device/recommend.ts` `recommendWorkers` applies the high-load rule
instantly and statelessly:

```ts
if (perCpu >= 0.9 && workers > running) {
  workers = running; // 0 when nothing runs → starvation
  reasons.push(`... is at or above 0.9; capped at ${running} running attempt(s)`);
}
```

`cli/serve.ts` `buildController().capacity()` calls it on every tick with
live readings, and `controller/controller.ts` `announceCapacity` appends a
`concurrency-changed` event whenever the returned value differs from the
last tick. Load averages oscillate around the 0.9/CPU line on a shared
machine, so the value alternates 0 ↔ maxWorkers, each flip an event, and
the 0 phases lease nothing. Two defects in one rule: (a) no time dimension
— a single reading decides; (b) the floor is the running count, which is 0
exactly when dispatch matters most.

## 1. The tracker (`device/load-cap.ts`)

A small stateful object, created once per handler:

```ts
export interface LoadCapOptions {
  highPerCpu?: number;   // default 0.9
  lowPerCpu?: number;    // default 0.75
  windowMs?: number;     // default 30_000
  now?: () => number;    // default Date.now
}
export interface LoadCapTracker {
  /** Feed one tick's reading; returns whether the load cap is engaged. */
  observe(input: { load1: number | null; cpus: number | null }): boolean;
  readonly engaged: boolean;
}
export function createLoadCapTracker(options?: LoadCapOptions): LoadCapTracker
```

State machine (two timestamps, one boolean):

- `engaged` starts false; `highSince`/`lowSince` start undefined.
- On `observe` with a usable reading (`load1`, `cpus > 0`):
  - `perCpu >= highPerCpu`: set `highSince` if unset; clear `lowSince`.
    Engage (`engaged = true`) once `now - highSince >= windowMs`. While
    engaged, stay engaged.
  - `perCpu < lowPerCpu`: set `lowSince` if unset; clear `highSince`.
    Release (`engaged = false`) once `now - lowSince >= windowMs`.
  - between the thresholds: clear both timestamps; `engaged` unchanged
    (dead band — the classic hysteresis shape).
- On an unusable reading (null load or cpus): clear both timestamps;
  `engaged` unchanged. A transient unreadable probe neither engages nor
  releases the cap — the previous decision stands until evidence is
  sustained. This keeps a flaky probe from flapping the cap either way.

Invariant: any change of `engaged` requires the triggering condition to
hold continuously for at least `windowMs`, so transitions are at most one
per window and oscillating load inside the window produces none. The
window is measured from the first reading of the sustained run; readings
are expected each scheduler tick (~1 s in serve), so the default 30 s
window is ~30 ticks — deliberately slower than the observed few-second
flapping.

Defaults (documented in the spec requirement text): high 0.9 per CPU, low
0.75 per CPU, window 30 s. All three plus the clock are injectable.

## 2. The recommendation (`device/recommend.ts`)

`recommendWorkers` stays pure and stateless; the tracker decides *whether*
the cap is engaged, the recommendation decides *what it costs*:

- New optional inputs: `loadHighPerCpu` (default 0.9), `loadLowPerCpu`
  (unused by the pure function except documentation symmetry — see below),
  and `loadCapEngaged?: boolean`.
- Behaviour:
  - When `loadCapEngaged` is provided, it is authoritative: engaged ⇒ cap
    at `max(running, 1)`; not engaged ⇒ no load cap. This is the serve
    path (tracker-fed).
  - When `loadCapEngaged` is omitted (legacy callers/tests), fall back to
    the instantaneous rule it replaces — `perCpu >= loadHighPerCpu` — but
    still floored at 1. The fallback preserves the existing test
    expectations ("high CPU load caps the recommendation at running",
    running 2 ⇒ ≤ 2) while removing the starvation defect everywhere.
  - The cap reason names the sustained state when engaged via tracker
    ("load cap engaged (sustained)…") and keeps the measured reading in
    both paths, so `capacity.test.ts`'s reason-matching expectations and
    GRAPH evidence strings remain recognisable.
- Floor invariant: `workers` can never be 0. Every other bound already
  floors at 1 (RAM, CPU count); the load bound now does too, and the final
  `Math.min(workers, maxWorkers)` is wrapped `Math.max(1, …)` for safety.
  Existing test "capacity zero leases nothing but stops nothing" injects
  capacity 0 directly into the controller and is unaffected (controller
  code unchanged).

`loadLowPerCpu` on the pure input is accepted but only documents the
tracker's release threshold at the call site; the tracker owns it. (It is
included so call sites read as one policy object; the tracker is fed the
same options.)

## 3. Serve wiring (`cli/serve.ts`)

- `ServeHandlerOptions` gains `loadCap?: LoadCapOptions` (thresholds,
  window, clock) — the injection seam for tests. Default: one tracker with
  production defaults, created in the constructor (not per
  `buildController()`, so rebuilding the controller — candidates, projects,
  roles — does not reset the hysteresis state; likewise the controller's
  own `lastCapacity` baseline resets on rebuild today, which is existing
  behaviour and out of scope).
- `buildController().capacity()` feeds the tracker with the probe reading
  and passes `loadCapEngaged` to `recommendWorkers`. RAM/CPU bounds apply
  as before every tick (they have their own floors and do not flap on
  load).
- Probe seam: `deviceProbe` already injects readings for tests. For the
  real-serve e2e, `runServe`'s default probe factory honours
  `DEVWEFT_LOAD1_OVERRIDE` (a numeric load1) when set — the same env-var
  family as `DEVWEFT_HOME`/`DEVWEFT_REMOTE_HOSTS` (never a config file,
  ADR-031 spirit). The e2e pins a sustained per-CPU ≥ 0.9 load; with the
  tracker, engagement takes the full window, and with the floor of 1 a
  worker launches immediately regardless. The test additionally asserts
  the event stream contains no alternating flapping pair.
- `GET /v1/device` (`deviceSnapshot`) keeps calling `recommendWorkers`
  without `loadCapEngaged` — it reports the instantaneous recommendation
  under its existing contract; it does not schedule. (It now also floors
  at 1, which is strictly more honest than reporting 0.)

## 4. Event rule (M8-05)

Unchanged and now satisfiable in practice: `announceCapacity` emits only
on an actual value change. Before this change the value changed every few
seconds because the input rule was stateless; after it, the value can
change at most once per window from load, and RAM/CPU changes still emit
immediately. No controller file is touched.

## 5. Tests (failing-first)

- `device/load-cap.test.ts` (new): fake clock + fake readings —
  oscillating load inside the window ⇒ zero transitions; sustained high ⇒
  engages once at window; sustained low after engagement ⇒ releases once
  at window; dead-band readings hold state; null readings neither engage
  nor release; custom thresholds/window honoured; defaults are
  0.9 / 0.75 / 30 s (first engagement no earlier than 30 s).
- `device/device.test.ts`: high load with `running: 0` ⇒ workers ≥ 1 with
  a load reason; `loadCapEngaged: true` with running 0 ⇒ 1; engaged false
  with high instantaneous load ⇒ no cap (tracker is authoritative); the
  existing high-load test keeps passing (running 2 ⇒ ≤ 2).
- `cli/serve-device.test.ts`: handler with injected tracker options
  (short window, fake clock, fake probe load) — oscillating probe load
  across ticks ⇒ no `concurrency-changed` events and leasing proceeds;
  sustained high load ⇒ exactly one event down to the floored cap and
  leasing continues for the first slot.
- `cli/project-e2e.test.ts`: runbook test sets `DEVWEFT_LOAD1_OVERRIDE`
  to a sustained high value (e.g. load1 = 8 on the effective CPU count —
  env value is absolute load1; the test uses a large value so per-CPU ≥
  0.9 on any plausible host) and asserts the worker still launches and
  the stored events contain no 0↔cap alternation for `concurrency-changed`.

## 6. Platform notes

Load readings come from `os.loadavg()` (already the live probe source);
the tracker consumes numbers only, so behaviour is identical on Linux,
macOS and Windows. No new syscall, package or network call.

## 7. Open questions

None. Defaults (0.9 high, 0.75 low, 30 s window) are the task's suggested
values; they are code defaults documented in the spec, adjustable by
constructor options, and revisable by a later change if field evidence
disagrees.

## Architect review (2026-12-11)

Reran after merging docs/foundation: `tsc` 0; lint 0; `openspec validate --strict` valid; `npm run check` (CI=true) 1723 pass / 0 fail / 22 skipped, including the previously flaky runbook end-to-end test. Real serve with `DEVWEFT_LOAD1_OVERRIDE=64` on 8 CPUs and three planned tasks: exactly one `concurrency-changed` event (2 → 1, "load cap engaged (sustained high load)"), and all three tasks ran to awaiting-review one at a time. Before this change the same host load capped dispatch at 0 and flooded events. The override is acceptable: it is environment-only (never config), only throttles the caller's own scheduler, and ignores malformed values.
