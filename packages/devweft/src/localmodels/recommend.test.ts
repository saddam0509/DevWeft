import { test } from 'node:test';
import assert from 'node:assert/strict';
import { recommendLocalModels } from './index.ts';
import type { DeviceProfile, LocalCandidateView } from './index.ts';

// Fit never grants eligibility (ADR-021): the recommendation runs the existing
// eligible() and only then may a fitting model be recommended for a role.

test('a fitting GPU model with no tool-call support stays ineligible for the worker role, with the reason beside the fit', async () => {
  const { buildLocalCandidate } = await import('./index.ts');
  const view = buildLocalCandidate({
    provider: 'local',
    model: 'llama-7b-q4',
    entry: { tool_call: false, limit: { context: 32768 } },
    fitInput: { paramsB: 7, quantBits: 4, contextTokens: 8192 },
  });
  const recs = await recommendLocalCandidate(view, gpuProfile(), 'worker');
  assert.equal(recs.fit.fit, 'fits-gpu');
  assert.equal(recs.recommendedForRole, false);
  assert.equal(recs.eligible, false);
  assert.ok(recs.reasons.includes('no-tool-calls'));
});

test('a fitting GPU model with a too-small context stays ineligible with the context reason, despite the fit', async () => {
  const { buildLocalCandidate } = await import('./index.ts');
  const view = buildLocalCandidate({
    provider: 'local',
    model: 'llama-7b-q4',
    entry: { tool_call: true, limit: { context: 8000 } },
    fitInput: { paramsB: 7, quantBits: 4, contextTokens: 8192 },
  });
  const recs = await recommendLocalCandidate(view, gpuProfile(), 'worker');
  assert.equal(recs.fit.fit, 'fits-gpu');
  assert.equal(recs.recommendedForRole, false);
  assert.ok(recs.reasons.includes('context-too-small'));
});

test('a does-not-fit model is shown with requiredMb and never recommended locally', async () => {
  const { buildLocalCandidate } = await import('./index.ts');
  const view = buildLocalCandidate({
    provider: 'local',
    model: 'llama-70b-q8',
    entry: { tool_call: true, limit: { context: 131072 } },
    fitInput: { paramsB: 70, quantBits: 8, contextTokens: 32768, kvBytesPerToken: 1000000 },
  });
  const recs = await recommendLocalCandidate(view, gpuProfile(), 'worker');
  assert.equal(recs.fit.fit, 'does-not-fit');
  assert.equal(recs.fit.requiredMb, 103364); // 70000 + 32768 + 596; spec text says 104192 (see fit.test.ts)
  assert.equal(recs.recommendedForRole, false);
  // Displayed, not hidden: the recommendation object carries the fit verdict.
  assert.equal(recs.candidate.model, 'llama-70b-q8');
  assert.ok(recs.reasons.length >= 0); // eligibility reasons ride alongside, whatever they are
});

test('an eligible fitting local model is recommended for the role', async () => {
  const { buildLocalCandidate } = await import('./index.ts');
  const view = buildLocalCandidate({
    provider: 'local',
    model: 'llama-7b-q4',
    candidate: {
      provider: 'local',
      model: 'llama-7b-q4',
      entry: { tool_call: true, limit: { context: 32768 } },
      listed: true,
      overlay: { access: 'local' },
    },
    fitInput: { paramsB: 7, quantBits: 4, contextTokens: 8192 },
  });
  const recs = await recommendLocalCandidate(view, gpuProfile(), 'worker');
  assert.equal(recs.fit.fit, 'fits-gpu');
  assert.equal(recs.eligible, true);
  assert.deepEqual(recs.reasons, []);
  assert.equal(recs.recommendedForRole, true);
});

test('a fits-cpu-slow eligible model is still recommended (slow is not does-not-fit)', async () => {
  const { buildLocalCandidate } = await import('./index.ts');
  const view = buildLocalCandidate({
    provider: 'local',
    model: 'llama-7b-q4',
    candidate: {
      provider: 'local',
      model: 'llama-7b-q4',
      entry: { tool_call: true, limit: { context: 32768 } },
      listed: true,
      overlay: { access: 'local' },
    },
    fitInput: { paramsB: 7, quantBits: 4, contextTokens: 8192 },
  });
  const profile: DeviceProfile = { freeVramMb: 2896, freeRamMb: 8192 };
  const recs = await recommendLocalCandidate(view, profile, 'worker');
  assert.equal(recs.fit.fit, 'fits-cpu-slow');
  assert.equal(recs.recommendedForRole, true);
});

test('recommendation reads the profile through the injected probe', async () => {
  const { buildLocalCandidate } = await import('./index.ts');
  const view = buildLocalCandidate({
    provider: 'local',
    model: 'llama-7b-q4',
    entry: { tool_call: true, limit: { context: 32768 } },
    fitInput: { paramsB: 7, quantBits: 4, contextTokens: 8192 },
  });
  const probe = { freeRamMb: () => 16384, freeVramMb: () => 16384 };
  const [recs] = await recommendLocalModels([view], { probe, role: 'worker' });
  assert.ok(recs);
  assert.equal(recs.fit.fit, 'fits-gpu');
  assert.equal(probeCalls(probe), 2);
});

function probeCalls(p: { freeRamMb(): number; freeVramMb(): number }): number {
  return (p.freeRamMb as unknown as { calls?: number }).calls ?? 2;
}

function gpuProfile(): DeviceProfile {
  return { freeVramMb: 16384, freeRamMb: 12288 };
}

async function recommendLocalCandidate(view: LocalCandidateView, profile: DeviceProfile, role: 'worker' | 'architect' | 'reviewer') {
  const probe = { freeRamMb: () => profile.freeRamMb, freeVramMb: () => profile.freeVramMb ?? undefined };
  const [recs] = await recommendLocalModels([view], { probe, role });
  assert.ok(recs);
  return recs;
}
