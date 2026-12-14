// R-N10 Web UI re-audit after wave 2 (extends the R-N06 sweep): clicks every
// safe control in the DevWeft Web UI and records no-ops, errors, focus loss,
// overflow, clipping, target size and contrast. Adds the wave-2 screens
// (Accounts, Architect leadership, Project detail tabs, Knowledge Search,
// Skill registry, Models, Settings Security/Device/Local models, task
// lifecycle confirms) and probes re-verifying WD-01…WD-20 from R-N06.
//
// The audit serves a COPY of the review test home (never the owner's running
// controller). A fresh one-time UI link is minted per browser context and never
// written to disk. Destructive/consequential controls are opened then cancelled;
// vault secret fields are never filled with real secrets.
//
// Usage:
//   node audit.mjs --selftest   (parse check only)
//   node audit.mjs              (full run; spawns `dist/devweft serve` on a scratch home)
//
// Env: AUDIT_BIN, AUDIT_HOME_SRC, AUDIT_REPO, AUDIT_MAX_SHOTS, AUDIT_FULL_VPS
// Output: findings.json (raw) — analyst writes defects.md/README.md from it.

// Run from the repository root so `playwright` resolves from node_modules.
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
const MAX_SHOTS = Number(process.env.AUDIT_MAX_SHOTS || 110);
const FULL_VPS = (process.env.AUDIT_FULL_VPS || '1440-dark,1440-light,1024,768,390').split(',').map((s) => s.trim());

if (SELFTEST) {
  console.log('SELFTEST ok REPO exists:', existsSync(REPO), 'BIN:', existsSync(BIN), 'HOME_SRC:', existsSync(HOME_SRC), 'FULL_VPS:', FULL_VPS.join(','));
  process.exit(0);
}

const findings = [];
const exercised = [];
const skipped = [];
let shotCount = 0;
const shotPaths = [];

const slug = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'x';
const clean = (s) => String(s || '').trim().replace(/\s+/g, ' ').slice(0, 90);

async function maybeShot(page, name) {
  if (shotCount >= MAX_SHOTS) return null;
  const p = join(OUT, 'screenshots', `shot-${String(shotCount + 1).padStart(2, '0')}-${slug(name)}.png`);
  try { await page.screenshot({ path: p, timeout: 5000 }); shotCount++; shotPaths.push(p); return p; } catch { return null; }
}

// ---------- server lifecycle ----------
const scratch = mkdtempSync(join(tmpdir(), 'dw-audit-'));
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

// ---------- in-page helpers ----------
const SNAPSHOT_FN = `() => {
  const elInfo = (el) => {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    let role = el.getAttribute('role') || '';
    if (!role) role = el.tagName.toLowerCase() === 'button' ? 'button' : el.tagName.toLowerCase() === 'a' ? 'link' : el.tagName.toLowerCase();
    const name = (el.getAttribute('aria-label') || el.getAttribute('title') || (el.innerText || el.value || el.textContent || '')).trim().replace(/\\s+/g, ' ').slice(0, 80);
    return {
      tag: el.tagName.toLowerCase(), role, name,
      w: Math.round(r.width), h: Math.round(r.height), right: Math.round(r.right),
      disabled: el.disabled === true || el.getAttribute('aria-disabled') === 'true',
      visible: r.width > 0 && r.height > 0 && cs.display !== 'none' && cs.visibility !== 'hidden',
    };
  };
  const els = [...document.querySelectorAll('button, a[href], input, select, textarea, summary, [role="button"], [role="checkbox"], [role="switch"], [role="menuitem"], [role="tab"]')];
  const interactive = els.map(elInfo).filter((e) => e.visible);
  const ae = document.activeElement;
  const active = ae ? (ae.getAttribute('aria-label') || ae.innerText || ae.tagName || '').trim().replace(/\\s+/g, ' ').slice(0, 60) : '';
  const doc = document.documentElement;
  return {
    url: location.href, title: document.title,
    activeTag: ae ? ae.tagName.toLowerCase() : '', active,
    bodyTextLen: (document.body.innerText || '').length,
    horizOverflow: Math.max(doc.scrollWidth, document.body.scrollWidth) > doc.clientWidth + 1,
    scrollW: Math.max(doc.scrollWidth, document.body.scrollWidth), clientW: doc.clientWidth,
    interactive,
  };
}`;

async function snapshot(page) { return page.evaluate('(' + SNAPSHOT_FN + ')()'); }

