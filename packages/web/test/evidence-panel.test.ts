// No demo evidence panel in production views (M8-03 addition, DW-024;
// ADR-019): `App` used to render a hardcoded "Evidence rendering"
// sample (EVIDENCE_SAMPLE + EvidenceNote + <MarkdownWithDiagrams/>)
// below every view. The sample is gone; real inert Markdown/diagram
// rendering (renderMarkdown, diagramSourceView, MarkdownWithDiagrams,
// MermaidDiagram) stays for actual evidence content. Source-level
// assertions: main.tsx cannot be imported under node --test (.tsx +
// CSS + DOM bootstrap), and the panel's only render site was App's
// unconditional <EvidenceNote />. Install-free: node:fs only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const main = readFileSync(join(here, '..', 'src', 'main.tsx'), 'utf8');

test('no view renders the "Evidence rendering" sample (M8-03 addition)', () => {
  assert.doesNotMatch(main, /Evidence rendering/);
  assert.doesNotMatch(main, /Evidence renders inertly/);
  assert.doesNotMatch(main, /EVIDENCE_SAMPLE/);
  assert.doesNotMatch(main, /EvidenceNote/);
  assert.doesNotMatch(main, /A\[Start\]/);
});

test('dropping the sample does not drop the real evidence renderers', () => {
  // The helpers stay for actual evidence content (exported-ready; the
  // demo panel was their only caller, so lint would otherwise flag
  // MarkdownWithDiagrams as unused)...
  assert.match(main, /export function MarkdownWithDiagrams/);
  assert.match(main, /function MermaidDiagram/);
  assert.match(main, /renderMarkdown\(/);
  assert.match(main, /diagramSourceView\(/);
  // ...and their modules are untouched.
  const markdown = readFileSync(join(here, '..', 'src', 'markdown.ts'), 'utf8');
  assert.match(markdown, /export function renderMarkdown/);
  const mermaid = readFileSync(join(here, '..', 'src', 'mermaid.ts'), 'utf8');
  assert.match(mermaid, /export function diagramSourceView/);
});
