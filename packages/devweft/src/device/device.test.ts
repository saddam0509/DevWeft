import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  detectDeviceProfile,
  recommendWorkers,
  recommendSandboxLevel,
  clampWorkerOverride,
  type DeviceProbe,
  type ProbeGpu,
  type ProbeTool,
} from './index.ts';

// M6-01 (design decisions 1–2; living device-profile spec, DW-016/021/023):
// detection over an injectable probe with sourced, confidence-rated
// readings; unreadable values are unknown, never zero or guessed; the
// worker recommendation never exceeds the caps and names each binding
// constraint; the sandbox recommendation reflects what is available.

function fixtureProbe(over: Partial<DeviceProbe> = {}): DeviceProbe {
  return {
    platform: 'linux',
    arch: 'x64',
    totalRamMb: 16384,
    freeRamMb: 12288,
    cpus: 8,
    load1: 0.5,
    freeDiskBytes: 51200 * 1024 * 1024,
    gpus: [{ vendor: 'acme', model: 'warp-9000', vramMb: 16384 }],
    tools: [
      { name: 'git', present: true, version: '2.44.0', path: '/usr/bin/git' },
      { name: 'gh', present: true, version: '2.50.0', path: '/usr/bin/gh' },
      { name: 'node', present: true, version: '24.0.0', path: '/usr/bin/node' },
    ],
    sandboxLevels: [
      { level: 'L0', available: true, label: 'L0 (reduced isolation)' },
      { level: 'L1', available: true, label: 'L1' },
      { level: 'L2', available: false, label: 'L2', reason: 'L2 sealed runs land in a later task' },
    ],
    ...over,
  };
}

test('complete fixture profile is reported field by field (scenario: Complete fixture profile is reported field by field)', async () => {
  const profile = await detectDeviceProfile(fixtureProbe());
  assert.equal(profile.os.value, 'linux/x64');
  assert.equal(profile.cpus.value, 8);
  assert.equal(profile.totalRamMb.value, 16384);
  assert.equal(profile.freeRamMb.value, 12288);
  assert.ok(Array.isArray(profile.gpusList));
  assert.equal(profile.gpusList.length, 1);
  assert.equal(profile.gpusList[0]?.vendor, 'acme');
  assert.equal(profile.gpusList[0]?.model, 'warp-9000');
  assert.equal(profile.gpusList[0]?.vramMb, 16384);
  assert.equal(profile.freeDiskMb.value, 51200);
  const node = profile.tools.find((t) => t.name === 'node');
  assert.ok(node);
  assert.equal(node.present, true);
  assert.equal(node.version, '24.0.0');
  assert.equal(node.path, '/usr/bin/node');
});

test('RAM reading names its source with measured confidence (scenario: RAM reading names its source)', async () => {
  const profile = await detectDeviceProfile(fixtureProbe());
  assert.equal(profile.freeRamMb.confidence, 'measured');
  assert.match(profile.freeRamMb.source, /os|memory/i);
  assert.equal(profile.totalRamMb.confidence, 'measured');
});

test('tool version is reported, not measured (scenario: Tool version is reported, not measured)', async () => {
  const profile = await detectDeviceProfile(fixtureProbe());
  const node = profile.tools.find((t) => t.name === 'node');
  assert.ok(node);
  assert.equal(node.reading.confidence, 'reported');
  assert.equal(node.version, '24.0.0'); // carried through unchanged
});

test('GPU present but VRAM unreadable omits vramMb (scenario: GPU present but VRAM unreadable)', async () => {
  const gpus: ProbeGpu[] = [{ vendor: 'acme', model: 'warp-9000', vramMb: null }];
  const profile = await detectDeviceProfile(fixtureProbe({ gpus }));
  assert.equal(profile.gpusList.length, 1);
  assert.equal('vramMb' in (profile.gpusList[0] as object), false);
  assert.ok(profile.gpusList[0]);
  assert.equal(profile.gpusList[0].vramReading?.confidence, 'unknown');
});

test('no GPU detected at all records unknown confidence with sources tried (scenario: No GPU can be detected at all)', async () => {
  const profile = await detectDeviceProfile(fixtureProbe({ gpus: [] }));
  assert.deepEqual(profile.gpusList, []);
  assert.equal(profile.gpusReading.confidence, 'unknown');
  assert.ok(profile.gpusReading.sourcesTried.length > 0);
});

