// Pure workspace painter: state → canvas, laid out as the approved prototype
// (docs/design/tui-prototype). Every rectangle comes from layout.ts, the same
// geometry hitTest reads.
import type { AgentRow, ChatLine, ListItem, WsState } from './store.ts';
import {
  LEVEL_NOTES, TAB_TITLES, agentCounts, agentCursor, agentItems, centerTasks, chatSession, counts, currentProject, levelFor, needsYou,
  paneAgent, scopedEvents, scopedTasks, sessionForTask, statusGlyph, statusLabel, tableCursor, tableRows, tableTab, taskRuns, visibleChats, isRunsExpanded,
} from './store.ts';
import type { WsPalette } from './theme.ts';
import { WS_TRUECOLOR, statusRole, wsPalette } from './theme.ts';
import type { Borders, Run, Style } from './canvas.ts';
import { ASCII, Canvas, HEAVY, ROUND } from './canvas.ts';
import type { PaneGeo, Rect } from './layout.ts';
import { KPI_IDS, RAIL_STEPS, TAB_TEXT, agentsGeo, confirmBody, centerGeo, centerTop, chatGeo, footerChips, listRows, overlayGeometry, railStepY, tableGeo, tableTop } from './layout.ts';
import { SCREEN_BADGE, activeScopes, helpLines, keyLabel, needsKeyTaskId, paletteCommands } from './keymap.ts';
import { parseAnsiLines } from './ansi.ts';
import { agentChat, bubble, prose, testSummary, turnHead } from './chat.ts';
import { COLUMNS } from './tables.ts';
import { bytes, gig } from './sysinfo.ts';
import { wrap } from './wrap.ts';
export { wrap };
import { displayWidth } from '../model.ts';

const QUIET_KINDS = new Set(['knowledge.synced', 'queue-reconciled']);

/** What an empty table offers instead of a bare 'Nothing here yet.' (SCR-11). */
const EMPTY_HINT: Partial<Record<string, string>> = {
  providers: 'No providers yet — a adds one (OmniRoute, Ollama, OpenAI-compatible…).',
  accounts: 'No accounts yet — a adds one.',
  agents: 'No agent CLIs registered yet — a adds one.',
  models: 'No models yet — u refreshes the model catalogue.',
  vault: 'No keys yet — a adds a provider key.',
};

export function age(now: number, at: number | null | undefined): string {
  if (at === undefined || at === null || at <= 0) return '';
  const s = Math.max(0, Math.floor((now - at) / 1000));
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  return `${Math.floor(s / 86400)}d`;
}
export function elapsed(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m ${s % 60}s`;
  return `${Math.floor(s / 3600)}h ${Math.floor(s / 60) % 60}m`;
}
const STATE_WORD: Record<string, string> = { working: 'working', waiting: 'waiting', review: 'review', done: 'done', idle: 'idle', failed: 'failed' };

interface Ctx { c: Canvas; p: WsPalette; s: WsState; now: number; noColor: boolean; b: Borders }

/** Fit text to `w` cells (ellipsis when cut), padded with spaces. */
export function pad(text: string, w: number): string {
  if (w <= 0) return '';
  const chars = [...text];
  let used = 0;
  for (let i = 0; i < chars.length; i += 1) {
    const cw = displayWidth(chars[i]!);
    if (used + cw > w) {
      let keep = i;
      while (keep > 0 && used + 1 > w) { keep -= 1; used -= displayWidth(chars[keep]!); }
      return `${chars.slice(0, keep).join('')}…${' '.repeat(Math.max(0, w - used - 1))}`;
    }
    used += cw;
  }
  return text + ' '.repeat(w - used);
}
const runsW = (runs: Run[]): number => runs.reduce((n, r) => n + displayWidth(r.text), 0);
function put(ctx: Ctx, x: number, y: number, runs: Run[], end: number, base: Style = {}): number {
  let cx = x;
  for (const r of runs) {
    if (cx >= end) break;
    cx += ctx.c.text(cx, y, r.text, { ...base, ...stripUndef(r) }, end - cx);
  }
  return cx;
}
const stripUndef = (r: Run): Style => {
  const out: Style = {};
  if (r.fg !== undefined) out.fg = r.fg;
  if (r.bg !== undefined) out.bg = r.bg;
  if (r.bold !== undefined) out.bold = r.bold;
  if (r.italic !== undefined) out.italic = r.italic;
  if (r.underline !== undefined) out.underline = r.underline;
  if (r.inverse !== undefined) out.inverse = r.inverse;
  return out;
};

/** A rounded panel with a legend title over its top border. */
function panel(ctx: Ctx, r: Rect, title: Run[], focused = false): void {
  if (r.w < 4 || r.h < 2) return;
  ctx.c.box(r.x, r.y, r.w, r.h, ctx.noColor && focused && !ctx.s.ascii ? HEAVY : ctx.b, { fg: focused ? ctx.p.accent : ctx.p.border });
  if (title.length > 0) put(ctx, r.x + 2, r.y, [{ text: ' ' }, ...title, { text: ' ' }], r.x + r.w - 2);
}
function rule(ctx: Ctx, x: number, y: number, w: number): void {
  for (let i = 0; i < w; i += 1) ctx.c.set(x + i, y, ctx.s.ascii ? '-' : '─', { fg: ctx.p.sep });
}
function select(ctx: Ctx, x: number, y: number, w: number, strong = true): void {
  if (ctx.noColor) ctx.c.paint(x, y, w, strong ? { inverse: true } : { underline: true });
  else ctx.c.paint(x, y, w, { bg: ctx.p.selBgDim });
}

// ---- top bar
const GRADIENT = ['#80B2FF', '#22D3EE', '#14B8A6'];
function mix(a: string, b: string, t: number): string {
  const n = (h: string, i: number): number => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16);
  return `#${[0, 1, 2].map((i) => Math.round(n(a, i) + (n(b, i) - n(a, i)) * t).toString(16).padStart(2, '0')).join('')}`.toUpperCase();
}
export function wordmarkColors(ctx: { s: WsState; p: WsPalette }): Array<string | undefined> {
  const true24 = ctx.s.depth === 'truecolor' && ctx.s.theme === 'dark';
  return [...'DEVWEFT'].map((_, i) => {
    if (!true24) return ctx.p.accent;
    const t = i / 6;
    return t <= 0.55 ? mix(GRADIENT[0]!, GRADIENT[1]!, t / 0.55) : mix(GRADIENT[1]!, GRADIENT[2]!, (t - 0.55) / 0.45);
  });
}
function wordmark(ctx: Ctx, x: number): number {
  const cols = wordmarkColors(ctx);
  [...'DEVWEFT'].forEach((ch, i) => ctx.c.text(x + i * 2, 0, ch, { fg: cols[i], bold: true }));
  return x + 13;
}
const projectOf = (s: WsState) => (s.projects ?? []).find((p) => p.id === currentProject(s)) ?? null;
function routeLabel(s: WsState): { text: string; free: boolean } {
  if (s.config === null) return { text: '', free: false };
  // GET /v1/config lists set values only; the schema default is free-only.
  const policy = typeof s.config.spendPolicy === 'string' ? s.config.spendPolicy : 'free-only';
  return policy === 'free-only' ? { text: 'free route', free: true } : { text: `${policy} route`, free: false };
}
/** Right-aligned parts; when they do not fit, the lowest priority (last number) goes first. */
function rightGroup(ctx: Ctx, parts: Array<[string, string | undefined, number?]>, minX: number): void {
  const { c, s } = ctx;
  const width = (ps: typeof parts): number => ps.reduce((n, [t]) => n + displayWidth(t) + 2, 0) - 2;
  const list = [...parts];
  while (list.length > 1 && s.cols - 1 - width(list) < minX) {
    let drop = 0;
    list.forEach((p, i) => { if ((p[2] ?? 5) <= (list[drop]![2] ?? 5)) drop = i; });
    list.splice(drop, 1);
  }
  let x = s.cols - 1 - width(list);
  if (x < minX) return;
  for (const [t, fg] of list) x += c.text(x, 0, t, { fg }) + 2;
}
function topBar(ctx: Ctx): void {
  const { c, p, s } = ctx;
  let x = wordmark(ctx, 1) + 3;
  const proj = projectOf(s);
  const conn: [string, string | undefined] = s.connection === 'connected' ? ['● live', p.done] : s.connection === 'connecting' ? ['○ connecting', p.waiting] : ['✖ offline', p.failed];
  const route = routeLabel(s);
  if (s.screen === 'agents') {
    if (s.version) x += c.text(x, 0, `v${s.version.replace(/^v/, '')}`, { fg: p.muted }) + 3;
    if (proj) {
      x += c.text(x, 0, proj.id, { fg: p.dim }, 30) + 1;
      if (proj.branch) x += c.text(x, 0, s.ascii ? `@ ${proj.branch}` : `⎇ ${proj.branch}`, { fg: p.dim }, 24);
    }
    const n = agentCounts(s);
    const sys = s.sys;
    rightGroup(ctx, [
      [`${n.total} agents`, p.dim, 6], [`◐ ${n.working} working`, p.running, 8], ...(n.waiting > 0 ? [[`! ${n.waiting} waiting`, p.waiting, 8] as [string, string, number]] : []),
      [`◆ ${n.review} review`, p.review, 7], [`● ${n.done} done`, p.done, 3], [`○ ${n.idle} idle`, p.dim, 2],
      ...(s.connection === 'connected' ? [] : [[conn[0], conn[1], 9] as [string, string | undefined, number]]),
      ['·', p.muted, 1], ...(route.text ? [[route.text, route.free ? p.done : p.waiting, 4] as [string, string | undefined, number]] : []),
      [`cpu ${sys?.cpu ?? '—'}%`, p.muted, 3], [`ram ${sys?.mem ?? '—'}%`, p.muted, 3], [s.clock, p.muted, 9],
    ], x + 2);
    return;
  }
  const title = s.screen === 'center' ? 'Command Center' : s.screen === 'chat' ? 'Chat & spec' : s.screen === 'conn' ? 'Connections' : 'Settings';
  x += c.text(x, 0, '›', { fg: p.muted }) + 2;
  if (proj) x += c.text(x, 0, proj.id, { fg: p.dim }, 30) + 2;
  x += c.text(x, 0, '›', { fg: p.muted }) + 2;
  x += c.text(x, 0, title, { fg: p.text, bold: true });
  const providers = (s.tables.providers?.rows ?? []).filter((r) => r.raw.enabled !== false).map((r) => r.cells[0] ?? '').slice(0, 3);
  const policy = s.config === null ? '' : typeof s.config.spendPolicy === 'string' ? s.config.spendPolicy : 'free-only';
  const summary = [policy, providers.join(' + ')].filter(Boolean).join(' · ');
  rightGroup(ctx, [[conn[0], conn[1], 9], ...(summary ? [[summary, p.muted, 4] as [string, string | undefined, number]] : []), [s.clock, p.muted, 8]], x + 2);
}

