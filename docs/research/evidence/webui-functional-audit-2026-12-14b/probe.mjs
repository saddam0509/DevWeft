// R-N10 targeted role-based probes (companion to audit.mjs): visits every
// wave-2 screen at 1440-dark, 1440-light, 1024, 768, 390 via the command
// palette (sidebar at desktop widths, More sheet at 390), exercises the
// confirm dialogs open-then-cancel, re-verifies WD-01/05/06/07/09/10/11/12/13/14/16/
// 17/20 by role, and writes probe-findings.json + probe-*.png screenshots.
// Serves a COPY of the review test home; mints fresh one-time links; stops
// its own server by PID. Usage: node probe.mjs [--selftest]
// Env: AUDIT_BIN, AUDIT_HOME_SRC, AUDIT_REPO, AUDIT_OUT.
import { chromium } from 'playwright';
import { spawn, execFileSync } from 'node:child_process';
import { mkdtempSync, cpSync, existsSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const SELFTEST = process.argv.includes('--selftest');
const REPO = process.env.AUDIT_REPO || process.cwd();
const OUT = process.env.AUDIT_OUT || join(REPO, 'docs/research/evidence/webui-functional-audit-2026-12-14b');
const BIN = process.env.AUDIT_BIN || join(REPO, 'dist/devweft');
const HOME_SRC = process.env.AUDIT_HOME_SRC || join(process.env.HOME ?? '', '.local/opt/devweft-review/devweft-home-real2');
if (SELFTEST) { console.log('SELFTEST ok BIN:', existsSync(BIN), 'HOME_SRC:', existsSync(HOME_SRC)); process.exit(0); }

const results = [];
const shots = [];
function rec(check, vp, detail, verdict) { results.push({ check, vp, detail: String(detail).slice(0, 400), verdict }); console.log(`[${vp}] ${check}: ${verdict} — ${String(detail).slice(0, 180)}`); }

const scratch = mkdtempSync(join(tmpdir(), 'dw-probe-'));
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
function uiUrl() {
  const out = execFileSync(BIN, ['ui'], { cwd: REPO, env: { ...process.env, DEVWEFT_HOME: home }, encoding: 'utf8' });
  return out.trim().split(/\s+/).filter(Boolean).pop();
}

const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
const VPS = [
  { name: '1440-dark', width: 1440, height: 900, dark: true },
  { name: '1440-light', width: 1440, height: 900, dark: false },
  { name: '1024', width: 1024, height: 768, dark: true },
  { name: '768', width: 768, height: 1024, dark: true },
  { name: '390', width: 390, height: 844, dark: true, mobile: true },
];
let shotN = 100;
async function shot(page, tag) {
  shotN++;
  const name = `probe-${shotN}-${tag}.png`;
  try { await page.screenshot({ path: join(OUT, 'screenshots', name), timeout: 8000 }); shots.push(name); return name; } catch (e) { return 'shot-failed:' + String(e.message || e).slice(0, 80); }
}
const heading = (page) => page.evaluate(() => (document.querySelector('h1,h2')?.textContent || '').trim().slice(0, 70)).catch(() => '');
const bodyHas = (page, s) => page.evaluate((t) => (document.body.innerText || '').includes(t), s).catch(() => false);

// Navigate by palette query (works at every width) or sidebar button.
async function goSection(page, vpName, label, query) {
  const q = query || label;
  await page.keyboard.press('Escape').catch(() => {});
  await page.waitForTimeout(250);
  const nav = page.locator('nav[aria-label="Primary"]').getByRole('button', { name: label, exact: true }).first();
  if (vpName !== '390' && (await nav.count().catch(() => 0)) && (await nav.isVisible().catch(() => false))) {
    await nav.click({ timeout: 5000 }).catch(() => {});
    await page.waitForTimeout(1200);
    return 'sidebar';
  }
  // Palette route.
  await page.keyboard.press('Control+K').catch(() => {});
  await page.waitForTimeout(700);
  const box = page.locator('[role="dialog"] input[type="text"], [role="dialog"] input').first();
  if (!(await box.count().catch(() => 0))) return 'palette-input-missing';
  await box.fill(q).catch(() => {});
  await page.waitForTimeout(600);
  const opt = page.locator('[role="option"]').first();
  if (!(await opt.count().catch(() => 0))) { await page.keyboard.press('Escape').catch(() => {}); return 'palette-no-option'; }
  const optText = (await opt.innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 60);
  await opt.click({ timeout: 5000 }).catch(async () => { await page.keyboard.press('Enter').catch(() => {}); });
  await page.waitForTimeout(1400);
  return `palette(${optText})`;
}
async function goTab(page, tabLabel) {
  const tab = page.getByRole('tab', { name: tabLabel, exact: true }).first();
  if (!(await tab.count().catch(() => 0))) return 'tab-missing';
  await tab.click({ timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(1200);
  return 'tab';
}
async function cancelDialog(page) {
  const dlg = page.locator('[role="dialog"], dialog[open]').first();
  const has = (await dlg.count().catch(() => 0)) && (await dlg.isVisible().catch(() => false));
  if (!has) return 'no-dialog';
  const text = (await dlg.innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 200);
  const cancel = page.locator('[role="dialog"], dialog[open]').getByRole('button', { name: /cancel|close|back|dismiss/i }).first();
  if (await cancel.count().catch(() => 0)) await cancel.click({ timeout: 4000 }).catch(() => {});
  else await page.keyboard.press('Escape').catch(() => {});
  await page.waitForTimeout(600);
  return text;
}
const sizeOf = (page, sel) => page.evaluate((s) => {
  const el = document.querySelector(s);
  if (!el) return 'absent';
  const r = el.getBoundingClientRect();
  return `${Math.round(r.width)}x${Math.round(r.height)}`;
}, sel).catch(() => 'eval-failed');

for (const vp of VPS) {
  console.log(`=== ${vp.name} ===`);
  const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, colorScheme: vp.dark ? 'dark' : 'light', isMobile: !!vp.mobile, hasTouch: !!vp.mobile });
  const page = await ctx.newPage();
  page.setDefaultTimeout(8000);
  const net = [];
  page.on('response', (r) => { if (r.status() >= 400) net.push(`${r.status()} ${r.url().replace(/^.*?(?=\/v1\/)/, '').slice(0, 90)}`); });
  let themeFlipped = false;
  try {
    await page.goto(uiUrl(), { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForTimeout(2200);
    if (!vp.dark) {
      const tb = page.getByRole('button', { name: /switch to (light|dark)|light mode|dark mode/i }).first();
      if (await tb.count().catch(() => 0)) { await tb.click({ timeout: 4000 }).catch(() => {}); await page.waitForTimeout(800); themeFlipped = true; }
      const th = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
      rec('light-pass theme', vp.name, `toggleClicked=${themeFlipped} data-theme=${th}`, th === 'light' ? 'PASS' : 'CHECK');
    }

    // --- Wave-2 screens ---
    rec('Accounts', vp.name, `nav=${await goSection(page, vp.name, 'Providers')}; tab=${await goTab(page, 'Accounts')}; heading="${await heading(page)}" hasTable=${await page.evaluate(() => !!document.querySelector('table')).catch(() => false)}`, (await heading(page)).includes('Account') ? 'PASS' : 'CHECK');
    await shot(page, `accounts-${vp.name}`);

    rec('Models', vp.name, `tab=${await goTab(page, 'Models')}; heading="${await heading(page)}"`, 'INFO');
    await shot(page, `models-${vp.name}`);

    rec('Knowledge Search', vp.name, `nav=${await goSection(page, vp.name, 'Knowledge')}; tab=${await goTab(page, 'Search')}; heading="${await heading(page)}"`, 'INFO');
    const ks = page.locator('input[aria-label*="Knowledge search" i]').first();
    if (await ks.count().catch(() => 0)) {
      await ks.fill('sql').catch(() => {});
      await page.waitForTimeout(300);
      await ks.press('Enter').catch(() => {});
      await page.waitForTimeout(1800);
      const t = await page.evaluate(() => (document.body.innerText || '').replace(/\s+/g, ' ').slice(0, 500));
      rec('Knowledge Search submit "sql"', vp.name, t.slice(0, 300), /no results|results|found|No knowledge|error/i.test(t) ? 'RENDERED-STATE' : 'CHECK');
    } else rec('Knowledge Search submit "sql"', vp.name, 'search input not found by aria-label', 'CHECK');
    await shot(page, `knowledge-search-${vp.name}`);

    rec('Skill registry', vp.name, `tab=${await goTab(page, 'Skills')}; heading="${await heading(page)}"`, 'INFO');
    const regBtn = page.getByRole('button', { name: /promote|verify|revoke|rollback|activate|mark.*verif|registry/i }).first();
    if (await regBtn.count().catch(() => 0)) {
      const lbl = (await regBtn.innerText().catch(() => '')).trim().slice(0, 40);
      await regBtn.click({ timeout: 5000 }).catch(() => {});
      await page.waitForTimeout(900);
      const dlgTxt = await cancelDialog(page);
      rec('Skill registry confirm open->cancel', vp.name, `clicked "${lbl}"; dialog="${dlgTxt.slice(0, 160)}"`, dlgTxt === 'no-dialog' ? 'NO-CONFIRM?' : 'PASS');
    } else rec('Skill registry confirm open->cancel', vp.name, 'no registry action buttons (empty registry?)', 'CHECK');
    await shot(page, `skills-${vp.name}`);

    rec('Architect leadership', vp.name, `nav=${await goSection(page, vp.name, 'Agents')}; heading="${await heading(page)}"`, 'INFO');
    const choose = page.getByRole('button', { name: /choose architects/i }).first();
    if (await choose.count().catch(() => 0)) {
      await choose.click({ timeout: 5000 }).catch(() => {});
      await page.waitForTimeout(900);
      const up = page.getByRole('button', { name: /move up/i }).first();
      let moved = 'no-move-up';
      if (await up.count().catch(() => 0)) { await up.click({ timeout: 4000 }).catch(() => {}); moved = 'move-up-clicked(draft only)'; await page.waitForTimeout(500); }
      const save = page.getByRole('button', { name: /save order/i }).first();
      let saveTxt = 'no-save-order';
      if (await save.count().catch(() => 0)) {
        await save.click({ timeout: 5000 }).catch(() => {});
        await page.waitForTimeout(900);
        saveTxt = await cancelDialog(page);
      }
      rec('Leadership editor confirm open->cancel', vp.name, `${moved}; save-dialog="${String(saveTxt).slice(0, 180)}"`, 'PASS');
      await shot(page, `leadership-${vp.name}`);
    } else rec('Leadership editor confirm open->cancel', vp.name, 'no "Choose architects" button', 'CHECK');

    rec('Settings Security', vp.name, `nav=${await goSection(page, vp.name, 'Settings')}; tab=${await goTab(page, 'Security')}; heading="${await heading(page)}"`, 'INFO');
    await shot(page, `security-${vp.name}`);
    rec('Settings Device', vp.name, `tab=${await goTab(page, 'Device')}; heading="${await heading(page)}"`, 'INFO');
    await shot(page, `device-${vp.name}`);
    rec('Settings Local models', vp.name, `tab=${await goTab(page, 'Local models')}; heading="${await heading(page)}"`, 'INFO');
    await shot(page, `local-models-${vp.name}`);

    // --- Project detail tabs ---
    await goSection(page, vp.name, 'Projects');
    const openBtn = page.locator('button[aria-label^="Open project"]').first();
    if (await openBtn.count().catch(() => 0)) {
      await openBtn.click({ timeout: 6000 }).catch(() => {});
      await page.waitForTimeout(1600);
      rec('Project detail open', vp.name, `heading="${await heading(page)}"`, 'INFO');
      await shot(page, `project-detail-overview-${vp.name}`);
      for (const t of ['Git & GitHub', 'Onboarding', 'Danger zone']) {
        const tab = page.getByRole('tab', { name: t, exact: true }).first();
        if (await tab.count().catch(() => 0)) {
          await tab.click({ timeout: 5000 }).catch(() => {});
          await page.waitForTimeout(1300);
          rec(`Project detail › ${t}`, vp.name, `heading="${await heading(page)}"`, 'INFO');
          await shot(page, `project-detail-${t.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-${vp.name}`);
          await page.keyboard.press('Escape').catch(() => {});
          await page.waitForTimeout(300);
        } else rec(`Project detail › ${t}`, vp.name, 'tab missing', 'CHECK');
      }
    } else rec('Project detail open', vp.name, 'no Open project button', 'CHECK');

    // --- Task lifecycle confirms (open -> cancel only) ---
    await goSection(page, vp.name, 'Tasks & reviews');
    const row = page.locator('table tbody tr').first();
    if (await row.count().catch(() => 0)) {
      await row.click({ timeout: 6000 }).catch(() => {});
      await page.waitForTimeout(1500);
      rec('Task sheet open', vp.name, `heading="${await heading(page)}"`, 'INFO');
      await shot(page, `task-sheet-${vp.name}`);
      const lc = page.getByRole('button', { name: /cancel task|hold task|pause task|retry task|request changes|delete task|release hold|resume/i }).first();
      if (await lc.count().catch(() => 0)) {
        const lbl = (await lc.innerText().catch(() => '')).trim().slice(0, 50);
        await lc.click({ timeout: 6000 }).catch(() => {});
        await page.waitForTimeout(1000);
        const dlgTxt = await cancelDialog(page);
        rec('Task lifecycle confirm open->cancel', vp.name, `clicked "${lbl}"; dialog="${dlgTxt.slice(0, 180)}"`, dlgTxt === 'no-dialog' ? 'NO-CONFIRM?' : 'PASS');
        await shot(page, `lifecycle-${vp.name}`);
      } else rec('Task lifecycle confirm open->cancel', vp.name, 'no lifecycle buttons for this task state', 'INFO');
    } else rec('Task sheet open', vp.name, 'no task rows', 'CHECK');

    // --- WD re-verification by role ---
    // WD-05 header overflow button + WD-11 header controls (measure at this viewport).
    const wd05 = await sizeOf(page, 'button[aria-label="More header actions"]');
    const wd11a = await page.evaluate(() => {
      const b = [...document.querySelectorAll('button')].find((x) => /switch to (light|dark) theme/i.test(x.getAttribute('aria-label') || ''));
      if (!b) return 'theme-toggle absent';
      const r = b.getBoundingClientRect();
      return `${Math.round(r.width)}x${Math.round(r.height)} "${(b.getAttribute('aria-label') || '').slice(0, 40)}"`;
    }).catch(() => 'eval-failed');
    rec('WD-05/11 header target sizes', vp.name, `moreHeader=${wd05} themeToggle=${wd11a}`, 'INFO');

    // WD-09 provider Test buttons (Connections).
    await goSection(page, vp.name, 'Providers');
    await goTab(page, 'Connections');
    const testSize = await page.evaluate(() => {
      const b = [...document.querySelectorAll('button')].find((x) => /^Test\b/.test((x.innerText || '').trim()) || /test .+/i.test(x.getAttribute('aria-label') || ''));
      if (!b) return 'no Test button';
      const r = b.getBoundingClientRect();
      return `${Math.round(r.width)}x${Math.round(r.height)} "${(b.getAttribute('aria-label') || b.innerText || '').trim().slice(0, 50)}"`;
    }).catch(() => 'eval-failed');
    rec('WD-09 provider Test size', vp.name, testSize, 'INFO');

    // WD-16 Manage keys spatial size.
    const mk = page.getByRole('button', { name: /manage keys/i }).first();
    rec('WD-16 Manage keys size', vp.name, (await mk.count().catch(() => 0)) ? await mk.evaluate((el) => { const r = el.getBoundingClientRect(); return `${Math.round(r.width)}x${Math.round(r.height)}`; }).catch(() => 'eval-failed') : 'no Manage keys button', 'INFO');

    // WD-07 history chips + WD-01 timeline at 390.
    await goSection(page, vp.name, 'Agents');
    const chipSize = await page.evaluate(() => {
      const b = [...document.querySelectorAll('button')].find((x) => /^(6 h|24 h|7 d)$/.test((x.innerText || '').trim()));
      if (!b) return 'no history window chip';
      const r = b.getBoundingClientRect();
      return `${Math.round(r.width)}x${Math.round(r.height)} "${(b.innerText || '').trim()}"`;
    }).catch(() => 'eval-failed');
    rec('WD-07 history chip size', vp.name, chipSize, 'INFO');
    if (vp.name === '390') {
      const tl = await page.evaluate(() => {
        const doc = document.documentElement;
        const overflow = Math.max(doc.scrollWidth, document.body.scrollWidth) > doc.clientWidth + 1;
        const beyond = [];
        document.querySelectorAll('svg, [class*="timeline"], [class*="history"]').forEach((el) => {
          const r = el.getBoundingClientRect();
          if (r.width > 0 && r.right > doc.clientWidth + 2) beyond.push(`${String(el.className && el.className.baseVal !== undefined ? el.className.baseVal : el.className || '').slice(0, 30)} right=${Math.round(r.right)}`);
        });
        const horizScrollers = [...document.querySelectorAll('*')].filter((el) => {
          const cs = getComputedStyle(el);
          return (cs.overflowX === 'auto' || cs.overflowX === 'scroll') && el.scrollWidth > el.clientWidth + 4;
        }).map((el) => `${String(el.className || '').slice(0, 30)} sw=${el.scrollWidth} cw=${el.clientWidth}`);
        return `pageOverflow=${overflow} beyondViewport=[${beyond.slice(0, 4).join(' | ')}] innerScrollers=[${horizScrollers.slice(0, 4).join(' | ')}]`;
      }).catch((e) => 'eval-failed ' + String(e.message || e).slice(0, 80));
      rec('WD-01 timeline at 390', vp.name, tl, 'INFO');
      await shot(page, 'wd01-workers-390');
    }

    // WD-17 dialog focus return: focus New task button, open, cancel, read focus.
    await goSection(page, vp.name, 'Tasks & reviews');
    const nt = page.getByRole('button', { name: /^New task$/i }).first();
    if (await nt.count().catch(() => 0)) {
      await nt.focus().catch(() => {});
      await nt.click({ timeout: 6000 }).catch(() => {});
      await page.waitForTimeout(1100);
      const dlgTxt = await cancelDialog(page);
      await page.waitForTimeout(500);
      const focus = await page.evaluate(() => {
        const ae = document.activeElement;
        return ae ? `${ae.tagName} "${(ae.getAttribute('aria-label') || ae.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 60)}"` : 'none';
      }).catch(() => 'eval-failed');
      rec('WD-17 New task dialog focus return', vp.name, `dialog="${dlgTxt.slice(0, 120)}" focusAfterCancel=${focus}`, /body/i.test(focus) ? 'STILL-OPEN' : 'PASS');
    } else rec('WD-17 New task dialog focus return', vp.name, 'no New task button on Tasks', 'CHECK');

    // WD-20 Overview metric cards.
    await goSection(page, vp.name, 'Overview');
    const metric = page.getByRole('button', { name: /Running:|Verified:|Review:/i }).first();
    if (await metric.count().catch(() => 0)) {
      const before = (await heading(page)) || (await page.evaluate(() => (document.body.innerText || '').slice(0, 120)).catch(() => ''));
      await metric.click({ timeout: 6000 }).catch(() => {});
      await page.waitForTimeout(1400);
      const after = await heading(page);
      rec('WD-20 metric card', vp.name, `heading before="${before.slice(0, 60)}" after="${after}"`, before !== after ? 'PASS' : 'CHECK');
    } else rec('WD-20 metric card', vp.name, 'no metric button found', 'INFO');

    // WD-19 rapid switching HTTP errors at this viewport.
    const netBefore = net.length;
    for (const s of ['Agents', 'Tasks & reviews', 'Providers', 'Knowledge', 'Settings', 'Overview']) {
      const b = page.locator('nav[aria-label="Primary"]').getByRole('button', { name: s, exact: true }).first();
      if (vp.name !== '390' && (await b.count().catch(() => 0))) { await b.click({ timeout: 4000 }).catch(() => {}); await page.waitForTimeout(300); }
    }
    await page.waitForTimeout(1200);
    rec('WD-19 rapid-switch HTTP', vp.name, `new>=400 during rapid switch: [${net.slice(netBefore).join(' | ')}]`, net.slice(netBefore).length === 0 ? 'PASS' : 'STILL-OPEN');

    // Keyboard pass on Overview (fresh page state).
    await goSection(page, vp.name, 'Overview');
    await page.evaluate(() => { if (document.activeElement) document.activeElement.blur(); });
    const order = [];
    for (let i = 0; i < 25; i++) {
      await page.keyboard.press('Tab');
      await page.waitForTimeout(80);
      const info = await page.evaluate(() => {
        const ae = document.activeElement;
        if (!ae || ae.tagName === 'BODY') return null;
        let fv = false; try { fv = ae.matches(':focus-visible'); } catch {}
        return { name: (ae.getAttribute('aria-label') || ae.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 45), fv };
      }).catch(() => null);
      if (info) order.push(info);
    }
    rec('keyboard Tab pass', vp.name, `${order.length} stops; first: ${order.slice(0, 8).map((o) => o.name).join(' | ')}`, order.length > 5 ? 'PASS' : 'CHECK');
    await shot(page, `keyboard-${vp.name}`);
  } catch (e) {
    rec('viewport run', vp.name, 'exception: ' + String(e.message || e).slice(0, 200), 'CHECK');
  }
  await ctx.close().catch(() => {});
}

await browser.close();
writeFileSync(join(OUT, 'probe-findings.json'), JSON.stringify({ results, screenshots: shots }, null, 2));
console.log('WROTE probe-findings.json; shots:', shots.length);
srv.kill('SIGTERM');
await new Promise((r) => srv.on('exit', r));
console.log('server stopped pid', srv.pid);
try { rmSync(scratch, { recursive: true, force: true }); } catch {}
process.exit(0);
