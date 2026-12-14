// Mermaid diagram rendering (R-N16, DW-003/DW-021/DW-025; ADR-019,
// ADR-028, OA-19): the owner recorded licence exceptions for elkjs 0.12.2
// and khroma 2.1.0, so mermaid 12.4.1 may now ship — but only lazily, only
// under the strict security level with HTML labels off, and only sanitised
// content reaches the DOM. Any failure falls back to the inert source view
// with the error message — never loose mode, never a sandbox iframe, never
// a weakened CSP.
//
// CSP note (evidence 2026-12-15): the strict `style-src 'self'` CSP stays
// unchanged. Probes in the evidence dir show `setAttribute('style', ...)`
// violates immediately (even on detached nodes), and inserting a <style>
// element into a connected tree violates once — detached insertions are
// clean; CSSOM writes (`element.style.setProperty`) and constructed
// stylesheets are clean everywhere. Mermaid writes style attributes during
// render() itself (label styling, line-jump fixups, KaTeX) and creates one
// <style> element which it `svg.insertBefore`s into its working SVG
// (mermaid.core.mjs) — that insertion is the one remaining violation per
// capture. Render therefore runs inside withCspSafeStyleWrites, which
// patches the realm's real Element/Node prototypes for the render window:
// style-attribute writes become CSSOM writes, and the <style> insertion
// becomes a constructed sheet adopted by the insertion's root (the
// document for a no-container render), so draw() measurement still sees
// the theme; the temporary adoption is removed afterwards. A detached
// container was tried first and broke mermaid's getBBox measurement, and a
// connected shadow-root container was tried next and broke draw()'s
// document-scoped `[id="…"]` lookups — connected light-DOM legs are
// required. The captured <style> CSS is then applied via a constructed
// stylesheet on the component's shadow root, and any remaining style
// attributes on the live nodes are relocated to the CSSOM before insertion.
//
// Because prototype patching is global to the page, renders are serialised
// through a module-level queue (renderDiagramEnqueued): overlapping
// callers (textarea keystrokes, several diagrams on one sheet) can never
// save each other's wrappers as "originals" and leak the patches.
//
// Untrusted CSS is also kept out of the temp document adoption window:
// diagramRenderOptions puts themeCSS/themeVariables/fontFamily/
// altFontFamily on mermaid's `secure` list (plus mermaid's own defaults,
// kept verbatim), so mermaid's sanitize() deletes them from every
// directive and frontmatter config — block, flow-mapping, quoted-key and
// explicit-key forms alike — before config merges (review R-N16 item 2;
// a shadow-root render container is impossible per above). Hand-rolled
// text stripping was tried and dropped: YAML surface forms bypass it.
// Mermaid's compileCSS additionally re-scopes every rule under the
// diagram id, so classDef styles stay diagram-local in the final sheet.
import DOMPurify from 'dompurify';

export const DIAGRAM_UNAVAILABLE_MESSAGE = 'Diagram rendering is not available; showing source.';

export interface DiagramSourceView {
  source: string;
  message: string;
}

export function diagramSourceView(source: string): DiagramSourceView {
  return { source, message: DIAGRAM_UNAVAILABLE_MESSAGE };
}

export type DiagramTheme = 'dark' | 'light';

export interface DiagramRenderOptions {
  startOnLoad: boolean;
  securityLevel: 'strict';
  htmlLabels: boolean;
  theme: 'dark' | 'default';
  secure: string[];
}

/** Keys a diagram's own directives/frontmatter may never set (mermaid's
 *  `sanitize()` deletes them from every directive object, recursing into
 *  nested config). The first six are mermaid 12.4.1's defaults from its
 *  own `defaultConfig.secure` — kept verbatim, never shrunk. The last four
 *  are added: `themeCSS`/`themeVariables` carry untrusted CSS into the
 *  render window's temporary document adoption, and `fontFamily` /
 *  `altFontFamily` are CSS text too (mermaid copies a top-level
 *  `fontFamily` into `themeVariables`). Hand-rolled text stripping was
 *  tried first and is bypassable via YAML flow mappings, quoted keys and
 *  explicit keys; the secure list runs inside mermaid on parsed config,
 *  on every directive and frontmatter path. */
export const DIAGRAM_SECURE_KEYS: readonly string[] = [
  'secure',
  'securityLevel',
  'startOnLoad',
  'maxTextSize',
  'suppressErrorRendering',
  'maxEdges',
  'themeCSS',
  'themeVariables',
  'fontFamily',
  'altFontFamily',
];