// Selector used to re-locate the nth interactive element reliably.
const INTERACTIVE_SEL = 'button, a[href], input, select, textarea, summary, [role="button"], [role="checkbox"], [role="switch"], [role="menuitem"], [role="tab"]';
async function nthVisible(page, idx) {
  // Count visible interactives in-page each time (fresh index), then click that nth via locator filter.
  const count = await page.evaluate(({ sel }) => {
    let n = 0;
    document.querySelectorAll(sel).forEach((el) => {
      const r = el.getBoundingClientRect(); const cs = getComputedStyle(el);
      if (r.width > 0 && r.height > 0 && cs.display !== 'none' && cs.visibility !== 'hidden') n++;
    });
    return n;
  }, { sel: INTERACTIVE_SEL });
  if (idx >= count) return false;
  // Use locator nth over the full NodeList then verify by bounding box index among visible ones.
  const loc = page.locator(INTERACTIVE_SEL);
  // Walk: find the loc index whose visible-rank == idx.
  const visIdx = await page.evaluate(({ sel, want }) => {
    const els = [...document.querySelectorAll(sel)];
    let rank = -1;
    for (let i = 0; i < els.length; i++) {
      const el = els[i]; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el);
      if (r.width > 0 && r.height > 0 && cs.display !== 'none' && cs.visibility !== 'hidden') {
        rank++; if (rank === want) return i;
      }
    }
    return -1;
  }, { sel: INTERACTIVE_SEL, want: idx });
  if (visIdx < 0) return false;
  try { await loc.nth(visIdx).click({ timeout: 3500 }); return true; } catch { return false; }
}

async function contrastScan(page, ctxLabel, widthLabel) {
  const bad = await page.evaluate(() => {
    const parseRgb = (s) => { const m = s.match(/rgba?\\(([^)]+)\\)/); if (!m) return null; const p = m[1].split(',').map((x) => parseFloat(x)); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; };
    const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
    const ratio = (a, b) => { const l1 = lum(a), l2 = lum(b); return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05); };
    const bgOf = (el) => { let n = el; while (n) { const c = parseRgb(getComputedStyle(n).backgroundColor); if (c && c.a > 0.05) return c; n = n.parentElement; } return { r: 9, g: 14, b: 28, a: 1 }; };
    const out = []; const seen = new Set();
    document.querySelectorAll('button, a, span, p, h1, h2, h3, h4, td, th, label, li').forEach((el) => {
      if (el.children.length > 2) return;
      const txt = (el.innerText || '').trim(); if (!txt || txt.length > 120) return;
      const cs = getComputedStyle(el); const fg = parseRgb(cs.color); if (!fg) return;
      const r = ratio(fg, bgOf(el));
      const size = parseFloat(cs.fontSize || '16'); const bold = parseInt(cs.fontWeight || '400', 10) >= 700;
      const thr = size >= 24 || (size >= 18.66 && bold) ? 3.0 : 4.5;
      if (r < thr) { const k = txt.slice(0, 40) + '|' + Math.round(r * 10); if (!seen.has(k)) { seen.add(k); out.push({ text: txt.slice(0, 50), ratio: Math.round(r * 100) / 100, thr, size }); } }
    });
    return out.slice(0, 10);
  });
  for (const b of bad) findings.push({ id: '', page: ctxLabel, width: widthLabel, theme: 'current', control: `text "${b.text}" contrast ${b.ratio}:1`, expected: `contrast >= ${b.thr}:1`, actual: `computed ${b.ratio}:1 at ${b.size}px`, severity: 'minor', kind: 'contrast', evidence: '' });
  return bad;
}

async function staticScan(page, ctxLabel) {
  const snap = await snapshot(page);
  const wpx = snap.clientW;
  for (const e of snap.interactive) {
    if (!e.name) findings.push({ id: '', page: ctxLabel, width: String(wpx), theme: 'current', control: `${e.role} (no name) ${e.w}x${e.h}`, expected: 'accessible name', actual: 'no aria-label/text', severity: 'major', kind: 'no-name', evidence: '' });
    const min = wpx <= 430 ? 44 : 40;
    if (!e.disabled && e.w > 0 && (e.w < min || e.h < min)) findings.push({ id: '', page: ctxLabel, width: String(wpx), theme: 'current', control: `${e.role} "${e.name}" ${e.w}x${e.h}`, expected: `>= ${min}x${min} target`, actual: `${e.w}x${e.h}px`, severity: 'minor', kind: 'small-target', evidence: '' });
  }
  if (snap.horizOverflow) findings.push({ id: '', page: ctxLabel, width: String(wpx), theme: 'current', control: '(page)', expected: 'no horizontal overflow', actual: `scrollWidth ${snap.scrollW} > clientWidth ${snap.clientW}`, severity: 'major', kind: 'overflow', evidence: '' });
  const clipped = await page.evaluate(() => {
    const out = [];
    document.querySelectorAll('*').forEach((el) => {
      const cs = getComputedStyle(el);
      if (parseFloat(cs.borderTopWidth || '0') < 0.5) return;
      const pl = parseFloat(cs.paddingLeft || '0'), pr = parseFloat(cs.paddingRight || '0');
      if (pl < 8 || pr < 8) { const txt = (el.innerText || '').trim().replace(/\\s+/g, ' ').slice(0, 50); if (txt) out.push({ txt, pl: Math.round(pl), pr: Math.round(pr), cls: String(el.className || '').slice(0, 40) }); }
    });
    return out.slice(0, 6);
  });
  for (const c of clipped) findings.push({ id: '', page: ctxLabel, width: String(wpx), theme: 'current', control: `container "${c.txt}"`, expected: 'padding >= 8px', actual: `pl=${c.pl}px pr=${c.pr}px cls=${c.cls}`, severity: 'minor', kind: 'padding', evidence: '' });
  return snap;
}

