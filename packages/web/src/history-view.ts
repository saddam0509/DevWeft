// Worker state history panel (R-H11, brand guide §05). JSX-free for
// node --test. Inline SVG; every segment carries a text label (in the
// bar when wide, always in <title> and the data table), never colour
// alone. No animation.
import { describeReasonText } from './failure-reason.ts';
import { createElement, useState, type ReactElement, type ReactNode } from 'react';
import { BAND_LABELS, bandOf, stateSegments, type Band, type HistoryTransition } from './history-model.ts';
import { STATE_LABELS } from './dashboard.ts';
import type { FailureState } from './failure.ts';
import { absoluteTime } from './time.ts';
import { btnClass } from './primitives-view.ts';
import { Pager, type PagerPageSize } from './pager.ts';

const h = createElement;

export const HISTORY_WINDOWS = [
  { label: '6 h', ms: 6 * 3600_000 },
  { label: '24 h', ms: 24 * 3600_000 },
  { label: '7 d', ms: 7 * 24 * 3600_000 },
] as const;

const FILL: Record<Band, string> = {
  running: 'var(--state-running)', review: 'var(--state-review)', waiting: 'var(--state-waiting-tint)',
  verified: 'var(--state-done)', failed: 'var(--state-failed)', unknown: 'var(--state-unknown-tint)',
};
const STROKE: Record<Band, string> = {
  running: 'var(--state-running)', review: 'var(--state-review)', waiting: 'var(--state-waiting)',
  verified: 'var(--state-done)', failed: 'var(--state-failed)', unknown: 'var(--state-unknown)',
};
// Pattern overlays so bands differ without colour: review hatched, waiting dotted, unknown dashed.
const PATTERN: Partial<Record<Band, string>> = { review: 'url(#hist-hatch)', waiting: 'url(#hist-dots)', unknown: 'url(#hist-hatch-grey)' };

const labelOf = (s: string | null): string => (s === null ? 'unknown' : (STATE_LABELS[s] ?? s));
const W = 960, LABEL_W = 130, ROW_H = 40, AXIS_H = 26;

export interface HistoryPanelProps {
  projectId: string;
  /** null = not loaded yet. */
  transitions: readonly HistoryTransition[] | null;
  failure: FailureState | null;
  now: number;
  windowMs: number;
  onWindow: (ms: number) => void;
  onOpenTask?: (taskId: string) => void;
  /** Test seam: initial table state. */
  showTable?: boolean;
  /** Server-paged data table (web-ui-consistency 3.15): when `total`
   *  overflows the loaded rows, turning a page asks the container for
   *  the next server slice. The timeline keeps its full-window load;
   *  `tableRows` carries the current server page when one was fetched. */
  tableRows?: readonly HistoryTransition[] | undefined;
  total?: number | undefined;
  page?: number | undefined;
  pageSize?: PagerPageSize | undefined;
  onPageChange?: ((page: number) => void) | undefined;
  onPageSizeChange?: ((size: PagerPageSize) => void) | undefined;
}

