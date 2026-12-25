// Release media (README, website): screenshots, GIF frames and a WebM tour
// of a seeded demo home (scripts/demo/seed.ts — fake data only).
// Agents and Connections are left out: they show the capturing machine's real CLIs and gateways.
// Run: MEDIA_HOME=<seeded demo home> MEDIA_OUT=<dir outside the repo> node scripts/demo/capture-media.mjs
// The bootstrap URL is read in-process from <home>/data/ui-url.txt and never printed.
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, renameSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const HOME = process.env.MEDIA_HOME;
const OUT = process.env.MEDIA_OUT;
if (!HOME || !OUT) throw new Error('set MEDIA_HOME and MEDIA_OUT');
const PROJECT = process.env.MEDIA_PROJECT ?? 'demo-alpha';
const TASK = process.env.MEDIA_TASK ?? 'alpha-05';
mkdirSync(join(OUT, 'frames'), { recursive: true });
const uiUrl = readFileSync(join(HOME, 'data', 'ui-url.txt'), 'utf8').trim();
const origin = new URL(uiUrl).origin;
const p = (path) => `${origin}/#/p/${PROJECT}${path}`;

const SHOTS = [
  ['overview', p('/overview')],
  ['tasks', p('/tasks')],
  ['task-changes', p(`/tasks/${TASK}/changes`)],
  ['task-activity', p(`/tasks/${TASK}/activity`)],
  ['reviews', p('/reviews')],
  ['chat-spec', p('/chat')],
  ['activity', p('/activity')],
  ['knowledge', `${origin}/#/knowledge`],
  ['learn', `${origin}/#/learn`],
  ['device', `${origin}/#/settings/device`],
];

const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
try {
  const boot = await browser.newContext();
  const bootPage = await boot.newPage();
  await bootPage.goto(uiUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await bootPage.waitForTimeout(2500);
  if (/not signed in to DevWeft/i.test(await bootPage.evaluate(() => document.body.innerText))) throw new Error('bootstrap link already used: restart the controller');
  const storageState = await boot.storageState();
  await boot.close();

  const shoot = async (theme, vp, list, suffix) => {
    const ctx = await browser.newContext({ storageState, viewport: vp, deviceScaleFactor: 2, colorScheme: theme });
    await ctx.addInitScript((t) => { try { localStorage.setItem('devweft-theme', t); } catch { /* ignore */ } }, theme);
    const page = await ctx.newPage();
    for (const [name, url] of list) {
      await page.goto(url, { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(2200);
      await page.mouse.move(vp.width - 5, vp.height - 5);
      await page.screenshot({ path: join(OUT, `${name}${suffix}.png`) });
      console.log(`shot ${name}${suffix}`);
    }
    await ctx.close();
  };
  await shoot('dark', { width: 1440, height: 900 }, SHOTS, '');
  await shoot('light', { width: 1440, height: 900 }, SHOTS.slice(0, 3), '-light');
  await shoot('dark', { width: 390, height: 844 }, SHOTS.slice(0, 3), '-mobile');

  // Tour: frames for the GIF and a WebM for the website, same path.
  const ctx = await browser.newContext({ storageState, viewport: { width: 1280, height: 800 }, recordVideo: { dir: join(OUT, 'video'), size: { width: 1280, height: 800 } } });
  await ctx.addInitScript(() => { try { localStorage.setItem('devweft-theme', 'dark'); } catch { /* ignore */ } });
  const page = await ctx.newPage();
  let n = 0;
  const frame = async (hold = 1) => { for (let i = 0; i < hold; i += 1) await page.screenshot({ path: join(OUT, 'frames', `${String(n++).padStart(3, '0')}.png`) }); };
  const visit = async (url, hold) => { await page.goto(url, { waitUntil: 'domcontentloaded' }); await page.waitForTimeout(1800); await frame(hold); };
  await visit(p('/overview'), 4);
  await visit(p('/tasks'), 3);
  const row = page.locator('tr.task-row', { hasText: TASK }).first();
  if (await row.count()) { await row.click(); await page.waitForTimeout(1800); await frame(3); }
  const changes = page.locator('#task-tab-changes');
  if (await changes.count()) { await changes.click(); await page.waitForTimeout(1500); await frame(4); }
  const activity = page.locator('#task-tab-activity');
  if (await activity.count()) { await activity.click(); await page.waitForTimeout(1500); await frame(3); }
  await visit(p('/reviews'), 3);
  await visit(p('/chat'), 3);
  await page.keyboard.press('Control+k'); await page.waitForTimeout(600); await page.keyboard.type('learn', { delay: 80 }); await page.waitForTimeout(600); await frame(3);
  await page.keyboard.press('Enter'); await page.waitForTimeout(1800); await frame(3);
  await ctx.close();
  const vids = readdirSync(join(OUT, 'video')).filter((f) => f.endsWith('.webm'));
  if (vids[0]) renameSync(join(OUT, 'video', vids[0]), join(OUT, 'tour.webm'));
  console.log(`frames ${n}, video ${vids.length ? 'tour.webm' : 'none'}`);
} finally {
  await browser.close();
}
