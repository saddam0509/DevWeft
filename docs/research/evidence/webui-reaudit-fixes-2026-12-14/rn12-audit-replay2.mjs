// R-N12: faithful replay of audit.mjs's 390-viewport sequence (nav
// buttons skipped, delayed responses keep accumulating) but with FULL
// request/response URLs captured, to identify the intermittent
// HTTP 400 that audit.mjs truncates to "/v1/projects".
import { chromium } from 'playwright';
import { spawn, execFileSync } from 'node:child_process';
import { mkdtempSync, cpSync, existsSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const REPO = process.cwd();
const BIN = join(REPO, 'dist/devweft');
const HOME_SRC = join(process.env.HOME ?? '', '.local/opt/devweft-review/devweft-home-real2');
const scratch = mkdtempSync(join(tmpdir(), 'dw-rn12r2-'));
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
const DESTRUCTIVE = ['delete', 'remove', 'revoke', 'destroy', 'wipe', 'erase', 'uninstall', 'discard', 'sign out', 'log out', 'disconnect', 'cancel task'];
const CONFIRMISH = ['approve', 'merge', 'apply', 'install', 'publish', 'confirm', 'run task', 'restart', 'stop', 'pause', 'hold task', 'retry task', 'request changes', 'release hold', 'archive', 'export', 'import', 'create', 'add key', 'save', 'accept', 'reject', 'push task', 'integrate', 'clear pause', 'sign in', 'refresh catalogue', 'create pairing'];
const isDest = (n) => DESTRUCTIVE.some((d) => n.toLowerCase().includes(d));
const isConf = (n) => CONFIRMISH.some((d) => n.toLowerCase().includes(d));
const NAV_NAMES = ['Overview', 'Projects', 'Tasks & reviews', 'Agents', 'Providers', 'Knowledge', 'Activity', 'Settings'];
const AREA_TABS = {
  'Tasks & reviews': ['Tasks', 'Approvals'],
  'Agents': ['Workers', 'Roles'],
  'Providers': ['Connections', 'Accounts', 'Models', 'Keys'],
  'Knowledge': ['Search', 'Skills', 'Plugins', 'Recipes'],
  'Settings': ['Setup', 'General', 'Security', 'Device', 'Local models', 'About'],
};

const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: 'dark', isMobile: true, hasTouch: true });
const page = await ctx.newPage();
page.setDefaultTimeout(6000);
page.setDefaultNavigationTimeout(30000);
const log = { net: [], req: [] };
page.on('request', (rq) => { const u = rq.url(); if (u.includes('/v1/')) log.req.push(`${rq.method()} ${u.replace(base, '')}`); });
page.on('response', async (r) => {
  if (r.status() < 400) return;
  let body = '';
  try { body = (await r.text()).slice(0, 160); } catch {}
  log.net.push({ status: r.status(), url: r.url(), body });
  console.log(`>>> HTTP ${r.status()} ${r.url().replace(base, '')} :: ${body}`);
});

