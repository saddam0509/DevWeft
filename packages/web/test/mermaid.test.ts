// Mermaid sandbox helpers (M5-02, DW-003/DW-021; ADR-019): pure helpers —
// strict security level config, SVG-as-image data URI escaping, and the
// source-as-code fallback shape. The library itself loads lazily in the
// browser only; structural laziness is asserted in tasks (build output).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  MERMAID_INIT_CONFIG,
  svgToImageDataUri,
  fallbackForDiagram,
  type MermaidRenderResult,
} from '../src/mermaid.ts';

test('mermaid initializes at strict security level with clicks disabled (scenario: Malicious diagram cannot run script)', () => {
  assert.equal(MERMAID_INIT_CONFIG.securityLevel, 'strict');
  assert.equal(MERMAID_INIT_CONFIG.startOnLoad, false);
});

test('SVG becomes an escaped data: image URI with no executable markup (scenario: Malicious diagram cannot run script)', () => {
  const svg = '<svg><a href="javascript:alert(1)"><text>x</text></a><script>alert(2)</script></svg>';
  const uri = svgToImageDataUri(svg);
  assert.match(uri, /^data:image\/svg\+xml;charset=utf-8,/);
  assert.doesNotMatch(uri, /<script>/);
  assert.doesNotMatch(uri, /javascript:/);
});

test('a failed render falls back to the diagram source as inert code (scenario: Malicious diagram cannot run script)', () => {
  const source = 'graph TD\n  A-->B\n  click A call alert(1)';
  const failed: MermaidRenderResult = { ok: false, source };
  const fb = fallbackForDiagram(failed);
  assert.equal(fb.ok, false);
  if (!fb.ok) {
    // The fallback carries the raw source as *data* for a text node; it is
    // never markup. The note tells the user why they see source.
    assert.equal(fb.source, source);
    assert.match(fb.message, /could not be rendered/i);
  }
});

test('mermaid is loaded only through a dynamic import (scenario: Diagram loads only when viewed)', () => {
  const here = fileURLToPath(new URL('.', import.meta.url));
  const mod = readFileSync(join(here, '..', 'src', 'mermaid.ts'), 'utf8');
  assert.match(mod, /import\(\s*['"]mermaid['"]\s*\)/);
  assert.doesNotMatch(mod, /^import\s+mermaid\s+from/m);
  assert.doesNotMatch(mod, /^import\s*\{[^}]*\}\s*from\s*['"]mermaid['"]/m);
});
