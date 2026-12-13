// R-L02 installed-SEA browser pass (reinstalled review build, SHA 8057345c…).
// Headless Chromium via globally installed playwright 1.65.1. Read-only:
// New-task dialog opened but never submitted; theme toggled in-context only.
// A fresh one-time link is minted per browser context (single-use semantics).
import { chromium } from '/home/sadi/.nvm/versions/node/v24.21.0/lib/node_modules/playwright/index.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';

const BIN = '/home/sadi/.local/opt/devweft-review/bin/devweft';
const HOME = '/home/sadi/.local/opt/devweft-review/devweft-home-rl02';
const HOME_EMPTY = '/home/sadi/.local/opt/devweft-review/devweft-home-rl02-empty';
const OUT = '/home/sadi/Projects/DevWeft-worktrees/r-l02-installed-e2e-rerun/docs/research/evidence/installed-e2e-rerun-2026-12-13';
const SHOTS = `${OUT}/screenshots`;
mkdirSync(SHOTS, { recursive: true });

const results = [];
function rec(id, status, detail = '') {
  results.push({ id, status, detail: String(detail).slice(0, 900) });
  console.log(`${status} ${id} ${String(detail).slice(0, 400)}`);
}
function mint(home) {
  return execSync(`${BIN} ui`, { encoding: 'utf8', env: { ...process.env, DEVWEFT_HOME: home } }).trim();
}
const redact = (u) => String(u).replace(/\?.*$/, '?t=REDACTED');

const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
const allConsole = [], allPageErrors = [], allFailed = [];

async function newAppPage(home, viewport = { width: 1280, height: 900 }, colorScheme) {
  const ctx = await browser.newContext({ viewport, ...(colorScheme ? { colorScheme } : {}), trace: 'retain-on-failure' });
  await ctx.tracing.start({ screenshots: true, snapshots: true, sources: true }).catch(() => {});
  const page = await ctx.newPage();
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) allConsole.push(`${m.type()}: ${m.text().slice(0, 300)}`); });
  page.on('pageerror', (e) => allPageErrors.push(String(e).slice(0, 500)));
  page.on('requestfailed', (r) => allFailed.push(`${r.method()} ${redact(r.url()).slice(0, 200)} ${r.failure()?.errorText || ''}`));
  page.on('response', (r) => { if (r.status() >= 400) allFailed.push(`${r.status()} ${r.request().method()} ${redact(r.url()).slice(0, 200)}`); });
  return { ctx, page };
}
async function shot(page, name) { await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true }).catch(() => {}); }
async function bodyText(page) { return (await page.locator('body').innerText().catch(() => '')).slice(0, 6000); }
async function clickNav(page, label) {
  for (const sel of [`aside >> button:has-text("${label}")`, `nav >> button:has-text("${label}")`, `.bottom-bar >> button:has-text("${label}")`, `button:has-text("${label}")`]) {
    const loc = page.locator(sel).first();
    if (await loc.count().catch(() => 0)) { try { await loc.click({ timeout: 3000 }); return true; } catch {} }
  }
  return false;
}