export function diagramRenderOptions(theme: DiagramTheme): DiagramRenderOptions {
  return {
    startOnLoad: false,
    securityLevel: 'strict',
    htmlLabels: false,
    theme: theme === 'dark' ? 'dark' : 'default',
    secure: [...DIAGRAM_SECURE_KEYS],
  };
}

type MermaidModule = {
  initialize: (config: DiagramRenderOptions) => void;
  render: (id: string, source: string, container?: Element) => Promise<{ svg: string }>;
};

let mermaidPromise: Promise<MermaidModule> | null = null;
let mermaidTheme: DiagramTheme | null = null;
let diagramSeq = 0;

async function loadMermaid(theme: DiagramTheme): Promise<MermaidModule> {
  if (mermaidPromise === null) {
    mermaidPromise = import('mermaid').then((mod) => mod.default as unknown as MermaidModule);
  }
  const mermaid = await mermaidPromise;
  if (mermaidTheme !== theme) {
    mermaid.initialize(diagramRenderOptions(theme));
    mermaidTheme = theme;
  }
  return mermaid;
}

export function sanitizeDiagramSvg(
  svg: string,
  win?: Parameters<typeof DOMPurify>[0],
): string {
  const purifier = win ? DOMPurify(win) : DOMPurify;
  return purifier.sanitize(svg, {
    USE_PROFILES: { svg: true, svgFilters: true },
  }) as string;
}

export interface SanitisedDiagram {
  /** Parsed SVG element with <style> elements removed (style attributes
   *  still present; the view moves them into the CSSOM on live nodes —
   *  serialising here would re-emit them as attributes). */
  svgElement: SVGSVGElement;
  /** CSS text from the removed <style> elements, for a constructed sheet. */
  cssText: string;
}

/** Parse sanitised SVG and extract its <style> CSS for a constructed
 *  stylesheet. Inline style attributes are left on the parsed element for
 *  the view to relocate into element.style (CSSOM) once the node is live
 *  in the shadow root. */
export function prepareDiagramSvg(
  svg: string,
  doc: Document = document,
): SanitisedDiagram {
  const parserCtor = (doc as { defaultView?: { DOMParser?: typeof DOMParser } | null }).defaultView?.DOMParser ?? DOMParser;
  const parsed = new parserCtor().parseFromString(svg, 'image/svg+xml');
  const parseError = parsed.querySelector('parsererror');
  if (parseError) throw new Error('sanitised SVG failed to parse');
  const cssChunks: string[] = [];
  // Snapshot via Array.from: the loop removes each element it visits.
  for (const styleEl of Array.from(parsed.querySelectorAll('style'))) {
    cssChunks.push(styleEl.textContent ?? '');
    styleEl.remove();
  }
  return {
    svgElement: parsed.documentElement as unknown as SVGSVGElement,
    cssText: cssChunks.join('\n'),
  };
}

type StyleWriter = { style: { setProperty: (p: string, v: string, pri?: string) => void } };

/** Write a declaration-block string into an element's CSSOM. */
function applyDeclarations(el: Element, decl: string): void {
  for (const part of decl.split(';')) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const colon = trimmed.indexOf(':');
    if (colon <= 0) continue;
    const prop = trimmed.slice(0, colon).trim();
    const raw = trimmed.slice(colon + 1).trim();
    const important = /!important\s*$/i.test(raw);
    const value = raw.replace(/!important\s*$/i, '').trim();
    if (!prop || !value) continue;
    try {
      (el as unknown as StyleWriter).style.setProperty(prop, value, important ? 'important' : '');
    } catch {
      // Skip declarations the CSSOM refuses; the rest still render.
    }
  }
}

type StyleMethodSetAttribute = (this: Element, name: string, value: string) => void;
type StyleMethodInsert = (this: Node, node: Node, child: Node | null) => Node;
type StyleMethodAppend = (this: Node, node: Node) => Node;

/** The real prototype objects patched during a render window. Tests pass a
 *  jsdom realm's prototypes; production resolves the page realm's. Assigning
 *  wrappers into a fresh methods object would patch nothing — the objects
 *  themselves must be Element.prototype / Node.prototype. */
