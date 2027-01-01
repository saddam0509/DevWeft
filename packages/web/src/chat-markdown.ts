// Chat Markdown (web-chat-workspace): model replies render as React
// elements built from markdown-it's token stream — never as an HTML
// string — so no model text reaches innerHTML. Raw HTML is off (it shows
// as text), tags come from a fixed allow-list, links keep only http(s)
// hrefs, images show their alt text. JSX-free so node --test can render it.
import { createElement, useState, type ReactNode } from 'react';
import MarkdownIt from 'markdown-it';

const h = createElement;
const md = new MarkdownIt({ html: false, linkify: true, breaks: true });

type Token = ReturnType<typeof md.parse>[number];

const TAGS = new Set(['p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'ul', 'ol', 'li', 'blockquote', 'strong', 'em', 's', 'a', 'table', 'thead', 'tbody', 'tr', 'th', 'td']);
const SAFE_HREF = /^https?:\/\//i;

/** Fenced code: language label, Copy button, horizontal scroll for long lines. */
export function ChatCodeBlock({ code, lang }: { code: string; lang: string }): ReactNode {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    void navigator.clipboard?.writeText(code).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }, () => undefined);
  };
  return h('div', { className: 'chat-code' },
    h('div', { className: 'chat-code-bar' },
      h('span', { className: 'chat-code-lang' }, lang === '' ? 'code' : lang),
      h('button', { type: 'button', className: 'btn btn-ghost btn-sm chat-code-copy', onClick: copy, 'aria-label': `Copy ${lang === '' ? 'code' : lang} block` }, copied ? 'Copied' : 'Copy'),
    ),
    h('pre', { className: 'chat-code-pre', tabIndex: 0 }, h('code', null, code.replace(/\n$/, ''))),
  );
}

interface Frame { tag: string; props: Record<string, unknown>; children: ReactNode[] }

function build(tokens: readonly Token[], root: Frame = { tag: '', props: {}, children: [] }): ReactNode[] {
  const stack: Frame[] = [root];
  const top = () => stack[stack.length - 1] as Frame;
  const add = (node: ReactNode) => { const f = top(); f.children.push(node); };
  for (const t of tokens) {
    const key = top().children.length;
    // Tight-list paragraphs are hidden: their inline content joins the <li>.
    if (t.hidden && t.nesting !== 0) continue;
    if (t.nesting === 1) {
      const tag: string = TAGS.has(t.tag) ? t.tag : 'span';
      const props: Record<string, unknown> = {};
      if (tag === 'a') {
        const href = String(t.attrGet('href') ?? '');
        if (SAFE_HREF.test(href)) Object.assign(props, { href, target: '_blank', rel: 'noopener noreferrer' });
      }
      if (tag === 'ol') { const start = Number(t.attrGet('start')); if (Number.isInteger(start) && start > 1) props.start = start; }
      stack.push({ tag: tag === 'a' && props.href === undefined ? 'span' : tag, props, children: [] });
      continue;
    }
    if (t.nesting === -1) {
      const f = stack.pop() as Frame;
      // The key is the element's position in its parent, read after the pop: duplicate sibling keys made React repeat nodes on re-render.
      add(h(f.tag, { key: top().children.length, ...f.props }, ...f.children));
      continue;
    }
    switch (t.type) {
      case 'inline': build(t.children ?? [], top()); break;
      case 'text': {
        // Models put <br> in table cells; render only that tag, everything else stays text.
        t.content.split(/<br\s*\/?>/i).forEach((part, i) => {
          if (i > 0) add(h('br', { key: top().children.length }));
          if (part) add(part);
        });
        break;
      }
      case 'code_inline': add(h('code', { key, className: 'chat-icode' }, t.content)); break;
      case 'softbreak': case 'hardbreak': add(h('br', { key })); break;
      case 'fence': case 'code_block': add(h(ChatCodeBlock, { key, code: t.content, lang: (t.info ?? '').trim().split(/\s+/)[0] ?? '' })); break;
      case 'hr': add(h('hr', { key })); break;
      case 'image': add(t.content === '' ? '' : `[image: ${t.content}]`); break;
      default: add(t.content); break;
    }
  }
  return root.children;
}

/** Render model Markdown as safe React elements. */
export function ChatMarkdown({ source }: { source: string }): ReactNode {
  return h('div', { className: 'chat-md' }, ...build(md.parse(source, {})));
}
