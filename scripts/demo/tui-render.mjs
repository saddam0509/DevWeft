// Render tui-capture.py byte dumps to PNGs with xterm.js in Chromium.
// Usage: node scripts/demo/tui-render.mjs <steps-dir> <out-dir> [cols rows]
import { chromium } from 'playwright';
import { readFileSync, readdirSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

const [dir, out, colsArg, rowsArg] = process.argv.slice(2);
const cols = Number(colsArg ?? 140);
const rows = Number(rowsArg ?? 40);
mkdirSync(out, { recursive: true });
const root = resolve(new URL('../..', import.meta.url).pathname);
const js = readFileSync(join(root, 'node_modules/@xterm/xterm/lib/xterm.js'), 'utf8');
const css = readFileSync(join(root, 'node_modules/@xterm/xterm/css/xterm.css'), 'utf8');
const geist = join(root, 'node_modules/@fontsource-variable/geist-mono/files');
const fontFile = readdirSync(geist).find((f) => f.endsWith('latin-wght-normal.woff2'));
const font = readFileSync(join(geist, fontFile)).toString('base64');

const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
try {
  const page = await browser.newPage({ deviceScaleFactor: 2, viewport: { width: 1600, height: 1000 } });
  await page.setContent(`<!doctype html><html><head><style>${css}
    @font-face{font-family:'Geist Mono';src:url(data:font/woff2;base64,${font}) format('woff2');}
    body{margin:0;background:#090e1c}#t{display:inline-block;padding:16px;background:#090e1c}</style></head>
    <body><div id="t"></div></body></html>`);
  await page.addScriptTag({ content: js });
  await page.evaluate(async ({ cols, rows }) => {
    await document.fonts.load("14px 'Geist Mono'");
    // eslint-disable-next-line no-undef
    window.term = new Terminal({ cols, rows, fontFamily: "'Geist Mono', monospace", fontSize: 14, lineHeight: 1.15, theme: { background: '#090e1c' }, allowProposedApi: true });
    window.term.open(document.getElementById('t'));
  }, { cols, rows });
  for (const f of readdirSync(dir).filter((n) => n.endsWith('.bin')).sort()) {
    const bytes = [...readFileSync(join(dir, f))];
    await page.evaluate((b) => new Promise((done) => { window.term.reset(); window.term.write(new Uint8Array(b), done); }), bytes);
    await page.waitForTimeout(150);
    await page.locator('#t').screenshot({ path: join(out, f.replace('.bin', '.png')) });
    console.log(`rendered ${f}`);
  }
} finally {
  await browser.close();
}