function tick(ms: number, span: number): string {
  const d = new Date(ms);
  return span > 24 * 3600_000
    ? d.toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
    : d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function Timeline(p: HistoryPanelProps & { transitions: readonly HistoryTransition[] }): ReactElement {
  const start = p.now - p.windowMs;
  const rows = stateSegments(p.transitions, p.now, start);
  const plotW = W - LABEL_W - 8;
  const x = (t: number): number => LABEL_W + ((t - start) / p.windowMs) * plotW;
  const height = rows.length * ROW_H + AXIS_H;
  const kids: ReactNode[] = [
    h('defs', { key: 'defs' },
      h('pattern', { id: 'hist-hatch', width: 6, height: 6, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, h('line', { x1: 0, y1: 0, x2: 0, y2: 6, stroke: '#fff', strokeOpacity: 0.55, strokeWidth: 2 })),
      h('pattern', { id: 'hist-hatch-grey', width: 6, height: 6, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(-45)' }, h('line', { x1: 0, y1: 0, x2: 0, y2: 6, stroke: 'var(--state-unknown)', strokeOpacity: 0.5, strokeWidth: 1.5 })),
      h('pattern', { id: 'hist-dots', width: 6, height: 6, patternUnits: 'userSpaceOnUse' }, h('circle', { cx: 3, cy: 3, r: 1, fill: 'var(--state-waiting)' }))),
  ];
  rows.forEach((r, i) => {
    const y = i * ROW_H;
    kids.push(h('g', { key: r.taskId },
      h('g', p.onOpenTask
        ? { className: 'history-rowlabel', role: 'button', tabIndex: 0, 'aria-label': `Open task ${r.taskId}`, onClick: () => p.onOpenTask?.(r.taskId), onKeyDown: (e: { key: string }) => { if (e.key === 'Enter' || e.key === ' ') p.onOpenTask?.(r.taskId); } }
        : { className: 'history-rowlabel' },
      // R-N07 (WD-01 follow-up): the clickable label's hit box is its text
      // bbox (~24-43 x 15px) — below the audit's target floor. An invisible
      // rect spanning the label column and the full row band enlarges the
      // pointer hit area and the getBBox() box without touching the 960px
      // intrinsic layout. fill="none" + pointer-events="all" so the rect
      // itself receives hits even where no paint covers it.
      // R-N12 (RD-04): ROW_H is 40, so the band itself meets the floor.
      p.onOpenTask ? h('rect', { x: 0, y, width: LABEL_W, height: ROW_H, fill: 'none', pointerEvents: 'all' }) : null,
      h('text', { x: 0, y: y + 19, className: 'history-label' }, r.taskId.length > 18 ? `${r.taskId.slice(0, 17)}…` : r.taskId)),
      r.segments.map((s, j) => {
        const band = bandOf(s.state);
        const w = Math.max(x(s.end) - x(s.start), 1);
        const text = `${BAND_LABELS[band]}${band === 'unknown' ? '' : ` (${labelOf(s.state)})`}`;
        const short = BAND_LABELS[band].replace(' (no evidence)', '');
        return h('g', { key: j },
          h('title', null, `${r.taskId}: ${text}, ${absoluteTime(s.start)} to ${s.open ? 'now' : absoluteTime(s.end)}`),
          h('rect', { x: x(s.start), y: y + 4, width: w, height: ROW_H - 8, rx: 3, fill: FILL[band], stroke: STROKE[band], strokeWidth: 1 }),
          PATTERN[band] ? h('rect', { x: x(s.start), y: y + 4, width: w, height: ROW_H - 8, rx: 3, fill: PATTERN[band] }) : null,
          // 11px bold is at most ~7px a character, plus the 6px inset each side.
          w >= short.length * 7 + 12 ? h('text', { x: x(s.start) + 6, y: y + 19, className: `history-seg-text history-seg-${band}` }, short) : null);
      })));
  });
  const axisY = rows.length * ROW_H;
  for (let i = 0; i <= 4; i++) {
    const t = start + (p.windowMs * i) / 4;
    kids.push(h('g', { key: `tick${i}` },
      h('line', { x1: x(t), x2: x(t), y1: 0, y2: axisY + 4, className: 'history-grid' }),
      h('text', { x: x(t), y: axisY + 18, textAnchor: i === 0 ? 'start' : i === 4 ? 'end' : 'middle', className: 'history-tick' }, tick(t, p.windowMs))));
  }
  // R-N12 (WD-01): the stacked list renders alongside the wide SVG;
  // the ≤430px media block hides the SVG and shows this list, so at
  // phone widths every label reads without sideways scrolling the
  // 960px chart inside a 358px box. Wide screens keep the SVG. The
  // list is a plain rendering of the same rows/segments.
  const stack = h('div', { className: 'history-stack', 'aria-label': 'Worker state history (stacked)' },
    rows.map((r) => h(
      'button',
      {
        key: `stack-${r.taskId}`,
        type: 'button',
        className: 'history-stack-row',
        'aria-label': p.onOpenTask ? `Open task ${r.taskId}` : undefined,
        onClick: p.onOpenTask ? () => p.onOpenTask?.(r.taskId) : undefined,
      },
      h('span', { className: 'history-stack-label' }, r.taskId),
      r.segments.map((s, j) => {
        const band = bandOf(s.state);
        const text = `${BAND_LABELS[band]}${band === 'unknown' ? '' : ` (${labelOf(s.state)})`}`;
        return h('span', { key: j, className: 'history-stack-seg' }, `${text}: ${absoluteTime(s.start)} – ${s.open ? 'now' : absoluteTime(s.end)}`);
      }),
    )));
  return h('div', { className: 'history-scroll', role: 'region', 'aria-label': 'Worker state history chart', tabIndex: 0 },
    h('svg', { className: 'history-svg', viewBox: `0 0 ${W} ${height}`, width: W, height, role: 'img', 'aria-label': `State history for ${rows.length} task${rows.length === 1 ? '' : 's'}; the data table lists every transition.` }, kids),
    stack);
}

export function HistoryPanel(p: HistoryPanelProps): ReactElement {
  const [table, setTable] = useState(p.showTable ?? false);
  const head = h('h3', { id: 'agents-history', className: 'ov-label ov-caps' }, 'Worker state history');
  let body: ReactNode;
  if (p.projectId === '') body = h('p', { className: 'note' }, 'Select a project to see its history.');
  else {
    const list = p.transitions ?? [];
    // R-N07 (WD-18 follow-up): the controls stay mounted while a window
    // change reloads (transitions null) — swapping the whole body for
    // "Loading…" unmounted the focused chip and dropped focus to <body>.
    // Only the chart/table area shows the loading state now.
    body = [
      h('div', { key: 'ctl', className: 'history-controls' },
        h('div', { role: 'group', 'aria-label': 'History window', className: 'history-windows' },
          HISTORY_WINDOWS.map((w) => h('button', { key: w.label, type: 'button', className: 'history-window ov-chip', 'aria-pressed': p.windowMs === w.ms, onClick: () => p.onWindow(w.ms) }, w.label))),
        h('button', { type: 'button', className: 'btn btn-ghost history-toggle', 'aria-expanded': table, onClick: () => setTable(!table) }, table ? 'Hide data table' : 'Show data table')),
      p.transitions === null
        ? h('p', { key: 'loading', className: 'note', role: 'status' }, p.failure ? p.failure.message : 'Loading…')
        : list.length === 0
          ? h('p', { key: 'none' }, 'No state changes recorded in this window.')
          : h(Timeline, { key: 'tl', ...p, transitions: list }),
      p.failure !== null && list.length > 0
        ? h('p', { key: 'failure', className: 'note', role: 'alert' }, p.failure.message)
        : null,
      h('ul', { key: 'legend', className: 'history-legend', 'aria-label': 'Legend' },
        (Object.keys(BAND_LABELS) as Band[]).map((b) => h('li', { key: b }, h('svg', { width: 22, height: 14, 'aria-hidden': 'true' }, h('rect', { width: 22, height: 14, rx: 3, fill: FILL[b], stroke: STROKE[b] }), PATTERN[b] ? h('rect', { width: 22, height: 14, rx: 3, fill: PATTERN[b] }) : null), ` ${BAND_LABELS[b]}`))),
      h('p', { key: 'note', className: 'ov-note' }, 'Unknown means the controller recorded no transition covering that time; it is not interpolated.'),
      table && (p.tableRows ?? list).length > 0 ? h('div', { key: 'tbl', className: 'tasks-table-wrap' },
        h('table', { className: 'tasks-table agents-table gb-table', 'aria-label': 'State transitions' },
          h('thead', null, h('tr', null, ['Time', 'Task', 'Transition', 'Reason'].map((c) => h('th', { key: c, scope: 'col' }, c)))),
          h('tbody', null, (p.tableRows ?? list).map((t) => h('tr', { key: t.id },
            h('td', { 'data-label': 'Time' }, h('time', { dateTime: new Date(t.at).toISOString() }, absoluteTime(t.at))),
            h('td', { 'data-label': 'Task', className: 'task-id' }, p.onOpenTask ? h('button', { type: 'button', className: btnClass('ghost'), onClick: () => p.onOpenTask?.(t.taskId) }, t.taskId) : t.taskId),
            h('td', { 'data-label': 'Transition' }, `${labelOf(t.from)} → ${labelOf(t.to)}`),
            h('td', { 'data-label': 'Reason', className: 'agents-reason' }, t.reason ? describeReasonText(t.reason) : '—'))))),
        (p.total ?? (p.tableRows ?? list).length) > (p.tableRows ?? list).length && p.onPageChange && p.onPageSizeChange
          ? h(Pager, {
              key: 'pager',
              total: p.total as number,
              page: p.page ?? 0,
              pageSize: p.pageSize ?? 25,
              onPageChange: p.onPageChange,
              onPageSizeChange: p.onPageSizeChange,
            })
          : null) : null,
    ];
  }
  return h('section', { className: 'ov-entry history-panel', 'aria-labelledby': 'agents-history' }, head, body);
}
