// IMPL-BROWSER-FF-WK disposable evidence harness (no product code changes).
//
// Drives the REAL DevWeft Playwright adapter (createPlaywrightEngine ->
// createBrowserManager -> runCheck) — the same code path the Chromium
// real-run used (browser-real-run-2026-12-13) — but with the Playwright
// `firefox` and `webkit` browser types bound into the adapter's driver
// slot. The product adapter is Chromium-only today (design D2: never
// crossBrowser; packages/devweft/src/browser/playwright/driver.ts exposes
// only `chromium.launch`), so this harness is the honest way to exercise
// the adapter's paths against the other two engines without touching
// product code: the exact same adapter logic (context.route allowlist,
// per-task contexts, screenshot evidence sink) runs over a Firefox and a
// WebKit browser. Engine metadata (id/capabilities) still reads Chromium;
// that limitation is recorded in REPORT.md, not hidden.
//
// Targets per engine: (A) loopback fixture visual check with screenshot,
// (B) engine-level allowlist abort probe (fixture page fetches the
// undeclared origin; it must receive zero requests), (C) capability
// routing through the manager, (D) per-task cookie isolation, (E) one
// approved public origin (https://example.com/, explicit approval) plus
// the unapproved-production contrast. Evidence sink: sha256 + PNG files
// under the dir passed as argv[2]. No secrets, no Lightpanda.
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  createBrowserManager,
  createBrowserRegistry,
  createPlaywrightEngine,
  PLAYWRIGHT_ENGINE_ID,
  PLAYWRIGHT_VERSION,
} from '../../../../packages/devweft/src/browser/index.ts';
import { makeFakeEngine } from '../../../../packages/devweft/src/browser/fake.ts';

const here = path.dirname(fileURLToPath(import.meta.url));
const evidenceDir = process.argv[2] ?? here;
const sha256 = (b: Buffer) => createHash('sha256').update(b).digest('hex');

interface Shot { taskId: string; attempt: number; bytes: number; sha256: string; file: string }
const shots: Shot[] = [];
const makeSink = () => ({
  recordScreenshot(taskId: string, attempt: number, png: Buffer) {
    const hash = sha256(png);
    const file = path.join(evidenceDir, `screenshot-${taskId}-attempt${attempt}.png`);
    writeFileSync(file, png);
    shots.push({ taskId, attempt, bytes: png.length, sha256: hash, file: path.basename(file) });
    return { sha256: hash };
  },
});

const listen = (handler: (req: import('node:http').IncomingMessage, res: import('node:http').ServerResponse) => void) =>
  new Promise<{ server: import('node:http').Server; origin: string }>((resolve) => {
    const server = createServer(handler);
    server.listen(0, '127.0.0.1', () => {
      const port = (server.address() as AddressInfo).port;
      resolve({ server, origin: `http://127.0.0.1:${port}` });
    });
  });

// --- fixture servers (same shapes as the Chromium real-run) -------------------
let prodOrigin = ''; // undeclared origin; fixture script reads it at serve time
let fixtureHits = 0;
const fixture = await listen((_req, res) => {
  fixtureHits++;
  res.writeHead(200, { 'content-type': 'text/html' });
  res.end(
    '<!doctype html><html><head><title>ffwk fixture</title></head>' +
      '<body style="margin:0;background:rgb(0,0,255)">' +
      '<h1 id="out">idle</h1>' +
      '<button id="b" onclick="document.getElementById(\'out\').textContent=\'clicked \' + (1+2)">go</button>' +
      // Engine-allowlist probe: every load POSTs to the UNDECLARED origin.
      // The adapter's context.route must abort it, so prodHits stays 0.
      `<script>fetch("${prodOrigin}/collect",{method:"POST",body:"probe"}).catch(()=>{})</script>` +
      '</body></html>',
  );
});
let prodHits = 0;
const prod = await listen((_req, res) => { prodHits++; res.end('PROD'); });
prodOrigin = prod.origin;

