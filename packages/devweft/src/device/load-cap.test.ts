import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createLoadCapTracker } from './index.ts';

// M9-07 (#89; device-profile ADDED requirement "Load cap uses hysteresis
// and never starves dispatch"): the load cap engages only after sustained
// high load and releases only after sustained low load, so oscillating
// load inside the window produces no transitions and no flapping events.
// Fake clocks and readings keep every test deterministic.

function fakeClock(start = 0): { now(): number; advance(ms: number): void } {
  let t = start;
  return {
    now: () => t,
    advance(ms: number) {
      t += ms;
    },
  };
}

const CPUS = 8;

test('oscillating load inside the window never engages the cap (scenario: Oscillating load inside the window produces no cap change)', () => {
  const clock = fakeClock();
  const tracker = createLoadCapTracker({ now: clock.now, windowMs: 30_000 });
  // 2 s above / 2 s below the 0.9 line, well inside the 30 s window.
  for (let i = 0; i < 20; i++) {
    const load1 = i % 2 === 0 ? 7.6 : 5.6; // 0.95 then 0.70 per CPU
    assert.equal(tracker.observe({ load1, cpus: CPUS }), false, `tick ${i}`);
    clock.advance(2000);
  }
  assert.equal(tracker.engaged, false);
});

test('sustained high load engages the cap once at the window (scenario: Sustained high load lowers the cap once)', () => {
  const clock = fakeClock();
  const tracker = createLoadCapTracker({ now: clock.now, windowMs: 30_000 });
  assert.equal(tracker.observe({ load1: 7.2, cpus: CPUS }), false); // 0.90 per CPU, window starts
  clock.advance(29_000);
  assert.equal(tracker.observe({ load1: 7.2, cpus: CPUS }), false); // not yet the full window
  clock.advance(1_000);
  assert.equal(tracker.observe({ load1: 7.2, cpus: CPUS }), true); // sustained 30 s → engaged
  clock.advance(60_000);
  assert.equal(tracker.observe({ load1: 7.2, cpus: CPUS }), true); // stays engaged, no re-engage churn
});

test('a dip below the high threshold restarts the engage window', () => {
  const clock = fakeClock();
  const tracker = createLoadCapTracker({ now: clock.now, windowMs: 30_000 });
  tracker.observe({ load1: 7.2, cpus: CPUS });
  clock.advance(20_000);
  tracker.observe({ load1: 6.4, cpus: CPUS }); // 0.80 per CPU: dead band, window resets
  clock.advance(20_000);
  assert.equal(tracker.observe({ load1: 7.2, cpus: CPUS }), false); // fresh run, only just started
  clock.advance(30_000);
  assert.equal(tracker.observe({ load1: 7.2, cpus: CPUS }), true);
});

test('sustained low load releases an engaged cap once (scenario: Sustained low load raises the cap once)', () => {
  const clock = fakeClock();
  const tracker = createLoadCapTracker({ now: clock.now, windowMs: 10_000 });
  tracker.observe({ load1: 8, cpus: CPUS });
  clock.advance(10_000);
  assert.equal(tracker.observe({ load1: 8, cpus: CPUS }), true);
  // 0.70 per CPU < low 0.75, but only a moment so far.
  tracker.observe({ load1: 5.6, cpus: CPUS });
  clock.advance(9_000);
  assert.equal(tracker.observe({ load1: 5.6, cpus: CPUS }), true); // still engaged
  clock.advance(1_000);
  assert.equal(tracker.observe({ load1: 5.6, cpus: CPUS }), false); // released after the window
});

test('dead-band readings hold the engaged state unchanged', () => {
  const clock = fakeClock();
  const tracker = createLoadCapTracker({ now: clock.now, windowMs: 5_000 });
  tracker.observe({ load1: 8, cpus: CPUS });
  clock.advance(5_000);
  assert.equal(tracker.observe({ load1: 8, cpus: CPUS }), true);
  // 0.80 per CPU is between low 0.75 and high 0.9: neither release nor re-engage.
  for (let i = 0; i < 5; i++) {
    clock.advance(10_000);
    assert.equal(tracker.observe({ load1: 6.4, cpus: CPUS }), true);
  }
});

test('unreadable readings neither engage nor release the cap', () => {
  const clock = fakeClock();
  const tracker = createLoadCapTracker({ now: clock.now, windowMs: 5_000 });
  tracker.observe({ load1: 8, cpus: CPUS });
  clock.advance(10_000);
  assert.equal(tracker.observe({ load1: null, cpus: CPUS }), false); // window broken, not engaged
  assert.equal(tracker.observe({ load1: 8, cpus: null }), false);
  assert.equal(tracker.observe({ load1: 8, cpus: 0 }), false);
  // Engage properly, then prove nulls do not release either.
  tracker.observe({ load1: 8, cpus: CPUS });
  clock.advance(5_000);
  assert.equal(tracker.observe({ load1: 8, cpus: CPUS }), true);
  clock.advance(60_000);
  assert.equal(tracker.observe({ load1: null, cpus: CPUS }), true);
  assert.equal(tracker.observe({ load1: null, cpus: null }), true);
});

test('custom thresholds, window and clock are honoured', () => {
  const clock = fakeClock(1_000_000);
  const tracker = createLoadCapTracker({
    now: clock.now,
    windowMs: 2_000,
    highPerCpu: 0.5,
    lowPerCpu: 0.25,
  });
  // 0.40 per CPU is below the custom high 0.5: never engages.
  tracker.observe({ load1: 3.2, cpus: CPUS });
  clock.advance(10_000);
  assert.equal(tracker.observe({ load1: 3.2, cpus: CPUS }), false);
  // 0.60 per CPU engages after the custom 2 s window.
  tracker.observe({ load1: 4.8, cpus: CPUS });
  clock.advance(2_000);
  assert.equal(tracker.observe({ load1: 4.8, cpus: CPUS }), true);
  // 0.20 releases after the custom window (below custom low 0.25).
  tracker.observe({ load1: 1.6, cpus: CPUS });
  clock.advance(2_000);
  assert.equal(tracker.observe({ load1: 1.6, cpus: CPUS }), false);
});

test('defaults engage at 0.9 per CPU after 30 s and release below 0.75 (design defaults)', () => {
  const clock = fakeClock();
  const tracker = createLoadCapTracker({ now: clock.now });
  // 0.89 per CPU sustained: below the default high threshold, never engages.
  tracker.observe({ load1: 7.12, cpus: CPUS });
  clock.advance(60_000);
  assert.equal(tracker.observe({ load1: 7.12, cpus: CPUS }), false);
  // 0.90 engages only once the full default 30 s window has elapsed.
  tracker.observe({ load1: 7.2, cpus: CPUS });
  clock.advance(29_999);
  assert.equal(tracker.observe({ load1: 7.2, cpus: CPUS }), false);
  clock.advance(1);
  assert.equal(tracker.observe({ load1: 7.2, cpus: CPUS }), true);
  // 0.76 sustained: above the default low threshold, does not release.
  tracker.observe({ load1: 6.08, cpus: CPUS });
  clock.advance(60_000);
  assert.equal(tracker.observe({ load1: 6.08, cpus: CPUS }), true);
  // 0.74 sustained for the window releases.
  tracker.observe({ load1: 5.92, cpus: CPUS });
  clock.advance(30_000);
  assert.equal(tracker.observe({ load1: 5.92, cpus: CPUS }), false);
});
