// IMPL-SEA-MOBILE-REBUILD evidence harness — 390px Settings bottom-bar
// clearance on the rebuilt SEA binary at http://127.0.0.1:44851/
// (scratch home /tmp/devweft-sea-reinstall-sadi/home). Read-mostly:
// bootstraps a session via the documented `devweft ui` one-time URL,
// navigates to Settings through the phone More sheet, then measures in
// headless Chromium (390x844) that the last Settings content can be
// scrolled fully clear of the fixed bottom bar. Never submits anything,
// never writes config, never touches :4173. The bootstrap ticket and
// session cookie values are never printed.
import { chromium } from 'playwright';
import { execSync } from 'node:child_process';
import { mkdirSync, writeFileSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';

const BIN = '/tmp/devweft-sea-reinstall-sadi/bin/devweft';
const HOME = '/tmp/devweft-sea-reinstall-sadi/home';
const BASE = 'http://127.0.0.1:44851';
const OUT = 'docs/research/evidence/sea-mobile-rebuild-2026-12-13';
const SHOTS = `${OUT}/screenshots`;
mkdirSync(SHOTS, { recursive: true });

const uiUrl = execSync(`${BIN} ui`, { encoding: 'utf8', env: { ...process.env, DEVWEFT_HOME: HOME } }).trim();
console.log('bootstrap host:', uiUrl.replace(/\?.*$/, '?t=REDACTED'));

const checks = [];
function rec(id, status, detail = '') { checks.push({ id, status, detail }); console.log(`${status} ${id} ${detail}`.slice(0, 900)); }

const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
const page = await ctx.newPage();
const failed = [];
const consoleErrs = [];
page.on('response', (r) => { if (r.status() >= 400) failed.push(`${r.status()} ${r.request().method()} ${r.url().replace(BASE, '')}`); });
page.on('pageerror', (e) => failed.push('PAGEERR ' + String(e).slice(0, 300)));
page.on('console', (m) => { if (m.type() === 'error') consoleErrs.push(m.text().slice(0, 300)); });

async function bodyText() { return (await page.locator('body').innerText().catch(() => '')).slice(0, 8000); }
async function shot(name) { await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true }).catch(() => {}); }

