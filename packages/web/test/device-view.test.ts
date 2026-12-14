// Settings › Device model (R-N05, DW-016; ADR-023/019): readings parse
// from GET /v1/device; a null value renders `--`, never a guess; the
// worker recommendation rides along with its reasons. Stubbed fetch.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const DEVICE_BODY = {
  profile: {
    os: { value: 'linux/x64', source: 'os', confidence: 'measured' },
    cpus: { value: 8, source: 'os', confidence: 'measured' },
    totalRamMb: { value: 16384, source: 'os memory (totalmem)', confidence: 'measured' },
    freeRamMb: { value: null, source: 'os memory (freemem)', confidence: 'unknown' },
    load1: { value: 0.5, source: 'os loadavg', confidence: 'measured' },
    freeDiskMb: { value: 51200, source: 'fs.statfs (data root)', confidence: 'measured' },
    nearlyFull: false,
    gpusList: [{ vendor: 'NVIDIA', model: 'RTX 4070', vramMb: 12288 }],
    tools: [],
    sandboxAvailability: [
      { level: 'L0', available: true, label: 'L0 (reduced isolation)' },
      { level: 'L1', available: true, label: 'L1' },
    ],
  },
  maxWorkers: 4,
  recommendation: { workers: 3, reasons: ['free RAM bounds workers'] },
  sandbox: { level: 'L1', label: 'L1', reasons: ['L1 is available on this device'] },
  running: 1,
};

test('parseDeviceSnapshot keeps readings, GPU and recommendation', async () => {
  const mod = await import('../src/device-view-model.ts');
  const snap = mod.parseDeviceSnapshot(DEVICE_BODY);
  assert.ok(snap);
  assert.equal(snap.recommendation.workers, 3);
  assert.deepEqual(snap.recommendation.reasons, ['free RAM bounds workers']);
  assert.equal(snap.sandboxLabel, 'L1');
  assert.equal(snap.gpus.length, 1);
  assert.equal(snap.gpus[0]?.vramMb, 12288);
});

test('unknown readings render -- with source, known ones format values', async () => {
  const mod = await import('../src/device-view-model.ts');
  const snap = mod.parseDeviceSnapshot(DEVICE_BODY);
  assert.ok(snap);
  const rows = mod.deviceRows(snap);
  const byLabel = new Map(rows.map((r) => [r.label, r]));
  assert.equal(byLabel.get('CPU')?.value, '8 cores');
  assert.equal(byLabel.get('Free RAM')?.value, '--');
  assert.match(byLabel.get('Free RAM')?.detail ?? '', /unknown/);
  assert.equal(byLabel.get('Disk (free)')?.value, '51,200 MB');
  assert.equal(byLabel.get('GPU')?.value, 'NVIDIA RTX 4070');
  assert.equal(byLabel.get('VRAM')?.value, '12,288 MB');
});

test('no GPU detected renders the honest empty line, VRAM stays --', async () => {
  const mod = await import('../src/device-view-model.ts');
  const snap = mod.parseDeviceSnapshot({ ...DEVICE_BODY, profile: { ...DEVICE_BODY.profile, gpusList: [] } });
  assert.ok(snap);
  const rows = mod.deviceRows(snap);
  const byLabel = new Map(rows.map((r) => [r.label, r]));
  assert.equal(byLabel.get('GPU')?.value, 'None detected');
  assert.equal(byLabel.get('VRAM')?.value, '--');
});

test('sample age formats from the fetch timestamp', async () => {
  const mod = await import('../src/device-view-model.ts');
  assert.equal(mod.sampleAgeLabel(1000, 1000), 'sampled just now');
  assert.equal(mod.sampleAgeLabel(1000, 45000), 'sampled 44 s ago');
  assert.equal(mod.sampleAgeLabel(1000, 130000), 'sampled 2 min ago');
});

test('malformed device bodies parse to null', async () => {
  const mod = await import('../src/device-view-model.ts');
  assert.equal(mod.parseDeviceSnapshot(null), null);
  assert.equal(mod.parseDeviceSnapshot({}), null);
  assert.equal(mod.parseDeviceSnapshot({ profile: {} }), null);
});

test('GET /v1/device loads through the client into the parsed snapshot', async () => {
  const api = await import('../src/api.ts');
  const mod = await import('../src/device-view-model.ts');
  const original = globalThis.fetch;
  globalThis.fetch = (async (input: string | URL | Request) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    if (url.includes('/v1/device')) {
      return new Response(JSON.stringify(DEVICE_BODY), { status: 200, headers: { 'content-type': 'application/json' } });
    }
    return new Response(JSON.stringify({ error: { code: 'not-found', message: 'no' } }), { status: 404 });
  }) as typeof fetch;
  try {
    const result = await api.getDeviceSnapshot();
    assert.equal(result.ok, true);
    if (result.ok) assert.equal(mod.parseDeviceSnapshot(result.value)?.recommendation.workers, 3);
  } finally {
    globalThis.fetch = original;
  }
});
