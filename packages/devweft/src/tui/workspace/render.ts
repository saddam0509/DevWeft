// Pure workspace painter: state → canvas. Every rectangle comes from
// layout.ts, the same geometry hitTest reads.
import type { Panel, PanelRow, WsState } from './store.ts';
import { PANELS, PANEL_LABELS, TAB_LABELS, counts, cursorIndex, detailKey, panelRows, scopedEvents, sessionForTask, statusGlyph, statusLabel, subject, taskCountFor, isLiveSession, progressRows } from './store.ts';
import type { WsPalette } from './theme.ts';
import { statusRole, wsPalette } from './theme.ts';
import type { Borders, Run, Style } from './canvas.ts';
import { ASCII, Canvas, HEAVY, ROUND } from './canvas.ts';
import type { Rect } from './layout.ts';
import { computeLayout, diffListTop, diffSplit, footerChips, overlayGeometry, PROGRESS_ROW_Y, progressTop, progressViewRows } from './layout.ts';
import { activeScopes, helpLines, keyLabel, paletteCommands } from './keymap.ts';
import { parseAnsiLines } from './ansi.ts';
import { chatLines } from './chat.ts';
import { wrap } from './wrap.ts';
export { wrap };
import { displayWidth } from '../model.ts';

const PANEL_NO: Record<Panel, number> = { projects: 1, sessions: 2, tasks: 3 };

export function age(now: number, at: number | undefined): string {
  if (at === undefined || at <= 0) return '';
  const s = Math.max(0, Math.floor((now - at) / 1000));
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  return `${Math.floor(s / 86400)}d`;
}

interface Ctx { c: Canvas; p: WsPalette; s: WsState; now: number; noColor: boolean; b: Borders; bFocus: Borders }

function border(ctx: Ctx, r: Rect, focused: boolean): void {
  ctx.c.box(r.x, r.y, r.w, r.h, focused ? ctx.bFocus : ctx.b, { fg: focused ? ctx.p.borderFocus : ctx.p.border, bold: focused });
}

function header(ctx: Ctx): void {
  const { c, p, s } = ctx;
  let x = c.text(0, 0, ' ◆ DevWeft ', { fg: p.accent, bold: true });
  const proj = s.scope === null ? null : (s.projects ?? []).find((q) => q.id === s.scope) ?? null;
  x += c.text(x, 0, '› ', { fg: p.muted });
  x += c.text(x, 0, s.scope ?? 'All projects', { fg: p.text, bold: true }, 28);
  if (proj?.branch) x += c.text(x + 1, 0, `⎇ ${proj.branch}`, { fg: p.dim }, 20) + 1;
  const n = counts(s);
  const conn = s.connection === 'connected' ? { g: '●', t: 'live', r: p.done } : s.connection === 'connecting' ? { g: '○', t: 'connecting', r: p.waiting } : { g: '✖', t: 'offline', r: p.failed };
  const parts: Array<[string, string | undefined]> = [
    [`${conn.g} ${conn.t}`, conn.r],
    [`◐ ${n.running} running`, p.running],
    [`◆ ${n.review} review`, p.review],
    [`! ${n.blocked} blocked`, p.waiting],
    [`✖ ${n.failed} failed`, p.failed],
    [`○ ${n.ready} ready`, p.ready],
    [`○ ${n.draft} draft`, p.draft],
  ];
  const clock = s.clock;
  let right = parts.map(([t]) => t).join('  ').length + (clock ? clock.length + 2 : 0) + 1;
  while (parts.length > 1 && x + right + 2 > s.cols) { parts.pop(); right = parts.map(([t]) => t).join('  ').length + (clock ? clock.length + 2 : 0) + 1; }
  let rx = s.cols - right;
  if (rx <= x) return;
  for (const [t, fg] of parts) { rx += c.text(rx, 0, t, { fg }) + 2; }
  if (clock) c.text(rx, 0, clock, { fg: p.muted });
}