// ---- footer, toast
function footer(ctx: Ctx): void {
  const { c, p, s } = ctx;
  const y = s.rows - 1;
  const { badge, chips } = footerChips(s);
  const focused = s.screen === 'agents' && s.agentFocus === 'pane';
  const st: Style = ctx.noColor ? { inverse: true, bold: true } : { bg: focused ? p.selBg : p.selBgDim, fg: focused ? p.selFg : p.text, bold: true };
  c.text(1, y, ` ${badge} `, st);
  for (const chip of chips) {
    const k = keyLabel(chip.binding.keys[0] as string);
    c.text(chip.x, y, k, { fg: p.accent, bold: true });
    c.text(chip.x + displayWidth(k) + 1, y, chip.binding.label, { fg: p.text });
  }
}
function toast(ctx: Ctx): void {
  const { c, p, s, now } = ctx;
  if (s.toast === null || s.toast.until < now) return;
  const glyph = s.toast.tone === 'ok' ? '✔' : s.toast.tone === 'err' ? '✖' : 'ℹ';
  const fg = s.toast.tone === 'ok' ? p.done : s.toast.tone === 'err' ? p.failed : p.accent;
  const all = wrap(`${glyph} ${s.toast.text}`, Math.min(90, s.cols - 6));
  // Up to five lines; a longer message says it was cut rather than ending mid-thought.
  const lines = all.length > 5 ? [...all.slice(0, 4), `${(all[4] ?? '').slice(0, Math.min(90, s.cols - 6) - 1)}…`] : all;
  const w = Math.max(...lines.map((l) => displayWidth(l))) + 2;
  const x = s.cols - w - 2;
  lines.forEach((l, i) => {
    const y = s.rows - 1 - lines.length + i;
    c.fill(x, y, w, 1, { bg: p.surface });
    c.text(x + 1, y, l, { fg, bg: p.surface, bold: true }, w - 1);
  });
}

// ---- F1 Agents
const stateFg = (p: WsPalette, state: string): string | undefined => p[statusRole(state)];

function agentItem(ctx: Ctx, it: ListItem, x: number, y: number, w: number, cursor: boolean, paneKey: string | null): void {
  const { c, p, s, now } = ctx;
  const end = x + w;
  if (it.kind === 'sep') { rule(ctx, x, y, w); return; }
  if (it.kind === 'project') {
    const n = { working: 0, review: 0, idle: 0, done: 0 } as Record<string, number>;
    for (const a of it.agents) n[a.state === 'waiting' || a.state === 'failed' ? 'working' : a.state] = (n[a.state] ?? 0) + 1;
    const sum: Run[] = it.agents.length === 0 ? [{ text: 'no agents', fg: p.muted }] : [
      ...(n.working ? [{ text: `◐${n.working} `, fg: p.running }] : []), ...(n.review ? [{ text: `◆${n.review} `, fg: p.review }] : []),
      ...(n.done ? [{ text: `●${n.done} `, fg: p.done }] : []), ...(n.idle ? [{ text: `○${n.idle} idle`, fg: p.muted }] : []),
    ];
    put(ctx, x + 1, y, [{ text: it.open ? (s.ascii ? 'v ' : '⌄ ') : (s.ascii ? '> ' : '› '), fg: p.accent }, { text: it.projectId, fg: p.dim, bold: true }, { text: ' ' }, ...sum], end);
    if (cursor) select(ctx, x, y, w);
    return;
  }
  const a = it.row;
  const fg = stateFg(p, a.state);
  const lines = 1 + (a.prompt ? 1 : 0) + 1;
  if (cursor && !ctx.noColor) for (let i = 0; i < lines; i += 1) c.fill(x, y + i, w, 1, { bg: p.selBgDim });
  const bg: Style = cursor && !ctx.noColor ? { bg: p.selBgDim } : {};
  if (cursor) for (let i = 0; i < lines; i += 1) c.text(x, y + i, s.ascii ? '|' : '▎', { fg, ...bg });
  let cx = x + 2;
  cx = put(ctx, cx, y, [{ text: `${statusGlyph(a.state, s.ascii)} `, fg }, { text: a.name, fg: a.state === 'idle' ? p.dim : p.text, bold: true }], end - 12, bg);
  if (a.key === paneKey) cx = put(ctx, cx + 1, y, [{ text: ' FOCUS ', fg: p.selFg, bg: p.selBg, bold: true }], end, bg);
  const ago = age(now, a.since);
  put(ctx, cx + 1, y, [{ text: STATE_WORD[a.state] ?? a.state, fg }, { text: ` · ${a.cli}${ago ? ` · ${ago}` : ''}`, fg: p.muted }], end, bg);
  let ly = y + 1;
  if (a.prompt) { put(ctx, x + 2, ly, [{ text: s.ascii ? '> ' : '❯ ', fg: p.accent }, { text: a.prompt.split('\n')[0] ?? '', fg: p.dim }], end, bg); ly += 1; }
  put(ctx, x + 2, ly, [{ text: s.ascii ? '- ' : '↳ ', fg: p.muted }, a.output ? { text: a.output, fg: p.muted } : { text: 'no output yet', fg: p.faint, italic: true }], end, bg);
}

function agentList(ctx: Ctx, r: Rect): void {
  const { c, p, s } = ctx;
  const proj = currentProject(s);
  const n = agentCounts(s);
  const counts: Run[] = [
    ...(n.working ? [{ text: ` ◐${n.working}`, fg: p.running }] : []), ...(n.waiting ? [{ text: ` !${n.waiting}`, fg: p.waiting }] : []),
    ...(n.review ? [{ text: ` ◆${n.review}`, fg: p.review }] : []), ...(n.done ? [{ text: ` ●${n.done}`, fg: p.done }] : []),
  ];
  panel(ctx, r, [{ text: proj ?? 'agents', fg: p.accent, bold: true }, ...counts], s.agentFocus === 'list');
  const items = agentItems(s);
  const cur = agentCursor(s);
  const pane = paneAgent(s)?.key ?? null;
  if (items.length === 0 || (items[0]?.kind !== 'agent' && s.projects !== null)) {
    const msg = s.projects === null ? 'loading…' : s.projects.length === 0 ? 'No projects yet — P new project, o open repo' : s.filter ? `no agent matches /${s.filter}` : 'No agents in this project — n new task, N new agent';
    wrap(msg, r.w - 4).slice(0, 2).forEach((l, i) => c.text(r.x + 2, r.y + 1 + i, l, { fg: p.muted }));
    if (items.length === 0) return;
  }
  for (const row of listRows(s, r)) agentItem(ctx, items[row.index]!, r.x + 1, row.y, r.w - 2, row.index === cur, pane);
  if (s.filtering || s.filter) c.text(r.x + 2, r.y + r.h - 1, ` /${s.filter}${s.filtering ? '▏' : ''} `, { fg: p.accent });
}

