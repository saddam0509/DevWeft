// Workspace geometry (tui-agents-command-center): the renderer paints from
// these rectangles and hitTest reads the same ones, so a click maps to the
// row, tab or button under the pointer, never to a text match.
import type { AgentTab, Level, ListItem, TableTab, WsState } from './store.ts';
import { AGENT_TABS, CONN_TABS, LEVELS, SET_TABS, TAB_TITLES, agentCursor, agentItems, centerTasks, currentProject, levelFor, needsYou, paneAgent, tableCursor, tableRows, visibleChats } from './store.ts';
import { footerBindings, helpLines, keyLabel, paletteCommands, SCREEN_BADGE, footerKey } from './keymap.ts';
import type { Binding } from './keymap.ts';
import { displayWidth } from '../model.ts';
import { wrap } from './wrap.ts';

const CONFIRM_MAX_W = 90;
/** Confirm text wrapped to the dialog's inner width, so an explanation is never cut off mid-word. */
export function confirmBody(lines: readonly string[]): string[] {
  return lines.flatMap((l) => (displayWidth(l) <= CONFIRM_MAX_W - 6 ? [l] : wrap(l, CONFIRM_MAX_W - 6)));
}

export interface Rect { x: number; y: number; w: number; h: number }
export const inRect = (r: Rect | null, x: number, y: number): boolean => r !== null && x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;

const clamp = (n: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, n));
export const NARROW = 100;
export const body = (s: WsState): Rect => ({ x: 0, y: 1, w: Math.max(20, s.cols), h: Math.max(6, s.rows) - 2 });

// ---- F1 Agents
export interface PaneGeo {
  rect: Rect; infoY: number; tabsY: number; contentY: number; contentH: number;
  ptY: number | null; statsY: number | null; inputY: number; inputH: number;
  tabs: Array<{ tab: AgentTab; x: number; w: number }>;
  levels: Array<{ level: Level; x: number; w: number }>;
  buttons: Array<{ id: 'pt.review' | 'pt.audit' | 'pt.debt'; x: number; w: number }>;
  noteX: number; noteW: number; cycleX: number | null;
}
export interface AgentsGeo { list: Rect | null; comp: Rect | null; pane: PaneGeo | null; narrow: boolean }

export const TAB_TEXT: Record<AgentTab, [string, string]> = { chat: ['Chat', ''], raw: ['Raw CLI', 'ctrl+t'], diff: ['Diff', 'ctrl+d'], info: ['Info', ''] };
export const inputLines = (s: WsState): number => clamp(s.input.split('\n').length, 1, 3);

export function paneGeo(s: WsState, rect: Rect): PaneGeo {
  const inputH = inputLines(s);
  const inputY = rect.y + rect.h - 1 - inputH;
  const showStats = rect.h >= 20;
  const showPt = rect.h >= 13;
  const statsY = showStats ? inputY - 1 - 2 : null;
  const ptY = showPt ? (statsY ?? inputY) - 2 : null;
  const contentY = rect.y + 4;
  const contentEnd = (ptY ?? inputY) - 1; // separator row above the bar
  const tabs: PaneGeo['tabs'] = [];
  let x = rect.x + 2;
  for (const tab of AGENT_TABS) {
    const [name, key] = TAB_TEXT[tab];
    const w = displayWidth(name) + (key ? key.length + 1 : 0);
    if (x + w > rect.x + rect.w - 2) break;
    tabs.push({ tab, x, w });
    x += w + 3;
  }
  // Ponytail bar: ◆ Ponytail, the levels, the meaning, ctrl+p cycle │ review audit debt (right-aligned).
  const levels: PaneGeo['levels'] = [];
  const buttons: PaneGeo['buttons'] = [];
  let noteX = 0;
  let noteW = 0;
  let cycleX: number | null = null;
  if (ptY !== null) {
    const cur = levelFor(s, paneAgent(s)?.projectId ?? currentProject(s)).level;
    let lx = rect.x + 2 + displayWidth('◆ Ponytail') + 3;
    for (const lv of LEVELS) {
      const w = lv === cur ? lv.length + 4 : lv.length;
      levels.push({ level: lv, x: lx, w });
      lx += w + 2;
    }
    let rx = rect.x + rect.w - 2;
    for (const id of ['pt.debt', 'pt.audit', 'pt.review'] as const) {
      const w = id.slice(3).length + 2;
      rx -= w;
      buttons.unshift({ id, x: rx, w });
      rx -= 1;
    }
    const cycleW = 'ctrl+p cycle'.length;
    if (rx - 3 - cycleW > lx + 8) { cycleX = rx - 2 - cycleW; rx = cycleX; }
    noteX = lx + 1;
    noteW = Math.max(0, rx - 2 - noteX);
    if (buttons[0]!.x <= lx) buttons.length = 0;
  }
  return { rect, infoY: rect.y + 1, tabsY: rect.y + 2, contentY, contentH: Math.max(1, contentEnd - contentY), ptY, statsY, inputY, inputH, tabs, levels, buttons, noteX, noteW, cycleX };
}

