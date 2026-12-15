// Group A playground runtime admission + availability + serving-config model
// (learning-playgrounds tasks 3.1/3.2, DW-025/DW-026/DW-023; EDU-03/EDU-06;
// AC-15; ADR-013/019/021/026; design D4/D5): opaque-origin sandboxed-iframe
// serving for Group A packs only (Pyodide, Blockly, JupyterLite), fetched
// only on profile need after the R-N19 licence gate, SHA-256-verified
// against the lock record before running, self-hosted bytes only (no CDN),
// sandbox='allow-scripts' never allow-same-origin/srcdoc, frame CSP on a
// dedicated route with the main Web UI CSP unchanged; runtime-availability
// detection (pack absent / digest mismatch / frame unsupported / fetch
// failed) routing to the D5 text alternative naming the missing runtime.
// Model core only: the fetcher is an injected counting fake — no real
// iframe page bytes are served and no network fetch happens in this slice.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  GROUP_A_PLAYGROUND_RUNTIMES,
  PLAYGROUND_FRAME_CSP,
  PLAYGROUND_FRAME_ROUTE_PREFIX,
  PLAYGROUND_IFRAME_HONESTY_LABEL,
  PLAYGROUND_MAIN_UI_CSP,
  admitPlaygroundRuntimePack,
  buildPlaygroundIframeAttributes,
  classifyPlaygroundRuntimeReference,
  isMainUiCspUnchanged,
  playgroundFrameServingConfig,
  resolvePlaygroundRuntime,
  sha256HexOfPlaygroundPackBytes,
  verifyPlaygroundPackDigest,
  type PlaygroundRuntimeDeps,
  type PlaygroundRuntimeRequest,
} from './playground-runtime.ts';
import { createPlayground } from './playgrounds.ts';
import type { PlaygroundSimulation } from './playgrounds.ts';

const TEXT_ALT = 'Authored text alternative: predict what the Python filter prints, then modify the filter value.';
const PY_BYTES = new TextEncoder().encode('fake pyodide pack bytes (self-hosted fixture)');
const BLOCKLY_BYTES = new TextEncoder().encode('fake blockly pack bytes (self-hosted fixture)');
const JUPYTERLITE_BYTES = new TextEncoder().encode('fake jupyterlite pack bytes (self-hosted fixture)');

function sha256(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex');
}

interface CountingFetcher {
  fetcher: NonNullable<PlaygroundRuntimeDeps['fetchPackBytes']>;
  calls: string[];
}

function countingFetcher(bytes: Uint8Array): CountingFetcher {
  const calls: string[] = [];
  return {
    calls,
    fetcher: async (runtime) => {
      calls.push(runtime);
      return bytes;
    },
  };
}

function readyDeps(bytes: Uint8Array): { deps: PlaygroundRuntimeDeps; calls: string[] } {
  const { fetcher, calls } = countingFetcher(bytes);
  return {
    calls,
    deps: {
      fetchPackBytes: fetcher,
      licenceGatePassed: true,
      frameSupported: true,
      packInstalled: true,
      online: true,
    },
  };
}

function requestFor(runtime: string, bytes: Uint8Array, over: Partial<PlaygroundRuntimeRequest> = {}): PlaygroundRuntimeRequest {
  return {
    playgroundId: 'python-filter-playground-1',
    runtime,
    profileNeedsRuntime: true,
    lockRecord: { sha256: sha256(bytes) },
    textAlternative: TEXT_ALT,
    ...over,
  };
}

function gitSimulation(): PlaygroundSimulation {
  return {
    playgroundId: 'git-graph-1',
    domainProfile: 'git-graph',
    seed: 7,
    initialState: { branch: 'main', merged: false },
    initialTextEquivalent: 'On branch main, nothing is merged yet.',
    steps: [{ id: 'merge-feature', patch: { merged: true }, textEquivalent: 'Branch feature is merged into main.' }],
  };
}

