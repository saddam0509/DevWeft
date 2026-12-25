// Device profile types (ADR-023, DW-016): sourced readings, the injectable
// probe contract, and the recommendation shapes other modules consume.
// Other modules import only `index.ts`; this file holds the shared shapes.

/** Confidence of a reading: measured by the OS, reported by the tool, or unknown. */
import type { MemorySample } from './memory.ts';

export type Confidence = 'measured' | 'reported' | 'unknown';

/** One sourced reading; `value` is null exactly when confidence is unknown. */
export interface Reading<T> {
  value: T | null;
  source: string;
  confidence: Confidence;
}

/** One GPU as detected; `vramMb` is present only when readable (never 0-as-guess). */
export interface GpuReading {
  vendor: string;
  model: string;
  vramMb?: number;
  /** VRAM reading: `unknown` when the value could not be read. */
  vramReading?: Reading<number>;
}

/** One tool's presence reading. A missing tool is absent, never invented. */
export interface ToolReading {
  name: string;
  present: boolean;
  version?: string;
  path?: string;
  reading: Reading<boolean>;
}

/** The device profile every surface renders (living device-profile spec). */
export interface DeviceProfile {
  os: Reading<string>;
  cpus: Reading<number>;
  totalRamMb: Reading<number>;
  freeRamMb: Reading<number>;
  load1: Reading<number>;
  freeDiskMb: Reading<number>;
  /** True when free disk on the data root is at or below the nearly-full threshold. */
  nearlyFull: boolean;
  gpusList: GpuReading[];
  gpusReading: Reading<never> & { sourcesTried: string[] };
  tools: ToolReading[];
  sandboxLevels: Reading<string[]>;
  /** Sandbox levels as reported by the probe (level id → available + reason). */
  sandboxAvailability: Array<{ level: string; available: boolean; label: string; reason?: string }>;
  /** Number of CPUs as seen by the probe (mirror of `cpus.value` for callers). */
  cpuCount: number | null;
}

/** One GPU as a probe reports it; `vramMb: null` means present but unreadable. */
export interface ProbeGpu {
  vendor: string;
  model: string;
  vramMb: number | null;
}

/** One tool as a probe reports it. */
export interface ProbeTool {
  name: string;
  present: boolean;
  version?: string;
  path?: string;
}

/** One sandbox level as a probe reports it. */
export interface ProbeSandboxLevel {
  level: string;
  available: boolean;
  label: string;
  reason?: string;
}

/**
 * The injectable detection probe (design decision 1). Every field is a
 * raw reading from some source; `null` means unreadable → the profile
 * records unknown, never zero or a guess.
 */
export interface DeviceProbe {
  platform: string;
  arch: string;
  totalRamMb: number | null;
  freeRamMb: number | null;
  cpus: number | null;
  load1: number | null;
  /** Free bytes on the data root; null when unreadable. */
  freeDiskBytes: number | null;
  /** Optional async resolver used by the live probe (statfs). */
  freeDiskBytesFor?(path: string): Promise<number | null>;
  /** Data root path for the free-disk reading. */
  dataRoot?: string;
  gpus: ProbeGpu[];
  tools: ProbeTool[];
  /** Sandbox levels; undefined → resolved from the backend by detect(). */
  sandboxLevels?: ProbeSandboxLevel[] | undefined;
  /** Swap and memory-pressure sample (memory-pressure-gate); absent → unknown. */
  memory?: MemorySample | undefined;
}

/** Input for `recommendWorkers` (design decision 2). */
export interface RecommendWorkersInput {
  /** Configured hard cap (`maxWorkers`). */
  maxWorkers: number;
  /** Free RAM in MB, or null when unknown. */
  freeRamMb: number | null;
  /** CPU count, or null/0 when unknown. */
  cpus: number | null;
  /** One-minute load average, or null when unknown. */
  load1: number | null;
  /** Currently running attempts (bounds the high-load cap). */
  running: number;
  /** RAM reserved for the system and controller, MB. Default 2048. */
  reserveMb?: number;
  /** RAM budgeted per worker, MB. Default 2048. */
  perWorkerMb?: number;
  /**
   * Load-cap engagement from the hysteresis tracker (M9-07, #89). When
   * provided it is authoritative: engaged caps at `max(running, 1)`;
   * disengaged applies no load cap. When omitted, the instantaneous rule
   * (load per CPU ≥ `loadHighPerCpu`) applies as a fallback.
   */
  loadCapEngaged?: boolean;
  /**
   * Memory-pressure cap from its hysteresis tracker (memory-pressure-gate).
   * Engaged holds new launches at `max(running, 1)`; never stops work.
   */
  memoryPressureEngaged?: boolean;
  /** Where the pressure reading came from, for the reason text. */
  memoryPressureSource?: string;
  /** Instantaneous high-load threshold, per CPU. Default 0.9. */
  loadHighPerCpu?: number;
  /**
   * Release threshold, per CPU (default 0.75). Owned by the tracker; the
   * pure recommendation accepts it so call sites pass one policy object.
   */
  loadLowPerCpu?: number;
}

/** The worker recommendation: count plus a reason per binding constraint. */
export interface WorkerRecommendation {
  workers: number;
  reasons: string[];
}

/** The sandbox recommendation (living device-profile spec). */
export interface SandboxRecommendation {
  level: string;
  label: string;
  reasons: string[];
}

/** Output of `clampWorkerOverride`. */
export interface ClampOverrideOutput {
  workers: number;
  reasons: string[];
}

/** Recommended model suggestion for the device. */
export interface ModelRecommendation {
  suggestedProvider: 'local' | 'cloud-fallback';
  reason: string;
  recommendedModels: string[];
}

