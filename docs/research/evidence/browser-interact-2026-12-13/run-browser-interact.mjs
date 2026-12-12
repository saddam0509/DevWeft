// IMPL-BROWSER-INTERACT evidence harness — Playwright click/form driving on the
// packaged SEA app at http://127.0.0.1:44851/ (pre-existing serve, scratch home
// /tmp/devweft-sea-reinstall-sadi/home). Read-mostly: fills fields and clicks
// CTAs; never submits a real task, never touches provider credentials, never
// writes config. Session obtained via documented `devweft ui` bootstrap.
import { chromium } from 'playwright';
import { execSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const BIN = '/tmp/devweft-sea-reinstall-sadi/bin/devweft';
const HOME = '/tmp/devweft-sea-reinstall-sadi/home';
const BASE = 'http://127.0.0.1:44851';
const OUT = 'docs/research/evidence/browser-interact-2026-12-13';
const SHOTS = `${OUT}/screenshots`;
mkdirSync(SHOTS, { recursive: true });

const uiUrl = execSync(`${BIN} ui`, { encoding: 'utf8', env: { ...process.env, DEVWEFT_HOME: HOME } }).trim();
console.log('bootstrap host:', uiUrl.replace(/\?.*$/, '?t=REDACTED'));

const checks = [];
function rec(id, status, detail = '') { checks.push({ id, status, detail }); console.log(`${status} ${id} ${detail}`.slice(0, 600)); }

const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const page = await ctx.newPage();
const failed = [];
const consoleErrs = [];
page.on('response', (r) => { if (r.status() >= 400) failed.push(`${r.status()} ${r.request().method()} ${r.url().replace(BASE, '')}`); });
page.on('pageerror', (e) => failed.push('PAGEERR ' + String(e).slice(0, 300)));
page.on('console', (m) => { if (m.type() === 'error') consoleErrs.push(m.text().slice(0, 300)); });

async function bodyText() { return (await page.locator('body').innerText().catch(() => '')).slice(0, 8000); }
async function shot(name) { await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true }).catch(() => {}); }
async function clickNav(label) {
  // Prefer a *visible* exact button (sidebar on desktop, bottom bar on mobile).
  const byRole = page.getByRole('button', { name: label, exact: true }).filter({ visible: true }).first();
  if ((await byRole.count().catch(() => 0)) > 0) { await byRole.click({ timeout: 5000 }).catch(() => {}); return true; }
  const loc = page.locator('button').filter({ hasText: new RegExp(`^${label}$`) }).filter({ visible: true }).first();
  if (await loc.count().catch(() => 0)) { await loc.click({ timeout: 5000 }).catch(() => {}); return true; }
  const t = page.locator(`text=${label}`).filter({ visible: true }).first();
  if (await t.count().catch(() => 0)) { await t.click({ timeout: 5000 }).catch(() => {}); return true; }
  return false;
}