// --- 3.1: Group A closed set + licence gate + no-fetch-on-clean-install ---

for (const runtime of GROUP_A_PLAYGROUND_RUNTIMES) {
  test(`3.1 ${runtime}: clean install with no profile need fetches nothing (counting fake)`, async () => {
    const bytes = runtime === 'pyodide' ? PY_BYTES : runtime === 'blockly' ? BLOCKLY_BYTES : JUPYTERLITE_BYTES;
    const { deps, calls } = readyDeps(bytes);
    const outcome = await resolvePlaygroundRuntime(requestFor(runtime, bytes, { profileNeedsRuntime: false }), deps);
    assert.equal(outcome.status, 'not-needed');
    assert.deepEqual(calls, [], 'nothing is fetched on a clean install');
    // Building serving config / running admission without a need also fetches nothing.
    const admitted = admitPlaygroundRuntimePack(requestFor(runtime, bytes), { licenceGatePassed: true });
    assert.equal(admitted.ok, true);
    assert.deepEqual(calls, [], 'admission alone performs no fetch');
  });
}

test('3.1 licence gate: no gate evidence refuses before any fetch, naming the runtime, text alternative routed', async () => {
  const { fetcher, calls } = countingFetcher(PY_BYTES);
  const noGate: PlaygroundRuntimeDeps = { fetchPackBytes: fetcher, frameSupported: true, packInstalled: true, online: true };
  const outcome = await resolvePlaygroundRuntime(requestFor('pyodide', PY_BYTES), noGate);
  assert.equal(outcome.status, 'text-alternative');
  assert.deepEqual(calls, [], 'the R-N19 licence gate runs before any fetch');
  if (outcome.status === 'text-alternative') {
    assert.equal(outcome.reason, 'licence-gate-refused');
    assert.equal(outcome.missingRuntime, 'pyodide');
    assert.equal(outcome.textAlternative, TEXT_ALT);
    assert.match(outcome.detail, /pyodide/);
  }
  const gateFalse = await resolvePlaygroundRuntime(requestFor('pyodide', PY_BYTES), { ...noGate, licenceGatePassed: false });
  assert.equal(gateFalse.status, 'text-alternative');
  assert.deepEqual(calls, []);
  // A throwing gate fails closed too, and never throws to the caller.
  const gateThrows = await resolvePlaygroundRuntime(requestFor('pyodide', PY_BYTES), {
    ...noGate,
    licenceGate: () => { throw new Error('gate exploded'); },
  });
  assert.equal(gateThrows.status, 'text-alternative');
  assert.deepEqual(calls, []);
});

test('3.1 missing lock record refuses before fetch (digest cannot be verified)', async () => {
  const { deps, calls } = readyDeps(PY_BYTES);
  const outcome = await resolvePlaygroundRuntime(
    requestFor('pyodide', PY_BYTES, { lockRecord: undefined }),
    deps,
  );
  assert.equal(outcome.status, 'text-alternative');
  if (outcome.status === 'text-alternative') assert.equal(outcome.reason, 'missing-lock-record');
  assert.deepEqual(calls, [], 'no lock record, no fetch — nothing unverifiable is obtained');
});

// --- 3.1: digest verification before running, per runtime ---