export function agentsGeo(s: WsState): AgentsGeo {
  const b = body(s);
  const narrow = s.cols < NARROW;
  const showList = !narrow || s.agentFocus === 'list';
  const showPane = !narrow || s.agentFocus === 'pane';
  const lw = narrow ? b.w : clamp(Math.round(b.w * 0.28), 30, 60);
  // 7 rows fit the swap gauge (memory-pressure-gate) on taller terminals.
  const compH = showList && b.h >= 16 ? (b.h >= 24 ? 7 : 6) : 0;
  const list = showList ? { x: 0, y: b.y, w: lw, h: b.h - compH } : null;
  const comp = compH > 0 ? { x: 0, y: b.y + b.h - compH, w: lw, h: compH } : null;
  const px = showList ? lw + 1 : 0;
  const pane = showPane ? paneGeo(s, { x: px, y: b.y, w: b.w - px, h: b.h }) : null;
  return { list, comp, pane, narrow };
}

/** Lines one list item takes: an agent is head + ❯ + ↳ + a blank; a project header or rule is one. */
export function itemHeight(it: ListItem): number {
  if (it.kind !== 'agent') return 1;
  return 1 + (it.row.prompt ? 1 : 0) + 1 + 1;
}
/** Visible items with their y, scrolled so the cursor's item is whole. */
export function listRows(s: WsState, r: Rect): Array<{ index: number; y: number; h: number }> {
  const items = agentItems(s);
  // No agent in the current project: two message lines come first.
  const skip = items.length > 0 && items[0]!.kind !== 'agent' ? 2 : 0;
  const viewH = r.h - 2 - skip;
  const cur = agentCursor(s);
  let top = 0;
  const heightTo = (from: number, to: number): number => { let h = 0; for (let i = from; i <= to; i += 1) h += itemHeight(items[i]!); return h; };
  while (top < cur && heightTo(top, cur) - 1 > viewH) top += 1;
  const out: Array<{ index: number; y: number; h: number }> = [];
  let y = r.y + 1 + skip;
  for (let i = top; i < items.length && y < r.y + 1 + skip + viewH; i += 1) {
    const h = itemHeight(items[i]!);
    out.push({ index: i, y, h });
    y += h;
  }
  return out;
}