try {
  // 0. Unauthenticated baseline (expected 401 without session)
  const unauth = await ctx.request.get(`${BASE}/`, { maxRedirects: 0 }).catch(() => null);
  rec('unauthenticated-baseline-401', unauth && unauth.status() === 401 ? 'PASS' : 'FAIL', `GET / without session -> ${unauth ? unauth.status() : 'no-response'}`);

  // 1. Bootstrap via one-time ui URL -> session cookie -> landing
  const boot = await page.goto(uiUrl, { waitUntil: 'domcontentloaded', timeout: 20000 });
  await page.waitForTimeout(2800);
  const title = await page.title();
  let landing = await bodyText();
  rec('bootstrap-landing', title === 'DevWeft' && landing.includes('Dashboard') ? 'PASS' : 'FAIL', `title=${title} url=${page.url().replace(/\?.*$/, '')}`);
  await shot('01-desktop-landing');

  // 2. Setup navigation + Rescan CTA click (re-runs loopback detection only)
  rec('nav-setup', (await clickNav('Setup')) ? 'PASS' : 'FAIL', '');
  await page.waitForTimeout(2200);
  let setupBody = await bodyText();
  rec('setup-rendered', setupBody.includes('Detect what is on this machine') && setupBody.includes('AGENTS DETECTED') ? 'PASS' : 'FAIL', `snippet=${setupBody.slice(setupBody.indexOf('Setup')).slice(0, 220).replace(/\n/g, ' | ')}`);
  await shot('02-desktop-setup');
  const stampBefore = (setupBody.match(/Scanned ([^\n]*)/)?.[1] || '').trim();
  const rescan = page.locator('button').filter({ hasText: /^Rescan$/ }).first();
  const rescanOk = (await rescan.count().catch(() => 0)) > 0;
  const reqBefore = failed.length;
  let sawRefresh = false;
  const onReq = (r) => { if (r.url().includes('/v1/setup/discovery/refresh')) sawRefresh = true; };
  page.on('request', onReq);
  if (rescanOk) { await rescan.click({ timeout: 5000 }).catch(() => {}); }
  // Bounded wait for the refreshed stamp to advance (loopback detection is fast).
  let stampAfter = stampBefore;
  for (let i = 0; i < 12; i++) {
    await page.waitForTimeout(700);
    const t = await bodyText();
    stampAfter = (t.match(/Scanned ([^\n]*)/)?.[1] || '').trim();
    if (stampAfter !== stampBefore) break;
  }
  page.off('request', onReq);
  setupBody = await bodyText();
  rec('setup-rescan-click', rescanOk && sawRefresh && setupBody.includes('AGENTS DETECTED') && stampAfter !== stampBefore ? 'PASS' : 'FAIL', `rescanFound=${rescanOk} refreshRequest=${sawRefresh} stampBefore=${stampBefore} stampAfter=${stampAfter} newFailures=${failed.length - reqBefore}`);
  await shot('03-desktop-setup-after-rescan');

  // 3. Tasks navigation + search-field fill (filter narrows to no-match, then clears)
  rec('nav-tasks', (await clickNav('Tasks')) ? 'PASS' : 'FAIL', '');
  await page.waitForTimeout(2200);
  let tasksBody = await bodyText();
  rec('tasks-rendered', tasksBody.includes('New task') && tasksBody.includes('t1') ? 'PASS' : 'FAIL', `snippet=${tasksBody.slice(0, 300).replace(/\n/g, ' | ')}`);
  await shot('04-desktop-tasks');
  const search = page.locator('input[placeholder*="Search id"]').first();
  const searchFound = (await search.count().catch(() => 0)) > 0;
  let filtered = '';
  if (searchFound) {
    await search.fill('zzz-no-such-task-88617a1f', { timeout: 5000 }).catch(() => {});
    await page.waitForTimeout(1200);
    filtered = await bodyText();
    await shot('05-desktop-tasks-search-nomatch');
    await search.fill('', { timeout: 5000 }).catch(() => {});
    await page.waitForTimeout(1200);
  }
  const restored = await bodyText();
  rec('tasks-search-fill', searchFound && !filtered.includes('t1 — Add a greeting') ? 'PASS' : 'FAIL', `found=${searchFound} nomatchHidesT1=${!filtered.includes('t1 — Add a greeting')}`);
  rec('tasks-search-clear-restores', restored.includes('t1 — Add a greeting') ? 'PASS' : 'FAIL', '');

  // 4. New task CTA click -> dialog fields -> fill -> cancel/close WITHOUT submitting
  const newTaskBtn = page.locator('button').filter({ hasText: /^New task$/ }).first();
  const newTaskFound = (await newTaskBtn.count().catch(() => 0)) > 0;
  if (newTaskFound) await newTaskBtn.click({ timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(1800);
  const dialogBody = await bodyText();
  const dialogInputs = await page.evaluate(() => [...document.querySelectorAll('input,textarea,select')].map((e) => ({
    tag: e.tagName, type: e.getAttribute('type'), placeholder: e.getAttribute('placeholder'),
    aria: e.getAttribute('aria-label'), value: (e.value || '').slice(0, 30),
  }))).catch(() => []);
  await shot('06-desktop-newtask-dialog');
  console.log('DIALOG INPUTS', JSON.stringify(dialogInputs));
  console.log('DIALOG BODY', dialogBody.slice(0, 1800).replace(/\n/g, ' | '));
  const objField = page.locator('textarea').first();
  let filledObjective = false;
  if ((await objField.count().catch(() => 0)) > 0) {
    await objField.fill('Browser-interact evidence probe (do not submit) 88617a1f', { timeout: 5000 }).catch(() => {});
    filledObjective = ((await objField.inputValue().catch(() => '')) || '').includes('88617a1f');
  }
  await page.waitForTimeout(600);
  await shot('07-desktop-newtask-dialog-filled');
  rec('newtask-dialog-open', newTaskFound && dialogBody.length > 50 ? 'PASS' : 'FAIL', `ctaFound=${newTaskFound} inputs=${dialogInputs.length}`);
  rec('newtask-objective-fill', filledObjective ? 'PASS' : 'FAIL', `filled=${filledObjective} (dialog NOT submitted)`);
  // Close without submitting: Escape, else Cancel/Close button if present
  await page.keyboard.press('Escape').catch(() => {});
  await page.waitForTimeout(800);
  let afterClose = await bodyText();
  if (!afterClose.includes('New task') || afterClose.length > dialogBody.length + 500) { /* dialog may still be open */ }
  const cancelBtn = page.locator('button').filter({ hasText: /^(Cancel|Close)$/ }).first();
  if ((await cancelBtn.count().catch(() => 0)) > 0) { await cancelBtn.click({ timeout: 4000 }).catch(() => {}); await page.waitForTimeout(1000); afterClose = await bodyText(); }
  rec('newtask-dialog-closed-nosubmit', afterClose.includes('t1 — Add a greeting') ? 'PASS' : 'FAIL', 'returned to task list; probe task never submitted');

  // 5. Settings navigation (click) + render assertions
  rec('nav-settings', (await clickNav('Settings')) ? 'PASS' : 'FAIL', '');
  await page.waitForTimeout(2200);
  const settingsBody = await bodyText();
  rec('settings-rendered', settingsBody.includes('DEVICE') && settingsBody.includes('DOCTOR') && settingsBody.includes('/tmp/devweft-sea-reinstall-sadi/home') ? 'PASS' : 'FAIL', `snippet=${settingsBody.slice(0, 320).replace(/\n/g, ' | ')}`);
  await shot('08-desktop-settings');

  // 6. Mobile viewport: navigate Tasks via visible bottom-bar click, screenshot
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(1000);
  // Mobile nav is a bottom bar; click the visible Tasks button there.
  const mobTasks = page.getByRole('button', { name: 'Tasks', exact: true }).filter({ visible: true }).first();
  const mobFound = (await mobTasks.count().catch(() => 0)) > 0;
  if (mobFound) await mobTasks.click({ timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(1800);
  const mobileBody = await bodyText();
  rec('mobile-tasks-rendered', mobFound && mobileBody.includes('New task') && mobileBody.includes('t1 — Add a greeting') ? 'PASS' : 'FAIL', `found=${mobFound} snippet=${mobileBody.slice(0, 320).replace(/\n/g, ' | ')}`);
  await shot('09-mobile-tasks');
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.waitForTimeout(800);
} catch (e) {
  rec('harness-error', 'FAIL', String(e).slice(0, 600));
} finally {
  const cookies = await ctx.cookies().catch(() => []);
  const hashes = {};
  try {
    const { readdirSync, readFileSync, statSync } = await import('node:fs');
    for (const f of readdirSync(SHOTS).sort()) {
      const p = `${SHOTS}/${f}`;
      hashes[f] = { bytes: statSync(p).size, sha256: createHash('sha256').update(readFileSync(p)).digest('hex') };
    }
  } catch {}
  const summary = {
    target: BASE, home: HOME, bin: BIN,
    date: new Date().toISOString(),
    checks, failedRequests: failed, consoleErrors: consoleErrs,
    cookiesPresent: cookies.map((c) => c.name),
    screenshots: hashes,
  };
  writeFileSync(`${OUT}/run-summary.json`, JSON.stringify(summary, null, 2));
  console.log('SUMMARY', JSON.stringify({ checks: checks.map((c) => `${c.status} ${c.id}`), failed, consoleErrs, shots: Object.keys(hashes) }, null, 2));
  await browser.close().catch(() => {});
}
