// Settings › Local models model (R-N05, DW-018; ADR-021/023/019): rows
// parse from GET /v1/local-models; recommended only when fit ≠
// does-not-fit AND eligible (server-computed `recommended` flag is
// re-derived client-side, never trusted blindly); unknown fit is never
// recommended; install guidance is text-only. Stubbed fetch.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const LOCAL_BODY = {
  recommendations: [
    {
      provider: 'local',
      model: 'llama-7b-q4',
      fit: 'fits-gpu',
      requiredMb: 7500,
      quantBits: 4,
      contextTokens: 32768,
      toolSupport: 'supported',
      recommended: true,
      reasons: [],
      offer: { sizeMb: 4100, licence: 'MIT', needsApproval: true },
    },
    {
      provider: 'local',
      model: 'llama-70b-q8',
      fit: 'does-not-fit',
      requiredMb: 103364,
      quantBits: 8,
      contextTokens: 131072,
      toolSupport: 'supported',
      recommended: true,
      reasons: [],
      offer: { sizeMb: 71680, licence: 'unknown', needsApproval: true },
    },
    {
      provider: 'ollama',
      model: 'mystery-model',
      fit: 'unknown',
      requiredMb: null,
      quantBits: null,
      contextTokens: null,
      toolSupport: 'unknown',
      recommended: false,
      reasons: ['size unknown: no stated paramsB/quantBits'],
      offer: { sizeMb: null, licence: 'unknown', needsApproval: true },
    },
  ],
  policy: { spendPolicy: 'free-only', approvalMode: 'manual' },
};

test('rows parse with fit, quantisation, context and tool support', async () => {
  const mod = await import('../src/local-models-model.ts');
  const rows = mod.parseLocalModels(LOCAL_BODY);
  assert.ok(rows);
  assert.equal(rows.length, 3);
  assert.equal(rows[0]?.model, 'llama-7b-q4');
  assert.equal(rows[0]?.fit, 'fits-gpu');
  assert.equal(rows[0]?.quantBits, 4);
  assert.equal(rows[0]?.toolSupport, 'supported');
});

test('recommended requires fit != does-not-fit and eligible, re-derived client-side', async () => {
  const mod = await import('../src/local-models-model.ts');
  const rows = mod.parseLocalModels(LOCAL_BODY);
  assert.ok(rows);
  assert.equal(mod.isRecommended(rows[0]!), true);
  // Server says recommended:true but fit is does-not-fit — never recommended.
  assert.equal(mod.isRecommended(rows[1]!), false);
  // Unknown fit — never recommended.
  assert.equal(mod.isRecommended(rows[2]!), false);
});

test('an ineligible fitting model is not recommended and carries its reasons', async () => {
  const mod = await import('../src/local-models-model.ts');
  const rows = mod.parseLocalModels({
    recommendations: [
      { ...LOCAL_BODY.recommendations[0], recommended: true, reasons: ['no-tool-calls'] },
    ],
    policy: LOCAL_BODY.policy,
  });
  assert.ok(rows);
  assert.equal(mod.isRecommended(rows[0]!), false);
  assert.deepEqual(rows[0]?.reasons, ['no-tool-calls']);
});

test('why line names fit, required memory and ineligibility reasons', async () => {
  const mod = await import('../src/local-models-model.ts');
  const rows = mod.parseLocalModels(LOCAL_BODY);
  assert.ok(rows);
  assert.match(mod.whyLine(rows[0]!), /fits this device/);
  assert.match(mod.whyLine(rows[1]!), /103,364 MB/);
  assert.match(mod.whyLine(rows[2]!), /unknown/);
});

test('empty list copy names the local-server install path (R-N05 correction 4)', async () => {
  const mod = await import('../src/local-models-model.ts');
  assert.equal(
    mod.LOCAL_MODELS_NONE_FOUND,
    'No local models found. Install one with your local server (for example Ollama or LM Studio), then it appears here.',
  );
});

test('install guidance is text-only and requires owner approval', async () => {
  const mod = await import('../src/local-models-model.ts');
  assert.match(mod.LOCAL_MODELS_INSTALL_NOTE, /never installs automatically/);
  assert.match(mod.LOCAL_MODELS_INSTALL_NOTE, /owner approval/);
  assert.match(mod.LOCAL_MODELS_INSTALL_HOW, /ollama pull/);
});

test('malformed bodies parse to null', async () => {
  const mod = await import('../src/local-models-model.ts');
  assert.equal(mod.parseLocalModels(null), null);
  assert.equal(mod.parseLocalModels({}), null);
  assert.equal(mod.parseLocalModels({ recommendations: 'x' }), null);
});

test('GET /v1/local-models loads through the client', async () => {
  const api = await import('../src/api.ts');
  const mod = await import('../src/local-models-model.ts');
  const original = globalThis.fetch;
  globalThis.fetch = (async () => new Response(JSON.stringify(LOCAL_BODY), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  })) as typeof fetch;
  try {
    const result = await api.getLocalModels();
    assert.equal(result.ok, true);
    if (result.ok) assert.equal(mod.parseLocalModels(result.value)?.length, 3);
  } finally {
    globalThis.fetch = original;
  }
});
