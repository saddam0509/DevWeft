// learning-paths task 5.1 evidence driver: boots the real serve path
// (`runServe` from packages/devweft/src/cli/serve.ts, loopback only) over
// a scratch home with the fixture flagship pack installed, enrols a
// scratch git project through the real API, starts/verifies/completes
// chapter 1, then photographs the Learn view + mission view at 1440
// dark/light and 390.
//
// NOTE (honest): production `devweft serve` currently does NOT forward
// ServeOptions.missionPacksDir (packages/devweft/src/cli/index.ts passes
// only port/signal/remoteHosts), so the shipped CLI boots with an empty
// mission map and every mission answers 404. This driver therefore
// boots `runServe` directly with `missionPacksDir` set — the same code
// path `serve-seam-bind.test.ts` verifies — and records the gap as a
// known issue in results.json rather than hiding it.
//
// Run from the repo root: node packages/web/test/learn-screenshots-2026-12-15/capture.mjs
// Requires: packages/web/dist built (`npm run web:build`) and playwright.
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const HERE = fileURLToPath(new URL('.', import.meta.url));
const REPO = fileURLToPath(new URL('../../../../', import.meta.url));
const HOME = '/tmp/opencode/learn51-home';
const OUT = '/tmp/opencode/learn51-evidence';
const PROJ = '/tmp/opencode/learn51-proj';
const MISSION = 'apartment-maintenance-001';

const { Platform } = await import(new URL('../../../devweft/src/platform/index.ts', import.meta.url).href);
const { openStore } = await import(new URL('../../../devweft/src/store/index.ts', import.meta.url).href);
const { buildApartmentFixturePack } = await import(new URL('../../../devweft/src/learning/apartment-fixtures.ts', import.meta.url).href);
const { runServe } = await import(new URL('../../../devweft/src/cli/serve.ts', import.meta.url).href);

const results = [];
const notes = [];
const redact = (s) => String(s).replace(/t=[A-Za-z0-9_-]+/g, 't=REDACTED').replace(/\?.*$/, '').slice(0, 300);
const rec = (id, status, detail = '') => {
  const d = redact(detail);
  results.push({ id, status, detail: d });
  console.log(`${status} ${id} ${d}`);
};

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
rmSync(HOME, { recursive: true, force: true });
mkdirSync(HOME, { recursive: true });

// Scratch git project (the check context runs against its real path).
mkdirSync(PROJ, { recursive: true });
if (!existsSync(join(PROJ, '.git'))) {
  execFileSync('git', ['init', '-q', PROJ]);
  execFileSync('git', ['-C', PROJ, 'config', 'user.email', 'shot@example.invalid']);
  execFileSync('git', ['-C', PROJ, 'config', 'user.name', 'shot']);
  writeFileSync(join(PROJ, 'README.md'), '# learn51 scratch project\n');
  execFileSync('git', ['-C', PROJ, 'add', '-A']);
  execFileSync('git', ['-C', PROJ, 'commit', '-qm', 'init']);
}

// Boot exactly like serve-seam-bind.test.ts, plus the built web UI.
const roots = Platform.paths({ home: HOME, env: {}, cwd: HOME });
Platform.ensureRoots(roots);
writeFileSync(join(roots.config, 'config.json'), JSON.stringify({
  $schema: 'urn:devweft:schema:config:v1',
  spendPolicy: 'free-only',
}), 'utf8');

{
  const store = openStore(join(roots.data, 'devweft.db'));
  try {
    store.addProject({ id: 'learn51-proj', repositoryPath: PROJ, targetBranch: 'main' });
  } finally { store.close(); }
}

const { packDir: builtPack } = buildApartmentFixturePack();
const packsParent = join(HOME, 'missions');
mkdirSync(packsParent, { recursive: true });
cpSync(builtPack, join(packsParent, MISSION), { recursive: true });
rmSync(dirname(builtPack), { recursive: true, force: true });

const uiDistDir = join(REPO, 'packages/web/dist');
if (!existsSync(join(uiDistDir, 'index.html'))) {
  rec('web-dist', 'FAIL', 'packages/web/dist/index.html missing — run npm run web:build first');
  process.exit(1);
}

let serveLog = '';
const io = {
  stdout: (t) => { serveLog += t; },
  stderr: (t) => { serveLog += t; },
  prompt: () => Promise.resolve(''),
  cwd: HOME,
  env: {},
};
const abort = new AbortController();
const done = runServe({
  roots,
  signal: abort.signal,
  dispatch: null,
  uiDistDir,
  missionPacksDir: packsParent,
}, io);
done.catch(() => {});

const waitFor = async (fn, timeoutMs, label) => {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try { const v = await fn(); if (v) return v; } catch { /* retry */ }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`timeout waiting for ${label}`);
};

