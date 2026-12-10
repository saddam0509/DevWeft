import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_KV_BYTES_PER_TOKEN,
  DEFAULT_OVERHEAD_MB,
  LocalModelInputError,
} from './index.ts';
import type { DeviceProfile, FitInput } from './index.ts';

// The three worked examples from openspec/specs/local-models/spec.md, with the
// formula settled in archive/2026-12-09-device-local-models/design.md:
// weightsMb = paramsB*1e9*quantBits/8/1e6, kvMb = tokens*kvBytesPerToken/1e6,
// overhead default 596 MB, KV default 0.5 MB/token (500000 bytes).

const sevenB: FitInput = { paramsB: 7, quantBits: 4, contextTokens: 8192, kvBytesPerToken: 500000 };

test('worked fits-gpu example: 8192 MB required against 16384 MB free VRAM', () => {
  const profile: DeviceProfile = { freeVramMb: 16384, freeRamMb: 12288 };
  const fit = estimateFor(sevenB, profile);
  assert.equal(fit.requiredMb, 8192); // 3500 weights + 4096 KV + 596 overhead
  assert.equal(fit.fit, 'fits-gpu');
  assert.deepEqual(fit.assumptions, ['runtime overhead defaulted to 596 MB']);
});

test('worked fits-cpu-slow example: requiredMb exceeds free VRAM but fits free RAM', () => {
  const profile: DeviceProfile = { freeVramMb: 2896, freeRamMb: 8192 };
  const fit = estimateFor(sevenB, profile);
  assert.equal(fit.requiredMb, 8192);
  assert.equal(fit.fit, 'fits-cpu-slow'); // 8192 <= 8192 free RAM: boundary fits
});

test('worked does-not-fit example: components 70000 + 32768 + 596 exceed 16384 MB VRAM and 32768 MB RAM', () => {
  // The living spec states requiredMb 104192 for these components, but they
  // sum to 103364; the spec's components and fit class are followed here and
  // the arithmetic discrepancy is flagged for the architect (design.md).
  const model: FitInput = { paramsB: 70, quantBits: 8, contextTokens: 32768, kvBytesPerToken: 1000000 };
  const profile: DeviceProfile = { freeVramMb: 16384, freeRamMb: 32768 };
  const fit = estimateFor(model, profile);
  assert.equal(fit.weightsMb, 70000);
  assert.equal(fit.kvMb, 32768);
  assert.equal(fit.requiredMb, 103364); // 70000 + 32768 + 596 (spec text says 104192)
  assert.equal(fit.fit, 'does-not-fit');
});

test('exact VRAM boundary fits the GPU', () => {
  const profile: DeviceProfile = { freeVramMb: 8192, freeRamMb: 8192 };
  assert.equal(estimateFor(sevenB, profile).fit, 'fits-gpu');
});

test('unreadable VRAM cannot claim fits-gpu even when free RAM suffices', () => {
  const profile: DeviceProfile = { freeVramMb: null, freeRamMb: 16384 };
  const fit = estimateFor(sevenB, profile);
  assert.equal(fit.fit, 'fits-cpu-slow');
  assert.notEqual(fit.fit, 'fits-gpu');
});

test('unreadable VRAM and insufficient RAM is does-not-fit', () => {
  const profile: DeviceProfile = { freeVramMb: null, freeRamMb: 4096 };
  assert.equal(estimateFor(sevenB, profile).fit, 'does-not-fit');
});

test('kvBytesPerToken unknown uses the conservative default and lists it as an assumption', () => {
  const model: FitInput = { paramsB: 7, quantBits: 4, contextTokens: 8192 };
  const fit = estimateFor(model, { freeVramMb: 16384, freeRamMb: 12288 });
  assert.equal(DEFAULT_KV_BYTES_PER_TOKEN, 500000);
  assert.equal(fit.requiredMb, 8192); // same as with the explicit 0.5 MB/token
  assert.ok(fit.assumptions.includes('kvBytesPerToken unknown; defaulted to 0.5 MB/token'));
});