export interface CspSafeStylePrototypes {
  elementProto: { setAttribute: StyleMethodSetAttribute };
  nodeProto: { insertBefore: StyleMethodInsert; appendChild: StyleMethodAppend };
}

function realmPrototypes(): CspSafeStylePrototypes {
  const g = globalThis as unknown as {
    Element?: { prototype: { setAttribute: StyleMethodSetAttribute } };
    Node?: { prototype: { insertBefore: StyleMethodInsert; appendChild: StyleMethodAppend } };
  };
  const elementProto = g.Element?.prototype;
  const nodeProto = g.Node?.prototype;
  if (!elementProto || !nodeProto) {
    throw new Error('CSP-safe style interception requires supporting DOM prototypes');
  }
  return { elementProto, nodeProto };
}

type StyleSheetHost = {
  adoptedStyleSheets?: CSSStyleSheet[];
  ownerDocument?: { defaultView?: { CSSStyleSheet?: typeof CSSStyleSheet } | null } | null;
};

let activeCapturedCss: string[] | null = null;

/** Route a mermaid-inserted `<style>` element's CSS into a constructed
 *  sheet on the nearest ancestor root that supports adoptedStyleSheets
 *  (the document for a no-container render) instead of connecting the
 *  element. The search starts at the insertion parent because the style
 *  node itself is still detached at interception time. Returns the adopted
 *  sheet and its root so the caller can remove just this temporary
 *  adoption after serialization. */
function adoptCapturedStyle(node: Node, context: Node): { sheet: CSSStyleSheet; root: StyleSheetHost } | undefined {
  const el = node as unknown as Element & { tagName?: string; textContent?: string | null };
  if (typeof el.tagName !== 'string' || el.tagName.toLowerCase() !== 'style') return undefined;
  const cssText = el.textContent ?? '';
  if (cssText.trim() === '') return undefined;

  let root: StyleSheetHost | null = null;
  let cursor: Node | null = context as Node;
  while (cursor) {
    const host = cursor as unknown as StyleSheetHost;
    if (host.adoptedStyleSheets !== undefined) {
      root = host;
      break;
    }
    cursor = (cursor as { parentNode?: Node | null }).parentNode ?? null;
  }
  if (!root) return undefined;

  activeCapturedCss?.push(cssText);
  const Ctor = (root as { defaultView?: { CSSStyleSheet?: typeof CSSStyleSheet } }).defaultView?.CSSStyleSheet
    ?? root.ownerDocument?.defaultView?.CSSStyleSheet
    ?? (globalThis as unknown as { CSSStyleSheet?: typeof CSSStyleSheet }).CSSStyleSheet;
  if (!Ctor) return undefined;
  const sheet = new Ctor();
  sheet.replaceSync(cssText);
  root.adoptedStyleSheets = [...(root.adoptedStyleSheets ?? []), sheet];
  return { sheet, root };
}

function removeAdoptedSheet(sheet: CSSStyleSheet | undefined, roots: StyleSheetHost[]): void {
  if (!sheet) return;
  for (const root of roots) {
    const sheets = root.adoptedStyleSheets;
    if (!sheets) continue;
    const next = sheets.filter((candidate) => candidate !== sheet);
    if (next.length !== sheets.length) root.adoptedStyleSheets = next;
  }
}

/** Run `fn` with mermaid's inline style writes converted to CSP-safe CSSOM /
 *  constructed-stylesheet operations. Only the render window is patched;
 *  originals are restored in finally.
 *
 *  - `setAttribute('style', ...)` becomes `el.style.setProperty(...)`.
 *    This avoids Chromium's immediate `style-src 'self'` violation and the
 *    serializer reads the CSSOM back into its returned markup.
 *  - Inserting a `<style>` element becomes adoption of a constructed sheet
 *    by the nearest ancestor root (the document for a no-container render).
 *    This preserves theme-dependent measurement during `draw()` without
 *    connecting a style element. The temporary sheet is removed in finally,
 *    leaving only the CSS captured for the final shadow-root mount.
 *
 *  Callers must not overlap: concurrent windows would save each other's
 *  wrappers as originals. renderDiagram serialises via renderQueue below;
 *  tests that call this directly must await each window.
 *
 *  `protos` lets tests inject a jsdom realm's real prototype objects so they
 *  never patch Node/browser globals; production resolves the page realm's. */
