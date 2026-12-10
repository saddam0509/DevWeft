import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { eligible, loadReviewedOverlay, overlayCandidates } from './index.ts';
import type { EligibilityContext, ReviewedOverlayEntry } from './index.ts';

// M1-14 (#31): reviewed local overlay file. Tests use temporary directories
// and an injected stat for the ownership case, per tasks.md 1.1.

const NOW = Date.parse('2026-12-10T12:00:00Z');

function statOk() {
  return { uid: process.getuid?.() ?? 0, mode: 0o100600 };
}
function overlayText(entries: unknown[]): string {
  return JSON.stringify({ schema: 'urn:devweft:schema:reviewed-overlay:v1', entries });
}
function validEntry(over: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    provider: 'local',
    model: 'fake-runner',
    access: 'local',
    cost: { input: 0, output: 0 },
    limit: { context: 32000 },
    toolCall: true,
    trainsOnPrompts: false,
    reviewedBy: 'owner',
    reviewedAt: '2026-12-09',
    evidence: 'Local fake CLI used for release scenario 8; no network.',
    ...over,
  };
}
function loadFromText(text: string, stat = statOk) {
  return loadReviewedOverlay('/reviewed-overlay.json', {
    stat: (() => stat()) as never,
    read: (() => text) as never,
  });
}
const ctx = (over: Partial<EligibilityContext> = {}): EligibilityContext => ({
  role: 'worker',
  minContext: 32000,
  now: NOW,
  policy: { spend: 'free-only', approvedUnknown: new Set() },
  project: { trainingConsent: false },
  ...over,
});

test('valid file yields candidates only for entries in allowedRunners', () => {
  const result = loadFromText(overlayText([
    validEntry(),
    validEntry({ provider: 'acme', model: 'other' }),
  ]));
  assert.equal(result.refused, undefined);
  assert.equal(result.entries.length, 2);
  const candidates = overlayCandidates(result.entries, ['local/fake-runner']);
  assert.equal(candidates.length, 1);
  assert.equal(`${candidates[0]?.provider}/${candidates[0]?.model}`, 'local/fake-runner');
  assert.equal(candidates[0]?.listed, true);
  assert.equal(candidates[0]?.overlay?.access, 'local');
  assert.equal(candidates[0]?.entry.tool_call, true);
});

for (const key of ['reviewedBy', 'reviewedAt', 'evidence']) {
  test(`missing ${key} refuses the whole file`, () => {
    const entry = validEntry();
    delete entry[key];
    const result = loadFromText(overlayText([entry]));
    assert.equal(result.entries.length, 0);
    assert.ok(result.refused, 'file is refused');
    assert.equal(overlayCandidates(result.entries, ['local/fake-runner']).length, 0);
  });
}

test('web-session access refuses the file', () => {
  const result = loadFromText(overlayText([validEntry({ access: 'web-session' })]));
  assert.equal(result.entries.length, 0);
  assert.ok(result.refused);
});

test('gateway: true refuses with gateway-route-evidence-required', () => {
  const result = loadFromText(overlayText([validEntry({ gateway: true })]));
  assert.equal(result.entries.length, 0);
  assert.equal(result.refused?.reason, 'gateway-route-evidence-required');
});

test('unknown key refuses the file', () => {
  const result = loadFromText(overlayText([validEntry({ surprise: true })]));
  assert.equal(result.entries.length, 0);
  assert.ok(result.refused);
});

test('mode 0644 refuses the file', () => {
  const result = loadFromText(overlayText([validEntry()]), () => ({
    uid: process.getuid?.() ?? 0,
    mode: 0o100644,
  }));
  assert.equal(result.entries.length, 0);
  assert.ok(result.refused);
});

test('another owner refuses the file (injected stat)', () => {
  const result = loadFromText(overlayText([validEntry()]), () => ({
    uid: (process.getuid?.() ?? 0) + 1,
    mode: 0o100600,
  }));
  assert.equal(result.entries.length, 0);
  assert.ok(result.refused);
});

