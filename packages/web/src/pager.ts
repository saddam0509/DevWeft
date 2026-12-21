// Pager model + JSX-free view (web-ui-consistency 2.6, UF-05, DW-003):
// total, page indicator, page-size select (10/25/50), prev/next;
// keyboard operable (native buttons/select), `aria-current="page"` on
// the indicator. Changing page, page size or filter resets to the
// first page — the container passes a fresh `page` state on every
// filter change. JSX-free (createElement) like tasks-view.ts so
// `node --test` server-renders it without a JSX transform. Buttons use
// the shared one-button family (`btnClass('secondary')`, R-U01c 2.1).
import { createElement as h, type ReactElement } from 'react';
import { btnClass } from './primitives-view.ts';

export const PAGER_PAGE_SIZES = [10, 25, 50] as const;
export type PagerPageSize = (typeof PAGER_PAGE_SIZES)[number];

export interface PagerState {
  /** Server-filtered total (before slicing). */
  total: number;
  /** 0-based page index. */
  page: number;
  pageSize: PagerPageSize;
}

export interface PagerProps {
  total: number;
  page: number;
  pageSize: PagerPageSize;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: PagerPageSize) => void;
  busy?: boolean;
}

export function pagerTotalPages(state: PagerState): number {
  return Math.max(1, Math.ceil(state.total / state.pageSize));
}

export function pagerPageLabel(state: PagerState): string {
  const pages = pagerTotalPages(state);
  const current = Math.min(state.page + 1, pages);
  return `Page ${current} of ${pages}`;
}

/** "25 of 87 items" when the page holds part of the list, "14 items" when it holds all of it. */
export function pagerTotalLabel(state: PagerState): string {
  const noun = state.total === 1 ? 'item' : 'items';
  const onPage = Math.max(0, Math.min(state.pageSize, state.total - state.page * state.pageSize));
  return onPage > 0 && onPage < state.total ? `${onPage} of ${state.total} ${noun}` : `${state.total} ${noun}`;
}

export function Pager({
  total, page, pageSize, onPageChange, onPageSizeChange, busy,
}: PagerProps): ReactElement {
  const pages = pagerTotalPages({ total, page, pageSize });
  const current = Math.min(page + 1, pages);
  const atFirst = page <= 0;
  const atLast = current >= pages;
  const disabled = busy === true;
  const onSize = (e: { target: { value: string } }): void => {
    const next = Number(e.target.value) as PagerPageSize;
    if ((PAGER_PAGE_SIZES as readonly number[]).includes(next)) onPageSizeChange(next);
  };
  return h(
    'nav',
    { className: 'pager', 'aria-label': 'Pagination' },
    h('span', { className: 'pager-total' }, pagerTotalLabel({ total, page, pageSize })),
    h('span', { className: 'pager-indicator', 'aria-current': 'page' }, pagerPageLabel({ total, page, pageSize })),
    h(
      'label',
      { className: 'pager-size' },
      h('span', { className: 'sr-only' }, 'Items per page'),
      h(
        'select',
        {
          value: String(pageSize),
          'aria-label': 'Items per page',
          disabled,
          onChange: onSize,
        },
        PAGER_PAGE_SIZES.map((n) =>
          h('option', { key: n, value: String(n) }, `${n} per page`),
        ),
      ),
    ),
    h(
      'button',
      {
        type: 'button',
        className: btnClass('secondary'),
        disabled: disabled || atFirst,
        'aria-label': 'Previous page',
        onClick: () => onPageChange(Math.max(0, page - 1)),
      },
      'Previous',
    ),
    h(
      'button',
      {
        type: 'button',
        className: btnClass('secondary'),
        disabled: disabled || atLast,
        'aria-label': 'Next page',
        onClick: () => onPageChange(page + 1),
      },
      'Next',
    ),
  );
}
