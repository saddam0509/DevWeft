// Detection (ADR-023, DW-016; design decision 1): `detectDeviceProfile`
// over an injectable probe. Every reading carries its source and a
// confidence; unreadable values are unknown, never zero or guessed.
// Detection is read-only: no installer, no download, no network call.
import { createSandboxBackend } from '../sandbox/index.ts';
import { NEARLY_FULL_DISK_MB } from './recommend.ts';
import type {
  DeviceProbe,
  DeviceProfile,
  GpuReading,
  Reading,
  ToolReading,
} from './types.ts';

const MB = 1024 * 1024;

function measured<T>(value: T, source: string): Reading<T> {
  return { value, source, confidence: 'measured' };
}

function unknownReading<T>(source: string): Reading<T> {
  return { value: null, source, confidence: 'unknown' };
}

function mbReading(mb: number | null, source: string): Reading<number> {
  return mb === null ? unknownReading(source) : measured(mb, source);
}

/** Sources tried for GPUs when none is readable (design decision 6: fields owned by local-models). */
const GPU_SOURCES_TRIED = ['os (no GPU source in this build)', 'local-models capability (later task)'];

/**
 * Detect the device profile from `probe`. Sandbox levels resolve from the
 * sandbox backend when the probe does not supply them (the live probe
 * leaves them undefined); a fixture probe supplies them directly.
 */
export async function detectDeviceProfile(probe: DeviceProbe): Promise<DeviceProfile> {
  // Free disk on the data root: probe-supplied bytes win; the live probe
  // resolves via statfs.
  let freeDiskBytes = probe.freeDiskBytes;
  if (freeDiskBytes === null && probe.freeDiskBytesFor && probe.dataRoot) {
    try {
      freeDiskBytes = await probe.freeDiskBytesFor(probe.dataRoot);
    } catch {
      freeDiskBytes = null;
    }
  }

  const gpusList: GpuReading[] = probe.gpus.map((g) => {
    if (g.vramMb === null) {
      return {
        vendor: g.vendor,
        model: g.model,
        vramReading: unknownReading<number>('gpu vram query unavailable'),
      };
    }
    return {
      vendor: g.vendor,
      model: g.model,
      vramMb: g.vramMb,
      vramReading: measured(g.vramMb, 'gpu vram query'),
    };
  });

  const tools: ToolReading[] = probe.tools.map((t) => {
    if (!t.present) {
      return {
        name: t.name,
        present: false,
        reading: { value: false, source: 'PATH lookup', confidence: 'measured' },
      };
    }
    return {
      name: t.name,
      present: true,
      ...(t.version !== undefined ? { version: t.version } : {}),
      ...(t.path !== undefined ? { path: t.path } : {}),
      // A tool's own version output is reported, not measured.
      reading: { value: true, source: `${t.name} --version`, confidence: 'reported' },
    };
  });

  let sandboxLevels = probe.sandboxLevels;
  if (sandboxLevels === undefined) {
    try {
      sandboxLevels = (await createSandboxBackend().levels()).map((l) => ({
        level: l.level,
        available: l.available,
        label: l.label,
        ...(l.reason !== undefined ? { reason: l.reason } : {}),
      }));
    } catch {
      sandboxLevels = [];
    }
  }

  const freeDiskMbValue = freeDiskBytes === null ? null : Math.floor(freeDiskBytes / MB);

  return {
    os: measured(`${probe.platform}/${probe.arch}`, 'os'),
    cpus: probe.cpus === null ? unknownReading<number>('os') : measured(probe.cpus, 'os'),
    totalRamMb: mbReading(probe.totalRamMb, 'os memory (totalmem)'),
    freeRamMb: mbReading(probe.freeRamMb, probe.platform === 'darwin' && probe.memory?.availableMb != null ? 'vm_stat (free + inactive + speculative)' : 'os memory (freemem)'),
    load1: probe.load1 === null ? unknownReading<number>('os') : measured(probe.load1, 'os loadavg'),
    freeDiskMb: freeDiskMbValue === null
      ? unknownReading<number>('fs.statfs (data root)')
      : measured(freeDiskMbValue, 'fs.statfs (data root)'),
    nearlyFull: freeDiskMbValue !== null && freeDiskMbValue <= NEARLY_FULL_DISK_MB,
    gpusList,
    gpusReading: gpusList.length > 0
      ? { value: null, source: 'gpu probe', confidence: 'reported', sourcesTried: GPU_SOURCES_TRIED }
      : { value: null, source: 'gpu probe', confidence: 'unknown', sourcesTried: GPU_SOURCES_TRIED },
    tools,
    sandboxLevels: measured(
      sandboxLevels.map((l) => l.level),
      'sandbox backend levels()',
    ),
    sandboxAvailability: sandboxLevels,
    cpuCount: probe.cpus,
  };
}