test('missing file gives no candidates and no error', () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-overlay-'));
  try {
    const path = join(dir, 'reviewed-overlay.json');
    const result = loadReviewedOverlay(path);
    assert.deepEqual(result.entries, []);
    assert.equal(result.refused, undefined);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('entry with no cost stays spend-unknown under free-only through eligible()', () => {
  const entry = validEntry({ provider: 'acme', model: 'reasoning-model', access: 'api-key', limit: { context: 128000 } });
  delete (entry as Record<string, unknown>).cost;
  const result = loadFromText(overlayText([entry]));
  assert.equal(result.refused, undefined);
  const candidates = overlayCandidates(result.entries, ['acme/reasoning-model']);
  assert.equal(candidates.length, 1);
  assert.deepEqual(eligible(candidates[0] as never, ctx()).reasons, ['spend-unknown']);
});

test('zero-cost local entry passes eligible() under free-only', () => {
  const result = loadFromText(overlayText([validEntry()]));
  assert.equal(result.refused, undefined);
  const candidates = overlayCandidates(result.entries, ['local/fake-runner']);
  assert.equal(candidates.length, 1);
  assert.deepEqual(eligible(candidates[0] as never, ctx()), { eligible: true, reasons: [] });
});

test('real temporary file with chmod 600 loads; 0644 is refused', () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-overlay-'));
  try {
    const path = join(dir, 'reviewed-overlay.json');
    writeFileSync(path, overlayText([validEntry()]), { mode: 0o600 });
    const ok = loadReviewedOverlay(path);
    assert.equal(ok.refused, undefined);
    assert.equal(ok.entries.length, 1);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// --- Architect review corrections (field types, unreadable, ownership first) ---

function expectRefused(result: ReturnType<typeof loadReviewedOverlay>, reason: string, detail: string) {
  assert.equal(result.entries.length, 0);
  assert.equal(result.refused?.reason, reason);
  assert.equal(result.refused?.detail, detail);
}

for (const field of ['provider', 'model', 'reviewedBy', 'reviewedAt', 'evidence']) {
  test(`correction: empty ${field} refuses with overlay-entry-incomplete`, () => {
    const result = loadFromText(overlayText([validEntry({ [field]: '' })]));
    expectRefused(result, 'overlay-entry-incomplete', `entries.0.${field}`);
  });
}

test('correction: toolCall "yes" refuses with overlay-invalid', () => {
  const result = loadFromText(overlayText([validEntry({ toolCall: 'yes' })]));
  expectRefused(result, 'overlay-invalid', 'entries.0.toolCall');
});

test('correction: trainsOnPrompts "no" refuses with overlay-invalid', () => {
  const result = loadFromText(overlayText([validEntry({ trainsOnPrompts: 'no' })]));
  expectRefused(result, 'overlay-invalid', 'entries.0.trainsOnPrompts');
});

test('correction: gateway "yes" refuses with overlay-invalid', () => {
  const result = loadFromText(overlayText([validEntry({ gateway: 'yes' })]));
  expectRefused(result, 'overlay-invalid', 'entries.0.gateway');
});

test('correction: cost {input:"0"} refuses with overlay-invalid', () => {
  const result = loadFromText(overlayText([validEntry({ cost: { input: '0', output: 0 } })]));
  expectRefused(result, 'overlay-invalid', 'entries.0.cost');
});

test('correction: negative cost refuses with overlay-invalid', () => {
  const result = loadFromText(overlayText([validEntry({ cost: { input: -1, output: 0 } })]));
  expectRefused(result, 'overlay-invalid', 'entries.0.cost');
});

test('correction: cost with unknown key refuses with overlay-invalid', () => {
  const result = loadFromText(overlayText([validEntry({ cost: { input: 0, output: 0, cached: 0 } })]));
  expectRefused(result, 'overlay-invalid', 'entries.0.cost');
});

test('correction: limit {context:0} refuses with overlay-invalid', () => {
  const result = loadFromText(overlayText([validEntry({ limit: { context: 0 } })]));
  expectRefused(result, 'overlay-invalid', 'entries.0.limit');
});

test('correction: non-integer limit refuses with overlay-invalid', () => {
  const result = loadFromText(overlayText([validEntry({ limit: { context: 32000.5 } })]));
  expectRefused(result, 'overlay-invalid', 'entries.0.limit');
});

test('correction: limit with unknown key refuses with overlay-invalid', () => {
  const result = loadFromText(overlayText([validEntry({ limit: { context: 32000, output: 1000 } })]));
  expectRefused(result, 'overlay-invalid', 'entries.0.limit');
});

test('correction: array entry refuses with overlay-invalid', () => {
  const result = loadFromText(overlayText([['local', 'fake-runner']]));
  expectRefused(result, 'overlay-invalid', 'entries.0.not-object');
});

test('correction: unknown top-level key refuses with overlay-invalid', () => {
  const text = JSON.stringify({
    schema: 'urn:devweft:schema:reviewed-overlay:v1',
    entries: [validEntry()],
    surprise: true,
  });
  const result = loadFromText(text);
  expectRefused(result, 'overlay-invalid', 'unknown-key:surprise');
});

test('correction: EACCES read refuses with overlay-file-unreadable', () => {
  const result = loadReviewedOverlay('/reviewed-overlay.json', {
    stat: (() => statOk()) as never,
    read: (() => { throw Object.assign(new Error('permission denied'), { code: 'EACCES' }); }) as never,
  });
  assert.equal(result.entries.length, 0);
  assert.equal(result.refused?.reason, 'overlay-file-unreadable');
});

test('correction: ENOENT read gives no candidates and no error', () => {
  const result = loadReviewedOverlay('/reviewed-overlay.json', {
    stat: (() => { throw Object.assign(new Error('no such file'), { code: 'ENOENT' }); }) as never,
    read: (() => { throw Object.assign(new Error('no such file'), { code: 'ENOENT' }); }) as never,
  });
  assert.deepEqual(result.entries, []);
  assert.equal(result.refused, undefined);
});

test('correction: ownership is checked before reading (bad mode, read throws)', () => {
  let readCalled = false;
  const result = loadReviewedOverlay('/reviewed-overlay.json', {
    stat: (() => ({ uid: process.getuid?.() ?? 0, mode: 0o100644 })) as never,
    read: (() => { readCalled = true; return overlayText([validEntry()]); }) as never,
  });
  assert.equal(result.entries.length, 0);
  assert.equal(result.refused?.reason, 'overlay-file-mode-not-owner-only');
  assert.equal(readCalled, false, 'ownership failure must precede any content read');
});
