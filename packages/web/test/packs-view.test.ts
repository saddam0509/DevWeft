import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildPackStorageView, formatBytes } from '../src/packs-view.ts';

test('buildPackStorageView (R-Q05) projects packs, profiles and totals with unknown never shown as 0', () => {
  const view = buildPackStorageView({
    packs: [{ id: 'course.alpha', version: '1.0.0', digest: 'a'.repeat(64), state: 'installed', tier: 'local', measuredBytes: 2048 }],
    totals: { packs: 1, installedBytes: 2048, stagingBytes: null, cacheBytes: 0 },
    profileStorage: {
      appliedProfileId: 'essential',
      profiles: [
        { id: 'essential', name: 'Essential', applied: true, packs: [] },
        { id: 'student', name: 'Student', applied: false, packs: [{ id: 'course.alpha', versions: ['1.0.0'], measuredBytes: 2048, shared: true, sharedWith: ['educator'] }] },
      ],
      totals: { installedBytes: 2048, userOwnedBytes: null },
    },
  });
  assert.equal(view.empty, false);
  assert.equal(view.appliedProfileId, 'essential');
  assert.equal(view.totals.stagingBytes, null);
  assert.equal(formatBytes(view.totals.stagingBytes), 'unknown');
  assert.equal(view.profiles[1]?.packs[0]?.shared, true);
  assert.equal(view.totals.installedBytes, 2048);
});

test('buildPackStorageView (R-Q05) explains the empty state and tolerates missing payload fields', () => {
  const view = buildPackStorageView({});
  assert.equal(view.empty, true);
  assert.equal(view.appliedProfileId, 'essential');
  assert.equal(formatBytes(null), 'unknown');
  assert.match(view.note, /Nothing is installed by default/);
});
