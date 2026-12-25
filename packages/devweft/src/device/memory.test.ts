// memory-pressure-gate: per-platform parsers from sample output, the
// pressure classification, the hysteresis tracker and the scheduler cap.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyDarwin, classifyLinux, createPressureCapTracker, parseDarwinSwapUsage, parseDarwinVmStat,
  parseLinuxMeminfo, parseLinuxPsi, parseWindowsMemory, readMemory,
} from './memory.ts';
import { recommendWorkers } from './recommend.ts';

const MEMINFO = 'MemTotal:       31457280 kB\nMemFree:         5452595 kB\nMemAvailable:   13631488 kB\nSwapTotal:       8388604 kB\nSwapFree:        1887436 kB\n';
const PSI = 'some avg10=12.40 avg60=3.10 avg300=0.80 total=123456\nfull avg10=4.00 avg60=1.00 avg300=0.20 total=6543\n';

test('Linux: meminfo gives available RAM and swap; PSI some avg10 classifies', () => {
  assert.deepEqual(parseLinuxMeminfo(MEMINFO), { availableMb: 13312, swapTotalMb: 8191, swapUsedMb: 6348 });
  assert.equal(parseLinuxPsi(PSI), 12.4);
  assert.equal(classifyLinux(12.4, null, null, null), 'high');
  assert.equal(classifyLinux(3, null, null, null), 'elevated');
  assert.equal(classifyLinux(0.5, null, null, null), 'normal');
});

test('Linux without PSI: heavy swap plus little RAM is high; unreadable is unknown', () => {
  assert.equal(classifyLinux(null, 6000, 8000, 1000), 'high');
  assert.equal(classifyLinux(null, 6000, 8000, 13000), 'normal');
  assert.equal(classifyLinux(null, null, null, null), 'unknown');
});

test('macOS: swapusage, pressure level and vm_stat available memory', () => {
  assert.deepEqual(parseDarwinSwapUsage('vm.swapusage: total = 2048.00M  used = 1024.50M  free = 1023.50M  (encrypted)'), { swapTotalMb: 2048, swapUsedMb: 1025 });
  assert.deepEqual(parseDarwinSwapUsage('vm.swapusage: total = 3.00G  used = 0.00M  free = 3.00G'), { swapTotalMb: 3072, swapUsedMb: 0 });
  assert.equal(classifyDarwin('1\n'), 'normal');
  assert.equal(classifyDarwin('2'), 'elevated');
  assert.equal(classifyDarwin('4'), 'high');
  assert.equal(classifyDarwin('garbage'), 'unknown');
  const vm = 'Mach Virtual Memory Statistics: (page size of 16384 bytes)\nPages free:                                1000.\nPages active:                            400000.\nPages inactive:                          300000.\nPages speculative:                        20000.\n';
  assert.equal(parseDarwinVmStat(vm), 5015, 'spec scenario: cached memory is not reported as full');
  assert.equal(parseDarwinVmStat('nonsense'), null);
});

test('Windows: commit ratio classifies; page file is swap; bad JSON is unknown', () => {
  const s = parseWindowsMemory(JSON.stringify({ FreePhysical: 4194304, TotalVirtual: 10_000_000, FreeVirtual: 800_000, PageTotal: 4096, PageUsed: 1200 }));
  assert.equal(s.pressure, 'high');
  assert.equal(s.availableMb, 4096);
  assert.equal(s.swapTotalMb, 4096);
  assert.equal(s.swapUsedMb, 1200);
  assert.equal(parseWindowsMemory(JSON.stringify({ TotalVirtual: 100, FreeVirtual: 15 })).pressure, 'elevated');
  assert.equal(parseWindowsMemory(JSON.stringify({ TotalVirtual: 100, FreeVirtual: 50, PageTotal: null })).swapTotalMb, null);
  assert.equal(parseWindowsMemory('not json').pressure, 'unknown');
});

test('readMemory never throws: unreadable sources and unknown platforms are unknown', async () => {
  const fail = async (): Promise<string> => { throw new Error('nope'); };
  for (const os of ['linux', 'darwin', 'win32', 'freebsd']) {
    const s = await readMemory(os, { read: fail, exec: fail });
    assert.equal(s.pressure, 'unknown', os);
  }
  const linux = await readMemory('linux', { read: async (p) => (p.endsWith('meminfo') ? MEMINFO : PSI) });
  assert.equal(linux.pressure, 'high');
  assert.equal(linux.source, 'PSI /proc/pressure/memory');
});

test('tracker: engages after sustained high, ignores spikes, releases after sustained normal', () => {
  let t = 0;
  const tr = createPressureCapTracker({ windowMs: 30_000, now: () => t });
  tr.observe('high'); t = 20_000; tr.observe('elevated'); t = 40_000; tr.observe('high');
  assert.equal(tr.engaged, false, 'a spike shorter than the window changes nothing');
  t = 70_000; assert.equal(tr.observe('high'), true);
  t = 80_000; tr.observe('elevated'); t = 200_000; tr.observe('unknown');
  assert.equal(tr.engaged, true, 'elevated/unknown hold the state');
  tr.observe('normal'); t = 230_000; assert.equal(tr.observe('normal'), false);
});

test('scheduler: engaged pressure holds launches at running (min 1), never adds from swap', () => {
  const base = { maxWorkers: 6, freeRamMb: 30_000, cpus: 16, load1: 1, loadCapEngaged: false };
  const held = recommendWorkers({ ...base, running: 2, memoryPressureEngaged: true, memoryPressureSource: 'PSI' });
  assert.equal(held.workers, 2);
  assert.ok(held.reasons.some((r) => /memory pressure is high \(PSI\); new workers wait for memory/.test(r)));
  assert.equal(recommendWorkers({ ...base, running: 0, memoryPressureEngaged: true }).workers, 1);
  assert.equal(recommendWorkers({ ...base, running: 2, memoryPressureEngaged: false }).workers, 6);
});
