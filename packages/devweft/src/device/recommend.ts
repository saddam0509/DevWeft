// Recommendations (ADR-023, DW-016/021; design decision 2): the worker
// count is the minimum of the configured cap, the RAM budget and the CPU
// bound; an engaged load cap (M9-07 hysteresis tracker, or the
// instantaneous rule as a fallback) holds it at what already runs — but
// never below 1, so dispatch never starves on a busy machine. Reasons
// name each binding constraint. The sandbox recommendation reflects what
// the sandbox capability actually reports available.
import type {
  ClampOverrideOutput,
  DeviceProfile,
  RecommendWorkersInput,
  SandboxRecommendation,
  WorkerRecommendation,
} from './types.ts';

/** RAM reserved for the system and controller, MB (design decision 4). */
export const DEFAULT_RESERVE_MB = 2048;
/** RAM budgeted per worker, MB (design decision 4). */
export const DEFAULT_PER_WORKER_MB = 1024;
/** Free-disk threshold (MB) at/below which the data root reads nearly full. */
export const NEARLY_FULL_DISK_MB = 1024;
/** Default instantaneous high-load threshold, per CPU (M9-07 fallback). */
export const DEFAULT_LOAD_HIGH_PER_CPU = 0.9;

/**
 * Recommend a worker count (design decision 2). Defaults: reserve 2048 MB
 * for the system/controller, 1024 MB per worker (worker-memory-budget). Free
 * RAM is room for workers beyond those already running, so the RAM bound is
 * `running + floor((free - reserve) / perWorker)`, minimum 1: 4096 MB free
 * with none running gives 2. CPU bound: at most `cpus - 1`, minimum 1.
 * Load bound: an engaged load cap (tracker-fed `loadCapEngaged`, or the
 * instantaneous `load1 / cpus >= loadHighPerCpu` fallback) caps the result
 * at `max(running, 1)` — never 0, so one attempt always runs (M9-07).
 * Unknown RAM falls back to 1 with a reason. Reasons name each binding
 * constraint.
 */
