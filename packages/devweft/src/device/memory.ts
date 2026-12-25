// Memory pressure and swap (memory-pressure-gate; device-profile spec
// "Memory pressure and swap are read per platform"). Built-in OS
// interfaces only, no new dependency, no shell: Linux /proc files, macOS
// sysctl + vm_stat, Windows one PowerShell CIM query. Parsers are pure so
// every platform is unit-tested from sample output; the sampler refreshes
// in the background because the scheduler's capacity tick is synchronous.
import { execFile } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { platform as hostPlatform } from 'node:os';

export type PressureLevel = 'normal' | 'elevated' | 'high' | 'unknown';

export interface MemorySample {
  /** Available (reclaimable) RAM in MB; null when unreadable. */
  availableMb: number | null;
  swapTotalMb: number | null;
  swapUsedMb: number | null;
  pressure: PressureLevel;
  /** Where the pressure reading came from, shown to the user. */
  source: string;
}

export const UNKNOWN_SAMPLE: MemorySample = {
  availableMb: null, swapTotalMb: null, swapUsedMb: null, pressure: 'unknown', source: 'not available on this system',
};

const MB = 1024 * 1024;

// ------------------------------------------------------------------ Linux

/** `/proc/meminfo` → available RAM and swap, MB (values are kB). */
export function parseLinuxMeminfo(text: string): Pick<MemorySample, 'availableMb' | 'swapTotalMb' | 'swapUsedMb'> {
  const kb = (key: string): number | null => {
    const m = new RegExp(`^${key}:\\s+(\\d+)\\s*kB`, 'm').exec(text);
    return m ? Number(m[1]) : null;
  };
  const avail = kb('MemAvailable');
  const total = kb('SwapTotal');
  const free = kb('SwapFree');
  return {
    availableMb: avail === null ? null : Math.floor(avail / 1024),
    swapTotalMb: total === null ? null : Math.floor(total / 1024),
    swapUsedMb: total === null || free === null ? null : Math.floor((total - free) / 1024),
  };
}

/** `/proc/pressure/memory` → `some avg10` (share of the last 10 s stalled), or null. */
export function parseLinuxPsi(text: string): number | null {
  const m = /^some\s+avg10=([\d.]+)/m.exec(text);
  return m ? Number(m[1]) : null;
}

export function classifyLinux(psiAvg10: number | null, swapUsedMb: number | null, swapTotalMb: number | null, availableMb: number | null, reserveMb = 2048): PressureLevel {
  if (psiAvg10 !== null) return psiAvg10 >= 10 ? 'high' : psiAvg10 >= 2 ? 'elevated' : 'normal';
  // Kernels without PSI: heavy swap use AND little RAM left means pressure.
  if (swapUsedMb === null || swapTotalMb === null || availableMb === null) return 'unknown';
  if (swapTotalMb > 0 && swapUsedMb / swapTotalMb >= 0.5 && availableMb < reserveMb) return 'high';
  return availableMb < reserveMb ? 'elevated' : 'normal';
}

// ------------------------------------------------------------------ macOS

function toMb(value: string, unit: string): number {
  const n = Number(value);
  return Math.round(unit === 'G' ? n * 1024 : unit === 'K' ? n / 1024 : n);
}

/** `sysctl vm.swapusage` → swap MB, e.g. "total = 2048.00M  used = 1024.50M  free = 1023.50M". */
export function parseDarwinSwapUsage(text: string): Pick<MemorySample, 'swapTotalMb' | 'swapUsedMb'> {
  const total = /total\s*=\s*([\d.]+)([KMG])/.exec(text);
  const used = /used\s*=\s*([\d.]+)([KMG])/.exec(text);
  return {
    swapTotalMb: total ? toMb(total[1]!, total[2]!) : null,
    swapUsedMb: used ? toMb(used[1]!, used[2]!) : null,
  };
}

/** `sysctl -n kern.memorystatus_vm_pressure_level`: 1 normal, 2 warn, 4 critical. */
export function classifyDarwin(levelText: string): PressureLevel {
  const n = Number(levelText.trim());
  return n === 1 ? 'normal' : n === 2 ? 'elevated' : n === 4 ? 'high' : 'unknown';
}

/**
 * `vm_stat` → available MB = free + inactive + speculative pages. Unlike
 * `os.freemem()` (free pages only) this counts cache macOS reclaims on demand.
 */
export function parseDarwinVmStat(text: string): number | null {
  const size = /page size of (\d+) bytes/.exec(text);
  const pages = (label: string): number | null => {
    const m = new RegExp(`^Pages ${label}:\\s+(\\d+)\\.?`, 'm').exec(text);
    return m ? Number(m[1]) : null;
  };
  const free = pages('free');
  const inactive = pages('inactive');
  const speculative = pages('speculative') ?? 0;
  if (!size || free === null || inactive === null) return null;
  return Math.floor(((free + inactive + speculative) * Number(size[1])) / MB);
}

// ------------------------------------------------------------------ Windows

/** The one PowerShell query; sizes in KB (OS) and MB (page file). */
export const WINDOWS_QUERY =
  '$o=Get-CimInstance Win32_OperatingSystem;$p=Get-CimInstance Win32_PageFileUsage;' +
  '[pscustomobject]@{FreePhysical=$o.FreePhysicalMemory;TotalVirtual=$o.TotalVirtualMemorySize;FreeVirtual=$o.FreeVirtualMemory;' +
  'PageTotal=($p|Measure-Object AllocatedBaseSize -Sum).Sum;PageUsed=($p|Measure-Object CurrentUsage -Sum).Sum}|ConvertTo-Json -Compress';

