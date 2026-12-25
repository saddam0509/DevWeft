import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Platform } from '../platform/index.ts';
import type { DataRoots } from '../platform/index.ts';
import { EXIT_OK, EXIT_USAGE, EXIT_UNREACHABLE } from './client.ts';
import type { ClientOutcome } from './client.ts';
import { runDeviceCommand } from './device.ts';
import type { DeviceApiClient, DeviceSnapshotBody } from './device.ts';
import type { CliIo } from './index.ts';

// M6-01 task 2.3 (design decision 5): `devweft device` is a loopback
// client only — it never opens the store or probes the device; with no
// controller running it reports unreachable (exit 4); output renders the
// profile and recommendation as data (ADR-017/018/020).

interface Capture {
  io: CliIo;
  out: string[];
  err: string[];
}

function ioFor(cwd: string): Capture {
  const out: string[] = [];
  const err: string[] = [];
  const io: CliIo = {
    stdout: (t: string) => { out.push(t); },
    stderr: (t: string) => { err.push(t); },
    prompt: async () => '',
    cwd,
    env: {},
  };
  return { io, out, err };
}

function rootsFor(home: string): DataRoots {
  return Platform.paths({ home, env: {}, cwd: home });
}

function stubClient(body: DeviceSnapshotBody | { fail: ClientOutcome<never> }): { client: DeviceApiClient; calls: string[] } {
  const calls: string[] = [];
  const client: DeviceApiClient = {
    async request<T>(_method: string, path: string): Promise<ClientOutcome<T>> {
      calls.push(path);
      if ('fail' in body) return body.fail as ClientOutcome<T>;
      return { ok: true, value: body as T };
    },
  };
  return { client, calls };
}

const sampleBody: DeviceSnapshotBody = {
  profile: {
    os: { value: 'linux/x64', source: 'os', confidence: 'measured' },
    cpus: { value: 8, source: 'os', confidence: 'measured' },
    totalRamMb: { value: 16384, source: 'os memory (totalmem)', confidence: 'measured' },
    freeRamMb: { value: 12288, source: 'os memory (freemem)', confidence: 'measured' },
    load1: { value: 0.5, source: 'os loadavg', confidence: 'measured' },
    freeDiskMb: { value: 51200, source: 'fs.statfs (data root)', confidence: 'measured' },
    nearlyFull: false,
    gpusList: [],
    tools: [
      { name: 'node', present: true, version: '24.0.0', path: '/usr/bin/node' },
      { name: 'docker', present: false },
    ],
    sandboxAvailability: [
      { level: 'L0', available: true, label: 'L0 (reduced isolation)' },
      { level: 'L1', available: false, label: 'L1', reason: 'bwrap not found' },
    ],
  },
  maxWorkers: 4,
  recommendation: { workers: 3, reasons: ['free RAM (12288 MB free) allows 3 worker(s)'] },
  sandbox: { level: 'L0', label: 'L0 (reduced isolation)', reasons: ['L1 is unavailable: bwrap not found'] },
  running: 1,
};

test('device prints the profile and the current recommendation (human mode)', async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-device-cli-'));
  try {
    const h = ioFor(home);
    const { client, calls } = stubClient(sampleBody);
    const code = await runDeviceCommand({ roots: rootsFor(home), args: [], json: false, client }, h.io);
    assert.equal(code, EXIT_OK);
    assert.deepEqual(calls, ['/v1/device']);
    const out = h.out.join('');
    assert.match(out, /linux\/x64/);
    assert.match(out, /12288/);
    assert.match(out, /workers: 3/);
    assert.match(out, /cap maxWorkers 4/);
    assert.match(out, /tool docker: absent/);
    assert.match(out, /sandbox level: L0 \(reduced isolation\)/);
  } finally { rmSync(home, { recursive: true, force: true }); }
});

test('device prints swap and memory pressure when the controller sends them', async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-device-cli-'));
  try {
    const h = ioFor(home);
    const body = { ...sampleBody, memory: { swapTotalMb: 8191, swapUsedMb: 6353, pressure: 'high', source: 'PSI /proc/pressure/memory', launchesHeld: true } };
    const { client } = stubClient(body);
    assert.equal(await runDeviceCommand({ roots: rootsFor(home), args: [], json: false, client }, h.io), EXIT_OK);
    const out = h.out.join('');
    assert.match(out, /swap: +6353 of 8191 MB used/);
    assert.match(out, /memory pressure: high \(PSI \/proc\/pressure\/memory\) — new workers wait for memory/);
  } finally { rmSync(home, { recursive: true, force: true }); }
});

test('device --json emits exactly one JSON object', async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-device-cli-'));
  try {
    const h = ioFor(home);
    const { client } = stubClient(sampleBody);
    const code = await runDeviceCommand({ roots: rootsFor(home), args: [], json: true, client }, h.io);
    assert.equal(code, EXIT_OK);
    const lines = h.out.join('').trim().split('\n').filter(Boolean);
    assert.equal(lines.length, 1);
    const parsed = JSON.parse(lines[0] as string) as DeviceSnapshotBody;
    assert.equal(parsed.recommendation.workers, 3);
    assert.equal(parsed.profile.freeRamMb.value, 12288);
  } finally { rmSync(home, { recursive: true, force: true }); }
});

test('device with no controller running reports unreachable (exit 4) through the real client', async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-device-cli-'));
  try {
    const h = ioFor(home);
    const code = await runDeviceCommand({ roots: rootsFor(home), args: [], json: false }, h.io);
    assert.equal(code, EXIT_UNREACHABLE);
    assert.match(h.err.join(''), /controller unreachable/);
  } finally { rmSync(home, { recursive: true, force: true }); }
});

test('unknown options are usage errors before any connection (exit 2)', async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-device-cli-'));
  try {
    const h = ioFor(home);
    const { client, calls } = stubClient(sampleBody);
    const code = await runDeviceCommand({ roots: rootsFor(home), args: ['--bogus'], json: false, client }, h.io);
    assert.equal(code, EXIT_USAGE);
    assert.equal(calls.length, 0);
    assert.match(h.err.join(''), /Usage: devweft device/);
  } finally { rmSync(home, { recursive: true, force: true }); }
});
