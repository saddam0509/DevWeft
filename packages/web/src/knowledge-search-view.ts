// Knowledge Search view markup (R-N04, DW-013; ADR-025/018): pure
// functions returning React elements WITHOUT JSX syntax — this file
// carries a `.ts` extension so Node's test runner can import it
// directly (the render test server-renders it). React escapes every
// text child, so snippet text stays inert data. The container (query
// state, fetch, arrow-key selection) lives in main.tsx; outcome
// classification lives in knowledge-search.ts.
import { createElement, type ReactElement, type ReactNode } from 'react';
import {
  KNOWLEDGE_KINDS,
  highlightSegments,
  searchStateCopy,
  type KnowledgeOutcome,
} from './knowledge-search.ts';
import { btnClass, EmptyStateView } from './primitives-view.ts';
import { AlertTriangle, Search } from 'lucide-react';
import { Pager, type PagerPageSize } from './pager.ts';

const h = createElement;

export interface KnowledgeSearchViewProps {
  /** Current query text (the input is controlled by the container). */
  query: string;
  /** Current kind filter: 'all' or one of the contract kinds. */
  kindFilter: string;
  outcome: KnowledgeOutcome | null;
  searching?: boolean;
  /** Index of the keyboard-selected result (-1 = none). */
  selectedIndex?: number;
  /** Server-paged results (web-ui-consistency 3.15): page state the
   *  container owns; the pager shows only when the total overflows. */
  page?: number;
  pageSize?: PagerPageSize;
  onPageChange?: ((page: number) => void) | undefined;
  onPageSizeChange?: ((size: PagerPageSize) => void) | undefined;
  onQueryChange?: (value: string) => void;
  onKindChange?: (value: string) => void;
  onSearch?: () => void;
  onKeyDown?: (e: { key: string; preventDefault: () => void }) => void;
  onSelect?: ((index: number) => void) | undefined;
  onRetry?: () => void;
}

/** Drop the controller's `[term]` match markers (FTS snippet) around query words; other brackets stay. */
export function stripMatchMarkers(snippet: string, query: string): string {
  const words = query.toLowerCase().split(/\s+/).filter((w) => w !== '');
  return snippet.replace(/\[([^[\]\n]{1,80})\]/g, (all, inner: string) =>
    words.some((w) => inner.toLowerCase().includes(w)) ? inner : all);
}

/** WUX-26: a long path may wrap only after a slash, never inside a file name. */
export function pathWithBreaks(path: string): ReactNode[] {
  const parts = path.split('/');
  return parts.flatMap((part, i) => (i < parts.length - 1 ? [`${part}/`, h('wbr', { key: i })] : [part]));
}

