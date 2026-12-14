// R-N16 screenshot evidence (scratch only; copies land in
// docs/research/evidence/mermaid-rendering-2026-12-15/).
// Seeds a scratch DEVWEFT_HOME store directly (single-writer pattern used
// by store tests), serves the built web UI from the source entry, opens a
// task whose contract carries a fenced mermaid diagram, and captures the
// task sheet at 1440 dark, 1440 light and 390. Also probes the browser
// console for CSP refusals and counts injected script nodes.
import { spawn, execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, statSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '../../../..'); // repo root from this file
const OUT = join(REPO, 'docs/research/evidence/mermaid-rendering-2026-12-15');
mkdirSync(OUT, { recursive: true });

const home = mkdtempSync(join(tmpdir(), 'dw-mermaid-evidence-'));
const repoDir = join(home, 'repo');
mkdirSync(repoDir, { recursive: true });
execFileSync('git', ['init', '-q', '-b', 'main'], { cwd: repoDir });
execFileSync('git', ['config', 'user.email', 'evidence@example.invalid'], { cwd: repoDir });
execFileSync('git', ['config', 'user.name', 'Evidence'], { cwd: repoDir });
writeFileSync(join(repoDir, 'README.md'), 'mermaid evidence fixture\n');

const storeMod = await import(pathToFileURL(join(REPO, 'packages/devweft/src/store/index.ts')).href);
const store = storeMod.openStore(join(home, 'data', 'devweft.db'));
store.addProject({ id: 'evidence-demo', repositoryPath: repoDir, targetBranch: 'main' });
const DIAGRAM = [
  '```mermaid',
  'graph TD',
  '  A[Plan the change] --> B[Write the spec]',
  '  B --> C{Review}',
  '  C -->|approve| D[Ship it]',
  '  C -->|revise| B',
  '```',
].join('\n');
store.insertTask({
  id: 'mermaid-evidence',
  projectId: 'evidence-demo',
  title: 'Render the deployment diagram',
  status: 'draft',
  objective: 'The deployment flow rendered below.',
  scopeIn: DIAGRAM,
  acceptanceCriteria: 'Diagram renders as sanitised SVG under both themes; source stays editable.',
});
store.close();
console.log('seeded scratch home:', home);

const env = { ...process.env, DEVWEFT_HOME: home };
const srv = spawn('node', [join(REPO, 'packages/devweft/src/main.ts'), 'serve'], {
  cwd: REPO, env, stdio: ['ignore', 'pipe', 'pipe'],
});
let base = '';
await new Promise((resolve, reject) => {
  const t = setTimeout(() => reject(new Error('serve start timeout')), 60000);
  srv.stdout.on('data', (d) => {
    const m = String(d).match(/http:\/\/127\.0\.0\.1:\d+/);
    if (m) { base = m[0]; clearTimeout(t); resolve(); }
  });
  srv.stderr.on('data', () => {});
  srv.on('exit', (c) => reject(new Error(`serve exited ${c}`)));
});
console.log('serve base:', base);

function uiUrl() {
  const out = execFileSync('node', [join(REPO, 'packages/devweft/src/main.ts'), 'ui'], { cwd: REPO, env, encoding: 'utf8' });
  return out.trim().split(/\s+/).filter(Boolean).pop();
}

const { chromium } = await import('playwright');
const browser = await chromium.launch();
const consoleMsgs = [];
const results = [];

