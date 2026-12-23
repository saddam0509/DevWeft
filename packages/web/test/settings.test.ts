// Settings model (m12-tui-setup-web-settings-doctor, DW-003/DW-024;
// ADR-019/028/032/041): Settings is live (LIVE_SECTION_IDS), the device
// summary parses from discovery (or explicit unavailable), and the
// doctor report parses from /v1/doctor with checks/outbound/paths
// verbatim. Stubbed fetch — no network. (Section-fixture retirement
// is covered by sections-live.test.ts, M12 #104.)
import { test } from 'node:test';
import assert from 'node:assert/strict';

interface StubResponse {
  status: number;
  body: unknown;
}

async function withFetch<T>(
  respondByPath: (path: string) => StubResponse,
  fn: () => Promise<T>,
): Promise<T> {
  const original = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const r = respondByPath(url);
    return new Response(JSON.stringify(r.body), {
      status: r.status,
      headers: { 'content-type': 'application/json' },
    });
  }) as typeof fetch;
  try {
    return await fn();
  } finally {
    globalThis.fetch = original;
  }
}

const DOCTOR_BODY = {
  supported: true,
  paths: {
    config: '/home/tester/.config/devweft',
    data: '/home/tester/.local/share/devweft',
    logs: '/home/tester/.local/state/devweft/logs',
    cache: '/home/tester/.cache/devweft',
  },
  warnings: ['low disk'],
  checks: [
    { id: 'sandbox', status: 'ok', detail: 'bwrap found' },
    { id: 'disk', status: 'warn', detail: 'disk nearly full' },
    { id: 'acl', status: 'fail', detail: 'config not owner-only' },
  ],
  outboundDestinations: ['https://api.example.com'],
};

const DISCOVERY_BODY = {
  scannedAt: '2026-12-12T00:00:00Z',
  agents: [],
  gateways: [],
  localServers: [],
  envKeys: [],
  device: { cpuCores: 8, memoryGb: 16, gpu: 'NVIDIA RTX 4070', recommendedWorkers: 4 },
};

test('settings is a live section (not the placeholder path)', async () => {
  const mod = await import('../src/sections.ts');
  assert.equal(mod.isLiveSection('settings'), true);
  assert.ok(mod.LIVE_SECTION_IDS.includes('settings'));
});

test('parseDeviceSummary reads the discovery device block', async () => {
  const mod = await import('../src/settings.ts');
  const device = mod.parseDeviceSummary(DISCOVERY_BODY.device);
  assert.deepEqual(device, { cpuCores: 8, memoryGb: 16, gpu: 'NVIDIA RTX 4070', recommendedWorkers: 4 });
  assert.equal(mod.deviceSummaryLine(device), '8 cores · 16 GB · NVIDIA RTX 4070 · recommended workers 4');
});

test('missing device reads as an explicit unavailable summary, never a guess', async () => {
  const mod = await import('../src/settings.ts');
  assert.equal(mod.parseDeviceSummary(undefined), null);
  assert.equal(mod.parseDeviceSummary({}), null);
  assert.equal(mod.parseDeviceSummary(null), null);
  assert.equal(mod.deviceSummaryLine(null), 'Device summary unavailable.');
});

test('parseDoctorReport keeps checks, outbound and paths verbatim', async () => {
  const mod = await import('../src/settings.ts');
  const report = mod.parseDoctorReport(DOCTOR_BODY);
  assert.ok(report);
  assert.equal(report.supported, true);
  assert.deepEqual(report.checks, DOCTOR_BODY.checks);
  assert.deepEqual(report.outboundDestinations, ['https://api.example.com']);
  assert.equal(report.paths.data, '/home/tester/.local/share/devweft');
  assert.deepEqual(report.warnings, ['low disk']);
  assert.deepEqual(mod.doctorPathRows(report).map((r) => r.label), ['Config', 'Data', 'Logs', 'Cache']);
  assert.equal(mod.doctorStatusWord('ok'), 'ok');
  assert.equal(mod.doctorStatusWord('warn'), 'warn');
  assert.equal(mod.doctorStatusWord('fail'), 'fail');
});

