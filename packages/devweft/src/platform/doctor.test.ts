import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Platform } from './index.ts';
import type { DoctorCheck } from './index.ts';

const HERE = dirname(fileURLToPath(import.meta.url));

function supportedInput(extra: Record<string, unknown> = {}) {
  return {
    platform: 'linux',
    arch: 'x64',
    release: '6.8.0',
    homeDir: '/home/tester',
    env: {},
    isNetworkFilesystem: () => false,
    ...extra,
  };
}

function withCheck(check: DoctorCheck, fn: () => void): void {
  const unregister = Platform.registerDoctorCheck(check);
  try {
    fn();
  } finally {
    unregister();
  }
}

test('Doctor report carries paths, warnings, checks and destinations', () => {
  const report = Platform.doctor(supportedInput());
  assert.deepEqual(Object.keys(report.paths).sort(), ['cache', 'config', 'data', 'logs']);
  assert.equal(report.paths.data, '/home/tester/.local/share/devweft');
  assert.equal(report.supported, true);
  assert.equal(report.refusal, undefined);
  assert.deepEqual(report.checks, []);
  assert.deepEqual(report.warnings, []);
  assert.deepEqual(report.outboundDestinations, []);
});

test('Module-registered check appears in doctor output', () => {
  withCheck({ id: 'sandbox', run: () => ({ status: 'ok', detail: 'bwrap found' }) }, () => {
    const report = Platform.doctor(supportedInput());
    assert.deepEqual(report.checks, [{ id: 'sandbox', status: 'ok', detail: 'bwrap found' }]);
  });
  // Unregistered checks no longer appear.
  assert.deepEqual(Platform.doctor(supportedInput()).checks, []);
});

test('Checks are reported sorted by id regardless of registration order', () => {
  const unregisters = [
    Platform.registerDoctorCheck({ id: 'zeta', run: () => ({ status: 'warn', detail: 'z' }) }),
    Platform.registerDoctorCheck({ id: 'alpha', run: () => ({ status: 'ok', detail: 'a' }) }),
  ];
  try {
    const report = Platform.doctor(supportedInput());
    assert.deepEqual(report.checks.map((c) => c.id), ['alpha', 'zeta']);
    assert.deepEqual(report.checks.map((c) => c.status), ['ok', 'warn']);
  } finally {
    for (const u of unregisters) u();
  }
});

test('A throwing check is reported as failed and other checks still run', () => {
  const unregisters = [
    Platform.registerDoctorCheck({
      id: 'boom',
      run: () => {
        throw new Error('kaboom');
      },
    }),
    Platform.registerDoctorCheck({ id: 'fine', run: () => ({ status: 'ok', detail: 'fine' }) }),
  ];
  try {
    const report = Platform.doctor(supportedInput());
    const boom = report.checks.find((c) => c.id === 'boom');
    assert.equal(boom?.status, 'fail');
    assert.match(boom?.detail ?? '', /kaboom/);
    assert.equal(report.checks.find((c) => c.id === 'fine')?.status, 'ok');
  } finally {
    for (const u of unregisters) u();
  }
});

test('Registering a duplicate check id is rejected and the original remains', () => {
  const unregister = Platform.registerDoctorCheck({
    id: 'dup',
    run: () => ({ status: 'ok', detail: 'original' }),
  });
  try {
    assert.throws(
      () => Platform.registerDoctorCheck({ id: 'dup', run: () => ({ status: 'fail', detail: 'impostor' }) }),
      /dup/,
    );
    const report = Platform.doctor(supportedInput());
    assert.deepEqual(report.checks.find((c) => c.id === 'dup'), { id: 'dup', status: 'ok', detail: 'original' });
  } finally {
    unregister();
  }
});

test('Registering an invalid check is rejected', () => {
  assert.throws(() => Platform.registerDoctorCheck({ id: '', run: () => ({ status: 'ok', detail: '' }) }));
  assert.throws(() =>
    Platform.registerDoctorCheck({ id: 'bad', run: undefined as never }),
  );
});

test('WSL2 /mnt warning names the affected path', () => {
  const report = Platform.doctor(
    supportedInput({ env: { DEVWEFT_HOME: '/mnt/c/Users/tester/.devweft' } }),
  );
  assert.ok(report.warnings.some((w) => w.includes('/mnt/c/Users/tester/.devweft/data') && /WSL/i.test(w)));
});

test('WSL2 warning also covers repository paths passed as extraPaths', () => {
  const report = Platform.doctor(supportedInput({ extraPaths: ['/home/tester/proj', '/mnt/d/code/proj'] }));
  assert.ok(report.warnings.some((w) => w.includes('/mnt/d/code/proj')));
  assert.ok(!report.warnings.some((w) => w.includes('/home/tester/proj')));
});

test('No WSL2 warning for /mnt paths on macOS', () => {
  const report = Platform.doctor({
    platform: 'darwin',
    arch: 'arm64',
    release: '24.0.0',
    homeDir: '/Users/tester',
    env: { DEVWEFT_HOME: '/mnt/c/home' },
    isNetworkFilesystem: () => false,
    extraPaths: ['/mnt/c/code'],
  });
  assert.deepEqual(report.warnings, []);
});

