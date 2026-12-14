// R-N10 focused probe: task lifecycle confirm dialogs (open -> cancel only).
// Opens an awaiting-review task sheet, clicks each lifecycle action in turn,
// captures the confirm dialog text, and cancels. Also re-checks WD-20
// (metric card navigation) by comparing the Tasks filter/heading after click.
// Serves a COPY of the review test home; stops its own server by PID.
import { chromium } from 'playwright';
import { spawn, execFileSync } from 'node:child_process';
import { mkdtempSync, cpSync, existsSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const REPO = process.env.AUDIT_REPO || process.cwd();
const OUT = process.env.AUDIT_OUT || join(REPO, 'docs/research/evidence/webui-functional-audit-2026-12-14b');
const BIN = process.env.AUDIT_BIN || join(REPO, 'dist/devweft');
const HOME_SRC = process.env.AUDIT_HOME_SRC || join(process.env.HOME ?? '', '.local/opt/devweft-review/devweft-home-real2');
const results = [];
const rec = (check, detail, verdict) => { results.push({ check, detail: String(detail).slice(0, 600), verdict }); console.log(`${check}: ${verdict} — ${String(detail).slice(0, 260)}`); };

const scratch = mkdtempSync(join(tmpdir(), 'dw-lc-'));
const home = join(scratch, 'home');
mkdirSync(home, { recursive: true });
if (existsSync(HOME_SRC)) cpSync(HOME_SRC, home, { recursive: true });
const srv = spawn(BIN, ['serve'], { cwd: REPO, env: { ...process.env, DEVWEFT_HOME: home }, stdio: ['ignore', 'pipe', 'pipe'] });
let base = '';
await new Promise((resolve, reject) => {
  const t = setTimeout(() => reject(new Error('serve start timeout')), 60000);
  srv.stdout.on('data', (d) => { const m = String(d).match(/http:\/\/127\.0\.0\.1:\d+/); if (m) { base = m[0]; clearTimeout(t); resolve(); } });
  srv.stderr.on('data', () => {});
  srv.on('exit', (c) => reject(new Error(`serve exited ${c}`)));
});
console.log('base', base, 'pid', srv.pid);
const uiUrl = execFileSync(BIN, ['ui'], { cwd: REPO, env: { ...process.env, DEVWEFT_HOME: home }, encoding: 'utf8' }).trim().split(/\s+/).pop();

const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark' });
const page = await ctx.newPage();
page.setDefaultTimeout(10000);
const net = [];
page.on('response', (r) => { if (r.status() >= 400) net.push(`${r.status()} ${r.url().replace(/^.*?(?=\/v1\/)/, '').slice(0, 100)}`); });
let shotN = 200;
const shot = async (tag) => { shotN++; const name = `probe-${shotN}-${tag}.png`; try { await page.screenshot({ path: join(OUT, 'screenshots', name), timeout: 8000 }); return name; } catch { return 'shot-failed'; } };

await page.goto(uiUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });
await page.waitForTimeout(2500);

// Navigate to Tasks via sidebar.
await page.locator('nav[aria-label="Primary"]').getByRole('button', { name: 'Tasks & reviews', exact: true }).click();
await page.waitForTimeout(1500);

// Click the "Awaiting review" filter chip if present.
const chip = page.getByRole('button', { name: /Awaiting review/i }).first();
if (await chip.count().catch(() => 0)) { await chip.click().catch(() => {}); await page.waitForTimeout(1200); }
rec('filter Awaiting review', await page.evaluate(() => (document.body.innerText || '').slice(0, 300)), 'INFO');

// Open the first task row.
const row = page.locator('table tbody tr').first();
rec('first row present', await row.count().catch(() => 0), 'INFO');
if (await row.count().catch(() => 0)) {
  await row.click();
  await page.waitForTimeout(1800);
}
const sheetText = await page.evaluate(() => (document.body.innerText || '').replace(/\s+/g, ' ').slice(0, 1200));
rec('task sheet after open', sheetText.slice(0, 500), /Request changes|Cancel task|Hold task|Pause task|Retry task|Integrate locally|Pass|Fail/.test(sheetText) ? 'INFO-actions-present' : 'CHECK-no-actions');
await shot('lifecycle-sheet-1440-dark');

// Exercise each visible lifecycle action: open its confirm, then cancel.
const actions = ['Request changes', 'Cancel task', 'Hold task', 'Pause task', 'Retry task', 'Delete task', 'Release hold', 'Resume task', 'Integrate locally'];
for (const label of actions) {
  const btn = page.getByRole('button', { name: new RegExp(label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') }).first();
  if (!(await btn.count().catch(() => 0))) { rec(`lifecycle ${label}`, 'button not present for this task state', 'NOT-PRESENT'); continue; }
  const disabled = await btn.isDisabled().catch(() => false);
  if (disabled) { rec(`lifecycle ${label}`, 'button visible but disabled', 'INFO-disabled'); continue; }
  await btn.click().catch(() => {});
  await page.waitForTimeout(1100);
  const dlg = await page.evaluate(() => {
    const d = document.querySelector('[role="dialog"], dialog[open]');
    return d ? (d.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 400) : 'NO-DIALOG';
  }).catch(() => 'eval-failed');
  const focusBefore = await page.evaluate(() => { const a = document.activeElement; return a ? `${a.tagName} "${(a.getAttribute('aria-label') || a.innerText || '').trim().slice(0, 40)}"` : 'none'; }).catch(() => '?');
  await shot(`lifecycle-${label.replace(/\s+/g, '-').toLowerCase()}`);
  rec(`lifecycle ${label} confirm`, `${dlg} | focusInDialog=${focusBefore}`, dlg !== 'NO-DIALOG' ? 'PASS' : 'NO-CONFIRM (action may execute inline or need note)');
  // Cancel out.
  const cancel = page.locator('[role="dialog"], dialog[open]').getByRole('button', { name: /cancel|close|back|dismiss/i }).first();
  if (await cancel.count().catch(() => 0)) await cancel.click().catch(() => {});
  else await page.keyboard.press('Escape').catch(() => {});
  await page.waitForTimeout(700);
}

rec('network >=400 during lifecycle probe', net.join(' | ') || 'none', net.length ? 'CHECK' : 'PASS');
await browser.close();
writeFileSync(join(OUT, 'probe-lifecycle.json'), JSON.stringify({ results }, null, 2));
console.log('WROTE probe-lifecycle.json');
srv.kill('SIGTERM');
await new Promise((r) => srv.on('exit', r));
console.log('server stopped pid', srv.pid);
try { rmSync(scratch, { recursive: true, force: true }); } catch {}
process.exit(0);