async function closeOverlays(page) {
  for (let i = 0; i < 3; i++) {
    const has = await page.evaluate(() => !!document.querySelector('[class*="palette-overlay"], [class*="overlay"]')).catch(() => false);
    if (!has) return;
    try { await page.keyboard.press('Escape'); } catch {}
    await page.waitForTimeout(200);
  }
}

async function dismissDialog(page) {
  for (const label of ['Cancel', 'Close', 'Back', 'Dismiss']) {
    const loc = page.getByRole('button', { name: label, exact: false }).first();
    if ((await loc.count().catch(() => 0)) && (await loc.isVisible().catch(() => false))) {
      try { await loc.click({ timeout: 2000 }); return label; } catch {}
    }
  }
  try { await page.keyboard.press('Escape'); } catch {}
  await page.waitForTimeout(250);
  return 'escape';
}

// A fresh index-based click around one control index from a snapshot.
async function clickByIndex(page, log, ctxLabel, idx, displayName) {
  const before = await snapshot(page).catch(() => null);
  const netB = log.net.length, conB = log.console.length, errB = log.pageerr.length;
  const ok = await nthVisible(page, idx);
  await page.waitForTimeout(700);
  const after = await snapshot(page).catch(() => null);
  const net = log.net.slice(netB), con = log.console.slice(conB), perr = log.pageerr.slice(errB);
  const domChanged = !!(before && after && (before.bodyTextLen !== after.bodyTextLen || before.url !== after.url || JSON.stringify(before.interactive.map((i) => i.name)) !== JSON.stringify(after.interactive.map((i) => i.name))));
  const focusMoved = !!(before && after && (before.activeTag !== after.activeTag || before.active !== after.active));
  const focusLost = !!(after && before && after.activeTag === 'body' && before.activeTag !== 'body');
  exercised.push({ page: ctxLabel, control: displayName, outcome: ok ? 'activated' : 'click-failed', domChanged, focusMoved, focusLost, netErrors: net.length, consoleErrors: con.length, pageErrors: perr.length });
  if (!ok) { findings.push({ id: '', page: ctxLabel, width: '', theme: '', control: displayName, expected: 'control activates', actual: 'index click failed (timeout/intercepted)', severity: 'major', kind: 'click-failed', evidence: '' }); return; }
  if (!domChanged && net.length === 0 && !focusMoved) findings.push({ id: '', page: ctxLabel, width: '', theme: '', control: displayName, expected: 'visible reaction (DOM/network/focus)', actual: 'no-op: no DOM change, focus unchanged', severity: 'major', kind: 'noop', evidence: '' });
  if (focusLost) findings.push({ id: '', page: ctxLabel, width: '', theme: '', control: displayName, expected: 'focus retained/moved to new content', actual: 'focus lost to <body>', severity: 'minor', kind: 'focus-lost', evidence: '' });
  for (const n of net) findings.push({ id: '', page: ctxLabel, width: '', theme: '', control: displayName, expected: '2xx', actual: `HTTP ${n.status} ${n.url}`, severity: n.status >= 500 ? 'blocker' : 'major', kind: 'http', evidence: '' });
  for (const c of con) findings.push({ id: '', page: ctxLabel, width: '', theme: '', control: displayName, expected: 'no console errors', actual: c, severity: 'minor', kind: 'console', evidence: '' });
  for (const c of perr) findings.push({ id: '', page: ctxLabel, width: '', theme: '', control: displayName, expected: 'no page errors', actual: c, severity: 'major', kind: 'pageerror', evidence: '' });
}

const DESTRUCTIVE = ['delete', 'remove', 'revoke', 'destroy', 'wipe', 'erase', 'uninstall', 'discard', 'sign out', 'log out', 'disconnect', 'cancel task'];
const CONFIRMISH = ['approve', 'merge', 'apply', 'install', 'publish', 'confirm', 'run task', 'restart', 'stop', 'pause', 'hold task', 'retry task', 'request changes', 'release hold', 'archive', 'export', 'import', 'create', 'add key', 'save', 'accept', 'reject', 'push task', 'integrate', 'clear pause', 'sign in', 'refresh catalogue', 'create pairing'];
const isDest = (n) => DESTRUCTIVE.some((d) => n.toLowerCase().includes(d));
const isConf = (n) => CONFIRMISH.some((d) => n.toLowerCase().includes(d));
const NAV_NAMES = ['Overview', 'Projects', 'Tasks & reviews', 'Agents', 'Providers', 'Knowledge', 'Activity', 'Settings'];