test('Network filesystem warning mentions SQLite WAL', () => {
  const report = Platform.doctor(supportedInput({ isNetworkFilesystem: () => true }));
  assert.ok(
    report.warnings.some((w) => w.includes('/home/tester/.local/share/devweft') && /WAL/.test(w)),
    JSON.stringify(report.warnings),
  );
});

test('Default network-FS probe parses /proc/mounts fstypes', () => {
  const mounts = [
    'sysfs /sys sysfs rw 0 0',
    'server:/share /data nfs4 rw 0 0',
    '//server/share /mnt/share cifs rw 0 0',
    '/dev/sda1 / ext4 rw 0 0',
  ].join('\n');
  const report = Platform.doctor({
    platform: 'linux',
    arch: 'x64',
    release: '6.8.0',
    homeDir: '/home/tester',
    env: { DEVWEFT_HOME: '/data/devweft-home' },
    mountsText: mounts,
  });
  assert.ok(report.warnings.some((w) => w.includes('/data/devweft-home/data') && /WAL/.test(w)));
  assert.ok(!report.warnings.some((w) => w.includes('/data/devweft-home/config')));
});

test('Unsupported platform (32-bit arch) is refused, never reported as passing', () => {
  withCheck({ id: 'never-runs', run: () => ({ status: 'ok', detail: 'should not run' }) }, () => {
    const report = Platform.doctor(supportedInput({ arch: 'ia32' }));
    assert.equal(report.supported, false);
    assert.match(report.refusal ?? '', /unsupported/i);
    assert.deepEqual(report.checks, []);
    assert.ok(report.paths.data.length > 0);
  });
});

test('Unsupported Windows (<10) is refused; Windows 10 passes', () => {
  const winInput = (release: string) =>
    supportedInput({
      platform: 'win32',
      release,
      homeDir: 'C:\\Users\\tester',
      env: { LOCALAPPDATA: 'C:\\Users\\tester\\AppData\\Local' },
    });
  assert.equal(Platform.doctor(winInput('6.3.9600')).supported, false);
  assert.equal(Platform.doctor(winInput('10.0.19045')).supported, true);
});

test('Unsupported macOS (<13.5) is refused by kernel release; newer passes', () => {
  const macInput = (release: string) =>
    supportedInput({ platform: 'darwin', arch: 'arm64', release, homeDir: '/Users/tester' });
  assert.equal(Platform.doctor(macInput('22.4.0')).supported, false); // macOS 13.4
  assert.equal(Platform.doctor(macInput('23.5.0')).supported, true); // macOS 14.5
});

test('Unknown/empty release is not refused (not proven unsupported)', () => {
  assert.equal(Platform.doctor(supportedInput({ release: '' })).supported, true);
  assert.equal(Platform.doctor(supportedInput({ platform: 'win32', release: '', homeDir: 'C:\\Users\\t' })).supported, true);
});

test('A configured provider destination is listed', () => {
  const unregister = Platform.registerOutboundDestination('https://api.example.test/v1');
  try {
    const report = Platform.doctor(supportedInput());
    assert.deepEqual(report.outboundDestinations, ['https://api.example.test/v1']);
  } finally {
    unregister();
  }
});

test('No unconfigured destination appears (empty registry, no telemetry collector)', () => {
  const report = Platform.doctor(supportedInput());
  assert.deepEqual(report.outboundDestinations, []);
});

test('Listed destinations match configuration exactly (sorted set)', () => {
  const unregisters = [
    Platform.registerOutboundDestination('https://b.example.test'),
    Platform.registerOutboundDestination('https://a.example.test'),
  ];
  try {
    assert.deepEqual(Platform.doctor(supportedInput()).outboundDestinations, [
      'https://a.example.test',
      'https://b.example.test',
    ]);
  } finally {
    for (const u of unregisters) u();
  }
});

test('A destination registered twice is listed once', () => {
  const u1 = Platform.registerOutboundDestination('https://api.example.test');
  const u2 = Platform.registerOutboundDestination('https://api.example.test');
  try {
    assert.deepEqual(Platform.doctor(supportedInput()).outboundDestinations, ['https://api.example.test']);
    u1();
    // One registration remains.
    assert.deepEqual(Platform.doctor(supportedInput()).outboundDestinations, ['https://api.example.test']);
  } finally {
    u2();
  }
});

test('Resolution runs on platform APIs alone (no package, no network code in the module)', () => {
  const files = readdirSync(HERE).filter((n) => n.endsWith('.ts') && !n.endsWith('.test.ts'));
  const text = files.map((n) => readFileSync(join(HERE, n), 'utf8')).join('\n');
  const imports = [...text.matchAll(/(?:from|import\()\s*['"]([^'"]+)['"]/g)].map((m) => m[1] ?? '');
  for (const spec of imports) {
    assert.ok(
      spec.startsWith('node:') || spec.startsWith('.'),
      `non-builtin import in platform module: ${spec}`,
    );
    assert.ok(!['node:http', 'node:https', 'node:net', 'node:dgram'].includes(spec), `network import: ${spec}`);
  }
  assert.ok(!/fetch\s*\(/.test(text), 'platform module must not fetch');
  for (const f of files) {
    assert.ok(statSync(join(HERE, f)).isFile());
  }
});
