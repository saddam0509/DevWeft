// Inert Markdown rendering (M5-01, DW-021; ADR-019): raw HTML disabled so
// script tags, handler attributes and raw blocks display as escaped text;
// only http/https links keep their anchor. The output is mounted in one
// React node via dangerouslySetInnerHTML — safe by construction (escaped),
// with the strict CSP as backstop. No sanitizer dependency.
import MarkdownIt from 'markdown-it';

const md = new MarkdownIt({
  html: false,
  linkify: false,
  breaks: false,
});

const SAFE_LINK = /^(https?:\/\/)/i;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const defaultLinkOpen = (md as any).renderer.rules.link_open as
  | ((tokens: any[], idx: number, options: any, env: any, self: any) => string)
  | undefined;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
md.renderer.rules.link_open = (tokens: any[], idx: number, options: any, env: any, self: any): string => {
  const token = tokens[idx];
  const hrefIndex = token.attrIndex ? token.attrIndex('href') : -1;
  const href = hrefIndex >= 0 ? (token.attrs[hrefIndex][1] as string) : '';
  if (!SAFE_LINK.test(href)) {
    // Drop the anchor tag; the link text still renders via text tokens.
    return '';
  }
  if (hrefIndex >= 0) {
    token.attrs[hrefIndex][1] = href;
  }
  if (defaultLinkOpen) return defaultLinkOpen(tokens, idx, options, env, self);
  return `<a href="${href}">`;
};

export function renderMarkdown(source: string): string {
  return md.render(source);
}

// --- M5-02: mermaid fence extraction -------------------------------------
// Fenced ```mermaid blocks are split out BEFORE markdown-it parsing, so
// diagram source (however malicious) never reaches the HTML renderer; the
// UI renders each diagram through the non-executing Mermaid path
// (mermaid.ts) and the surrounding Markdown through renderMarkdown().

export type MarkdownPart =
  | { kind: 'markdown'; source: string }
  | { kind: 'mermaid'; source: string };

const MERMAID_FENCE = /^```mermaid[^\n]*\n([\s\S]*?)^```[^\n]*$/gm;

export function splitMermaidBlocks(source: string): MarkdownPart[] {
  const parts: MarkdownPart[] = [];
  let last = 0;
  for (const match of source.matchAll(MERMAID_FENCE)) {
    const start = match.index ?? 0;
    if (start > last) parts.push({ kind: 'markdown', source: source.slice(last, start) });
    parts.push({ kind: 'mermaid', source: (match[1] ?? '').trim() });
    last = start + match[0].length;
  }
  if (last < source.length) parts.push({ kind: 'markdown', source: source.slice(last) });
  if (parts.length === 0) parts.push({ kind: 'markdown', source });
  return parts;
}