for (const [runtime, bytes] of [['pyodide', PY_BYTES], ['blockly', BLOCKLY_BYTES], ['jupyterlite', JUPYTERLITE_BYTES]] as const) {
  test(`3.1 ${runtime}: digest mismatch is refused before running, naming the runtime`, async () => {
    const { deps, calls } = readyDeps(bytes);
    const outcome = await resolvePlaygroundRuntime(
      requestFor(runtime, bytes, { lockRecord: { sha256: '0'.repeat(64) } }),
      deps,
    );
    assert.equal(outcome.status, 'text-alternative', 'mismatched bytes never reach a ready/running state');
    assert.deepEqual(calls, [runtime], 'bytes were obtained only to be verified, then refused');
    if (outcome.status === 'text-alternative') {
      assert.equal(outcome.reason, 'digest-mismatch');
      assert.equal(outcome.missingRuntime, runtime);
      assert.equal(outcome.textAlternative, TEXT_ALT);
      assert.match(outcome.detail, new RegExp(runtime));
    }
  });

  test(`3.1 ${runtime}: verified self-hosted bytes resolve ready with the serving config`, async () => {
    const { deps, calls } = readyDeps(bytes);
    const outcome = await resolvePlaygroundRuntime(requestFor(runtime, bytes), deps);
    assert.equal(outcome.status, 'ready');
    assert.deepEqual(calls, [runtime]);
    if (outcome.status === 'ready') {
      assert.equal(outcome.runtime, runtime);
      assert.equal(outcome.digestSha256, sha256(bytes));
      assert.equal(outcome.byteLength, bytes.length);
      assert.equal(outcome.serving.sandbox, 'allow-scripts');
      assert.equal(outcome.serving.csp, PLAYGROUND_FRAME_CSP);
      assert.match(outcome.serving.honestyLabel, /not isolation/);
    }
  });
}

test('3.1 digest helper: sha256HexOfPlaygroundPackBytes / verifyPlaygroundPackDigest are exact and fail-closed', () => {
  assert.equal(sha256HexOfPlaygroundPackBytes(PY_BYTES), sha256(PY_BYTES));
  assert.equal(verifyPlaygroundPackDigest(PY_BYTES, sha256(PY_BYTES)), true);
  assert.equal(verifyPlaygroundPackDigest(PY_BYTES, sha256(BLOCKLY_BYTES)), false);
  assert.equal(verifyPlaygroundPackDigest(PY_BYTES, 'not-hex'), false);
  assert.equal(verifyPlaygroundPackDigest(PY_BYTES, ''), false);
  assert.equal(verifyPlaygroundPackDigest(undefined, sha256(PY_BYTES)), false);
});

// --- 3.1: self-hosted only, no CDN; Group B/C/D refused by name ---

test('3.1 CDN source is refused before any fetch (self-hosted bytes only)', async () => {
  const { deps, calls } = readyDeps(PY_BYTES);
  const outcome = await resolvePlaygroundRuntime(
    requestFor('pyodide', PY_BYTES, { sourceUrl: 'https://cdn.jsdelivr.net/npm/pyodide@0.26/pyodide.js' }),
    deps,
  );
  assert.equal(outcome.status, 'refused');
  assert.deepEqual(calls, [], 'a CDN reference is never fetched');
  if (outcome.status === 'refused') {
    assert.equal(outcome.reason, 'cdn-source-refused');
    assert.match(outcome.detail, /[Cc][Dd][Nn]|cdn\.jsdelivr\.net|self-hosted/);
  }
});

test('3.1 Group B reference is refused naming Group B, pack not fetched', async () => {
  const { deps, calls } = readyDeps(PY_BYTES);
  const outcome = await resolvePlaygroundRuntime(requestFor('qemu', PY_BYTES), deps);
  assert.equal(outcome.status, 'refused');
  assert.deepEqual(calls, []);
  if (outcome.status === 'refused') {
    assert.equal(outcome.group, 'B');
    assert.match(outcome.detail, /Group B/);
    assert.match(outcome.detail, /qemu/);
  }
  assert.deepEqual(classifyPlaygroundRuntimeReference('containerlab'), { group: 'B', runtime: 'containerlab' });
});

test('3.1 Group C reference is refused naming Group C, pack not fetched', async () => {
  const { deps, calls } = readyDeps(PY_BYTES);
  const outcome = await resolvePlaygroundRuntime(requestFor('OWASP Juice Shop', PY_BYTES), deps);
  assert.equal(outcome.status, 'refused');
  assert.deepEqual(calls, []);
  if (outcome.status === 'refused') {
    assert.equal(outcome.group, 'C');
    assert.match(outcome.detail, /Group C/);
  }
  assert.deepEqual(classifyPlaygroundRuntimeReference('juice-shop'), { group: 'C', runtime: 'juice-shop' });
});