test('a stated kvBytesPerToken is honoured as given, as in the worked examples', () => {
  const model: FitInput = { paramsB: 7, quantBits: 4, contextTokens: 8192, kvBytesPerToken: 100000 };
  const fit = estimateFor(model, { freeVramMb: 16384, freeRamMb: 12288 });
  assert.equal(fit.kvMb, 819.2); // 8192 tokens x 0.1 MB, exactly as stated
  assert.deepEqual(fit.assumptions, ['runtime overhead defaulted to 596 MB']);
});

test('stated overhead replaces the default and is not listed as an assumption', () => {
  const model: FitInput = { ...sevenB, overheadMb: 1000 };
  const fit = estimateFor(model, { freeVramMb: 16384, freeRamMb: 12288 });
  assert.equal(DEFAULT_OVERHEAD_MB, 596);
  assert.equal(fit.overheadMb, 1000);
  assert.equal(fit.requiredMb, 8596);
  assert.deepEqual(fit.assumptions, []);
});

test('weights derive from paramsB and quantBits only, never from a model name', () => {
  const fit = estimateFor({ paramsB: 7, quantBits: 4, contextTokens: 0, kvBytesPerToken: 500000, layers: 32, overheadMb: 596 }, { freeVramMb: 16384, freeRamMb: 16384 });
  assert.equal(fit.weightsMb, 3500);
  assert.equal(fit.kvMb, 0);
});

test('a model with no stated paramsB cannot be estimated', () => {
  assert.throws(
    () => estimateFor({ paramsB: 0, quantBits: 4, contextTokens: 8192 }, { freeVramMb: 16384, freeRamMb: 16384 }),
    LocalModelInputError,
  );
});

test('invalid numeric inputs are refused, never silently fitted', () => {
  const profile: DeviceProfile = { freeVramMb: 16384, freeRamMb: 16384 };
  for (const bad of [
    { paramsB: -7, quantBits: 4, contextTokens: 8192 },
    { paramsB: 7, quantBits: 0, contextTokens: 8192 },
    { paramsB: 7, quantBits: 4, contextTokens: -1 },
    { paramsB: Number.NaN, quantBits: 4, contextTokens: 8192 },
    { paramsB: 7, quantBits: 4, contextTokens: 8192, kvBytesPerToken: -1 },
    { paramsB: 7, quantBits: 4, contextTokens: 8192, overheadMb: Number.POSITIVE_INFINITY },
  ] as FitInput[]) {
    assert.throws(() => estimateFor(bad, profile), LocalModelInputError);
  }
});

test('profiles with non-finite or negative free memory are refused', () => {
  assert.throws(() => estimateFor(sevenB, { freeVramMb: -1, freeRamMb: 16384 }), LocalModelInputError);
  assert.throws(() => estimateFor(sevenB, { freeVramMb: 16384, freeRamMb: Number.NaN }), LocalModelInputError);
});

test('UNKNOWN_DEVICE_PROBE executes no GPU tool and leaves VRAM unreadable', async () => {
  const { UNKNOWN_DEVICE_PROBE } = await import('./index.ts');
  assert.equal(UNKNOWN_DEVICE_PROBE.freeVramMb(), undefined);
  const ram = UNKNOWN_DEVICE_PROBE.freeRamMb();
  // Free RAM may be readable from node:os; what matters is it is a number or
  // honestly undefined — never an invented VRAM figure.
  assert.ok(ram === undefined || (typeof ram === 'number' && Number.isFinite(ram) && ram >= 0));
});

test('estimateFit is deterministic: same inputs, same result', () => {
  const profile: DeviceProfile = { freeVramMb: 16384, freeRamMb: 12288 };
  assert.deepEqual(estimateFor(sevenB, profile), estimateFor(sevenB, profile));
});

// Local import indirection so the RED failure names the missing exports.
import { estimateFit } from './index.ts';
function estimateFor(input: FitInput, profile: DeviceProfile) {
  return estimateFit(input, profile);
}
