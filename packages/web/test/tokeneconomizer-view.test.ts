// TokenEconomizer panel (M10-05, DW-006; ADR-042): verbatim rows, the
// propose-only text, never an estimated savings figure, and a calm
// empty state naming Setup > Agent plugins when the field is absent.
// Server-rendered (JSX-free module); skips when react-dom is absent.
import { test } from 'node:test';
import assert from 'node:assert/strict';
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

test('malicious project text renders inert — no raw HTML reaches the markup', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderPanel([{ ...ROW, projectId: MALICIOUS }]);
  assert.doesNotMatch(html, /<script/);
  assert.match(html, /&lt;script&gt;/);
});