function gauge(ctx: Ctx, x: number, y: number, w: number, label: string, pct: number | null, value: string, extra: string): void {
  const { c, p } = ctx;
  c.text(x, y, label, { fg: p.muted });
  const valW = 14;
  const bw = Math.max(4, w - 5 - valW - 1);
  const fill = pct === null ? 0 : Math.round((Math.max(0, Math.min(100, pct)) / 100) * bw);
  const fg = pct === null ? p.muted : pct >= 85 ? p.failed : pct >= 50 ? p.waiting : p.done;
  for (let i = 0; i < bw; i += 1) c.set(x + 5 + i, y, ctx.s.ascii ? (i < fill ? '#' : '.') : '━', { fg: i < fill ? fg : p.selBgDim });
  const vx = x + 5 + bw + 1;
  const used = c.text(vx, y, value, { fg: p.text });
  if (extra) c.text(vx + used + 1, y, extra, { fg: p.muted }, x + w - vx - used - 1);
}
function computer(ctx: Ctx, r: Rect): void {
  const { c, p, s } = ctx;
  panel(ctx, r, [{ text: 'computer', fg: p.muted }]);
  const x = r.x + 2;
  const w = r.w - 4;
  const sys = s.sys;
  const pct = (n: number | null | undefined): string => (n === null || n === undefined ? '—' : `${n}%`);
  gauge(ctx, x, r.y + 1, w, 'cpu', sys?.cpu ?? null, pct(sys?.cpu), '');
  gauge(ctx, x, r.y + 2, w, 'mem', sys?.mem ?? null, pct(sys?.mem), sys && sys.memTotal ? `${gig(sys.memUsed)}/${gig(sys.memTotal)}G` : '');
  // Swap row only when the panel has room and the machine has swap; high
  // pressure says new workers wait (running work continues).
  const swapRow = r.h >= 7 && sys?.swap != null;
  if (swapRow) {
    const sizes = sys.swapUsedMb != null && sys.swapTotalMb != null ? `${Math.round(sys.swapUsedMb / 1024)}/${Math.round(sys.swapTotalMb / 1024)}G` : '';
    const note = sys.pressure === 'high' ? 'jobs wait' : sys.pressure === 'elevated' ? 'elevated' : sizes;
    gauge(ctx, x, r.y + 3, w, 'swap', sys.swap ?? null, pct(sys.swap), note);
  }
  const o = swapRow ? 1 : 0;
  gauge(ctx, x, r.y + 3 + o, w, 'disk', sys?.disk ?? null, pct(sys?.disk), sys?.diskFree ? `${gig(sys.diskFree)}G free` : '');
  c.text(x, r.y + 4 + o, 'net', { fg: p.muted });
  c.text(x + 5, r.y + 4 + o, `${s.ascii ? 'v' : '↓'} ${bytes(sys?.rx ?? null, '/s')}  ${s.ascii ? '^' : '↑'} ${bytes(sys?.tx ?? null, '/s')}`, { fg: p.dim }, w - 5);
}

function shortDir(s: WsState, a: AgentRow): string {
  const dir = a.session?.worktree ?? a.session?.cwd ?? '';
  const root = (s.projects ?? []).find((p) => p.id === a.projectId)?.path ?? '';
  if (dir === '') return '';
  if (root && dir === root) return '.';
  if (root && dir.startsWith(`${root}/`)) return `./${dir.slice(root.length + 1)}`;
  const parent = root.replace(/\/[^/]+$/, '');
  return parent && dir.startsWith(`${parent}/`) ? `../${dir.slice(parent.length + 1)}` : dir;
}

/** Chat lines of the pane agent: the task conversation, or what was sent plus the screen tail. */
function paneChat(s: WsState, a: AgentRow): ChatLine[] | null {
  if (a.task !== null) {
    const d = s.detail[`chat|${a.task.id}`];
    if (d?.status !== 'ready') return null;
    // The task's brief opens the conversation, as the prototype's first bubble (SCR-04).
    const brief = a.task.objective ? [{ who: 'you', tone: 'you' as const, text: `${a.task.title ?? a.task.id}\n${a.task.objective}` }] : [];
    return (d.lines ?? []).length === 0 ? [] : [...brief, ...(d.lines ?? [])];
  }
  const lines: ChatLine[] = [];
  const sent = s.sent[a.key];
  if (sent) lines.push({ who: 'you', tone: 'you', text: sent });
  const raw = a.session ? s.detail[`raw|${a.session.id}`]?.text : undefined;
  if (raw !== undefined) {
    const tail = parseAnsiLines(raw).map((runs) => runs.map((x) => x.text).join('').trimEnd()).filter((l) => l.trim() !== '').slice(-12);
    if (tail.length > 0) lines.push({ who: 'agent', tone: 'agent', text: tail.join('\n') });
  }
  return lines;
}

function paneContent(ctx: Ctx, g: PaneGeo, a: AgentRow): void {
  const { c, p, s } = ctx;
  const x = g.rect.x + 2;
  const w = g.rect.w - 4;
  const top = g.contentY;
  const h = g.contentH;
  const msg = (t: string, fg = p.muted): void => { wrap(t, w).slice(0, h).forEach((l, i) => c.text(x, top + i, l, { fg })); };
  let lines: Run[][] = [];
  let tail = true;
  if (s.agentTab === 'chat') {
    const chat = paneChat(s, a);
    if (chat === null) {
      const d = a.task ? s.detail[`chat|${a.task.id}`] : undefined;
      msg(d?.status === 'error' ? d.message ?? 'conversation unavailable' : 'loading conversation…', d?.status === 'error' ? p.failed : p.muted);
      return;
    }
    lines = agentChat(p, chat, w, { cli: a.cli, streaming: a.state === 'working', ascii: s.ascii });
    const note = a.task ? s.detail[`chat|${a.task.id}`]?.note : undefined;
    if (chat.length === 0) lines.push([{ text: a.task ? `No conversation yet for ${a.task.id}.` : 'Type a message below; the agent answers in its terminal (ctrl+t).', fg: p.muted }]);
    else if (note && a.session === null) lines.push([], [{ text: note, fg: p.faint }]);
  } else if (s.agentTab === 'raw') {
    if (a.session === null) { msg(s.sessionsNote ?? `${a.name} has no terminal session — N starts an interactive agent.`); return; }
    const d = s.detail[`raw|${a.session.id}`];
    if (!d || d.status === 'loading') { msg('loading screen…'); return; }
    if (d.status === 'error') { msg(d.message ?? 'screen unavailable', p.failed); return; }
    lines = parseAnsiLines(d.text ?? '').map((runs) => (ctx.noColor ? runs.map((r) => ({ text: r.text })) : runs.map((r) => ({ text: r.text, fg: r.fg, bg: r.bg, bold: r.bold }))));
    while (lines.length > 0 && runsW(lines[lines.length - 1]!) === 0) lines.pop();
  } else if (s.agentTab === 'diff') {
    tail = false;
    if (a.task === null) { msg('This agent has no task: nothing to diff.'); return; }
    const d = s.detail[`diff|${a.task.id}`];
    if (!d || d.status === 'loading') { msg('loading diff…'); return; }
    if (d.status === 'error') { msg(d.message ?? 'diff unavailable', p.failed); return; }
    const files = d.files ?? [];
    if (files.length === 0) { msg(`No diff recorded for ${a.task.id}.`); return; }
    lines.push([{ text: `${files.length} file(s) changed  `, fg: p.dim }, { text: `+${files.reduce((n, f) => n + f.added, 0)} `, fg: p.diffAdd }, { text: `−${files.reduce((n, f) => n + f.removed, 0)}`, fg: p.diffDel }]);
    for (const f of files) {
      lines.push([], [{ text: `${s.ascii ? '>' : '▸'} ${f.path} `, fg: p.text, bold: true }, { text: `+${f.added} `, fg: p.diffAdd }, { text: `−${f.removed}`, fg: p.diffDel }]);
      for (const l of f.lines) {
        if (l.kind === 'meta') continue;
        if (l.kind === 'hunk') { lines.push([{ text: l.text, fg: p.hunk, bold: true }]); continue; }
        const tint = l.kind === 'add' ? p.diffAdd : l.kind === 'del' ? p.diffDel : p.dim;
        lines.push([{ text: `${String(l.newNo ?? l.oldNo ?? '').padStart(4)} `, fg: p.faint }, { text: l.kind === 'add' ? '+ ' : l.kind === 'del' ? '- ' : '  ', fg: tint, bold: true }, { text: l.text, fg: tint }]);
      }
    }
  } else {
    tail = false;
    const kv = (k: string, v: string | number | null | undefined, fg?: string): Run[][] => wrap(v === null || v === undefined || v === '' ? '—' : String(v), Math.max(10, w - 14)).map((t, i) => [{ text: (i === 0 ? k : '').padEnd(13), fg: p.muted }, { text: ` ${t}`, fg: fg ?? p.text }]);
    const t = a.task;
    const x2 = a.session;
    lines = [
      ...kv('agent', a.name), ...kv('state', STATE_WORD[a.state], stateFg(p, a.state)), ...kv('cli', a.cli), ...kv('model', a.model), ...kv('project', a.projectId),
      ...(t ? [...kv('task', t.id), ...kv('title', t.title), ...kv('status', statusLabel(t.status), p[statusRole(t.status)]), ...kv('branch', t.branch), ...kv('attempt', t.attempt), ...kv('objective', t.objective), ...kv('acceptance', t.acceptance)] : []),
      ...(x2 ? [...kv('session', `${x2.name} (${x2.id})`), ...kv('status', `${x2.status}${x2.exitCode !== null ? ` · exit ${x2.exitCode}` : ''}`), ...kv('cwd', x2.cwd), ...kv('worktree', x2.worktree), ...kv('sandbox', 'unsandboxed (L0) — host level', p.waiting)] : []),
      ...checksRunsLines(s, p, w, a.task?.id ?? null),
    ];
  }
  const maxTop = Math.max(0, lines.length - h);
  const scroll = Math.min(s.paneScroll, maxTop);
  const start = tail ? maxTop - scroll : Math.min(s.paneScroll, maxTop);
  for (let i = 0; i < h && start + i < lines.length; i += 1) put(ctx, x, top + i, lines[start + i]!, x + w);
  if (lines.length > h) {
    const t = ` ${start + 1}-${Math.min(lines.length, start + h)}/${lines.length} `;
    c.text(g.rect.x + g.rect.w - 2 - t.length, (g.ptY ?? g.inputY) - 1, t, { fg: p.faint });
  }
}

