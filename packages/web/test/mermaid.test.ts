// Mermaid rendering (R-N16, DW-003/DW-021/DW-025; ADR-019/028, OA-19):
// owner licence exceptions let mermaid 12.4.1 render on demand under the
// strict security level; only DOMPurify-sanitised SVG reaches the DOM and
// every failure falls back to the inert source view.
//
// Pure-logic tests run anywhere. The DOM tests run in a real Chromium via
// Playwright (the repo's existing opt-in harness, DEVWEFT_BROWSER_TESTS=1,
// mirroring packages/devweft/src/browser/playwright/playwright.test.ts):
// they import the shipped mermaid.ts source with types stripped by Node,
// so they exercise the actual module against real Element/Node prototypes
// instead of skipping under the jsdom-less default harness. The served
// page carries the app's strict CSP, so a style-src violation in the
// render window fails the test rather than hiding.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { stripTypeScriptTypes } from 'node:module';
import type { AddressInfo } from 'node:net';
import {
  DIAGRAM_SECURE_KEYS,
  DIAGRAM_UNAVAILABLE_MESSAGE,
  diagramSourceView,
  diagramRenderOptions,
  renderDiagram,
} from '../src/mermaid.ts';
import { dependencyAvailable } from './deps.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const repoRoot = join(here, '..', '..', '..');

test('render options are strict with HTML labels off (scenario: Malicious diagram cannot run script)', () => {
  const opts = diagramRenderOptions('dark');
  assert.equal(opts.startOnLoad, false);
  assert.equal(opts.securityLevel, 'strict');
  assert.equal(opts.htmlLabels, false);
  assert.equal(opts.theme, 'dark');
  assert.equal(diagramRenderOptions('light').theme, 'default');
});

test('render options keep every mermaid default secure key and add the CSS carriers (scenario: Untrusted style config stays out of the render window)', () => {
  // mermaid 12.4.1 defaultConfig.secure, read from the installed package:
  // these six must never shrink — initialize() merges into siteConfig, and
  // sanitize() deletes ["secure", ...siteConfig.secure] from directives.
  const defaults = ['secure', 'securityLevel', 'startOnLoad', 'maxTextSize', 'suppressErrorRendering', 'maxEdges'];
  const opts = diagramRenderOptions('dark');
  for (const key of defaults) assert.ok(opts.secure.includes(key), `default secure key kept: ${key}`);
  for (const key of ['themeCSS', 'themeVariables', 'fontFamily', 'altFontFamily']) {
    assert.ok(opts.secure.includes(key), `CSS carrier secured: ${key}`);
  }
  assert.deepEqual(opts.secure, [...DIAGRAM_SECURE_KEYS]);
  assert.deepEqual(diagramRenderOptions('light').secure, [...DIAGRAM_SECURE_KEYS]);
});

test('a render failure falls back to the inert source view with the error (scenario: Source stays reachable and editable)', async () => {
  const source = 'graph TD\n  A-->B\n  click A call alert(1)';
  const result = await renderDiagram(source, 'dark', async () => {
    throw new Error('parse error: unexpected token');
  });
  assert.equal(result.kind, 'source');
  if (result.kind === 'source') {
    assert.equal(result.source, source);
    assert.match(result.message, /parse error/);
  }
});

test('the inert source view carries source as data with the note', () => {
  const source = 'graph TD\n  A-->B\n  click A call alert(1)';
  const view = diagramSourceView(source);
  assert.equal(view.source, source);
  assert.equal(view.message, DIAGRAM_UNAVAILABLE_MESSAGE);
  assert.match(view.message, /not available/i);
});

