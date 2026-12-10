// Recommendations (ADR-023, DW-016/021; design decision 2): the worker
// count is the minimum of the configured cap, the RAM budget and the CPU
// bound; high load caps it at what already runs. Reasons name each
// binding constraint. The sandbox recommendation reflects what the
// sandbox capability actually reports available.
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
export const DEFAULT_PER_WORKER_MB = 2048;
/** Free-disk threshold (MB) at/below which the data root reads nearly full. */
export const NEARLY_FULL_DISK_MB = 1024;

/**
 * Recommend a worker count (design decision 2). Defaults: reserve 2048 MB
 * for the system/controller, 2048 MB per worker — 16384 MB free with cap 4
 * gives 4; 6144 MB free gives 2. CPU bound: at most `cpus - 1`, minimum 1.
 * `load1 / cpus >= 0.9` caps the result at `running`. Unknown RAM falls
 * back to 1 with a reason. Reasons name each binding constraint.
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
    const ramWorkers = Math.floor(Math.max(0, input.freeRamMb - reserveMb) / perWorkerMb);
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

  // High load: never recommend more than what already runs.
  if (input.cpus !== null && input.cpus > 0 && input.load1 !== null) {
    const perCpu = input.load1 / input.cpus;
    if (perCpu >= 0.9 && workers > running) {
      workers = running;
      reasons.push(
        `CPU load ${input.load1.toFixed(2)} on ${input.cpus} CPUs (${perCpu.toFixed(2)} per CPU) is at or above 0.9; capped at ${running} running attempt(s)`,
      );
    }
  }

  // Cap reason last, when the configured maximum is the binding constraint.
  if (workers === maxWorkers && reasons.length === 0) {
    reasons.push(`configured maxWorkers cap (${maxWorkers}) is the binding constraint`);
  } else if (workers === maxWorkers) {
    // Other constraints were not binding below the cap; name the cap too.
    reasons.push(`configured maxWorkers cap (${maxWorkers})`);
  }

  return { workers: Math.min(workers, maxWorkers), reasons };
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