/** Check outcome in words, the same wording as the web UI. */
function checkWord(c: { outcome: string; exitCode: number | null }): string {
  if (c.outcome === 'passed') return 'passed';
  if (c.outcome === 'timed-out') return 'timed out';
  if (c.outcome === 'not-started') return 'did not start';
  return `exit ${c.exitCode ?? '?'}`;
}

/** Automatic checks for the info tab: one summary line; ctrl-e expands it to the full run record. */
function checksRunsLines(s: WsState, p: WsPalette, w: number, taskId: string | null): Run[][] {
  if (taskId === null) return [];
  const runs = taskRuns(s, taskId);
  const last = runs[runs.length - 1];
  const label = { text: 'checks'.padEnd(13), fg: p.muted };
  if (last === undefined) return [[label, { text: ' none ran', fg: p.muted }]];
  const firstBad = last.results.find((c) => c.outcome !== 'passed');
  const summary = last.passed
    ? ` passed · ${runs.length} run(s)`
    : ` failed ${last.failures}x · ${firstBad ? `${firstBad.name}: ${checkWord(firstBad)}` : 'no check ran'}`;
  const expanded = isRunsExpanded(s, taskId);
  const out: Run[][] = [[label, { text: summary, fg: last.passed ? p.done : p.failed }, { text: expanded ? '  (ctrl-e hide)' : '  (ctrl-e details)', fg: p.faint }]];
  if (!expanded) return out;
  runs.forEach((_, i) => {
    const n = runs.length - i;
    const r = runs[n - 1]!;
    out.push([], [{ text: `Run ${n} · ${r.passed ? 'passed' : 'failed'} · ${r.level ?? 'no sandbox'}`, fg: r.passed ? p.done : p.failed, bold: true }]);
    for (const c of r.results) {
      out.push([{ text: `  ${c.name}  `, fg: p.text }, { text: checkWord(c), fg: c.outcome === 'passed' ? p.done : p.failed }, { text: `  ${(c.ms / 1000).toFixed(1)}s`, fg: p.muted }]);
      if (c.outcome !== 'passed' && c.tail.trim() !== '') {
        // Tails are the redacted end of the output; show its last 15 lines, cut to the pane width.
        for (const line of c.tail.replace(/\r/g, '').split('\n').filter((l) => l.trim() !== '').slice(-15)) out.push([{ text: `    ${line}`.slice(0, Math.max(8, w)), fg: p.dim }]);
      }
    }
    const rv = r.review;
    if (rv) {
      out.push([{ text: `  AI review ${rv.status === 'done' ? `(advice only) ${rv.model ?? ''}` : `${rv.status}: ${rv.reason ?? ''}`}`.slice(0, Math.max(8, w)), fg: p.muted }]);
      if (rv.status === 'done') for (const line of (rv.text ?? '').split('\n').filter((l) => l.trim() !== '').slice(0, 15)) out.push([{ text: `    ${line}`.slice(0, Math.max(8, w)), fg: p.dim }]);
    }
  });
  return out;
}

function ponytailBar(ctx: Ctx, g: PaneGeo, projectId: string | null): void {
  const { c, p, s } = ctx;
  if (g.ptY === null) return;
  const y = g.ptY;
  const { level, local } = levelFor(s, projectId);
  if (!ctx.noColor) c.fill(g.rect.x + 1, y, g.rect.w - 2, 1, { bg: p.bar });
  const bg: Style = ctx.noColor ? {} : { bg: p.bar };
  c.text(g.rect.x + 2, y, s.ascii ? '* Ponytail' : '◆ Ponytail', { fg: p.teal, bold: true, ...bg });
  for (const l of g.levels) {
    if (l.level === level) {
      c.text(l.x, y, '[ ', { fg: p.teal, bold: true, ...(ctx.noColor ? {} : { bg: p.selBgDim }) });
      c.text(l.x + 2, y, l.level, { fg: p.text, bold: true, ...(ctx.noColor ? { inverse: true } : { bg: p.selBgDim }) });
      c.text(l.x + 2 + l.level.length, y, ' ]', { fg: p.teal, bold: true, ...(ctx.noColor ? {} : { bg: p.selBgDim }) });
    } else c.text(l.x, y, l.level, { fg: p.muted, ...bg });
  }
  if (g.noteW > 4) {
    // "(local)" must stay visible: the level is not saved on the controller.
    const tag = local ? ' (local)' : '';
    const used = c.text(g.noteX, y, LEVEL_NOTES[level], { fg: p.muted, ...bg }, Math.max(0, g.noteW - tag.length));
    if (tag) c.text(g.noteX + used, y, tag, { fg: p.waiting, ...bg }, g.noteW - used);
  }
  if (g.cycleX !== null) { c.text(g.cycleX, y, 'ctrl+p', { fg: p.accent, bold: true, ...bg }); c.text(g.cycleX + 7, y, 'cycle', { fg: p.muted, ...bg }); }
  if (g.buttons.length > 0) c.text(g.buttons[0]!.x - 2, y, s.ascii ? '|' : '│', { fg: p.border, ...bg });
  for (const b of g.buttons) c.text(b.x, y, ` ${b.id.slice(3)} `, { fg: p.dim, ...(ctx.noColor ? { underline: true } : { bg: p.selBgDim }) });
}

function stats(ctx: Ctx, g: PaneGeo, a: AgentRow): void {
  const { c, p, s, now } = ctx;
  if (g.statsY === null) return;
  const x0 = g.rect.x + 2;
  const colW = Math.floor((g.rect.w - 4) / 5);
  const chat = paneChat(s, a) ?? [];
  const ran = [...chat].reverse().find((l) => l.tone === 'tool' && testSummary(l.result) !== '');
  const tests = ran ? testSummary(ran.result) : '';
  const tokens = s.dash?.tokens[a.projectId];
  const used = (s.dash?.providers ?? []).map((x) => x.quotaUsedPct).filter((x): x is number => x !== null);
  const free = (s.config !== null && (s.config.spendPolicy ?? 'free-only') === 'free-only') || /free/i.test(a.model ?? '') || a.cli === 'opencode';
  const cols: Array<[string, Run[]]> = [
    ['task', a.task ? [{ text: `#${a.task.id} `, fg: p.text, bold: true }, { text: statusLabel(a.task.status), fg: p[statusRole(a.task.status)], bold: true }] : [{ text: '—', fg: p.muted }]],
    ['tokens', [{ text: tokens ? (tokens >= 1000 ? `${(tokens / 1000).toFixed(1)}k` : String(tokens)) : '—', fg: tokens ? p.text : p.muted, bold: true }]],
    ['agent time', [{ text: a.since && (a.state === 'working' || a.state === 'waiting') ? elapsed(now - a.since) : a.since ? age(now, a.since) : '—', fg: p.text, bold: true }]],
    ['tests', [{ text: tests || '—', fg: tests ? (/failed/.test(tests) ? p.failed : p.done) : p.muted, bold: true }]],
    ['cost', free ? [{ text: 'free', fg: p.done, bold: true }, ...(used.length > 0 ? [{ text: ` · quota ${100 - Math.max(...used)}%`, fg: p.muted }] : [])] : [{ text: '—', fg: p.muted }]],
  ];
  cols.forEach(([label, val], i) => {
    const x = x0 + i * colW;
    c.text(x, g.statsY!, label, { fg: p.muted }, colW - 1);
    put(ctx, x, g.statsY! + 1, val, x + colW - 1);
  });
}

function inputRow(ctx: Ctx, rect: Rect, y: number, h: number, text: string, name: string, focused: boolean, hint: string): void {
  const { c, p, s } = ctx;
  const x = rect.x + 2;
  const end = rect.x + rect.w - 2;
  const right = hint;
  const rw = displayWidth(right);
  c.text(x, y, s.ascii ? '>' : '❯', { fg: p.accent, bold: true });
  if (text === '') {
    const ph = `Message ${name}…  `;
    let cx = x + 2;
    if (focused) cx += c.text(cx, y, '▏', { fg: p.accent });
    cx += c.text(cx, y, ph, { fg: p.muted }, end - rw - 2 - cx);
    c.text(cx, y, '(Enter send · Shift+Enter new line)', { fg: p.faint }, end - rw - 2 - cx);
  } else {
    const lines = text.split('\n').slice(-h);
    lines.forEach((l, i) => {
      const room = end - rw - 2 - (x + 2);
      const vis = displayWidth(l) > room - 1 ? `…${l.slice(-(room - 2))}` : l;
      const used = c.text(x + 2, y + i, vis, { fg: p.text }, room);
      if (i === lines.length - 1 && focused) c.text(x + 2 + used, y + i, '▏', { fg: p.accent, bold: true });
    });
  }
  c.text(end - rw, y, right, { fg: p.muted });
}

