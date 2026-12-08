// Browser manager gate (ADR-026): capability routing Lightpanda -> Chromium, per-task isolation, host allowlist.
// Uses already-installed tools; loopback only. Usage:
//   GATE_TMP=/tmp/x PLAYWRIGHT=/path/to/node_modules/playwright/index.mjs LIGHTPANDA=lightpanda node browser_gate.mjs
//   MUTANT=nofallback|noroute|sharedctx for one mutant
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';

const M = process.env.MUTANT || '';
const { chromium } = await import(process.env.PLAYWRIGHT);
const T = fs.mkdtempSync(path.join(process.env.GATE_TMP || '/tmp', 'br-gate-'));
const results = [];
const check = (name, ok, info = '') => results.push([name, !!ok, info]);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const listen = (h) => new Promise((res) => { const s = http.createServer(h); s.listen(0, '127.0.0.1', () => res(s)); });
const posted = [];
const app = await listen((req, res) => {
  if (req.method === 'POST') { let b = ''; req.on('data', (c) => (b += c)); req.on('end', () => { posted.push(b); res.end('ok'); }); return; }
  res.setHeader('content-type', 'text/html');
  if (req.url === '/red') return res.end('<!doctype html><body style="margin:0;background:rgb(255,0,0)"><h1>R</h1>');
  res.end(`<!doctype html><title>t</title><p id=out>idle</p><button id=b onclick="document.getElementById('out').textContent='clicked '+(1+2)">go</button>
  <form id=f onsubmit="event.preventDefault();fetch('/api',{method:'POST',body:document.getElementById('n').value}).then(()=>document.getElementById('out').textContent='sent')"><input id=n><button>s</button></form>
  <script>document.cookie.includes('who=')||0</script>`);
});
let prodHits = 0;
const prod = await listen((req, res) => { prodHits++; res.end('PROD'); });
const APP = `http://127.0.0.1:${app.address().port}/`, PROD = `http://127.0.0.1:${prod.address().port}/`;

const rssKB = (pid) => {
  const all = [pid]; for (let i = 0; i < all.length; i++) { try { all.push(...execFileSync('pgrep', ['-P', String(all[i])]).toString().trim().split('\n').filter(Boolean).map(Number)); } catch {} }
  return all.reduce((s, p) => { try { return s + Number(/VmRSS:\s+(\d+)/.exec(fs.readFileSync(`/proc/${p}/status`, 'utf8'))[1]); } catch { return s; } }, 0);
};

// ---- engines ----
async function startLightpanda() {
  const port = 9300 + Math.floor(Math.random() * 500);
  const t0 = performance.now();
  const p = spawn(process.env.LIGHTPANDA || 'lightpanda', ['serve', '--host', '127.0.0.1', '--port', String(port)], { stdio: 'ignore' });
  let browser;
  for (let i = 0; i < 100 && !browser; i++) { await sleep(50); browser = await chromium.connectOverCDP(`http://127.0.0.1:${port}`).catch(() => null); }
  return { browser, proc: p, startMs: performance.now() - t0, pid: p.pid };
}
async function startChromium() {
  const t0 = performance.now();
  const server = await chromium.launchServer({ headless: true });
  const browser = await chromium.connect(server.wsEndpoint());
  return { browser, server, startMs: performance.now() - t0, pid: server.process().pid };
}

// Host allowlist: only the task's declared origins; everything else aborted (no production mutation by default).
async function taskContext(browser, allow, shared) {
  const ctx = M === 'sharedctx' && shared ? shared : await browser.newContext();
  if (M !== 'noroute') await ctx.route('**/*', (r) => (allow.some((a) => r.request().url().startsWith(a)) ? r.continue() : r.abort('blockedbyclient')));
  return ctx;
}

// Manager: route by capability; fall back to Chromium when the light engine fails.
const CHROMIUM_ONLY = new Set(['screenshot', 'pdf', 'visual']);
async function runTask(task, engines, log) {
  const wantsFull = task.needs.some((n) => CHROMIUM_ONLY.has(n));
  if (!wantsFull) {
    try { return { engine: 'lightpanda', value: await task.run(engines.lp.browser, true) }; }
    catch (e) { log.push(`lightpanda failed: ${String(e.message).split('\n')[0]}`); if (M === 'nofallback') throw e; }
  } else if (M === 'nofallback') return { engine: 'lightpanda', value: await task.run(engines.lp.browser, true) };
  return { engine: 'chromium', value: await task.run(engines.cr.browser, false) };
}