/** WUX-26: snippets are prose, so Markdown syntax (headings, emphasis, code ticks, links, bullets) is dropped. */
export function plainSnippet(text: string): string {
  return text
    .replace(/\[([^\]\n]+)\]\([^)\s]+\)/g, '$1')
    .replace(/(^|\n)\s{0,3}#{1,6}\s+/g, '$1')
    .replace(/(^|\n)\s{0,3}[-*+]\s+/g, '$1')
    .replace(/(\*\*|__|`)/g, '')
    .replace(/\s*\n\s*/g, ' ')
    .trim();
}

function snippetParagraph(snippet: string, query: string): ReactElement {
  const children = highlightSegments(plainSnippet(stripMatchMarkers(snippet, query)), query).map((seg, i) =>
    seg.match
      ? h('mark', { key: i, className: 'kn-mark' }, seg.text)
      : seg.text,
  );
  return h('p', { className: 'kn-snippet' }, children as ReactNode);
}

/** One results list; the selected row carries aria-current + a .kn class.
 *  Rows are honest buttons: selecting (not opening) is the action (3.9). */
export function KnowledgeResultsList(props: {
  rows: { path: string; kind: string; snippet: string; score: number }[];
  query: string;
  selectedIndex: number;
  onSelect?: ((index: number) => void) | undefined;
}): ReactElement {
  const { rows, query, selectedIndex, onSelect } = props;
  return h(
    'ul',
    { className: 'kn-results' },
    rows.map((row, i) =>
      h(
        'li',
        {
          key: i,
          className: i === selectedIndex ? 'kn-result kn-result-selected' : 'kn-result',
        },
        h('button', {
          type: 'button',
          className: 'kn-result-select btn btn-ghost',
          'aria-label': `Select result ${row.path}`,
          'aria-current': i === selectedIndex ? 'true' : undefined,
          onClick: onSelect ? () => onSelect(i) : undefined,
        },
          h('span', { className: 'kn-path', title: row.path }, ...pathWithBreaks(row.path)),
          h('span', { className: 'kn-kind' }, row.kind),
          snippetParagraph(row.snippet, query),
        ),
      ),
    ),
  );
}

export function KnowledgeSearchView(props: KnowledgeSearchViewProps): ReactElement {
  const {
    query,
    kindFilter,
    outcome,
    searching = false,
    selectedIndex = -1,
    onQueryChange,
    onKindChange,
    onSearch,
    onKeyDown,
    onSelect,
    onRetry,
  } = props;

  const kindOptions: ReactNode[] = [
    h('option', { key: 'all', value: 'all' }, 'All kinds'),
    ...KNOWLEDGE_KINDS.map((k) => h('option', { key: k, value: k }, k)),
  ];
  const controls = h(
    'form',
    {
      className: 'kn-search-form',
      onSubmit: (e: { preventDefault: () => void }) => {
        e.preventDefault();
        onSearch?.();
      },
    },
    h('label', { className: 'field' },
      h('span', { className: 'field-label' }, 'Query'),
      h('input', {
        className: 'kn-input',
        type: 'search',
        value: query,
        placeholder: 'Search the project knowledge index…',
        'aria-label': 'Knowledge search query',
        onChange: (e: { target: { value: string } }) => onQueryChange?.(e.target.value),
        onKeyDown: onKeyDown
          ? (e: { key: string; preventDefault: () => void }) => onKeyDown(e)
          : undefined,
      }),
    ),
    h('label', { className: 'field' },
      h('span', { className: 'field-label' }, 'Kind'),
      h('select', {
        className: 'kn-select',
        value: kindFilter,
        'aria-label': 'Knowledge kind filter',
        onChange: (e: { target: { value: string } }) => onKindChange?.(e.target.value),
      }, kindOptions),
    ),
    h('button', { key: 'go', className: btnClass('primary', 'kn-search-btn'), type: 'submit', disabled: searching }, searching ? 'Searching…' : 'Search'),
  );

  const body: ReactNode[] = [];
  if (outcome === null) {
    body.push(
      h(EmptyStateView, { key: 'idle', icon: Search, message: 'Search the project knowledge index.',
        body: 'Enter searches; the arrow keys move through results.' }),
    );
  } else if (outcome.kind === 'results') {
    body.push(h('p', { key: 'count', className: 'ov-muted' }, searchStateCopy(outcome, query).title));
    body.push(KnowledgeResultsList({ rows: outcome.rows, query, selectedIndex, onSelect }));
    const total = outcome.total ?? outcome.rows.length;
    if (total > outcome.rows.length && props.onPageChange && props.onPageSizeChange) {
      body.push(h(Pager, {
        key: 'pager',
        total,
        page: props.page ?? 0,
        pageSize: props.pageSize ?? 25,
        onPageChange: props.onPageChange,
        onPageSizeChange: props.onPageSizeChange,
        busy: searching,
      }));
    }
  } else {
    const copy = searchStateCopy(outcome, query);
    // R-K20 F5: while a search runs against a never-synced project, say
    // "Indexing…" — the first search may be the one that builds it.
    const title = searching && outcome.kind === 'nothing-indexed' ? 'Indexing…' : copy.title;
    const retry = outcome.kind === 'error' && outcome.failure.retryable && onRetry ? onRetry : undefined;
    body.push(h(EmptyStateView, { key: 'state', icon: outcome.kind === 'error' ? AlertTriangle : Search, message: title, body: copy.body,
      ...(retry ? { actionLabel: 'Retry', onAction: retry } : {}) }));
  }

  return h(
    'section',
    { className: 'panel', 'aria-labelledby': 'knowledge-search-heading' },
    h('h2', { id: 'knowledge-search-heading', className: 'page-title' }, 'Knowledge search'),
    controls,
    body,
  );
}
