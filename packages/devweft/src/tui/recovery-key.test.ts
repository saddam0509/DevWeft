// SPDX-License-Identifier: Apache-2.0
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cancelRecovery, createTuiModel, setRecoveryContent, setRecoveryOpen, tuiActionForKey } from './model.ts';

const mc = { recoveryOpen: true } as const;

test('recovery overlay: Esc closes and other keys are inert', () => {
  assert.deepEqual(tuiActionForKey('', { escape: true }, 'tasks', false, mc), { type: 'recovery-cancel' });
  assert.deepEqual(tuiActionForKey('x', {}, 'tasks', false, mc), { type: 'none' });
});

test('recovery overlay state opens, seeds lines and cancels', () => {
  const base = createTuiModel();
  assert.equal(base.recoveryOpen, false);
  const open = setRecoveryOpen(base, true);
  assert.equal(open.recoveryOpen, true);
  const seeded = setRecoveryContent(open, ['Store recovery — healthy'], null);
  assert.deepEqual(seeded.recoveryLines, ['Store recovery — healthy']);
  const closed = cancelRecovery(seeded);
  assert.equal(closed.recoveryOpen, false);
  // Closing an already closed overlay is a no-op (same object).
  assert.equal(cancelRecovery(closed), closed);
});
