// Knowledge Search view render (R-N04, DW-013; ADR-025/018/023):
// server-rendered markup from the search view. Covers the acceptance
// list: results render path/kind/snippet with the match highlighted,
// the no-index-yet state carries the next action, empty and error
// states are explicit, malicious snippet text stays inert. Skips
// cleanly when react-dom is absent (install-free root check).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dependencyAvailable } from './deps.ts';

const available = dependencyAvailable('react-dom');
const SKIP_MSG = 'SKIP: react-dom not installed (run npm install at the workspace root to install web dependencies)';

const ROWS = [
  { path: 'src/routes.ts', kind: 'code', snippet: 'the quokka router handles Quokka requests', score: 1.25 },
  { path: 'docs/guide.md', kind: 'doc', snippet: 'quokka habitat notes', score: 0.5 },
];

async function renderView(props: Record<string, unknown>): Promise<string> {
  const React = (await import('react')).default;
  const { renderToStaticMarkup } = await import('react-dom/server');
  const mod = await import('../src/knowledge-search-view.ts');
  return renderToStaticMarkup(React.createElement(mod.KnowledgeSearchView, props));
}

const BASE = { query: 'quokka', kindFilter: 'all', outcome: null };

test('results list path, kind and highlighted snippet (scenario: Search returns highlighted results)', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderView({ ...BASE, outcome: { kind: 'results', rows: ROWS } });
  assert.match(html, /src\/routes\.ts/);
  assert.match(html, /code/);
  assert.match(html, /<mark[^>]*>quokka<\/mark>/);
  assert.match(html, /<mark[^>]*>Quokka<\/mark>/);
  assert.match(html, /2 results/);
});

test('no-index state shows the next action, not a blank panel (scenario: No index yet state)', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderView({ ...BASE, outcome: { kind: 'no-index' } });
  assert.match(html, /No index yet/);
  assert.match(html, /devweft knowledge/);
});

test('empty result set is an explicit state naming the query', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderView({ ...BASE, outcome: { kind: 'empty' } });
  assert.match(html, /No matches for/);
  assert.match(html, /quokka/);
});

test('rk20 F5: never-synced project reads Nothing indexed yet, never No matches', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderView({ ...BASE, outcome: { kind: 'nothing-indexed' } });
  assert.match(html, /Nothing indexed yet/);
  assert.doesNotMatch(html, /No matches for/);
  assert.match(html, /indexed when a project is registered|devweft knowledge/);
});

test('rk20 F5: in-flight search on a never-synced project reads Indexing', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderView({ ...BASE, outcome: { kind: 'nothing-indexed' }, searching: true });
  assert.match(html, /Indexing…/);
});

test('error state shows the failure message and a retry when retryable', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderView({
    ...BASE,
    outcome: { kind: 'error', failure: { kind: 'unreachable', message: 'Controller unreachable. Is `devweft serve` running?', retryable: true } },
    onRetry: () => undefined,
  });
  assert.match(html, /Search failed/);
  assert.match(html, /Controller unreachable/);
  assert.match(html, /Retry/);
});

test('idle state (no search yet) is explicit and inert snippet text never becomes markup', { skip: available ? false : SKIP_MSG }, async () => {
  const idle = await renderView({ ...BASE });
  assert.match(idle, /Search the project knowledge index/);
  // WUX-27: the shared empty state (icon + title), not a bare text line.
  assert.match(idle, /class="empty-state"/);
  assert.match(idle, /class="empty-icon"/);
  const evil = await renderView({
    query: 'x',
    kindFilter: 'all',
    outcome: { kind: 'results', rows: [{ path: 'a.md', kind: 'doc', snippet: '<script>alert(1)</script>', score: 1 }] },
  });
  assert.doesNotMatch(evil, /<script>/);
  assert.match(evil, /&lt;script&gt;/);
});

test('the kind filter offers all kinds and the query box is labelled', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderView({ ...BASE });
  for (const kind of ['doc', 'spec', 'adr', 'task', 'code']) {
    assert.match(html, new RegExp(`value="${kind}"`), kind);
  }
  assert.match(html, /aria-label="Knowledge search query"/);
});

test('controller match markers around query words are stripped; code brackets stay', { skip: available ? false : SKIP_MSG }, async () => {
  const { stripMatchMarkers } = await import('../src/knowledge-search-view.ts');
  assert.equal(stripMatchMarkers('The [quokka] must never block', 'quokka'), 'The quokka must never block');
  assert.equal(stripMatchMarkers('arr[i] = [Quokka]', 'quokka'), 'arr[i] = Quokka');
});

test('WUX-26: snippets drop Markdown syntax but keep the words', async () => {
  const { plainSnippet } = await import('../src/knowledge-search-view.ts');
  assert.equal(plainSnippet('## Install\n- run **npm** `ci` see [the guide](https://x.y/z)'), 'Install run npm ci see the guide');
  assert.equal(plainSnippet('C# and F# stay; a#b stays'), 'C# and F# stay; a#b stays');
});

// WUX-26: a long path wraps only after a slash, never inside a file name.
test('result path offers a break after each slash only', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderView({ ...BASE, outcome: { kind: 'results', rows: ROWS } });
  assert.match(html, /src\/<wbr\/>routes\.ts/);
  assert.match(html, /title="src\/routes\.ts"/);
});