export function parseWindowsMemory(json: string): MemorySample {
  let o: Record<string, unknown>;
  try { o = JSON.parse(json) as Record<string, unknown>; } catch { return UNKNOWN_SAMPLE; }
  const num = (k: string): number | null => (typeof o[k] === 'number' && Number.isFinite(o[k]) ? (o[k] as number) : null);
  const freePhys = num('FreePhysical');
  const totalVirt = num('TotalVirtual');
  const freeVirt = num('FreeVirtual');
  let pressure: PressureLevel = 'unknown';
  if (totalVirt !== null && freeVirt !== null && totalVirt > 0) {
    const commit = (totalVirt - freeVirt) / totalVirt;
    pressure = commit >= 0.9 ? 'high' : commit >= 0.8 ? 'elevated' : 'normal';
  }
  return {
    availableMb: freePhys === null ? null : Math.floor(freePhys / 1024),
    swapTotalMb: num('PageTotal'),
    swapUsedMb: num('PageUsed'),
    pressure,
    source: 'committed memory vs commit limit (CIM)',
  };
}

// ------------------------------------------------------------------ sampler

type Run = (file: string, args: string[]) => Promise<string>;

const run: Run = (file, args) => new Promise((resolve, reject) => {
  execFile(file, args, { timeout: 5000, windowsHide: true }, (err, stdout) => (err ? reject(err) : resolve(String(stdout))));
});

/** One reading for this platform; never throws (unreadable → unknown). */
export async function readMemory(os: string = hostPlatform(), deps: { read?: (p: string) => Promise<string>; exec?: Run } = {}): Promise<MemorySample> {
  const read = deps.read ?? ((p: string) => readFile(p, 'utf8'));
  const exec = deps.exec ?? run;
  const tryText = async (f: () => Promise<string>): Promise<string | null> => { try { return await f(); } catch { return null; } };
  if (os === 'linux') {
    const info = await tryText(() => read('/proc/meminfo'));
    const psiText = await tryText(() => read('/proc/pressure/memory'));
    const m = info === null ? { availableMb: null, swapTotalMb: null, swapUsedMb: null } : parseLinuxMeminfo(info);
    const psi = psiText === null ? null : parseLinuxPsi(psiText);
    return {
      ...m,
      pressure: classifyLinux(psi, m.swapUsedMb, m.swapTotalMb, m.availableMb),
      source: psi !== null ? 'PSI /proc/pressure/memory' : 'swap use and available RAM (/proc/meminfo)',
    };
  }
  if (os === 'darwin') {
    const [swap, level, vm] = await Promise.all([
      tryText(() => exec('sysctl', ['vm.swapusage'])),
      tryText(() => exec('sysctl', ['-n', 'kern.memorystatus_vm_pressure_level'])),
      tryText(() => exec('vm_stat', [])),
    ]);
    return {
      availableMb: vm === null ? null : parseDarwinVmStat(vm),
      ...(swap === null ? { swapTotalMb: null, swapUsedMb: null } : parseDarwinSwapUsage(swap)),
      pressure: level === null ? 'unknown' : classifyDarwin(level),
      source: 'macOS memory pressure level (sysctl)',
    };
  }
  if (os === 'win32') {
    const json = await tryText(() => exec('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', WINDOWS_QUERY]));
    return json === null ? UNKNOWN_SAMPLE : parseWindowsMemory(json);
  }
  return UNKNOWN_SAMPLE;
}

export interface MemorySampler {
  /** Latest sample (UNKNOWN_SAMPLE until the first read lands). */
  latest(): MemorySample;
}

let shared: MemorySampler | undefined;

/**
 * Process-wide background sampler: Linux/macOS every 5 s, Windows every
 * 30 s (PowerShell start-up is slow). The timer is unref'd so it never
 * keeps the process alive.
 */
export function memorySampler(): MemorySampler {
  if (shared) return shared;
  let last: MemorySample = UNKNOWN_SAMPLE;
  const refresh = (): void => { void readMemory().then((s) => { last = s; }); };
  refresh();
  setInterval(refresh, hostPlatform() === 'win32' ? 30_000 : 5_000).unref();
  shared = { latest: () => last };
  return shared;
}

// ------------------------------------------------------------------ hysteresis

export interface PressureCapTracker {
  observe(level: PressureLevel): boolean;
  readonly engaged: boolean;
}

/**
 * Engage after `high` holds for the window; release after `normal` holds
 * for the window; `elevated`/`unknown` keep the current state (dead band).
 */
export function createPressureCapTracker(options: { windowMs?: number; now?: () => number } = {}): PressureCapTracker {
  const windowMs = options.windowMs ?? 30_000;
  const now = options.now ?? Date.now;
  let engaged = false;
  let since: number | undefined;
  return {
    get engaged() { return engaged; },
    observe(level: PressureLevel): boolean {
      const toward = engaged ? level === 'normal' : level === 'high';
      if (!toward) { since = undefined; return engaged; }
      const t = now();
      since ??= t;
      if (t - since >= windowMs) { engaged = !engaged; since = undefined; }
      return engaged;
    },
  };
}