function pane(ctx: Ctx, g: PaneGeo): void {
  const { c, p, s, now } = ctx;
  const a = paneAgent(s);
  const r = g.rect;
  if (a === null) {
    panel(ctx, r, [{ text: 'no agent', fg: p.muted }], s.agentFocus === 'pane');
    const lines = (s.projects ?? []).length === 0
      ? ['Welcome to DevWeft.', '', 'P creates a project (a folder with a git repo); o registers an existing repository.', 'Then n creates a task for a free agent, or N starts an interactive agent CLI.']
      : ['No agent is working in this project.', '', 'n new task — an agent picks it up on the free route.', 'N new agent — an interactive CLI session (claude, codex, opencode, …).', 'F2 Command Center · F3 Chat & spec (BRS → OpenSpec → tasks) · ? help'];
    lines.forEach((l, i) => { if (r.y + 2 + i < g.contentY + g.contentH) c.text(r.x + 3, r.y + 2 + i, l, { fg: i === 0 ? p.text : p.muted, bold: i === 0 }, r.w - 6); });
    // The Ponytail level is per project, so its bar stays even with no agent (on by default).
    if (g.ptY !== null && currentProject(s) !== null) { rule(ctx, r.x + 1, g.ptY - 1, r.w - 2); ponytailBar(ctx, g, currentProject(s)); }
    return;
  }
  const badge = `${a.cli}${a.model ? ` · ${a.model}` : ''}`;
  panel(ctx, r, [
    { text: a.name, fg: p.text, bold: true }, { text: '  ' }, { text: ` ${badge} `, fg: p.ready, ...(ctx.noColor ? {} : { bg: p.selBgDim }) },
    ...(a.task ? [{ text: '  ' }, { text: `task #${a.task.id}`, fg: p.muted }] : []),
  ], s.agentFocus === 'pane');
  // branch · dir   …   state · age
  const branch = a.session?.branch ?? a.task?.branch ?? null;
  const dir = shortDir(s, a);
  let x = r.x + 2;
  if (branch) { x += c.text(x, g.infoY, 'branch ', { fg: p.muted }); x += c.text(x, g.infoY, branch, { fg: p.dim }, 40) + 3; }
  if (dir) { x += c.text(x, g.infoY, 'dir ', { fg: p.muted }); x += c.text(x, g.infoY, dir, { fg: p.dim }, Math.max(8, r.w - (x - r.x) - 24)); }
  const st = `${statusGlyph(a.state, s.ascii)} ${STATE_WORD[a.state]}${a.since ? ` · ${age(now, a.since)}` : ''}`;
  c.text(r.x + r.w - 2 - displayWidth(st), g.infoY, st, { fg: stateFg(p, a.state) });
  // tabs
  for (const t of g.tabs) {
    const [name, key] = TAB_TEXT[t.tab];
    const on = t.tab === s.agentTab;
    c.text(t.x, g.tabsY, name, on ? { fg: p.text, bold: true, underline: true } : { fg: p.muted });
    if (key) c.text(t.x + displayWidth(name) + 1, g.tabsY, key, { fg: p.accent, bold: true });
  }
  const tail: Run[] = s.agentFocus === 'pane'
    ? [{ text: 'focused · ', fg: p.muted }, { text: 'ctrl+q', fg: p.accent, bold: true }, { text: ' back · ', fg: p.muted }, { text: 'ctrl+r', fg: p.accent, bold: true }, { text: ' review', fg: p.muted }]
    : [{ text: '⏎', fg: p.accent, bold: true }, { text: ' focus · ', fg: p.muted }, { text: 'ctrl+r', fg: p.accent, bold: true }, { text: ' review', fg: p.muted }];
  const lastTab = g.tabs[g.tabs.length - 1];
  const tw = runsW(tail);
  if (!lastTab || lastTab.x + lastTab.w + 3 < r.x + r.w - 2 - tw) put(ctx, r.x + r.w - 2 - tw, g.tabsY, tail, r.x + r.w - 2);
  rule(ctx, r.x + 1, g.tabsY + 1, r.w - 2);
  paneContent(ctx, g, a);
  if (g.ptY !== null) { rule(ctx, r.x + 1, g.ptY - 1, r.w - 2); ponytailBar(ctx, g, a.projectId); }
  if (g.statsY !== null) { rule(ctx, r.x + 1, g.statsY - 1, r.w - 2); stats(ctx, g, a); }
  rule(ctx, r.x + 1, g.inputY - 1, r.w - 2);
  inputRow(ctx, r, g.inputY, g.inputH, s.input, a.name, s.agentFocus === 'pane', '/brs /spec /tasks /model');
}

function agentsScreen(ctx: Ctx): void {
  const g = agentsGeo(ctx.s);
  if (g.list) agentList(ctx, g.list);
  if (g.comp) computer(ctx, g.comp);
  if (g.pane) pane(ctx, g.pane);
}

