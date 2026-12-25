// tui-agents-command-center: every screen paints inside its size, panels never
// overlap, the prototype's text is present, and every theme/depth renders.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CONN_TABS, SCREENS, SET_TABS } from './store.ts';
import type { ScreenId, WsState } from './store.ts';
import { paintWorkspace } from './render.ts';
import { agentsGeo, centerGeo, chatGeo, footerChips, hitTest, tableGeo } from './layout.ts';
import type { Rect } from './layout.ts';
import { displayWidth } from '../model.ts';
import { busyState } from './fixture.test-helper.ts';
import { vaultForm } from './forms.ts';

const SIZES: Array<[number, number]> = [[80, 24], [120, 30], [200, 60]];
const text = (s: WsState): string => paintWorkspace(s, Date.now()).lines().join('\n');
const overlaps = (a: Rect, b: Rect): boolean => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
function rects(s: WsState): Rect[] {
  if (s.screen === 'agents') { const g = agentsGeo(s); return [g.list, g.comp, g.pane?.rect ?? null].filter((r): r is Rect => r !== null); }
  if (s.screen === 'center') { const g = centerGeo(s); return [...g.tiles, g.tasks, g.providers, g.specs, g.needs, g.activity, g.quality].filter((r): r is Rect => r !== null && r !== undefined); }
  if (s.screen === 'chat') { const g = chatGeo(s); return [g.list, g.conv, g.rail].filter((r): r is Rect => r !== null); }
  const g = tableGeo(s);
  return [g.list, g.detail].filter((r): r is Rect => r !== null);
}
const variants = (): Array<Partial<WsState>> => [
  ...SCREENS.map((x) => ({ screen: x.id as ScreenId })),
  { screen: 'agents', agentFocus: 'pane' },
  ...CONN_TABS.map((t) => ({ screen: 'conn' as const, connTab: t })),
  ...SET_TABS.map((t) => ({ screen: 'settings' as const, setTab: t })),
];

test('every screen and tab paints exactly rows × cols at 80×24, 120×30 and 200×60, panels inside the body and apart', () => {
  for (const [cols, rows] of SIZES) {
    for (const v of variants()) {
      const s = busyState({ cols, rows, ...v });
      const lines = paintWorkspace(s, Date.now()).lines();
      const tag = `${cols}x${rows} ${JSON.stringify(v)}`;
      assert.equal(lines.length, rows, tag);
      for (const l of lines) assert.ok(displayWidth(l) <= cols, `${tag}: ${l}`);
      const rs = rects(s);
      for (const r of rs) assert.ok(r.x >= 0 && r.y >= 1 && r.x + r.w <= cols && r.y + r.h <= rows - 1, `${tag}: ${JSON.stringify(r)} outside`);
      for (let i = 0; i < rs.length; i += 1) for (let j = i + 1; j < rs.length; j += 1) assert.ok(!overlaps(rs[i]!, rs[j]!), `${tag}: ${JSON.stringify(rs[i])} overlaps ${JSON.stringify(rs[j])}`);
      const chips = footerChips(s).chips;
      for (let i = 1; i < chips.length; i += 1) assert.ok(chips[i]!.x > chips[i - 1]!.x + chips[i - 1]!.w, `${tag}: footer chips overlap`);
    }
  }
});

test('F1 Agents shows the prototype: spaced wordmark, list legend, computer, pane tabs, Ponytail bar, stats and input', () => {
  const t = text(busyState({ cols: 200, rows: 50, agentFocus: 'pane' }));
  for (const want of ['D E V W E F T', 'v0.9.0', 'devweft ⎇ main', '◐ 1 working', 'free route', 'computer', 'cpu', 'mem', 'disk', 'net',
    'FOCUS', 'Chat', 'Raw CLI ctrl+t', 'Diff ctrl+d', 'Info', 'focused · ctrl+q back · ctrl+r review',
    '◆ Ponytail', '[ full ]', 'lite', 'ultra', '(local)', 'review', 'audit', 'debt', 'ctrl+p cycle',
    'task', 'tokens', 'agent time', 'tests', 'cost', 'Message login…', '(Enter send · Shift+Enter new line)', '/brs /spec /tasks /model',
    '› todo-app', 'no agents', 'Focused']) assert.ok(t.includes(want), want);
});

test('computer panel shows a swap gauge when swap exists, and says jobs wait under high pressure (memory-pressure-gate)', () => {
  const base = busyState({ cols: 200, rows: 50 });
  const sys = { ...base.sys!, swap: 78, swapUsedMb: 6353, swapTotalMb: 8191, pressure: 'high' as const };
  const t = text({ ...base, sys });
  assert.ok(t.includes('swap'), 'swap row');
  assert.ok(t.includes('78% jobs wait'), 'swap value and pressure note');
  assert.ok(text({ ...base, sys: { ...sys, pressure: 'normal' } }).includes('78% 6/8G'), 'sizes when pressure is normal');
  assert.ok(!text(base).includes('swap'), 'no swap row without swap');
});

test('F2 Command Center: breadcrumb, KPI tiles, tasks, needs you, activity, providers, specs and quality stack', () => {
  const t = text(busyState({ screen: 'center', cols: 200, rows: 50 }));
  for (const want of ['›  devweft  ›  Command Center', '● live', 'RUNNING', 'IN REVIEW', 'READY', 'NEEDS INPUT', 'DONE TODAY', 'FIRST-PASS', 'FREE QUOTA',
    'of 3 worker slots', 'Tasks', 'Needs you', 'Review “Fix settings form”', 'a approve', 'fill in', 'Activity', 'Providers', 'Specs', 'Quality stack', 'Ponytail']) assert.ok(t.includes(want), want);
  // never invented: no first-pass and no quota data ⇒ a dash
  assert.match(t, /FIRST-PASS[\s│]+[\s\S]*—/);
});

