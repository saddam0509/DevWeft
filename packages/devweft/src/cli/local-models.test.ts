import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore } from '../store/index.ts';
import type { Store } from '../store/index.ts';
import { loadConfig } from '../config/index.ts';
import { Platform } from '../platform/index.ts';
import type { DataRoots } from '../platform/index.ts';
import { ServeHandler } from './serve.ts';
import type { BuiltCandidate } from './candidates.ts';
import type { Candidate } from '../models/index.ts';

// R-N05 review correction 4 (DW-018; ADR-021): GET /v1/local-models lists
// only models that can run on this device. Gateway routes (the
// gatewayRoute verdict marker the candidate builder stamps, and a
// `gateway` listing source) and anything without local-access overlay
// evidence are excluded — by marker, never by provider name. This
// drives the real serve seam over a real ServeHandler.

interface Fixture {
  home: string;
  roots: DataRoots;
  store: Store;
  handler: ServeHandler;
}

function fixture(): Fixture {
  const home = mkdtempSync(join(tmpdir(), 'devweft-localmodels-seam-'));
  const roots = Platform.paths({ home, env: {}, cwd: home });
  Platform.ensureRoots(roots);
  writeFileSync(join(roots.config, 'config.json'), '{"$schema":"urn:devweft:schema:config:v1"}\n', 'utf8');
  const store = openStore(join(roots.data, 'devweft.db'));
  const config = loadConfig({ userFile: join(roots.config, 'config.json') });
  const handler = new ServeHandler(store, config, 'cli', roots.data);
  return { home, roots, store, handler };
}

function cleanup(f: Fixture): void {
  f.store.close();
  rmSync(f.home, { recursive: true, force: true });
}

const sizedEntry = {
  paramsB: 7,
  quantBits: 4,
  contextTokens: 32768,
  tool_call: true,
  limit: { context: 32768 },
  cost: { input: 0, output: 0 },
};

test('local-models seam excludes gateway routes and non-local candidates', async () => {
  const f = fixture();
  try {
    const gatewayAlias: BuiltCandidate = {
      provider: 'omniroute',
      model: 'coding-free-fallback',
      entry: { ...sizedEntry },
      listed: true,
      listingSource: 'gateway',
      overlay: { access: 'local', trainsOnPrompts: false },
      gatewayRoute: {
        alias: 'coding-free-fallback',
        eligible: true,
        reasons: [],
        members: [{ provider: 'opencode', model: 'big-pickle', eligible: true, reasons: [] }],
      },
    };
    const apiKeyCandidate: Candidate = {
      provider: 'someprovider',
      model: 'remote-model',
      entry: { ...sizedEntry },
      listed: true,
      overlay: { access: 'api-key', trainsOnPrompts: false },
    };
    const unverifiedCandidate: Candidate = {
      provider: 'otherprovider',
      model: 'mystery-model',
      entry: { ...sizedEntry },
      listed: true,
    };
    const localCandidate: Candidate = {
      provider: 'ollama',
      model: 'llama3.1:8b',
      entry: { ...sizedEntry },
      listed: true,
      overlay: { access: 'local', trainsOnPrompts: false },
    };
    f.handler.withCandidates([gatewayAlias, apiKeyCandidate, unverifiedCandidate, localCandidate]);

    const result = await f.handler.localModelsSeam().recommendations();
    const keys = result.recommendations.map((r) => `${r.provider}/${r.model}`);
    assert.deepEqual(keys, ['ollama/llama3.1:8b']);
    assert.equal(result.policy.spendPolicy, 'free-only');
  } finally {
    cleanup(f);
  }
});

test('local-models seam answers no rows when no candidate has local access', async () => {
  const f = fixture();
  try {
    f.handler.withCandidates([
      {
        provider: 'omniroute',
        model: 'coding-free-fallback',
        entry: { ...sizedEntry },
        listed: true,
        listingSource: 'gateway',
        gatewayRoute: { alias: 'coding-free-fallback', eligible: true, reasons: [], members: [] },
      } as BuiltCandidate,
    ]);

    const result = await f.handler.localModelsSeam().recommendations();
    assert.deepEqual(result.recommendations, []);
  } finally {
    cleanup(f);
  }
});
