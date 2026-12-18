import { describe, expect, it } from 'vitest';
import { buildPackStorageView, formatBytes } from '../src/packs-view.ts';

describe('buildPackStorageView (R-Q05)', () => {
  it('projects packs, profiles and totals with unknown never shown as 0', () => {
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
    expect(view.empty).toBe(false);
    expect(view.appliedProfileId).toBe('essential');
    expect(view.totals.stagingBytes).toBeNull();
    expect(formatBytes(view.totals.stagingBytes)).toBe('unknown');
    expect(view.profiles[1]?.packs[0]?.shared).toBe(true);
    expect(view.totals.installedBytes).toBe(2048);
  });

  it('explains the empty state and tolerates missing payload fields', () => {
    const view = buildPackStorageView({});
    expect(view.empty).toBe(true);
    expect(view.appliedProfileId).toBe('essential');
    expect(formatBytes(null)).toBe('unknown');
    expect(view.note).toMatch(/Nothing is bundled/);
  });
});