test('a valid diagram renders to sanitised SVG, never unsanitised markup (scenario: Diagram renders to sanitised SVG)', () => {
  // The always-on source pin: the sanitiser, the CSP-safe render window and
  // the shadow-root mount are the only path from mermaid output to the DOM.
  // The behavioural half (payload never reaches the DOM, prototypes are
  // restored) runs in Chromium below.
  const mod = readFileSync(join(here, '..', 'src', 'mermaid.ts'), 'utf8');
  assert.match(mod, /sanitizeDiagramSvg\(svg\)/);
  assert.match(mod, /USE_PROFILES:\s*\{\s*svg:\s*true,\s*svgFilters:\s*true\s*\}/);
  // Only the renderer-returned, sanitised string is ever typed as SVG output,
  // prepared (style extracted) before it can reach the DOM.
  assert.match(mod, /return \{ kind: 'svg', svgElement: prepared\.svgElement, cssText \}/);
  assert.match(mod, /export function prepareDiagramSvg/);
  assert.match(mod, /export function relocateInlineStyles/);
  // render() itself must run with CSP-safe style writes: mermaid sets style
  // attributes on its working nodes, and setAttribute('style', ...) is a
  // style-src violation in Chromium even on detached nodes.
  assert.match(mod, /export async function withCspSafeStyleWrites/);
  assert.match(mod, /withCspSafeStyleWrites\(\s*\(\) => mermaid\.render/);
  // render() also inserts a <style> element before draw(); converting that
  // insertion to a constructed sheet avoids the connected-tree violation
  // while preserving measurement. A connected render is required.
  assert.match(mod, /insertBefore/);
  assert.match(mod, /adoptedStyleSheets/);
  assert.doesNotMatch(mod, /diagramRenderContainer\(\)/);
  assert.match(mod, /querySelectorAll\('style'\)/);
  assert.match(mod, /removeAttribute\('style'\)/);
  // Overlapping renders are serialised before the patch window opens, so a
  // second render can never adopt the first render's wrappers as originals.
  assert.match(mod, /let renderQueue/);
  assert.match(mod, /renderQueue\.then\(\(\) => renderDiagramOnce/);
  // Untrusted stylesheet config is denied by mermaid's own sanitize() via
  // the secure list — no hand-rolled text stripping (review correction).
  assert.match(mod, /secure:\s*\[\.\.\.DIAGRAM_SECURE_KEYS\]/);
  assert.doesNotMatch(mod, /stripUntrustedStyleConfig/);
  const view = readFileSync(join(here, '..', 'src', 'markdown-view.ts'), 'utf8');
  assert.match(view, /attachShadow/);
  assert.match(view, /replaceSync/);
  assert.match(view, /adoptedStyleSheets/);
  // The view never injects raw diagram markup into the page document.
  assert.doesNotMatch(view, /dangerouslySetInnerHTML:\s*\{\s*__html:\s*result\.svg/);
});

test('the web source imports mermaid only lazily and declares it (ADR-028 licence gate)', () => {
  const mod = readFileSync(join(here, '..', 'src', 'mermaid.ts'), 'utf8');
  // No eager static import of mermaid; the dynamic import is the lazy path.
  const staticImport = new RegExp("^import\\s+[^'\"]*from\\s+['\"]mermaid['\"]", 'm');
  assert.doesNotMatch(mod, staticImport);
  assert.match(mod, /import\(\s*['"]mermaid['"]\s*\)/);
  assert.match(mod, /securityLevel:\s*['"]strict['"]/);
  assert.match(mod, /htmlLabels:\s*false/);
  // Declared by the web package alone: the root manifest carries no
  // mermaid entry (review R-N16 item 5).
  const root = JSON.parse(readFileSync(join(repoRoot, 'package.json'), 'utf8')) as { dependencies?: Record<string, string> };
  assert.equal(root.dependencies?.['mermaid'], undefined);
  const web = JSON.parse(readFileSync(join(repoRoot, 'packages', 'web', 'package.json'), 'utf8')) as { dependencies?: Record<string, string> };
  assert.equal(web.dependencies?.['mermaid'], '12.4.1');
  assert.equal(web.dependencies?.['dompurify'], '3.5.1');
});

// ---------------------------------------------------------------------------
// Real-browser DOM tests (existing Playwright harness, opt-in like
// DEVWEFT_BROWSER_TESTS=1 in playwright.test.ts). The module under test is
// the shipped source with types stripped server-side; the page runs under
// the app's strict style-src 'self' CSP so any violation is observable.
// ---------------------------------------------------------------------------

const realBrowserEnabled = process.env.DEVWEFT_BROWSER_TESTS === '1';
const BROWSER_SKIP = 'set DEVWEFT_BROWSER_TESTS=1 (with playwright installed) to run real-browser tests';

interface BrowserHarness {
  origin: string;
  moduleUrl: string;
  close: () => Promise<void>;
}

async function startHarness(): Promise<BrowserHarness> {
  const mermaidSource = readFileSync(join(repoRoot, 'packages', 'web', 'src', 'mermaid.ts'), 'utf8');
  // The module's lazy `import('mermaid')` is pointed at the built lazy
  // chunk (fully bundled, no bare specifiers) so the real renderDiagram
  // path — initialize options included — runs end-to-end in the page.
  const distAssets = join(repoRoot, 'packages', 'web', 'dist', 'assets');
  const chunkName = readdirSync(distAssets).find((n) => /^mermaid\.core-.*\.js$/.test(n));
  assert.ok(chunkName, 'built mermaid.core chunk must exist (run npm run web:build first)');
  const stripped = stripTypeScriptTypes(mermaidSource, { mode: 'strip' })
    .replace(/from\s+['"]dompurify['"]/, "from '/purify.mjs'")
    .replace(/import\(\s*['"]mermaid['"]\s*\)/, `import('/assets/${chunkName as string}')`);
  const purify = readFileSync(join(repoRoot, 'node_modules', 'dompurify', 'dist', 'purify.es.mjs'), 'utf8');
  // Same strict CSP the app serves (UI_CSP in packages/devweft/src/api):
  // style-src 'self' with no unsafe-inline/eval, so any inline-style
  // escape inside the render window surfaces as a console violation.
  const APP_CSP = "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; font-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'";
  const server: Server = createServer((req, res) => {
    const path = (req.url ?? '/').split('?')[0];
    if (path === '/mermaid.mjs') {
      res.writeHead(200, { 'content-type': 'text/javascript', 'content-security-policy': APP_CSP });
      res.end(stripped);
      return;
    }
    if (path === '/purify.mjs') {
      res.writeHead(200, { 'content-type': 'text/javascript', 'content-security-policy': APP_CSP });
      res.end(purify);
      return;
    }
    // The built bundle's assets (the lazy mermaid chunk imports sibling
    // diagram chunks by relative URL, so the whole directory is served).
    if (path.startsWith('/assets/')) {
      const file = join(distAssets, path.slice('/assets/'.length));
      if (existsSync(file)) {
        res.writeHead(200, { 'content-type': 'text/javascript', 'content-security-policy': APP_CSP });
        res.end(readFileSync(file));
        return;
      }
    }
    res.writeHead(200, { 'content-type': 'text/html', 'content-security-policy': APP_CSP });
    res.end('<!doctype html><html><head><title>mermaid dom tests</title></head><body></body></html>');
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = (server.address() as AddressInfo).port;
  const origin = `http://127.0.0.1:${port}`;
  return {
    origin,
    moduleUrl: `${origin}/mermaid.mjs`,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}

const BROWSER_TEST_OPTS = {
  skip: !realBrowserEnabled && BROWSER_SKIP,
  timeout: 120000,
} as const;

test(
  'browser: a malicious payload never reaches the DOM as markup (scenario: Script payload stays out of the DOM)',
  BROWSER_TEST_OPTS,
  async () => {
    assert.equal(dependencyAvailable('playwright'), true, 'playwright must be installed for the opt-in suite');
    const harness = await startHarness();
    const { chromium } = await import('playwright');
    const browser = await chromium.launch({ headless: true });
    try {
      const page = await browser.newPage();
      await page.goto(harness.origin, { waitUntil: 'load' });
      const payload = '<svg><script>alert(1)</script><a onmouseover="alert(2)"><text>x</text></a><foreignObject><body xmlns="http://www.w3.org/1999/xhtml"><img src=x onerror=alert(3)></body></foreignObject></svg>';
      const clean = await page.evaluate(async ({ moduleUrl, payload }) => {
        const mod = await import(moduleUrl);
        return mod.sanitizeDiagramSvg(payload);
      }, { moduleUrl: harness.moduleUrl, payload });
      assert.doesNotMatch(clean, /<script/i);
      assert.doesNotMatch(clean, /onerror/i);
      assert.doesNotMatch(clean, /onmouseover/i);
      assert.doesNotMatch(clean, /foreignObject/i);
      assert.match(clean, /<svg/i);
    } finally {
      await browser.close().catch(() => {});
      await harness.close();
    }
  },
);

test(
  'browser: prepareDiagramSvg extracts <style> CSS and moves style attributes to the CSSOM (scenario: CSP-safe diagram styles)',
  BROWSER_TEST_OPTS,
  async () => {
    const harness = await startHarness();
    const { chromium } = await import('playwright');
    const browser = await chromium.launch({ headless: true });
    try {
      const page = await browser.newPage();
      const violations: string[] = [];
      page.on('console', (msg) => {
        if (/violates the following Content Security Policy|Refused to/i.test(msg.text())) violations.push(msg.text());
      });
      await page.goto(harness.origin, { waitUntil: 'load' });
      const probe = await page.evaluate(async (moduleUrl) => {
        const mod = await import(moduleUrl);
        const svg = '<svg xmlns="http://www.w3.org/2000/svg"><style>.n{fill:#fff}</style><rect class="n" style="fill: #123456; stroke: none" width="10" height="10"/></svg>';
        const prepared = mod.prepareDiagramSvg(svg);
        const live = prepared.svgElement.cloneNode(true) as SVGSVGElement;
        document.body.appendChild(live);
        mod.relocateInlineStyles(live);
        const rect = live.querySelector('rect');
        return {
          cssText: prepared.cssText,
          hasStyleEl: live.querySelector('style') !== null,
          fill: rect?.style.fill ?? null,
          // Chromium reflects CSSOM writes back into the style attribute;
          // the attribute must be that reflection (equal to cssText), never
          // an authored attribute — the CSP violations array is the gate.
          attrEqualsCssom: rect !== null && rect.getAttribute('style') === rect.style.cssText,
        };
      }, harness.moduleUrl);
      assert.match(probe.cssText, /\.n\{fill:#fff\}/);
      assert.equal(probe.hasStyleEl, false);
      assert.match(probe.fill ?? '', /#123456|rgb\(18,\s*52,\s*86\)/i);
      assert.equal(probe.attrEqualsCssom, true);
      assert.deepEqual(violations, []);
    } finally {
      await browser.close().catch(() => {});
      await harness.close();
    }
  },
);

test(
  'browser: withCspSafeStyleWrites converts style attributes to CSSOM writes, captures inserted style CSS, and restores prototypes after success and throw (scenario: CSP-safe diagram styles)',
  BROWSER_TEST_OPTS,
  async () => {
    const harness = await startHarness();
    const { chromium } = await import('playwright');
    const browser = await chromium.launch({ headless: true });
    try {
      const page = await browser.newPage();
      const violations: string[] = [];
      page.on('console', (msg) => {
        if (/violates the following Content Security Policy|Refused to/i.test(msg.text())) violations.push(msg.text());
      });
      await page.goto(harness.origin, { waitUntil: 'load' });
      const probe = await page.evaluate(async (moduleUrl) => {
        const mod = await import(moduleUrl);
        const origSet = Element.prototype.setAttribute;
        const origInsert = Node.prototype.insertBefore;
        const origAppend = Node.prototype.appendChild;
        const docSheetsBefore = document.adoptedStyleSheets.length;

        // Window 1: setAttribute('style') becomes CSSOM writes. Chromium
        // reflects CSSOM back into the attribute, so pin the invariant that
        // matters: the original setAttribute is never called with 'style'
        // (that call is the style-src violation); the declarations land in
        // the CSSOM instead.
        const div = document.createElement('div');
        let styleWritesViaAttr = 0;
        Element.prototype.setAttribute = function (n: string, v: string) {
          if (String(n).toLowerCase() === 'style') styleWritesViaAttr += 1;
          return origSet.call(this, n, v);
        };
        const captured1: string[] = [];
        try {
          await mod.withCspSafeStyleWrites(async () => {
            div.setAttribute('style', 'fill: #123456; font-size: 12px');
          }, undefined, captured1);
        } finally {
          Element.prototype.setAttribute = origSet;
        }
        const afterSuccess = {
          setRestored: Element.prototype.setAttribute === origSet,
          insertRestored: Node.prototype.insertBefore === origInsert,
          appendRestored: Node.prototype.appendChild === origAppend,
          styleWritesViaAttr,
          cssText: div.style.cssText,
          captured: captured1,
        };

        // Window 2: an inserted <style> is captured, never connected, and
        // its temporary document adoption is removed afterwards.
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        document.body.appendChild(svg);
        const style = document.createElementNS('http://www.w3.org/2000/svg', 'style');
        style.textContent = '.x { fill: #123456; }';
        const captured2: string[] = [];
        await mod.withCspSafeStyleWrites(async () => {
          svg.insertBefore(style, null);
        }, undefined, captured2);
        const afterCapture = {
          connected: svg.contains(style),
          captured: captured2,
          docSheetsAfter: document.adoptedStyleSheets.length,
          restored: Element.prototype.setAttribute === origSet && Node.prototype.insertBefore === origInsert,
        };

        // Window 3: the callback throws — prototypes must still be restored.
        let threw = false;
        try {
          await mod.withCspSafeStyleWrites(async () => {
            throw new Error('boom inside render');
          });
        } catch {
          threw = true;
        }
        svg.remove();
        return {
          afterSuccess,
          afterCapture,
          docSheetsBefore,
          threw,
          restoredAfterThrow:
            Element.prototype.setAttribute === origSet &&
            Node.prototype.insertBefore === origInsert &&
            Node.prototype.appendChild === origAppend,
        };
      }, harness.moduleUrl);

      assert.equal(probe.afterSuccess.setRestored, true);
      assert.equal(probe.afterSuccess.insertRestored, true);
      assert.equal(probe.afterSuccess.appendRestored, true);
      assert.equal(probe.afterSuccess.styleWritesViaAttr, 0);
      assert.match(probe.afterSuccess.cssText, /fill:\s*#123456|fill:\s*rgb\(18,\s*52,\s*86\)/i);
      assert.match(probe.afterSuccess.cssText, /font-size:\s*12px/i);
      assert.deepEqual(probe.afterSuccess.captured, []);
      assert.equal(probe.afterCapture.connected, false);
      assert.deepEqual(probe.afterCapture.captured, ['.x { fill: #123456; }']);
      assert.equal(probe.afterCapture.docSheetsAfter, probe.docSheetsBefore);
      assert.equal(probe.afterCapture.restored, true);
      assert.equal(probe.threw, true);
      assert.equal(probe.restoredAfterThrow, true);
      assert.deepEqual(violations, []);
    } finally {
      await browser.close().catch(() => {});
      await harness.close();
    }
  },
);

test(
  'browser: overlapping renders are serialised and leave the prototypes identical (scenario: CSP-safe diagram styles)',
  BROWSER_TEST_OPTS,
  async () => {
    const harness = await startHarness();
    const { chromium } = await import('playwright');
    const browser = await chromium.launch({ headless: true });
    try {
      const page = await browser.newPage();
      await page.goto(harness.origin, { waitUntil: 'load' });
      const probe = await page.evaluate(async (moduleUrl) => {
        const mod = await import(moduleUrl);
        const origSet = Element.prototype.setAttribute;
        const origInsert = Node.prototype.insertBefore;
        const origAppend = Node.prototype.appendChild;
        const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));
        const order: string[] = [];
        const fakeLoader = (label: string, ms: number, fail: boolean) => async () => ({
          initialize: () => {},
          render: async () => {
            order.push('start:' + label);
            await delay(ms);
            // A style write inside the window: must stay CSSOM-only.
            document.createElement('div').setAttribute('style', 'color: red');
            order.push('end:' + label);
            if (fail) throw new Error('render exploded: ' + label);
            return { svg: '<svg xmlns="http://www.w3.org/2000/svg"><rect width="10" height="10"/></svg>' };
          },
        });
        const [a, b, c] = await Promise.all([
          mod.renderDiagram('graph TD A-->B', 'dark', fakeLoader('a', 60, false)),
          mod.renderDiagram('graph TD C-->D', 'dark', fakeLoader('b', 10, false)),
          mod.renderDiagram('graph TD E-->F', 'dark', fakeLoader('c', 5, true)),
        ]);
        return {
          order,
          kinds: [a.kind, b.kind, c.kind],
          setIdentical: Element.prototype.setAttribute === origSet,
          insertIdentical: Node.prototype.insertBefore === origInsert,
          appendIdentical: Node.prototype.appendChild === origAppend,
        };
      }, harness.moduleUrl);

      // Serialised: b and c start only after a fully finished, despite their
      // shorter delays — no interleaving, no leaked wrappers, and the
      // throwing render still restored everything.
      assert.deepEqual(probe.order, ['start:a', 'end:a', 'start:b', 'end:b', 'start:c', 'end:c']);
      assert.deepEqual(probe.kinds, ['svg', 'svg', 'source']);
      assert.equal(probe.setIdentical, true);
      assert.equal(probe.insertIdentical, true);
      assert.equal(probe.appendIdentical, true);
    } finally {
      await browser.close().catch(() => {});
      await harness.close();
    }
  },
);

// The secure list must neutralise untrusted stylesheet config on every
// directive/frontmatter path mermaid parses — including the YAML surface
// forms that bypassed the old hand-rolled text stripper: flow mapping,
// quoted key, explicit key, and an %%{init}%% directive. Each carries a
// distinctive sentinel declaration; if any reached the rendered CSS (the
// captured <style> text adopted during the window, reused for the shadow
// mount), the sentinel would appear in cssText.
test(
  'browser: themeCSS in frontmatter flow-mapping, quoted-key and explicit-key forms and in %%{init}%% has no effect on rendered CSS (scenario: Untrusted style config stays out of the render window)',
  BROWSER_TEST_OPTS,
  async () => {
    const harness = await startHarness();
    const { chromium } = await import('playwright');
    const browser = await chromium.launch({ headless: true });
    try {
      const page = await browser.newPage();
      const violations: string[] = [];
      page.on('console', (msg) => {
        if (/violates the following Content Security Policy|Refused to/i.test(msg.text())) violations.push(msg.text());
      });
      await page.goto(harness.origin, { waitUntil: 'load' });
      const SENTINEL = 'injected-sentinel-7f3a';
      const diagram = 'graph TD\n  A[Plan] --> B{Review}';
      const cases: Array<{ name: string; source: string }> = [
        {
          name: 'frontmatter flow-mapping',
          source: `---\nconfig: {themeCSS: ".${SENTINEL}{fill:#abcabc}"}\n---\n${diagram}`,
        },
        {
          name: 'frontmatter quoted key',
          source: `---\nconfig:\n  "themeCSS": ".${SENTINEL}{fill:#abcabc}"\n---\n${diagram}`,
        },
        {
          name: 'frontmatter explicit key',
          source: `---\nconfig:\n  ? themeCSS\n  : ".${SENTINEL}{fill:#abcabc}"\n---\n${diagram}`,
        },
        {
          name: 'init directive',
          source: `%%{init: {"themeCSS": ".${SENTINEL}{fill:#abcabc}"}}%%\n${diagram}`,
        },
        {
          name: 'init directive themeVariables fontFamily',
          source: `%%{init: {"themeVariables": {"fontFamily": "${SENTINEL}"}}}%%\n${diagram}`,
        },
      ];
      for (const c of cases) {
        const probe = await page.evaluate(async ({ moduleUrl, source }) => {
          const mod = await import(moduleUrl);
          const result = await mod.renderDiagram(source, 'dark');
          return {
            kind: result.kind,
            cssText: result.kind === 'svg' ? result.cssText : '',
            message: result.kind === 'source' ? result.message : null,
          };
        }, { moduleUrl: harness.moduleUrl, source: c.source });
        assert.equal(probe.kind, 'svg', `${c.name}: renders (got: ${probe.message})`);
        assert.doesNotMatch(probe.cssText, new RegExp(SENTINEL), `${c.name}: sentinel CSS must not reach the rendered stylesheet`);
        assert.doesNotMatch(probe.cssText, /#abcabc/, `${c.name}: injected declaration must not reach the rendered stylesheet`);
      }
      assert.deepEqual(violations, []);
    } finally {
      await browser.close().catch(() => {});
      await harness.close();
    }
  },
);
