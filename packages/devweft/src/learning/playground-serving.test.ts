// Playground frame serving adapter + availability surfaces
// (learning-playgrounds tasks 3.1/3.2 serving remainder, DW-025/DW-026/
// DW-023; EDU-03/EDU-06; AC-15; ADR-013/017/019/021/022/026/028/035;
// design D4/D5): the learning-side seam composes the settled
// `resolvePlaygroundRuntime` model core over injected self-hosted pack
// bytes — SHA-256 verified against the lock record before any byte is
// served, self-hosted only (no CDN), nothing fetched on a clean
// Essential install, Group B/C/D refused by name — and wires the four
// availability failures (pack absent / digest mismatch / frame
// unsupported / fetch failed) to the D5 text alternative naming the
// missing runtime for the Web UI Learn area and the TUI mission view,
// with prediction/modification still submittable offline and no
// implicit download (AC-15). Bytes are injected fixtures; no network.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  createPlaygroundFrameSeam,
  playgroundAvailabilityView,
  type PlaygroundPackRecord,
} from './playground-serving.ts';
import { GROUP_A_PLAYGROUND_RUNTIMES } from './playground-runtime.ts';
import { createPlayground } from './playgrounds.ts';

const TEXT_ALT = 'Authored text alternative: predict what the Python filter prints, then modify the filter value.';

function sha256(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex');
}

const PAGE = new TextEncoder().encode('<!doctype html><html lang="en"><body>fixture page</body></html>\n');
const RUNTIME_JS = new TextEncoder().encode('console.log("fixture runtime");\n');

function recordFor(runtime: string, over: Partial<PlaygroundPackRecord> = {}): PlaygroundPackRecord {
  return {
    runtime,
    profileNeedsRuntime: true,
    lockRecord: { sha256: sha256(PAGE) },
    textAlternative: TEXT_ALT,
    assets: { 'index.html': PAGE, 'runtime.js': RUNTIME_JS },
    ...over,
  };
}

function seamFor(
  records: Record<string, PlaygroundPackRecord>,
  over: { licenceGatePassed?: boolean; frameSupported?: boolean; packInstalled?: boolean; online?: boolean } = {},
) {
  const fetchCalls: string[] = [];
  const seam = createPlaygroundFrameSeam({
    packs: records,
    licenceGatePassed: over.licenceGatePassed ?? true,
    frameSupported: over.frameSupported ?? true,
    packInstalled: over.packInstalled ?? true,
    online: over.online ?? true,
    fetchPackBytes: async (runtime) => {
      fetchCalls.push(runtime);
      const record = records[runtime];
      return record?.assets['index.html'] ?? new Uint8Array(0);
    },
  });
  return { seam, fetchCalls };
}

test('Group A packs serve verified bytes by asset (pyodide/blockly/jupyterlite)', async () => {
  for (const runtime of GROUP_A_PLAYGROUND_RUNTIMES) {
    const { seam, fetchCalls } = seamFor({ [runtime]: recordFor(runtime) });
    const page = await seam.serveFrame({ runtime, playgroundId: 'pg-1', asset: '' });
    assert.equal(page.status, 200, runtime);
    assert.equal(page.bytes.length, PAGE.length, runtime);
    assert.match(page.contentType, /text\/html/, runtime);
    const script = await seam.serveFrame({ runtime, playgroundId: 'pg-1', asset: 'runtime.js' });
    assert.equal(script.status, 200, runtime);
    assert.match(script.contentType, /javascript/, runtime);
    // Page + asset serves each verify the pack once, on need (once per
    // route hit) — fetched on need only, never on a clean install.
    assert.deepEqual(fetchCalls, [runtime, runtime], `${runtime}: pack verified once per serve on need`);
  }
});

test('no-fetch-on-clean-install: a profile that needs nothing fetches nothing', async () => {
  const { seam, fetchCalls } = seamFor({ pyodide: recordFor('pyodide', { profileNeedsRuntime: false }) });
  const res = await seam.serveFrame({ runtime: 'pyodide', playgroundId: 'pg-1', asset: '' });
  assert.equal(res.status, 409);
  assert.equal(res.reason, 'not-needed');
  assert.deepEqual(fetchCalls, [], 'clean Essential install fetches nothing');
});

test('digest-mismatch bytes are refused before serving, naming the runtime', async () => {
  const tampered = new Uint8Array(PAGE);
  tampered[0] = 0x58; // 'X' — lock record no longer matches
  const { seam } = seamFor({ pyodide: recordFor('pyodide', { assets: { 'index.html': tampered, 'runtime.js': RUNTIME_JS } }) });
  const res = await seam.serveFrame({ runtime: 'pyodide', playgroundId: 'pg-1', asset: '' });
  assert.equal(res.status, 409);
  assert.equal(res.reason, 'digest-mismatch');
  assert.equal(res.missingRuntime, 'pyodide');
  assert.equal(res.textAlternative, TEXT_ALT);
});

test('Group B/C/D references are refused by name, nothing fetched', async () => {
  const { seam, fetchCalls } = seamFor({});
  for (const [runtime, group] of [['godot', 'B'], ['qemu', 'B'], ['juice-shop', 'C'], ['sandpack', 'D'], ['wokwi', 'D']] as const) {
    const res = await seam.serveFrame({ runtime, playgroundId: 'pg-1', asset: '' });
    assert.equal(res.status, 409, runtime);
    assert.equal(res.reason, 'refused-group', runtime);
    assert.equal(res.group, group, runtime);
    assert.match(res.detail, new RegExp(`Group ${group}`), runtime);
  }
  assert.deepEqual(fetchCalls, []);
});