let browser;
let watchdog;
try {
  watchdog = setTimeout(() => {
    rec('harness-watchdog', 'FAIL', 'overall 240s watchdog fired; partial evidence kept');
    try { writeResults(); } catch { /* ignore */ }
    process.exit(2);
  }, 240_000);

  const port = await waitFor(() => {
    const p = join(roots.data, 'livedata.json');
    if (!existsSync(p)) return null;
    try { return JSON.parse(readFileSync(p, 'utf8')).port || null; } catch { return null; }
  }, 30_000, 'livedata.json port');
  const origin = `http://127.0.0.1:${port}`;
  const token = await waitFor(() => {
    const p = join(roots.config, 'api-token');
    return existsSync(p) ? readFileSync(p, 'utf8').trim() || null : null;
  }, 30_000, 'api-token');
  const uiUrl = await waitFor(() => {
    const p = join(roots.data, 'ui-url.txt');
    return existsSync(p) ? readFileSync(p, 'utf8').trim() || null : null;
  }, 30_000, 'ui-url.txt');
  rec('serve-boot', 'PASS', `loopback ${origin} (tokens withheld)`);

  const api = async (method, path, body) => {
    const res = await fetch(`${origin}${path}`, {
      method,
      headers: {
        accept: 'application/json',
        authorization: `Bearer ${token}`,
        ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const text = await res.text();
    let json = null;
    try { json = JSON.parse(text); } catch { /* keep null */ }
    return { status: res.status, json };
  };

  const base = `/v1/learning/projects/learn51-proj/missions/${MISSION}`;

  const enrol = await api('POST', `${base}/enrol`, {});
  const snap = enrol.json?.snapshot;
  rec('enrol', enrol.status === 200 && !!snap ? 'PASS' : 'FAIL',
    `POST enrol -> ${enrol.status} chapters=${snap?.chapters?.length} version=${snap?.enrolment?.missionVersion}`);

  const start1 = await api('POST', `${base}/chapters/problem-discovery/start`, {});
  rec('chapter-start', start1.status === 200 ? 'PASS' : 'FAIL',
    `POST start -> ${start1.status} state=${start1.json?.chapter?.state}`);

  const verify1 = await api('POST', `${base}/chapters/problem-discovery/verify`, { confirmed: true });
  rec('chapter-verify', verify1.status === 200 && verify1.json?.passed === true ? 'PASS' : 'FAIL',
    `POST verify -> ${verify1.status} passed=${verify1.json?.passed} state=${verify1.json?.chapter?.state} results=${JSON.stringify(verify1.json?.results)?.slice(0, 160)}`);

  const complete1 = await api('POST', `${base}/chapters/problem-discovery/complete`, {});
  rec('chapter-complete', complete1.status === 200 ? 'PASS' : 'FAIL',
    `POST complete -> ${complete1.status} state=${complete1.json?.chapter?.state}`);

  const read = await api('GET', `${base}/progress`);
  const rsnap = read.json?.snapshot;
  const doneCount = (rsnap?.chapters ?? []).filter((c) => c.state === 'verified' || c.state === 'completed').length;
  rec('read-progress', read.status === 200 ? 'PASS' : 'FAIL',
    `GET progress -> ${read.status} done=${doneCount}/${rsnap?.chapters?.length} next=${rsnap?.nextChapterId}`);

  // --- Browser evidence -------------------------------------------------
  browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const page = await ctx.newPage();
  page.setDefaultTimeout(20_000);
  const consoleMsgs = []; const pageErrors = []; const failedReqs = [];
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) consoleMsgs.push(`${m.type()}: ${redact(m.text())}`); });
  page.on('pageerror', (e) => pageErrors.push(redact(String(e))));
  page.on('response', (r) => { if (r.status() >= 400) failedReqs.push(`${r.status()} ${r.request().method()} ${new URL(r.url()).pathname}`); });

  const panelText = async () => page.locator('.lm-panel').first().innerText().catch(() => '');
  const waitPanel = async (re, label, ms = 15_000) => {
    const start = Date.now();
    while (Date.now() - start < ms) {
      if (re.test(await panelText())) return true;
      await page.waitForTimeout(400);
    }
    rec(label, 'FAIL', `panel text did not match ${re}: ${(await panelText()).slice(0, 200).replace(/\n/g, ' | ')}`);
    return false;
  };
  // Full-page captures: the fixed top bar clips tall element shots, and
  // the mission view is taller than the 1000px viewport.
  const shot = async (name) => {
    await page.screenshot({ path: join(OUT, `${name}.png`), fullPage: true });
  };

  await page.goto(uiUrl, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForTimeout(1500);
  await page.evaluate(() => {
    localStorage.setItem('devweft-theme', 'dark');
    document.documentElement.dataset.theme = 'dark';
    localStorage.setItem('devweft-project', 'learn51-proj');
  });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2500);

  const navLearn = page.getByRole('button', { name: /^Learn\b/ }).first();
  if (await navLearn.count()) { await navLearn.click(); }
  else { await page.locator('button:text-is("Learn")').first().click(); }
  await page.waitForTimeout(800);

  if (await waitPanel(/A Better Place to Live/, 'learn-view-dark-1440')) {
    rec('learn-view-dark-1440', 'PASS', 'flagship card rendered');
  }
  const enrolledShown = await waitPanel(/of \d+ chapters verified or completed/, 'learn-enrolled-state');
  if (enrolledShown) rec('learn-enrolled-state', 'PASS', 'real enrolment progress line visible');
  const unwiredShown = /not connected/.test(await panelText());
  rec('learn-unwired-notes', unwiredShown ? 'PASS' : 'FAIL', 'interview/mentor/import not-connected notes');
  await shot('learn-dark-1440').catch(() => rec('learn-dark-1440-shot', 'FAIL', 'element screenshot failed'));

  const openBtn = page.locator('button.lm-open-btn').first();
  if (await openBtn.count()) { await openBtn.click(); await page.waitForTimeout(800); }
  const missionShown = await waitPanel(/Completed/, 'mission-view-dark-1440');
  if (missionShown) {
    const t = await panelText();
    rec('mission-view-dark-1440', /Not started|In progress/.test(t) ? 'PASS' : 'FAIL', t.slice(0, 220).replace(/\n/g, ' | '));
  }
  await shot('mission-dark-1440').catch(() => rec('mission-dark-1440-shot', 'FAIL', 'element screenshot failed'));

  await page.evaluate(() => { localStorage.setItem('devweft-theme', 'light'); document.documentElement.dataset.theme = 'light'; });
  await page.waitForTimeout(800);
  const lightOk = await page.evaluate(() => document.documentElement.dataset.theme === 'light');
  await shot('mission-light-1440').catch(() => rec('mission-light-1440-shot', 'FAIL', 'element screenshot failed'));
  rec('mission-light-1440', lightOk && /Completed/.test(await panelText()) ? 'PASS' : 'FAIL', 'light theme mission view');

  const backBtn = page.locator('button.lm-back-btn').first();
  if (await backBtn.count()) { await backBtn.click(); await page.waitForTimeout(800); }
  await shot('learn-light-1440').catch(() => rec('learn-light-1440-shot', 'FAIL', 'element screenshot failed'));
  rec('learn-light-1440', /A Better Place to Live/.test(await panelText()) ? 'PASS' : 'FAIL', 'light theme learn view');

  await page.evaluate(() => { localStorage.setItem('devweft-theme', 'dark'); document.documentElement.dataset.theme = 'dark'; });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(1000);
  const ok390 = /A Better Place to Live/.test(await panelText());
  rec('learn-dark-390', ok390 ? 'PASS' : 'FAIL', '390px learn panel');
  await shot('learn-dark-390').catch(() => rec('learn-dark-390-shot', 'FAIL', 'element screenshot failed'));

  // Honest known issue: the shipped CLI does not forward the packs dir.
  rec('cli-mission-packs-forwarding', 'KNOWN-ISSUE',
    'production `devweft serve` (cli/index.ts) does not pass ServeOptions.missionPacksDir, so a CLI-booted serve has no missions loaded (enrol 404). This driver boots runServe with the option set; fix belongs to cli wiring, outside this task\'s allowed files.');
  notes.push('console/page errors and failed requests recorded below; tokens redacted (status + path only).');

  writeResults({ consoleMsgs, pageErrors, failedReqs });
} catch (e) {
  rec('harness-error', 'FAIL', String(e).slice(0, 300));
  try { writeResults(); } catch { /* ignore */ }
} finally {
  clearTimeout(watchdog);
  if (browser) await browser.close().catch(() => {});
  abort.abort();
  await Promise.race([done, new Promise((r) => setTimeout(r, 5000))]).catch(() => {});
}

function writeResults(extra = {}) {
  const payload = {
    phase: 'evidence (real enrol/start/verify/complete over the API; runServe booted with missionPacksDir — see KNOWN-ISSUE)',
    results,
    notes,
    ...extra,
    serverLogTail: redact(serveLog.slice(-600)),
  };
  writeFileSync(join(OUT, 'results.json'), JSON.stringify(payload, null, 2));
  // Copy evidence into the repo evidence dir (this script's directory).
  for (const f of readdirSync(HERE)) {
    if (f.endsWith('.png')) rmSync(join(HERE, f), { force: true });
  }
  for (const f of readdirSync(OUT)) {
    if (f.endsWith('.png') || f === 'results.json') cpSync(join(OUT, f), join(HERE, f));
  }
}

const failed = results.filter((r) => r.status === 'FAIL');
console.log(`CAPTURE summary: ${results.length - failed.length}/${results.length} pass (excluding KNOWN-ISSUE); fails: ${failed.map((f) => f.id).join(', ') || 'none'}`);
process.exitCode = failed.length > 0 ? 1 : 0;
