// Inert Markdown (M5-01, DW-021): raw HTML escaped, http/https anchors
// only. Skips cleanly with a clear message when markdown-it is absent
// (root npm run check must pass with no installed packages).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dependencyAvailable } from './deps.ts';

const available = dependencyAvailable('markdown-it');
const SKIP_MSG = 'SKIP: markdown-it not installed (run npm install at the workspace root to install web dependencies)';

async function render(source: string): Promise<string> {
  const mod = await import('../src/markdown.ts');
  return mod.renderMarkdown(source);
}

test('script and handler HTML in Markdown is inert (scenario: Script in Markdown is inert)', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await render('<script>alert(1)</script>\n\n<img src=x onerror=alert(2)>\n\n<div onclick="x()">hi</div>');
  // Raw HTML is escaped: no live tags or attributes reach the DOM. (The
  // words "onerror="/"onclick=" may appear inside the escaped text — they
  // are inert character data, not attributes.)
  assert.doesNotMatch(html, /<script/);
  assert.doesNotMatch(html, /<img/);
  assert.doesNotMatch(html, /<div/);
  assert.match(html, /&lt;script&gt;/);
});

test('headings, lists and code render; javascript: links lose their anchor (scenario: Unsafe link schemes lose their anchor)', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await render('# Title\n\n- one\n- two\n\n```\ncode <b>x</b>\n```\n\n[bad](javascript:alert(1)) and [good](https://example.com)');
  assert.match(html, /<h1/);
  assert.match(html, /<li>one<\/li>/);
  assert.match(html, /<code>/);
  assert.doesNotMatch(html, /href="javascript:/);
  assert.match(html, /href="https:\/\/example\.com"/);
});