const measurements = {};
try {
  // 0. Unauthenticated baseline (expected 401 without session)
  const unauth = await ctx.request.get(`${BASE}/`, { maxRedirects: 0 }).catch(() => null);
  rec('unauthenticated-baseline-401', unauth && unauth.status() === 401 ? 'PASS' : 'FAIL', `GET / without session -> ${unauth ? unauth.status() : 'no-response'}`);

  // 1. Bootstrap via one-time ui URL -> session cookie -> landing (phone viewport)
  const boot = await page.goto(uiUrl, { waitUntil: 'domcontentloaded', timeout: 20000 });
  await page.waitForTimeout(2800);
  const title = await page.title();
  let landing = await bodyText();
  rec('bootstrap-landing', title === 'DevWeft' && landing.includes('Dashboard') ? 'PASS' : 'FAIL', `title=${title} url=${page.url().replace(/\?.*$/, '')} bootStatus=${boot ? boot.status() : 'n/a'}`);
  await shot('01-mobile-landing');

  // 2. Open the phone More sheet (Settings is not a bottom-bar primary)
  const moreBtn = page.getByRole('button', { name: 'More', exact: true }).filter({ visible: true }).first();
  const moreVisible = (await moreBtn.count().catch(() => 0)) > 0;
  if (moreVisible) await moreBtn.click({ timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(1200);
  const sheetText = await bodyText();
  rec('more-sheet-open', moreVisible && sheetText.includes('Settings') ? 'PASS' : 'FAIL', `moreVisible=${moreVisible}`);
  await shot('02-mobile-more-sheet');

  // 3. Click Settings in the More sheet -> Settings section renders.
  // (Sheet buttons carry an icon + label; click by accessible name with
  // a text fallback, then verify the Settings heading actually appears.)
  const sheetButtons = await page.evaluate(() => [...document.querySelectorAll('.more-sheet-list button')].map((b) => b.textContent.trim()));
  console.log('sheet buttons:', JSON.stringify(sheetButtons));
  let settingsFound = false;
  const byRole = page.getByRole('button', { name: 'Settings', exact: true }).filter({ visible: true }).first();
  if ((await byRole.count().catch(() => 0)) > 0) { await byRole.click({ timeout: 5000 }).catch(() => {}); settingsFound = true; }
  if (!settingsFound) {
    const byText = page.locator('.more-sheet-list button', { hasText: 'Settings' }).first();
    if ((await byText.count().catch(() => 0)) > 0) { await byText.click({ timeout: 5000 }).catch(() => {}); settingsFound = true; }
  }
  await page.waitForTimeout(3000);
  const settingsBody = await bodyText();
  const settingsRendered = settingsBody.includes('Settings') && settingsBody.includes('DEVICE') && settingsBody.includes('DOCTOR') && settingsBody.includes(HOME);
  rec('settings-rendered', settingsRendered ? 'PASS' : 'FAIL', `found=${settingsFound} snippet=${settingsBody.slice(0, 320).replace(/\n/g, ' | ')}`);
  await shot('03-mobile-settings-top');
  // True-viewport (non-stitched) captures: fullPage stitches paint the
  // fixed bar over mid-page content; these show the real viewport.
  await page.screenshot({ path: `${SHOTS}/05-mobile-settings-viewport-top.png` }).catch(() => {});

  // 4. Clearance measurement (390x844): CSS reservation + geometry.
  const m = await page.evaluate(() => {
    const root = getComputedStyle(document.documentElement);
    const main = document.querySelector('.shell-main');
    const bar = document.querySelector('.bottom-bar');
    const note = document.querySelector('section[aria-label="Settings"] p[role="note"]');
    const section = document.querySelector('section[aria-label="Settings"]');
    const barRect = bar ? bar.getBoundingClientRect() : null;
    const noteRect = note ? note.getBoundingClientRect() : null;
    const secRect = section ? section.getBoundingClientRect() : null;
    const mainCS = main ? getComputedStyle(main) : null;
    return {
      viewport: { innerWidth: window.innerWidth, innerHeight: window.innerHeight },
      uaMedia: matchMedia('(max-width: 720px)').matches,
      scrollPaddingBottom: root.scrollPaddingBottom,
      shellMainPaddingBottom: mainCS ? mainCS.paddingBottom : null,
      bar: barRect ? { top: barRect.top, bottom: barRect.bottom, height: barRect.height } : null,
      note: noteRect ? { top: noteRect.top, bottom: noteRect.bottom, height: noteRect.height } : null,
      noteText: note ? note.textContent.slice(0, 80) : null,
      sectionBottom: secRect ? secRect.bottom : null,
      docScrollHeight: document.documentElement.scrollHeight,
      docClientHeight: document.documentElement.clientHeight,
    };
  }).catch((e) => ({ error: String(e) }));
  measurements.beforeScroll = m;
  // Gap between the last Settings line and the bar's top edge, at the
  // current (top) scroll position — negative means obscured.
  const gapBefore = m && m.note && m.bar ? Math.round(m.bar.top - m.note.bottom) : null;
  measurements.gapNoteToBarTop_beforeScrollPx = gapBefore;
  rec('css-reservation', m && m.scrollPaddingBottom === '96px' && m.shellMainPaddingBottom === '96px' ? 'PASS' : 'FAIL',
    `scrollPaddingBottom=${m?.scrollPaddingBottom} shellMainPaddingBottom=${m?.shellMainPaddingBottom} uaMedia720=${m?.uaMedia}`);

  // 5. Scroll to the very bottom (as a reader reaching the last line would)
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await page.waitForTimeout(1200);
  const after = await page.evaluate(() => {
    const bar = document.querySelector('.bottom-bar');
    const note = document.querySelector('section[aria-label="Settings"] p[role="note"]');
    const barRect = bar ? bar.getBoundingClientRect() : null;
    const noteRect = note ? note.getBoundingClientRect() : null;
    return {
      scrollY: window.scrollY,
      scrollHeight: document.documentElement.scrollHeight,
      clientHeight: document.documentElement.clientHeight,
      bar: barRect ? { top: barRect.top, bottom: barRect.bottom, height: barRect.height } : null,
      note: noteRect ? { top: noteRect.top, bottom: noteRect.bottom, height: noteRect.height } : null,
    };
  }).catch((e) => ({ error: String(e) }));
  measurements.afterMaxScroll = after;
  const gapAfter = after && after.note && after.bar ? Math.round(after.bar.top - after.note.bottom) : null;
  measurements.gapNoteToBarTop_afterMaxScrollPx = gapAfter;
  // PASS when, at maximum scroll, the last Settings line sits fully
  // above the fixed bar (its bottom edge is at/above the bar's top).
  rec('settings-last-line-clear-at-bottom', gapAfter !== null && gapAfter >= 0 ? 'PASS' : 'FAIL',
    `gapPx=${gapAfter} noteBottom=${after?.note?.bottom} barTop=${after?.bar?.top} scrollY=${after?.scrollY}/${after?.scrollHeight}`);

  // 6. Programmatic scroll into the last line (the original defect path:
  // scrollIntoView / focus landing under the bar). scroll-padding must
  // stop it above the bar.
  await page.evaluate(() => {
    const note = document.querySelector('section[aria-label="Settings"] p[role="note"]');
    if (note) note.scrollIntoView({ block: 'end' });
  });
  await page.waitForTimeout(1000);
  const siv = await page.evaluate(() => {
    const bar = document.querySelector('.bottom-bar');
    const note = document.querySelector('section[aria-label="Settings"] p[role="note"]');
    const barRect = bar ? bar.getBoundingClientRect() : null;
    const noteRect = note ? note.getBoundingClientRect() : null;
    return {
      scrollY: window.scrollY,
      bar: barRect ? { top: barRect.top, bottom: barRect.bottom, height: barRect.height } : null,
      note: noteRect ? { top: noteRect.top, bottom: noteRect.bottom, height: noteRect.height } : null,
    };
  }).catch((e) => ({ error: String(e) }));
  measurements.afterScrollIntoViewEnd = siv;
  const gapSiv = siv && siv.note && siv.bar ? Math.round(siv.bar.top - siv.note.bottom) : null;
  measurements.gapNoteToBarTop_afterScrollIntoViewPx = gapSiv;
  rec('scrollintoview-end-clear', gapSiv !== null && gapSiv >= 0 ? 'PASS' : 'FAIL',
    `gapPx=${gapSiv} noteBottom=${siv?.note?.bottom} barTop=${siv?.bar?.top}`);

  await shot('04-mobile-settings-bottom');
  await page.screenshot({ path: `${SHOTS}/06-mobile-settings-viewport-bottom.png` }).catch(() => {});
} catch (e) {
  rec('harness-error', 'FAIL', String(e).slice(0, 600));
} finally {
  const cookies = await ctx.cookies().catch(() => []);
  const hashes = {};
  try {
    for (const f of readdirSync(SHOTS).sort()) {
      const p = `${SHOTS}/${f}`;
      hashes[f] = { bytes: statSync(p).size, sha256: createHash('sha256').update(readFileSync(p)).digest('hex') };
    }
  } catch {}
  const summary = {
    target: BASE, home: HOME, bin: BIN,
    viewport: { width: 390, height: 844 },
    date: new Date().toISOString(),
    checks, failedRequests: failed, consoleErrors: consoleErrs,
    measurements,
    cookiesPresent: cookies.map((c) => c.name),
    screenshots: hashes,
  };
  writeFileSync(`${OUT}/run-summary.json`, JSON.stringify(summary, null, 2));
  console.log('SUMMARY', JSON.stringify({ checks: checks.map((c) => `${c.status} ${c.id}`), failed, consoleErrs, shots: Object.keys(hashes) }, null, 2));
  await browser.close().catch(() => {});
}
