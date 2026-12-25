// Settings › Device model (R-N05, DW-016; ADR-023/019): pure parsing of
// the `GET /v1/device` snapshot — sourced readings where a null value is
// unknown and renders `--`, never a guess — plus the worker
// recommendation with its reasons. No I/O.

export interface DeviceReadingView {
  label: string;
  value: string;
  detail: string;
}

export interface DeviceGpuView {
  vendor: string;
  model: string;
  vramMb: number | null;
}

export interface DeviceSnapshotView {
  readings: ReadonlyArray<{ key: string; value: unknown; source: string; confidence: string }>;
  nearlyFull: boolean;
  gpus: readonly DeviceGpuView[];
  recommendation: { workers: number; reasons: readonly string[] };
  sandboxLabel: string;
  sandboxReasons: readonly string[];
  maxWorkers: number;
  running: number;
  memory: {
    swapTotalMb: number | null;
    swapUsedMb: number | null;
    pressure: 'normal' | 'elevated' | 'high' | 'unknown';
    source: string;
    launchesHeld: boolean;
  } | null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function finiteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function parseReading(value: unknown): { value: unknown; source: string; confidence: string } | null {
  if (!isRecord(value)) return null;
  if (typeof value.source !== 'string' || typeof value.confidence !== 'string') return null;
  return { value: value.value ?? null, source: value.source, confidence: value.confidence };
}

/** Parse a `GET /v1/device` body; null when malformed. */
export function parseDeviceSnapshot(value: unknown): DeviceSnapshotView | null {
  if (!isRecord(value)) return null;
  const profile = value.profile;
  if (!isRecord(profile)) return null;
  const keys = ['os', 'cpus', 'totalRamMb', 'freeRamMb', 'load1', 'freeDiskMb'] as const;
  const readings: DeviceSnapshotView['readings'][number][] = [];
  for (const key of keys) {
    const reading = parseReading(profile[key]);
    if (reading === null) return null;
    readings.push({ key, ...reading });
  }
  if (!Array.isArray(profile.gpusList) || !Array.isArray(profile.tools)) return null;
  const gpus: DeviceGpuView[] = [];
  for (const g of profile.gpusList) {
    if (!isRecord(g)) continue;
    const vendor = typeof g.vendor === 'string' ? g.vendor : '';
    const model = typeof g.model === 'string' ? g.model : '';
    if (vendor === '' && model === '') continue;
    gpus.push({ vendor, model, vramMb: finiteNumber(g.vramMb) ? g.vramMb : null });
  }
  const recRaw = value.recommendation;
  if (!isRecord(recRaw) || !finiteNumber(recRaw.workers)) return null;
  const reasons = Array.isArray(recRaw.reasons)
    ? recRaw.reasons.filter((r): r is string => typeof r === 'string')
    : [];
  const sandboxRaw = value.sandbox;
  const sandboxLabel = isRecord(sandboxRaw) && typeof sandboxRaw.label === 'string' ? sandboxRaw.label : null;
  if (sandboxLabel === null) return null;
  const sandboxReasons = isRecord(sandboxRaw) && Array.isArray(sandboxRaw.reasons)
    ? sandboxRaw.reasons.filter((r): r is string => typeof r === 'string')
    : [];
  const memory = parseMemory(value.memory);
  return {
    readings,
    nearlyFull: profile.nearlyFull === true,
    gpus,
    recommendation: { workers: recRaw.workers, reasons },
    sandboxLabel,
    sandboxReasons,
    maxWorkers: finiteNumber(value.maxWorkers) ? value.maxWorkers : 0,
    running: finiteNumber(value.running) ? value.running : 0,
    memory,
  };
}

const VALID_PRESSURE: readonly ('normal' | 'elevated' | 'high' | 'unknown')[] = [
  'normal',
  'elevated',
  'high',
  'unknown',
];

type MemoryPressure = 'normal' | 'elevated' | 'high' | 'unknown';

/** Validate and coerce the pressure string; `null` when absent or invalid. */
function parsePressure(value: unknown): MemoryPressure | null {
  if (typeof value !== 'string') return null;
  if (!VALID_PRESSURE.includes(value as MemoryPressure)) return null;
  return value as MemoryPressure;
}

/** Parse the optional top-level `memory` block; a missing or invalid block is `null`. */
function parseMemory(value: unknown): DeviceSnapshotView['memory'] {
  if (!isRecord(value)) return null;
  const pressure = parsePressure(value.pressure);
  if (pressure === null) return null;
  if (typeof value.source !== 'string') return null;
  const swapTotalMb = value.swapTotalMb;
  const swapUsedMb = value.swapUsedMb;
  if (swapTotalMb !== null && swapTotalMb !== undefined && !finiteNumber(swapTotalMb)) return null;
  if (swapUsedMb !== null && swapUsedMb !== undefined && !finiteNumber(swapUsedMb)) return null;
  return {
    swapTotalMb: finiteNumber(swapTotalMb) ? swapTotalMb : null,
    swapUsedMb: finiteNumber(swapUsedMb) ? swapUsedMb : null,
    pressure,
    source: value.source,
    launchesHeld: value.launchesHeld === true,
  };
}

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function formatInt(value: number): string {
  return Math.round(value).toLocaleString('en-US');
}

function readingRow(label: string, reading: DeviceSnapshotView['readings'][number] | undefined, format: (v: number) => string): DeviceReadingView {
  if (reading === undefined) return { label, value: '--', detail: '' };
  if (reading.value === null || reading.value === undefined) {
    return { label, value: '--', detail: `${reading.source}: ${reading.confidence}` };
  }
  const rendered = typeof reading.value === 'number' ? format(reading.value) : String(reading.value);
  return { label, value: rendered, detail: `${reading.source}: ${reading.confidence}` };
}

/** Display rows: CPU, RAM, swap, memory pressure, GPU/VRAM, disk; unknowns are `--`, never guesses. */
export function deviceRows(snap: DeviceSnapshotView): readonly DeviceReadingView[] {
  const byKey = new Map(snap.readings.map((r) => [r.key, r]));
  const gpu = snap.gpus[0];
  const rows: DeviceReadingView[] = [
    readingRow('CPU', byKey.get('cpus'), (v) => `${v} cores`),
    readingRow('Total RAM', byKey.get('totalRamMb'), (v) => `${formatInt(v)} MB`),
    readingRow('Free RAM', byKey.get('freeRamMb'), (v) => `${formatInt(v)} MB`),
    {
      label: 'Swap',
      value: snap.memory === null || snap.memory.swapUsedMb === null || snap.memory.swapTotalMb === null
        ? '--'
        : snap.memory.swapTotalMb === 0
          ? 'None'
          : `${formatInt(snap.memory.swapUsedMb)} of ${formatInt(snap.memory.swapTotalMb)} MB used`,
      detail: snap.memory === null
        ? 'not available on this system'
        : 'os memory: measured',
    },
    {
      label: 'Memory pressure',
      value: snap.memory === null || snap.memory.pressure === 'unknown'
        ? 'Not available on this system'
        : capitalize(snap.memory.pressure),
      detail: snap.memory === null ? '' : snap.memory.source + (snap.memory.launchesHeld ? ' — new workers wait for memory' : ''),
    },
    readingRow('Load (1 min)', byKey.get('load1'), (v) => v.toFixed(2)),
    readingRow('Disk (free)', byKey.get('freeDiskMb'), (v) => `${formatInt(v)} MB`),
    {
      label: 'GPU',
      value: gpu === undefined ? 'None detected' : `${gpu.vendor} ${gpu.model}`.trim(),
      detail: gpu === undefined ? 'gpu probe: unknown' : 'gpu probe: reported',
    },
    {
      label: 'VRAM',
      value: gpu?.vramMb != null ? `${formatInt(gpu.vramMb)} MB` : '--',
      detail: gpu?.vramMb != null ? 'gpu probe: reported' : 'gpu probe: unknown',
    },
  ];
  if (snap.nearlyFull) {
    const disk = rows.find((r) => r.label === 'Disk (free)');
    if (disk !== undefined) {
      const index = rows.indexOf(disk);
      rows[index] = { ...disk, detail: `${disk.detail} — nearly full` };
    }
  }
  return rows;
}

/** Sample age from the fetch timestamp; honest `just now` under a second. */
export function sampleAgeLabel(fetchedAtMs: number, nowMs: number): string {
  const ageSeconds = Math.max(0, Math.floor((nowMs - fetchedAtMs) / 1000));
  if (ageSeconds < 1) return 'sampled just now';
  if (ageSeconds < 60) return `sampled ${ageSeconds} s ago`;
  const minutes = Math.floor(ageSeconds / 60);
  return `sampled ${minutes} min ago`;
}
