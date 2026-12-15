import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { appendOverlayEntry, loadReviewedOverlay } from './index.ts';
import type { ReviewedOverlayEntry } from './index.ts';

// M9-05 (#88, ADR-041 decision 3): the confirmed overlay write path.
// The writer must reuse the loader's rules exactly, refuse anything the
// loader would refuse, write atomically owner-only, and round-trip
// through loadReviewedOverlay.

const OVERLAY_SCHEMA = 'urn:devweft:schema:reviewed-overlay:v1';
const CONFIRMATION = { reviewedBy: 'owner', acknowledged: true as const, evidence: 'checked the pricing page 2026-12-11' };
const AT = '2026-12-11T10:00:00.000Z';

function validEntry(over: Partial<ReviewedOverlayEntry> = {}): ReviewedOverlayEntry {
  return {
    provider: 'acme',
    model: 'coder-x',
    access: 'api-key',
    cost: { input: 0, output: 0 },
    limit: { context: 128000 },
    toolCall: true,
    trainsOnPrompts: false,
    reviewedBy: 'owner',
    reviewedAt: AT,
    evidence: CONFIRMATION.evidence,
    ...over,
  };
}

function withHome(fn: (dir: string, path: string) => void): void {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-overlay-write-'));
  try {
    fn(dir, join(dir, 'reviewed-overlay.json'));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

function seedFile(path: string, entries: unknown[]): void {
  writeFileSync(path, JSON.stringify({ schema: OVERLAY_SCHEMA, entries }, null, 2) + '\n', { mode: 0o600 });
}

test('append creates the file owner-only and the entry round-trips through the loader', () => {
  withHome((_dir, path) => {
    const res = appendOverlayEntry(path, validEntry(), CONFIRMATION, AT);
    assert.equal(res.ok, true);
    if (!res.ok) return;
    assert.equal((statSync(path).mode & 0o777).toString(8), '600');
    const loaded = loadReviewedOverlay(path);
    assert.equal(loaded.refused, undefined);
    assert.equal(loaded.entries.length, 1);
    assert.deepEqual({ ...loaded.entries[0] }, {
      provider: 'acme', model: 'coder-x', access: 'api-key',
      cost: { input: 0, output: 0 }, limit: { context: 128000 },
      toolCall: true, trainsOnPrompts: false,
      reviewedBy: 'owner', reviewedAt: AT, evidence: CONFIRMATION.evidence,
    });
  });
});

test('unacknowledged confirmation is refused and writes nothing', () => {
  withHome((_dir, path) => {
    const res = appendOverlayEntry(path, validEntry(), { reviewedBy: 'owner', acknowledged: false, evidence: CONFIRMATION.evidence }, AT);
    assert.equal(res.ok, false);
    if (res.ok) return;
    assert.match(res.reason, /acknowledged/);
    assert.equal(existsSync(path), false);
  });
});

test('gateway route entries are refused and the file stays byte-identical', () => {
  withHome((_dir, path) => {
    seedFile(path, [validEntry()]);
    const before = readFileSync(path, 'utf8');
    const res = appendOverlayEntry(path, validEntry({ model: 'gw', gateway: true }), CONFIRMATION, AT);
    assert.equal(res.ok, false);
    if (res.ok) return;
    assert.equal(res.reason, 'gateway-route-evidence-required');
    assert.equal(readFileSync(path, 'utf8'), before);
  });
});

test('malformed entries are refused naming the field, file untouched', () => {
  withHome((_dir, path) => {
    seedFile(path, [validEntry()]);
    const before = readFileSync(path, 'utf8');
    const cases: Array<[string, ReviewedOverlayEntry]> = [
      ['bad-access', validEntry({ access: 'web-session' })],
      ['negative-cost', validEntry({ cost: { input: -5, output: 0 } })],
      ['partial-cost-ok', validEntry({ cost: { input: 3 } })],
      ['zero-context', validEntry({ limit: { context: 0 } })],
      ['fractional-context', validEntry({ limit: { context: 1.5 } })],
      ['counted-evidence-mismatch', validEntry({ evidence: 'some other text' })],
      // reviewedBy is taken from the confirmation and never trusted
      // from the entry; identity fields are refused when malformed.
      ['bad-provider-type', validEntry({ provider: 7 as unknown as string })],
    ];
    for (const [name, entry] of cases) {
      const res = appendOverlayEntry(path, entry, CONFIRMATION, AT);
      if (name === 'partial-cost-ok') {
        // Partial cost is valid at the loader (price class unknown), so
        // the write lands and the entry keeps partial cost. Refresh the
        // seed snapshot for the remaining cases.
        assert.equal(res.ok, true, name);
        seedFile(path, [validEntry()]);
        continue;
      }
      assert.equal(res.ok, false, name);
      if (!res.ok) assert.ok(res.reason.length > 0, name);
      assert.equal(readFileSync(path, 'utf8'), before, `${name} must not rewrite the file`);
    }
  });
});

test('confirmation fields win: reviewedBy/reviewedAt/evidence come from confirmation + clock', () => {
  withHome((_dir, path) => {
    // Empty entry evidence takes the confirmation's; a forged
    // reviewedBy/reviewedAt are overwritten by confirmation + clock.
    const entry = validEntry({ reviewedBy: 'someone-else', reviewedAt: '2000-01-01T00:00:00.000Z', evidence: '' });
    const res = appendOverlayEntry(path, entry, CONFIRMATION, AT);
    assert.equal(res.ok, true);
    const loaded = loadReviewedOverlay(path);
    assert.equal(loaded.entries[0]?.reviewedBy, 'owner');
    assert.equal(loaded.entries[0]?.reviewedAt, AT);
    assert.equal(loaded.entries[0]?.evidence, CONFIRMATION.evidence);
  });
});

test('re-adding a provider/model replaces its entry in place, others unchanged', () => {
  withHome((_dir, path) => {
    appendOverlayEntry(path, validEntry(), CONFIRMATION, AT);
    appendOverlayEntry(path, validEntry({ provider: 'other', model: 'm2' }), CONFIRMATION, AT);
    const res = appendOverlayEntry(path, validEntry({ cost: { input: 4, output: 9 } }), CONFIRMATION, AT);
    assert.equal(res.ok, true);
    const loaded = loadReviewedOverlay(path);
    assert.equal(loaded.entries.length, 2);
    const changed = loaded.entries.find((e) => e.provider === 'acme');
    assert.deepEqual(changed?.cost, { input: 4, output: 9 });
    assert.equal((statSync(path).mode & 0o777).toString(8), '600');
  });
});

test('an existing invalid file is refused rather than overwritten', () => {
  withHome((_dir, path) => {
    writeFileSync(path, '{"schema":"nope"}\n', { mode: 0o600 });
    const before = readFileSync(path, 'utf8');
    const res = appendOverlayEntry(path, validEntry(), CONFIRMATION, AT);
    assert.equal(res.ok, false);
    assert.equal(readFileSync(path, 'utf8'), before);
  });
});

// R-U02b re-review item 1: the per-entry attested origin round-trips
// through write + load, and a malformed stamp is refused naming the field.
test('attestedOrigin round-trips and malformed values are refused (re-review item 1)', () => {
  withHome((_dir, path) => {
    const res = appendOverlayEntry(path, validEntry({ attestedOrigin: 'https://api.acme.example' }), CONFIRMATION, AT);
    assert.equal(res.ok, true);
    if (!res.ok) return;
    assert.equal(res.entry.attestedOrigin, 'https://api.acme.example');
    const loaded = loadReviewedOverlay(path);
    assert.equal(loaded.refused, undefined);
    assert.equal(loaded.entries[0]?.attestedOrigin, 'https://api.acme.example');

    const before = readFileSync(path, 'utf8');
    const bad = appendOverlayEntry(path, validEntry({ model: 'x', attestedOrigin: 'not an origin' }), CONFIRMATION, AT);
    assert.equal(bad.ok, false);
    if (!bad.ok) assert.match(bad.reason, /attestedOrigin/);
    assert.equal(readFileSync(path, 'utf8'), before, 'malformed stamp writes nothing');
  });
});

test('unknown entry keys are refused', () => {
  withHome((_dir, path) => {
    const entry = { ...validEntry(), bogus: 1 } as unknown as ReviewedOverlayEntry;
    const res = appendOverlayEntry(path, entry, CONFIRMATION, AT);
    assert.equal(res.ok, false);
    assert.equal(existsSync(path), false);
  });
});
