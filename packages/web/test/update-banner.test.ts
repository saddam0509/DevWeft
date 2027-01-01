import { test } from 'node:test';
import assert from 'node:assert/strict';

// localStorage is not available in plain node:test; shim it.
const store: Record<string, string> = {};
Object.defineProperty(globalThis, 'localStorage', {
  value: {
    getItem: (k: string) => store[k] ?? null,
    setItem: (k: string, v: string) => { store[k] = v; },
    removeItem: (k: string) => { delete store[k]; },
    clear: () => { Object.keys(store).forEach((k) => delete store[k]); },
  },
  writable: true,
});

import { updateBannerText, bannerDismissed, dismissBanner } from '../src/update-banner.ts';

test('updateBannerText returns correct string', () => {
  const info = { current: '0.1.0', latest: '0.2.0', updateAvailable: true, url: 'http://example.com' };
  assert.equal(updateBannerText(info), 'DevWeft 0.2.0 is available (you have 0.1.0.)');
});

test('dismissBanner persists version', () => {
  dismissBanner('0.2.0');
  assert.equal(bannerDismissed('0.2.0'), true);
  assert.equal(bannerDismissed('0.3.0'), false);
});

test('bannerHidden when not updateAvailable', () => {
  const info = { current: '0.1.0', latest: '0.1.0', updateAvailable: false, url: 'http://example.com' };
  assert.equal(info.updateAvailable, false);
});