// ---- F2 Command Center
interface Kpi { label: string; value: string; fg: string | undefined; sub: string }
export function kpis(s: WsState, p: WsPalette): Kpi[] {
  const c = counts(s);
  const ov = s.dash?.overview ?? null;
  const cap = ov?.workerUtilisation?.capacity ?? (typeof s.config?.maxWorkers === 'number' ? s.config.maxWorkers : null);
  const today = new Date().toDateString();
  const doneToday = ov?.integrations?.today ?? scopedTasks(s).filter((t) => (t.status === 'integrated' || t.status === 'approved-merge') && t.updatedAt && new Date(t.updatedAt).toDateString() === today).length;
  const trend = ov?.integrations?.trend ?? [];
  const yesterday = trend.length >= 2 ? trend[trend.length - 2]!.count : null;
  const delta = yesterday === null ? null : doneToday - yesterday;
  const fp = ov?.firstPassRate ?? null;
  const used = (s.dash?.providers ?? []).map((x) => x.quotaUsedPct).filter((x): x is number => x !== null);
  const head = ov?.freeQuotaHeadroom?.find((q) => q.remaining !== null && q.unit === '%');
  const quota = used.length > 0 ? 100 - Math.max(...used) : head?.remaining ?? null;
  return [
    { label: 'RUNNING', value: String(c.running), fg: p.running, sub: `of ${cap ?? '—'} worker slots` },
    { label: 'IN REVIEW', value: String(c.review), fg: p.review, sub: 'waiting on you' },
    { label: 'READY', value: String(c.ready), fg: p.ready, sub: 'queued next' },
    { label: 'NEEDS INPUT', value: String(c.needsInput), fg: p.waiting, sub: 'drafts missing detail' },
    { label: 'DONE TODAY', value: String(doneToday), fg: p.done, sub: delta === null ? 'merged today' : delta === 0 ? 'same as yesterday' : `${delta > 0 ? `▲ +${delta}` : `▼ ${delta}`} vs yesterday` },
    { label: 'FIRST-PASS', value: fp && fp.decided > 0 ? `${fp.passed}/${fp.decided}` : '—', fg: p.text, sub: fp && fp.decided > 0 ? `last ${fp.decided} reviews` : 'no reviews yet' },
    { label: 'FREE QUOTA', value: quota === null ? '—' : `${quota}%`, fg: quota === null ? p.muted : quota < 20 ? p.failed : p.done, sub: quota === null ? 'quota not reported' : 'headroom left' },
  ];
}
function tile(ctx: Ctx, r: Rect, k: Kpi): void {
  const { c, p } = ctx;
  ctx.c.box(r.x, r.y, r.w, r.h, ctx.b, { fg: p.border });
  const w = r.w - 4;
  if (r.h >= 5) {
    c.text(r.x + 2, r.y + 1, k.label, { fg: p.muted }, w);
    c.text(r.x + 2, r.y + 2, k.value, { fg: k.fg, bold: true }, w);
    c.text(r.x + 2, r.y + 3, k.sub, { fg: p.muted }, w);
  } else {
    const used = c.text(r.x + 2, r.y + 1, k.label, { fg: p.muted }, w - k.value.length - 1);
    c.text(r.x + 2 + used + 1, r.y + 1, k.value, { fg: k.fg, bold: true }, w - used - 1);
  }
}
function eventGlyph(kind: string | undefined, text: string): [string, 'done' | 'review' | 'running' | 'failed' | 'waiting' | 'mark'] {
  const k = `${kind ?? ''} ${text}`.toLowerCase();
  if (/fail|reject|error/.test(k)) return ['✖', 'failed'];
  if (/merge|integrat|verified|approved|passed/.test(k)) return ['✓', 'done'];
  if (/review/.test(k)) return ['◆', 'review'];
  if (/launch|lease|attempt|running|start/.test(k)) return ['◐', 'running'];
  if (/draft|blocked|needs|escalat/.test(k)) return ['!', 'waiting'];
  return ['◆', 'mark'];
}
function centerScreen(ctx: Ctx): void {
  const { c, p, s, now } = ctx;
  const g = centerGeo(s);
  kpis(s, p).forEach((k, i) => { const r = g.tiles[i]; if (r) tile(ctx, r, k); });
  void KPI_IDS;
  // Tasks
  const tasks = centerTasks(s);
  const T = g.tasks;
  panel(ctx, T, [{ text: 'Tasks', fg: p.accent, bold: true }, { text: ` ${tasks.length}`, fg: p.muted }], true);
  const iw = T.w - 4;
  const statusW = 11;
  const agentW = Math.min(12, Math.max(6, Math.floor(iw * 0.14)));
  const ageW = 5;
  const titleW = Math.max(8, iw - 2 - statusW - agentW - ageW);
  const x0 = T.x + 2;
  c.text(x0 + 2, T.y + 1, pad('title', titleW), { fg: p.muted });
  c.text(x0 + 2 + titleW, T.y + 1, pad('status', statusW), { fg: p.muted });
  c.text(x0 + 2 + titleW + statusW, T.y + 1, pad('agent', agentW), { fg: p.muted });
  c.text(x0 + 2 + titleW + statusW + agentW, T.y + 1, 'age', { fg: p.muted });
  const top = centerTop(s, T);
  const view = T.h - 3;
  const sel = Math.min(s.centerSel, tasks.length - 1);
  if (tasks.length === 0) c.text(x0 + 2, T.y + 2, s.tasks === null ? 'loading…' : s.filter ? `no task matches /${s.filter}` : 'No tasks yet — n creates one, F3 turns a chat into a spec and tasks.', { fg: p.muted }, iw - 2);
  for (let i = 0; i < view && top + i < tasks.length; i += 1) {
    const t = tasks[top + i]!;
    const y = T.y + 2 + i;
    const fg = p[statusRole(t.status)];
    const sess = sessionForTask(s, t.id);
    const agent = sess?.agentId ?? t.agentId ?? (t.status === 'draft' ? '—' : 'auto');
    c.text(x0, y, statusGlyph(t.status, s.ascii), { fg });
    c.text(x0 + 2, y, pad((t.title ?? t.id).replace(/`/g, ''), titleW - 1), { fg: p.text });
    c.text(x0 + 2 + titleW, y, pad(statusLabel(t.status), statusW - 1), { fg });
    c.text(x0 + 2 + titleW + statusW, y, pad(agent, agentW - 1), { fg: agent === 'auto' || agent === '—' ? p.muted : p.text });
    c.text(x0 + 2 + titleW + statusW + agentW, y, age(now, t.updatedAt ?? t.createdAt), { fg: p.muted });
    if (top + i === sel) select(ctx, x0 + 2, y, iw - 2);
  }
  if (s.filtering || s.filter) c.text(T.x + 2, T.y + T.h - 1, ` /${s.filter}${s.filtering ? '▏' : ''} `, { fg: p.accent });
  // Providers
  if (g.providers) {
    panel(ctx, g.providers, [{ text: 'Providers', fg: p.accent, bold: true }]);
    const health = new Map((s.dash?.providers ?? []).map((x) => [x.id, x]));
    const rows = s.tables.providers?.rows ?? [];
    if (rows.length === 0) c.text(g.providers.x + 2, g.providers.y + 1, s.tables.providers ? 'none registered — F4 adds one' : 'loading…', { fg: p.muted }, g.providers.w - 4);
    rows.slice(0, g.providers.h - 2).forEach((r, i) => {
      const hh = health.get(r.key);
      const on = r.raw.enabled !== false;
      const [gl, fg] = !on ? ['○', p.muted] : hh?.healthy === false ? ['✖', p.failed] : ['●', p.done];
      const quota = hh?.quotaUsedPct !== null && hh?.quotaUsedPct !== undefined ? ` · ${100 - hh.quotaUsedPct}%` : '';
      put(ctx, g.providers!.x + 2, g.providers!.y + 1 + i, [{ text: `${gl} `, fg }, { text: r.cells[0] ?? r.key, fg: p.text }, { text: ` · ${r.cells[1] ?? ''}${on ? '' : ' · disabled'}${quota}`, fg: p.muted }], g.providers!.x + g.providers!.w - 2);
    });
  }
  // Specs
  if (g.specs) {
    panel(ctx, g.specs, [{ text: 'Specs', fg: p.accent, bold: true }]);
    const ch = (s.readiness[currentProject(s) ?? '']?.changes ?? []).filter((x) => !x.archived);
    if (ch.length === 0) c.text(g.specs.x + 2, g.specs.y + 1, 'no open OpenSpec change', { fg: p.muted }, g.specs.w - 4);
    ch.slice(0, g.specs.h - 2).forEach((x, i) => {
      const y = g.specs!.y + 1 + i;
      const filled = x.total === 0 ? 0 : Math.round((x.ticked / x.total) * 3);
      const done = x.total > 0 && x.ticked === x.total;
      const right: Run[] = [{ text: s.ascii ? `${'#'.repeat(filled)}${'.'.repeat(3 - filled)}` : `${'▰'.repeat(filled)}${'▱'.repeat(3 - filled)}`, fg: done ? p.done : p.running }, { text: `  ${x.ticked}/${x.total}${done ? ' · archive ready' : ''}`, fg: p.muted }];
      const rw = runsW(right);
      c.text(g.specs!.x + 2, y, x.name, { fg: p.text }, g.specs!.w - 6 - rw);
      put(ctx, g.specs!.x + g.specs!.w - 2 - rw, y, right, g.specs!.x + g.specs!.w - 2);
    });
  }
  // Needs you
  if (g.needs) {
    const items = needsYou(s);
    panel(ctx, g.needs, [{ text: 'Needs you', fg: p.waiting, bold: true }, { text: ` ${items.length}`, fg: p.muted }]);
    if (items.length === 0) c.text(g.needs.x + 2, g.needs.y + 1, 'Nothing waiting on you.', { fg: p.muted });
    items.slice(0, g.needs.h - 2).forEach((it, i) => {
      const y = g.needs!.y + 1 + i;
      const fg = it.id === 'review' ? p.review : it.id === 'fill' ? p.waiting : p.ready;
      // A task row's key acts on one task only: other rows say how to reach theirs instead of a key that would hit another task.
      const keyed = it.taskId === undefined || needsKeyTaskId(s, it.id) === it.taskId;
      const k = keyed ? keyLabel(it.key) : '↑↓';
      const label = keyed ? it.label : 'select';
      const right = `${k} ${label}`;
      c.text(g.needs!.x + 2, y, it.glyph, { fg });
      c.text(g.needs!.x + 4, y, it.text, { fg: p.text }, g.needs!.w - 8 - right.length);
      c.text(g.needs!.x + g.needs!.w - 2 - right.length, y, k, keyed ? { fg: p.accent, bold: true } : { fg: p.muted });
      c.text(g.needs!.x + g.needs!.w - 2 - label.length, y, label, { fg: keyed ? p.text : p.muted });
    });
  }
  // Activity
  if (g.activity) {
    panel(ctx, g.activity, [{ text: 'Activity', fg: p.accent, bold: true }]);
    // Background housekeeping (index refresh every few minutes, queue reconcile) buried task events here.
    const ev = scopedEvents(s).filter((e) => e.kind === undefined || !QUIET_KINDS.has(e.kind)).slice(-(g.activity.h - 2)).reverse();
    if (ev.length === 0) c.text(g.activity.x + 2, g.activity.y + 1, 'No activity yet.', { fg: p.muted });
    ev.forEach((e, i) => {
      const [gl, role] = eventGlyph(e.kind, e.text);
      const body = e.text.replace(/^[!·◆●◐✓✔✖✗○⇅]\s*/u, '');
      put(ctx, g.activity!.x + 2, g.activity!.y + 1 + i, [{ text: new Date(e.at).toTimeString().slice(0, 5), fg: p.muted }, { text: ` ${gl} `, fg: p[role] }, { text: body, fg: p.text }], g.activity!.x + g.activity!.w - 2);
    });
  }
  // Quality stack
  if (g.quality) {
    const q = g.quality;
    panel(ctx, q, [{ text: 'Quality stack', fg: p.accent, bold: true }]);
    const rd = s.readiness[currentProject(s) ?? ''];
    const lv = levelFor(s, currentProject(s));
    const part = (ok: boolean | undefined, name: string, note: string): Run[] => [{ text: ok === undefined ? '○ ' : ok ? '✓ ' : '✖ ', fg: ok === undefined ? p.muted : ok ? p.done : p.failed }, { text: name, fg: p.text }, { text: ` ${note}`, fg: p.muted }];
    let x = put(ctx, q.x + 2, q.y + 1, part(rd?.hasOpenSpec, 'OpenSpec', rd ? (rd.hasOpenSpec ? `${rd.changes.length} change(s)` : 'not set up') : '…'), q.x + q.w - 2) + 3;
    x = put(ctx, x, q.y + 1, part(rd?.hasGraphify, 'Graphify', rd ? (rd.hasGraphify ? 'graph built' : 'no graph') : '…'), q.x + q.w - 2) + 3;
    const pt: Run[] = [{ text: s.ascii ? '* ' : '◆ ', fg: p.teal }, { text: 'Ponytail ', fg: p.text }, { text: ` ${lv.level} `, fg: p.text, bold: true, ...(ctx.noColor ? { inverse: true } : { bg: p.selBgDim }) }, { text: lv.local ? ' (local)' : '', fg: p.muted }];
    if (x + runsW(pt) <= q.x + q.w - 2) put(ctx, x, q.y + 1, pt, q.x + q.w - 2);
    else put(ctx, q.x + 2, q.y + 2, pt, q.x + q.w - 2);
  }
}

// ---- F3 Chat & spec
function chatScreen(ctx: Ctx): void {
  const { c, p, s, now } = ctx;
  const g = chatGeo(s);
  const chats = visibleChats(s);
  const cur = chatSession(s);
  if (g.list) {
    panel(ctx, g.list, [{ text: 'Chats', fg: p.accent, bold: true }, { text: ` ${chats.length}`, fg: p.muted }], s.chatFocus === 'list');
    if (chats.length === 0) wrap(s.chats === null ? 'loading…' : s.filter !== '' ? `No chats match “${s.filter}” — Esc clears the filter.` : 'No chats yet — n starts one; type your idea and press Enter.', g.list.w - 4).forEach((l, i) => c.text(g.list!.x + 2, g.list!.y + 1 + i, l, { fg: p.muted }));
    chats.slice(0, g.list.h - 2).forEach((ch, i) => {
      const y = g.list!.y + 1 + i;
      const a = age(now, ch.updatedAt);
      c.text(g.list!.x + 2, y, ch.title, { fg: ch.id === s.chatSel ? p.text : p.dim, bold: ch.id === s.chatSel }, g.list!.w - 6 - a.length);
      c.text(g.list!.x + g.list!.w - 2 - a.length, y, a, { fg: p.muted });
      if (ch.id === s.chatSel) select(ctx, g.list!.x + 1, y, g.list!.w - 2);
    });
    if (s.filtering || s.filter) c.text(g.list.x + 2, g.list.y + g.list.h - 1, ` /${s.filter}${s.filtering ? '▏' : ''} `, { fg: p.accent });
  }
  if (g.conv) {
    const r = g.conv;
    const route = cur ? `${cur.model} · ${cur.costClass}` : s.chatRoute ? `${s.chatRoute.label.split(' · ')[0]} · ${s.chatRoute.model || 'default'} · ${s.chatRoute.costClass}` : 'm choose a model';
    panel(ctx, r, [{ text: cur?.title ?? 'New chat', fg: p.text, bold: true }, { text: '  ' }, { text: ` ${route} `, fg: p.ready, ...(ctx.noColor ? {} : { bg: p.selBgDim }) }], s.chatFocus === 'input');
    const w = r.w - 4;
    const lines: Run[][] = [];
    const msgs = cur ? s.chatMsgs[cur.id] ?? [] : [];
    let turn = 0;
    for (const m of msgs) {
      if (m.role === 'user') lines.push([], ...bubble(p, m.content, w));
      else { turn += 1; lines.push([], turnHead(p, 'DevWeft agent', `${cur?.model ?? ''} · turn ${turn}`, s.ascii), ...prose(p, m.content, w - 2, { fg: p.dim }).map((x) => [{ text: '  ' }, ...x])); }
    }
    if (s.streaming !== null) {
      lines.push([], turnHead(p, 'DevWeft agent', 'writing…', s.ascii));
      const rows = prose(p, s.streaming || ' ', w - 2, { fg: p.text });
      rows.forEach((x, i) => lines.push([{ text: '  ' }, ...x, ...(i === rows.length - 1 ? [{ text: s.ascii ? '_' : '▌', fg: p.accent }] : [])]));
    } else if (s.chatBusy) lines.push([], [{ text: '  working…', fg: p.muted, italic: true }]);
    if (lines.length === 0) {
      lines.push([{ text: cur ? 'No messages yet.' : 'Describe what you want to build. DevWeft asks questions, then turns the chat into', fg: p.muted }]);
      if (!cur) lines.push([{ text: 'requirements (BRS), an OpenSpec change and small tasks for free agents.', fg: p.muted }]);
    }
    const ih = Math.min(3, s.chatInput.split('\n').length); // a multi-line message shows up to 3 lines, like the agent input
    const viewH = r.h - 3 - ih;
    const maxTop = Math.max(0, lines.length - viewH);
    const start = maxTop - Math.min(s.chatScroll, maxTop);
    for (let i = 0; i < viewH && start + i < lines.length; i += 1) put(ctx, r.x + 2, r.y + 1 + i, lines[start + i]!, r.x + r.w - 2);
    rule(ctx, r.x + 1, r.y + r.h - 2 - ih, r.w - 2);
    inputRow(ctx, r, r.y + r.h - 1 - ih, ih, s.chatInput, cur?.title ?? 'a new chat', s.chatFocus === 'input', '/brs /spec /tasks /model');
  }
  if (g.rail) {
    const r = g.rail;
    panel(ctx, r, [{ text: 'Spec', fg: p.accent, bold: true }]);
    c.text(r.x + 2, r.y + 1, cur ? `change: ${slugOf(cur.title)}` : 'start a chat first', { fg: p.muted }, r.w - 4);
    const names: Record<string, [string, string]> = { 'chat.brs': ['BRS', 'b · /brs'], 'chat.spec': ['OpenSpec', 's · /spec'], 'chat.tasks': ['Tasks', 't · /tasks'] };
    RAIL_STEPS.forEach((id, i) => {
      const y = railStepY(r, i);
      const st = cur ? s.steps[`${cur.id}:${id}`] : undefined;
      const state = st?.state ?? 'idle';
      const [gl, fg] = state === 'done' ? ['●', p.done] : state === 'running' ? ['◐', p.running] : state === 'error' ? ['✖', p.failed] : ['○', p.muted];
      const [name, key] = names[id]!;
      put(ctx, r.x + 2, y, [{ text: `${gl} `, fg }, { text: name, fg: p.text, bold: true }, { text: `  ${key}`, fg: p.accent }], r.x + r.w - 2);
      c.text(r.x + 4, y + 1, st?.text ?? (i === 0 ? 'save requirements' : i === 1 ? 'draft + validate the change' : 'create tasks from it'), { fg: state === 'error' ? p.failed : p.muted }, r.w - 6);
      if (i < 2) c.text(r.x + 2, y + 2, s.ascii ? '|' : '↓', { fg: p.faint });
    });
  }
}
export function slugOf(title: string): string {
  return title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40).replace(/-+$/g, '') || 'change';
}

// ---- F4/F5 tables
function tableScreen(ctx: Ctx): void {
  const { c, p, s } = ctx;
  const g = tableGeo(s);
  const tab = tableTab(s);
  for (const t of g.tabs) {
    const on = t.tab === tab;
    c.text(t.x, 1, ` ${TAB_TITLES[t.tab]} `, on ? (ctx.noColor ? { inverse: true, bold: true } : { bg: p.selBgDim, fg: p.text, bold: true }) : { fg: p.muted });
  }
  const data = s.tables[tab];
  const rows = tableRows(s, tab);
  const L = g.list;
  // The vault's status line is a header row, not a key (SCR-07).
  panel(ctx, L, [{ text: TAB_TITLES[tab], fg: p.accent, bold: true }, { text: ` ${rows.filter((r) => r.key !== 'status').length}`, fg: p.muted }], true);
  const iw = L.w - 4;
  const cols = COLUMNS[tab];
  const total = cols.reduce((n, x) => n + x.w, 0);
  const widths = cols.map((x, i) => (i === cols.length - 1 ? 0 : Math.max(4, Math.floor((x.w / total) * iw))));
  widths[widths.length - 1] = Math.max(4, iw - widths.slice(0, -1).reduce((a, b) => a + b, 0));
  let x = L.x + 2;
  cols.forEach((col, i) => { c.text(x, L.y + 1, pad(col.title, widths[i]! - 1), { fg: p.muted }); x += widths[i]!; });
  if (!data || data.status === 'loading') c.text(L.x + 2, L.y + 2, 'loading…', { fg: p.muted });
  else if (data.status === 'error') wrap(data.message ?? 'unavailable', iw).slice(0, 3).forEach((l, i) => c.text(L.x + 2, L.y + 2 + i, l, { fg: p.failed }));
  else if (rows.length === 0) c.text(L.x + 2, L.y + 2, tab === 'knowledge' ? 'Press s to search the project knowledge.' : s.filter ? `no row matches /${s.filter}` : EMPTY_HINT[tab] ?? 'Nothing here yet.', { fg: p.muted }, iw);
  const top = tableTop(s, L);
  const cur = tableCursor(s, tab);
  for (let i = 0; i < L.h - 3 && top + i < rows.length; i += 1) {
    const r = rows[top + i]!;
    const y = L.y + 2 + i;
    let cx = L.x + 2;
    r.cells.forEach((cell, j) => {
      if (j >= widths.length) return;
      const fg = j === 0 ? p.text : r.tone && (j === 2 || j === 3 || cols[j]?.title === 'state' || cols[j]?.title === 'verified') ? (p as Record<string, string | undefined>)[r.tone] : p.dim;
      c.text(cx, y, pad(cell, widths[j]! - 1), { fg, bold: j === 0 && top + i === cur });
      cx += widths[j]!;
    });
    if (top + i === cur) select(ctx, L.x + 1, y, L.w - 2);
  }
  if (s.filtering || s.filter) c.text(L.x + 2, L.y + L.h - 1, ` /${s.filter}${s.filtering ? '▏' : ''} `, { fg: p.accent });
  if (g.detail) {
    const D = g.detail;
    const row = rows[cur];
    panel(ctx, D, [{ text: 'Details', fg: p.accent, bold: true }]);
    const out: Run[][] = [];
    if (data?.note) out.push(...wrap(data.note, D.w - 4).map((t) => [{ text: t, fg: p.waiting }]), []);
    if (row) for (const [k, v] of row.detail) wrap(v, Math.max(8, D.w - 4 - 20)).forEach((t, i) => out.push([{ text: pad(i === 0 ? k : '', 19), fg: p.muted }, { text: ` ${t}`, fg: p.text }]));
    const acts = activeScopes(s)[0];
    const actions = paletteCommands(s, '').filter((b) => b.scope === acts);
    if (actions.length > 0) {
      out.push([], [{ text: 'actions', fg: p.dim, bold: true }]);
      for (const b of actions) out.push([{ text: pad(keyLabel(b.keys[0] ?? ''), 7), fg: p.accent, bold: true }, { text: b.help, fg: p.dim }]);
    }
    out.slice(0, D.h - 2).forEach((l, i) => put(ctx, D.x + 2, D.y + 1 + i, l, D.x + D.w - 2));
  }
}

// ---- overlays
function overlay(ctx: Ctx): void {
  const { c, p, s } = ctx;
  const geo = overlayGeometry(s);
  const o = s.overlay;
  if (geo === null || o === null) return;
  if (!ctx.noColor) for (let y = 0; y < s.rows; y += 1) c.paint(0, y, s.cols, { fg: p.muted, bold: false });
  const r = geo.rect;
  c.fill(r.x, r.y, r.w, r.h, { bg: p.surface });
  c.box(r.x, r.y, r.w, r.h, ctx.noColor && !s.ascii ? HEAVY : ctx.b, { fg: p.accent, bg: p.surface, bold: true });
  const title = o.kind === 'help' ? ` Help — ${SCREEN_BADGE[s.screen] ?? s.screen} ` : o.kind === 'palette' ? ' Commands ' : o.kind === 'confirm' ? ` ${o.title} ` : ` ${o.form.title} `;
  c.text(r.x + 2, r.y, title, { fg: o.kind === 'confirm' && o.danger ? p.failed : p.accent, bg: p.surface, bold: true }, r.w - 6);
  c.text(r.x + r.w - 4, r.y, ' × ', { fg: p.dim, bg: p.surface });
  const S = (st: Style): Style => ({ bg: p.surface, ...st });
  const iw = r.w - 4;
  if (o.kind === 'help') {
    const lines = helpLines(s);
    const top = Math.min(o.scroll, Math.max(0, lines.length - geo.bodyH));
    for (let i = 0; i < geo.bodyH && top + i < lines.length; i += 1) {
      const l = lines[top + i]!;
      const y = geo.bodyY + i;
      if (l.heading) c.text(r.x + 2, y, l.heading, S({ fg: p.accent, bold: true }), iw);
      else { c.text(r.x + 3, y, (l.key ?? '').padEnd(18), S({ fg: p.accent, bold: true }), 18); c.text(r.x + 22, y, l.text ?? '', S({ fg: p.text }), r.w - 24); }
    }
    c.text(r.x + 2, r.y + r.h - 2, `j/k scroll · Esc close   ${top + 1}-${Math.min(lines.length, top + geo.bodyH)}/${lines.length}`, S({ fg: p.muted }), iw);
    return;
  }
  if (o.kind === 'palette') {
    c.text(r.x + 2, r.y + 1, ': ', S({ fg: p.accent, bold: true }));
    c.text(r.x + 4, r.y + 1, `${o.text}▏`, S({ fg: p.text }), iw - 2);
    for (let x = r.x + 1; x < r.x + r.w - 1; x += 1) c.set(x, r.y + 2, ctx.s.ascii ? '-' : '─', S({ fg: p.border }));
    const cmds = paletteCommands(s, o.text);
    if (cmds.length === 0) c.text(r.x + 2, geo.bodyY, 'no matching command', S({ fg: p.muted }), iw);
    for (const it of geo.items) {
      const b = cmds[it.index]!;
      const k = b.keys.length > 0 ? keyLabel(b.keys[0]!) : '';
      c.text(r.x + 2, it.y, b.label, S({ fg: p.text, bold: true }), 22);
      c.text(r.x + 25, it.y, b.help, S({ fg: p.dim }), iw - 32);
      c.text(r.x + r.w - 2 - k.length, it.y, k, S({ fg: p.accent }));
      if (it.index === o.idx) c.paint(r.x + 1, it.y, r.w - 2, ctx.noColor ? { inverse: true } : { bg: p.selBg, fg: p.selFg });
    }
    return;
  }
  if (o.kind === 'confirm') {
    confirmBody(o.lines).forEach((l, i) => c.text(r.x + 2, r.y + 2 + i, l, S({ fg: i === 0 ? p.text : p.dim, bold: i === 0 }), iw));
    for (const b of geo.buttons) {
      const label = b.id === 'confirm' ? (o.danger ? '[ y  Yes, do it ]' : '[ y  Confirm ]') : '[ n  Cancel ]';
      c.text(b.x, b.y, label, S({ fg: b.id === 'confirm' ? (o.danger ? p.failed : p.done) : p.dim, bold: true }));
    }
    return;
  }
  const f = o.form;
  for (const gf of geo.fields) {
    const fld = f.fields[gf.index]!;
    const focused = f.focus === gf.index;
    const lab: Style = S({ fg: focused ? p.accent : p.dim, bold: focused });
    if (fld.kind === 'check') {
      c.text(r.x + 2, gf.y, `[${fld.value === 'true' ? 'x' : ' '}] ${fld.label}`, lab, iw);
      if (focused && fld.label.length + 22 <= iw) c.text(r.x + r.w - 18, gf.y, 'Space toggles', S({ fg: p.muted }));
      continue;
    }
    if (fld.kind === 'select') {
      const opts = fld.options ?? [];
      c.text(r.x + 2, gf.y, fld.label.padEnd(14), lab, 14);
      const val = fld.value === '' ? (fld.placeholder ?? '—') : fld.value;
      c.text(r.x + 17, gf.y, `‹ ${val} ›`, S({ fg: p.text, bold: focused, ...(focused && !ctx.noColor ? { bg: p.selBgDim } : {}) }), iw - 32);
      c.text(r.x + r.w - 2 - 16, gf.y, opts.length > 1 ? `←/→ ${opts.length} options` : '', S({ fg: p.muted }), 16);
      continue;
    }
    c.text(r.x + 2, gf.y, fld.label, lab, iw);
    if (fld.hint) c.text(r.x + 3 + displayWidth(fld.label), gf.y, `— ${fld.hint}`, S({ fg: p.muted }), Math.max(0, iw - displayWidth(fld.label) - 2));
    const inputStyle: Style = S({ fg: fld.value === '' ? p.muted : p.text, ...(focused && !ctx.noColor ? { bg: p.selBgDim } : {}) });
    c.fill(r.x + 2, gf.y + 1, iw, 1, inputStyle);
    const raw = fld.kind === 'secret' ? '•'.repeat([...fld.value].length) : fld.value;
    // An empty field's example reads as one ("e.g. anthropic"), never as a typed value.
    const shown = fld.value === '' && !focused ? (fld.placeholder ? `e.g. ${fld.placeholder}` : '') : raw;
    const tailW = iw - 3;
    const vis = displayWidth(shown) > tailW ? `…${shown.slice(-(tailW - 1))}` : shown;
    const used = c.text(r.x + 3, gf.y + 1, vis, inputStyle, tailW);
    if (focused) c.text(r.x + 3 + used, gf.y + 1, '▏', S({ fg: p.accent, bold: true, ...(ctx.noColor ? {} : { bg: p.selBgDim }) }));
  }
  for (const it of geo.items) {
    c.text(r.x + 4, it.y, f.suggestions[it.index] ?? '', S({ fg: p.dim }), iw - 2);
    if (it.index === f.sugIdx) c.paint(r.x + 3, it.y, iw - 1, ctx.noColor ? { inverse: true } : { bg: p.selBg, fg: p.selFg });
  }
  if (f.error) c.text(r.x + 2, r.y + r.h - 3, `✖ ${f.error}`, S({ fg: p.failed, bold: true }), iw);
  const n = f.fields.length;
  for (const b of geo.buttons) {
    const focused = (b.id === 'submit' && f.focus === n) || (b.id === 'cancel' && f.focus === n + 1);
    const label = b.id === 'submit' ? `[ ${f.busy ? 'working…' : f.submitLabel} ]` : '[ Cancel ]';
    c.text(b.x, b.y, label, S({ fg: b.id === 'submit' ? p.done : p.dim, bold: true, ...(focused ? (ctx.noColor ? { inverse: true } : { bg: p.selBg, fg: p.selFg }) : {}) }));
  }
  c.text(r.x + 2, r.y + r.h - 2, (f.fields[f.focus]?.key === 'auto' ? 'Space toggles · ⏎ submit · Esc' : 'Tab next · ⏎ next/submit · ^S submit · Esc'), S({ fg: p.muted }), Math.max(0, (geo.buttons[0]?.x ?? r.x + r.w) - r.x - 4));
}

/** Paint the whole screen. */
export function paintWorkspace(s: WsState, now: number): Canvas {
  const p = wsPalette(s.theme, s.depth);
  const c = new Canvas(Math.max(20, s.cols), Math.max(8, s.rows), p.canvas === undefined ? {} : { fg: p.text, bg: p.canvas }, s.ascii);
  const ctx: Ctx = { c, p, s, now, noColor: s.depth === 'none', b: s.ascii ? ASCII : ROUND };
  topBar(ctx);
  if (s.screen === 'agents') agentsScreen(ctx);
  else if (s.screen === 'center') centerScreen(ctx);
  else if (s.screen === 'chat') chatScreen(ctx);
  else tableScreen(ctx);
  footer(ctx);
  toast(ctx);
  overlay(ctx);
  return c;
}
export { WS_TRUECOLOR };