test('F3 Chat & spec, F4 and F5 tabs show their titles', () => {
  const chat = text(busyState({ screen: 'chat', cols: 120, rows: 30, chats: [] }));
  for (const want of ['Chats', 'Spec', 'BRS', 'OpenSpec', 'Tasks', 'b · /brs']) assert.ok(chat.includes(want), want);
  const conn = text(busyState({ screen: 'conn', cols: 120, rows: 30 }));
  for (const want of ['Providers', 'Accounts', 'Agents', 'Models', 'Vault']) assert.ok(conn.includes(want), want);
  const set = text(busyState({ screen: 'settings', setTab: 'about', cols: 200, rows: 30 }));
  for (const want of ['Settings', 'Security', 'Device', 'Local models', 'Plugins', 'Knowledge', 'Recipes', 'Setup', 'About']) assert.ok(set.includes(want), want);
});

test('light theme, 256/16/no colour and ASCII all render; ASCII uses no box-drawing glyphs', () => {
  for (const over of [{ theme: 'light' }, { theme: 'high-contrast' }, { depth: '256' }, { depth: '16' }, { depth: 'none' }] as Array<Partial<WsState>>) {
    for (const v of variants()) assert.equal(paintWorkspace(busyState({ ...over, ...v }), 0).lines().length, 30);
  }
  const ascii = text(busyState({ ascii: true, depth: 'none', agentFocus: 'pane' }));
  assert.doesNotMatch(ascii, /[╭╮╰╯│─]/);
  assert.ok(ascii.includes('* Ponytail'));
});

test('the wordmark is a per-letter gradient only in dark truecolor', () => {
  const fgOf = (s: WsState): Array<string | undefined> => paintWorkspace(s, 0).runs()[0]!.flatMap((r) => [...r.text].map(() => r.fg)).slice(1, 14).filter((_, i) => i % 2 === 0);
  const dark = fgOf(busyState({}));
  assert.equal(new Set(dark).size, 7);
  assert.equal(dark[0], '#80B2FF');
  assert.equal(dark[6], '#14B8A6');
  assert.equal(new Set(fgOf(busyState({ depth: '256' }))).size, 1);
});

test('a vault secret is masked in the form overlay', () => {
  const f = vaultForm();
  const form = { ...f, fields: f.fields.map((x) => (x.key === 'secret' ? { ...x, value: 'sk-live-ABC123' } : x)) };
  const t = text(busyState({ screen: 'conn', connTab: 'vault', overlay: { kind: 'form', form } }));
  assert.ok(!t.includes('sk-live-ABC123'));
  assert.ok(t.includes('•••••••••••••'));
});

test('hitTest: pane tabs, Ponytail levels and buttons, footer chips and table tabs are clickable', () => {
  const s = busyState({ cols: 200, rows: 50, agentFocus: 'pane' });
  const g = agentsGeo(s).pane!;
  for (const t of g.tabs) assert.deepEqual(hitTest(s, t.x, g.tabsY), { kind: 'pane-tab', tab: t.tab });
  for (const l of g.levels) assert.deepEqual(hitTest(s, l.x, g.ptY!), { kind: 'level', level: l.level });
  assert.deepEqual(g.buttons.map((b) => (hitTest(s, b.x + 1, g.ptY!) as { id: string }).id), ['pt.review', 'pt.audit', 'pt.debt']);
  for (const c of footerChips(s).chips) assert.equal((hitTest(s, c.x, s.rows - 1) as { binding: { id: string } }).binding.id, c.binding.id);
  const t = busyState({ screen: 'settings', cols: 120, rows: 30 });
  for (const tab of tableGeo(t).tabs) assert.deepEqual(hitTest(t, tab.x + 1, 1), { kind: 'table-tab', tab: tab.tab });
});

test('F2 Activity hides background housekeeping so task events stay visible', () => {
  const s = busyState({ screen: 'center', cols: 200, rows: 50 });
  const now = Date.now();
  s.events = [
    { id: 901, projectId: null, taskId: 't1', kind: 'transition', text: '✓ t1 integrated into ai/integration', at: now - 2000 },
    ...Array.from({ length: 30 }, (_, i) => ({ id: 902 + i, projectId: null, taskId: null, kind: i % 2 ? 'knowledge.synced' : 'queue-reconciled', text: i % 2 ? '· knowledge index refreshed' : '· queue reconciled', at: now - 1000 + i })),
  ];
  const t = text(s);
  assert.ok(t.includes('t1 integrated into ai/integration'));
  assert.ok(!t.includes('knowledge index refreshed') && !t.includes('queue reconciled'));
});

test('F3 a multi-line chat message shows all its lines (up to 3), not only the last', () => {
  const t = text(busyState({ screen: 'chat', cols: 160, rows: 40, chatFocus: 'input', chatInput: 'line one\nline two' }));
  assert.ok(t.includes('line one') && t.includes('line two'));
});

test('SCR-13 DEVWEFT_ASCII folds every status glyph and box line to ASCII', async () => {
  for (const screen of ['agents', 'center', 'chat', 'conn', 'settings'] as const) {
    const lines = paintWorkspace(busyState({ screen, cols: 120, rows: 30, ascii: true }), 0).lines();
    const glyphs = lines.join('\n').match(/[◆◐●○✓✔✖⏎⇅▸▶›❯↳╭╮╰╯│─━▎]/g);
    assert.equal(glyphs, null, `${screen}: ${glyphs?.slice(0, 8).join(' ')}`);
  }
});