test('3.1 Group D reference is refused naming Group D, pack not fetched, nothing sent', async () => {
  const { deps, calls } = readyDeps(PY_BYTES);
  const outcome = await resolvePlaygroundRuntime(requestFor('sandpack', PY_BYTES), deps);
  assert.equal(outcome.status, 'refused');
  assert.deepEqual(calls, []);
  if (outcome.status === 'refused') {
    assert.equal(outcome.group, 'D');
    assert.match(outcome.detail, /Group D/);
  }
  assert.deepEqual(classifyPlaygroundRuntimeReference('Wokwi'), { group: 'D', runtime: 'wokwi' });
  assert.deepEqual(classifyPlaygroundRuntimeReference('killercoda'), { group: 'D', runtime: 'killercoda' });
});

test('3.1 unknown runtime name is refused fail-closed, not fetched', async () => {
  const { deps, calls } = readyDeps(PY_BYTES);
  const outcome = await resolvePlaygroundRuntime(requestFor('made-up-runtime', PY_BYTES), deps);
  assert.equal(outcome.status, 'refused');
  assert.deepEqual(calls, []);
  if (outcome.status === 'refused') assert.equal(outcome.reason, 'invalid-request');
});

test('3.1 classification is case/whitespace-insensitive for the closed Group A set', () => {
  assert.deepEqual(classifyPlaygroundRuntimeReference('  Pyodide '), { group: 'A', runtime: 'pyodide' });
  assert.deepEqual(classifyPlaygroundRuntimeReference('BLOCKLY'), { group: 'A', runtime: 'blockly' });
  assert.deepEqual(classifyPlaygroundRuntimeReference('JupyterLite'), { group: 'A', runtime: 'jupyterlite' });
  assert.equal(classifyPlaygroundRuntimeReference('').group, 'unknown');
  assert.equal(classifyPlaygroundRuntimeReference(undefined).group, 'unknown');
});

// --- 3.1: serving config — opaque origin, dedicated route, CSP, honesty ---

test('3.1 iframe attributes: allow-scripts only, src from dedicated loopback route, never srcdoc/allow-same-origin', () => {
  const attrs = buildPlaygroundIframeAttributes('pyodide', 'python-filter-playground-1');
  assert.equal(attrs.sandbox, 'allow-scripts');
  assert.ok(!attrs.sandbox.includes('allow-same-origin'));
  assert.equal(attrs.src, `${PLAYGROUND_FRAME_ROUTE_PREFIX}pyodide/python-filter-playground-1`);
  assert.ok(!('srcdoc' in attrs), 'never srcdoc');
  assert.deepEqual(Object.keys(attrs).sort(), ['sandbox', 'src']);
});

test('3.1 frame serving config carries its own CSP on the dedicated route and honest not-isolation labelling', () => {
  const serving = playgroundFrameServingConfig('jupyterlite', 'python-filter-playground-1');
  assert.equal(serving.route.startsWith(PLAYGROUND_FRAME_ROUTE_PREFIX), true);
  assert.equal(serving.csp, "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'none'");
  assert.equal(PLAYGROUND_FRAME_CSP, serving.csp);
  assert.equal(serving.headers['content-security-policy'], PLAYGROUND_FRAME_CSP);
  assert.equal(serving.headers['x-content-type-options'], 'nosniff');
  assert.match(serving.honestyLabel, /not isolation/);
  assert.equal(serving.honestyLabel, PLAYGROUND_IFRAME_HONESTY_LABEL);
  assert.equal(serving.sandbox, 'allow-scripts');
  assert.ok(!('srcdoc' in serving));
  // Path segments are encoded, never traversal.
  const sneaky = playgroundFrameServingConfig('pyodide', '../evil');
  assert.ok(!sneaky.route.includes('..'), 'playground id cannot traverse the frame route');
});

