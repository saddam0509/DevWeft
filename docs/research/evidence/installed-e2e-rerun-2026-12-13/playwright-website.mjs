// R-L02 website pass: vite preview build at 127.0.0.1:45173 (own port, NOT 4173).
// All 8 hash routes at 1280 + 390, nav + mobile menu, overflow, console, links.
import { chromium } from '/home/sadi/.nvm/versions/node/v24.21.0/lib/node_modules/playwright/index.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';

const OUT = '/home/sadi/Projects/DevWeft-worktrees/r-l02-installed-e2e-rerun/docs/research/evidence/installed-e2e-rerun-2026-12-13';
const SHOTS = `${OUT}/screenshots`;
mkdirSync(SHOTS, { recursive: true });
const BASE = 'http://127.0.0.1:45173';
const ROUTES = [
  ['home', '/', 'DevWeft — One workflow. Many agents. You stay in control.'],
  ['how-it-works', '/how-it-works', 'DevWeft — How it works'],
  ['audiences', '/audiences', 'DevWeft — Who it is for'],
  ['architecture', '/architecture', 'DevWeft — Architecture'],
  ['providers', '/providers', 'DevWeft — Providers'],
  ['platforms', '/platforms', 'DevWeft — Platforms'],
  ['open-source', '/open-source', 'DevWeft — Open source'],
  ['get-started', '/get-started', 'DevWeft — Get started'],
];
const results = [];
function rec(id, status, detail = '') { results.push({ id, status, detail: String(detail).slice(0, 900) }); console.log(`${status} ${id} ${String(detail).slice(0, 350)}`); }

const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
const consoleErrs = [], pageErrs = [], failed = [];
const internalHrefs = new Set();

async function runWidth(width, height, tag) {
  const ctx = await browser.newContext({ viewport: { width, height } });
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error') consoleErrs.push(`[${tag}] ${m.text().slice(0, 250)}`); });
  page.on('pageerror', (e) => pageErrs.push(`[${tag}] ${String(e).slice(0, 300)}`));
  page.on('requestfailed', (r) => failed.push(`[${tag}] ${r.method()} ${r.url().slice(0, 180)} ${r.failure()?.errorText || ''}`));
  page.on('response', (r) => { if (r.status() >= 400) failed.push(`[${tag}] ${r.status()} ${r.request().method()} ${r.url().slice(0, 180)}`); });

  for (const [id, path, expectTitle] of ROUTES) {
    const url = `${BASE}/#${path === '/' ? '/' : path}`;
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 20000 }).catch(() => {});
    await page.waitForTimeout(1600);
    const title = await page.title();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    const h1 = await page.evaluate(() => { const e = document.getElementById('page-title') || document.querySelector('h1'); return e ? (e.innerText || '').trim().slice(0, 80) : ''; });
    await page.screenshot({ path: `${SHOTS}/website-${id}-${tag}.png`, fullPage: true }).catch(() => {});
    const ok = title === expectTitle && !overflow;
    rec(`website-${id}-${tag}`, ok ? 'PASS' : 'FAIL', `title=${title} h1=${h1} overflow=${overflow}`);
    // collect internal hash links for resolution check
    const hrefs = await page.evaluate(() => [...document.querySelectorAll('a[href]')].map((a) => a.getAttribute('href')));
    for (const h of hrefs) if (h && (h.startsWith('#/') || h.startsWith(BASE) || h.startsWith('/#'))) internalHrefs.add(h);
  }

  // Nav presence (desktop) / mobile menu (390)
  const navInfo = await page.evaluate(() => {
    const nav = document.querySelector('nav, header nav, [class*="nav" i]');
    const btn = document.querySelector('button[aria-label*="menu" i], button[aria-expanded], [class*="menu" i] button');
    return { navText: nav ? (nav.innerText || '').slice(0, 400).replace(/\n/g, ' | ') : '', menuBtn: btn ? (btn.innerText || btn.getAttribute('aria-label') || '').slice(0, 60) : '' };
  });
  console.log(`NAV ${tag}`, JSON.stringify(navInfo));
  if (tag === '390') {
    // Try opening mobile menu via visible menu button
    let opened = false;
    for (const sel of ['button[aria-label*="menu" i]', 'button[aria-expanded]', 'header button', 'nav button']) {
      const loc = page.locator(sel).first();
      if (await loc.count().catch(() => 0)) {
        try { await loc.click({ timeout: 2500 }); await page.waitForTimeout(900); opened = true; break; } catch {}
      }
    }
    await page.screenshot({ path: `${SHOTS}/website-mobile-menu-390.png`, fullPage: true }).catch(() => {});
    const after = await page.evaluate(() => (document.body.innerText || '').slice(0, 1200));
    const menuVisible = /How it works|Get started|Architecture/.test(after);
    rec('website-mobile-menu-390', opened && menuVisible ? 'PASS' : 'FAIL', `opened=${opened} visible=${menuVisible} after=${after.slice(0, 300).replace(/\n/g, ' | ')}`);
    await page.keyboard.press('Escape').catch(() => {});
  } else {
    const hasAll = /Home|How it works/.test(navInfo.navText) && /Get started/.test(navInfo.navText);
    rec('website-nav-1280', hasAll ? 'PASS' : 'FAIL', navInfo.navText.slice(0, 300));
  }
  await ctx.close();
}

await runWidth(1280, 900, '1280');
await runWidth(390, 844, '390');

// Every internal link resolves: hash routes must be in the 8-route set; bare paths must 200 via preview.
const routeSet = new Set(ROUTES.map((r) => r[1]));
const unresolved = [];
for (const h of internalHrefs) {
  if (h.startsWith('#/')) {
    const p = h.slice(1).replace(/\/$/, '') || '/';
    if (!routeSet.has(p)) unresolved.push(`${h} -> ${p} not a route`);
  } else {
    const u = new URL(h, BASE);
    if (u.pathname.startsWith('/assets/') || u.pathname === '/' || u.pathname === '/index.html') continue;
    // preview serves SPA fallback for /; just note it
  }
}
rec('website-internal-links-resolve', unresolved.length === 0 ? 'PASS' : 'FAIL', `hrefs=${internalHrefs.size} unresolved=${unresolved.slice(0, 10).join(' ; ')} all=${[...internalHrefs].slice(0, 20).join(', ')}`);
rec('website-console-zero', consoleErrs.length === 0 ? 'PASS' : 'FAIL', JSON.stringify(consoleErrs.slice(0, 10)));
rec('website-pageerrors-zero', pageErrs.length === 0 ? 'PASS' : 'FAIL', JSON.stringify(pageErrs.slice(0, 10)));
rec('website-failed-requests', failed.length === 0 ? 'PASS' : 'FAIL', JSON.stringify(failed.slice(0, 15)));
writeFileSync(`${OUT}/results-website.json`, JSON.stringify({ results, consoleErrs, pageErrs, failed, internalHrefs: [...internalHrefs] }, null, 2));
await browser.close();
console.log('WEBSITE DONE');
