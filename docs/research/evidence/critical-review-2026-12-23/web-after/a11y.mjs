// Keyboard-only and reduced-motion sweep (web-tui-ux-polish 3.2): every
// section at 1440 and 390 under prefers-reduced-motion: reduce. Tabs
// through the page and records whether each focused control shows a
// visible focus indicator and whether focus reaches the page content;
// lists running animations that move anything other than opacity.
// Run: SWEEP_HOME=<devweft home> SWEEP_PROJECT=<id> node a11y.mjs
import { chromium } from 'playwright';
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SECTION_IDS } from '../../../../../packages/web/src/sections.ts';
import { formatRoute } from '../../../../../packages/web/src/router.ts';

const OUT = dirname(fileURLToPath(import.meta.url));
const HOME = process.env.SWEEP_HOME;
const PROJECT = process.env.SWEEP_PROJECT ?? '';
if (!HOME) throw new Error('set SWEEP_HOME');
const uiUrl = readFileSync(join(HOME, 'data', 'ui-url.txt'), 'utf8').trim();
const origin = new URL(uiUrl).origin;
const TABS = 40;

const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
const results = [];
try {
  const boot = await browser.newContext();
  const bootPage = await boot.newPage();
  await bootPage.goto(uiUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await bootPage.waitForTimeout(2500);
  if (/not signed in to DevWeft/i.test(await bootPage.evaluate(() => document.body.innerText))) throw new Error('bootstrap link already used: restart the controller for a fresh ui-url.txt');
  const storageState = await boot.storageState();
  await boot.close();
  for (const vp of [{ name: '1440', width: 1440, height: 900 }, { name: '390', width: 390, height: 844 }]) {
    const ctx = await browser.newContext({ storageState, viewport: vp, reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    for (const section of SECTION_IDS) {
      await page.goto(`${origin}/${formatRoute({ section, projectId: PROJECT })}`, { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(1500);
      // Movement under reduced motion: running animations on anything but opacity.
      const moving = await page.evaluate(() => document.getAnimations()
        .filter((a) => a.playState === 'running')
        .flatMap((a) => {
          const props = new Set((a.effect?.getKeyframes?.() ?? []).flatMap((k) => Object.keys(k).filter((p) => !['offset', 'easing', 'composite', 'computedOffset', 'opacity'].includes(p))));
          const t = a.effect?.target;
          const dur = Number(a.effect?.getComputedTiming?.().duration ?? 0);
          return props.size > 0 && dur > 20 ? [`${t?.className?.toString?.().slice(0, 40) ?? '?'}: ${[...props].join(',')}`] : [];
        }));
      await page.mouse.move(0, 0);
      await page.evaluate(() => { if (document.activeElement instanceof HTMLElement) document.activeElement.blur(); window.scrollTo(0, 0); });
      const stops = [];
      for (let i = 0; i < TABS; i += 1) {
        await page.keyboard.press('Tab');
        stops.push(await page.evaluate(() => {
          const el = document.activeElement;
          if (!el || el === document.body) return { tag: 'body', visible: false, inMain: false, label: '' };
          const cs = getComputedStyle(el);
          const ring = (parseFloat(cs.outlineWidth) > 0 && cs.outlineStyle !== 'none') || (cs.boxShadow !== 'none' && cs.boxShadow !== '');
          const r = el.getBoundingClientRect();
          return {
            tag: el.tagName.toLowerCase(),
            visible: ring && r.width > 0 && r.height > 0,
            inMain: !!el.closest('main, #main-content'),
            label: (el.getAttribute('aria-label') ?? el.textContent ?? '').trim().slice(0, 30),
          };
        }));
      }
      const focusable = stops.filter((s) => s.tag !== 'body');
      const noRing = [...new Set(focusable.filter((s) => !s.visible).map((s) => `${s.tag} "${s.label}"`))];
      const row = { viewport: vp.name, section, stops: focusable.length, reachedMain: focusable.some((s) => s.inMain), noRing, moving: [...new Set(moving)] };
      results.push(row);
      console.log(`${vp.name} ${section.padEnd(12)} stops=${row.stops} main=${row.reachedMain} noRing=${noRing.length} moving=${row.moving.length}`);
    }
    await ctx.close();
  }
} finally {
  await browser.close();
}
writeFileSync(join(OUT, 'a11y-results.json'), `${JSON.stringify(results, null, 2)}\n`);
const bad = results.filter((r) => r.stops === 0 || r.noRing.length > 0 || r.moving.length > 0 || !r.reachedMain);
console.log(`\n${results.length} pages, ${bad.length} with a focus or motion problem`);
for (const b of bad) console.log(`  ${b.viewport} ${b.section}: noRing=${JSON.stringify(b.noRing)} moving=${JSON.stringify(b.moving)} reachedMain=${b.reachedMain}`);
