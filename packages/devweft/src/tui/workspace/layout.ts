// Workspace geometry (tui-lazygit-redesign): the renderer paints from these
// rectangles and hitTest reads the same ones, so a click maps to the row
// index under the pointer, never to a text match (TUI-10).
import type { Panel, TabId, WsState } from './store.ts';
import { PANELS, TABS, TAB_LABELS, panelRows, progressRows } from './store.ts';
import { footerBindings, keyLabel, paletteCommands, helpLines } from './keymap.ts';
import type { Binding } from './keymap.ts';

export interface Rect { x: number; y: number; w: number; h: number }
export interface WsLayout {
  header: Rect;
  footerY: number;
  panels: Record<Panel, Rect | null>;
  detail: Rect | null;
  tabs: Array<{ tab: TabId; x: number; w: number }>;
  single: boolean;
}

export const SINGLE_BELOW = 90;

function leftWidth(cols: number): number {
  if (cols >= 160) return 44;
  if (cols >= 120) return 38;
  return 34;
}

export function computeLayout(s: WsState): WsLayout {
  const cols = Math.max(20, s.cols);
  const rows = Math.max(8, s.rows);
  const bodyY = 1;
  const bodyH = rows - 2;
  const single = cols < SINGLE_BELOW;
  const showDetail = s.zoom || !single || s.focus === 'detail';
  const showLeft = !s.zoom && (!single || s.focus !== 'detail');
  const lw = !showLeft ? 0 : showDetail ? leftWidth(cols) : cols;
  const panels: Record<Panel, Rect | null> = { projects: null, sessions: null, tasks: null };
  if (showLeft) {
    const nP = panelRows(s, 'projects').length;
    const nS = Math.max(1, panelRows(s, 'sessions').length);
    const cap = Math.max(3, Math.floor(bodyH * 0.3));
    let hp = Math.max(3, Math.min(nP + 2, cap));
    let hs = Math.max(3, Math.min(nS + 2, cap));
    // Tasks keep at least 5 rows; shrink the others first.
    while (bodyH - hp - hs < 5 && (hp > 3 || hs > 3)) { if (hp >= hs && hp > 3) hp -= 1; else hs -= 1; }
    const ht = Math.max(3, bodyH - hp - hs);
    panels.projects = { x: 0, y: bodyY, w: lw, h: hp };
    panels.sessions = { x: 0, y: bodyY + hp, w: lw, h: hs };
    panels.tasks = { x: 0, y: bodyY + hp + hs, w: lw, h: ht };
  }
  const detail = showDetail ? { x: lw, y: bodyY, w: cols - lw, h: bodyH } : null;
  const tabs: WsLayout['tabs'] = [];
  if (detail) {
    let x = detail.x + 2;
    for (const tab of TABS) {
      const w = TAB_LABELS[tab].length + 2;
      if (x + w > detail.x + detail.w - 2) break;
      tabs.push({ tab, x, w });
      x += w + 1;
    }
  }
  return { header: { x: 0, y: 0, w: cols, h: 1 }, footerY: rows - 1, panels, detail, tabs, single };
}

/** Visible list rows in a panel (its height minus the border). */
export function listViewRows(s: WsState, panel: Panel): number {
  const r = computeLayout(s).panels[panel];
  return r === null ? 10 : Math.max(1, r.h - 2);
}

/** Diff tab split: changed-file list on the left of the detail content. */
export function diffSplit(detail: Rect): { listW: number; bodyX: number; bodyW: number } {
  const inner = detail.w - 2;
  const listW = inner >= 70 ? Math.min(40, Math.floor(inner * 0.32)) : 0;
  return { listW, bodyX: detail.x + 1 + (listW > 0 ? listW + 1 : 0), bodyW: inner - (listW > 0 ? listW + 1 : 0) };
}

export const diffListTop = (fileIdx: number, viewH: number): number => Math.max(0, fileIdx - viewH + 1);