test('a missing tool is reported absent and nothing is installed (scenarios: Detection on a fixture with a missing tool installs nothing; Container runtime missing from the fixture)', async () => {
  const tools: ProbeTool[] = [
    { name: 'git', present: true, version: '2.44.0', path: '/usr/bin/git' },
    { name: 'node', present: true, version: '24.0.0', path: '/usr/bin/node' },
    { name: 'docker', present: false },
    { name: 'podman', present: false },
  ];
  const profile = await detectDeviceProfile(fixtureProbe({ tools }));
  const docker = profile.tools.find((t) => t.name === 'docker');
  assert.ok(docker);
  assert.equal(docker.present, false);
  assert.equal(docker.version, undefined);
  const podman = profile.tools.find((t) => t.name === 'podman');
  assert.ok(podman);
  assert.equal(podman.present, false);
  // No install fields, no offer side channel in the profile.
  assert.equal('installOffer' in profile, false);
});

test('data root nearly full: disk reading measured at 512 MB (scenario: Data root nearly full)', async () => {
  const profile = await detectDeviceProfile(fixtureProbe({ freeDiskBytes: 512 * 1024 * 1024 }));
  assert.equal(profile.freeDiskMb.value, 512);
  assert.equal(profile.freeDiskMb.confidence, 'measured');
  assert.equal(profile.nearlyFull, true);
});

test('data root has ample space: measured, no nearly-full flag (scenario: Data root has ample space)', async () => {
  const profile = await detectDeviceProfile(fixtureProbe());
  assert.equal(profile.freeDiskMb.value, 51200);
  assert.equal(profile.freeDiskMb.confidence, 'measured');
  assert.equal(profile.nearlyFull, false);
});

test('unreadable RAM is unknown, never zero (scenario: Unreadable values are unknown, never zero or guessed)', async () => {
  const profile = await detectDeviceProfile(fixtureProbe({ freeRamMb: null, totalRamMb: null }));
  assert.equal(profile.freeRamMb.value, null);
  assert.equal(profile.freeRamMb.confidence, 'unknown');
  assert.equal(profile.totalRamMb.value, null);
  assert.equal(profile.totalRamMb.confidence, 'unknown');
});

test('ample RAM recommends the capped maximum (scenario: Ample RAM recommends the capped maximum)', () => {
  const rec = recommendWorkers({ maxWorkers: 4, freeRamMb: 16384, cpus: 8, load1: 0.5, running: 0 });
  assert.equal(rec.workers, 4);
  assert.ok(rec.reasons.some((r) => /cap/i.test(r)), rec.reasons.join('; '));
});

test('low RAM lowers the worker count below the cap (scenario: Low RAM lowers the worker count below the cap)', () => {
  const rec = recommendWorkers({ maxWorkers: 4, freeRamMb: 4096, cpus: 8, load1: 0.5, running: 0 });
  assert.equal(rec.workers, 2);
  assert.ok(rec.reasons.some((r) => /free RAM/i.test(r)), rec.reasons.join('; '));
});

test('running workers are not counted twice (scenario: Running workers are not counted twice)', () => {
  const rec = recommendWorkers({ maxWorkers: 2, freeRamMb: 6100, cpus: 8, load1: 0.5, running: 1 });
  assert.equal(rec.workers, 2);
});

test('a configured budget changes the RAM bound (scenario: A configured budget changes the RAM bound)', () => {
  const rec = recommendWorkers({ maxWorkers: 4, freeRamMb: 6144, cpus: 8, load1: 0.5, running: 0, perWorkerMb: 2048 });
  assert.equal(rec.workers, 2);
  assert.ok(rec.reasons.some((r) => /2048 MB per worker/.test(r)), rec.reasons.join('; '));
});

test('cap of one is never exceeded (scenario: Cap of one is never exceeded)', () => {
  const rec = recommendWorkers({ maxWorkers: 1, freeRamMb: 32768, cpus: 16, load1: 0.1, running: 0 });
  assert.equal(rec.workers, 1);
});

test('unknown RAM falls back to one worker with a reason (design decision 2)', () => {
  const rec = recommendWorkers({ maxWorkers: 4, freeRamMb: null, cpus: 8, load1: 0.5, running: 0 });
  assert.equal(rec.workers, 1);
  assert.ok(rec.reasons.some((r) => /unknown/i.test(r)), rec.reasons.join('; '));
});

test('CPU bound is at most cpus - 1 with a minimum of 1 (design decision 2)', () => {
  const rec = recommendWorkers({ maxWorkers: 8, freeRamMb: 65536, cpus: 2, load1: 0.2, running: 0 });
  assert.equal(rec.workers, 1);
  const single = recommendWorkers({ maxWorkers: 8, freeRamMb: 65536, cpus: 1, load1: 0.2, running: 0 });
  assert.equal(single.workers, 1);
});

