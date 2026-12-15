// design-companions task 4.1 screenshot capture (R-P01j).
// Run: node capture.mjs   (env: CAP_HOME — scratch DEVWEFT_HOME; CAP_OUT — output dir)
// Reads the bootstrap URL from <home>/data/ui-url.txt at runtime; the
// token never leaves this process (all logs strip query strings).
// Serves the production build via `devweft serve` (loopback only) and
// photographs the Knowledge section in dark + light at 1440 and 390.
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const HOME = process.env.CAP_HOME ?? '/tmp/opencode/r-p01j-home';
const OUT = process.env.CAP_OUT ?? new URL('.', import.meta.url).pathname;
const uiUrl = readFileSync(join(HOME, 'data', 'ui-url.txt'), 'utf8').trim();
const strip = (s) => String(s).replace(/\?.*$/, '?REDACTED').replaceAll(HOME, '<home>');
mkdirSync(OUT, { recursive: true });

const results = [];
const rec = (id, status, detail = '') => { results.push({ id, status, detail: strip(detail).slice(0, 400) }); console.log(`${status} ${id} ${strip(detail).slice(0, 200)}`); };

const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
const consoleMsgs = []; const pageErrors = []; const failedReqs = [];
let page;
try {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  page = await ctx.newPage();
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) consoleMsgs.push(`${m.type()}: ${strip(m.text()).slice(0, 200)}`); });
  page.on('pageerror', (e) => pageErrors.push(strip(String(e)).slice(0, 300)));
  page.on('response', (r) => { if (r.status() >= 400) failedReqs.push(`${r.status()} ${strip(`${r.request().method()} ${r.url()}`).slice(0, 200)}`); });

  const shot = async (name) => { await page.screenshot({ path: join(OUT, `${name}.png`), fullPage: true }).catch(() => {}); };

  // Dark is the default theme (brand dark-first); set it explicitly so
  // the capture is deterministic regardless of stored state.
  await page.goto(uiUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForTimeout(1500);
  await page.evaluate(() => { localStorage.setItem('devweft-theme', 'dark'); document.documentElement.dataset.theme = 'dark'; });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2500);

  // Navigate to Knowledge via the sidebar (or palette fallback).
  const goKnowledge = async () => {
    const nav = page.locator('button:has-text("Knowledge"), a:has-text("Knowledge")').first();
    if (await nav.count()) { await nav.click(); await page.waitForTimeout(1500); return true; }
    return false;
  };
  rec('nav-knowledge-dark', (await goKnowledge()) ? 'PASS' : 'FAIL', 'sidebar Knowledge click');

  const dc = page.locator('.dc-panel');
  await dc.first().waitFor({ state: 'visible', timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(1500);
  const txt = await page.locator('.dc-panel').innerText().catch(() => '');
  rec('dc-panel-dark-1440', /Design companions/.test(txt) ? 'PASS' : 'FAIL', txt.slice(0, 200).replace(/\n/g, ' | '));
  rec('dc-refusal-visible', /refused before any request is sent/.test(txt) ? 'PASS' : 'FAIL', 'QA-07 refusal text');
  rec('dc-manual-visible', /Import exported design files/.test(txt) && /Mermaid/.test(txt) ? 'PASS' : 'FAIL', 'QA-06 manual route + Mermaid');
  await page.locator('.dc-panel').screenshot({ path: join(OUT, 'companions-dark-1440.png') }).catch(() => {});
  await shot('knowledge-dark-1440');

  // Light theme at 1440.
  await page.evaluate(() => { localStorage.setItem('devweft-theme', 'light'); document.documentElement.dataset.theme = 'light'; });
  await page.waitForTimeout(800);
  await page.locator('.dc-panel').screenshot({ path: join(OUT, 'companions-light-1440.png') }).catch(() => {});
  rec('dc-light-1440', /Design companions/.test(await page.locator('.dc-panel').innerText().catch(() => '')) ? 'PASS' : 'FAIL', 'light theme panel');

  // 390px width (dark restored for consistency with the first capture).
  await page.evaluate(() => { localStorage.setItem('devweft-theme', 'dark'); document.documentElement.dataset.theme = 'dark'; });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(1200);
  await page.locator('.dc-panel').screenshot({ path: join(OUT, 'companions-dark-390.png') }).catch(() => {});
  await shot('knowledge-dark-390');
  rec('dc-390', /Design companions/.test(await page.locator('.dc-panel').innerText().catch(() => '')) ? 'PASS' : 'FAIL', '390px panel');

  writeFileSync(join(OUT, 'results.json'), JSON.stringify({ home: '<scratch home>', results, consoleMsgs: consoleMsgs.slice(0, 30), pageErrors: pageErrors.slice(0, 20), failedReqs: failedReqs.slice(0, 40) }, null, 2));
  await browser.close();
} catch (e) {
  rec('harness-error', 'FAIL', String(e).slice(0, 300));
  try { writeFileSync(join(OUT, 'results.json'), JSON.stringify({ results, consoleMsgs, pageErrors, failedReqs }, null, 2)); } catch { /* ignore */ }
  await browser.close().catch(() => {});
  process.exitCode = 1;
}
const failed = results.filter((r) => r.status === 'FAIL');
console.log(`CAPTURE summary: ${results.length - failed.length}/${results.length} pass; fails: ${failed.map((f) => f.id).join(', ') || 'none'}`);