export interface Chip { x: number; w: number; binding: Binding; text: string }
/** Footer chips that fit whole, left to right. */
export function footerChips(s: WsState): Chip[] {
  const out: Chip[] = [];
  let x = 1;
  for (const b of footerBindings(s)) {
    const text = `${keyLabel(b.keys[0] as string)} ${b.label}`;
    if (x + text.length > s.cols - 1) break;
    out.push({ x, w: text.length, binding: b, text });
    x += text.length + 2;
  }
  return out;
}

// ---- progress view: a column header, then two lines per agent.
export const PROGRESS_ROW_Y = 3;
export const progressViewRows = (rows: number): number => Math.max(1, Math.floor((Math.max(8, rows) - 5) / 2));
export const progressTop = (s: WsState): number => Math.max(0, s.progressSel - progressViewRows(s.rows) + 1);

// ---- overlays
export interface OverlayGeometry {
  rect: Rect;
  items: Array<{ y: number; index: number }>;
  fields: Array<{ y: number; h: number; index: number }>;
  buttons: Array<{ x: number; y: number; w: number; id: string }>;
  /** First body row and visible rows for scrolling content. */
  bodyY: number;
  bodyH: number;
}

export const FIELD_ROWS = (kind: string): number => (kind === 'text' || kind === 'path' ? 2 : 1);

export function overlayGeometry(s: WsState): OverlayGeometry | null {
  const o = s.overlay;
  if (o === null) return null;
  const maxW = Math.max(20, s.cols - 4);
  const maxH = Math.max(6, s.rows - 2);
  const center = (w: number, h: number): Rect => {
    const ww = Math.min(w, maxW);
    const hh = Math.min(h, maxH);
    return { x: Math.floor((s.cols - ww) / 2), y: Math.max(1, Math.floor((s.rows - hh) / 2)), w: ww, h: hh };
  };
  const geo: OverlayGeometry = { rect: { x: 0, y: 0, w: 0, h: 0 }, items: [], fields: [], buttons: [], bodyY: 0, bodyH: 0 };
  if (o.kind === 'help') {
    const lines = helpLines().length;
    geo.rect = center(76, lines + 4);
    geo.bodyY = geo.rect.y + 1;
    geo.bodyH = geo.rect.h - 3;
    return geo;
  }
  if (o.kind === 'palette') {
    const cmds = paletteCommands(s, o.text);
    geo.rect = center(64, Math.max(8, Math.min(cmds.length, 16) + 5));
    geo.bodyY = geo.rect.y + 3;
    geo.bodyH = geo.rect.h - 4;
    const top = Math.max(0, o.idx - geo.bodyH + 1);
    for (let i = 0; i < geo.bodyH && top + i < cmds.length; i += 1) geo.items.push({ y: geo.bodyY + i, index: top + i });
    return geo;
  }
  if (o.kind === 'confirm') {
    geo.rect = center(Math.max(44, Math.min(80, Math.max(o.title.length, ...o.lines.map((l) => l.length)) + 6)), o.lines.length + 5);
    const by = geo.rect.y + geo.rect.h - 2;
    const yes = o.danger ? '[ y  Yes, do it ]' : '[ y  Confirm ]';
    const no = '[ n  Cancel ]';
    const bx = geo.rect.x + geo.rect.w - 2 - yes.length - 2 - no.length;
    geo.buttons.push({ x: bx, y: by, w: no.length, id: 'cancel' }, { x: bx + no.length + 2, y: by, w: yes.length, id: 'confirm' });
    return geo;
  }
  const f = o.form;
  let h = 2; // border
  for (const fld of f.fields) h += FIELD_ROWS(fld.kind);
  const sugRows = Math.min(6, f.suggestions.length);
  h += sugRows + 3 + (f.error ? 1 : 0);
  geo.rect = center(Math.min(88, Math.max(56, Math.floor(s.cols * 0.6))), h);
  let y = geo.rect.y + 1;
  f.fields.forEach((fld, index) => {
    const fh = FIELD_ROWS(fld.kind);
    geo.fields.push({ y, h: fh, index });
    y += fh;
    if (index === f.focus && sugRows > 0) {
      for (let i = 0; i < sugRows; i += 1) geo.items.push({ y: y + i, index: i });
      y += sugRows;
    }
  });
  geo.bodyY = y;
  const by = geo.rect.y + geo.rect.h - 2;
  const submit = `[ ${f.submitLabel} ]`;
  const cancel = '[ Cancel ]';
  const bx = geo.rect.x + geo.rect.w - 2 - submit.length - 2 - cancel.length;
  geo.buttons.push({ x: bx, y: by, w: cancel.length, id: 'cancel' }, { x: bx + cancel.length + 2, y: by, w: submit.length, id: 'submit' });
  return geo;
}

