// Computer gauges for the Agents screen: cpu, memory, disk and network from
// /proc and statfs (Linux), falling back to node:os elsewhere. No dependencies;
// a reading that cannot be taken is null and shows as "—".
import { readFileSync, statfsSync } from 'node:fs';
import { cpus, freemem, homedir, totalmem } from 'node:os';
import type { SysInfo } from './store.ts';
import { memorySampler } from '../../device/memory.ts';

export interface SysSample { at: number; busy: number; idle: number; rx: number; tx: number }

const read = (path: string): string | null => { try { return readFileSync(path, 'utf8'); } catch { return null; } };

/** `/proc/stat` first line → busy and idle jiffies. */
export function parseCpu(stat: string): { busy: number; idle: number } | null {
  const m = /^cpu\s+(.+)$/m.exec(stat);
  if (!m) return null;
  const v = m[1]!.trim().split(/\s+/).map(Number);
  const idle = (v[3] ?? 0) + (v[4] ?? 0);
  const total = v.slice(0, 8).reduce((a, b) => a + (Number.isFinite(b) ? b : 0), 0);
  return { busy: total - idle, idle };
}
/** `/proc/net/dev` → received and sent bytes over every interface but loopback. */
export function parseNet(dev: string): { rx: number; tx: number } {
  let rx = 0;
  let tx = 0;
  for (const line of dev.split('\n').slice(2)) {
    const [name, rest] = line.split(':');
    if (!rest || name!.trim() === 'lo') continue;
    const f = rest.trim().split(/\s+/).map(Number);
    rx += f[0] ?? 0;
    tx += f[8] ?? 0;
  }
  return { rx, tx };
}
/** `/proc/meminfo` → used and total bytes (MemAvailable counts as free). */
export function parseMem(info: string): { used: number; total: number } | null {
  const kb = (k: string): number | null => { const m = new RegExp(`^${k}:\\s+(\\d+)`, 'm').exec(info); return m ? Number(m[1]) * 1024 : null; };
  const total = kb('MemTotal');
  const avail = kb('MemAvailable');
  return total === null || avail === null ? null : { used: total - avail, total };
}

function cpuFallback(): { busy: number; idle: number } {
  let busy = 0;
  let idle = 0;
  for (const c of cpus()) { idle += c.times.idle; busy += c.times.user + c.times.nice + c.times.sys + c.times.irq; }
  return { busy, idle };
}

/** One reading; rates and cpu % need the previous sample. */
export function readSys(prev: SysSample | null, now = Date.now()): { info: SysInfo; sample: SysSample } {
  const stat = read('/proc/stat');
  const cpu = (stat === null ? null : parseCpu(stat)) ?? cpuFallback();
  const netText = read('/proc/net/dev');
  const net = netText === null ? null : parseNet(netText);
  const memText = read('/proc/meminfo');
  const mem = (memText === null ? null : parseMem(memText)) ?? { used: totalmem() - freemem(), total: totalmem() };
  let disk: number | null = null;
  let diskFree: number | null = null;
  try {
    const fs = statfsSync(homedir());
    const total = fs.blocks * fs.bsize;
    diskFree = fs.bavail * fs.bsize;
    disk = total > 0 ? Math.round(((total - fs.bfree * fs.bsize) / total) * 100) : null;
  } catch { /* no statfs here */ }
  // memory-pressure-gate: swap and pressure from the shared per-platform sampler.
  const m = memorySampler().latest();
  const swap = m.swapTotalMb !== null && m.swapUsedMb !== null && m.swapTotalMb > 0 ? Math.round((m.swapUsedMb / m.swapTotalMb) * 100) : null;
  const sample: SysSample = { at: now, busy: cpu.busy, idle: cpu.idle, rx: net?.rx ?? 0, tx: net?.tx ?? 0 };
  const dt = prev === null ? 0 : (now - prev.at) / 1000;
  const dBusy = prev === null ? 0 : cpu.busy - prev.busy;
  const dAll = prev === null ? 0 : dBusy + cpu.idle - prev.idle;
  return {
    sample,
    info: {
      cpu: dAll > 0 ? Math.round((dBusy / dAll) * 100) : null,
      mem: mem.total > 0 ? Math.round((mem.used / mem.total) * 100) : null, memUsed: mem.used, memTotal: mem.total,
      disk, diskFree,
      rx: net !== null && prev !== null && dt > 0 ? Math.max(0, (net.rx - prev.rx) / dt) : null,
      tx: net !== null && prev !== null && dt > 0 ? Math.max(0, (net.tx - prev.tx) / dt) : null,
      swap, swapUsedMb: m.swapUsedMb, swapTotalMb: m.swapTotalMb, pressure: m.pressure,
    },
  };
}

export function bytes(n: number | null, unit = ''): string {
  if (n === null) return '—';
  const u = ['B', 'KB', 'MB', 'GB', 'TB'];
  let i = 0;
  let v = n;
  while (v >= 1024 && i < u.length - 1) { v /= 1024; i += 1; }
  return `${v >= 100 || i === 0 ? Math.round(v) : v.toFixed(1)}${u[i]}${unit}`;
}
/** Short gigabytes, as in "16/30G" and "43G free". */
export const gig = (n: number | null): string => (n === null ? '—' : `${Math.round(n / 1024 ** 3)}`);
