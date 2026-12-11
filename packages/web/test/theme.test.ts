// Theme preference resolution (M9-01, DW-021; ADR-041): stored choice
// wins; otherwise the OS colour scheme seeds the first theme; dark is
// the product default when nothing is known. Pure — no DOM.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveInitialTheme, themeStorageKey, type ThemeName } from '../src/theme.ts';

test('stored dark preference wins over a light OS scheme (scenario: Dark theme is the default, light theme selectable)', () => {
  assert.equal(resolveInitialTheme('dark', true), 'dark');
});

test('stored light preference wins over a dark OS scheme (scenario: Dark theme is the default, light theme selectable)', () => {
  assert.equal(resolveInitialTheme('light', false), 'light');
});

test('no stored preference follows the OS scheme (scenario: Dark theme is the default, light theme selectable)', () => {
  assert.equal(resolveInitialTheme(null, false), 'dark');
  assert.equal(resolveInitialTheme(null, true), 'light');
});

test('unknown or missing preference falls back to dark (scenario: Dark theme is the default, light theme selectable)', () => {
  assert.equal(resolveInitialTheme(undefined, undefined), 'dark');
  assert.equal(resolveInitialTheme('sepia', undefined), 'dark');
  assert.equal(resolveInitialTheme(null, undefined), 'dark');
});

test('the storage key is namespaced and stable', () => {
  assert.equal(themeStorageKey, 'devweft-theme');
  const themes: ThemeName[] = ['dark', 'light'];
  assert.deepEqual(themes, ['dark', 'light']);
});
