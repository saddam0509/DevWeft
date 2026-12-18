import { test } from 'node:test';
import assert from 'node:assert/strict';
import { packStorageLines, profileStepLines } from './packs.ts';

test('R-Q05 TUI pack storage lines show unknown sizes honestly and match the API model', () => {
  const lines = packStorageLines({
    packs: [{ id: 'course.alpha', version: '1.0.0', digest: 'a'.repeat(64), state: 'installed', tier: 'local', measuredBytes: 2048 }],
    totals: { packs: 1, installedBytes: 2048, stagingBytes: null, cacheBytes: 0 },
    profileStorage: {
      appliedProfileId: 'essential',
      profiles: [
        { id: 'essential', name: 'Essential', applied: true, packs: [] },
        { id: 'student', name: 'Student', applied: false, packs: [{ id: 'course.alpha', versions: ['1.0.0'], measuredBytes: 2048, shared: true, sharedWith: ['educator'] }] },
      ],
      totals: { installedBytes: 2048, userOwnedBytes: null, unknownCount: 1 },
    },
  });
  const text = lines.join('\n');
  assert.match(text, /tier local/);
  assert.match(text, /staging unknown/);
  assert.match(text, /shared with educator/);
  assert.match(text, /user-owned data: unknown/);
  assert.match(text, /applied profile: essential/);
  // narrow width stays plain text, no escape codes
  const narrow = packStorageLines({ packs: [], totals: {} }, 40).join('\n');
  assert.match(narrow, /No packs installed/);
  assert.ok(!/\u001b/.test(narrow));
});

test('R-Q05 TUI profile step lists all five profiles with Essential default', () => {
  const lines = profileStepLines([
    { id: 'essential', name: 'Essential', description: '', requiresLearningRuntime: false, packCount: 0 },
    { id: 'student', name: 'Student', description: '', requiresLearningRuntime: true, packCount: 0 },
    { id: 'professional', name: 'Professional', description: '', requiresLearningRuntime: false, packCount: 0 },
    { id: 'educator', name: 'Educator', description: '', requiresLearningRuntime: false, packCount: 0 },
    { id: 'custom', name: 'Custom', description: '', requiresLearningRuntime: false, packCount: 0 },
  ]);
  assert.equal(lines.length, 7);
  assert.match(lines[1] ?? '', /^\* essential/);
  assert.match(lines[2] ?? '', /student.*learning runtime/);
});