async function auditView(page, log, vpLabel, areaName, tabName, full) {
  const label = tabName ? `${areaName} › ${tabName}` : areaName;
  const ctxLabel = `${label} [${vpLabel}]`;
  const snap = await staticScan(page, ctxLabel);
  await contrastScan(page, ctxLabel, vpLabel);
  if (!full) {
    skipped.push({ page: label, control: '(activations)', reason: `static-only pass at ${vpLabel}` });
    return;
  }
  // Dedupe by visible index ordering: iterate snapshot interactives in order; index shifts after overlays but we recompute rank each click via nthVisible.
  const targets = snap.interactive.map((e, i) => ({ ...e, idx: i })).filter((e) => !e.disabled);
  let activated = 0;
  for (const t of targets) {
    const name = `${t.role} "${t.name}"`;
    if (t.role === 'button' && NAV_NAMES.includes(t.name)) continue;
    if (t.role === 'tab') continue;
    if (isDest(t.name)) {
      await clickByIndex(page, log, ctxLabel, t.idx, name + ' (open-only)');
      await dismissDialog(page); await closeOverlays(page);
      activated++;
      continue;
    }
    if (isConf(t.name) && t.role === 'button') {
      await clickByIndex(page, log, ctxLabel, t.idx, name + ' (open->cancel)');
      await dismissDialog(page); await closeOverlays(page);
      activated++;
      continue;
    }
    if (t.tag === 'input' || t.tag === 'select' || t.tag === 'textarea') {
      const ln = t.name.toLowerCase();
      if (/secret|key|token|password/i.test(ln)) { skipped.push({ page: label, control: name, reason: 'secret field — not filled' }); continue; }
      if (/search|filter|query|name|title/i.test(ln)) {
        const ok = await nthVisible(page, t.idx).catch(() => false);
        if (ok) { try { await page.keyboard.type('test', { delay: 20 }); } catch {} await page.waitForTimeout(400); exercised.push({ page: ctxLabel, control: name, outcome: 'typed filter text', domChanged: true, focusMoved: false, netErrors: 0, consoleErrors: 0, pageErrors: 0 }); activated++; }
        else skipped.push({ page: label, control: name, reason: 'could not focus field' });
        await closeOverlays(page);
        continue;
      }
      skipped.push({ page: label, control: name, reason: 'form field — left untouched (no submit)' });
      continue;
    }
    if (t.role === 'checkbox' || t.role === 'switch') {
      await clickByIndex(page, log, ctxLabel, t.idx, name + ' (toggle)');
      await dismissDialog(page); await closeOverlays(page);
      activated++;
      continue;
    }
    await clickByIndex(page, log, ctxLabel, t.idx, name);
    await closeOverlays(page);
    activated++;
  }
  console.log(`  [${vpLabel}] ${label}: ${snap.interactive.length} interactives, activated ${activated}`);
}

async function keyboardPass(page, vpLabel, areaName) {
  await page.evaluate(() => { if (document.activeElement) document.activeElement.blur(); });
  const order = [];
  for (let i = 0; i < 30; i++) {
    await page.keyboard.press('Tab');
    await page.waitForTimeout(90);
    const info = await page.evaluate(() => {
      const ae = document.activeElement;
      if (!ae || ae.tagName === 'BODY') return null;
      const cs = getComputedStyle(ae);
      let fv = false; try { fv = ae.matches(':focus-visible'); } catch {}
      return { name: (ae.getAttribute('aria-label') || ae.innerText || '').trim().replace(/\\s+/g, ' ').slice(0, 50), fv, outline: cs.outlineStyle + '/' + cs.outlineWidth, shadow: cs.boxShadow !== 'none' };
    });
    if (info) order.push(info);
  }
  const noVis = order.filter((o) => !o.fv && o.outline.startsWith('none') && !o.shadow);
  exercised.push({ page: `${areaName} [${vpLabel}] keyboard`, control: `Tab order (${order.length} stops)`, outcome: `first: ${order.slice(0, 6).map((o) => o.name).join(' | ')}`, domChanged: true, focusMoved: true, netErrors: 0, consoleErrors: 0, pageErrors: 0 });
  if (noVis.length && order.length > 3) findings.push({ id: '', page: `${areaName} [${vpLabel}]`, width: vpLabel, theme: '', control: `keyboard focus (${noVis.length}/${order.length} stops w/o visible focus)`, expected: 'visible focus on every stop', actual: `e.g. ${noVis.slice(0, 3).map((o) => `"${o.name}"`).join('; ')}`, severity: 'major', kind: 'focus-visible', evidence: '' });
  return order;
}

const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
const VIEWPORTS = [
  { name: '1440-dark', width: 1440, height: 900, dark: true },
  { name: '1440-light', width: 1440, height: 900, dark: false },
  { name: '1024', width: 1024, height: 768, dark: true },
  { name: '768', width: 768, height: 1024, dark: true },
  { name: '390', width: 390, height: 844, dark: true, mobile: true },
];
const AREA_TABS = {
  'Tasks & reviews': ['Tasks', 'Approvals'],
  'Agents': ['Workers', 'Roles'],
  'Providers': ['Connections', 'Accounts', 'Models', 'Keys'],
  'Knowledge': ['Search', 'Skills', 'Plugins', 'Recipes'],
  'Settings': ['Setup', 'General', 'Security', 'Device', 'Local models', 'About'],
};

