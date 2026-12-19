// SPDX-License-Identifier: Apache-2.0
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tuiActionForKey } from './model.ts';

const mc = { packsOpen: true } as const;

test('packs overlay: Esc closes', () => {
  assert.deepEqual(tuiActionForKey('', { escape: true }, 'tasks', false, mc), { type: 'packs-cancel' });
});

test('packs overlay: arrows move profile selection', () => {
  assert.deepEqual(tuiActionForKey('', { upArrow: true }, 'tasks', false, mc), { type: 'packs-profile-move', delta: -1 });
  assert.deepEqual(tuiActionForKey('', { downArrow: true }, 'tasks', false, mc), { type: 'packs-profile-move', delta: 1 });
});

test('packs overlay: Enter applies selected profile', () => {
  assert.deepEqual(tuiActionForKey('', { return: true }, 'tasks', false, mc), { type: 'packs-profile-apply' });
});

test('packs overlay: other keys are inert', () => {
  assert.deepEqual(tuiActionForKey('x', {}, 'tasks', false, mc), { type: 'none' });
});
