// TokenEconomizer panel (M10-05, DW-006; ADR-042): verbatim rows, the
// propose-only text, never an estimated savings figure, and a calm
// empty state naming Setup > Agent plugins when the field is absent.
// Server-rendered (JSX-free module); skips when react-dom is absent.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { TokenEconomizerPanel } from '../src/tokeneconomizer-view.ts';
import { dependencyAvailable } from './deps.ts';

const available = dependencyAvailable('react-dom');
const SKIP_MSG = 'SKIP: react-dom not installed (run npm install at the workspace root to install web dependencies)';

const MALICIOUS = '<script>alert(1)</script>';

async function renderPanel(rows: unknown): Promise<string> {
  const React = (await import('react')).default;
  const { renderToStaticMarkup } = await import('react-dom/server');
  const mod = await import('../src/tokeneconomizer-view.ts');
  return renderToStaticMarkup(React.createElement(mod.TokenEconomizerPanel, { rows }));
}

const ROW = {
  projectId: 'alpha', host: 'opencode', sessions: 12, effectiveTokens: 45000,
  overheadTokens: 1200, factsInjected: 34, nudges: 3, toolpruneProposal: ['Bash', 'WebFetch'],
};

test('rows render verbatim with the propose-only text and no savings figure (scenario: Rows render verbatim with the propose-only text)', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderPanel([ROW]);
  assert.match(html, /alpha/);
  assert.match(html, /opencode/);
  assert.match(html, /12/);
  assert.match(html, /45000/);
  assert.match(html, /1200/);
  assert.match(html, /34/);
  assert.match(html, /proposals are never applied automatically/);
  assert.match(html, /2/);
  assert.doesNotMatch(html, /savings/i);
  assert.doesNotMatch(html, /saved/i);
});

test('absent field shows the calm empty state naming Setup > Agent plugins (scenario: Absent field shows the calm empty state)', { skip: available ? false : SKIP_MSG }, async () => {
  for (const rows of [undefined, null, []]) {
    const html = await renderPanel(rows);
    assert.match(html, /TokenEconomizer/);
    assert.match(html, /Setup &gt; Agent plugins|Setup > Agent plugins/);
    assert.match(html, /devweft setup plugins/);
    assert.doesNotMatch(html, /savings/i);
  }
});

test('a missing numeric value renders the dash, never a guess (unknown values)', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderPanel([{ ...ROW, effectiveTokens: undefined, nudges: null }]);
  assert.match(html, /—/);
});

// --- M12-01 deep-link (DW-006/DW-021; ADR-041/042): the empty-state
// control must open Setup on the Agent plugins step via the callback
// prop — never the dead `#tokeneconomizer-setup` hash. The callback is
// invoked by walking the returned element tree (no DOM needed), the
// same JSX-free surface the other view tests render.

/** Collect every element in a React tree (children may nest arrays). */
function collectElements(node: unknown, out: Array<Record<string, unknown>> = []): Array<Record<string, unknown>> {
  if (Array.isArray(node)) {
    for (const child of node) collectElements(child, out);
    return out;
  }
  if (node !== null && typeof node === 'object' && 'type' in node && 'props' in node) {
    const el = node as { type: unknown; props: Record<string, unknown> };
    out.push(el as unknown as Record<string, unknown>);
    collectElements(el.props.children, out);
  }
  return out;
}

function elementText(node: unknown): string {
  if (typeof node === 'string') return node;
  if (Array.isArray(node)) return node.map(elementText).join('');
  if (node !== null && typeof node === 'object' && 'props' in node) {
    return elementText((node as { props: { children?: unknown } }).props.children);
  }
  return '';
}

test('empty-state control invokes onOpenAgentPlugins once (M12-01)', { skip: available ? false : SKIP_MSG }, async () => {
  let calls = 0;
  const tree = TokenEconomizerPanel({ rows: [], onOpenAgentPlugins: () => { calls += 1; } });
  const elements = collectElements(tree);
  // The control is the button element itself (ancestors also contain
  // the label text), so match on the leaf element carrying onClick.
  const control = elements.find(
    (el) => el.type === 'button' && elementText(el).includes('Setup > Agent plugins'),
  );
  assert.ok(control, 'empty state must offer a Setup > Agent plugins control');
  assert.equal(control.props.type, 'button');
  assert.equal(control.props.href, undefined, 'no href on the button control');
  const onClick = control.props.onClick;
  assert.equal(typeof onClick, 'function', 'control must carry an onClick handler');
  (onClick as (e: unknown) => void)({ preventDefault: () => undefined });
  assert.equal(calls, 1, 'activating the control must invoke the callback exactly once');
});

test('empty state never renders the dead #tokeneconomizer-setup hash (M12-01)', { skip: available ? false : SKIP_MSG }, async () => {
  const React = (await import('react')).default;
  const { renderToStaticMarkup } = await import('react-dom/server');
  const withCallback = renderToStaticMarkup(
    React.createElement(TokenEconomizerPanel, { rows: [], onOpenAgentPlugins: () => undefined }),
  );
  assert.doesNotMatch(withCallback, /tokeneconomizer-setup/, 'dead hash must not be the sole action');
  assert.match(withCallback, /<button[^>]*type="button"/, 'callback control renders as a button');
  assert.match(withCallback, /Setup &gt; Agent plugins/);
  assert.match(withCallback, /devweft setup plugins/, 'CLI hint stays');
  // Without the callback the dead hash must still not be emitted.
  const withoutCallback = renderToStaticMarkup(React.createElement(TokenEconomizerPanel, { rows: [] }));
  assert.doesNotMatch(withoutCallback, /tokeneconomizer-setup/);
});

test('stale “no Setup section” comment is gone from the panel module (M12-01)', () => {
  const src = readFileSync(new URL('../src/tokeneconomizer-view.ts', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /no Setup web section yet/);
  assert.doesNotMatch(src, /#tokeneconomizer-setup/);
});

test('malicious project text renders inert — no raw HTML reaches the markup', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderPanel([{ ...ROW, projectId: MALICIOUS }]);
  assert.doesNotMatch(html, /<script/);
  assert.match(html, /&lt;script&gt;/);
});