test('CDN source references are refused before any fetch (self-hosted bytes only)', async () => {
  const { seam, fetchCalls } = seamFor({
    pyodide: recordFor('pyodide', { sourceUrl: 'https://cdn.jsdelivr.net/pyodide/v0.26/pyodide.js' }),
  });
  const res = await seam.serveFrame({ runtime: 'pyodide', playgroundId: 'pg-1', asset: '' });
  assert.equal(res.status, 409);
  assert.equal(res.reason, 'cdn-source-refused');
  assert.deepEqual(fetchCalls, []);
});

test('unknown asset inside a ready pack routes to the text alternative (pack-absent)', async () => {
  const { seam } = seamFor({ blockly: recordFor('blockly') });
  const res = await seam.serveFrame({ runtime: 'blockly', playgroundId: 'pg-1', asset: 'nope.js' });
  assert.equal(res.status, 409);
  assert.equal(res.reason, 'pack-absent');
  assert.equal(res.missingRuntime, 'blockly');
  assert.equal(res.textAlternative, TEXT_ALT);
});

test('absent pack record while offline routes to text alternative, no implicit download (AC-15)', async () => {
  const { seam, fetchCalls } = seamFor(
    { pyodide: recordFor('pyodide', { packInstalled: false }) },
    { packInstalled: false, online: false },
  );
  const res = await seam.serveFrame({ runtime: 'pyodide', playgroundId: 'pg-1', asset: '' });
  assert.equal(res.status, 409);
  assert.equal(res.reason, 'pack-absent');
  assert.equal(res.missingRuntime, 'pyodide');
  assert.deepEqual(fetchCalls, [], 'no download attempted offline');
  const view = playgroundAvailabilityView(res);
  assert.equal(view.kind, 'text-alternative');
  assert.equal(view.missingRuntime, 'pyodide');
  assert.equal(view.canSubmitPredictionAndModification, true);
});

test('frame-unsupported routes to the text alternative naming the missing runtime', async () => {
  const { seam, fetchCalls } = seamFor({ pyodide: recordFor('pyodide') }, { frameSupported: false });
  const res = await seam.serveFrame({ runtime: 'pyodide', playgroundId: 'pg-1', asset: '' });
  assert.equal(res.status, 409);
  assert.equal(res.reason, 'frame-unsupported');
  assert.deepEqual(fetchCalls, []);
});

test('fetch failure routes to the text alternative naming the missing runtime', async () => {
  const seam = createPlaygroundFrameSeam({
    packs: { pyodide: recordFor('pyodide') },
    licenceGatePassed: true,
    frameSupported: true,
    packInstalled: true,
    online: true,
    fetchPackBytes: async () => { throw new Error('local pack read failed'); },
  });
  const res = await seam.serveFrame({ runtime: 'pyodide', playgroundId: 'pg-1', asset: '' });
  assert.equal(res.status, 409);
  assert.equal(res.reason, 'fetch-failed');
  assert.equal(res.missingRuntime, 'pyodide');
});

test('availability view names the missing runtime for the Web/TUI surfaces and falls back text-only', async () => {
  const { seam } = seamFor({ pyodide: recordFor('pyodide') }, { frameSupported: false });
  const res = await seam.serveFrame({ runtime: 'pyodide', playgroundId: 'pg-1', asset: '' });
  const view = playgroundAvailabilityView(res);
  assert.equal(view.kind, 'text-alternative');
  assert.equal(view.missingRuntime, 'pyodide');
  assert.match(view.fallbackLabel, /"pyodide" unavailable/);
  assert.match(view.fallbackLabel, /deterministic text alternative/);
  assert.equal(view.textAlternative, TEXT_ALT);

  // Ready bytes project to the frame surface (src route, never srcdoc).
  const { seam: ok } = seamFor({ blockly: recordFor('blockly') });
  const ready = await ok.serveFrame({ runtime: 'blockly', playgroundId: 'pg-2', asset: '' });
  const readyView = playgroundAvailabilityView(ready, 'pg-2');
  assert.equal(readyView.kind, 'frame');
  assert.equal(readyView.src, '/playground-frame/blockly/pg-2');
  assert.equal(readyView.sandbox, 'allow-scripts');
  assert.doesNotMatch(readyView.sandbox, /allow-same-origin/);

  // Proven-installed deterministic playground stays completable offline:
  // prediction/modification against the authored simulation records
  // evidence with no runtime, no network (AC-15).
  const root = mkdtempSync(join(tmpdir(), 'devweft-playground-offline-'));
  try {
    const sim = {
      playgroundId: 'python-filter-1',
      domainProfile: 'python-filter',
      seed: 7,
      initialState: { filterValue: 2 },
      initialTextEquivalent: 'The filter value is 2.',
      steps: [{
        id: 'apply',
        textEquivalent: 'Filtering with value 2 keeps two items.',
        patch: { filterValue: 3 },
      }],
    };
    const created = createPlayground(
      { sessionId: 'pg-offline-1', simulation: sim },
      { playgroundRoot: join(root, 'copies') },
    );
    assert.equal(created.status, 'ready');
    if (created.status === 'ready') {
      const predicted = created.session.predict({ prediction: 'two items' });
      assert.equal(predicted.status, 'ok');
      const modified = created.session.modify({ patch: { filterValue: 3 } });
      assert.equal(modified.status, 'ok');
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
