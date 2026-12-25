// web-premium-shell 5.1: every route at 1440×900 and 390×844, dark and light.
// Run: SWEEP_HOME=<devweft home> SWEEP_PROJECT=<id> SWEEP_SHOTS=<dir outside the repo> node sweep.mjs
// Screenshots stay out of this public repo (they show local paths and token tails);
// only results.json is written here.
// Reads the bootstrap URL from <home>/data/ui-url.txt in-process; the token is
// never printed or written (results strip query strings).
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { SECTION_IDS } from '../../../../../packages/web/src/sections.ts';
import { formatRoute } from '../../../../../packages/web/src/router.ts';

const HOME = process.env.SWEEP_HOME;
const PROJECT = process.env.SWEEP_PROJECT ?? '';
if (!HOME) throw new Error('set SWEEP_HOME');
const OUT = new URL('.', import.meta.url).pathname;
const SHOTS = process.env.SWEEP_SHOTS;
if (!SHOTS) throw new Error('set SWEEP_SHOTS to a folder outside the repo');
mkdirSync(SHOTS, { recursive: true });
const uiUrl = readFileSync(join(HOME, 'data', 'ui-url.txt'), 'utf8').trim();
const origin = new URL(uiUrl).origin;
const strip = (s) => String(s).replace(/\?[^\s]*/g, '?REDACTED').replaceAll(HOME, '<home>');

const VIEWPORTS = [{ name: '1440', width: 1440, height: 900 }, { name: '390', width: 390, height: 844, isMobile: true, hasTouch: true }];
const THEMES = ['dark', 'light'];
const routes = SECTION_IDS.map((section) => ({ section, hash: formatRoute({ section, projectId: PROJECT }) }));

const results = [];
const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
try {
  // The bootstrap link is one-time: sign in once, reuse the session cookie everywhere.
  const boot = await browser.newContext();
  const bootPage = await boot.newPage();
  await bootPage.goto(uiUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await bootPage.waitForTimeout(2500);
  const storageState = await boot.storageState();
  await boot.close();
  for (const vp of VIEWPORTS) {
    for (const theme of THEMES) {
      const ctx = await browser.newContext({ storageState, viewport: { width: vp.width, height: vp.height }, isMobile: vp.isMobile ?? false, hasTouch: vp.hasTouch ?? false });
      await ctx.addInitScript((t) => { try { localStorage.setItem('devweft-theme', t); } catch { /* ignore */ } }, theme);
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(strip(e).slice(0, 200)));
      page.on('console', (m) => { if (m.type() === 'error') errors.push(strip(m.text()).slice(0, 200)); });
      for (const r of routes) {
        errors.length = 0;
        await page.goto(`${origin}/${r.hash}`, { waitUntil: 'domcontentloaded' });
        await page.waitForTimeout(1800);
        const m = await page.evaluate(() => ({
          overflowX: document.documentElement.scrollWidth - window.innerWidth,
          height: document.documentElement.scrollHeight,
          failures: [...document.querySelectorAll('[aria-label="Request state"], [role="alert"]')].filter((e) => e.offsetParent !== null).length,
          heading: document.querySelector('main h1, h1')?.textContent?.trim().slice(0, 60) ?? '',
          signedOut: /not signed in to DevWeft/i.test(document.body.innerText),
          domTheme: document.documentElement.dataset.theme ?? '',
        }));
        const file = `${vp.name}-${theme}-${r.section}.jpg`;
        await page.screenshot({ path: join(SHOTS, file), type: 'jpeg', quality: 70 });
        const row = { viewport: vp.name, theme, section: r.section, hash: r.hash, file, ...m, errors: [...new Set(errors)] };
        results.push(row);
        console.log(`${vp.name} ${theme} ${r.section.padEnd(12)} overflowX=${m.overflowX} h=${m.height} failures=${m.failures} errors=${row.errors.length}`);
      }
      await ctx.close();
    }
  }
} finally {
  await browser.close();
}
writeFileSync(join(OUT, 'results.json'), `${JSON.stringify(results, null, 2)}\n`);
const bad = results.filter((r) => r.signedOut || r.overflowX > 1 || r.errors.length > 0 || r.failures > 0);
console.log(`\n${results.length} shots, ${bad.length} with overflow, errors or failure blocks`);