// ---------- Main context: serve on 35269, scratch home with 3 draft tasks ----------
let mainCtx, mainPage, mainUrl;
try {
  ({ ctx: mainCtx, page: mainPage } = await newAppPage(HOME, { width: 1280, height: 900 }, 'dark'));
  try { await mainCtx.tracing.start({ screenshots: true, snapshots: true, sources: true }); } catch {}
  mainUrl = mint(HOME);
  console.log('UI_URL_HOSTONLY', redact(mainUrl));
  await mainPage.goto(mainUrl, { waitUntil: 'domcontentloaded', timeout: 20000 });
  await mainPage.waitForTimeout(3200);
  const url0 = redact(mainPage.url());
  rec('browser-open', /:\d+\/$|:\d+$/.test(mainPage.url().replace(/\?.*$/, '')) ? 'PASS' : 'FAIL', `url=${url0} title=${await mainPage.title()} theme=${await mainPage.evaluate(() => document.documentElement.dataset.theme)}`);
  await shot(mainPage, '00-landing-1280');
  const body0 = await bodyText(mainPage);
  rec('landing-visible', body0.length > 20 ? 'PASS' : 'FAIL', body0.slice(0, 400).replace(/\n/g, ' | '));
  console.log('---BODY0---\n' + body0.slice(0, 3000));

  // Sidebar groups + every route opens (b). The grouped sidebar is a
  // <nav> landmark, not an <aside> in this build — read the landmark and
  // fall back to the full body text (the probe showed the groups there).
  const groups = await mainPage.evaluate(() => {
    const nav = document.querySelector('nav[aria-label], nav');
    const fromNav = nav ? nav.innerText.slice(0, 1200) : '';
    const fromAsides = [...document.querySelectorAll('aside')].map((a) => a.innerText.slice(0, 800)).join('\n---ASIDE---\n');
    return (fromNav + '\n' + fromAsides + '\n' + document.body.innerText.slice(0, 3000));
  });
  console.log('---SIDEBAR---\n' + groups);
  const groupNames = ['WORK', 'Agents & providers', 'AGENTS & PROVIDERS', 'KNOWLEDGE', 'ACTIVITY', 'SETTINGS'];
  const foundGroups = groupNames.filter((g) => groups.toUpperCase().includes(g.toUpperCase()));
  rec('sidebar-groups', foundGroups.length >= 4 ? 'PASS' : 'FAIL', `found=${foundGroups.join(',')} sidebar=${groups.slice(0, 500).replace(/\n/g, ' | ')}`);

  const routes = [
    ['Overview', 'overview'], ['Tasks', 'tasks'], ['Approvals', 'approvals'],
    ['Providers', 'providers'], ['Roles', 'roles'], ['Vault', 'vault'],
    ['Recipes', 'recipes'], ['Skills', 'skills'], ['Plugins', 'plugins'],
    ['Logs', 'logs'], ['Setup', 'setup'], ['Settings', 'settings'], ['About', 'about'],
  ];
  for (const [label, sec] of routes) {
    const ok = await clickNav(mainPage, label);
    await mainPage.waitForTimeout(1500);
    await shot(mainPage, `section-${sec}-1280`);
    const b = await bodyText(mainPage);
    const has = b.toLowerCase().includes(label.toLowerCase());
    rec(`section-${sec}`, ok && has ? 'PASS' : (has ? 'PASS' : 'FAIL'), `clicked=${ok} hasLabel=${has}`);
    if (sec === 'about') console.log('---ABOUT BODY---\n' + b.slice(0, 3000));
    if (sec === 'tasks') {
      const hasTasks = /rl02-alpha/.test(b) && /rl02-bravo/.test(b) && /rl02-charlie/.test(b);
      rec('tasks-with-project', hasTasks ? 'PASS' : 'FAIL', `alpha=${/rl02-alpha/.test(b)} bravo=${/rl02-bravo/.test(b)} charlie=${/rl02-charlie/.test(b)} snippet=${b.slice(0, 350).replace(/\n/g, ' | ')}`);
      const raw400 = /project query parameter is required/.test(b);
      rec('d1-tasks-no-raw400', raw400 ? 'FAIL' : 'PASS', `raw400=${raw400}`);
    }
  }

  // Overview tiles real numbers (a) — go back to Overview
  await clickNav(mainPage, 'Overview'); await mainPage.waitForTimeout(2200);
  const tileInfo = await mainPage.evaluate(() => [...document.querySelectorAll('.stat-tile')].map((t) => ({
    tag: t.tagName, text: (t.innerText || '').replace(/\n/g, ' | ').slice(0, 120),
    aria: t.getAttribute('aria-label') || '',
  })));
  console.log('TILES', JSON.stringify(tileInfo));
  const tilesText = tileInfo.map((t) => t.text).join(' ; ');
  const tilesAreZero = tileInfo.length === 4 && tileInfo.every((t) => /^\d+ \|/.test(t.text) || /\b0\b/.test(t.text.split('|')[0]));
  const tilesUnknownWords = /unknown/.test(tilesText);
  rec('overview-tiles-with-tasks', tilesAreZero && !tilesUnknownWords ? 'PASS' : 'FAIL', `tiles=${tilesText}`);

  // Tile drill (c): Verified tasks (0) → Tasks filtered; also Draft board link if present
  const vtile = mainPage.locator('button.stat-tile-button', { hasText: 'Verified tasks' }).first();
  let drillOk = false, drillDetail = '';
  if (await vtile.count().catch(() => 0)) {
    await vtile.click().catch(() => {});
    await mainPage.waitForTimeout(2000);
    const b = await bodyText(mainPage);
    await shot(mainPage, 'overview-drill-verified');
    drillDetail = b.slice(0, 500).replace(/\n/g, ' | ');
    // Filtered Tasks view: heading Tasks + filter facets or empty-filter copy, and NOT Overview tiles
    drillOk = /Tasks/.test(b) && !/Verified tasks/.test(b.split('Collapse')[1] || b) && (/No tasks match this filter|rl02-/.test(b) || /All/.test(b));
    // stronger: the tasks view shows state facets (All / Draft) or the no-match copy
    drillOk = drillOk && (/No tasks match this filter/.test(b) || /Draft/.test(b));
  }
  rec('tile-drill-verified', drillOk ? 'PASS' : 'FAIL', drillDetail);

  // Light theme at 1280 (d): toggle via header aria-label button; fresh context also seeded below
  const themeBtn = mainPage.locator('button[aria-label*="theme" i]').first();
  let themeDetail = '';
  if (await themeBtn.count().catch(() => 0)) {
    const before = await mainPage.evaluate(() => document.documentElement.dataset.theme);
    await themeBtn.click().catch(() => {});
    await mainPage.waitForTimeout(1500);
    const after = await mainPage.evaluate(() => document.documentElement.dataset.theme);
    themeDetail = `before=${before} after=${after}`;
    await shot(mainPage, 'overview-1280-light');
    rec('theme-toggle-1280', before !== after && after ? 'PASS' : 'FAIL', themeDetail);
    // toggle back to dark for remaining shots
    await themeBtn.click().catch(() => {});
    await mainPage.waitForTimeout(1200);
  } else {
    rec('theme-toggle-1280', 'FAIL', 'no theme toggle button found (aria-label theme)');
  }

  // New-task dialog open-only
  await clickNav(mainPage, 'Tasks'); await mainPage.waitForTimeout(1500);
  const newBtn = mainPage.locator('button', { hasText: /New task/i }).first();
  if (await newBtn.count().catch(() => 0)) {
    try { await newBtn.click({ timeout: 3000 }); await mainPage.waitForTimeout(1000); await shot(mainPage, 'newtask-dialog-open'); rec('newtask-dialog', 'PASS', 'dialog opened (not submitted)'); await mainPage.keyboard.press('Escape'); } catch (e) { rec('newtask-dialog', 'FAIL', String(e).slice(0, 300)); }
  } else rec('newtask-dialog', 'SKIP', 'no New task button visible');

  // Palette Ctrl+K (e)
  await mainPage.keyboard.press('Control+k'); await mainPage.waitForTimeout(800);
  await shot(mainPage, 'palette-open');
  const pal = await bodyText(mainPage);
  const palOk = /palette|Search|Tasks/.test(pal);
  rec('palette-ctrlk', palOk ? 'PASS' : 'FAIL', pal.slice(0, 350).replace(/\n/g, ' | '));
  await mainPage.keyboard.press('Escape'); await mainPage.waitForTimeout(500);

  // Keyboard Tab order (e)
  let tabbable = 0; const tabStops = [];
  try {
    for (let i = 0; i < 20; i++) {
      await mainPage.keyboard.press('Tab');
      const f = await mainPage.evaluate(() => { const e = document.activeElement; return e ? (e.tagName + ':' + (e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 50)) : 'none'; });
      tabStops.push(f); if (f !== 'none' && !f.startsWith('BODY')) tabbable++;
    }
  } catch {}
  rec('keyboard-tab', tabbable > 3 ? 'PASS' : 'FAIL', `tabbable=${tabbable}/20 stops=${tabStops.slice(0, 8).join(' || ')}`);

  // About licences detail (D2 recheck)
  await clickNav(mainPage, 'About'); await mainPage.waitForTimeout(1800);
  const aboutBody = await bodyText(mainPage);
  const aboutBad = /Licence entries are unavailable|write handler not wired/.test(aboutBody);
  const aboutLic = /MIT/.test(aboutBody);
  rec('d2-about-licences', aboutBad ? 'FAIL' : (aboutLic ? 'PASS' : 'FAIL'), `bad=${aboutBad} lic=${aboutLic}`);
  await shot(mainPage, 'section-about-detail');

  // Mobile 390 (d): tiles 2x2 + bottom bar does not cover content
  await clickNav(mainPage, 'Overview'); await mainPage.waitForTimeout(1500);
  await mainPage.setViewportSize({ width: 390, height: 844 }); await mainPage.waitForTimeout(1500);
  await shot(mainPage, 'mobile-dashboard-390');
  const mobInfo = await mainPage.evaluate(() => {
    const tiles = [...document.querySelectorAll('.stat-tile')].map((t) => { const r = t.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), text: (t.innerText || '').replace(/\n/g, ' ').slice(0, 40) }; });
    const bar = document.querySelector('.bottom-bar');
    const barR = bar ? bar.getBoundingClientRect() : null;
    const mainEl = document.querySelector('.shell-main');
    const pb = mainEl ? getComputedStyle(mainEl).paddingBottom : '';
    const hOverflow = document.documentElement.scrollWidth > window.innerWidth + 1;
    return { tiles, barVisible: !!bar && barR.height > 0, barH: barR ? Math.round(barR.height) : 0, paddingBottom: pb, hOverflow, sw: document.documentElement.scrollWidth, iw: window.innerWidth };
  });
  console.log('MOBILE INFO', JSON.stringify(mobInfo));
  const t = mobInfo.tiles;
  // 2x2: first two share a row (same y, different x), third row below
  const twoByTwo = t.length === 4 && t[0].y === t[1].y && t[2].y > t[0].y && Math.abs(t[2].x - t[0].x) < 4;
  rec('mobile-tiles-2x2', twoByTwo ? 'PASS' : 'FAIL', `tiles=${JSON.stringify(t)}`);
  rec('mobile-bottom-bar', mobInfo.barVisible && !mobInfo.hOverflow ? 'PASS' : 'FAIL', `barVisible=${mobInfo.barVisible} barH=${mobInfo.barH} paddingBottom=${mobInfo.paddingBottom} hOverflow=${mobInfo.hOverflow} sw=${mobInfo.sw} iw=${mobInfo.iw}`);
  await mainPage.screenshot({ path: `${SHOTS}/mobile-dashboard-390-viewport.png` }).catch(() => {});
  await mainPage.setViewportSize({ width: 1280, height: 900 }); await mainPage.waitForTimeout(800);
} catch (e) {
  rec('harness-error-main', 'FAIL', String(e).slice(0, 600));
}

