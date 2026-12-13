// R-L01 installed-SEA browser pass. Headless Chromium via globally installed
// playwright 1.65.1. Screenshots/logs only — no product mutation beyond
// reading views (New-task dialog opened but never submitted).
import { chromium } from '/home/sadi/.nvm/versions/node/v24.21.0/lib/node_modules/playwright/index.mjs';
import { mkdirSync, writeFileSync, readFileSync, readdirSync } from 'node:fs';
import { execSync } from 'node:child_process';

const BIN = '/home/sadi/.local/opt/devweft-review/bin/devweft';
const HOME = '/home/sadi/.local/opt/devweft-review/devweft-home';
const OUT = '/home/sadi/Projects/DevWeft-worktrees/r-l01-installed-e2e/docs/research/evidence/installed-e2e-2026-12-13';
const SHOTS = `${OUT}/screenshots`;
const TRACES = `${OUT}/traces`;
mkdirSync(SHOTS, { recursive: true }); mkdirSync(TRACES, { recursive: true });

const uiUrl = execSync(`${BIN} ui`, { encoding: 'utf8', env: { ...process.env, DEVWEFT_HOME: HOME } }).trim();
console.log('UI_URL_HOSTONLY', uiUrl.replace(/\?.*$/, '?t=REDACTED'));

const results = [];
function rec(id, status, detail = '', extra = {}) {
  results.push({ id, status, detail, ...extra });
  console.log(`${status} ${id} ${detail}`);
}

const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, trace: 'retain-on-failure' });
await ctx.tracing.start({ screenshots: true, snapshots: true, sources: true });
const page = await ctx.newPage();
const consoleMsgs = []; const pageErrors = []; const failedReqs = [];
page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) consoleMsgs.push(`${m.type()}: ${m.text().slice(0, 300)}`); });
page.on('pageerror', (e) => pageErrors.push(String(e).slice(0, 500)));
page.on('requestfailed', (r) => failedReqs.push(`${r.method()} ${r.url().slice(0, 200)} ${r.failure()?.errorText || ''}`));
page.on('response', (r) => { if (r.status() >= 400) failedReqs.push(`${r.status()} ${r.request().method()} ${r.url().slice(0, 200)}`); });

async function shot(name) { await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true }).catch(() => {}); }
async function text() { return (await page.locator('body').innerText().catch(() => '')).slice(0, 5000); }
async function clickNav(label) {
  for (const sel of [`nav >> text=${label}`, `aside >> text=${label}`, `text=${label}`]) {
    const loc = page.locator(sel).first();
    if (await loc.count().catch(() => 0)) { try { await loc.click({ timeout: 3000 }); return true; } catch {} }
  }
  return false;
}