test('3.1 main Web UI CSP is unchanged: widened directives live only on the frame route', async () => {
  assert.equal(isMainUiCspUnchanged(PLAYGROUND_MAIN_UI_CSP), true);
  assert.ok(!PLAYGROUND_MAIN_UI_CSP.includes('wasm-unsafe-eval'), 'main UI never gains wasm-unsafe-eval');
  assert.match(PLAYGROUND_MAIN_UI_CSP, /default-src 'self'/);
  assert.match(PLAYGROUND_MAIN_UI_CSP, /frame-ancestors 'none'/);
  // A widened main CSP (the frame CSP leaked onto the main UI) is detected.
  assert.equal(isMainUiCspUnchanged(PLAYGROUND_FRAME_CSP), false);
  assert.equal(isMainUiCspUnchanged(PLAYGROUND_MAIN_UI_CSP.replace("script-src 'self'", "script-src 'self' 'wasm-unsafe-eval'")), false);
  // Resolving a ready runtime does not mutate the main CSP constant.
  const before = PLAYGROUND_MAIN_UI_CSP;
  const { deps } = readyDeps(PY_BYTES);
  await resolvePlaygroundRuntime(requestFor('pyodide', PY_BYTES), deps);
  assert.equal(PLAYGROUND_MAIN_UI_CSP, before);
});

// --- 3.2: availability detection -> D5 text alternative, missing runtime named ---

test('3.2 frame unsupported routes to the text alternative naming pyodide, nothing fetched', async () => {
  const { deps, calls } = readyDeps(PY_BYTES);
  const outcome = await resolvePlaygroundRuntime(requestFor('pyodide', PY_BYTES), { ...deps, frameSupported: false });
  assert.equal(outcome.status, 'text-alternative');
  assert.deepEqual(calls, [], 'no fetch is attempted when the frame cannot run');
  if (outcome.status === 'text-alternative') {
    assert.equal(outcome.reason, 'frame-unsupported');
    assert.equal(outcome.missingRuntime, 'pyodide');
    assert.equal(outcome.textAlternative, TEXT_ALT);
    assert.equal(outcome.canSubmitPredictionAndModification, true);
  }
  // No frame probe configured fails closed the same way (TUI/headless hosts).
  const noProbe = await resolvePlaygroundRuntime(requestFor('pyodide', PY_BYTES), {
    fetchPackBytes: deps.fetchPackBytes,
    licenceGatePassed: true,
    packInstalled: true,
    online: true,
  });
  assert.equal(noProbe.status, 'text-alternative');
  if (noProbe.status === 'text-alternative') assert.equal(noProbe.reason, 'frame-unsupported');
});

test('3.2 fetch failed routes to the text alternative naming the runtime', async () => {
  const deps: PlaygroundRuntimeDeps = {
    fetchPackBytes: async () => { throw new Error('ENOENT self-hosted pack file'); },
    licenceGatePassed: true,
    frameSupported: true,
    packInstalled: false,
    online: true,
  };
  const outcome = await resolvePlaygroundRuntime(requestFor('blockly', BLOCKLY_BYTES), deps);
  assert.equal(outcome.status, 'text-alternative');
  if (outcome.status === 'text-alternative') {
    assert.equal(outcome.reason, 'fetch-failed');
    assert.equal(outcome.missingRuntime, 'blockly');
    assert.match(outcome.detail, /blockly/);
    assert.equal(outcome.canSubmitPredictionAndModification, true);
  }
  // An empty byte payload is a failed fetch, never a ready runtime.
  const empty = await resolvePlaygroundRuntime(requestFor('blockly', BLOCKLY_BYTES), {
    ...deps,
    fetchPackBytes: async () => new Uint8Array(0),
  });
  assert.equal(empty.status, 'text-alternative');
  if (empty.status === 'text-alternative') assert.equal(empty.reason, 'fetch-failed');
});

