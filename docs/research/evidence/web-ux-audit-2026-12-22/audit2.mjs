// Pass-2 audit: phone width via bottom bar + More sheet, and light theme at desktop.
import { chromium } from '/home/sadi/Projects/DevWeft/node_modules/playwright/index.mjs';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
const url = readFileSync(process.argv[2], 'utf8').trim();
const out = process.argv[3]; const key = process.argv[4]; mkdirSync(out, { recursive: true });
const AREAS = ['Overview','Projects','Tasks & reviews','Agents','Providers','Knowledge','Learn','Activity','Settings'];
const report = [];
const browser = await chromium.launch(); const ctx = await browser.newContext();
let home = null;
async function open(page) { await page.goto(home ?? url, { waitUntil: 'load' }); await page.waitForTimeout(2500); home = home ?? page.url(); }
async function sweep(page, tag, go) {
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 160)); });
  let i = 0;
  for (const area of AREAS) {
    i++;
    if (!(await go(page, area))) { report.push({ tag, area, note: 'could not navigate' }); continue; }
    await page.waitForTimeout(700);
    const name = `${tag}-${String(i).padStart(2,'0')}-${area}`.replace(/[^a-z0-9-]+/gi, '_');
    await page.screenshot({ path: `${out}/${name}.png`, fullPage: true });
    const m = await page.evaluate(() => ({ overflowX: document.documentElement.scrollWidth > window.innerWidth + 1,
      wide: [...document.querySelectorAll('main *')].filter((e) => e.getBoundingClientRect().right > window.innerWidth + 1).slice(0, 5).map((e) => `${e.tagName}.${e.className}`.slice(0, 60)) }));
    report.push({ tag, area, shot: `${name}.png`, ...m, errors: errors.splice(0) });
  }
}
// Phone
const m = await ctx.newPage(); await m.setViewportSize({ width: 390, height: 844 }); await open(m);
await sweep(m, 'm', async (page, area) => {
  const bar = page.locator('nav.bottom-bar .nav-item', { hasText: area });
  if (await bar.count()) { await bar.first().click(); return true; }
  await page.locator('nav.bottom-bar button', { hasText: 'More' }).click(); await page.waitForTimeout(400);
  const item = page.getByRole('button', { name: area, exact: true }).last();
  if (!(await item.count())) { await page.keyboard.press('Escape'); return false; }
  await item.click(); return true;
});
// Light theme, desktop
const d = await ctx.newPage(); await d.setViewportSize({ width: 1440, height: 900 });
await d.addInitScript((k) => localStorage.setItem(k, 'light'), key); await open(d);
await sweep(d, 'L', async (page, area) => { await page.locator('nav.sidebar .nav-item', { hasText: area }).first().click(); return true; });
await browser.close();
writeFileSync(`${out}/report.json`, JSON.stringify(report, null, 1));
console.log('shots', report.filter((r) => r.shot).length);