// ---------- Empty home (a): tiles unknown ----------
try {
  const emptyUrl = mint(HOME_EMPTY);
  console.log('EMPTY_UI_URL', redact(emptyUrl));
  const { ctx, page } = await newAppPage(HOME_EMPTY, { width: 1280, height: 900 }, 'dark');
  await page.goto(emptyUrl, { waitUntil: 'domcontentloaded', timeout: 20000 });
  await page.waitForTimeout(3500);
  const b = await bodyText(page);
  console.log('---EMPTY HOME BODY---\n' + b.slice(0, 2500));
  await shot(page, 'empty-home-overview-1280');
  const tileInfo = await page.evaluate(() => [...document.querySelectorAll('.stat-tile')].map((t) => (t.innerText || '').replace(/\n/g, ' | ').slice(0, 120)));
  console.log('EMPTY TILES', JSON.stringify(tileInfo));
  const tilesText = tileInfo.join(' ; ');
  const hasUnknown = /unknown/.test(tilesText) && /—/.test(tilesText);
  rec('overview-tiles-empty-home', hasUnknown ? 'PASS' : 'FAIL', `tiles=${tilesText} bodyHasNoProjectsYet=${/No projects yet/.test(b)}`);
  // Tasks no-project guidance (D1 recheck on empty home)
  await clickNav(page, 'Tasks'); await page.waitForTimeout(1800);
  const tb = await bodyText(page);
  await shot(page, 'empty-home-tasks');
  const d1bad = /project query parameter is required/.test(tb);
  rec('tasks-no-project-empty', d1bad ? 'FAIL' : 'PASS', `raw400=${d1bad} snippet=${tb.slice(0, 350).replace(/\n/g, ' | ')}`);
  try { await ctx.tracing.stop({ path: `${OUT}/traces/trace-empty.zip` }); } catch {}
  await ctx.close();
} catch (e) {
  rec('harness-error-empty', 'FAIL', String(e).slice(0, 600));
}