// ---- F2 Command Center
export interface CenterGeo { tiles: Rect[]; tasks: Rect; providers: Rect | null; specs: Rect | null; needs: Rect | null; activity: Rect | null; quality: Rect | null; tableTop: number }
export const KPI_IDS = ['running', 'review', 'ready', 'input', 'done', 'firstpass', 'quota'] as const;
export function centerGeo(s: WsState): CenterGeo {
  const b = body(s);
  const perRow = b.w >= 120 ? 7 : 4;
  const tileH = s.rows >= 30 ? 5 : 3;
  const rowsN = Math.ceil(KPI_IDS.length / perRow);
  const tw = Math.floor((b.w - (perRow - 1)) / perRow);
  const tiles: Rect[] = KPI_IDS.map((_, i) => ({ x: (i % perRow) * (tw + 1), y: b.y + Math.floor(i / perRow) * tileH, w: tw, h: tileH }));
  const y0 = b.y + rowsN * tileH;
  const h = b.y + b.h - y0;
  const narrow = b.w < NARROW;
  const lw = narrow ? b.w : Math.round((b.w - 1) * 1.35 / 2.35);
  const bottomH = !narrow && h >= 16 ? 5 : 0;
  const needsN = Math.max(1, needsYou(s).length);
  const needsH = narrow ? (h >= 12 ? Math.min(needsN + 2, 6) : 0) : Math.min(needsN + 2, Math.max(3, Math.floor(h / 3)));
  const tasks = { x: 0, y: y0, w: lw, h: h - bottomH - (narrow ? needsH : 0) };
  const half = Math.floor((lw - 1) / 2);
  const providers = bottomH > 0 ? { x: 0, y: y0 + h - bottomH, w: half, h: bottomH } : null;
  const specs = bottomH > 0 ? { x: half + 1, y: y0 + h - bottomH, w: lw - half - 1, h: bottomH } : null;
  if (narrow) return { tiles, tasks, providers, specs, needs: needsH > 0 ? { x: 0, y: y0 + tasks.h, w: b.w, h: needsH } : null, activity: null, quality: null, tableTop: 0 };
  const rx = lw + 1;
  const rw = b.w - rx;
  const qualityH = h >= 14 ? 4 : 0;
  const needs = { x: rx, y: y0, w: rw, h: needsH };
  const activity = { x: rx, y: y0 + needsH, w: rw, h: h - needsH - qualityH };
  const quality = qualityH > 0 ? { x: rx, y: y0 + h - qualityH, w: rw, h: qualityH } : null;
  return { tiles, tasks, providers, specs, needs, activity, quality, tableTop: 0 };
}
/** First visible task row (the header takes one line). */
export function centerTop(s: WsState, r: Rect): number {
  const view = Math.max(1, r.h - 3);
  return Math.max(0, Math.min(s.centerSel, centerTasks(s).length - 1) - view + 1);
}

// ---- F3 Chat & spec
export interface ChatGeo { list: Rect | null; conv: Rect | null; rail: Rect | null; inputY: number }
export function chatGeo(s: WsState): ChatGeo {
  const b = body(s);
  const narrow = b.w < NARROW;
  const showList = !narrow || s.chatFocus === 'list';
  const showConv = !narrow || s.chatFocus === 'input';
  const lw = narrow ? b.w : clamp(Math.round(b.w * 0.22), 24, 40);
  const rw = narrow ? 0 : clamp(Math.round(b.w * 0.24), 28, 44);
  const list = showList ? { x: 0, y: b.y, w: lw, h: b.h } : null;
  const cx = showList ? lw + 1 : 0;
  const conv = showConv ? { x: cx, y: b.y, w: b.w - cx - (rw > 0 ? rw + 1 : 0), h: b.h } : null;
  const rail = rw > 0 ? { x: b.w - rw, y: b.y, w: rw, h: b.h } : null;
  return { list, conv, rail, inputY: b.y + b.h - 2 };
}

// ---- F4/F5 tables
export interface TableGeo { tabs: Array<{ tab: TableTab; x: number; w: number }>; list: Rect; detail: Rect | null }
export function tableGeo(s: WsState): TableGeo {
  const b = body(s);
  const all = s.screen === 'conn' ? CONN_TABS : SET_TABS;
  const active = s.screen === 'conn' ? s.connTab : s.setTab;
  const lay = (start: number): TableGeo['tabs'] => {
    const out: TableGeo['tabs'] = [];
    let x = 1;
    for (const tab of all.slice(start)) {
      const w = TAB_TITLES[tab].length + 2;
      if (x + w > b.w - 1) break;
      out.push({ tab, x, w });
      x += w + 1;
    }
    return out;
  };
  // Slide the tab bar so the active tab is always on screen.
  let tabs = lay(0);
  for (let start = 1; start < all.length && !tabs.some((t) => t.tab === active); start += 1) tabs = lay(start);
  const y = b.y + 1;
  const h = b.h - 1;
  const narrow = b.w < NARROW;
  const lw = narrow ? b.w : Math.round(b.w * 0.58);
  return { tabs, list: { x: 0, y, w: lw, h }, detail: narrow ? null : { x: lw + 1, y, w: b.w - lw - 1, h } };
}
export function tableTop(s: WsState, r: Rect): number {
  const view = Math.max(1, r.h - 3);
  return Math.max(0, tableCursor(s) - view + 1);
}

