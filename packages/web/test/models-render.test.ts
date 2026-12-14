// Model catalogue view render (R-N04, DW-005/DW-021; ADR-021):
// server-rendered markup from the models view. Covers the unknown=paid
// label, the four-cell filter behaviour at the row level, inline
// overlay validation errors, the refresh button, and inert malicious
// text. Skips cleanly when react-dom is absent (install-free check).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dependencyAvailable } from './deps.ts';

const available = dependencyAvailable('react-dom');
const SKIP_MSG = 'SKIP: react-dom not installed (run npm install at the workspace root to install web dependencies)';

const ROWS = [
  { provider: 'ollama', model: 'llama3', priceClass: 'free', eligible: true, reasons: [], toolSupport: 'yes', source: 'snapshot', access: 'local' },
  { provider: 'mystery', model: 'no-price', priceClass: 'unknown', eligible: false, reasons: ['access-unverified', 'spend-unknown', 'no-tool-calls'], toolSupport: 'no', source: 'snapshot', access: null },
];

const FORM = {
  provider: '',
  model: '',
  access: 'api-key',
  toolCall: true,
  trainsOnPrompts: false,
  costInput: '',
  costOutput: '',
  context: '',
  evidence: '',
};

async function renderView(props: Record<string, unknown>): Promise<string> {
  const React = (await import('react')).default;
  const { renderToStaticMarkup } = await import('react-dom/server');
  const mod = await import('../src/models-view.ts');
  return renderToStaticMarkup(React.createElement(mod.ModelsView, props));
}

function base(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    rows: ROWS,
    failure: null,
    snapshotAt: 1700000000000,
    filter: { freeOnly: false, eligibleOnly: false },
    form: { ...FORM },
    formIssues: {},
    canSubmitOverlay: true,
    ...overrides,
  };
}

test('catalogue table renders provider, model, price, eligibility and tools', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderView(base());
  assert.match(html, /llama3/);
  assert.match(html, /ollama/);
  assert.match(html, /free/);
  assert.match(html, /eligible/);
  assert.match(html, /tools: yes/);
});

test('unknown price reads as paid (scenario: Unknown price reads as paid)', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderView(base());
  assert.match(html, /paid \(unknown price\)/);
  assert.match(html, /not eligible — access-unverified, spend-unknown, no-tool-calls/);
});

test('the refresh button and both filters render', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderView(base());
  assert.match(html, /Refresh catalogue/);
  assert.match(html, /Free only/);
  assert.match(html, /Eligible only/);
});

// Architect review R-N04 correction 1 + web-ui-consistency 3.4:
// Refresh is the quiet header secondary; the overlay entry is a
// modal whose description sits under its heading.
test('one primary button per page: refresh is secondary, record is primary', { skip: available ? false : SKIP_MSG }, async () => {
  const closed = await renderView(base());
  assert.match(closed, /btn btn-secondary[^>]*>Refresh catalogue/);
  assert.match(closed, /Add reviewed overlay entry/);
  const open = await renderView(base({ overlayOpen: true, onOpenOverlay: () => undefined, onCloseOverlay: () => undefined }));
  assert.match(open, /role="dialog"/);
  assert.match(open, /Record reviewed entry/);
});

test('overlay description renders under its heading', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderView(base({ overlayOpen: true, onOpenOverlay: () => undefined, onCloseOverlay: () => undefined }));
  const headingAt = html.indexOf('Add reviewed overlay entry');
  const noteAt = html.indexOf('trusted');
  const submitAt = html.indexOf('Record reviewed entry');
  assert.ok(headingAt >= 0 && noteAt > headingAt && submitAt > noteAt, 'heading, note, submit in order');
});

test('overlay form shows inline validation errors (scenario: Overlay validation is inline)', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderView(base({
    overlayOpen: true, onOpenOverlay: () => undefined, onCloseOverlay: () => undefined,
    formIssues: {
      provider: 'Provider is required.',
      evidence: 'Evidence is required — it is stored with the entry.',
    },
  }));
  assert.match(html, /Provider is required\./);
  assert.match(html, /Evidence is required/);
  assert.match(html, /Add reviewed overlay entry/);
});

test('without local scope the overlay form shows the scope note and no submit', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderView(base({ canSubmitOverlay: false, overlayOpen: true, onOpenOverlay: () => undefined, onCloseOverlay: () => undefined }));
  assert.match(html, /cannot record overlay entries/);
  assert.doesNotMatch(html, /Record reviewed entry/);
});

test('empty catalogue is an explicit state with the next action', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderView(base({ rows: [] }));
  assert.match(html, /No models in the catalogue/);
  assert.match(html, /Refresh the catalogue/);
});

test('malicious model text stays inert', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderView(base({
    rows: [{ provider: '<script>alert(1)</script>', model: 'm', priceClass: 'unknown', eligible: false, reasons: ['spend-unknown'], toolSupport: 'unknown', source: 'snapshot', access: null }],
  }));
  assert.doesNotMatch(html, /<script>/);
  assert.match(html, /&lt;script&gt;/);
});