function rowCells(ctx: Ctx, row: PanelRow, w: number): Array<[string, Style]> {
  const { p, s, now } = ctx;
  if (row.panel === 'projects') {
    const id = row.project?.id ?? null;
    const scoped = s.scope === id;
    const n = String(taskCountFor(s, id));
    const name = id ?? 'All projects';
    return [[scoped ? '● ' : '○ ', { fg: scoped ? p.accent : p.muted }], [pad(name, w - 3 - n.length), { fg: p.text, bold: scoped }], [` ${n}`, { fg: p.muted }]];
  }
  if (row.panel === 'sessions') {
    const x = row.session;
    const st = statusLabel(x.status);
    // A name that only repeats the agent ("shell  shell") says nothing: show its task, model or age instead.
    const who = x.name !== x.agentId
      ? `${x.agentId}${x.model ? `·${x.model}` : ''}`
      : [x.taskId, x.model].filter((v) => v).join('·') || (x.createdAt ? `${age(now, x.createdAt)} ago` : '');
    const done = x.status !== 'running' && x.status !== 'waiting';
    const nameW = Math.max(6, Math.min(18, w - st.length - 6 - Math.min(14, who.length)));
    return [[`${statusGlyph(x.status, s.ascii)} `, { fg: p[statusRole(x.status)] }], [pad(x.name, nameW), { fg: done ? p.muted : p.text }], [' ', {}], [pad(who, Math.max(0, w - nameW - st.length - 4)), { fg: p.muted }], [` ${st}`, { fg: p[statusRole(x.status)] }]];
  }
  const t = row.task;
  const st = statusLabel(t.status);
  const ago = age(now, t.updatedAt ?? t.createdAt);
  const rightW = 10 + (ago ? ago.length + 1 : 0);
  // The title is what people read; the long generated id stays in Info and the detail header.
  // Titles drafted from specs carry markdown code ticks; the list shows plain text.
  const name = t.title && t.title.trim() !== '' ? t.title.replace(/`/g, '') : t.id;
  return [
    [`${statusGlyph(t.status, s.ascii)} `, { fg: p[statusRole(t.status)], bold: true }],
    [pad(name, Math.max(0, w - 2 - rightW)), { fg: p.text }],
    [` ${st.padStart(9)}`, { fg: p[statusRole(t.status)] }],
    [ago ? ` ${ago}` : '', { fg: p.muted }],
  ];
}

function pad(text: string, w: number): string {
  if (w <= 0) return '';
  let out = '';
  let used = 0;
  for (const ch of text) {
    const cw = displayWidth(ch);
    if (used + cw > w) { return used >= w ? `${out.slice(0, -1)}…` : `${out}…${' '.repeat(Math.max(0, w - used - 1))}`; }
    out += ch;
    used += cw;
  }
  return out + ' '.repeat(w - used);
}

function emptyText(s: WsState, panel: Panel): string {
  if (s.filter[panel] !== '') return `no match for /${s.filter[panel]}`;
  if (panel === 'projects') return s.projects === null ? 'loading…' : '';
  if (panel === 'sessions') {
    if (s.sessionsNote !== null) return 'unavailable — see Terminal tab';
    return s.sessions === null ? 'loading…' : 'No sessions — n starts one';
  }
  if (s.tasks === null) return 'loading…';
  return (s.projects ?? []).length === 0 ? 'No projects yet — 1 then n or o' : 'No tasks — n creates one';
}

function panel(ctx: Ctx, panelId: Panel, r: Rect): void {
  const { c, p, s } = ctx;
  const focused = s.focus === panelId;
  border(ctx, r, focused);
  const rows = panelRows(s, panelId);
  const count = panelId === 'projects' ? rows.length - 1 : rows.length;
  const title = ` [${PANEL_NO[panelId]}] ${PANEL_LABELS[panelId]} ${count} `;
  c.text(r.x + 1, r.y, title, { fg: focused ? p.borderFocus : p.accent, bold: true }, r.w - 2);
  const view = r.h - 2;
  const inner = r.w - 2;
  const cur = cursorIndex(s, panelId);
  const top = s.scroll[panelId];
  if (rows.length === 0 || (panelId === 'projects' && rows.length === 1 && s.projects === null)) {
    const lines = wrap(emptyText(s, panelId), inner - 1);
    lines.slice(0, view).forEach((l, i) => c.text(r.x + 2, r.y + 1 + i, l, { fg: p.muted }, inner - 1));
    if (panelId !== 'projects') return;
  }
  for (let i = 0; i < view; i += 1) {
    const row = rows[top + i];
    if (!row) break;
    const y = r.y + 1 + i;
    let x = r.x + 1;
    for (const [text, style] of rowCells(ctx, row, inner)) x += c.text(x, y, text, style, r.x + r.w - 1 - x);
    if (top + i === cur) {
      if (ctx.noColor) c.paint(r.x + 1, y, inner, focused ? { inverse: true } : { underline: true });
      else c.paint(r.x + 1, y, inner, focused ? { bg: p.selBg, fg: p.selFg, bold: true } : { bg: p.selBgDim });
    }
  }
  const foot: string[] = [];
  if (s.filtering === panelId || s.filter[panelId] !== '') foot.push(`/${s.filter[panelId]}${s.filtering === panelId ? '▏' : ''}`);
  if (rows.length > view) foot.push(`${Math.min(cur + 1, rows.length)}/${rows.length}`);
  if (foot.length > 0) {
    const t = ` ${foot.join('  ')} `;
    c.text(Math.max(r.x + 1, r.x + r.w - 1 - t.length), r.y + r.h - 1, t, { fg: s.filtering === panelId ? p.accent : p.muted }, r.w - 2);
  }
}

// ---- detail
type Line = Run[];
const L = (text: string, style: Style = {}): Line => [{ text, ...style }];

function infoLines(ctx: Ctx, w: number): Line[] {
  const { p, s } = ctx;
  const sub = subject(s);
  const kv = (k: string, v: string | number | null | undefined, fg?: string): Line[] => {
    const val = v === null || v === undefined || v === '' ? '—' : String(v);
    return wrap(val, Math.max(10, w - 14)).map((t, i) => [{ text: (i === 0 ? k : '').padEnd(13), fg: p.muted }, { text: ` ${t}`, fg: fg ?? p.text }]);
  };
  if (sub.kind === 'task') {
    const t = sub.task;
    const sess = sessionForTask(s, t.id);
    return [
      ...kv('task', t.id), ...kv('title', t.title), ...kv('status', `${statusGlyph(t.status, s.ascii)} ${statusLabel(t.status)}${statusLabel(t.status) === t.status ? '' : ` (${t.status})`}`, p[statusRole(t.status)]),
      ...kv('project', t.projectId), ...kv('branch', t.branch), ...kv('attempt', t.attempt),
      ...kv('updated', t.updatedAt ? `${age(ctx.now, t.updatedAt)} ago` : null), ...kv('session', sess ? `${sess.name} (${sess.status})` : null),
      L(''), ...kv('objective', t.objective),
    ];
  }
  if (sub.kind === 'session') {
    const x = sub.session;
    return [
      ...kv('session', `${x.name} (${x.id})`), ...kv('status', `${statusLabel(x.status)}${x.exitCode !== null ? ` · exit ${x.exitCode}` : ''}`, p[statusRole(x.status)]),
      ...kv('agent', x.agentId), ...kv('model', x.model), ...kv('project', x.projectId), ...kv('task', x.taskId),
      ...kv('cwd', x.cwd), ...kv('worktree', x.worktree), ...kv('branch', x.branch), ...kv('sandbox', 'unsandboxed (L0) — host level, like Agent Manager', p.waiting),
    ];
  }
  if (sub.kind === 'project') {
    const q = sub.project;
    if (q === null) return [L('All projects', { fg: p.text, bold: true }), L(''), ...kv('projects', (s.projects ?? []).length), ...kv('tasks', taskCountFor(s, null))];
    return [...kv('project', q.id), ...kv('path', q.path), ...kv('branch', q.branch), ...kv('tasks', taskCountFor(s, q.id))];
  }
  return [L('Nothing selected.', { fg: p.muted })];
}

function logLines(ctx: Ctx, w: number): Line[] {
  const { p, s } = ctx;
  const sub = subject(s);
  const taskId = sub.kind === 'task' ? sub.task.id : sub.kind === 'session' ? sub.session.taskId : null;
  const events = scopedEvents(s).filter((e) => (sub.kind === 'project' && sub.project !== null ? e.projectId === sub.project.id : taskId === null ? sub.kind !== 'session' : e.taskId === taskId));
  const out: Line[] = [L(`events (${events.length})`, { fg: p.dim, bold: true })];
  for (const e of events.slice(-300)) {
    const time = new Date(e.at).toTimeString().slice(0, 8);
    wrap(e.text, Math.max(10, w - 10)).forEach((t, i) => out.push([{ text: i === 0 ? time : '', fg: p.muted }, { text: `${i === 0 ? '' : '        '}  ${t}`, fg: p.text }]));
  }
  if (events.length === 0) out.push(L('  no events yet', { fg: p.muted }));
  const data = s.detail[detailKey(s, 'logs')];
  if (sub.kind === 'task') {
    out.push(L(''), L('worker log', { fg: p.dim, bold: true }));
    if (!data || data.status === 'loading') out.push(L('  loading…', { fg: p.muted }));
    else if (data.status === 'error' || (data.text ?? '') === '') out.push(L(`  ${data.message ?? 'no worker output recorded'}`, { fg: p.muted }));
    else for (const t of (data.text ?? '').split('\n')) for (const wl of wrap(t, w - 2)) out.push(L(`  ${wl}`, { fg: p.dim }));
  }
  return out;
}

function terminalLines(ctx: Ctx, w: number): { lines: Line[]; head: Line | null } {
  const { p, s } = ctx;
  const sub = subject(s);
  const sess = sub.kind === 'session' ? sub.session : sub.kind === 'task' ? sessionForTask(s, sub.task.id) : null;
  if (s.sessionsNote !== null) return { head: null, lines: [L(s.sessionsNote, { fg: p.muted }), L(''), L('Live sessions arrive with ADR-044; Chat and Logs still work.', { fg: p.muted })] };
  if (sess === null) {
    const msg = sub.kind === 'task' ? `No live session for ${sub.task.id}.` : 'Select a session to preview its terminal.';
    return { head: null, lines: [L(msg, { fg: p.muted }), L('2 focuses Sessions; n starts an interactive agent.', { fg: p.muted })] };
  }
  const head: Line = [
    { text: `${statusGlyph(sess.status, s.ascii)} ${statusLabel(sess.status)} `, fg: p[statusRole(sess.status)], bold: true },
    { text: ` ${sess.agentId}${sess.model ? ` · ${sess.model}` : ''} `, fg: p.text },
    { text: ` ${sess.worktree ?? sess.cwd} `, fg: p.muted },
    { text: ' unsandboxed ', fg: p.waiting },
    { text: isLiveSession(sess.status) ? ' ⏎ attach · s send' : ' v revive', fg: p.accent },
  ];
  const data = s.detail[`terminal|session:${sess.id}`];
  if (!data || data.status === 'loading') return { head, lines: [L('loading screen…', { fg: p.muted })] };
  if (data.status === 'error') return { head, lines: [L(data.message ?? 'screen unavailable', { fg: p.failed })] };
  const lines = parseAnsiLines(data.text ?? '').map((runs) => (ctx.noColor ? runs.map((r) => ({ text: r.text })) : runs.map((r) => ({ text: r.text, fg: r.fg, bg: r.bg, bold: r.bold }))));
  void w;
  return { head, lines };
}

function chatTab(ctx: Ctx, w: number): Line[] {
  const { p, s } = ctx;
  const sub = subject(s);
  if (sub.kind === 'session') return [L('Interactive session: its conversation is live in the Terminal tab.', { fg: p.muted }), L('Enter attaches; s sends one line; [ and ] switch tabs.', { fg: p.muted })];
  if (sub.kind !== 'task') return [L('Select a task to see its conversation.', { fg: p.muted })];
  const data = s.detail[detailKey(s, 'chat')];
  if (!data || data.status === 'loading') return [L('loading conversation…', { fg: p.muted })];
  if (data.status === 'error') return [L(data.message ?? 'conversation unavailable', { fg: p.failed })];
  const out = chatLines(p, data.lines ?? [], w, s.ascii);
  if ((data.lines ?? []).length === 0) out.push(L(`No conversation yet for ${sub.task.id}.`, { fg: p.muted }));
  if (data.note) out.push(L(''), L(data.note, { fg: p.muted }));
  return out;
}

function diffTab(ctx: Ctx, r: Rect): void {
  const { c, p, s } = ctx;
  const sub = subject(s);
  const msg = (t: string, fg = p.muted): void => { c.text(r.x + 2, r.y + 1, t, { fg }, r.w - 4); };
  if (sub.kind !== 'task') { msg('Select a task to see what the agent changed.'); return; }
  const data = s.detail[detailKey(s, 'diff')];
  if (!data || data.status === 'loading') { msg('loading diff…'); return; }
  if (data.status === 'error') { msg(data.message ?? 'diff unavailable', p.failed); return; }
  const files = data.files ?? [];
  if (files.length === 0) { msg(`No diff recorded for ${sub.task.id}.`); return; }
  const split = diffSplit(r);
  const viewH = r.h - 2;
  const fi = Math.max(0, Math.min(files.length - 1, s.diffFile));
  if (split.listW > 0) {
    const top = diffListTop(fi, viewH);
    for (let i = 0; i < viewH && top + i < files.length; i += 1) {
      const f = files[top + i]!;
      const y = r.y + 1 + i;
      const counts = ` +${f.added} −${f.removed}`;
      const chg = { M: p.waiting, A: p.done, D: p.failed, R: p.review }[f.change];
      let x = r.x + 1;
      x += c.text(x, y, `${f.change} `, { fg: chg, bold: true });
      x += c.text(x, y, pad(f.path, split.listW - 2 - counts.length), { fg: p.text });
      c.text(x, y, ` +${f.added}`, { fg: p.diffAdd });
      c.text(x + 2 + String(f.added).length, y, ` −${f.removed}`, { fg: p.diffDel });
      if (top + i === fi) c.paint(r.x + 1, y, split.listW, ctx.noColor ? { inverse: true } : s.focus === 'detail' ? { bg: p.selBg, fg: p.selFg } : { bg: p.selBgDim });
    }
    for (let j = r.y + 1; j < r.y + r.h - 1; j += 1) c.set(r.x + 1 + split.listW, j, ctx.b.v, { fg: p.border });
  }
  const f = files[fi]!;
  const numW = Math.max(3, String(Math.max(...f.lines.map((l) => Math.max(l.oldNo ?? 0, l.newNo ?? 0)), 0)).length);
  const maxTop = Math.max(0, f.lines.length - viewH);
  const top = Math.min(s.detailScroll, maxTop);
  for (let i = 0; i < viewH && top + i < f.lines.length; i += 1) {
    const l = f.lines[top + i]!;
    const y = r.y + 1 + i;
    let x = split.bodyX;
    const end = split.bodyX + split.bodyW;
    if (l.kind === 'hunk' || l.kind === 'meta') { c.text(x, y, l.text, { fg: p.hunk, bold: l.kind === 'hunk' }, split.bodyW); continue; }
    const tint = l.kind === 'add' ? p.diffAdd : l.kind === 'del' ? p.diffDel : p.text;
    x += c.text(x, y, `${l.oldNo === null ? '' : l.oldNo}`.padStart(numW), { fg: p.muted });
    x += c.text(x, y, ` ${`${l.newNo === null ? '' : l.newNo}`.padStart(numW)} `, { fg: p.muted });
    x += c.text(x, y, l.kind === 'add' ? '+' : l.kind === 'del' ? '-' : ' ', { fg: tint, bold: true });
    c.text(x, y, l.text, { fg: tint }, end - x);
  }
  const t = ` ${fi + 1}/${files.length} ${f.path}  J/K file · n/p hunk `;
  c.text(Math.max(r.x + 1, r.x + r.w - 1 - displayWidth(t)), r.y + r.h - 1, t, { fg: p.muted }, r.w - 2);
}

function detail(ctx: Ctx, r: Rect, tabs: Array<{ tab: keyof typeof TAB_LABELS; x: number; w: number }>): void {
  const { c, p, s } = ctx;
  const focused = s.focus === 'detail';
  border(ctx, r, focused);
  for (const t of tabs) {
    const active = t.tab === s.tab;
    const style: Style = active ? (ctx.noColor ? { inverse: true, bold: true } : { bg: focused ? p.selBg : p.selBgDim, fg: focused ? p.selFg : p.text, bold: true }) : { fg: p.accent };
    c.text(t.x, r.y, ` ${TAB_LABELS[t.tab]} `, style);
  }
  const sub = subject(s);
  const name = sub.kind === 'task' ? sub.task.id : sub.kind === 'session' ? sub.session.name : sub.kind === 'project' ? (sub.project?.id ?? 'all projects') : '';
  const lastTab = tabs[tabs.length - 1];
  const after = lastTab ? lastTab.x + lastTab.w + 2 : r.x + 2;
  const room = r.x + r.w - 2 - after;
  if (room > 6 && name) {
    const t = ` ${name} `;
    const w = Math.min(displayWidth(t), room);
    c.text(r.x + r.w - 1 - w, r.y, t, { fg: p.text, bold: true }, w);
  }
  if (s.tab === 'diff') { diffTab(ctx, r); return; }
  const w = r.w - 4;
  let lines: Line[];
  let head: Line | null = null;
  if (s.tab === 'terminal') ({ lines, head } = terminalLines(ctx, w));
  else if (s.tab === 'chat') lines = chatTab(ctx, w);
  else if (s.tab === 'logs') lines = logLines(ctx, w);
  else lines = infoLines(ctx, w);
  let y0 = r.y + 1;
  let viewH = r.h - 2;
  if (head) {
    let x = r.x + 2;
    for (const run of head) x += c.text(x, y0, run.text, run, r.x + r.w - 2 - x);
    y0 += 1;
    viewH -= 1;
  }
  // Chat and logs follow the newest line unless scrolled (detailScroll counts up from the bottom there).
  const tail = s.tab === 'chat' || s.tab === 'logs';
  const maxTop = Math.max(0, lines.length - viewH);
  const top = tail ? Math.max(0, maxTop - Math.min(s.detailScroll, maxTop)) : Math.min(s.detailScroll, maxTop);
  for (let i = 0; i < viewH && top + i < lines.length; i += 1) {
    let x = r.x + 2;
    for (const run of lines[top + i]!) x += c.text(x, y0 + i, run.text, run, r.x + r.w - 2 - x);
  }
  if (lines.length > viewH) {
    const t = ` ${top + 1}-${Math.min(lines.length, top + viewH)}/${lines.length} `;
    c.text(r.x + r.w - 1 - t.length, r.y + r.h - 1, t, { fg: p.muted });
  }
}

function elapsed(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m${String(s % 60).padStart(2, '0')}s`;
  return `${Math.floor(s / 3600)}h${String(Math.floor(s / 60) % 60).padStart(2, '0')}m`;
}

/** Which agent is doing what, for the scoped project. */
function progress(ctx: Ctx, r: Rect): void {
  const { c, p, s, now } = ctx;
  border(ctx, r, true);
  const rows = progressRows(s);
  c.text(r.x + 1, r.y, ` Progress · ${s.scope ?? 'All projects'} · ${rows.length} at work `, { fg: p.borderFocus, bold: true }, r.w - 2);
  const w = r.w - 4;
  if (rows.length === 0) {
    const text = s.agents === null ? 'loading…' : `No agent is working on ${s.scope ?? 'any project'}. Press 3 for tasks, n to start one.`;
    wrap(text, w).forEach((l, i) => c.text(r.x + 2, r.y + 2 + i, l, { fg: p.muted }, w));
    return;
  }
  const agentW = Math.min(40, Math.max(16, Math.floor(w * 0.3)));
  const titleW = Math.max(8, w - 11 - agentW - 8 - 2);
  const head: Style = { fg: p.accent, bold: true };
  c.text(r.x + 2, r.y + 1, `${pad('STATE', 11)}${pad('AGENT / MODEL', agentW)} ${pad('TASK', titleW)} ELAPSED`, head, w);
  const top = progressTop(s);
  for (let i = 0; i < progressViewRows(s.rows) && top + i < rows.length; i += 1) {
    const row = rows[top + i]!;
    const y = PROGRESS_ROW_Y + i * 2;
    const state = p[statusRole(row.status)];
    let x = r.x + 2;
    x += c.text(x, y, pad(`${statusGlyph(row.status, s.ascii)} ${statusLabel(row.status)}`, 11), { fg: state, bold: true });
    x += c.text(x, y, pad(row.agent, agentW), { fg: p.ready });
    x += c.text(x + 1, y, pad(row.title, titleW), { fg: p.text, bold: true }) + 2;
    c.text(x, y, row.startedAt === null ? '—' : elapsed(now - row.startedAt), { fg: p.waiting }, r.x + r.w - 2 - x);
    c.text(r.x + 4, y + 1, `${s.ascii ? '-' : '└'} ${row.activity || 'no activity recorded yet'}`, { fg: p.muted, italic: row.activity === '' }, w - 2);
    if (top + i === s.progressSel) {
      for (const dy of [0, 1]) c.paint(r.x + 1, y + dy, r.w - 2, ctx.noColor ? (dy === 0 ? { inverse: true } : {}) : { bg: p.selBg, fg: p.selFg });
    }
  }
}

function footer(ctx: Ctx, y: number): void {
  const { c, p, s } = ctx;
  for (const chip of footerChips(s)) {
    const k = keyLabel(chip.binding.keys[0] as string);
    c.text(chip.x, y, k, { fg: p.accent, bold: true });
    c.text(chip.x + k.length + 1, y, chip.binding.label, { fg: p.dim });
  }
}

function toast(ctx: Ctx): void {
  const { c, p, s, now } = ctx;
  if (s.toast === null || s.toast.until < now) return;
  const glyph = s.toast.tone === 'ok' ? '✔' : s.toast.tone === 'err' ? '✖' : 'ℹ';
  const fg = s.toast.tone === 'ok' ? p.done : s.toast.tone === 'err' ? p.failed : p.accent;
  const text = ` ${glyph} ${s.toast.text} `;
  const w = Math.min(displayWidth(text), s.cols - 4);
  const x = s.cols - w - 2;
  const y = s.rows - 2;
  c.fill(x, y, w, 1, { bg: p.surface });
  c.text(x, y, text, { fg, bg: p.surface, bold: true }, w);
}

function overlay(ctx: Ctx): void {
  const { c, p, s } = ctx;
  const geo = overlayGeometry(s);
  const o = s.overlay;
  if (geo === null || o === null) return;
  if (!ctx.noColor) for (let y = 0; y < s.rows; y += 1) c.paint(0, y, s.cols, { fg: p.muted, bold: false });
  const r = geo.rect;
  const box: Style = { bg: p.surface };
  c.fill(r.x, r.y, r.w, r.h, box);
  c.box(r.x, r.y, r.w, r.h, ctx.bFocus, { fg: p.borderFocus, bg: p.surface, bold: true });
  const title = o.kind === 'help' ? ' Help ' : o.kind === 'palette' ? ' Commands ' : o.kind === 'confirm' ? ` ${o.title} ` : ` ${o.form.title} `;
  c.text(r.x + 2, r.y, title, { fg: o.kind === 'confirm' && o.danger ? p.failed : p.borderFocus, bg: p.surface, bold: true }, r.w - 4);
  const closeX = r.x + r.w - 4;
  c.text(closeX, r.y, ' × ', { fg: p.dim, bg: p.surface });
  const S = (st: Style): Style => ({ bg: p.surface, ...st });
  const iw = r.w - 4;
  if (o.kind === 'help') {
    const lines = helpLines();
    const top = Math.min(o.scroll, Math.max(0, lines.length - geo.bodyH));
    for (let i = 0; i < geo.bodyH && top + i < lines.length; i += 1) {
      const l = lines[top + i]!;
      const y = geo.bodyY + i;
      if (l.heading) c.text(r.x + 2, y, l.heading, S({ fg: p.borderFocus, bold: true }), iw);
      else { c.text(r.x + 3, y, (l.key ?? '').padEnd(16), S({ fg: p.accent, bold: true }), 16); c.text(r.x + 20, y, l.text ?? '', S({ fg: p.text }), r.w - 22); }
    }
    c.text(r.x + 2, r.y + r.h - 2, `j/k scroll · Esc close   ${top + 1}-${Math.min(lines.length, top + geo.bodyH)}/${lines.length}`, S({ fg: p.muted }), iw);
    return;
  }
  if (o.kind === 'palette') {
    c.text(r.x + 2, r.y + 1, ': ', S({ fg: p.accent, bold: true }));
    c.text(r.x + 4, r.y + 1, `${o.text}▏`, S({ fg: p.text }), iw - 2);
    for (let x = r.x + 1; x < r.x + r.w - 1; x += 1) c.set(x, r.y + 2, ctx.b.h, S({ fg: p.border }));
    const cmds = paletteCommands(s, o.text);
    if (cmds.length === 0) c.text(r.x + 2, geo.bodyY, 'no matching command', S({ fg: p.muted }), iw);
    for (const it of geo.items) {
      const b = cmds[it.index]!;
      // A key shows only where pressing it works; "anywhere" commands from another panel run from here without one.
      const k = activeScopes(s).includes(b.scope) ? (b.keys.map(keyLabel)[0] ?? '') : '';
      c.text(r.x + 2, it.y, b.label, S({ fg: p.text, bold: true }), 22);
      c.text(r.x + 25, it.y, b.help, S({ fg: p.dim }), iw - 30);
      c.text(r.x + r.w - 2 - k.length, it.y, k, S({ fg: p.accent }));
      if (it.index === o.idx) c.paint(r.x + 1, it.y, r.w - 2, ctx.noColor ? { inverse: true } : { bg: p.selBg, fg: p.selFg });
    }
    return;
  }
  if (o.kind === 'confirm') {
    o.lines.forEach((l, i) => c.text(r.x + 2, r.y + 2 + i, l, S({ fg: i === 0 ? p.text : p.dim, bold: i === 0 }), iw));
    for (const b of geo.buttons) {
      const label = b.id === 'confirm' ? (o.danger ? '[ y  Yes, do it ]' : '[ y  Confirm ]') : '[ n  Cancel ]';
      c.text(b.x, b.y, label, S({ fg: b.id === 'confirm' ? (o.danger ? p.failed : p.done) : p.dim, bold: true }));
    }
    return;
  }
  const f = o.form;
  for (const g of geo.fields) {
    const fld = f.fields[g.index]!;
    const focused = f.focus === g.index;
    const lab: Style = S({ fg: focused ? p.borderFocus : p.dim, bold: focused });
    if (fld.kind === 'check') {
      c.text(r.x + 2, g.y, `[${fld.value === 'true' ? 'x' : ' '}] ${fld.label}`, lab, iw);
      if (focused) c.text(r.x + r.w - 18, g.y, 'Space toggles', S({ fg: p.muted }));
      continue;
    }
    if (fld.kind === 'select') {
      const opts = fld.options ?? [];
      c.text(r.x + 2, g.y, fld.label.padEnd(14), lab, 14);
      const val = fld.value === '' ? (fld.placeholder ?? '—') : fld.value;
      c.text(r.x + 17, g.y, `‹ ${val} ›`, S({ fg: p.text, bold: focused, ...(focused && !ctx.noColor ? { bg: p.selBgDim } : {}) }), iw - 30);
      c.text(r.x + r.w - 2 - 16, g.y, opts.length > 1 ? `←/→ ${opts.length} options` : '', S({ fg: p.muted }), 16);
      continue;
    }
    c.text(r.x + 2, g.y, fld.label, lab, iw);
    if (fld.hint) c.text(r.x + 3 + displayWidth(fld.label), g.y, `— ${fld.hint}`, S({ fg: p.muted }), Math.max(0, iw - displayWidth(fld.label) - 2));
    const inputStyle: Style = S({ fg: fld.value === '' ? p.muted : p.text, ...(focused && !ctx.noColor ? { bg: p.selBgDim } : {}) });
    c.fill(r.x + 2, g.y + 1, iw, 1, inputStyle);
    const shown = fld.value === '' && !focused ? (fld.placeholder ?? '') : fld.value;
    const tailW = iw - 3;
    const vis = displayWidth(shown) > tailW ? `…${shown.slice(-(tailW - 1))}` : shown;
    const used = c.text(r.x + 3, g.y + 1, vis, inputStyle, tailW);
    if (focused) c.text(r.x + 3 + used, g.y + 1, '▏', S({ fg: p.accent, bold: true, ...(ctx.noColor ? {} : { bg: p.selBgDim }) }));
  }
  for (const it of geo.items) {
    const sug = f.suggestions[it.index] ?? '';
    c.text(r.x + 4, it.y, sug, S({ fg: p.dim }), iw - 2);
    if (it.index === f.sugIdx) c.paint(r.x + 3, it.y, iw - 1, ctx.noColor ? { inverse: true } : { bg: p.selBg, fg: p.selFg });
  }
  if (f.error) c.text(r.x + 2, r.y + r.h - 3, `✖ ${f.error}`, S({ fg: p.failed, bold: true }), iw);
  const n = f.fields.length;
  for (const b of geo.buttons) {
    const focused = (b.id === 'submit' && f.focus === n) || (b.id === 'cancel' && f.focus === n + 1);
    const label = b.id === 'submit' ? `[ ${f.busy ? 'working…' : f.submitLabel} ]` : '[ Cancel ]';
    c.text(b.x, b.y, label, S({ fg: b.id === 'submit' ? p.done : p.dim, bold: true, ...(focused ? (ctx.noColor ? { inverse: true } : { bg: p.selBg, fg: p.selFg }) : {}) }));
  }
  c.text(r.x + 2, r.y + r.h - 2, 'Tab next · ⏎ next/submit · ^S submit · Esc', S({ fg: p.muted }), Math.max(0, (geo.buttons[0]?.x ?? r.x + r.w) - r.x - 4));
}

/** Paint the whole screen. */
export function paintWorkspace(s: WsState, now: number): Canvas {
  const p = wsPalette(s.theme, s.depth);
  const c = new Canvas(Math.max(20, s.cols), Math.max(8, s.rows), p.canvas === undefined ? {} : { fg: p.text, bg: p.canvas });
  const noColor = s.depth === 'none';
  const b = s.ascii ? ASCII : ROUND;
  const ctx: Ctx = { c, p, s, now, noColor, b, bFocus: s.ascii ? ASCII : noColor ? HEAVY : ROUND };
  const lay = computeLayout(s);
  header(ctx);
  if (s.progress) progress(ctx, { x: 0, y: 1, w: c.cols, h: c.rows - 2 });
  else {
    for (const id of PANELS) { const r = lay.panels[id]; if (r) panel(ctx, id, r); }
    if (lay.detail) detail(ctx, lay.detail, lay.tabs);
  }
  footer(ctx, lay.footerY);
  toast(ctx);
  overlay(ctx);
  return c;
}