async function closeOverlays() {
  for (let i = 0; i < 3; i++) {
    const has = await page.evaluate(() => !!document.querySelector('[class*="palette-overlay"], [class*="overlay"]')).catch(() => false);
    if (!has) return;
    try { await page.keyboard.press('Escape'); } catch {}
    await page.waitForTimeout(200);
  }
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
        out.push({
          tag: el.tagName.toLowerCase(),
          role: el.getAttribute('role') || (el.tagName.toLowerCase() === 'button' ? 'button' : el.tagName.toLowerCase() === 'a' ? 'link' : el.tagName.toLowerCase()),
          name: (el.getAttribute('aria-label') || el.getAttribute('title') || (el.innerText || el.value || el.textContent || '')).trim().replace(/\s+/g, ' ').slice(0, 80),
          disabled: el.disabled === true || el.getAttribute('aria-disabled') === 'true',
        });
      }
    });
    return out;
  }, { sel: INTERACTIVE_SEL });
}
async function clickByIndex(idx, displayName) {
  const before = await page.evaluate(() => ({ tag: document.activeElement?.tagName || '', txt: (document.activeElement?.getAttribute('aria-label') || '') })).catch(() => null);
  const netB = log.net.length;
  const ok = await nthVisible(idx);
  await page.waitForTimeout(700);
  void before;
  const fresh = log.net.slice(netB);
  for (const n of fresh) console.log(`  [click "${displayName}"] -> HTTP ${n.status} ${n.url.replace(base, '')}`);
}
async function auditView(label) {
  const snap = await snapshotNames();
  console.log(`\n=== ${label}: ${snap.length} interactives ===`);
  const targets = snap.map((e, i) => ({ ...e, idx: i })).filter((e) => !e.disabled);
  for (const t of targets) {
    const name = `${t.role} "${t.name}"`;
    if (t.role === 'button' && NAV_NAMES.includes(t.name)) continue;
    if (t.role === 'tab') continue;
    if (isDest(t.name)) {
      await clickByIndex(t.idx, name + ' (open-only)');
      await dismissDialog(); await closeOverlays();
      continue;
    }
    if (isConf(t.name) && t.role === 'button') {
      await clickByIndex(t.idx, name + ' (open->cancel)');
      await dismissDialog(); await closeOverlays();
      continue;
    }
    if (t.tag === 'input' || t.tag === 'select' || t.tag === 'textarea') {
      const ln = t.name.toLowerCase();
      if (/secret|key|token|password/i.test(ln)) continue;
      if (/search|filter|query|name|title/i.test(ln)) {
        const ok = await nthVisible(t.idx).catch(() => false);
        if (ok) { try { await page.keyboard.type('test', { delay: 20 }); } catch {} await page.waitForTimeout(400); }
        await closeOverlays();
        continue;
      }
      continue;
    }
    if (t.role === 'checkbox' || t.role === 'switch') {
      await clickByIndex(t.idx, name + ' (toggle)');
      await dismissDialog(); await closeOverlays();
      continue;
    }
    await clickByIndex(t.idx, name);
    await closeOverlays();
  }
  console.log(`--- ${label} done, bad so far=${log.net.length}`);
}
async function navTo(area) {
  await closeOverlays();
  const btn = page.locator('nav').getByRole('button', { name: area, exact: true }).first();
  if (!(await btn.count().catch(() => 0))) return false;
  try { await btn.click({ timeout: 6000 }); } catch { return false; }
  await page.waitForTimeout(1300);
  return true;
}
async function tabTo(tab) {
  await closeOverlays();
  const t = page.getByRole('tab', { name: tab, exact: true }).first();
  if (!(await t.count().catch(() => 0))) return false;
  try { await t.click({ timeout: 5000 }); } catch { return false; }
  await page.waitForTimeout(1100);
  return true;
}

await page.goto(uiUrl, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2200);
await auditView('Overview [390]');
for (const [area, tabs] of Object.entries(AREA_TABS)) {
  if (!(await navTo(area))) { console.log(`missing area ${area}`); continue; }
  await auditView(`${area} › ${tabs[0]} [390]`);
  for (const tab of tabs.slice(1)) {
    if (!(await tabTo(tab))) { console.log(`tab not reachable ${area} › ${tab}`); continue; }
    await auditView(`${area} › ${tab} [390]`);
  }
}
if (await navTo('Activity')) await auditView('Activity [390]');
console.log('\n=== all HTTP>=400 ===');
for (const n of log.net) console.log(` ${n.status} ${n.url} :: ${n.body}`);
console.log(`(total ${log.net.length})`);
console.log('\n=== unique /v1/ requests ===');
for (const u of [...new Set(log.req)]) console.log(' ', u);

await browser.close();
srv.kill('SIGTERM');
console.log('server stopped pid', srv.pid);
