// Health tracking per candidate: EWMA success/latency, cooldowns, source locks, drops.
// Pure module: clock injected, no I/O, no dependencies. (OpenSpec change free-model-router, task 3.3)

import type {
  Candidate,
  CandidateHealth,
  Outcome,
  RateLimitInfo,
} from './types.ts';

const ALPHA = 2 / (20 + 1);
const START_SUCCESS_RATE = 0.7;
const INITIAL_BACKOFF_MS = 60_000;
const MAX_BACKOFF_MS = 900_000; // 15 min

interface CandidateState {
  successRate: number;
  latencyMs: number | null;
  coolingUntil: number | null;
  backoffCount: number; // shared doubling ladder for rate-limited / server / network
  dropped: boolean;
}

export interface HealthTracker {
  record(c: Candidate, outcome: Outcome, latencyMs: number | null, rl?: RateLimitInfo): void;
  get(c: Candidate): CandidateHealth;
  isAvailable(c: Candidate): boolean;
  unlock(source: string): void;
  dropModel(c: Candidate): void;
  isDropped(c: Candidate): boolean;
  clearDropped(source: string): void;
}

export function createHealthTracker(opts: { now: () => number }): HealthTracker {
  const now = opts.now;
  const states = new Map<string, CandidateState>(); // key `${source}|${model}`
  const sourceLocks = new Map<string, string>(); // source -> lock reason ('auth' | 'region')

  function key(c: Candidate): string {
    return `${c.source}|${c.model}`;
  }

  function stateFor(c: Candidate): CandidateState {
    let s = states.get(key(c));
    if (!s) {
      s = {
        successRate: START_SUCCESS_RATE,
        latencyMs: null,
        coolingUntil: null,
        backoffCount: 0,
        dropped: false,
      };
      states.set(key(c), s);
    }
    return s;
  }

  function backoffMs(count: number): number {
    let b = INITIAL_BACKOFF_MS;
    for (let i = 1; i < count; i++) {
      b = Math.min(b * 2, MAX_BACKOFF_MS);
    }
    return b;
  }

  function nextUtcMidnight(ms: number): number {
    const d = new Date(ms);
    return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1, 0, 0, 0, 0);
  }

  function locked(source: string): string | null {
    return sourceLocks.get(source) ?? null;
  }

  function isCooling(s: CandidateState): boolean {
    return s.coolingUntil !== null && now() < s.coolingUntil;
  }

  return {
    record(c: Candidate, outcome: Outcome, latencyMs: number | null, rl?: RateLimitInfo): void {
      const s = stateFor(c);
      const n = now();

      if (outcome === 'ok') {
        s.successRate = ALPHA * 1 + (1 - ALPHA) * s.successRate;
        s.latencyMs = latencyMs ?? null;
        s.backoffCount = 0; // 'ok' clears the cooldown backoff level
        s.coolingUntil = null;
        return;
      }

      if (outcome === 'bad-request') {
        // does not change health
        return;
      }

      // any failure outcome except 'bad-request' pushes 0 into the success-rate EWMA
      s.successRate = (1 - ALPHA) * s.successRate;

      if (outcome === 'auth' || outcome === 'region') {
        // lock applies to the whole source until unlock(source)
        sourceLocks.set(c.source, outcome);
        return;
      }

      if (outcome === 'model-unavailable') {
        s.dropped = true;
        return;
      }

      if (outcome === 'rate-limited') {
        const retryAfter = rl?.retryAfterMs;
        const resetAt = rl?.resetAt;
        if (retryAfter !== undefined) {
          // retry-after wins over backoff
          s.coolingUntil = n + retryAfter;
        } else if (resetAt !== undefined && resetAt > n) {
          s.coolingUntil = resetAt;
        } else {
          s.backoffCount += 1;
          s.coolingUntil = n + backoffMs(s.backoffCount);
        }
      } else if (outcome === 'quota-exhausted') {
        const resetAt = rl?.resetAt;
        if (resetAt !== undefined && resetAt > n) {
          s.coolingUntil = resetAt;
        } else {
          s.coolingUntil = nextUtcMidnight(n);
        }
      } else {
        // 'server' and 'network' share the same doubling ladder
        s.backoffCount += 1;
        s.coolingUntil = n + backoffMs(s.backoffCount);
      }
    },

    get(c: Candidate): CandidateHealth {
      const s = stateFor(c);
      return {
        successRate: s.successRate,
        latencyMs: s.latencyMs,
        coolingUntil: s.coolingUntil,
        locked: locked(c.source),
      };
    },

    isAvailable(c: Candidate): boolean {
      return locked(c.source) === null && !isCooling(stateFor(c));
    },

    unlock(source: string): void {
      sourceLocks.delete(source);
      for (const [k, s] of states) {
        if (k.startsWith(`${source}|`)) {
          s.coolingUntil = null;
        }
      }
    },

    dropModel(c: Candidate): void {
      stateFor(c).dropped = true;
    },

    isDropped(c: Candidate): boolean {
      return stateFor(c).dropped;
    },

    clearDropped(source: string): void {
      for (const [k, s] of states) {
        if (k.startsWith(`${source}|`)) {
          s.dropped = false;
        }
      }
    },
  };
}