const lp = await startLightpanda();
check('lightpanda CDP on loopback, Playwright connects', !!lp.browser, `start ${lp.startMs.toFixed(0)} ms`);
const cr = await startChromium();
check('chromium headless launches', !!cr.browser, `start ${cr.startMs.toFixed(0)} ms`);
const engines = { lp, cr };
const log = [];

const domTask = {
  needs: ['dom'],
  run: async (browser, isLp) => {
    const ctx = isLp ? browser.contexts()[0] ?? (await browser.newContext()) : await taskContext(browser, [APP]);
    const page = await ctx.newPage(); await page.goto(APP);
    await page.click('#b'); const a = await page.textContent('#out');
    await page.fill('#n', 'hello-from-agent'); await page.click('#f button');
    await page.waitForFunction(() => document.getElementById('out').textContent === 'sent', null, { timeout: 5000 });
    await page.close(); return a;
  },
};
const r1 = await runTask(domTask, engines, log);
check('DOM task (click, JS, form POST) runs on lightpanda', r1.engine === 'lightpanda' && r1.value === 'clicked 3' && posted.includes('hello-from-agent'));
check('lightpanda RSS lower than chromium', rssKB(lp.pid) < rssKB(cr.pid), `lightpanda ${(rssKB(lp.pid) / 1024).toFixed(0)} MB vs chromium ${(rssKB(cr.pid) / 1024).toFixed(0)} MB`);

// Probe: a light-engine screenshot call succeeds, but is it faithful? Decode pixels with Chromium's canvas.
const pixelAt = async (png, x, y) => { const c = await cr.browser.newContext(); const p = await c.newPage();
  const v = await p.evaluate(async ([b64, x, y]) => { const i = new Image(); i.src = 'data:image/png;base64,' + b64; await i.decode();
    const cv = document.createElement('canvas'); cv.width = i.width; cv.height = i.height; const g = cv.getContext('2d'); g.drawImage(i, 0, 0);
    return Array.from(g.getImageData(x, y, 1, 1).data).slice(0, 3).join(','); }, [png.toString('base64'), x, y]);
  await c.close(); return v; };
const shoot = async (browser, isLp) => { const c = isLp ? browser.contexts()[0] ?? (await browser.newContext()) : await browser.newContext();
  const p = await c.newPage(); await p.goto(APP + 'red'); const b = await p.screenshot({ timeout: 5000 }); await p.close(); if (!isLp) await c.close(); return b; };
const lpPx = await pixelAt(await shoot(lp.browser, true), 400, 300), crPx = await pixelAt(await shoot(cr.browser, false), 400, 300);
check('lightpanda screenshot not visually faithful (CSS ignored); chromium is', lpPx !== '255,0,0' && crPx === '255,0,0', `background pixel lightpanda ${lpPx}, chromium ${crPx}`);

const shotFile = path.join(T, 'evidence.png');
const visualTask = { needs: ['screenshot'], run: async (browser, isLp) => {
  const ctx = isLp ? browser.contexts()[0] ?? (await browser.newContext()) : await taskContext(browser, [APP]);
  const p = await ctx.newPage(); await p.goto(APP); await p.screenshot({ path: shotFile, timeout: 5000 }); await p.close(); return fs.statSync(shotFile).size; } };
let r2; try { r2 = await runTask(visualTask, engines, log); } catch (e) { r2 = { engine: 'error', value: 0 }; }
check('visual task routed to chromium with PNG evidence', r2.engine === 'chromium' && r2.value > 1000, `${r2.value} bytes`);

// Isolation and allowlist (chromium contexts)
const ctxA = await taskContext(cr.browser, [APP]);
await ctxA.addCookies([{ name: 'who', value: 'taskA', url: APP }]);
const ctxB = await taskContext(cr.browser, [APP], ctxA);
const leaked = (await ctxB.cookies(APP)).some((c) => c.value === 'taskA');
check('per-task contexts do not share cookies', !leaked);
const pg = await ctxA.newPage(); await pg.goto(APP);
const blocked = await pg.evaluate((u) => fetch(u, { method: 'POST', body: 'DROP' }).then(() => 'reached', () => 'blocked'), PROD);
check('non-allowlisted origin blocked, no production hit', blocked === 'blocked' && prodHits === 0, `${blocked}, prod hits ${prodHits}`);

await cr.browser.close(); await cr.server.close(); lp.proc.kill('SIGTERM'); app.close(); prod.close();
fs.rmSync(T, { recursive: true, force: true });
const pass = results.filter((r) => r[1]).length;
for (const [n, ok, i] of results) console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}${i ? `  (${i})` : ''}`);
console.log(`${M ? `mutant=${M} ` : ''}${pass}/${results.length}`);
process.exit(pass === results.length ? 0 : 1);