async function capture(name, width, height, theme) {
  const ctx = await browser.newContext({ viewport: { width, height } });
  const page = await ctx.newPage();
  page.on('console', (msg) => consoleMsgs.push(`[${name}] console.${msg.type()}: ${msg.text()}`));
  page.on('pageerror', (err) => consoleMsgs.push(`[${name}] pageerror: ${err.message}`));
  page.on('requestfailed', (req) => consoleMsgs.push(`[${name}] requestfailed: ${req.url()} ${req.failure()?.errorText ?? ''}`));
  page.on('response', (res) => {
    if (res.status() >= 400) consoleMsgs.push(`[${name}] http-${res.status()}: ${res.url()}`);
  });
  await page.goto(uiUrl(), { waitUntil: 'load', timeout: 30000 });
  if (theme) await page.evaluate((t) => localStorage.setItem('devweft-theme', t), theme);
  await page.reload({ waitUntil: 'load', timeout: 30000 });
  await page.getByRole('button', { name: /Tasks & reviews/i }).first().click({ timeout: 10000 });
  await page.waitForTimeout(1200);
  consoleMsgs.push(`[${name}] STAGE after-nav console-count=${consoleMsgs.filter((m) => m.startsWith('[' + name + ']')).length}`);
  // Instrument: name the exact call that triggers CSP style violations.
  await page.evaluate(() => {
    const tag = (label) => { window.__cspTag = label; };
    const origParser = DOMParser.prototype.parseFromString;
    DOMParser.prototype.parseFromString = function (...a) { tag('DOMParser.parseFromString:' + String(a[1])); return origParser.apply(this, a); };
    const origSanitize = (window.DOMPurify && window.DOMPurify.sanitize) || null;
    if (origSanitize) {
      window.DOMPurify.sanitize = function (...a) { tag('DOMPurify.sanitize'); return origSanitize.apply(this, a); };
    }
    const origSetAttr = Element.prototype.setAttribute;
    Element.prototype.setAttribute = function (name, value) {
      if (String(name).toLowerCase() === 'style') tag('setAttribute(style):' + String(value).slice(0, 60));
      return origSetAttr.apply(this, arguments);
    };
    const origStyleSet = (window.CSSStyleDeclaration && window.CSSStyleDeclaration.prototype.setProperty) || null;
    if (origStyleSet) {
      window.CSSStyleDeclaration.prototype.setProperty = function (p, v) {
        tag('CSSOM.setProperty:' + p + '=' + String(v).slice(0, 40));
        return origStyleSet.apply(this, arguments);
      };
    }
    const origReplaceSync = (window.CSSStyleSheet && window.CSSStyleSheet.prototype.replaceSync) || null;
    if (origReplaceSync) {
      window.CSSStyleSheet.prototype.replaceSync = function (text) {
        tag('replaceSync len=' + String(text).length);
        return origReplaceSync.apply(this, arguments);
      };
    }
    // Include the active tag in subsequent console messages via a marker poller.
    window.__tagPoller = setInterval(() => {
      if (window.__cspTag) {
        console.log('CSP-TAG ' + window.__cspTag);
        window.__cspTag = null;
      }
    }, 25);
  });
  const row = page.locator('tr.task-row', { hasText: 'Render the deployment diagram' }).first();
  await row.click({ timeout: 10000 });
  consoleMsgs.push(`[${name}] STAGE after-row-click console-count=${consoleMsgs.filter((m) => m.startsWith('[' + name + ']')).length}`);
  const diagram = page.locator('.diagram-block').first();
  await diagram.waitFor({ timeout: 30000 });
  // The SVG now lives in a shadow root (CSP evidence fix); query through it.
  await page.waitForFunction(
    () => {
      const host = document.querySelector('.diagram-host');
      return host?.shadowRoot?.querySelector('svg') != null;
    },
    null,
    { timeout: 45000 },
  );
  consoleMsgs.push(`[${name}] STAGE after-svg console-count=${consoleMsgs.filter((m) => m.startsWith('[' + name + ']')).length}`);
  const probe = await page.evaluate(() => {
    const host = document.querySelector('.diagram-host');
    const root = host?.shadowRoot;
    const svg = root?.querySelector('svg') ?? null;
    const rect = svg?.querySelector('rect, polygon, path') ?? null;
    const fill = rect ? getComputedStyle(rect).fill : null;
    // Mermaid's transient measurement div lives outside the shadow root;
    // count remaining [style] holders separately so the numbers are honest.
    const strayDivs = [...document.querySelectorAll('body > div[style], body > div[id^="ddevweft"]')]
      .map((d) => (d.getAttribute('id') ?? '?') + ':' + (d.getAttribute('style') ?? '').slice(0, 40));
    return {
      hasSvg: svg !== null,
      scripts: root ? root.querySelectorAll('script').length : -1,
      handlers: root ? root.querySelectorAll('[onerror], [onclick], [onmouseover]').length : -1,
      styleElements: root ? root.querySelectorAll('style').length : -1,
      styleAttrsInSvg: svg ? svg.querySelectorAll('[style]').length : -1,
      strayStyleDivs: strayDivs,
      adoptedSheets: root ? (root.adoptedStyleSheets?.length ?? -1) : -1,
      firstShapeFill: fill,
      toggle: [...document.querySelectorAll('.diagram-toolbar button')].map((b) => b.textContent.trim()),
    };
  });
  await page.evaluate(() => { if (window.__tagPoller) clearInterval(window.__tagPoller); });
  await diagram.scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  const path = join(OUT, `${name}.png`);
  await page.screenshot({ path });
  const size = statSync(path).size;
  results.push({ name, width, height, theme, bytes: size, ...probe });
  console.log(name, 'bytes:', size, 'probe:', JSON.stringify(probe));
  await ctx.close();
}

try {
  await capture('mermaid-1440-dark', 1440, 1000, 'dark');
  await capture('mermaid-1440-light', 1440, 1000, 'light');
  await capture('mermaid-390-dark', 390, 844, 'dark');
} finally {
  await browser.close().catch(() => {});
  srv.kill('SIGTERM');
}

writeFileSync(join(OUT, 'capture-log.json'), JSON.stringify({ results, consoleMsgs }, null, 2) + '\n');
console.log('done. console messages:', consoleMsgs.length);
for (const m of consoleMsgs) console.log(m);
rmSync(home, { recursive: true, force: true });
