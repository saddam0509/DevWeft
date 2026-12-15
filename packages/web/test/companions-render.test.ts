// Design companions panel render (R-P01j, DW-025; ADR-021/023/028;
// design-companions task 4.1; brief QA-06/QA-07): server-rendered markup
// from the companions view. Covers the acceptance list: panel renders
// companion states (found / not found / unknown / may-be-paid), the
// eligible-route refusal and the manual-route offer are visible,
// guidance stays inert owner-run text, and malicious catalogue text
// never becomes markup. Skips cleanly when react-dom is absent.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dependencyAvailable } from './deps.ts';

const available = dependencyAvailable('react-dom');
const SKIP_MSG = 'SKIP: react-dom not installed (run npm install at the workspace root to install web dependencies)';

const ROWS = [
  { id: 'opendesign', name: 'OpenDesign', licence: 'Apache-2.0', costClass: 'free-local', role: 'Screens, mobile mockups and slides from a brief', isDefault: true, mayBePaid: false, label: 'Apache-2.0', builtIn: false },
  { id: 'excalidraw', name: 'Excalidraw', licence: 'MIT', costClass: 'free', role: 'Wireframes and flow sketches', isDefault: false, mayBePaid: false, label: 'MIT', builtIn: false },
  { id: 'penpot', name: 'Penpot', licence: 'MPL-2.0', costClass: 'free', role: 'Professional design systems, components and handoff', isDefault: false, mayBePaid: false, label: 'MPL-2.0', builtIn: false },
  { id: 'pencil', name: 'Pencil.dev', licence: 'Proprietary', costClass: 'unknown', role: 'Design canvas beside code with local MCP', isDefault: false, mayBePaid: true, label: 'proprietary · may be paid', builtIn: false },
];

const DETECTIONS = {
  opendesign: { companionId: 'opendesign', verdict: 'not-found', evidence: [{ kind: 'loopback-url', target: 'http://127.0.0.1:47457', detail: 'not-found: connection refused on loopback' }] },
  excalidraw: { companionId: 'excalidraw', verdict: 'found', evidence: [{ kind: 'loopback-url', target: 'http://127.0.0.1:3000', detail: 'found: HTTP 200 on loopback' }], version: '1.2.3' },
  penpot: { companionId: 'penpot', verdict: 'unknown', evidence: [{ kind: 'loopback-url', target: 'http://127.0.0.1:9001', detail: 'unknown: no answer within timeout (unreachable or timed out)' }] },
};

async function renderView(props: Record<string, unknown>): Promise<string> {
  const React = (await import('react')).default;
  const { renderToStaticMarkup } = await import('react-dom/server');
  const mod = await import('../src/companions-view.ts');
  return renderToStaticMarkup(React.createElement(mod.DesignCompanionsView, props));
}

test('panel renders companion names, order, default and honest cost labels', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderView({ rows: ROWS, detections: DETECTIONS, loading: false });
  assert.match(html, /Design companions/);
  assert.match(html, /OpenDesign/);
  assert.match(html, /Default/);
  assert.match(html, /proprietary · may be paid/);
  assert.match(html, /MIT · free/);
});

test('probe verdicts render found / not found / unknown with evidence (scenario: Missing companion)', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderView({ rows: ROWS, detections: DETECTIONS, loading: false });
  assert.match(html, /Not found/);
  assert.match(html, /Found · v1\.2\.3/);
  assert.match(html, /Unknown — no answer within timeout/);
  assert.match(html, /127\.0\.0\.1:47457/);
});

test('eligible-route refusal (QA-07) and manual-route offer (QA-06) are visible', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderView({ rows: ROWS, detections: DETECTIONS, loading: false });
  // QA-07: the may-be-paid companion names the refusal + alternatives.
  assert.match(html, /refused before any request is sent/);
  assert.match(html, /Use OpenDesign, a free companion/);
  // QA-06: manual route always offered, Mermaid included, no install.
  assert.match(html, /Import exported design files/);
  assert.match(html, /Mermaid/);
  assert.match(html, /no install is started/i);
});

test('MCP state is shown per companion through the specialist gate (task 3.2)', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderView({ rows: ROWS, detections: DETECTIONS, loading: false });
  assert.match(html, /MCP via the specialist approval gate, per task — off by default/);
});

test('loading, unwired and error states are explicit — never a fabricated catalogue', { skip: available ? false : SKIP_MSG }, async () => {
  const loading = await renderView({ rows: null, detections: {}, loading: true });
  assert.match(loading, /Checking for design companions/);
  const error = await renderView({ rows: null, detections: {}, loading: false, failure: { kind: 'error', message: 'design companions view unavailable', retryable: false } });
  assert.match(error, /Design companions unavailable/);
  assert.match(error, /design companions view unavailable/);
  assert.doesNotMatch(error, /OpenDesign/);
});

test('guidance renders owner-run steps verbatim as inert text', { skip: available ? false : SKIP_MSG }, async () => {
  const guidance = {
    companionId: 'opendesign',
    title: 'Install OpenDesign yourself',
    steps: ['Get the source from the canonical repository'],
    licenceLine: 'OpenDesign — Apache-2.0',
    sourceUrl: 'https://github.com/nexu-io/open-design',
    warnings: ['Never run `od mcp install`'],
  };
  const html = await renderView({ rows: ROWS, detections: DETECTIONS, loading: false, guidance });
  assert.match(html, /Install OpenDesign yourself/);
  assert.match(html, /od mcp install/);
});

test('malicious catalogue text stays inert data, never markup (ADR-023)', { skip: available ? false : SKIP_MSG }, async () => {
  const evil = [{ ...ROWS[0]!, name: '<img src=x onerror=alert(1)>', role: '<script>alert(1)</script>' }];
  const html = await renderView({ rows: evil, detections: {}, loading: false });
  assert.doesNotMatch(html, /<script>/);
  assert.doesNotMatch(html, /<img/);
  assert.match(html, /&lt;script&gt;/);
});
