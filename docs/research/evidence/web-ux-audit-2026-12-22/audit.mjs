import { chromium } from '/home/sadi/Projects/DevWeft/node_modules/playwright/index.mjs';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
const url = readFileSync(process.argv[2], 'utf8').trim();
const out = process.argv[3]; mkdirSync(out, { recursive: true });
const widths = [[1440, 900, 'd'], [390, 844, 'm']];
const report = [];
const browser = await chromium.launch();
const ctx = await browser.newContext();
let first = true; let home = null;
for (const [w, h, tag] of widths) {
  const page = await ctx.newPage(); await page.setViewportSize({ width: w, height: h });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(`${m.type()}: ${m.text().slice(0, 200)}`); });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message.slice(0, 200)}`));
  await page.goto(first ? url : home, { waitUntil: 'load' }); first = false;
  await page.waitForTimeout(2500); home = home ?? page.url(); console.log('landed', home.replace(/t=.*/, 't=<r>'));
  await page.screenshot({ path: `${out}/${tag}-00-landing.png` });
  const areas = await page.$$eval('nav.sidebar .nav-item', (b) => b.map((x) => x.textContent.trim()));
  let i = 0;
  for (const area of areas) {
    i++;
    const btn = page.locator('nav.sidebar .nav-item', { hasText: area }).first();
    if (!(await btn.isVisible())) { report.push({ tag, area, note: 'sidebar item not visible at this width' }); continue; }
    await btn.click(); await page.waitForTimeout(600);
    const tabs = await page.$$eval('[role=tab]', (t) => t.map((x) => x.textContent.trim()));
    const list = tabs.length ? tabs : [''];
    let j = 0;
    for (const tab of list) {
      j++;
      if (tab) { await page.locator('[role=tab]', { hasText: tab }).first().click().catch(() => {}); await page.waitForTimeout(600); }
      const name = `${tag}-${String(i).padStart(2,'0')}${String(j).padStart(2,'0')}-${area}-${tab}`.replace(/[^a-z0-9-]+/gi, '_').slice(0, 80);
      await page.screenshot({ path: `${out}/${name}.png`, fullPage: true });
      const m = await page.evaluate(() => ({
        overflowX: document.documentElement.scrollWidth > window.innerWidth + 1,
        height: document.documentElement.scrollHeight,
        unlabelled: [...document.querySelectorAll('button,a,input,select,textarea')].filter((e) => !(e.getAttribute('aria-label') || e.textContent.trim() || e.getAttribute('title') || (e.id && document.querySelector(`label[for="${e.id}"]`)) || e.closest('label') || e.getAttribute('placeholder'))).length,
        text: document.querySelector('main')?.innerText.slice(0, 600) ?? '',
      }));
      report.push({ tag, area, tab, shot: `${name}.png`, ...m, errors: errors.splice(0) });
    }
  }
  await page.close();
}
await browser.close();
writeFileSync(`${out}/report.json`, JSON.stringify(report, null, 1));
console.log(`shots: ${report.length}`);