export function recommendWorkers(input: RecommendWorkersInput): WorkerRecommendation {
  const maxWorkers = Math.max(1, Math.floor(input.maxWorkers));
  const reserveMb = input.reserveMb ?? DEFAULT_RESERVE_MB;
  const perWorkerMb = input.perWorkerMb ?? DEFAULT_PER_WORKER_MB;
  const running = Math.max(0, Math.floor(input.running));
  const reasons: string[] = [];

  let workers = maxWorkers;

  // RAM bound.
  if (input.freeRamMb === null) {
    workers = Math.min(workers, 1);
    reasons.push('free RAM unknown; falling back to 1 worker');
  } else {
    // A shortfall below the reserve subtracts, so a memory collapse lowers the count below what runs.
    const ramWorkers = running + Math.floor((input.freeRamMb - reserveMb) / perWorkerMb);
    const bounded = Math.max(1, ramWorkers);
    if (bounded < workers) {
      workers = bounded;
      reasons.push(
        bounded === 1 && ramWorkers < 1
          ? `free RAM (${input.freeRamMb} MB free) is below the ${reserveMb} MB reserve plus one worker (${perWorkerMb} MB); minimum 1 worker`
          : `free RAM (${input.freeRamMb} MB free) allows ${bounded} worker(s) after the ${reserveMb} MB reserve at ${perWorkerMb} MB per worker`,
      );
    }
  }

  // CPU bound: at most cpus - 1, minimum 1.
  if (input.cpus !== null && input.cpus > 0) {
    const cpuBound = Math.max(1, Math.floor(input.cpus) - 1);
    if (cpuBound < workers) {
      workers = cpuBound;
      reasons.push(`CPU count (${input.cpus}) bounds workers to cpus - 1 = ${cpuBound}`);
    }
  } else {
    reasons.push('CPU count unknown; no CPU bound applied');
  }

  // Load bound (M9-07, #89): never recommend more than what already
  // runs — but never below 1, so a busy shared machine still progresses
  // (the cap limits *additional* parallel attempts). The hysteresis
  // tracker's `loadCapEngaged` is authoritative when provided; without
  // it, fall back to the instantaneous threshold rule.
  const loadHighPerCpu = input.loadHighPerCpu ?? DEFAULT_LOAD_HIGH_PER_CPU;
  let loadCapped = false;
  if (input.loadCapEngaged !== undefined) {
    loadCapped = input.loadCapEngaged;
  } else if (input.cpus !== null && input.cpus > 0 && input.load1 !== null) {
    loadCapped = input.load1 / input.cpus >= loadHighPerCpu;
  }
  if (loadCapped) {
    const floor = Math.max(running, 1);
    if (workers > floor) {
      workers = floor;
      const capped = `capped at ${floor} running attempt(s)`;
      const minimum = running === 0 ? ' (minimum 1 so dispatch never starves)' : '';
      const reading =
        input.cpus !== null && input.cpus > 0 && input.load1 !== null
          ? `CPU load ${input.load1.toFixed(2)} on ${input.cpus} CPUs (${(input.load1 / input.cpus).toFixed(2)} per CPU)`
          : 'CPU load';
      reasons.push(
        input.loadCapEngaged !== undefined
          ? `${reading}; load cap engaged (sustained high load); ${capped}${minimum}`
          : `${reading} is at or above ${loadHighPerCpu}; ${capped}${minimum}`,
      );
    }
  }

  // Memory-pressure bound (memory-pressure-gate): same shape as the load
  // cap — hold new launches, keep running work, never starve dispatch.
  // Swap never adds capacity: freeRamMb above is available RAM only.
  if (input.memoryPressureEngaged === true) {
    const floor = Math.max(running, 1);
    if (workers > floor) {
      workers = floor;
      const source = input.memoryPressureSource ? ` (${input.memoryPressureSource})` : '';
      reasons.push(`memory pressure is high${source}; new workers wait for memory; capped at ${floor} running attempt(s)${running === 0 ? ' (minimum 1 so dispatch never starves)' : ''}`);
    }
  }

  // Cap reason last, when the configured maximum is the binding constraint.
  if (workers === maxWorkers && reasons.length === 0) {
    reasons.push(`configured maxWorkers cap (${maxWorkers}) is the binding constraint`);
  } else if (workers === maxWorkers) {
    // Other constraints were not binding below the cap; name the cap too.
    reasons.push(`configured maxWorkers cap (${maxWorkers})`);
  }

  // Minimum 1 always (M9-07): the recommendation never starves dispatch.
  return { workers: Math.max(1, Math.min(workers, maxWorkers)), reasons };
}

/**
 * Recommend the sandbox level from the profile's reported availability:
 * L1 only when L1 is actually available; otherwise L0 under its own
 * label, naming the unavailable level and why (living spec).
 */
export function recommendSandboxLevel(profile: DeviceProfile): SandboxRecommendation {
  const levels = profile.sandboxAvailability;
  const l1 = levels.find((l) => l.level === 'L1');
  if (l1?.available) {
    return { level: 'L1', label: l1.label, reasons: ['L1 is available on this device'] };
  }
  const l0 = levels.find((l) => l.level === 'L0');
  const reasons: string[] = [];
  if (l1 && !l1.available) {
    reasons.push(`L1 is unavailable${l1.reason ? `: ${l1.reason}` : ''}`);
  } else if (!l1) {
    reasons.push('L1 is unavailable: no L1 level reported by the sandbox capability');
  }
  reasons.push('recommending L0 (reduced isolation)');
  return {
    level: 'L0',
    label: l0?.label ?? 'L0 (reduced isolation)',
    reasons,
  };
}

/**
 * Clamp a user override to the hard caps (living spec): the effective
 * count never exceeds `cap`; a clamp is reported with a reason.
 */
export function clampWorkerOverride(
  desired: number,
  cap: number,
  _recommended: number,
  baseReasons: string[] = [],
): ClampOverrideOutput {
  const max = Math.max(1, Math.floor(cap));
  const want = Math.max(0, Math.floor(desired));
  if (want > max) {
    return {
      workers: max,
      reasons: [...baseReasons, `override ${want} clamped by the cap (${max})`],
    };
  }
  return { workers: Math.max(1, want), reasons: [...baseReasons] };
}