// ---- footer
export interface Chip { x: number; w: number; binding: Binding; text: string }
export function footerChips(s: WsState): { badge: string; chips: Chip[] } {
  const badge = SCREEN_BADGE[footerKey(s)] ?? SCREEN_BADGE[s.screen] ?? '';
  const out: Chip[] = [];
  let x = 1 + displayWidth(badge) + 2 + 2;
  const all = footerBindings(s);
  // ? help always fits: when the row is short, the chips before it are dropped, not help (SCR-01..06).
  const help = all.find((b) => b.id === 'help');
  const helpText = help ? `${keyLabel(help.keys[0] as string)} ${help.label}` : '';
  const reserve = help ? displayWidth(helpText) + 3 : 0;
  for (const b of all) {
    if (b === help) continue;
    const text = `${keyLabel(b.keys[0] as string)} ${b.label}`;
    if (x + displayWidth(text) + reserve > s.cols - 1) break;
    out.push({ x, w: displayWidth(text), binding: b, text });
    x += displayWidth(text) + 3;
  }
  if (help && x + displayWidth(helpText) <= s.cols - 1) out.push({ x, w: displayWidth(helpText), binding: help, text: helpText });
  return { badge, chips: out };
}

// ---- overlays
export interface OverlayGeometry {
  rect: Rect;
  items: Array<{ y: number; index: number }>;
  fields: Array<{ y: number; h: number; index: number }>;
  buttons: Array<{ x: number; y: number; w: number; id: string }>;
  bodyY: number;
  bodyH: number;
}
export const FIELD_ROWS = (kind: string): number => (kind === 'text' || kind === 'path' || kind === 'secret' ? 2 : 1);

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
    geo.rect = center(96, helpLines(s).length + 4);
    geo.bodyY = geo.rect.y + 1;
    geo.bodyH = geo.rect.h - 3;
    return geo;
  }
  if (o.kind === 'palette') {
    const cmds = paletteCommands(s, o.text);
    geo.rect = center(88, Math.max(8, Math.min(cmds.length, 18) + 5));
    geo.bodyY = geo.rect.y + 3;
    geo.bodyH = geo.rect.h - 4;
    const top = Math.max(0, o.idx - geo.bodyH + 1);
    for (let i = 0; i < geo.bodyH && top + i < cmds.length; i += 1) geo.items.push({ y: geo.bodyY + i, index: top + i });
    return geo;
  }
  if (o.kind === 'confirm') {
    const body = confirmBody(o.lines);
    geo.rect = center(Math.max(44, Math.min(CONFIRM_MAX_W, Math.max(o.title.length, ...body.map((l) => displayWidth(l))) + 6)), body.length + 5);
    const by = geo.rect.y + geo.rect.h - 2;
    const yes = o.danger ? '[ y  Yes, do it ]' : '[ y  Confirm ]';
    const no = '[ n  Cancel ]';
    const bx = geo.rect.x + geo.rect.w - 2 - yes.length - 2 - no.length;
    geo.buttons.push({ x: bx, y: by, w: no.length, id: 'cancel' }, { x: bx + no.length + 2, y: by, w: yes.length, id: 'confirm' });
    return geo;
  }
  const f = o.form;
  let h = 2;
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
  | { kind: 'agent-item'; index: number }
  | { kind: 'pane-tab'; tab: AgentTab }
  | { kind: 'level'; level: Level }
  | { kind: 'pt-button'; id: string }
  | { kind: 'pane'; input: boolean }
  | { kind: 'list' }
  | { kind: 'center-row'; index: number }
  | { kind: 'needs'; index: number }
  | { kind: 'chat-row'; index: number }
  | { kind: 'chat-pane' }
  | { kind: 'step'; id: 'chat.brs' | 'chat.spec' | 'chat.tasks' }
  | { kind: 'table-tab'; tab: TableTab }
  | { kind: 'table-row'; index: number }
  | { kind: 'chip'; binding: Binding }
  | { kind: 'overlay-item'; index: number }
  | { kind: 'overlay-field'; index: number }
  | { kind: 'overlay-button'; id: string }
  | { kind: 'overlay-inside' }
  | { kind: 'overlay-outside' }
  | { kind: 'none' };

