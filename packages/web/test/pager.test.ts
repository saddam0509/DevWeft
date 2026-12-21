// Pager model + server-rendered view (web-ui-consistency 2.6, UF-05):
// total, page indicator with aria-current, page-size select 10/25/50,
// prev/next keyboard-operable controls; past-end pages clamp the
// indicator to the true last page while next stays disabled.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Pager, pagerPageLabel, pagerTotalLabel, pagerTotalPages, PAGER_PAGE_SIZES } from '../src/pager.ts';

test('pager total pages and labels agree with the filtered total', () => {
  assert.deepEqual([...PAGER_PAGE_SIZES], [10, 25, 50]);
  assert.equal(pagerTotalPages({ total: 0, page: 0, pageSize: 25 }), 1);
  assert.equal(pagerTotalPages({ total: 25, page: 0, pageSize: 25 }), 1);
  assert.equal(pagerTotalPages({ total: 26, page: 0, pageSize: 25 }), 2);
  assert.equal(pagerPageLabel({ total: 87, page: 0, pageSize: 25 }), 'Page 1 of 4');
  assert.equal(pagerPageLabel({ total: 87, page: 3, pageSize: 25 }), 'Page 4 of 4');
  assert.equal(pagerPageLabel({ total: 87, page: 9, pageSize: 25 }), 'Page 4 of 4', 'past-end indicator clamps to the true last page');
});

test('pager total label says how many of the whole list are on this page', () => {
  assert.equal(pagerTotalLabel({ total: 42, page: 0, pageSize: 25 }), '25 of 42 items');
  assert.equal(pagerTotalLabel({ total: 42, page: 1, pageSize: 25 }), '17 of 42 items');
  assert.equal(pagerTotalLabel({ total: 14, page: 0, pageSize: 25 }), '14 items', 'whole list on one page');
  assert.equal(pagerTotalLabel({ total: 1, page: 0, pageSize: 25 }), '1 item');
  assert.equal(pagerTotalLabel({ total: 0, page: 0, pageSize: 25 }), '0 items');
  assert.equal(pagerTotalLabel({ total: 42, page: 9, pageSize: 25 }), '42 items', 'past-end page falls back to the total');
});

test('pager renders total, current page, size select and prev/next', () => {
  const html = renderToStaticMarkup(createElement(Pager, {
    total: 87,
    page: 1,
    pageSize: 25,
    onPageChange: () => {},
    onPageSizeChange: () => {},
  }));
  assert.match(html, /25 of 87 items/);
  assert.match(html, /aria-current="page"[^>]*>Page 2 of 4</);
  assert.match(html, /<option value="10"/);
  assert.match(html, /<option value="25" selected/);
  assert.match(html, /<option value="50"/);
  assert.match(html, /aria-label="Previous page"/);
  assert.match(html, /aria-label="Next page"/);
  assert.match(html, /class="btn btn-secondary"[^>]*aria-label="Previous page"/, 'prev uses the shared secondary button family (R-U01c 2.1)');
  assert.match(html, /class="btn btn-secondary"[^>]*aria-label="Next page"/, 'next uses the shared secondary button family (R-U01c 2.1)');
});

const buttonWith = (html: string, label: string): string => {
  const match = html.match(new RegExp(`<button[^>]*aria-label="${label}"[^>]*>`));
  assert.ok(match, `button ${label} renders`);
  return match[0];
};

test('pager disables previous on the first page and next on the last', () => {
  const first = renderToStaticMarkup(createElement(Pager, {
    total: 30, page: 0, pageSize: 25, onPageChange: () => {}, onPageSizeChange: () => {},
  }));
  assert.match(buttonWith(first, 'Previous page'), /disabled/);
  assert.doesNotMatch(buttonWith(first, 'Next page'), /disabled/);
  const last = renderToStaticMarkup(createElement(Pager, {
    total: 30, page: 1, pageSize: 25, onPageChange: () => {}, onPageSizeChange: () => {},
  }));
  assert.match(buttonWith(last, 'Next page'), /disabled/);
  const busy = renderToStaticMarkup(createElement(Pager, {
    total: 30, page: 0, pageSize: 25, busy: true, onPageChange: () => {}, onPageSizeChange: () => {},
  }));
  assert.match(buttonWith(busy, 'Previous page'), /disabled/);
  assert.match(buttonWith(busy, 'Next page'), /disabled/);
});
