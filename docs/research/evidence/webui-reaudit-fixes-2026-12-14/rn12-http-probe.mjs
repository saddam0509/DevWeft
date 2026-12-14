// R-N12 follow-up: capture the FULL urls of HTTP>=400 responses and
// the active element after inline-cancel clicks, against a scratch
// controller serving the current build. Mirrors probe.mjs setup.
import { chromium } from 'playwright';
import { spawn, execFileSync } from 'node:child_process';
import { mkdtempSync, cpSync, existsSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const REPO = process.cwd();
const BIN = join(REPO, 'dist/devweft');
const HOME_SRC = join(process.env.HOME ?? '', '.local/opt/devweft-review/devweft-home-real2');
const scratch = mkdtempSync(join(tmpdir(), 'dw-rn12-'));
const home = join(scratch, 'home');
mkdirSync(home, { recursive: true });
if (existsSync(HOME_SRC)) cpSync(HOME_SRC, home, { recursive: true });
console.log('scratch home:', home);
const srv = spawn(BIN, ['serve'], { cwd: REPO, env: { ...process.env, DEVWEFT_HOME: home }, stdio: ['ignore', 'pipe', 'pipe'] });
let base = '';
await new Promise((resolve, reject) => {
  const t = setTimeout(() => reject(new Error('serve start timeout')), 60000);
  srv.stdout.on('data', (d) => { const m = String(d).match(/http:\/\/127\.0\.0\.1:\d+/); if (m) { base = m[0]; clearTimeout(t); resolve(); } });
  srv.stderr.on('data', () => {});
  srv.on('exit', (c) => reject(new Error(`serve exited ${c}`)));
});
console.log('serve base:', base, 'pid', srv.pid);
const uiUrl = execFileSync(BIN, ['ui'], { cwd: REPO, env: { ...process.env, DEVWEFT_HOME: home }, encoding: 'utf8' }).trim().split(/\s+/).filter(Boolean).pop();

const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
const page = await ctx.newPage();
page.setDefaultTimeout(8000);
const bad = [];
page.on('response', (r) => { if (r.status() >= 400) bad.push({ status: r.status(), url: r.url() }); });
await page.goto(uiUrl, { waitUntil: 'load' });
await page.waitForTimeout(2500);

async function nav(area) {
  await page.evaluate(() => { document.querySelectorAll('[role="dialog"], .sheet-overlay').forEach((e) => e.remove?.()); });
  const more = page.getByRole('button', { name: 'More', exact: true }).first();
  if (await more.count().catch(() => 0) && await more.isVisible().catch(() => false)) { await more.click().catch(() => {}); await page.waitForTimeout(500); }
  const btn = page.getByRole('button', { name: area, exact: true }).first();
  if (await btn.count().catch(() => 0)) { await btn.click().catch(() => {}); await page.waitForTimeout(1200); }
}
async function activeDesc(label) {
  const d = await page.evaluate(() => {
    const a = document.activeElement;
    return a ? `${a.tagName} "${(a.getAttribute('aria-label') || a.textContent || '').trim().slice(0, 60)}"` : '(none)';
  }).catch(() => '?');
  console.log(`${label}: activeElement=${d}`);
  return d;
}

// Fast 390 sweep like audit.mjs index clicking roughly does.
bad.length = 0;
for (const area of ['Overview', 'Agents', 'Tasks & reviews', 'Providers', 'Knowledge', 'Settings', 'Projects', 'Activity']) {
  await nav(area);
  await page.waitForTimeout(250);
}
await page.waitForTimeout(2000);
console.log('--- HTTP>=400 during rapid nav ---');
for (const b of bad) console.log(` ${b.status} ${b.url}`);
console.log(`(total ${bad.length})`);

// Leadership editor cancel (canWrite may be false in this session).
bad.length = 0;
await nav('Agents');
const choose = page.getByRole('button', { name: 'Choose architects', exact: true }).first();
console.log('Choose architects present:', await choose.count().catch(() => 0));
if (await choose.count().catch(() => 0)) {
  await choose.click().catch(() => {});
  await page.waitForTimeout(600);
  await activeDesc('after Choose architects');
  const cancel = page.getByRole('button', { name: 'Cancel', exact: true }).first();
  console.log('editor Cancel present:', await cancel.count().catch(() => 0));
  if (await cancel.count().catch(() => 0)) { await cancel.click().catch(() => {}); await page.waitForTimeout(600); await activeDesc('after editor Cancel'); }
  // Save -> confirm -> Cancel
  if (await choose.count().catch(() => 0)) {
    await choose.click().catch(() => {});
    await page.waitForTimeout(500);
    const save = page.getByRole('button', { name: 'Save order', exact: true }).first();
    if (await save.count().catch(() => 0)) {
      await save.click().catch(() => {});
      await page.waitForTimeout(500);
      await activeDesc('after Save order (confirm open)');
      const cc = page.getByRole('button', { name: 'Cancel', exact: true }).first();
      if (await cc.count().catch(() => 0)) { await cc.click().catch(() => {}); await page.waitForTimeout(600); await activeDesc('after confirm Cancel'); }
    }
  }
}

// Knowledge search submit (audit.mjs fills the search input + Enter).
// Navigation mirrors probe.mjs: palette at 390, then the Search tab.
bad.length = 0;
await page.keyboard.press('Escape').catch(() => {});
await page.waitForTimeout(250);
await page.keyboard.press('Control+K').catch(() => {});
await page.waitForTimeout(700);
const pbox = page.locator('[role="dialog"] input[type="text"], [role="dialog"] input').first();
await pbox.fill('Knowledge').catch(() => {});
await page.waitForTimeout(600);
const popt = page.locator('[role="option"]').first();
if (await popt.count().catch(() => 0)) await popt.click({ timeout: 5000 }).catch(async () => { await page.keyboard.press('Enter').catch(() => {}); });
await page.waitForTimeout(1400);
const ktab = page.getByRole('tab', { name: 'Search', exact: true }).first();
if (await ktab.count().catch(() => 0)) { await ktab.click({ timeout: 5000 }).catch(() => {}); await page.waitForTimeout(1200); }
let kinput = page.locator('input[aria-label*="Search" i], input[type="search"]').first();
console.log('knowledge input present:', await kinput.count().catch(() => 0));
if (await kinput.count().catch(() => 0)) {
  await kinput.click().catch(() => {});
  await page.keyboard.type('test', { delay: 20 }).catch(() => {});
  await page.waitForTimeout(400);
  await page.keyboard.press('Enter').catch(() => {});
  await page.waitForTimeout(2000);
}
console.log('--- HTTP>=400 on knowledge path ---');
for (const b of bad) console.log(` ${b.status} ${b.url}`);
console.log(`(total ${bad.length})`);

// Task sheet open + lifecycle menus (audit clicks every row/control)
bad.length = 0;
await nav('Tasks & reviews');
await page.waitForTimeout(1000);
const row = page.locator('table tbody tr').first();
if (await row.count().catch(() => 0)) { await row.click().catch(() => {}); await page.waitForTimeout(1500); }
const menus = page.getByRole('button', { name: /More actions for/ }).first();
console.log('More actions present:', await menus.count().catch(() => 0));
if (await menus.count().catch(() => 0)) { await menus.click().catch(() => {}); await page.waitForTimeout(800); }
console.log('--- HTTP>=400 on tasks path ---');
for (const b of bad) console.log(` ${b.status} ${b.url}`);
console.log(`(total ${bad.length})`);

// Vault remove cancel: palette -> Keys/Vault, Remove a row, Cancel.
bad.length = 0;
await page.keyboard.press('Escape').catch(() => {});
await page.waitForTimeout(250);
await page.keyboard.press('Control+K').catch(() => {});
await page.waitForTimeout(700);
const vbox = page.locator('[role="dialog"] input[type="text"], [role="dialog"] input').first();
await vbox.fill('Vault').catch(() => {});
await page.waitForTimeout(600);
const vopt = page.locator('[role="option"]').first();
if (await vopt.count().catch(() => 0)) await vopt.click({ timeout: 5000 }).catch(async () => { await page.keyboard.press('Enter').catch(() => {}); });
await page.waitForTimeout(1800);
const remove = page.getByRole('button', { name: /^Remove / }).first();
console.log('vault Remove present:', await remove.count().catch(() => 0));
if (await remove.count().catch(() => 0)) {
  await remove.click().catch(() => {});
  await page.waitForTimeout(500);
  await activeDesc('after Remove (confirm open)');
  const vc = page.getByRole('button', { name: /^Cancel$/ }).first();
  if (await vc.count().catch(() => 0)) { await vc.click().catch(() => {}); await page.waitForTimeout(600); await activeDesc('after vault Cancel'); }
}
console.log('--- HTTP>=400 on vault path ---');
for (const b of bad) console.log(` ${b.status} ${b.url}`);
console.log(`(total ${bad.length})`);

// Vault remove cancel at desktop width (the phone More sheet has no
// Keys entry; the restore path is width-independent and the unit
// tests pin the wiring).
await page.setViewportSize({ width: 1440, height: 900 }).catch(() => {});
await page.waitForTimeout(1500);
const canWrite = page.getByRole('button', { name: 'Choose architects', exact: true }).first();
console.log('desktop recheck agents nav:', await canWrite.count().catch(() => 0));
bad.length = 0;
await page.keyboard.press('Escape').catch(() => {});
await page.waitForTimeout(250);
await page.keyboard.press('Control+K').catch(() => {});
await page.waitForTimeout(700);
const vbox2 = page.locator('[role="dialog"] input[type="text"], [role="dialog"] input').first();
await vbox2.fill('Vault').catch(() => {});
await page.waitForTimeout(600);
const vopt2 = page.locator('[role="option"]').first();
console.log('desktop vault palette option:', (await vopt2.count().catch(() => 0)), (await vopt2.textContent().catch(() => '')).trim().slice(0, 80));
await vopt2.click({ timeout: 5000 }).catch(async () => { await page.keyboard.press('Enter').catch(() => {}); });
await page.waitForTimeout(2000);
const remove2 = page.getByRole('button', { name: /^Remove / }).first();
console.log('desktop vault Remove present:', await remove2.count().catch(() => 0));
if (await remove2.count().catch(() => 0)) {
  const removeLabel = (await remove2.getAttribute('aria-label').catch(() => '')) || '';
  await remove2.click().catch(() => {});
  await page.waitForTimeout(500);
  await activeDesc('after Remove (confirm open, desktop)');
  const vc2 = page.getByRole('button', { name: /^Cancel$/ }).first();
  if (await vc2.count().catch(() => 0)) { await vc2.click().catch(() => {}); await page.waitForTimeout(600); await activeDesc('after vault Cancel (desktop)'); console.log('remove label was:', removeLabel.trim()); }
}
console.log('--- HTTP>=400 on desktop vault path ---');
for (const b of bad) console.log(` ${b.status} ${b.url}`);
console.log(`(total ${bad.length})`);

await browser.close();
srv.kill('SIGTERM');
console.log('server stopped pid', srv.pid);