// ---- hit testing
export type Target =
  | { kind: 'row'; panel: Panel; index: number }
  | { kind: 'panel'; panel: Panel }
  | { kind: 'tab'; tab: TabId }
  | { kind: 'detail'; line: number }
  | { kind: 'diff-file'; index: number }
  | { kind: 'progress-row'; index: number }
  | { kind: 'chip'; binding: Binding }
  | { kind: 'overlay-item'; index: number }
  | { kind: 'overlay-field'; index: number }
  | { kind: 'overlay-button'; id: string }
  | { kind: 'overlay-inside' }
  | { kind: 'overlay-outside' }
  | { kind: 'none' };

const inRect = (r: Rect, x: number, y: number): boolean => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;

/** `x`,`y` are 0-based cells. */
export function hitTest(s: WsState, x: number, y: number): Target {
  const geo = overlayGeometry(s);
  if (geo !== null) {
    if (!inRect(geo.rect, x, y)) return { kind: 'overlay-outside' };
    for (const b of geo.buttons) if (y === b.y && x >= b.x && x < b.x + b.w) return { kind: 'overlay-button', id: b.id };
    for (const it of geo.items) if (y === it.y) return { kind: 'overlay-item', index: it.index };
    for (const f of geo.fields) if (y >= f.y && y < f.y + f.h) return { kind: 'overlay-field', index: f.index };
    return { kind: 'overlay-inside' };
  }
  const L = computeLayout(s);
  if (y === L.footerY) {
    for (const c of footerChips(s)) if (x >= c.x && x < c.x + c.w) return { kind: 'chip', binding: c.binding };
    return { kind: 'none' };
  }
  if (s.progress) {
    const i = Math.floor((y - PROGRESS_ROW_Y) / 2);
    const index = progressTop(s) + i;
    return y >= PROGRESS_ROW_Y && i < progressViewRows(s.rows) && index < progressRows(s).length ? { kind: 'progress-row', index } : { kind: 'none' };
  }
  for (const p of PANELS) {
    const r = L.panels[p];
    if (r === null || !inRect(r, x, y)) continue;
    const rowY = y - r.y - 1;
    if (rowY < 0 || rowY >= r.h - 2 || x === r.x || x === r.x + r.w - 1) return { kind: 'panel', panel: p };
    const index = s.scroll[p] + rowY;
    return index < panelRows(s, p).length ? { kind: 'row', panel: p, index } : { kind: 'panel', panel: p };
  }
  if (L.detail && inRect(L.detail, x, y)) {
    if (y === L.detail.y) {
      for (const t of L.tabs) if (x >= t.x && x < t.x + t.w) return { kind: 'tab', tab: t.tab };
    }
    if (s.tab === 'diff') {
      const split = diffSplit(L.detail);
      if (split.listW > 0 && x > L.detail.x && x <= L.detail.x + split.listW && y > L.detail.y) return { kind: 'diff-file', index: diffListTop(s.diffFile, L.detail.h - 2) + y - L.detail.y - 1 };
    }
    return { kind: 'detail', line: y - L.detail.y - 1 };
  }
  return { kind: 'none' };
}
