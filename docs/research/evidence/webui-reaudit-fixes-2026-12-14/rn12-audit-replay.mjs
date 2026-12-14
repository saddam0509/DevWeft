// R-N12: replay audit.mjs's exact index-click mechanism at 390 with
// FULL urls logged (audit.mjs slices the url to /v1/projects…120
// chars, hiding the query). Mirrors audit.mjs nthVisible/clickByIndex.
import { chromium } from 'playwright';
import { spawn, execFileSync } from 'node:child_process';
import { mkdtempSync, cpSync, existsSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const REPO = process.cwd();
const BIN = join(REPO, 'dist/devweft');
const HOME_SRC = join(process.env.HOME ?? '', '.local/opt/devweft-review/devweft-home-real2');
const scratch = mkdtempSync(join(tmpdir(), 'dw-rn12r-'));
const home = join(scratch, 'home');
mkdirSync(home, { recursive: true });
if (existsSync(HOME_SRC)) cpSync(HOME_SRC, home, { recursive: true });
const srv = spawn(BIN, ['serve'], { cwd: REPO, env: { ...process.env, DEVWEFT_HOME: home }, stdio: ['ignore', 'pipe', 'pipe'] });
let base = '';
await new Promise((resolve, reject) => {
  const t = setTimeout(() => reject(new Error('serve start timeout')), 60000);
  srv.stdout.on('data', (d) => { const m = String(d).match(/http:\/\/127\.0\.0\.1:\d+/); if (m) { base = m[0]; clearTimeout(t); resolve(); } });
  srv.stderr.on('data', () => {});
  srv.on('exit', (c) => reject(new Error(`serve exited ${c}`)));
});
const uiUrl = execFileSync(BIN, ['ui'], { cwd: REPO, env: { ...process.env, DEVWEFT_HOME: home }, encoding: 'utf8' }).trim().split(/\s+/).filter(Boolean).pop();
console.log('serve base:', base, 'pid', srv.pid);

const INTERACTIVE_SEL = 'button, a[href], input, select, textarea, summary, [role="button"], [role="checkbox"], [role="switch"], [role="menuitem"], [role="tab"]';
const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
page.setDefaultTimeout(6000);
const log = { net: [], urls: [] };
page.on('response', (r) => { if (r.status() >= 400) { log.net.push({ status: r.status(), url: r.url() }); } });
page.on('request', (rq) => { const u = rq.url(); if (u.includes('/v1/')) log.urls.push(`${rq.method()} ${u.replace(base, '')}`); });

async function nthVisible(idx) {
  const count = await page.evaluate(({ sel }) => {
    let n = 0;
    document.querySelectorAll(sel).forEach((el) => {
      const r = el.getBoundingClientRect(); const cs = getComputedStyle(el);
      if (r.width > 0 && r.height > 0 && cs.display !== 'none' && cs.visibility !== 'hidden') n++;
    });
    return n;
  }, { sel: INTERACTIVE_SEL });
  if (idx >= count) return false;
  const loc = page.locator(INTERACTIVE_SEL);
  const visIdx = await page.evaluate(({ sel, want }) => {
    const els = [...document.querySelectorAll(sel)];
    let rank = -1;
    for (let i = 0; i < els.length; i++) {
      const el = els[i]; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el);
      if (r.width > 0 && r.height > 0 && cs.display !== 'none' && cs.visibility !== 'hidden') {
        rank++; if (rank === want) return i;
      }
    }
    return -1;
  }, { sel: INTERACTIVE_SEL, want: idx });
  if (visIdx < 0) return false;
  try { await loc.nth(visIdx).click({ timeout: 3500 }); return true; } catch { return false; }
}

async function snapshotNames() {
  return page.evaluate(({ sel }) => {
    const els = [...document.querySelectorAll(sel)];
    const out = [];
    els.forEach((el) => {
      const r = el.getBoundingClientRect(); const cs = getComputedStyle(el);
      if (r.width > 0 && r.height > 0 && cs.display !== 'none' && cs.visibility !== 'hidden') {
        out.push((el.getAttribute('aria-label') || el.innerText || el.value || el.tagName || '').trim().replace(/\s+/g, ' ').slice(0, 60));
      }
    });
    return out;
  }, { sel: INTERACTIVE_SEL });
}