const results: Array<{ engine: string; name: string; ok: boolean; detail: string }> = [];
const check = (engine: string, name: string, ok: boolean, detail = '') => {
  results.push({ engine, name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  [${engine}] ${name}${detail ? `  (${detail})` : ''}`);
};

// Real playwright package, loaded directly (evidence harness only).
const pw = (await import('playwright')) as unknown as Record<string, unknown>;

async function runEngine(engineName: 'firefox' | 'webkit'): Promise<{ version: string }> {
  const E = engineName;
  const browserType = pw[E] as { launch(o: object): Promise<{ version(): string; close(): Promise<void> }> };
  // Raw launch smoke (independent of the adapter) — recorded either way.
  const raw = await browserType.launch({ headless: true }).catch((e) => { throw e; });
  const version = raw.version();
  check(E, 'raw browser launch (headless)', true, `version=${version}`);
  await raw.close().catch(() => {});

  const sink = makeSink();
  // DISCLOSED SHIM: the product adapter's PwModule slot is `chromium`.
  // Binding firefox/webkit there runs the identical adapter logic over
  // the other engines. The engine still self-reports id
  // 'playwright-chromium' — an honest, documented limitation (see REPORT).
  const shim = { chromium: browserType } as never;
  const engine = createPlaywrightEngine(shim, {
    headless: true,
    attempt: 1,
    evidence: sink,
    isAllowedOrigin: (origin) => origin === fixture.origin || origin === 'https://example.com',
  });
  const light = makeFakeEngine({
    id: 'light-fixture',
    capabilities: new Set(['dom', 'js', 'forms', 'routing', 'cookies']),
    costClass: 'light',
    fidelity: 'light',
    binding: '127.0.0.1',
  });
  const manager = createBrowserManager({ registry: createBrowserRegistry([light, engine]) });

  // A: routing — visual needs the full engine; dom prefers the light fake.
  const selVisual = manager.select({ taskId: `sel-v-${E}`, kind: 'visual', needs: new Set(['screenshot']) });
  check(E, 'visual/screenshot routes to full adapter engine', selVisual?.id === PLAYWRIGHT_ENGINE_ID, selVisual?.id ?? 'null');
  const selDom = manager.select({ taskId: `sel-d-${E}`, kind: 'dom', needs: new Set(['dom']) });
  check(E, 'dom task routes to cheapest qualifying (light fake)', selDom?.id === 'light-fixture', selDom?.id ?? 'null');

  // B: loopback visual check through the adapter (real page load + screenshot).
  const before = prodHits;
  const outcomeB = await manager.runCheck({
    task: {
      taskId: `${E}-loopback-visual`,
      kind: 'visual',
      needs: new Set(['screenshot']),
      origins: [{ origin: fixture.origin, production: false, approval: null }],
    },
    check: `browser.check/visual-loopback-${E}`,
  });
  check(E, 'loopback visual check passed via adapter', outcomeB.status === 'passed' && outcomeB.engineId === PLAYWRIGHT_ENGINE_ID, JSON.stringify(outcomeB));
  const shotB = shots.find((s) => s.taskId === `${E}-loopback-visual`);
  check(E, 'loopback screenshot recorded with sha256 (real PNG)', !!shotB && shotB.bytes > 1000, shotB ? `${shotB.file} ${shotB.bytes} bytes sha256=${shotB.sha256}` : 'no shot');

  // C: engine-level allowlist abort — measured per engine (deltas).
  check(E, 'engine route aborted in-page fetch to undeclared origin (prodHits delta 0)', prodHits === before, `prodHits=${prodHits} (before=${before})`);

  // D: approved public origin through the adapter (same pattern as real-run).
  const outcomeD = await manager.runCheck({
    task: {
      taskId: `${E}-public-example`,
      kind: 'visual',
      needs: new Set(['screenshot']),
      origins: [{ origin: 'https://example.com', production: true, approval: 'explicit' }],
    },
    check: `browser.check/visual-public-${E}`,
  });
  check(E, 'public https://example.com visual check passed via adapter (explicit approval)', outcomeD.status === 'passed' && outcomeD.engineId === PLAYWRIGHT_ENGINE_ID, JSON.stringify(outcomeD));
  const shotD = shots.find((s) => s.taskId === `${E}-public-example`);
  check(E, 'public-site screenshot recorded with sha256', !!shotD && shotD.bytes > 1000, shotD ? `${shotD.file} ${shotD.bytes} bytes sha256=${shotD.sha256}` : 'no shot');

  // Unapproved production contrast: nothing preloaded.
  const probe = manager.acquire({
    taskId: `${E}-public-noapproval-probe`,
    kind: 'visual',
    needs: new Set(['screenshot']),
    origins: [{ origin: 'https://example.com', production: true, approval: null }],
  });
  const navNo = probe.context.navigationUrl();
  manager.release(`${E}-public-noapproval-probe`);
  check(E, 'unapproved production origin preloads no navigation', navNo === null, `navUrl='${navNo}'`);

  // E: per-task cookie isolation through the manager + adapter context.
  const isoA = manager.acquire({
    taskId: `${E}-iso-A`,
    kind: 'visual',
    needs: new Set(['screenshot']),
    origins: [{ origin: fixture.origin, production: false, approval: null }],
  });
  isoA.context.setCookie(fixture.origin, 'session=secret-A');
  const isoAval = isoA.context.getCookies(fixture.origin);
  manager.release(`${E}-iso-A`);
  const isoB = manager.acquire({
    taskId: `${E}-iso-B`,
    kind: 'visual',
    needs: new Set(['screenshot']),
    origins: [{ origin: fixture.origin, production: false, approval: null }],
  });
  const isoBval = isoB.context.getCookies(fixture.origin);
  manager.release(`${E}-iso-B`);
  check(E, 'per-task cookie isolation through adapter', isoAval === 'session=secret-A' && isoBval === '', `A='${isoAval}' B='${isoBval}'`);

  await engine.close().catch(() => {});
  return { version };
}

const versions: Record<string, string> = {};
for (const name of ['firefox', 'webkit'] as const) {
  try {
    versions[name] = (await runEngine(name)).version;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    check(name, 'engine run completed', false, msg.slice(0, 300));
    console.log(`FAIL  [${name}] engine run threw: ${msg.split('\n').slice(0, 6).join(' | ')}`);
  }
}

fixture.server.close();
prod.server.close();

const summary = {
  task: 'IMPL-BROWSER-FF-WK',
  date: '2026-12-13',
  playwrightVersion: PLAYWRIGHT_VERSION,
  adapterNote:
    'Product adapter is Chromium-only (driver.ts exposes chromium.launch; design D2 never crossBrowser). ' +
    'This harness binds pw.firefox/pw.webkit into the adapter driver slot (disclosed shim); engine metadata still reads playwright-chromium.',
  fixtureOrigin: fixture.origin,
  undeclaredOrigin: prod.origin,
  prodHits,
  fixtureHits,
  browserVersions: versions,
  shots: shots.map((s) => ({ taskId: s.taskId, attempt: s.attempt, bytes: s.bytes, sha256: s.sha256, file: s.file })),
  checks: results,
  passed: results.filter((r) => r.ok).length,
  total: results.length,
};
writeFileSync(path.join(evidenceDir, 'run-summary.json'), JSON.stringify(summary, null, 2) + '\n');
console.log(`\n${summary.passed}/${summary.total} checks passed; prodHits=${prodHits}; shots=${shots.length}`);
process.exit(summary.passed === summary.total ? 0 : 1);