/** Spec rail step rows: three steps, two lines each, under the rail title. */
export const RAIL_STEPS = ['chat.brs', 'chat.spec', 'chat.tasks'] as const;
export const railStepY = (rail: Rect, i: number): number => rail.y + 2 + i * 3;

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
  if (y === s.rows - 1) {
    for (const c of footerChips(s).chips) if (x >= c.x && x < c.x + c.w) return { kind: 'chip', binding: c.binding };
    return { kind: 'none' };
  }
  if (s.screen === 'agents') {
    const g = agentsGeo(s);
    if (g.list && inRect(g.list, x, y)) {
      for (const r of listRows(s, g.list)) if (y >= r.y && y < r.y + r.h) return agentItems(s)[r.index]?.kind === 'sep' ? { kind: 'list' } : { kind: 'agent-item', index: r.index };
      return { kind: 'list' };
    }
    const p = g.pane;
    if (p && inRect(p.rect, x, y)) {
      if (y === p.tabsY) for (const t of p.tabs) if (x >= t.x && x < t.x + t.w) return { kind: 'pane-tab', tab: t.tab };
      if (y === p.ptY) {
        for (const l of p.levels) if (x >= l.x && x < l.x + l.w) return { kind: 'level', level: l.level };
        for (const b of p.buttons) if (x >= b.x && x < b.x + b.w) return { kind: 'pt-button', id: b.id };
      }
      return { kind: 'pane', input: y >= p.inputY - 1 };
    }
    return { kind: 'none' };
  }
  if (s.screen === 'center') {
    const g = centerGeo(s);
    if (inRect(g.tasks, x, y)) {
      const i = y - g.tasks.y - 2;
      const index = centerTop(s, g.tasks) + i;
      return i >= 0 && i < g.tasks.h - 3 && index < centerTasks(s).length ? { kind: 'center-row', index } : { kind: 'none' };
    }
    if (g.needs && inRect(g.needs, x, y)) {
      const i = y - g.needs.y - 1;
      return i >= 0 && i < needsYou(s).length ? { kind: 'needs', index: i } : { kind: 'none' };
    }
    return { kind: 'none' };
  }
  if (s.screen === 'chat') {
    const g = chatGeo(s);
    if (g.list && inRect(g.list, x, y)) {
      const index = y - g.list.y - 1;
      return index >= 0 && index < visibleChats(s).length ? { kind: 'chat-row', index } : { kind: 'list' };
    }
    if (g.rail && inRect(g.rail, x, y)) {
      for (const [i, id] of RAIL_STEPS.entries()) if (y >= railStepY(g.rail, i) && y < railStepY(g.rail, i) + 2) return { kind: 'step', id };
      return { kind: 'none' };
    }
    if (g.conv && inRect(g.conv, x, y)) return { kind: 'chat-pane' };
    return { kind: 'none' };
  }
  const g = tableGeo(s);
  if (y === g.list.y - 1) {
    for (const t of g.tabs) if (x >= t.x && x < t.x + t.w) return { kind: 'table-tab', tab: t.tab };
    return { kind: 'none' };
  }
  if (inRect(g.list, x, y)) {
    const i = y - g.list.y - 2;
    const index = tableTop(s, g.list) + i;
    return i >= 0 && i < g.list.h - 3 && index < tableRows(s).length ? { kind: 'table-row', index } : { kind: 'none' };
  }
  return { kind: 'none' };
}