async function closeOverlays() {
  await page.evaluate(() => {
    document.querySelectorAll('.sheet-overlay, [data-overlay], [class*="overlay"]').forEach((e) => { try { e.dispatchEvent(new MouseEvent('click', { bubbles: true })); } catch {} });
  }).catch(() => {});
}
async function dismissDialog() {
  for (const label of ['Cancel', 'Close', 'Back', 'Dismiss']) {
    const loc = page.getByRole('button', { name: label, exact: false }).first();
    if ((await loc.count().catch(() => 0)) && (await loc.isVisible().catch(() => false))) {
      try { await loc.click({ timeout: 2000 }); return label; } catch {}
    }
  }
  try { await page.keyboard.press('Escape'); } catch {}
  await page.waitForTimeout(250);
  return 'escape';
}

async function sweep(label) {
  const names = await snapshotNames();
  console.log(`\n=== sweep ${label}: ${names.length} interactives ===`);
  const netB = log.net.length;
  for (let i = 0; i < names.length; i++) {
    const ok = await nthVisible(i);
    await page.waitForTimeout(700);
    if (!ok) { console.log(` [${i}] click-failed "${names[i]}"`); continue; }
    const fresh = log.net.slice(netB);
    // net grows monotonically; report only new entries once
    if (fresh.length) { for (const n of fresh) console.log(` [${i}] "${names[i]}" -> ${n.status} ${n.url}`); }
    await dismissDialog();
    await closeOverlays();
    await page.waitForTimeout(150);
  }
  console.log(`--- ${label} done, bad=${log.net.length - netB}`);
}

await page.goto(uiUrl, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2200);
await sweep('Overview [390]');

// Users sweep: navigate via nav buttons like audit's navTo.
async function navTo(area) {
  const btn = page.locator('nav').getByRole('button', { name: area, exact: true }).first();
  if (!(await btn.count().catch(() => 0))) return false;
  try { await btn.click({ timeout: 6000 }); } catch { return false; }
  await page.waitForTimeout(1300);
  return true;
}
async function tabTo(tab) {
  const t = page.getByRole('tab', { name: tab, exact: true }).first();
  if (!(await t.count().catch(() => 0))) return false;
  try { await t.click({ timeout: 5000 }); } catch { return false; }
  await page.waitForTimeout(1100);
  return true;
}

const AREAS = [
  ['Tasks & reviews', ['Tasks', 'Reviews', 'Approvals']],
  ['Agents', ['Workers', 'Architect', 'Incidents']],
  ['Providers', ['Connections', 'Accounts', 'Models']],
  ['Knowledge', ['Search', 'Skills', 'Plugins', 'Recipes']],
  ['Settings', ['Setup', 'Security', 'Device', 'Local models']],
];
for (const [area, tabs] of AREAS) {
  if (!(await navTo(area))) { console.log(`missing area ${area}`); continue; }
  await sweep(`${area} › ${tabs[0]} [390]`);
  for (const tab of tabs.slice(1)) {
    if (!(await tabTo(tab))) { console.log(`tab not reachable ${area} › ${tab}`); continue; }
    await sweep(`${area} › ${tab} [390]`);
  }
}
if (await navTo('Activity')) await sweep('Activity [390]');
if (await navTo('Projects')) await sweep('Projects [390]');

console.log('\n=== all HTTP>=400 ===');
for (const n of log.net) console.log(` ${n.status} ${n.url}`);
console.log(`(total ${log.net.length})`);
console.log('\n=== /v1/ requests seen (first 40 unique) ===');
for (const u of [...new Set(log.urls)].slice(0, 40)) console.log(' ', u);

await browser.close();
srv.kill('SIGTERM');
console.log('server stopped pid', srv.pid);
