// Load-cap hysteresis tracker (M9-07, #89; ADR-023; device-profile
// requirement "Load cap uses hysteresis and never starves dispatch").
//
// Before this module the load rule was stateless: a single reading at or
// above 0.9 load per CPU instantly capped the recommendation at the
// running count — 0 when nothing ran — so on a busy shared machine the
// effective cap alternated 0 ↔ maxWorkers every few seconds, each flip a
// `concurrency-changed` event, and dispatch starved during the 0 phases.
//
// The tracker adds the missing time dimension. It engages only after load
// per CPU stays at or above the high threshold for a sustained window,
// and releases only after it stays below the low threshold for the same
// window; between the thresholds it holds its state (dead band). Any
// change of state therefore takes at least one full window of continuous
// evidence, so oscillating load inside the window produces no transition
// and the scheduler's once-per-change event rule (M8-05) holds in
// practice. Thresholds, window and clock are injectable for tests.

/** Default load level (per CPU) at/above which the cap may engage. */
export const DEFAULT_LOAD_HIGH_PER_CPU = 0.9;
/** Default load level (per CPU) below which the cap may release. */
export const DEFAULT_LOAD_LOW_PER_CPU = 0.75;
/** Default sustained window (ms) before the load cap changes state. */
export const DEFAULT_LOAD_CAP_WINDOW_MS = 30_000;

/** Injectable hysteresis policy for the load cap. */
export interface LoadCapOptions {
  /** Load per CPU at/above which the engage window runs. Default 0.9. */
  highPerCpu?: number;
  /** Load per CPU below which the release window runs. Default 0.75. */
  lowPerCpu?: number;
  /** Sustained duration (ms) required to change state. Default 30_000. */
  windowMs?: number;
  /** Clock; injectable for deterministic tests. Default `Date.now`. */
  now?: () => number;
}

/** One tick's load reading fed to the tracker. */
export interface LoadCapReading {
  /** One-minute load average, or null when unreadable. */
  load1: number | null;
  /** CPU count, or null/0 when unreadable. */
  cpus: number | null;
}

export interface LoadCapTracker {
  /**
   * Feed one tick's reading; returns whether the load cap is engaged
   * after this reading. Unreadable readings neither engage nor release
   * the cap — the previous decision stands until evidence is sustained.
   */
  observe(reading: LoadCapReading): boolean;
  /** Whether the load cap is currently engaged. */
  readonly engaged: boolean;
}

/**
 * Create a stateful load-cap tracker (M9-07). Starts disengaged. The
 * engage/release windows start at the first reading of a sustained run
 * and reset whenever the reading leaves the run's band (or is unreadable).
 */
export function createLoadCapTracker(options: LoadCapOptions = {}): LoadCapTracker {
  const highPerCpu = options.highPerCpu ?? DEFAULT_LOAD_HIGH_PER_CPU;
  const lowPerCpu = options.lowPerCpu ?? DEFAULT_LOAD_LOW_PER_CPU;
  const windowMs = options.windowMs ?? DEFAULT_LOAD_CAP_WINDOW_MS;
  const now = options.now ?? Date.now;

  let engaged = false;
  let highSince: number | undefined;
  let lowSince: number | undefined;

  return {
    get engaged() {
      return engaged;
    },
    observe(reading: LoadCapReading): boolean {
      const usable =
        reading.load1 !== null &&
        Number.isFinite(reading.load1) &&
        reading.cpus !== null &&
        reading.cpus > 0;
      if (!usable) {
        // No evidence either way: break any run in progress, hold state.
        highSince = undefined;
        lowSince = undefined;
        return engaged;
      }
      const perCpu = (reading.load1 as number) / (reading.cpus as number);
      const t = now();
      if (perCpu >= highPerCpu) {
        lowSince = undefined;
        if (highSince === undefined) highSince = t;
        if (!engaged && t - highSince >= windowMs) engaged = true;
      } else if (perCpu < lowPerCpu) {
        highSince = undefined;
        if (lowSince === undefined) lowSince = t;
        if (engaged && t - lowSince >= windowMs) engaged = false;
      } else {
        // Dead band between the thresholds: hold state, restart both runs.
        highSince = undefined;
        lowSince = undefined;
      }
      return engaged;
    },
  };
}