test('a malformed doctor body parses to null (doctor-unavailable, not fixtures)', async () => {
  const mod = await import('../src/settings.ts');
  assert.equal(mod.parseDoctorReport(null), null);
  assert.equal(mod.parseDoctorReport({}), null);
  assert.equal(mod.parseDoctorReport({ supported: 'yes' }), null);
});

test('GET /v1/doctor load: live report parses verbatim through the client', async () => {
  const api = await import('../src/api.ts');
  await withFetch(
    (path) => (path.includes('/v1/doctor') ? { status: 200, body: DOCTOR_BODY } : { status: 404, body: { error: { code: 'not-found', message: 'no' } } }),
    async () => {
      const result = await api.getDoctor();
      assert.equal(result.ok, true);
      if (result.ok) {
        assert.equal(result.value.supported, true);
        assert.equal(result.value.checks.length, 3);
        assert.equal(result.value.checks[2]?.status, 'fail');
      }
    },
  );
});

test('GET /v1/doctor 404 degrades to an explicit failure (doctor-unavailable state)', async () => {
  const api = await import('../src/api.ts');
  await withFetch(
    () => ({ status: 404, body: { error: { code: 'not-found', message: 'no such route' } } }),
    async () => {
      const result = await api.getDoctor();
      assert.equal(result.ok, false);
      if (!result.ok) {
        assert.equal(result.failure.kind, 'error');
      }
    },
  );
});

test('GET /v1/doctor network failure is the unreachable state', async () => {
  const api = await import('../src/api.ts');
  const original = globalThis.fetch;
  globalThis.fetch = (async () => {
    throw new TypeError('fetch failed');
  }) as typeof fetch;
  try {
    const result = await api.getDoctor();
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.failure.kind, 'unreachable');
  } finally {
    globalThis.fetch = original;
  }
});

test('Settings is read-only: the note refuses repository settings changes', async () => {
  const mod = await import('../src/settings.ts');
  // web-only-journey: run settings are editable; spend/sandbox/network stay CLI-only.
  assert.match(mod.SETTINGS_READONLY_NOTE, /Spend, sandbox, network and gateway settings change only from the terminal/);
});

test('discovery device flows through getDiscovery into the summary line', async () => {
  const api = await import('../src/api.ts');
  const mod = await import('../src/settings.ts');
  await withFetch(
    (path) => (path.includes('/v1/setup/discovery') ? { status: 200, body: DISCOVERY_BODY } : { status: 404, body: { error: { code: 'not-found', message: 'no' } } }),
    async () => {
      const result = await api.getDiscovery();
      assert.equal(result.ok, true);
      if (result.ok) {
        const device = mod.parseDeviceSummary(result.value.device);
        assert.equal(device?.cpuCores, 8);
        assert.match(mod.deviceSummaryLine(device), /recommended workers 4/);
      }
    },
  );
});

test('tildePath shows paths under the user home as ~/ (R-H19)', async () => {
  const { tildePath } = await import('../src/settings.ts');
  assert.equal(tildePath('/home/sadi/.local/opt/x/config'), '~/.local/opt/x/config');
  assert.equal(tildePath('/home/sadi'), '~');
  assert.equal(tildePath('/Users/ann/Library/x'), '~/Library/x');
  assert.equal(tildePath('/root/.devweft'), '~/.devweft');
  assert.equal(tildePath('/var/lib/devweft'), '/var/lib/devweft');
  assert.equal(tildePath('/home'), '/home');
  assert.equal(tildePath('/homework/x'), '/homework/x');
  assert.equal(tildePath('~/already'), '~/already');
  assert.equal(tildePath('ok — /home/sadi/.opencode/bin/opencode tested'), 'ok — ~/.opencode/bin/opencode tested');
});