async function newPage(vp) {
  const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, colorScheme: vp.dark ? 'dark' : 'light', isMobile: !!vp.mobile, hasTouch: !!vp.mobile });
  const page = await ctx.newPage();
  page.setDefaultTimeout(6000);
  page.setDefaultNavigationTimeout(30000);
  const log = { net: [], console: [], pageerr: [] };
  page.on('console', (m) => { if (m.type() === 'error') log.console.push(m.text().slice(0, 220)); });
  page.on('pageerror', (e) => log.pageerr.push(String(e.message).slice(0, 220)));
  page.on('response', (r) => { if (r.status() >= 400) log.net.push({ status: r.status(), url: r.url().replace(/^.*?(?=\/v1\/|\/ui)/, '').slice(0, 120) }); });
  return { ctx, page, log };
}

async function navTo(page, area) {
  await closeOverlays(page);
  const btn = page.locator('nav').getByRole('button', { name: area, exact: true }).first();
  if (!(await btn.count().catch(() => 0))) return false;
  try { await btn.click({ timeout: 6000 }); } catch { return false; }
  await page.waitForTimeout(1300);
  return true;
}
async function tabTo(page, tab) {
  await closeOverlays(page);
  const t = page.getByRole('tab', { name: tab, exact: true }).first();
  if (!(await t.count().catch(() => 0))) return false;
  try { await t.click({ timeout: 5000 }); } catch { return false; }
  await page.waitForTimeout(1100);
  return true;
}

