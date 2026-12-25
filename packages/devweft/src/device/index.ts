// Device port (ADR-023, DW-016): read-only detection over an injectable
// probe, sourced confidence-rated readings, the worker-concurrency and
// sandbox-level recommendations, and the user override clamp. Detection
// runs no installer, downloads nothing and makes no network call
// (ADR-035). Other modules import only this file. Node built-ins only.
import { statfs } from 'node:fs/promises';
import { arch as hostArch, cpus as hostCpus, freemem, loadavg, platform as hostPlatform, totalmem } from 'node:os';
import { detectDeviceProfile } from './detect.ts';
import { memorySampler } from './memory.ts';
import type { DeviceProbe } from './types.ts';

export { detectDeviceProfile } from './detect.ts';
export { recommendWorkers, recommendSandboxLevel, clampWorkerOverride } from './recommend.ts';
export { DEFAULT_RESERVE_MB, DEFAULT_PER_WORKER_MB, NEARLY_FULL_DISK_MB } from './recommend.ts';
export { createLoadCapTracker, DEFAULT_LOAD_CAP_WINDOW_MS } from './load-cap.ts';
export { createPressureCapTracker, memorySampler, readMemory, UNKNOWN_SAMPLE } from './memory.ts';
export type { MemorySample, PressureLevel, PressureCapTracker } from './memory.ts';
export type { LoadCapOptions, LoadCapReading, LoadCapTracker } from './load-cap.ts';
export type {
  Confidence,
  Reading,
  DeviceProfile,
  GpuReading,
  ToolReading,
  ProbeGpu,
  ProbeTool,
  ProbeSandboxLevel,
  DeviceProbe,
  WorkerRecommendation,
  SandboxRecommendation,
  RecommendWorkersInput,
  ClampOverrideOutput,
} from './types.ts';

/**
 * The live probe: Node `os` readings plus `fs.statfs` free space on the
 * data root. The tool list and GPU sources are honest unknowns — no fake
 * versions are invented for tools that were never probed, and GPU/VRAM
 * fields belong to the local-models task (design decision 6).
 */
export function createLiveProbe(dataRoot: string): DeviceProbe {
  const memory = memorySampler().latest();
  // macOS: os.freemem() counts only free pages; vm_stat adds reclaimable cache.
  const freeRamMb = hostPlatform() === 'darwin' && memory.availableMb !== null
    ? memory.availableMb
    : Math.round(freemem() / (1024 * 1024));
  return {
    platform: hostPlatform(),
    arch: hostArch(),
    totalRamMb: Math.round(totalmem() / (1024 * 1024)),
    freeRamMb,
    memory,
    cpus: hostCpus().length,
    load1: loadavg()[0] ?? 0,
    freeDiskBytes: null, // resolved per call below via statfs
    gpus: [],
    tools: [],
    sandboxLevels: undefined, // resolved by detect() from the sandbox backend
    async freeDiskBytesFor(path: string): Promise<number | null> {
      try {
        const s = await statfs(path);
        return s.bavail * s.bsize;
      } catch {
        return null;
      }
    },
    dataRoot,
  };
}

/** Detect the profile against the live probe for this data root. */
export async function detectLiveDeviceProfile(dataRoot: string) {
  return detectDeviceProfile(createLiveProbe(dataRoot));
}