export async function withCspSafeStyleWrites<T>(
  fn: () => Promise<T>,
  protos?: CspSafeStylePrototypes,
  capturedCss?: string[],
): Promise<T> {
  const { elementProto, nodeProto } = protos ?? realmPrototypes();
  const originalSetAttribute = elementProto.setAttribute;
  const originalInsertBefore = nodeProto.insertBefore;
  const originalAppendChild = nodeProto.appendChild;
  const previousCapturedCss = activeCapturedCss;
  const temporaryAdoptions: Array<{ sheet: CSSStyleSheet; root: StyleSheetHost }> = [];
  activeCapturedCss = capturedCss ?? null;

  elementProto.setAttribute = function (this: Element, name: string, value: string): void {
    if (String(name).toLowerCase() === 'style') {
      applyDeclarations(this, String(value));
      return;
    }
    originalSetAttribute.call(this, name, value);
  };
  nodeProto.insertBefore = function (this: Node, node: Node, child: Node | null): Node {
    const adopted = adoptCapturedStyle(node, this);
    if (adopted) {
      temporaryAdoptions.push(adopted);
      return node;
    }
    return originalInsertBefore.call(this, node, child);
  };
  nodeProto.appendChild = function (this: Node, node: Node): Node {
    const adopted = adoptCapturedStyle(node, this);
    if (adopted) {
      temporaryAdoptions.push(adopted);
      return node;
    }
    return originalAppendChild.call(this, node);
  };

  try {
    return await fn();
  } finally {
    activeCapturedCss = previousCapturedCss;
    elementProto.setAttribute = originalSetAttribute;
    nodeProto.insertBefore = originalInsertBefore;
    nodeProto.appendChild = originalAppendChild;
    for (const { sheet, root } of temporaryAdoptions) removeAdoptedSheet(sheet, [root]);
  }
}

/** Move every inline style attribute under `root` into element.style via
 *  the CSSOM (allowed under `style-src 'self'`) and remove the attribute,
 *  so no inline style survives in the live DOM. Also strips the
 *  presentation attributes DOMPurify's SVG profile already allows. */
export function relocateInlineStyles(root: Element): void {
  // Snapshot via Array.from: the loop removes the attribute it visits.
  for (const el of Array.from(root.querySelectorAll('[style]'))) {
    const decl = el.getAttribute('style') ?? '';
    el.removeAttribute('style');
    applyDeclarations(el, decl);
  }
  // Mermaid's own <style> text targets presentation attributes (fill,
  // stroke, font-*, text-anchor, ...) — those are not inline styles, so
  // they pass `style-src 'self'` untouched. Nothing else to strip.
}

export type DiagramRenderResult =
  | { kind: 'svg'; svgElement: SVGSVGElement; cssText: string }
  | { kind: 'source'; source: string; message: string };

/** Serialise the patched render window. Overlapping renders (textarea
 *  keystrokes, several diagrams in one sheet) must never interleave:
 *  a second window would save the first window's wrappers as its
 *  "originals" and restore them last, leaking the patches app-wide. */
let renderQueue: Promise<unknown> = Promise.resolve();

async function renderDiagramOnce(
  source: string,
  theme: DiagramTheme,
  load: (theme: DiagramTheme) => Promise<{ render: (id: string, s: string, container?: Element) => Promise<{ svg: string }> }>,
): Promise<DiagramRenderResult> {
  try {
    const mermaid = await load(theme);
    diagramSeq += 1;
    const capturedCss: string[] = [];
    const { svg } = await withCspSafeStyleWrites(
      () => mermaid.render(`devweft-diagram-${diagramSeq}`, source),
      undefined,
      capturedCss,
    );
    const prepared = prepareDiagramSvg(sanitizeDiagramSvg(svg));
    const cssText = [capturedCss.join('\n'), prepared.cssText].filter((part) => part.trim() !== '').join('\n');
    return { kind: 'svg', svgElement: prepared.svgElement, cssText };
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    return {
      kind: 'source',
      source,
      message: `Diagram could not be rendered (${detail}); showing source.`,
    };
  }
}

export function renderDiagram(
  source: string,
  theme: DiagramTheme,
  load: (theme: DiagramTheme) => Promise<{ render: (id: string, s: string, container?: Element) => Promise<{ svg: string }> }> = loadMermaid,
): Promise<DiagramRenderResult> {
  const run = renderQueue.then(() => renderDiagramOnce(source, theme, load));
  // Keep the chain alive whatever this render did; never store a rejection.
  renderQueue = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}