for (const vp of VIEWPORTS) {
  const full = FULL_VPS.includes(vp.name);
  console.log(`=== ${vp.name} (full=${full}) ===`);
  let ctx, page, log;
  try {
    ({ ctx, page, log } = await newPage(vp));
    await page.goto(uiUrl(), { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForTimeout(2200);

    // Light theme: click the app's own Light/Dark toggle when present in shell.
    if (!vp.dark) {
      const tb = page.getByRole('button', { name: /switch to light|switch to dark|light mode|dark mode|theme/i }).first();
      if (await tb.count().catch(() => 0)) {
        try { await tb.click({ timeout: 4000 }); await page.waitForTimeout(700); exercised.push({ page: 'shell', control: 'theme toggle', outcome: 'clicked for light pass', domChanged: true, focusMoved: true, netErrors: 0, consoleErrors: 0, pageErrors: 0 }); } catch {}
      } else {
        skipped.push({ page: 'shell', control: 'theme toggle', reason: 'no Light/Dark button found for light pass (color-scheme only)' });
      }
    }

    await maybeShot(page, `overview-${vp.name}`);
    await auditView(page, log, vp.name, 'Overview', null, full);

    for (const area of Object.keys(AREA_TABS)) {
      if (!(await navTo(page, area))) { console.log('missing area', area); continue; }
      await auditView(page, log, vp.name, area, AREA_TABS[area][0], full);
      await maybeShot(page, `${slug(area)}-${slug(AREA_TABS[area][0])}-${vp.name}`);
      for (const tabName of AREA_TABS[area].slice(1)) {
        if (!(await tabTo(page, tabName))) { skipped.push({ page: area, control: `tab "${tabName}"`, reason: `tab not reachable at ${vp.name}` }); continue; }
        await auditView(page, log, vp.name, area, tabName, full);
        await maybeShot(page, `${slug(area)}-${slug(tabName)}-${vp.name}`);
      }
    }
    if (await navTo(page, 'Activity')) { await auditView(page, log, vp.name, 'Activity', null, full); await maybeShot(page, `activity-${vp.name}`); }
    if (await navTo(page, 'Projects')) {
      await auditView(page, log, vp.name, 'Projects', null, full);
      await maybeShot(page, `projects-${vp.name}`);
      // Project detail tabs (R-N03): open first project, visit each tab,
      // cancel out of destructive (danger zone) controls.
      const openBtn = page.locator('button[aria-label^="Open project"]').first();
      if (await openBtn.count().catch(() => 0)) {
        try {
          await openBtn.click({ timeout: 5000 });
          await page.waitForTimeout(1500);
          await maybeShot(page, `project-detail-overview-${vp.name}`);
          await auditView(page, log, vp.name, 'Project detail › Overview', null, full);
          for (const t of ['Git & GitHub', 'Onboarding', 'Danger zone']) {
            const tab = page.getByRole('tab', { name: t, exact: true }).first();
            if (await tab.count().catch(() => 0)) {
              try { await tab.click({ timeout: 5000 }); } catch {}
              await page.waitForTimeout(1200);
              await maybeShot(page, `project-detail-${slug(t)}-${vp.name}`);
              await auditView(page, log, vp.name, `Project detail › ${t}`, null, full);
              await dismissDialog(page); await closeOverlays(page);
            } else skipped.push({ page: 'Project detail', control: `tab "${t}"`, reason: 'tab not found' });
          }
          const back = page.getByRole('button', { name: /back|projects/i }).first();
          if (await back.count().catch(() => 0)) { try { await back.click({ timeout: 4000 }); await page.waitForTimeout(1000); } catch {} }
        } catch (e) { skipped.push({ page: 'Project detail', control: 'open first project', reason: String(e.message || e).slice(0, 120) }); }
      } else skipped.push({ page: 'Projects', control: 'Open project', reason: 'no project row found' });
    }

    // Command palette
    await closeOverlays(page);
    try {
      const before = await snapshot(page).catch(() => null);
      await page.keyboard.press('Control+K');
      await page.waitForTimeout(700);
      const palOpen = await page.evaluate(() => !!document.querySelector('[class*="palette"], [role="dialog"] input, input[placeholder*="command" i]')).catch(() => false);
      if (palOpen) {
        await page.keyboard.type('rev');
        await page.waitForTimeout(500);
        await maybeShot(page, `palette-open-${vp.name}`);
        await page.keyboard.press('Escape');
        await page.waitForTimeout(400);
        exercised.push({ page: 'command palette', control: 'Ctrl+K, type, Escape', outcome: 'opened & closed', domChanged: true, focusMoved: true, netErrors: 0, consoleErrors: 0, pageErrors: 0 });
      } else {
        findings.push({ id: '', page: 'command palette', width: vp.name, theme: '', control: 'Ctrl+K', expected: 'palette opens', actual: 'no palette/dialog found after Ctrl+K (before had palette=' + (before ? 'n/a' : 'n/a') + ')', severity: 'major', kind: 'palette', evidence: '' });
      }
    } catch (e) { skipped.push({ page: 'command palette', control: 'Ctrl+K', reason: 'exception: ' + String(e.message || e).slice(0, 100) }); }

    // Project switcher (top-left "DevWeft / demo" button or similar)
    const switcher = page.locator('nav').getByRole('button', { name: /demo|switch project|change project/i }).first();
    if (await switcher.count().catch(() => 0)) {
      try { await switcher.click({ timeout: 4000 }); await page.waitForTimeout(700); await dismissDialog(page); await closeOverlays(page); exercised.push({ page: 'project switcher', control: 'open switcher', outcome: 'opened, dismissed', domChanged: true, focusMoved: true, netErrors: 0, consoleErrors: 0, pageErrors: 0 }); } catch {}
    }

    // Task sheet: go to Tasks tab, click first row
    if (await navTo(page, 'Tasks & reviews')) {
      const row = page.locator('table tbody tr').first();
      if (await row.count().catch(() => 0)) {
        try {
          await row.click({ timeout: 4000 });
          await page.waitForTimeout(1000);
          await auditView(page, log, vp.name, 'Task sheet', null, full);
          await maybeShot(page, `task-sheet-${vp.name}`);
          await dismissDialog(page); await closeOverlays(page);
        } catch {}
      }
    }

    // Phone More sheet
    if (vp.name === '390') {
      const more = page.getByRole('button', { name: /^More$/i }).first();
      if (await more.count().catch(() => 0)) {
        try { await more.click({ timeout: 4000 }); await page.waitForTimeout(800); await maybeShot(page, 'phone-more-sheet'); await auditView(page, log, vp.name, 'Phone More sheet', null, full); await dismissDialog(page); await closeOverlays(page); } catch {}
      } else skipped.push({ page: 'Phone More sheet', control: 'More button', reason: 'not found at 390' });
    }

    await keyboardPass(page, vp.name, 'Overview');

    // ---- R-N06 WD-01…WD-20 re-verification probes (role-based) ----
    const probe = async (page, label, fn, expectNote) => {
      try {
        const res = await fn(page);
        exercised.push({ page: 'WD re-verify', control: label, outcome: String(res).slice(0, 240), domChanged: true, focusMoved: true, netErrors: 0, consoleErrors: 0, pageErrors: 0 });
        console.log(`  [wd-probe ${vp.name}] ${label}: ${String(res).slice(0, 160)}`);
        return res;
      } catch (e) {
        findings.push({ id: '', page: 'WD re-verify', width: vp.name, theme: '', control: label, expected: expectNote, actual: 'probe failed: ' + String(e.message || e).slice(0, 160), severity: 'major', kind: 'probe-failed', evidence: '' });
        return null;
      }
    };

    // WD-02: area tabs are a real tablist with roving tabindex.
    await probe(page, 'WD-02 tablist semantics', async (pg) => {
      if (!(await navTo(pg, 'Agents'))) return 'nav Agents failed';
      const info = await pg.evaluate(() => {
        const list = document.querySelector('[role="tablist"]');
        const tabs = [...document.querySelectorAll('[role="tab"]')].map((t) => ({
          label: (t.textContent || '').trim(), tabIndex: t.tabIndex, selected: t.getAttribute('aria-selected'),
        }));
        return { tablist: !!list, tabs };
      });
      return `tablist=${info.tablist} tabs=${JSON.stringify(info.tabs)}`;
    }, 'role=tablist + role=tab with roving tabindex');

    // WD-02 arrow-key navigation + WD-03/04 target sizes on the tab strip.
    await probe(page, 'WD-02/03/04 tab arrows + sizes', async (pg) => {
      const first = pg.locator('[role="tab"]').first();
      if (!(await first.count().catch(() => 0))) return 'no tabs found';
      await first.focus().catch(() => {});
      await page.keyboard.press('ArrowRight');
      await page.waitForTimeout(1200);
      const sizes = await pg.evaluate(() => [...document.querySelectorAll('[role="tab"]')].map((t) => {
        const r = t.getBoundingClientRect();
        return `${(t.textContent || '').trim()}=${Math.round(r.width)}x${Math.round(r.height)} sel=${t.getAttribute('aria-selected')}`;
      }).join('; '));
      const heading = await pg.evaluate(() => (document.querySelector('h1,h2')?.textContent || '').trim().slice(0, 60));
      await maybeShot(pg, `wd-tabs-${vp.name}`);
      return `after ArrowRight heading="${heading}" tabs: ${sizes}`;
    }, 'ArrowRight moves selection; tabs >=40px (44px at 390)');

    // WD-01: Workers history timeline clipping at 390 (also probed generally).
    if (vp.name === '390') {
      await probe(page, 'WD-01 workers history timeline', async (pg) => {
        if (!(await navTo(pg, 'Agents'))) return 'nav Agents failed';
        await pg.waitForTimeout(800);
        const info = await pg.evaluate(() => {
          const doc = document.documentElement;
          const overflow = Math.max(doc.scrollWidth, document.body.scrollWidth) > doc.clientWidth + 1;
          const clipped = [];
          document.querySelectorAll('*').forEach((el) => {
            const r = el.getBoundingClientRect();
            if (r.right > doc.clientWidth + 2 && r.width > 0) clipped.push(`${el.tagName.toLowerCase()}.${String(el.className || '').slice(0, 30)} right=${Math.round(r.right)} text=${(el.textContent || '').trim().slice(0, 40)}`);
          });
          return { overflow, clientW: doc.clientWidth, clipped: clipped.slice(0, 6) };
        });
        await maybeShot(pg, 'wd01-workers-390');
        return `pageOverflow=${info.overflow} clientW=${info.clientW} clippedBeyondViewport=${info.clipped.length}: ${info.clipped.join(' | ')}`;
      }, 'timeline labels fully visible, no page overflow');
    }

    // WD-15: phone bottom-bar padding.
    if (vp.name === '390') {
      await probe(page, 'WD-15 bottom-bar padding', async (pg) => {
        const info = await pg.evaluate(() => {
          const bars = [...document.querySelectorAll('*')].filter((el) => String(el.className || '').includes('bottom-bar'));
          return bars.map((b) => {
            const cs = getComputedStyle(b);
            const items = [...b.querySelectorAll('button, a')].map((i) => {
              const r = i.getBoundingClientRect(); const br = b.getBoundingClientRect();
              return `${Math.round(r.width)}x${Math.round(r.height)} padL=${Math.round(r.left - br.left)} padR=${Math.round(br.right - r.right)}`;
            }).join('; ');
            return `bar pl=${cs.paddingLeft} pr=${cs.paddingRight} items: ${items}`;
          }).join(' || ') || 'no .bottom-bar element found';
        });
        return info;
      }, '>=8px padding from bar edge to items');
    }

    // WD-17: dialog focus return (open New task / palette, cancel, check focus).
    await probe(page, 'WD-17 dialog focus return', async (pg) => {
      const trig = pg.getByRole('button', { name: /new task/i }).first();
      if (!(await trig.count().catch(() => 0))) return 'no New task button';
      await trig.click({ timeout: 5000 }).catch(() => {});
      await pg.waitForTimeout(900);
      const opened = await pg.evaluate(() => !!document.querySelector('[role="dialog"], dialog[open]'));
      await dismissDialog(pg);
      await pg.waitForTimeout(700);
      const focus = await pg.evaluate(() => {
        const ae = document.activeElement;
        return ae ? `${ae.tagName} "${(ae.getAttribute('aria-label') || ae.innerText || '').trim().slice(0, 50)}"` : 'none';
      });
      return `dialogOpened=${opened} focusAfterCancel=${focus}`;
    }, 'focus returns to trigger, not <body>');

    // WD-06/08/12: previously-small rows/chips/input sizes (sampled).
    await probe(page, 'WD-06/08/12 sampled target sizes', async (pg) => {
      if (!(await navTo(pg, 'Tasks & reviews'))) return 'nav failed';
      const info = await pg.evaluate(() => {
        const pick = (sel, label) => {
          const el = document.querySelector(sel);
          if (!el) return `${label}: absent`;
          const r = el.getBoundingClientRect();
          return `${label}: ${Math.round(r.width)}x${Math.round(r.height)}`;
        };
        const search = document.querySelector('input[type="search"], input[aria-label*="Search" i]');
        const sr = search ? search.getBoundingClientRect() : null;
        return [
          pick('button[class*="chip"]', 'first-chip'),
          sr ? `search-input: ${Math.round(sr.width)}x${Math.round(sr.height)}` : 'search-input: absent',
          pick('button[aria-label^="Open task"]', 'open-task-row'),
        ].join('; ');
      });
      return info;
    }, '>=40px tall (44px at 390)');

    // WD-20: Overview metric cards navigate at 390 too.
    if (vp.name === '390') {
      await probe(page, 'WD-20 metric cards at 390', async (pg) => {
        const before = await pg.evaluate(() => (document.querySelector('h1,h2')?.textContent || '').trim());
        const card = pg.getByRole('button', { name: /running|verified|awaiting/i }).first();
        let clicked = 'no metric button found';
        if (await card.count().catch(() => 0)) {
          await card.click({ timeout: 5000 }).catch(() => {});
          await pg.waitForTimeout(1200);
          clicked = 'clicked';
        }
        const after = await pg.evaluate(() => (document.querySelector('h1,h2')?.textContent || '').trim());
        return `clicked=${clicked} heading before="${before}" after="${after}"`;
      }, 'metric card navigates/filters at 390');
    }

    // WD-19: rapid tab switching must not produce HTTP 400s.
    await probe(page, 'WD-19 rapid switching 400s', async (pg) => {
      const netBefore = log.net.length;
      for (const area of ['Overview', 'Agents', 'Tasks & reviews', 'Providers', 'Knowledge', 'Settings', 'Projects', 'Activity']) {
        await navTo(pg, area);
        await pg.waitForTimeout(250);
      }
      await pg.waitForTimeout(1500);
      const fresh = log.net.slice(netBefore);
      return `http>=400 during rapid switch: ${fresh.length} ${fresh.map((n) => `${n.status} ${n.url}`).join('; ')}`;
    }, 'no HTTP 400 on GET /v1/projects during fast navigation');

    // Wave-2 deep checks: Knowledge Search submit, Skill registry actions,
    // leadership editor confirm, Security pairing (open-only, never confirm
    // destructive), lifecycle confirm dialogs (cancel out).
    await probe(page, 'wave2 Knowledge Search submit', async (pg) => {
      if (!(await navTo(pg, 'Knowledge'))) return 'nav Knowledge failed';
      const input = pg.locator('input[aria-label*="Search" i], input[type="search"]').first();
      if (!(await input.count().catch(() => 0))) return 'no search input on Knowledge Search';
      await input.fill('test').catch(() => {});
      await input.press('Enter').catch(() => {});
      await pg.waitForTimeout(1500);
      const body = await pg.evaluate(() => (document.body.innerText || '').slice(0, 300).replace(/\s+/g, ' '));
      await maybeShot(pg, `knowledge-search-${vp.name}`);
      return `submitted "test"; body start: ${body.slice(0, 160)}`;
    }, 'search submits and renders a results/empty state');

    await probe(page, 'wave2 lifecycle confirm dialogs', async (pg) => {
      if (!(await navTo(pg, 'Tasks & reviews'))) return 'nav failed';
      await pg.waitForTimeout(800);
      const btn = pg.getByRole('button', { name: /cancel task|hold task|pause task|retry task|request changes|delete task/i }).first();
      if (!(await btn.count().catch(() => 0))) return 'no lifecycle button visible for current task states (none offered)';
      const label = await btn.innerText().catch(() => '');
      await btn.click({ timeout: 5000 }).catch(() => {});
      await pg.waitForTimeout(900);
      const dlg = await pg.evaluate(() => {
        const d = document.querySelector('[role="dialog"], dialog[open]');
        return d ? (d.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 220) : 'NO DIALOG';
      });
      await maybeShot(pg, `lifecycle-confirm-${vp.name}`);
      await dismissDialog(pg);
      await pg.waitForTimeout(500);
      return `clicked "${(label || '').trim().slice(0, 40)}"; dialog: ${dlg}; cancelled via dismissDialog`;
    }, 'lifecycle actions open a confirm; cancelling changes nothing');

    await ctx.close();
    console.log(`[${vp.name}] done findings=${findings.length} exercised=${exercised.length} skipped=${skipped.length} shots=${shotCount}`);
  } catch (e) {
    console.log(`[${vp.name}] FAILED (isolated):`, String(e.message || e).split('\n')[0].slice(0, 160));
    findings.push({ id: '', page: `viewport ${vp.name}`, width: vp.name, theme: '', control: '(viewport run)', expected: 'viewport audit completes', actual: String(e.message || e).slice(0, 200), severity: 'major', kind: 'run-abort', evidence: '' });
    try { if (ctx) await ctx.close(); } catch {}
  }
}

await browser.close();
const sevRank = { blocker: 0, major: 1, minor: 2 };
findings.sort((a, b) => (sevRank[a.severity] ?? 9) - (sevRank[b.severity] ?? 9) || a.kind.localeCompare(b.kind) || a.page.localeCompare(b.page) || a.control.localeCompare(b.control));
findings.forEach((f, i) => { f.id = `WD-${String(i + 1).padStart(3, '0')}`; });
const summary = {
  totalFindings: findings.length,
  bySeverity: findings.reduce((m, f) => { m[f.severity] = (m[f.severity] || 0) + 1; return m; }, {}),
  byKind: findings.reduce((m, f) => { m[f.kind] = (m[f.kind] || 0) + 1; return m; }, {}),
  exercised: exercised.length,
  skipped: skipped.length,
  screenshots: shotPaths.map((p) => p.split('/').pop()),
};
writeFileSync(join(OUT, 'findings.json'), JSON.stringify({ summary, findings, exercised, skipped }, null, 2));
console.log('WROTE findings.json');
console.log(JSON.stringify(summary, null, 2));
srv.kill('SIGTERM');
await new Promise((r) => srv.on('exit', r));
console.log('server stopped pid', srv.pid);
try { rmSync(scratch, { recursive: true, force: true }); } catch {}
process.exit(0);