test('3.2 pack absent while offline routes to text alternative with no download attempted (no-network rule)', async () => {
  const { fetcher, calls } = countingFetcher(PY_BYTES);
  const outcome = await resolvePlaygroundRuntime(requestFor('pyodide', PY_BYTES), {
    fetchPackBytes: fetcher,
    licenceGatePassed: true,
    frameSupported: true,
    packInstalled: false,
    online: false,
  });
  assert.equal(outcome.status, 'text-alternative');
  assert.deepEqual(calls, [], 'offline + pack absent attempts no implicit download');
  if (outcome.status === 'text-alternative') {
    assert.equal(outcome.reason, 'pack-absent');
    assert.equal(outcome.missingRuntime, 'pyodide');
    assert.match(outcome.detail, /pyodide/);
  }
});

test('3.2 offline fallback keeps the exercise completable: prediction/modification submit against the deterministic simulation', async () => {
  const { fetcher, calls } = countingFetcher(PY_BYTES);
  const outcome = await resolvePlaygroundRuntime(requestFor('pyodide', PY_BYTES), {
    fetchPackBytes: fetcher,
    licenceGatePassed: true,
    frameSupported: true,
    packInstalled: false,
    online: false,
  });
  assert.equal(outcome.status, 'text-alternative');
  assert.deepEqual(calls, []);
  // The D5 authored deterministic alternative is the playground loop itself:
  // predict + modify + step evidence still records offline (AC-15 shape).
  const root = mkdtempSync(join(tmpdir(), 'devweft-pg-runtime-offline-'));
  try {
    const created = createPlayground({ sessionId: 'offline-session-1', simulation: gitSimulation() }, { playgroundRoot: root });
    assert.equal(created.status, 'ready');
    if (created.status === 'ready') {
      assert.equal(created.session.predict({ prediction: 'feature will merge into main' }).status, 'ok');
      assert.equal(created.session.modify({ patch: { branch: 'feature' } }).status, 'ok');
      assert.equal(created.session.step().status, 'ok');
      const snap = created.session.snapshot();
      assert.equal(snap.derived.complete, true, 'prediction, modification and step all recorded offline');
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('3.2 installed deterministic content works offline (AC-15): locally installed pack bytes verify with no network', async () => {
  const { deps, calls } = readyDeps(PY_BYTES);
  const outcome = await resolvePlaygroundRuntime(requestFor('pyodide', PY_BYTES), { ...deps, online: false, packInstalled: true });
  assert.equal(outcome.status, 'ready', 'online:false does not block proven-installed self-hosted bytes');
  assert.deepEqual(calls, ['pyodide'], 'the local self-hosted bytes are read, no network involved');
});

test('3.2 malformed requests refuse fail-closed without throwing or fetching', async () => {
  const { deps, calls } = readyDeps(PY_BYTES);
  for (const bad of [null, undefined, {}, { playgroundId: '', runtime: 'pyodide' }, { playgroundId: 'p1', runtime: '' }]) {
    const outcome = await resolvePlaygroundRuntime(bad as unknown as PlaygroundRuntimeRequest, deps);
    assert.equal(outcome.status, 'refused');
  }
  assert.deepEqual(calls, []);
});

test('3.1/3.2 ready runtime never claims isolation and frame data stays untrusted (honesty contract)', async () => {
  const { deps } = readyDeps(JUPYTERLITE_BYTES);
  const outcome = await resolvePlaygroundRuntime(requestFor('jupyterlite', JUPYTERLITE_BYTES), deps);
  assert.equal(outcome.status, 'ready');
  if (outcome.status === 'ready') {
    assert.match(outcome.serving.honestyLabel, /not isolation/);
    assert.match(outcome.serving.honestyLabel, /L2/);
    assert.ok(!('verified' in outcome.serving), 'serving config mints no verification claim');
  }
});
