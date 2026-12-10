// Mermaid source view (M5-02 correction, DW-003/DW-021; ADR-019/028):
// rendering is unavailable because mermaid's bundled deps fail the
// ADR-028 licence gate, so every diagram shows its inert source with a
// visible note. Pure logic — no packages, no DOM.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DIAGRAM_UNAVAILABLE_MESSAGE, diagramSourceView } from '../src/mermaid.ts';

test('a diagram renders as inert source with the unavailable note (scenario: Malicious diagram cannot run script)', () => {
  const source = 'graph TD\n  A-->B\n  click A call alert(1)';
  const view = diagramSourceView(source);
  // The source is carried as *data* for a text node; it is never markup,
  // and the note tells the user why they see source instead of a diagram.
  assert.equal(view.source, source);
  assert.equal(view.message, DIAGRAM_UNAVAILABLE_MESSAGE);
  assert.match(view.message, /not available/i);
});

test('no mermaid package is imported anywhere in the web source (ADR-028 licence gate)', () => {
  const here = fileURLToPath(new URL('.', import.meta.url));
  const mod = readFileSync(join(here, '..', 'src', 'mermaid.ts'), 'utf8');
  assert.doesNotMatch(mod, /from\s+['"]mermaid['"]/);
  assert.doesNotMatch(mod, /import\(\s*['"]mermaid['"]\s*\)/);
  const pkg = JSON.parse(readFileSync(join(here, '..', 'package.json'), 'utf8')) as { dependencies?: Record<string, string> };
  assert.equal(pkg.dependencies?.['mermaid'], undefined);
});
