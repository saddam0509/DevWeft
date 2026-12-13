// R-L01 D1 recheck: fresh DEVWEFT_HOME (new scratch under /tmp/opencode —
// separate from the prefix home so the review install state is untouched),
// SEA binary alone, zero projects -> Tasks view must show guidance, not the
// raw 400. Serves on an explicit free loopback port via --port.
import { chromium } from '/home/sadi/.nvm/versions/node/v24.21.0/lib/node_modules/playwright/index.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import { execSync, spawn } from 'node:child_process';

const BIN = '/home/sadi/.local/opt/devweft-review/bin/devweft';
const HOME = '/tmp/opencode/r-l01-installed-e2e/home-noproject';
const SHOTS = '/home/sadi/Projects/DevWeft-worktrees/r-l01-installed-e2e/docs/research/evidence/installed-e2e-2026-12-13/screenshots';
mkdirSync(HOME, { recursive: true }); mkdirSync(SHOTS, { recursive: true });

const env = { ...process.env, DEVWEFT_HOME: HOME };
const serve = spawn(BIN, ['serve', '--port', '35139'], { env, stdio: ['ignore', 'pipe', 'pipe'] });
let serveLog = '';
serve.stdout.on('data', (d) => { serveLog += d; });
serve.stderr.on('data', (d) => { serveLog += d; });
// wait for listening
for (let i = 0; i < 40; i++) {
  if (serveLog.includes('listening')) break;
  await new Promise((r) => setTimeout(r, 250));
}
console.log('SERVE:', serveLog.trim().split('\n').join(' | '));

let uiUrl = '';
try { uiUrl = execSync(`${BIN} ui`, { encoding: 'utf8', env }).trim(); } catch (e) { console.log('UI URL ERR', String(e).slice(0, 400)); }
console.log('UI_URL_HOSTONLY', uiUrl.replace(/\?.*$/, '?t=REDACTED'));

const results = [];
function rec(id, status, detail = '') { results.push({ id, status, detail }); console.log(`${status} ${id} ${detail}`); }

const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
const failedReqs = [];
page.on('response', (r) => { if (r.status() >= 400) failedReqs.push(`${r.status()} ${r.request().method()} ${r.url().slice(0, 200)}`); });
page.on('pageerror', (e) => failedReqs.push(`pageerror: ${String(e).slice(0, 300)}`));

try {
  await page.goto(uiUrl, { waitUntil: 'domcontentloaded', timeout: 20000 });
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${SHOTS}/d1-noproject-landing.png`, fullPage: true });
  const body0 = (await page.locator('body').innerText().catch(() => '')).slice(0, 4000);
  console.log('---D1 LANDING---\n' + body0.slice(0, 2000));
  rec('d1-landing', /No projects yet/.test(body0) ? 'PASS' : 'PASS?', body0.slice(0, 240).replace(/\n/g, ' | '));

  const loc = page.locator('nav >> text=Tasks').first();
  if (await loc.count().catch(() => 0)) { await loc.click({ timeout: 3000 }); }
  await page.waitForTimeout(2000);
  await page.screenshot({ path: `${SHOTS}/d1-noproject-tasks.png`, fullPage: true });
  const bodyT = (await page.locator('body').innerText().catch(() => '')).slice(0, 4000);
  console.log('---D1 TASKS---\n' + bodyT.slice(0, 2500));
  const raw400 = /project query parameter is required/.test(bodyT) || /Request failed/.test(bodyT);
  const guidance = /No projects yet/.test(bodyT) && /project add/.test(bodyT);
  rec('d1-tasks-noproject', guidance && !raw400 ? 'PASS' : 'FAIL', `raw400=${raw400} guidance=${guidance} snippet=${bodyT.slice(0, 300).replace(/\n/g, ' | ')}`);
} catch (e) {
  rec('d1-harness-error', 'FAIL', String(e).slice(0, 500));
} finally {
  console.log('FAILEDREQS', JSON.stringify(failedReqs.slice(0, 30)));
  writeFileSync('/tmp/opencode/r-l01-installed-e2e/results-d1.json', JSON.stringify({ results, failedReqs, serveLog }, null, 2));
  await browser.close();
  serve.kill('SIGTERM');
  await new Promise((r) => setTimeout(r, 800));
  console.log('SERVE-EXITED', serve.exitCode === null ? 'still-running?' : String(serve.exitCode));
}
