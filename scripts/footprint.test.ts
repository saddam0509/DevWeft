import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildEssentialMeasurement, regressAgainstBaseline } from './footprint.ts';
import type { FootprintBaselineFile, FootprintEntry } from './footprint.ts';

function baseEntry(over: {
  os?: string;
  arch?: string;
  form?: 'sea' | 'source';
  version?: string;
  label?: 'verified' | 'unverified';
  measuredAt?: string;
  probes?: Parameters<typeof buildEssentialMeasurement>[0]['probes'];
} = {}): FootprintEntry {
  return buildEssentialMeasurement({
    os: over.os ?? 'linux', arch: over.arch ?? 'x64', form: over.form ?? 'source', version: over.version ?? '0.1.0',
    measuredAt: over.measuredAt ?? '2026-12-18T00:00:00.000Z',
    label: over.label ?? 'verified',
    probes: over.probes ?? { sourceTreeBytes: 1000, installedBytes: 1000, firstRunWritesBytes: 100, startupMedianMs: 10, idleRssBytes: 1000, mandatoryNetworkRequests: 0, downloadedPackBytes: 0 },
  });
}

test('R-Q05 Essential measurement asserts zero downloads and zero mandatory network calls', () => {
  const entry = buildEssentialMeasurement({ os: 'linux', arch: 'x64', form: 'sea', version: '0.1.0' });
  assert.equal(entry.metrics.downloadedPackBytes, 0);
  assert.equal(entry.metrics.mandatoryNetworkRequests, 0);
  assert.equal(entry.metrics.optionalRuntimeBytes, 0);
  assert.equal(entry.metrics.installedBytes, null);
  assert.equal(entry.platformLabel, 'unverified');
  assert.equal(entry.key, 'linux-x64-sea-0.1.0');
});

test('R-Q05 regression enforces only owner-set tolerances and invents no limit when unset', () => {
  const baseline: FootprintBaselineFile = { schemaVersion: 1, entries: [baseEntry()], tolerances: [] };
  const bigger = baseEntry({ measuredAt: '2026-12-19T00:00:00.000Z', probes: { installedBytes: 1500, sourceTreeBytes: 1000, firstRunWritesBytes: 100, startupMedianMs: 10, idleRssBytes: 1000, mandatoryNetworkRequests: 0, downloadedPackBytes: 0 } });
  const unset = regressAgainstBaseline(baseline, [bigger]);
  assert.equal(unset.enforced, false);
  assert.equal(unset.exitCode, 0);
  const row = unset.rows.find((r) => r.metric === 'installedBytes');
  assert.equal(row?.delta, 500);
  assert.equal(row?.status, 'no-tolerance');
  assert.match(unset.note, /no limit is enforced or invented/);

  const withFail: FootprintBaselineFile = {
    schemaVersion: 1,
    entries: [baseEntry()],
    tolerances: [{ metric: 'installedBytes', maxDelta: 100, severity: 'fail', source: 'OA-34 test' }],
  };
  const failed = regressAgainstBaseline(withFail, [bigger]);
  assert.equal(failed.enforced, true);
  assert.equal(failed.exitCode, 1);
  assert.equal(failed.rows.find((r) => r.metric === 'installedBytes')?.status, 'fail');

  const withWarn: FootprintBaselineFile = { ...withFail, tolerances: [{ metric: 'installedBytes', maxDelta: 100, severity: 'warn', source: 'OA-34 test' }] };
  const warned = regressAgainstBaseline(withWarn, [bigger]);
  assert.equal(warned.exitCode, 0);
  assert.equal(warned.rows.find((r) => r.metric === 'installedBytes')?.status, 'warn');
});

test('R-Q05 unverified platform and missing baseline are reported honestly, never borrowed', () => {
  const baseline: FootprintBaselineFile = { schemaVersion: 1, entries: [baseEntry()], tolerances: [] };
  const unverified = baseEntry({ os: 'darwin', arch: 'arm64', label: 'unverified' });
  const result = regressAgainstBaseline(baseline, [unverified]);
  assert.equal(result.rows.length, 1);
  assert.equal(result.rows[0]?.status, 'unverified');
  assert.equal(result.exitCode, 0);

  const freshPlatform = baseEntry({ os: 'win32', arch: 'x64', label: 'verified' });
  const noBase = regressAgainstBaseline(baseline, [freshPlatform]);
  assert.equal(noBase.rows[0]?.status, 'no-baseline');
});