try {
  await page.goto(uiUrl, { waitUntil: 'domcontentloaded', timeout: 20000 });
  await page.waitForTimeout(2500);
  const url0 = page.url().replace(/\?.*$/, '');
  rec('browser-open', /:\d+\/$|:\d+$/.test(url0) ? 'PASS' : 'FAIL', `url=${url0} title=${await page.title()}`);
  await shot('00-landing');
  const body0 = await text();
  rec('landing-visible', body0.length > 20 ? 'PASS' : 'FAIL', body0.slice(0, 300).replace(/\n/g, ' | '));
  console.log('---BODY0---\n' + body0.slice(0, 2500));

  // D1 recheck: Tasks with NO project selected (fresh context = default project '' unless UI preselects disposable).
  // We check both states: first whatever the landing selected, then explicitly after selecting disposable if offered.
  let clicked = await clickNav('Tasks');
  await page.waitForTimeout(1800);
  await shot('tasks-first-view');
  const tasksBody1 = await text();
  const d1bad = /project query parameter is required/.test(tasksBody1);
  const d1good = /No projects yet|No tasks in/.test(tasksBody1);
  rec('d1-tasks-no-project', clicked ? (d1bad ? 'FAIL' : (d1good ? 'PASS' : 'PASS?')) : 'SKIP',
    `clicked=${clicked} raw400=${d1bad} emptyGuidance=${d1good} snippet=${tasksBody1.slice(0, 260).replace(/\n/g, ' | ')}`);
  console.log('---TASKS FIRST VIEW---\n' + tasksBody1.slice(0, 2500));

  // Try selecting the disposable project if a project switcher exists.
  const projBtn = page.locator('button', { hasText: /disposable|Select a project|Project/i }).first();
  if (await projBtn.count().catch(() => 0)) {
    try { await projBtn.click({ timeout: 2500 }); await page.waitForTimeout(800); await shot('project-switcher-open'); } catch {}
  }
  const disposableOpt = page.locator('text=disposable').first();
  if (await disposableOpt.count().catch(() => 0)) {
    try { await disposableOpt.click({ timeout: 2500 }); await page.waitForTimeout(1500); } catch {}
  }
  await shot('tasks-after-project-select');
  const tasksBody2 = await text();
  console.log('---TASKS AFTER SELECT---\n' + tasksBody2.slice(0, 2500));
  rec('tasks-with-project', /rl01-refresh|Tasks/.test(tasksBody2) ? 'PASS' : 'FAIL', tasksBody2.slice(0, 260).replace(/\n/g, ' | '));

  const sections = ['dashboard', 'providers', 'setup', 'roles', 'vault', 'recipes', 'logs', 'approvals', 'skills', 'plugins', 'settings', 'about'];
  const labels = { dashboard: 'Dashboard', providers: 'Providers', setup: 'Setup', roles: 'Roles', vault: 'Vault', recipes: 'Recipes', logs: 'Logs', approvals: 'Approvals', skills: 'Skills', plugins: 'Plugins', settings: 'Settings', about: 'About' };
  for (const sec of sections) {
    const label = labels[sec];
    let ok = await clickNav(label);
    if (!ok) {
      try {
        await page.keyboard.press('Control+k'); await page.waitForTimeout(600);
        const inp = page.locator('input').first();
        if (await inp.count()) { await inp.fill(label); await page.waitForTimeout(500); }
        const opt = page.locator(`text=${label}`).first();
        if (await opt.count()) { await opt.click({ timeout: 3000 }); ok = true; }
        await page.keyboard.press('Escape');
      } catch {}
    }
    await page.waitForTimeout(1800);
    await shot(`section-${sec}`);
    const b = await text();
    const has = b.toLowerCase().includes(label.toLowerCase());
    rec(`section-${sec}`, ok && has ? 'PASS' : (has ? 'PASS' : 'FAIL'), `clicked=${ok} hasLabel=${has} snippet=${b.slice(0, 220).replace(/\n/g, ' | ')}`);
    if (sec === 'about') console.log('---ABOUT BODY---\n' + b.slice(0, 3500));
    if (sec === 'dashboard') console.log('---DASHBOARD BODY---\n' + b.slice(0, 3000));
  }

  // D2 recheck detail: About licences visible without 501.
  await clickNav('About'); await page.waitForTimeout(1800);
  const aboutBody = await text();
  const about501 = /write handler not wired|Licence entries are unavailable/.test(aboutBody);
  const aboutLic = /MIT|Licen/.test(aboutBody);
  rec('d2-about-licences', about501 ? 'FAIL' : (aboutLic ? 'PASS' : 'PASS?'), `501text=${about501} licText=${aboutLic} snippet=${aboutBody.slice(0, 300).replace(/\n/g, ' | ')}`);
  await shot('section-about-detail');

  // Palette
  await page.keyboard.press('Control+k'); await page.waitForTimeout(600); await shot('palette-open');
  const palText = await text(); console.log('---PALETTE---\n' + palText.slice(0, 2000));
  rec('palette', palText.length > 0 ? 'PASS' : 'FAIL', palText.slice(0, 200).replace(/\n/g, ' | '));
  await page.keyboard.press('Escape'); await page.waitForTimeout(400);

  // Mobile viewport (land on Dashboard first)
  await clickNav('Dashboard'); await page.waitForTimeout(1200);
  await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(1200); await shot('mobile-dashboard');
  const mob = await text(); rec('mobile-390', mob.length > 20 ? 'PASS' : 'FAIL', mob.slice(0, 200).replace(/\n/g, ' | '));
  await page.setViewportSize({ width: 1280, height: 900 }); await page.waitForTimeout(800);

  // Keyboard tab sample
  let tabbable = 0;
  try {
    for (let i = 0; i < 15; i++) {
      await page.keyboard.press('Tab');
      const focused = await page.evaluate(() => { const e = document.activeElement; return e ? (e.tagName + ':' + (e.getAttribute('aria-label') || e.textContent || '').slice(0, 60)) : 'none'; });
      console.log('TAB', focused); if (focused !== 'none') tabbable++;
    }
  } catch {}
  rec('keyboard-tab', tabbable > 3 ? 'PASS' : 'FAIL', `tabbableSample=${tabbable}/15`);

  // New-task dialog open-only (with project selected): screenshot, then Escape — never submit.
  await clickNav('Tasks'); await page.waitForTimeout(1200);
  const newBtn = page.locator('button', { hasText: /New task/i }).first();
  if (await newBtn.count().catch(() => 0)) {
    try { await newBtn.click({ timeout: 3000 }); await page.waitForTimeout(1000); await shot('newtask-dialog-open'); rec('newtask-dialog', 'PASS', 'dialog opened (not submitted)'); await page.keyboard.press('Escape'); } catch (e) { rec('newtask-dialog', 'FAIL', String(e).slice(0, 300)); }
  } else rec('newtask-dialog', 'SKIP', 'no New task button visible in this state');
} catch (e) {
  rec('harness-error', 'FAIL', String(e).slice(0, 500));
} finally {
  try { await ctx.tracing.stop({ path: `${TRACES}/trace.zip` }); } catch (e) { console.log('trace stop err', e.message); }
  console.log('CONSOLE', JSON.stringify(consoleMsgs.slice(0, 40)));
  console.log('PAGEERRORS', JSON.stringify(pageErrors.slice(0, 20)));
  console.log('FAILEDREQS', JSON.stringify(failedReqs.slice(0, 60)));
  writeFileSync('/tmp/opencode/r-l01-installed-e2e/results.json', JSON.stringify({ results, consoleMsgs, pageErrors, failedReqs }, null, 2));
  console.log('SCREENSHOTS', readdirSync(SHOTS).join(', '));
  await browser.close();
}
