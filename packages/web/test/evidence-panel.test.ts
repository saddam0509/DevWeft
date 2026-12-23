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
  // R-N16: the renderers live in markdown-view.ts (JSX-free so tests can
  // server-render them) and the task sheet wires them to real contract
  // content; main.tsx re-exports MarkdownWithDiagrams for evidence surfaces.
  assert.match(main, /export \{ MarkdownWithDiagrams \}/);
  const view = readFileSync(join(here, '..', 'src', 'markdown-view.ts'), 'utf8');
  assert.match(view, /export function MarkdownWithDiagrams/);
  assert.match(view, /export function MermaidDiagram/);
  assert.match(view, /renderMarkdown\(/);
  assert.match(view, /diagramSourceView\(/);
  // web-premium-shell: the task page builds the contract's diagram content
  // with it and hands it to the shared task sections.
  const sheet = readFileSync(join(here, '..', 'src', 'task-page.tsx'), 'utf8');
  assert.match(sheet, /MarkdownWithDiagrams/);
  // ...and their modules are untouched.
  const markdown = readFileSync(join(here, '..', 'src', 'markdown.ts'), 'utf8');
  assert.match(markdown, /export function renderMarkdown/);
  const mermaid = readFileSync(join(here, '..', 'src', 'mermaid.ts'), 'utf8');
  assert.match(mermaid, /export function diagramSourceView/);
});
