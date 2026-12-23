// Markdown with diagrams view (R-N16, DW-003/DW-021/DW-025; ADR-019/028,
// OA-19): JSX-free like tasks-view.ts so node --test can server-render it.
// Fenced mermaid blocks go to MermaidDiagram (lazy strict render, inert
// source fallback); the rest renders through the escaped-markdown path.
// Re-exported from main.tsx for existing evidence surfaces.
//
// The diagram SVG renders inside a shadow root: mermaid's theme CSS (from
// the sanitiser-stripped <style> element) is applied through a constructed
// stylesheet adopted by that root, so the strict `style-src 'self'` CSP
// needs no inline style and nothing leaks into the app stylesheet.
import { Fragment, createElement, useEffect, useId, useRef, useState, type ReactElement } from 'react';
import { renderMarkdown, splitMermaidBlocks } from './markdown.ts';
import { diagramSourceView, relocateInlineStyles, renderDiagram, type DiagramRenderResult } from './mermaid.ts';

const h = createElement;

/** Mount the parsed SVG element into a shadow root with its extracted CSS
 *  as a constructed stylesheet (replaceSync + adoptedStyleSheets). Inline
 *  style attributes are relocated into the CSSOM on the live nodes before
 *  insertion, so no inline style ever reaches the document. The SVG's own
 *  <style> element was removed by prepareDiagramSvg — the constructed sheet
 *  is the only stylesheet carrying the theme, and it is adopted on the
 *  shadow root, not the document. */
function mountDiagramSvg(host: HTMLElement, svgElement: SVGSVGElement, cssText: string): void {
  const root = host.shadowRoot ?? host.attachShadow({ mode: 'open' });
  root.innerHTML = '';
  const holder = document.createElement('div');
  holder.className = 'diagram';
  const svgNode = document.importNode(svgElement, true) as SVGSVGElement;
  relocateInlineStyles(svgNode);
  holder.appendChild(svgNode);
  root.appendChild(holder);
  // The extracted CSS is applied through a constructed sheet; the SVG's
  // own <style> element was removed by prepareDiagramSvg, so this is the
  // only stylesheet carrying the theme.
  if (cssText.trim() !== '') {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(cssText);
    root.adoptedStyleSheets = [sheet];
  } else {
    root.adoptedStyleSheets = [];
  }
}

export function MermaidDiagram({ source }: { source: string }): ReactElement {
  const [view, setView] = useState<'diagram' | 'source'>('diagram');
  const [draft, setDraft] = useState(source);
  const [result, setResult] = useState<DiagramRenderResult | null>(null);
  const hostRef = useRef<HTMLDivElement | null>(null);
  // Several diagrams can sit in one sheet; the textarea id must be unique
  // per instance (React's useId escapes colons, so strip them for a clean id).
  const sourceId = useId().replace(/:/g, '');
  const theme = typeof document !== 'undefined' && document.documentElement.dataset.theme === 'light'
    ? 'light'
    : 'dark';

  useEffect(() => {
    let cancelled = false;
    void renderDiagram(draft, theme).then((r) => { if (!cancelled) setResult(r); });
    return () => { cancelled = true; };
  }, [draft, theme]);

  // `view` is a dep: toggling away to source unmounts the host, and coming
  // back must remount the already-rendered SVG instead of leaving it empty.
  useEffect(() => {
    const host = hostRef.current;
    if (!host || result?.kind !== 'svg') return;
    mountDiagramSvg(host, result.svgElement, result.cssText);
  }, [result, view]);

  const fallback = diagramSourceView(draft);
  const failed = result?.kind === 'source';
  const message = failed ? result.message : (result === null ? 'Rendering diagram…' : null);

  return h(
    'div',
    { className: 'diagram-block' },
    h(
      'div',
      { className: 'diagram-toolbar' },
      h(
        'button',
        { className: 'btn btn-ghost',
          type: 'button',
          'aria-pressed': view === 'source',
          onClick: () => setView(view === 'source' ? 'diagram' : 'source'),
        },
        view === 'source' ? 'View diagram' : 'View source',
      ),
    ),
    view === 'source' || failed
      ? h(
          'div',
          { className: 'diagram-source' },
          h('p', null, message ?? fallback.message),
          h('label', { className: 'diagram-source-label', htmlFor: sourceId }, 'Diagram source'),
          h('textarea', {
            id: sourceId,
            className: 'diagram-source-edit',
            value: draft,
            rows: 6,
            spellCheck: false,
            onChange: (e: { target: { value: string } }) => setDraft(e.target.value),
          }),
        )
      : result?.kind === 'svg'
        ? h('div', {
            className: 'diagram-host',
            role: 'img',
            'aria-label': 'Diagram',
            ref: hostRef,
          })
        : h(
            'div',
            { className: 'diagram-source' },
            h('p', { role: 'status' }, message),
            h('pre', null, fallback.source),
          ),
  );
}

export function MarkdownWithDiagrams({ source }: { source: string }): ReactElement {
  return h(
    Fragment,
    null,
    splitMermaidBlocks(source).map((part, i) => part.kind === 'mermaid'
      ? h(MermaidDiagram, { key: i, source: part.source })
      : h('div', { key: i, dangerouslySetInnerHTML: { __html: renderMarkdown(part.source) } })),
  );
}