test('high CPU load caps the recommendation at running (scenario: High CPU load holds the count)', () => {
  const rec = recommendWorkers({ maxWorkers: 4, freeRamMb: 16384, cpus: 4, load1: 3.6, running: 2 });
  assert.ok(rec.workers <= 2);
  assert.ok(rec.reasons.some((r) => /load|CPU/i.test(r)), rec.reasons.join('; '));
});

test('load just below the threshold does not cap (design decision 2)', () => {
  const rec = recommendWorkers({ maxWorkers: 4, freeRamMb: 16384, cpus: 4, load1: 3.5, running: 0 });
  assert.equal(rec.workers, 3); // cpus - 1
});

// M9-07 (#89): instantaneous high load with nothing running must never
// recommend 0 — the cap only limits *additional* parallel attempts.
test('high CPU load with nothing running still recommends one worker (scenario: The cap never falls below one running attempt)', () => {
  const rec = recommendWorkers({ maxWorkers: 4, freeRamMb: 16384, cpus: 4, load1: 4.0, running: 0 });
  assert.equal(rec.workers, 1);
  assert.ok(rec.reasons.some((r) => /load|CPU/i.test(r)), rec.reasons.join('; '));
});

test('engaged load cap floors the recommendation at one when nothing runs (scenario: The cap never falls below one running attempt)', () => {
  const rec = recommendWorkers({
    maxWorkers: 4, freeRamMb: 16384, cpus: 8, load1: 7.6, running: 0, loadCapEngaged: true,
  });
  assert.equal(rec.workers, 1);
  assert.ok(rec.reasons.some((r) => /load/i.test(r)), rec.reasons.join('; '));
});

test('engaged load cap holds at the running count when attempts run (scenario: High CPU load holds the count)', () => {
  const rec = recommendWorkers({
    maxWorkers: 4, freeRamMb: 16384, cpus: 8, load1: 7.6, running: 2, loadCapEngaged: true,
  });
  assert.ok(rec.workers <= 2);
  assert.ok(rec.reasons.some((r) => /load/i.test(r)), rec.reasons.join('; '));
});

test('a tracker holding the cap off overrides a momentary high reading (scenario: Oscillating load inside the window produces no cap change)', () => {
  const rec = recommendWorkers({
    maxWorkers: 4, freeRamMb: 16384, cpus: 4, load1: 4.0, running: 0, loadCapEngaged: false,
  });
  assert.equal(rec.workers, 3); // cpus - 1; instantaneous reading ignored
});

test('custom high threshold is honoured by the instantaneous fallback (design decision 2)', () => {
  const rec = recommendWorkers({
    maxWorkers: 4, freeRamMb: 16384, cpus: 4, load1: 3.6, running: 2, loadHighPerCpu: 1.2,
  });
  assert.ok(rec.workers > 2, `0.90 per CPU is below the custom 1.2 threshold, got ${rec.workers}`);
});

test('L1 available is recommended (scenario: L1 available is recommended)', async () => {
  const profile = await detectDeviceProfile(fixtureProbe());
  const rec = recommendSandboxLevel(profile);
  assert.equal(rec.level, 'L1');
  assert.ok(rec.reasons.some((r) => /L1/.test(r) && /available/i.test(r)), rec.reasons.join('; '));
});

test('unavailable L1 is reflected, never labelled L1 (scenario: Unavailable L1 is reflected in the recommendation)', async () => {
  const probe = fixtureProbe({
    sandboxLevels: [
      { level: 'L0', available: true, label: 'L0 (reduced isolation)' },
      { level: 'L1', available: false, label: 'L1', reason: 'bwrap not found at an absolute system path' },
      { level: 'L2', available: false, label: 'L2', reason: 'L2 sealed runs land in a later task' },
    ],
  });
  const profile = await detectDeviceProfile(probe);
  const rec = recommendSandboxLevel(profile);
  assert.equal(rec.level, 'L0');
  assert.ok(rec.reasons.some((r) => /L1/.test(r) && /unavailable/i.test(r)), rec.reasons.join('; '));
  assert.ok(rec.reasons.some((r) => /bwrap/.test(r)), rec.reasons.join('; '));
  assert.notEqual(rec.label, 'L1');
});

test('user override above the cap is clamped to the cap (scenario: User override above the cap is clamped to the cap)', () => {
  const out = clampWorkerOverride(8, 4, 2, []);
  assert.equal(out.workers, 4);
  assert.ok(out.reasons.some((r) => /clamp/i.test(r)), out.reasons.join('; '));
});

test('user override within the caps takes effect (scenario: User override within the caps takes effect)', () => {
  const out = clampWorkerOverride(3, 4, 2, ['free RAM (6144 MB free) allows 2']);
  assert.equal(out.workers, 3);
  assert.ok(!out.reasons.some((r) => /clamp/i.test(r)), out.reasons.join('; '));
});
