import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openStore } from '../store/index.ts';
import type { Principal } from '../api/index.ts';
import {
  DECLINE_DECISION,
  TransparencyError,
  decline,
  hasAcceptance,
  recordAcceptance,
  termsOffer,
  type OptionalItem,
} from './index.ts';

// The admitted principal comes from the api port (ADR-018), never from a
// caller-supplied string; the store is the controller's (ADR-017).
const CLI_PRINCIPAL: Principal = { kind: 'cli', id: 'owner', scopes: ['local'] };
const NOW = 1_700_000_000_000;

function scannerX(): OptionalItem {
  return {
    item: 'scanner-x',
    version: '1.2.0',
    licence: 'Apache-2.0',
    termsUrl: 'https://example.test/scanner-x/terms',
    sizeBytes: 12_345_678,
    source: 'https://example.test/scanner-x/releases',
  };
}

function acceptanceEvents(store: ReturnType<typeof openStore>) {
  return store.listEvents().filter((e) => e.kind === 'terms-accepted');
}

test('terms are shown before a browser engine install (scenario: Terms shown before a browser engine install)', () => {
  const offer = termsOffer({
    item: 'playwright-chromium',
    version: '1.65.1',
    licence: 'Apache-2.0',
    termsUrl: 'https://example.test/playwright/terms',
    sizeBytes: 150_000_000,
    source: 'https://example.test/playwright-releases',
  });
  // Shown before any download starts: licence + terms link + size + source.
  assert.equal(offer.item, 'playwright-chromium');
  assert.equal(offer.version, '1.65.1');
  assert.equal(offer.licence, 'Apache-2.0');
  assert.equal(offer.termsUrl, 'https://example.test/playwright/terms');
  assert.equal(offer.sizeBytes, 150_000_000);
  assert.equal(offer.source, 'https://example.test/playwright-releases');
  assert.equal(offer.externalBinary, false);
});

test('terms are shown before a local model download (scenario: Terms shown before a local model download)', () => {
  const offer = termsOffer({
    item: 'model-y',
    version: '1.0',
    licence: 'MIT',
    termsUrl: 'https://example.test/model-y/terms',
    sizeBytes: 4_000_000_000,
    source: 'https://example.test/model-y/releases',
  });
  assert.equal(offer.licence, 'MIT');
  assert.equal(offer.termsUrl, 'https://example.test/model-y/terms');
  assert.equal(offer.sizeBytes, 4_000_000_000);
});

test('acceptance is recorded before the install starts (scenario: Acceptance recorded before the install starts)', () => {
  const store = openStore(':memory:');
  try {
    const item = scannerX();
    const id = recordAcceptance(store, item, CLI_PRINCIPAL, () => NOW);
    const events = acceptanceEvents(store);
    assert.equal(events.length, 1);
    assert.equal(events[0]?.id, id);
    const payload = events[0]?.payload as Record<string, unknown>;
    assert.equal(payload.item, 'scanner-x');
    assert.equal(payload.version, '1.2.0');
    assert.equal(payload.licence, 'Apache-2.0');
    assert.equal(payload.termsUrl, 'https://example.test/scanner-x/terms');
    assert.equal(payload.acceptedAt, NOW);
    assert.deepEqual(payload.principal, { kind: 'cli', id: 'owner' });
    assert.equal(events[0]?.actor, 'cli:owner');
    assert.equal(hasAcceptance(store, 'scanner-x', '1.2.0'), true);
  } finally {
    store.close?.();
  }
});

test('no acceptance, no install (scenario: No acceptance, no install)', () => {
  const store = openStore(':memory:');
  try {
    assert.equal(hasAcceptance(store, 'scanner-x', '1.2.0'), false);
    assert.equal(acceptanceEvents(store).length, 0);
  } finally {
    store.close?.();
  }
});

test('the user declines: nothing is downloaded and no acceptance is recorded (scenario: The user declines a model download)', () => {
  const store = openStore(':memory:');
  try {
    const decision = decline(scannerX());
    assert.equal(decision.decision, DECLINE_DECISION);
    assert.equal(decision.item, 'scanner-x');
    assert.equal(decision.version, '1.2.0');
    // Declining changes nothing: no event, no acceptance.
    assert.equal(acceptanceEvents(store).length, 0);
    assert.equal(store.listEvents().length, 0);
    assert.equal(hasAcceptance(store, 'scanner-x', '1.2.0'), false);
  } finally {
    store.close?.();
  }
});

