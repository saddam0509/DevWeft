// Virtualised log windowing (M5-01): pure scroll math so a 100k-line
// history renders only the visible slice. Rows are fixed-height text.

export interface VisibleRangeInput {
  total: number;
  scrollTop: number;
  viewportHeight: number;
  rowHeight: number;
  overscan: number;
}

export interface VisibleRange {
  start: number;
  end: number;
  topSpacer: number;
  bottomSpacer: number;
}

export function visibleRange(input: VisibleRangeInput): VisibleRange {
  const { total, scrollTop, viewportHeight, rowHeight, overscan } = input;
  if (total <= 0 || rowHeight <= 0) {
    return { start: 0, end: 0, topSpacer: 0, bottomSpacer: 0 };
  }
  const firstVisible = Math.floor(scrollTop / rowHeight);
  const visibleCount = Math.ceil(viewportHeight / rowHeight);
  const start = Math.max(0, Math.min(firstVisible - overscan, total));
  const end = Math.max(start, Math.min(firstVisible + visibleCount + overscan, total));
  return {
    start,
    end,
    topSpacer: start * rowHeight,
    bottomSpacer: (total - end) * rowHeight,
  };
}

export interface AppendScrollInput {
  scrollTop: number;
  viewportHeight: number;
  rowHeight: number;
  prevTotal: number;
  nextTotal: number;
}

/**
 * Scroll position after new lines append. At (or within one row of) the
 * bottom the view follows the tail; scrolled back, the position is kept
 * exactly — never yanked.
 */
export function nextScrollTopAfterAppend(input: AppendScrollInput): number {
  const prevContentHeight = input.prevTotal * input.rowHeight;
  const atBottom = input.scrollTop + input.viewportHeight >= prevContentHeight - input.rowHeight;
  if (!atBottom) return input.scrollTop;
  return Math.max(0, input.nextTotal * input.rowHeight - input.viewportHeight);
}
