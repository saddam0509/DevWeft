// Design companions model (R-P01j, DW-025; ADR-021/028; design-companions
// task 4.1; brief QA-06/QA-07): pure helpers over the read-only
// `GET /v1/design-companions*` seam (tasks 3.0–3.2). Covers the panel
// acceptance list: ordered catalogue joins with probe verdicts, the
// eligible-route refusal text + alternatives (QA-07), the manual route
// offer (QA-06), launch/MCP capability derivation, and the API client
// request shapes (GET only — the panel never launches, installs or
// writes). No network beyond a stubbed fetch.
import { test } from 'node:test';
import assert from 'node:assert/strict';

interface StubResponse { status: number; body: unknown }

function stubFetch(respond: (url: string) => StubResponse, calls: Array<{ url: string; init?: RequestInit }>): typeof fetch {
  return (async (input: string | URL | Request, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    calls.push({ url, init });
    const r = respond(url);
    return new Response(typeof r.body === 'string' ? r.body : JSON.stringify(r.body), { status: r.status, headers: { 'content-type': 'application/json' } });
  }) as typeof fetch;
}

async function withFetch<T>(respond: (url: string) => StubResponse, fn: (calls: Array<{ url: string; init?: RequestInit }>) => Promise<T>): Promise<T> {
  const calls: Array<{ url: string; init?: RequestInit }> = [];
  const original = globalThis.fetch;
  globalThis.fetch = stubFetch(respond, calls);
  try { return await fn(calls); } finally { globalThis.fetch = original; }
}

// Fixture rows mirror the server's CompanionView contract (catalogue.ts).
const ROWS = [
  { id: 'opendesign', name: 'OpenDesign', licence: 'Apache-2.0', costClass: 'free-local', role: 'Screens, mobile mockups and slides from a brief, driven by your coding agent', isDefault: true, mayBePaid: false, label: 'Apache-2.0', builtIn: false },
  { id: 'excalidraw', name: 'Excalidraw', licence: 'MIT', costClass: 'free', role: 'Wireframes and flow sketches with portable .excalidraw files', isDefault: false, mayBePaid: false, label: 'MIT', builtIn: false },
  { id: 'penpot', name: 'Penpot', licence: 'MPL-2.0', costClass: 'free', role: 'Professional design systems, components and handoff', isDefault: false, mayBePaid: false, label: 'MPL-2.0', builtIn: false },
  { id: 'open-codesign', name: 'Open CoDesign', licence: 'MIT', costClass: 'free-byok', role: 'Alternative desktop generator, bring your own model', isDefault: false, mayBePaid: false, label: 'MIT', builtIn: false },
  { id: 'pencil', name: 'Pencil.dev', licence: 'Proprietary', costClass: 'unknown', role: 'Design canvas beside code with local MCP and .pen files', isDefault: false, mayBePaid: true, label: 'proprietary · may be paid', builtIn: false },
];

const DETECTIONS = {
  opendesign: { companionId: 'opendesign', verdict: 'not-found', evidence: [{ kind: 'loopback-url', target: 'http://127.0.0.1:47457', detail: 'not-found: connection refused on loopback' }] },
  excalidraw: { companionId: 'excalidraw', verdict: 'found', evidence: [{ kind: 'loopback-url', target: 'http://127.0.0.1:3000', detail: 'found: HTTP 200 on loopback' }], version: '1.2.3' },
  penpot: { companionId: 'penpot', verdict: 'unknown', evidence: [{ kind: 'loopback-url', target: 'http://127.0.0.1:9001', detail: 'unknown: no answer within timeout' }] },
};

test('companionsSummary joins catalogue rows with probe verdicts in catalogue order', async () => {
  const { companionsSummary } = await import('../src/companions.ts');
  const summary = companionsSummary(ROWS, DETECTIONS);
  assert.deepEqual(summary.map((s) => s.id), ['opendesign', 'excalidraw', 'penpot', 'open-codesign', 'pencil']);
  assert.equal(summary[0]?.verdictLine, 'Not found');
  assert.equal(summary[1]?.verdictLine, 'Found · v1.2.3');
  assert.equal(summary[2]?.verdictLine, 'Unknown — no answer within timeout');
  // No detection fetched yet: honest "not checked", never a guessed verdict.
  assert.equal(summary[3]?.verdictLine, 'Not checked yet');
});

