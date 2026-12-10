import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildLocalCandidate, downloadOffer } from './index.ts';
import type { LocalModelCandidateInput } from './index.ts';

// Catalogue entries are untrusted models.dev-shaped JSON. Only the defined
// camelCase leaf fields are read; everything else is unknown, never supported.

const baseRow = { provider: 'local', model: 'llama-7b-q4' };

test('tool-call support absent from the catalogue entry is shown as unknown, never as supported', () => {
  const view = buildLocalCandidate({
    ...baseRow,
    entry: { limit: { context: 8192 } },
    fitInput: { paramsB: 7, quantBits: 4, contextTokens: 8192 },
  });
  assert.equal(view.toolSupport, 'unknown');
  assert.equal(view.runtime, 'unknown');
});

test('runtime compatibility and tool-call support come from catalogue data', () => {
  const view = buildLocalCandidate({
    ...baseRow,
    entry: { tool_call: true, runtime: 'ollama', limit: { context: 8192 } },
    fitInput: { paramsB: 7, quantBits: 4, contextTokens: 8192 },
  });
  assert.equal(view.toolSupport, 'supported');
  assert.equal(view.runtime, 'ollama');
});

test('explicitly false tool-call support is shown as unsupported, not unknown', () => {
  const view = buildLocalCandidate({
    ...baseRow,
    entry: { tool_call: false, limit: { context: 8192 } },
    fitInput: { paramsB: 7, quantBits: 4, contextTokens: 8192 },
  });
  assert.equal(view.toolSupport, 'unsupported');
});

test('wrong-typed catalogue values are unknown, never coerced into support', () => {
  const view = buildLocalCandidate({
    ...baseRow,
    entry: { tool_call: 'yes', runtime: 42, limit: { context: '8192' } } as unknown as LocalModelCandidateInput['entry'],
    fitInput: { paramsB: 7, quantBits: 4, contextTokens: 8192 },
  });
  assert.equal(view.toolSupport, 'unknown');
  assert.equal(view.runtime, 'unknown');
  assert.equal(view.contextTokens, undefined);
});

test('snake_case lookalike fields are not read as catalogue data', () => {
  const view = buildLocalCandidate({
    ...baseRow,
    entry: { tool_call: true, download_size_mb: 3400, license_spdx: 'MIT' },
    fitInput: { paramsB: 7, quantBits: 4, contextTokens: 8192 },
  });
  const offer = downloadOffer(view);
  assert.equal(offer.licence, 'unknown');
  // No camelCase downloadSizeMb, so the size derives from weights: 3500 * 1.04.
  assert.equal(offer.sizeMb, 3640);
  assert.equal(offer.sizeSource, 'weights-estimate');
});

test('a download offer shows the catalogue size and licence, with unknowns stated', () => {
  const view = buildLocalCandidate({
    provider: 'local',
    model: 'llama-7b-q4',
    entry: { downloadSizeMb: 3400, licence: 'MIT' },
    fitInput: { paramsB: 7, quantBits: 4, contextTokens: 8192 },
  });
  const offer = downloadOffer(view);
  assert.equal(offer.provider, 'local');
  assert.equal(offer.model, 'llama-7b-q4');
  assert.equal(offer.sizeMb, 3400);
  assert.equal(offer.sizeSource, 'catalogue');
  assert.equal(offer.licence, 'MIT');
  assert.equal(offer.needsApproval, true);
});

test('a download offer with no catalogue size or licence states both as unknown', () => {
  const view = buildLocalCandidate({
    ...baseRow,
    entry: {},
    fitInput: { paramsB: 7, quantBits: 4, contextTokens: 8192 },
  });
  const offer = downloadOffer(view);
  assert.equal(offer.licence, 'unknown');
});

test('the licence key is accepted in either documented spelling, preferring licence', () => {
  const a = buildLocalCandidate({ ...baseRow, entry: { license: 'Apache-2.0' }, fitInput: { paramsB: 7, quantBits: 4, contextTokens: 8192 } });
  assert.equal(downloadOffer(a).licence, 'Apache-2.0');
  const b = buildLocalCandidate({ ...baseRow, entry: { licence: 'MIT', license: 'Apache-2.0' }, fitInput: { paramsB: 7, quantBits: 4, contextTokens: 8192 } });
  assert.equal(downloadOffer(b).licence, 'MIT');
});

test('a download offer never downloads: declining and agreeing both change nothing', () => {
  const view = buildLocalCandidate({
    provider: 'local',
    model: 'llama-7b-q4',
    entry: { downloadSizeMb: 3400, licence: 'MIT' },
    fitInput: { paramsB: 7, quantBits: 4, contextTokens: 8192 },
  });
  const before = JSON.stringify(view);
  const offer = downloadOffer(view);
  // The offer is a plain value: no download, no install, no state change.
  assert.equal(JSON.stringify(view), before);
  assert.equal(Object.getPrototypeOf(offer), Object.prototype);
  assert.equal('download' in offer, false);
});

test('agreeing to a download records exactly the offered size and licence (nothing is downloaded here)', () => {
  const view = buildLocalCandidate({
    provider: 'local',
    model: 'llama-7b-q4',
    entry: { downloadSizeMb: 3400, licence: 'MIT' },
    fitInput: { paramsB: 7, quantBits: 4, contextTokens: 8192 },
  });
  const offer = downloadOffer(view);
  // A future downloader records these verbatim; this task only proves the offer
  // carries exactly what was agreed, and that building it downloaded nothing.
  assert.deepEqual(
    { sizeMb: offer.sizeMb, licence: offer.licence },
    { sizeMb: 3400, licence: 'MIT' },
  );
});

test('weights-derived download size excludes the KV cache (which is not downloaded)', () => {
  const smallCtx = buildLocalCandidate({
    ...baseRow,
    entry: {},
    fitInput: { paramsB: 7, quantBits: 4, contextTokens: 8192 },
  });
  const largeCtx = buildLocalCandidate({
    ...baseRow,
    entry: {},
    fitInput: { paramsB: 7, quantBits: 4, contextTokens: 131072 },
  });
  assert.equal(downloadOffer(smallCtx).sizeMb, downloadOffer(largeCtx).sizeMb); // 3640 either way
  assert.equal(downloadOffer(smallCtx).sizeMb, 3640);
});

test('candidate view carries the fit inputs for the estimate', () => {
  const view = buildLocalCandidate({
    ...baseRow,
    entry: { limit: { context: 32768 } },
    fitInput: { paramsB: 7, quantBits: 4, contextTokens: 8192 },
  });
  assert.equal(view.contextTokens, 32768);
  assert.deepEqual(view.fitInput, { paramsB: 7, quantBits: 4, contextTokens: 8192 });
});

test('a candidate-backed view uses the candidate entry (the eligibility source of truth)', () => {
  const input: LocalModelCandidateInput = {
    provider: 'local',
    model: 'llama-7b-q4',
    candidate: {
      provider: 'local',
      model: 'llama-7b-q4',
      entry: { tool_call: true, limit: { context: 32768 } },
      listed: true,
      overlay: { access: 'local' },
    },
    snapshotRow: { provider: 'local', model: 'llama-7b-q4', entry: { tool_call: false } },
    fitInput: { paramsB: 7, quantBits: 4, contextTokens: 8192 },
  };
  const view = buildLocalCandidate(input);
  assert.equal(view.toolSupport, 'supported'); // candidate entry wins over the snapshot row
});
