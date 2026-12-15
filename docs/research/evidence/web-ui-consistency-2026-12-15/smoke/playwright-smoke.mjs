// web-ui-consistency 6.2/6.3 served-build smoke (IMPL 0965ca38).
// Run: node playwright-smoke.mjs   (env: SMOKE_HOME, SMOKE_OUT)
// Reads the bootstrap URL from <home>/data/ui-url.txt at runtime; the
// token never leaves this process (all logs/results strip query strings).
// Keyboard-only journey at 1440px, then 390px: `/` palette search,
// licences pager (About), tab-order reachability sample.
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const HOME = process.env.SMOKE_HOME ?? '/tmp/opencode/<scratch-home>';
const OUT = process.env.SMOKE_OUT ?? new URL('.', import.meta.url).pathname;
const uiUrl = readFileSync(join(HOME, 'data', 'ui-url.txt'), 'utf8').trim();
const strip = (s) => String(s).replace(/\?.*$/, '?REDACTED').replaceAll(HOME, '<home>');
mkdirSync(OUT, { recursive: true });

const results = [];
const rec = (id, status, detail = '') => { results.push({ id, status, detail: strip(detail).slice(0, 300) }); console.log(`${status} ${id} ${strip(detail).slice(0, 200)}`); };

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
  const bodyText = async () => (await page.locator('body').innerText().catch(() => ''));

  await page.goto(uiUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForTimeout(3000);
  rec('boot', (await page.title()) !== '' ? 'PASS' : 'FAIL', `url=${strip(page.url())} title=${await page.title()}`);
  await shot('01-landing-1440');
  const landing = await bodyText();
  rec('landing-content', landing.length > 100 ? 'PASS' : 'FAIL', landing.slice(0, 160).replace(/\n/g, ' | '));

  // Keyboard reachability sample: tab through the first controls.
  const tabbed = [];
  for (let i = 0; i < 12; i += 1) {
    await page.keyboard.press('Tab');
    const focused = await page.evaluate(() => {
      const e = document.activeElement;
      if (!e || e.tagName === 'BODY') return 'none';
      return `${e.tagName.toLowerCase()}:${(e.getAttribute('aria-label') || e.textContent || e.getAttribute('placeholder') || '').trim().slice(0, 40)}`;
    }).catch(() => 'err');
    tabbed.push(focused);
  }
  rec('keyboard-tab-sample', tabbed.filter((t) => t !== 'none').length >= 4 ? 'PASS' : 'FAIL', tabbed.join(' | '));

  // `/` opens the palette in search mode (outside text fields).
  await page.keyboard.press('Escape');
  await page.evaluate(() => { if (document.activeElement instanceof HTMLElement) document.activeElement.blur(); });
  await page.keyboard.press('/');
  await page.waitForTimeout(700);
  await shot('02-palette-search-1440');
  const paletteOpen = await page.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"], [aria-label*="earch" i], input[type="search"]');
    return dlg !== null;
  }).catch(() => false);
  rec('slash-palette', paletteOpen ? 'PASS' : 'FAIL', `dialogOrSearch=${paletteOpen}`);

  // Type a query and pick the "About" row with arrows + Enter
  // (keyboard-only; the highlighted row is read via the combobox's
  // `aria-activedescendant` — the "No … results" group rows are inert).
  await page.keyboard.type('About', { delay: 40 });
  await page.waitForTimeout(900);
  const highlightedText = () => page.evaluate(() => {
    const input = document.querySelector('.palette-input, input[aria-activedescendant]');
    const id = input?.getAttribute('aria-activedescendant');
    const el = id ? document.getElementById(id) : null;
    return (el?.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 60);
  }).catch(() => '');
  let hl = await highlightedText();
  for (let i = 0; i < 8 && !/\bAbout\b/.test(hl); i += 1) {
    await page.keyboard.press('ArrowDown');
    await page.waitForTimeout(220);
    hl = await highlightedText();
  }
  rec('palette-highlight-about', /\bAbout\b/.test(hl) ? 'PASS' : 'FAIL', `highlighted="${hl}"`);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(1800);
  const afterPick = await bodyText();
  const onAbout = /licences|third-party/i.test(afterPick);
  rec('palette-navigates-about', onAbout ? 'PASS' : 'FAIL', afterPick.slice(0, 160).replace(/\n/g, ' | '));
  await shot('03-about-1440');

  // Licences pager by keyboard: focus Next and press Enter.
  const pagerInfo = await page.evaluate(() => {
    const btns = [...document.querySelectorAll('button')];
    const next = btns.find((b) => /next/i.test(b.textContent ?? ''));
    const select = document.querySelector('select[aria-label*="page" i], select');
    const indicator = document.body.innerText.match(/Page \d+ of \d+/)?.[0] ?? 'none';
    return { hasNext: Boolean(next), hasSelect: Boolean(select), indicator };
  }).catch(() => ({ hasNext: false, hasSelect: false, indicator: 'err' }));
  rec('licences-pager-present', pagerInfo.hasNext && pagerInfo.indicator !== 'none' ? 'PASS' : 'FAIL', `next=${pagerInfo.hasNext} select=${pagerInfo.hasSelect} indicator=${pagerInfo.indicator}`);
  if (pagerInfo.indicator !== 'none') {
    await page.evaluate(() => {
      const next = [...document.querySelectorAll('button')].find((b) => /next/i.test(b.textContent ?? ''));
      next?.focus();
    }).catch(() => {});
    await page.keyboard.press('Enter');
    await page.waitForTimeout(1200);
    const afterNext = await page.evaluate(() => document.body.innerText.match(/Page \d+ of \d+/)?.[0] ?? 'none').catch(() => 'err');
    rec('licences-pager-next', afterNext !== pagerInfo.indicator ? 'PASS' : 'FAIL', `${pagerInfo.indicator} -> ${afterNext}`);
    await shot('04-about-page2-1440');
  }

  // 390px pass.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(1200);
  await shot('05-about-390');
  const mobile = await bodyText();
  rec('mobile-390', mobile.length > 100 ? 'PASS' : 'FAIL', mobile.slice(0, 160).replace(/\n/g, ' | '));

  // Interactive reachability audit (current page): every visible control
  // must be natively focusable or have tabIndex >= 0 (disabled-with-reason passes).
  const audit = await page.evaluate(() => {
    // Controls only: native interactive elements or control roles.
    // Landmark programmatic-focus targets (`<main tabindex="-1">`, the
    // skip-link target) are not controls and are excluded by design.
    const CONTROL_ROLES = new Set(['button', 'link', 'menuitem', 'tab', 'checkbox', 'radio', 'switch', 'textbox', 'combobox', 'option']);
    const els = [...document.querySelectorAll('button, a[href], input, select, textarea, [role]')];
    const visible = els.filter((e) => e.offsetParent !== null || e.getClientRects().length > 0);
    const controls = visible.filter((e) => ['BUTTON', 'A', 'INPUT', 'SELECT', 'TEXTAREA'].includes(e.tagName) || CONTROL_ROLES.has(e.getAttribute('role') ?? ''));
    // Listbox options are driven by their combobox input's
    // aria-activedescendant (tabIndex -1 by design) — keyboard-reachable
    // through the input, so they are not unreachable controls.
    // Roving-tabindex tablist members (nav.ts WD-02) similarly carry
    // tabIndex -1 on inactive tabs and are arrow-key reachable.
    const hasActiveDescendant = document.querySelector('[aria-activedescendant]') !== null;
    const unreachable = controls
      .filter((e) => !(hasActiveDescendant && e.closest('[role="listbox"]')))
      .filter((e) => !(e.getAttribute('role') === 'tab' && e.closest('[role="tablist"]')))
      .filter((e) => e.tabIndex < 0 && !e.disabled)
      .map((e) => e.tagName.toLowerCase());
    return { total: controls.length, unreachable: unreachable.slice(0, 10), count: unreachable.length };
  }).catch(() => ({ total: 0, unreachable: [], count: -1 }));
  rec('controls-keyboard-reachable', audit.count === 0 && audit.total > 0 ? 'PASS' : 'FAIL', `visible=${audit.total} unreachable=${audit.count} ${audit.unreachable.join(',')}`);

  writeFileSync(join(OUT, 'results.json'), JSON.stringify({ home: '<seeded tmp home>', results, consoleMsgs: consoleMsgs.slice(0, 30), pageErrors: pageErrors.slice(0, 20), failedReqs: failedReqs.slice(0, 40) }, null, 2));
  await browser.close();
} catch (e) {
  rec('harness-error', 'FAIL', String(e).slice(0, 300));
  try { writeFileSync(join(OUT, 'results.json'), JSON.stringify({ results, consoleMsgs, pageErrors, failedReqs }, null, 2)); } catch { /* ignore */ }
  await browser.close().catch(() => {});
  process.exitCode = 1;
}
const failed = results.filter((r) => r.status === 'FAIL');
console.log(`SMOKE summary: ${results.length - failed.length}/${results.length} pass; fails: ${failed.map((f) => f.id).join(', ') || 'none'}`);