test('a new version asks again (scenario: A new version asks again)', () => {
  const store = openStore(':memory:');
  try {
    recordAcceptance(store, { ...scannerX(), item: 'model-y', version: '1.0' }, CLI_PRINCIPAL, () => NOW);
    // Version 2.0 is a new offer: terms shown again, no acceptance yet.
    assert.equal(hasAcceptance(store, 'model-y', '1.0'), true);
    assert.equal(hasAcceptance(store, 'model-y', '2.0'), false);
    assert.equal(termsOffer({ ...scannerX(), item: 'model-y', version: '2.0' }).version, '2.0');
    recordAcceptance(store, { ...scannerX(), item: 'model-y', version: '2.0' }, CLI_PRINCIPAL, () => NOW + 1);
    assert.equal(hasAcceptance(store, 'model-y', '2.0'), true);
    assert.equal(acceptanceEvents(store).length, 2);
  } finally {
    store.close?.();
  }
});

test('Lightpanda is offered as an external binary only and never bundled (scenario: Lightpanda offered as an external binary only)', () => {
  const offer = termsOffer({
    item: 'lightpanda',
    version: '1.0.2',
    licence: 'AGPL-3.0-only',
    termsUrl: 'https://example.test/lightpanda/licence',
    source: 'https://example.test/lightpanda-releases',
    externalBinary: true,
  });
  assert.equal(offer.externalBinary, true);
  assert.match(offer.licence, /AGPL/);
  // It is offered as an external download, never as a bundled component:
  // the notices tree is generated only from the npm lockfile, and this
  // module never adds bundled components.
  assert.equal(offer.bundled, false);
});

test('an item without a size omits it from the offer', () => {
  const offer = termsOffer({
    item: 'plugin-p',
    version: '0.3.0',
    licence: 'MIT',
    termsUrl: 'https://example.test/plugin-p/terms',
    source: 'plugin-intake',
  });
  assert.equal(offer.sizeBytes, undefined);
  assert.equal(offer.size, undefined);
});

test('validation is fail-closed: empty fields and non-http terms URLs refuse before anything is recorded', () => {
  const store = openStore(':memory:');
  try {
    assert.throws(
      () => recordAcceptance(store, { ...scannerX(), item: '' }, CLI_PRINCIPAL, () => NOW),
      TransparencyError,
    );
    assert.throws(
      () => recordAcceptance(store, { ...scannerX(), version: ' ' }, CLI_PRINCIPAL, () => NOW),
      /version is required/,
    );
    assert.throws(
      () => recordAcceptance(store, { ...scannerX(), licence: '' }, CLI_PRINCIPAL, () => NOW),
      /licence is required/,
    );
    assert.throws(
      () => recordAcceptance(store, { ...scannerX(), termsUrl: 'file:///etc/passwd' }, CLI_PRINCIPAL, () => NOW),
      /termsUrl must be an http\(s\) URL/,
    );
    assert.throws(
      () => recordAcceptance(store, { ...scannerX(), termsUrl: 'not a url' }, CLI_PRINCIPAL, () => NOW),
      /termsUrl must be an http\(s\) URL/,
    );
    assert.throws(() => termsOffer({ ...scannerX(), item: ' ' }), /item is required/);
    assert.equal(acceptanceEvents(store).length, 0);
  } finally {
    store.close?.();
  }
});

test('the recorded acceptance uses the admitted principal, not a caller string', () => {
  const store = openStore(':memory:');
  try {
    const ui: Principal = { kind: 'ui', id: 'session-1', scopes: ['local'] };
    recordAcceptance(store, scannerX(), ui, () => NOW);
    const payload = acceptanceEvents(store)[0]?.payload as Record<string, unknown>;
    assert.deepEqual(payload.principal, { kind: 'ui', id: 'session-1' });
    assert.equal(acceptanceEvents(store)[0]?.actor, 'ui:session-1');
  } finally {
    store.close?.();
  }
});