test('manual route offer is present with and without a found companion (QA-06)', async () => {
  const { manualRouteCopy } = await import('../src/companions.ts');
  const none = manualRouteCopy([]);
  assert.equal(none.status, 'No companion found');
  assert.match(none.message, /Import exported design files \(PNG, SVG, \.excalidraw, \.penpot\)/);
  assert.match(none.message, /Mermaid/);
  assert.match(none.message, /no install is started/i);
  assert.ok(none.importFormats.includes('.excalidraw'));
  assert.equal(none.mermaid.name, 'Mermaid');

  const some = manualRouteCopy([{ companionId: 'excalidraw', verdict: 'found', evidence: [] }]);
  assert.equal(some.status, 'Manual route available');
  assert.match(some.message, /Mermaid/);
});

test('eligible-route refusal names the reason and the eligible alternatives (QA-07)', async () => {
  const { routeRefusalCopy } = await import('../src/companions.ts');
  const copy = routeRefusalCopy({ id: 'pencil', mayBePaid: true });
  assert.match(copy.title, /may be paid/i);
  assert.match(copy.detail, /refused before any request is sent/);
  assert.ok(copy.alternatives.some((a) => /OpenDesign/.test(a)));
  assert.ok(copy.alternatives.some((a) => /Mermaid/.test(a)));
  // A free companion carries no refusal copy.
  assert.equal(routeRefusalCopy({ id: 'opendesign', mayBePaid: false }), null);
});

test('launch and MCP capability derive from catalogue + detection only', async () => {
  const { companionCapabilities } = await import('../src/companions.ts');
  // Found free companion: launchable after explicit action; Pencil/Penpot MCP tags.
  assert.deepEqual(companionCapabilities(ROWS[2]!, DETECTIONS.penpot), { canLaunch: true, hasMcp: true, mcpNote: 'MCP via the specialist approval gate, per task — off by default' });
  assert.deepEqual(companionCapabilities(ROWS[4]!, undefined), { canLaunch: false, hasMcp: true, mcpNote: 'MCP via the specialist approval gate, per task — off by default' });
  assert.deepEqual(companionCapabilities(ROWS[0]!, DETECTIONS.opendesign), { canLaunch: false, hasMcp: false, mcpNote: null });
  assert.deepEqual(companionCapabilities({ ...ROWS[0]!, builtIn: true }, undefined), { canLaunch: false, hasMcp: false, mcpNote: null });
});

test('cost label is honest: unknown price reads may be paid (ADR-021)', async () => {
  const { companionCostLine } = await import('../src/companions.ts');
  assert.equal(companionCostLine(ROWS[4]!), 'proprietary · may be paid');
  assert.equal(companionCostLine(ROWS[0]!), 'Apache-2.0 · free, local');
  assert.equal(companionCostLine(ROWS[3]!), 'MIT · bring your own model');
});

test('API client reads catalogue/detect/guidance with GET only', async () => {
  const mod = await import('../src/api.ts');
  await withFetch((url) => {
    if (url.startsWith('/v1/design-companions/opendesign/detect')) return { status: 200, body: DETECTIONS.opendesign };
    if (url.startsWith('/v1/design-companions/opendesign/guidance')) return { status: 200, body: { companionId: 'opendesign', title: 'Install OpenDesign yourself', steps: ['s1'], licenceLine: 'OpenDesign — Apache-2.0', sourceUrl: 'https://github.com/nexu-io/open-design', warnings: ['w1'] } };
    return { status: 200, body: { rows: ROWS, total: ROWS.length } };
  }, async (calls) => {
    const list = await mod.listDesignCompanions();
    assert.equal(list.ok, true);
    if (list.ok) assert.equal(list.value.rows.length, 5);
    const det = await mod.getCompanionDetection('opendesign');
    assert.equal(det.ok, true);
    if (det.ok) assert.equal(det.value.verdict, 'not-found');
    const gui = await mod.getCompanionGuidance('opendesign');
    assert.equal(gui.ok, true);
    if (gui.ok) assert.match(gui.value.licenceLine, /Apache-2\.0/);
    assert.ok(calls.every((c) => (c.init?.method ?? 'GET') === 'GET'), 'panel is read-only');
    assert.match(calls[1]?.url ?? '', /\/v1\/design-companions\/opendesign\/detect$/);
    assert.match(calls[2]?.url ?? '', /\/v1\/design-companions\/opendesign\/guidance$/);
  });
});

test('API client surfaces the explicit failure state, never a fabricated catalogue', async () => {
  const mod = await import('../src/api.ts');
  await withFetch(() => ({ status: 503, body: { error: { code: 'companions-unavailable', message: 'design companions view unavailable' } } }), async () => {
    const list = await mod.listDesignCompanions();
    assert.equal(list.ok, false);
    if (!list.ok) assert.match(list.failure.message, /unavailable/);
  });
});