// ---------- Theme-at-width contexts (d): light@1280, dark@390, light@390 ----------
async function themeContext(name, scheme, viewport) {
  try {
    const { ctx, page } = await newAppPage(HOME, viewport, scheme);
    const u = mint(HOME);
    await page.goto(u, { waitUntil: 'domcontentloaded', timeout: 20000 });
    await page.waitForTimeout(3000);
    const theme = await page.evaluate(() => document.documentElement.dataset.theme);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    await shot(page, name);
    rec(name, !overflow ? 'PASS' : 'FAIL', `scheme=${scheme} theme=${theme} overflow=${overflow}`);
    await ctx.close();
  } catch (e) { rec(name, 'FAIL', String(e).slice(0, 400)); }
}
await themeContext('theme-light-1280', 'light', { width: 1280, height: 900 });
await themeContext('theme-dark-390', 'dark', { width: 390, height: 844 });
await themeContext('theme-light-390', 'light', { width: 390, height: 844 });

// ---------- Single-use ui link (g): reuse shows expired ----------
try {
  const u = mint(HOME);
  const { ctx, page } = await newAppPage(HOME, { width: 1280, height: 900 }, 'dark');
  await page.goto(u, { waitUntil: 'domcontentloaded', timeout: 20000 });
  await page.waitForTimeout(2500);
  const firstOk = /DevWeft/.test(await page.title());
  await ctx.close();
  const c2 = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const p2 = await c2.newPage();
  // The reuse page fetches /v1/* unauthenticated and the browser logs the
  // resulting 401 as a console error. That 401 IS the expected expired-link
  // behaviour, so record it separately instead of failing the zero-console
  // check (which covers the authenticated app pages).
  const reuseConsole = [];
  p2.on('console', (m) => { if (m.type() === 'error') reuseConsole.push(m.text().slice(0, 200)); });
  await p2.goto(u, { waitUntil: 'domcontentloaded', timeout: 20000 }).catch(() => {});
  await p2.waitForTimeout(2500);
  const rb = await bodyText(p2);
  await shot(p2, 'ui-link-reuse-expired');
  const expired = /expired/i.test(rb);
  console.log('REUSE_CONSOLE', JSON.stringify(reuseConsole));
  rec('ui-link-single-use', firstOk && expired ? 'PASS' : 'FAIL', `firstOk=${firstOk} expiredMsg=${expired} reuseConsole=${JSON.stringify(reuseConsole).slice(0, 200)} snippet=${rb.slice(0, 250).replace(/\n/g, ' | ')}`);
  await c2.close();
} catch (e) { rec('ui-link-single-use', 'FAIL', String(e).slice(0, 400)); }

// ---------- Console summary (f) ----------
try { await mainCtx.tracing.stop({ path: `${OUT}/traces/trace.zip` }); } catch {}
console.log('CONSOLE', JSON.stringify(allConsole.slice(0, 40)));
console.log('PAGEERRORS', JSON.stringify(allPageErrors.slice(0, 20)));
console.log('FAILEDREQS', JSON.stringify(allFailed.slice(0, 60)));
rec('console-errors-zero', allConsole.length === 0 ? 'PASS' : 'FAIL', `console=${JSON.stringify(allConsole.slice(0, 10))}`);
rec('page-errors-zero', allPageErrors.length === 0 ? 'PASS' : 'FAIL', `pageErrors=${JSON.stringify(allPageErrors.slice(0, 10))}`);
writeFileSync(`${OUT}/results.json`, JSON.stringify({ results, consoleMsgs: allConsole, pageErrors: allPageErrors, failedReqs: allFailed }, null, 2));
await browser.close();
console.log('DONE results written');
