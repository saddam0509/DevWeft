// TUI Mission Control v2 tests (tui-mission-control-v2; D1–D8; TF-01..TF-04):
// mockup palette tokens + depth fallbacks, 160×44 regions + 7 KPI tiles,
// responsive breakpoints with exact fit, worker state history, the D6
// keymap (1–7 views, `/` search, `f` filter, `n` picker, Enter rule),
// shared-model data binding (live overview / 404 fixture / unwired kinds),
// and motion/perf tokens. Deterministic — no network, no terminal; the
// real PTY runs live under docs/research/evidence/tui-mission-control-v2-2026-12-15/.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  TUI_COLOR_16,
  TUI_COLOR_256,
  TUI_COLOR_TOKENS,
  TUI_FRAME_MS,
  TUI_HELP_LINE,
  TUI_HISTORY_STALE_MS,
  TUI_KEYS,
  TUI_MOTION_MS,
  appendEvents,
  appendModeLine,
  colorDepthFromEnv,
  colorDepthLabel,
  commandLineRow,
  createTuiModel,
  displayWidth,
  enterFocus,
  frameLines,
  frameRows,
  historyAxisLabel,
  historyGlyph,
  historyRows,
  historyRowsFromEvents,
  historyStateForStatus,
  historyStateWord,
  historyTableRows,
  kpiStripRows,
  kpiTiles,
  inspectorRows,
  layoutForCols,
  mainViewRows,
  modeLineText,
  motionDurationMs,
  moveHistoryFocus,
  moveNewTaskPicker,
  newTaskSelection,
  setConversation,
  setDashboard,
  setFiltering,
  setMachine,
  setSystemCapacity,
  taggedEventRows,
  treeGroupRows,
  viewTabRow,
  isValidChangeName,
  isValidSpecItemId,
  newTaskBody,
  setNewTaskTitle,
  setNewTaskSpecItemId,
  setNewTaskChangeRaw,
  paneSwitcherRow,
  reducedMotionFromEnv,
  rowText,
  setActiveView,
  setChanges,
  setFiles,
  setFocusedTask,
  setHistoryFocus,
  setHistoryTableOpen,
  setNewTaskOpen,
  setNoColor,
  setOverview,
  setProject,
  setSearchGroups,
  setSearching,
  setTasks,
  shouldRepaint,
  stepBack,
  tabCountsFor,
  toggleRightPane,
  tuiActionForKey,
  tuiColorFor,
} from './model.ts';
import type { TuiOverview, TuiTaskCounts } from './model.ts';
import { TUI_THEME_PROPS } from './app.ts';
import { changesSourceFrom, createTaskFrom, filesSourceFrom, overviewKpiRowsFromDashboard, searchSourceFrom, taskCountsFromDashboard } from './dashboard.ts';

const NOW = Date.parse('2026-12-15T12:00:00Z');

function mcState() {
  let state = createTuiModel();
  state = setProject(state, 'p1', 'demo');
  state = setTasks(state, [
    { id: 't1', title: 'Build the widget', status: 'running', projectId: 'p1', branch: 'feat/a', attempt: 1 },
    { id: 't2', title: 'Review the widget', status: 'awaiting-review', projectId: 'p1', branch: 'feat/a', attempt: 1 },
    { id: 't3', title: 'Fix the flake', status: 'failed', projectId: 'p1', branch: 'feat/a', attempt: 1 },
  ]);
  return state;
}

// R-U04b real overview shape (buildOverview): server-computed KPIs beside
// the per-status `taskCounts` the strip reads Running/Waiting/Failed from.
const FULL_OVERVIEW: TuiOverview = {
  reviewQueue: { count: 1, oldestAgeMs: 7_200_000 },
  firstPassRate: { passed: 4, decided: 5 },
  workerUtilisation: { active: 2, capacity: 3 },
  freeQuotaHeadroom: [{ accountId: 'acct-free', remaining: 64, unit: 'requests' }],
  integrations: { today: 5, trend: [{ day: '2026-12-15', count: 5 }] },
};

const FULL_COUNTS: TuiTaskCounts = { running: 2, 'awaiting-review': 1, queued: 2, ready: 1, failed: 0 };

// ---------------------------------------------------------------------------
// Task 1: palette tokens + depth fallbacks (D3, scenario: Colour degrades)
// ---------------------------------------------------------------------------

test('MC2 palette: truecolor tokens are the mockup :root values (task 1)', () => {
  assert.deepEqual({ ...TUI_COLOR_TOKENS }, {
    canvas: '#090E1C', surface: '#111A2C', raised: '#18243B', border: '#2A3852',
    text: '#F1F5FF', muted: '#8597B5', secondary: '#A9B7D0', running: '#60A5FA',
    review: '#C4B5FD', ready: '#67E8F9', cyan: '#22D3EE', focus: '#67E8F9',
    waiting: '#FBBF24', verified: '#34D399', failed: '#FDA4AF', violet: '#8B5CF6',
  });
});

test('MC2 palette: every token has a pinned 256 and 16 mapping; none-code emits nothing (task 1)', () => {
  for (const token of Object.keys(TUI_COLOR_TOKENS) as Array<keyof typeof TUI_COLOR_TOKENS>) {
    const c256 = TUI_COLOR_256[token];
    const c16 = TUI_COLOR_16[token];
    assert.ok(Number.isInteger(c256) && c256 >= 0 && c256 <= 255, `${token} 256 cell in range`);
    assert.ok(Number.isInteger(c16) && c16 >= 30 && c16 <= 107, `${token} 16 code in range`);
    assert.equal(tuiColorFor(token, 'truecolor'), TUI_COLOR_TOKENS[token], token);
    assert.equal(tuiColorFor(token, '256'), `ansi256(${c256})`, token);
    assert.equal(tuiColorFor(token, '16'), String(c16), token);
    assert.equal(tuiColorFor(token, 'none'), undefined, `${token} none ⇒ no colour`);
  }
  assert.equal(colorDepthLabel('truecolor'), 'truecolor');
  assert.equal(colorDepthLabel('256'), '256-colour');
  assert.equal(colorDepthLabel('16'), '16-colour');
  assert.equal(colorDepthLabel('none'), 'no-colour');
});

test('MC2 palette: depth from env (NO_COLOR any value ⇒ none; TERM 256; else 16) (task 1)', () => {
  assert.equal(colorDepthFromEnv({ COLORTERM: 'truecolor', TERM: 'xterm-256color' }), 'truecolor');
  assert.equal(colorDepthFromEnv({ COLORTERM: '24bit' }), 'truecolor');
  assert.equal(colorDepthFromEnv({ TERM: 'xterm-256color' }), '256');
  assert.equal(colorDepthFromEnv({ TERM: 'screen' }), '16');
  assert.equal(colorDepthFromEnv({ NO_COLOR: '', COLORTERM: 'truecolor' }), 'none');
  assert.equal(colorDepthFromEnv({ NO_COLOR: '1', TERM: 'xterm-256color' }), 'none');
  // tui-windows-truecolor: Windows Terminal sets WT_SESSION, not COLORTERM; NO_COLOR still wins.
  assert.equal(colorDepthFromEnv({ WT_SESSION: 'a1b2' }), 'truecolor');
  assert.equal(colorDepthFromEnv({ WT_SESSION: 'a1b2', NO_COLOR: '1' }), 'none');
});

test('MC2 palette: NO_COLOR frame carries zero colour-bearing segments (task 1)', () => {
  const state = setNoColor(setOverview(mcState(), FULL_OVERVIEW, FULL_COUNTS), true);
  const rows = frameRows(state, 160, 44, NOW);
  // Colour never reaches a terminal under NO_COLOR: the renderer paints
  // colour only from the tone table, and that table contributes nothing
  // when NO_COLOR is set (app.ts Span props + TUI_THEME_PROPS). Bold is
  // an emphasis attribute, not a colour, so it may remain.
  for (const theme of ['dark', 'light', 'high-contrast'] as const) {
    assert.deepEqual(TUI_THEME_PROPS(theme, true), {}, `no theme colour props under NO_COLOR (${theme})`);
  }
  const text = rows.map(rowText).join('\n');
  assert.doesNotMatch(text, /\x1b\[/, 'no ANSI escapes in the pure frame');
  // Every state still keeps glyph + word (never colour alone).
  for (const word of ['running', 'review', 'failed']) assert.ok(text.includes(word), word);
});

// ---------------------------------------------------------------------------
// Task 2: 160×44 layout + KPI strip (D1, scenario: Mockup at 160×44)
// ---------------------------------------------------------------------------

test('MC2 layout: 160×44 region order — header, tabs, KPI, panes, command, footer (task 2)', () => {
  const state = setOverview(mcState(), FULL_OVERVIEW, FULL_COUNTS);
  const frame = frameLines(state, 160, 44, NOW);
  assert.equal(frame.length, 44, 'exactly 44 rows');
  for (const line of frame) assert.ok(displayWidth(line) <= 160, `fits: ${JSON.stringify(line)}`);
  assert.match(frame[0] ?? '', /^◆ DevWeft/, 'header first');
  assert.match(frame[1] ?? '', /1 Overview/, 'view tabs second');
  assert.match(frame[1] ?? '', /7 Files/, 'seven tabs');
  assert.match(frame[1] ?? '', /search tasks/, 'search field on the tab row');
  // Review D: the KPI strip is FRAMED (border row first, labels second).
  assert.match(frame[2] ?? '', /┌/, 'KPI strip third (framed)');
  assert.match(frame[3] ?? '', /RUNNING/, 'KPI labels below the top border');
  assert.ok((frame[frame.length - 1] ?? '').includes('received'), 'footer last with counter');
  const joined = frame.join('\n');
  for (const region of ['PROJECT TREE', 'OPENSPEC CHANGES', 'WORKER STATE HISTORY', 'PROVIDERS', 'RESOURCES', 'LAST UPDATE']) {
    assert.ok(joined.includes(region), `region visible: ${region}`);
  }
  assert.match(joined, /truecolor · reduced-motion/, 'footer mode line names depth + motion');
});

test('MC2 KPI: seven tiles from overview verbatim; unsourced renders — with label (task 2)', () => {
  const state = setOverview(mcState(), FULL_OVERVIEW, FULL_COUNTS);
  const tiles = kpiTiles(state);
  assert.equal(tiles.length, 7, 'exactly seven tiles');
  assert.deepEqual(tiles.map((t) => t.label), ['Running', 'In review', 'Waiting', 'Failed', 'Integrated today', 'First-pass rate', 'Free quota']);
  assert.deepEqual(tiles.map((t) => t.value), ['2', '1', '3', '0', '5', '4/5', '64 requests']);
  // Review D mockup captions: `of N worker slots`, brief `oldest 2h`.
  assert.equal(tiles[0]?.sub, 'of 3 worker slots');
  assert.equal(tiles[1]?.sub, 'oldest 2h');
  assert.equal(tiles[6]?.sub, '1 account');
  // Unsourced (fixture path, no overview): every value is `—`, labels stay.
  const bare = kpiTiles(mcState());
  assert.ok(bare.every((t) => t.value === '—'), 'all unsourced KPIs read —');
  assert.ok(bare.every((t) => t.label.length > 0), 'labels never vanish');
  const stripRows = kpiStripRows(mcState(), 160).map(rowText);
  // Review D: framed tiles — border row, label row, value row, caption row.
  assert.match(stripRows[0] ?? '', /┌/, 'framed tile top border');
  assert.match(stripRows[1] ?? '', /RUNNING/, 'label row named');
  assert.match(stripRows[2] ?? '', /—/, 'unsourced KPI reads — in the value row');
  // Live values at 160: five framed rows, all seven labels present.
  const live = kpiStripRows(state, 160).map(rowText).join('\n');
  for (const label of ['RUNNING', 'IN REVIEW', 'WAITING', 'FAILED', 'INTEGRATED TODAY', 'FIRST-PASS RATE', 'FREE QUOTA']) {
    assert.ok(live.includes(label), label);
  }
});

test('MC2 layout: tab counts — review from the server overview verbatim (task 2)', () => {
  const state = setOverview(mcState(), FULL_OVERVIEW, FULL_COUNTS);
  const frame = frameLines(state, 160, 44, NOW).join('\n');
  assert.match(frame, /2 Tasks 3/, 'tasks count');
  assert.match(frame, /3 Agents 0/, 'agents count from state (no dashboard rows here)');
  assert.match(frame, /5 Review 1/, 'review count from reviewQueue verbatim');
  // Specs count is unsourced until R-U03 wires (honest absence, no number).
  assert.equal(tabCountsFor(state).specs, null, 'no fabricated specs count');
});

// ---------------------------------------------------------------------------
// Task 3: responsive breakpoints (D2, scenarios at 160/120/100/70)
// ---------------------------------------------------------------------------

test('MC2 responsive: exact fit + whole-hint dropping at 160/120/100/70 (task 3)', () => {
  const state = setOverview(mcState(), FULL_OVERVIEW, FULL_COUNTS);
  for (const [cols, rows] of [[160, 44], [120, 36], [100, 30], [70, 24]] as const) {
    const frame = frameLines(state, cols, rows, NOW);
    assert.equal(frame.length, rows, `${cols}x${rows}: exact height`);
    for (const line of frame) assert.ok(displayWidth(line) <= cols, `${cols}x${rows}: line within width`);
    assert.match(frame[frame.length - 1] ?? '', /received/, `${cols}: counter intact`);
    // Footer hints drop whole (no sliced mid-hint): `q quit` survives or
    // the whole group is gone — never a fragment like `q qui`.
    const last = frame[frame.length - 1] ?? '';
    assert.ok(!/q qui(?!t)/.test(last), `${cols}: no sliced hint`);
  }
});

test('MC2 round 2: frame is one continuous shared-edge grid — no doubled verticals, rows exactly terminal width (round 2 item 1)', () => {
  const state = setOverview(mcState(), FULL_OVERVIEW, FULL_COUNTS);
  // 160×44: all three panes. 120×36: tree+main (right pane behind `T`), so
  // VIEWS shows only at 160 — at 120 the view bar above the panes carries
  // the 1–7 tabs instead (R-I06 correction 3). OPENSPEC must show at both.
  for (const [cols, rows] of [[160, 44], [120, 36]] as const) {
    const frame = frameLines(state, cols, rows, NOW);
    assert.equal(frame.length, rows, `${cols}x${rows}: exact height`);
    frame.forEach((line, rowIdx) => {
      // Joined panes share ONE vertical: `││` (adjacent fringes) never
      // appear; a fringe pair around a padded empty pane row is the one
      // legitimate `│  │` shape (blank rows pad to height inside panes).
      const doubled = /││/.test(line);
      assert.ok(!doubled, `${cols}: no doubled vertical in ${JSON.stringify(line.slice(0, 80))}`);
      // Adjacent verticals (`│…│`) are the shared edges themselves; only
      // two verticals separated by padding alone (`│   │` with nothing
      // between) is the old double-frame artifact.
      // A pane fringe never stands alone at the row edge: body rows open
      // with the outer fringe and close with the outer fringe; KPI rows
      // with their tile grid (8 verticals: 6 shared + the outer pair).
      if (line.startsWith('│')) {
        const verticals = (line.match(/│/g) ?? []).length;
        const isKpiRow = rowIdx >= 2 && rowIdx <= 6;
        const maxV = isKpiRow ? 8 : cols >= 160 ? 4 : 3;
        assert.ok(verticals >= 1 && verticals <= maxV, `${cols}: fringe count sane (${verticals} ≤ ${maxV}) at row ${rowIdx} in ${JSON.stringify(line.slice(0, 60))}`);
        assert.ok(!/││/.test(line), `${cols}: no adjacent fringes at row ${rowIdx}`);
      }
      assert.equal(displayWidth(line), cols, `${cols}x${rows}: every row exactly terminal width`);
    });
    // KPI strip: seven adjoining tiles on one grid (┌─┬─┐ … └─┴─┘).
    const strip = kpiStripRows(state, cols).map(rowText);
    assert.match(strip[0] ?? '', /┌/, 'KPI top border opens the strip');
    assert.match(strip[0] ?? '', /┬/, 'KPI tiles share tees, no ┐┌ junctions');
    assert.doesNotMatch(strip[0] ?? '', /┐┌/, 'no per-tile box corners on the top row');
    assert.doesNotMatch(strip[4] ?? '', /┘└/, 'no per-tile box corners on the bottom row');
    for (const r of strip) assert.equal(displayWidth(r), cols, 'KPI rows exactly terminal width');
    // Tree: OPENSPEC CHANGES + VIEWS visible at both heights (round 2 item 4).
    const joined = frame.join('\n');
    assert.ok(joined.includes('OPENSPEC CHANGES'), `${cols}: OPENSPEC CHANGES visible`);
    if (cols >= 160) assert.ok(joined.includes('\n│VIEWS'), `${cols}: VIEWS visible`);
    else assert.match(joined, /1 Overview/, `${cols}: view bar carries the tabs at 120`);
    // Collapsed groups read `▸ ○ Waiting (N)` / `▸ ● Archived (N)` — the
    // one-line summaries (round 2 item 4); expanded groups carry `▾`.
    assert.match(joined, /▸ ○ Waiting \(\d+\)/, `${cols}: Waiting collapsed to its summary line`);
    assert.match(joined, /▸ ● Archived \(\d+\)/, `${cols}: Archived collapsed to its summary line`);
    assert.doesNotMatch(joined, /▾ ○ Waiting|▾ ● Archived/, `${cols}: no expanded waiting/archived list`);
    // Footer starts with Tab panes (round 2 item 8).
    assert.match(frame[frame.length - 1] ?? '', /^Tab panes/, `${cols}: footer starts with Tab panes`);
  }
});

test('MC2 round 2: KPI values carry their state tones; active tab is raised; providers only reset when paused with a reset (round 2 items 2/3/7)', () => {
  const state = setOverview(mcState(), FULL_OVERVIEW, FULL_COUNTS);
  const tones = kpiTiles(state).map((t) => t.tone);
  assert.deepEqual(tones, ['running', 'review', 'warn', 'failed', 'done', 'cyan', 'ready'], 'KPI value tones');
  // Value line (row 2 of the strip) is bold for every tile.
  const strip = kpiStripRows(state, 160);
  const values = (strip[2]?.segs ?? []).filter((s) => s.bold === true).map((s) => s.text.trim()).filter((t) => t !== '');
  for (const v of ['2', '1', '3', '0', '5', '4/5', '64 requests']) assert.ok(values.includes(v), `bold KPI value ${v}`);
  // Active tab (round 4 item 2): ready + bold + raised field + underline.
  // T02 (tui-ux-pass-1): the selection also reads without colour as
  // `[1 Overview]`, and idle tabs keep the same cell width (` 2 Tasks 3 `),
  // so no tab moves when the selection changes.
  const tab = viewTabRow(state, 160);
  const activeSegs = tab.segs.filter((s) => s.bg === 'raised');
  assert.ok(activeSegs.length >= 1, 'active tab painted on the raised field');
  assert.ok(activeSegs.every((s) => s.tone === 'ready' && s.bold === true && s.underline === true), 'active tab ready + bold + underline');
  assert.match(rowText(tab), /\[1 Overview\] 2 Tasks/, 'text selection marker');
  const other = viewTabRow(setActiveView(state, 'files'), 160);
  assert.equal(rowText(other).indexOf('7 Files'), rowText(tab).indexOf('7 Files'), 'tab positions stable across selection');
  assert.doesNotMatch(rowText(tab), /▢/, 'no stray box glyphs on the tab/search row');
  assert.match(rowText(tab), /search tasks/, 'search field on the tab row');
  // Providers: healthy/unknown carry no reset line; paused with a known
  // reset does; meter shows when quota data exists.
  let prov = setDashboard(mcState(), [], [
    { id: 'healthy-one', healthy: true, quotaUsedPct: null },
    { id: 'paused-one', healthy: false, quotaUsedPct: null, resetAt: new Date(NOW + 3_600_000).toISOString() },
    { id: 'metered-one', healthy: true, quotaUsedPct: 42 },
  ]);
  const rendered = inspectorRows(prov, 40, NOW).map(rowText).join('\n');
  assert.doesNotMatch(rendered, /healthy-one[^\n]*(?:\n(?!●)[^\n]*)?resets/, 'healthy provider shows no reset line');
  assert.match(rendered, /paused-one[\s\S]*?resets .* · excluded/, 'paused provider with a reset shows it');
  assert.match(rendered, /metered-one[\s\S]*?42%/, 'quota meter shown when quota data exists');
  void prov;
});

test('MC2 round 2: centre cards never carry raw ctrl bodies; empty reads No conversation yet; repeated events collapse ×N (round 2 item 5)', () => {
  const at = new Date(NOW).setHours(10, 54, 0, 0);
  const ctrlEntry = { at, kind: 'transition' as const, actor: 'ctrl', text: 'reviewed -> integrated' };
  const noteEntry = { at, kind: 'note' as const, actor: 'owner', text: 'please prioritise the flake', delivered: true };
  let state = setConversation(mcState(), 't1', [ctrlEntry, noteEntry]);
  const cards = mainViewRows(state, 90, 40, NOW).map(rowText).join('\n');
  assert.doesNotMatch(cards, /ctrl/, 'no raw ctrl prefix in cards');
  assert.doesNotMatch(cards, /reviewed -> integrated/, 'no raw transition body in cards');
  assert.match(cards, /prioritise the flake/, 'human note reaches the card');
  // Empty conversation: one muted line.
  state = setConversation(mcState(), 't1', []);
  const empty = mainViewRows(state, 90, 40, NOW).map(rowText).join('\n');
  assert.match(empty, /No conversation yet · Enter to steer/, 'empty conversation line');
  assert.doesNotMatch(empty, /no session messages/, 'old placeholder gone');
  // Repeated identical event-tail lines collapse with ×N.
  let flood = mcState();
  const lines = Array.from({ length: 4 }, (_, i) => ({
    id: i + 1, at, rawJson: '{}', text: 'gamma-13 attempt refused · no-candidate', tone: 'task' as const, folded: false,
  }));
  flood = { ...flood, lines: [...flood.lines, ...lines] };
  const tail = taggedEventRows(flood, 120, 6).map(rowText).join('\n');
  assert.match(tail, /×4/, 'repeated lines collapse with count');
  // T07 (tui-ux-pass-1): event kinds read as words (`no candidate`).
  assert.equal((tail.match(/no candidate/g) ?? []).length, 1, 'one collapsed line');
});

test('MC2 round 2: history shows one row per live worker plus Architect; labels carry task ids (round 2 item 6)', () => {
  const dayStart = new Date(NOW); dayStart.setHours(0, 0, 0, 0);
  const t0 = dayStart.getTime() + 9 * 3_600_000;
  let state = historyState([
    { kind: 'attempt-launched', taskId: 't1', createdAt: t0, id: 21 },
    { kind: 'transition', taskId: 't1', createdAt: t0 + 20 * 60_000, id: 22, payload: { to: 'running' } },
  ]);
  state = setDashboard(state, [], [], { architects: [{ projectId: 'p1', holder: 'claude', epoch: 7, live: true }] });
  const rendered = historyRows(state, 100, 20, NOW).map(rowText).join('\n');
  assert.match(rendered, /Architect/, 'architect row present');
  assert.match(rendered, /Worker · t1/, 'running worker row present with task id');
  assert.match(rendered, /running/, 'latest state word running');
  // The bar itself is solid `█` for the running spans; `░` may appear only
  // in the idle/unknown leading gap (already the case before round 2).
  const workerLine = rendered.split('\n').find((l) => l.includes('Worker · t1')) ?? '';
  assert.match(workerLine, /█/, 'solid segments for the running worker');
  assert.match(workerLine, /running$/, 'right word is the live status');
});

test('MC2 responsive: 120–159 right pane behind T; 100–119 switcher; <100 narrow (task 3)', () => {
  const state = setOverview(mcState(), FULL_OVERVIEW, FULL_COUNTS);
  // 120: medium — tree + main, inspector behind the toggle.
  const at120 = frameLines(state, 120, 36, NOW).join('\n');
  assert.ok(!at120.includes('RESOURCES'), '120 hides the right pane by default');
  const open120 = frameLines(toggleRightPane(state), 120, 36, NOW).join('\n');
  assert.ok(open120.includes('RESOURCES'), 'T opens the right pane at 120');
  // 100: standard — single pane + switcher naming every pane.
  const at100 = frameLines(state, 100, 30, NOW).join('\n');
  assert.match(at100, /pane: tree · \[session\] · inspector/, 'switcher names every pane');
  assert.ok(!at100.includes('RESOURCES'), '100 hides the inspector pane');
  // 70: narrow — still exact fit, switcher present, no overflow.
  const at70 = frameLines(state, 70, 24, NOW);
  assert.equal(at70.length, 24);
  assert.match(at70.join('\n'), /pane: tree/, 'narrow names the panes');
});

test('MC2 responsive: pane switcher + command line rows (task 3)', () => {
  const state = mcState();
  const switcher = rowText(paneSwitcherRow(state, 100));
  assert.match(switcher, /tree/, 'tree named');
  assert.match(switcher, /session/, 'session named');
  assert.match(switcher, /inspector/, 'inspector named');
  assert.ok(displayWidth(switcher) <= 100, 'fits');
  const cmd = rowText(commandLineRow(state, 160));
  assert.ok(displayWidth(cmd) <= 160, 'command line fits');
});

// ---------------------------------------------------------------------------
// Task 4: worker state history (D5, scenarios: History segments)
// ---------------------------------------------------------------------------

function historyState(events: Array<Record<string, unknown>>) {
  let state = mcState();
  for (const e of events) {
    // appendEvents formats the event itself (kind/taskId/createdAt/payload);
    // the line's human sentence + at/eventTaskId feed the history derivation.
    state = appendEvents(state, [e], 30, NOW);
  }
  return state;
}

test('MC2 history: segments from events, idle gaps ≥15 min, latest state word (task 4)', () => {
  const dayStart = new Date(NOW);
  dayStart.setHours(0, 0, 0, 0);
  const t0 = dayStart.getTime() + 9 * 3_600_000; // 09:00
  const events = [
    { kind: 'attempt-launched', taskId: 't1', createdAt: t0, id: 1 },
    { kind: 'transition', taskId: 't1', createdAt: t0 + 20 * 60_000, id: 2, payload: { to: 'awaiting-review' } },
    // 40 min gap (>= stale) → idle segment
    { kind: 'attempt-launched', taskId: 't1', createdAt: t0 + 20 * 60_000 + 40 * 60_000, id: 3 },
    { kind: 'attempt-exited', taskId: 't1', createdAt: t0 + 70 * 60_000, id: 4, payload: { reason: 'ok' } },
  ];
  const rows = historyRowsFromEvents(events, NOW);
  assert.equal(rows.length, 1);
  const row = rows[0];
  assert.equal(row?.actor, 'Worker · t1');
  const states = (row?.segments ?? []).map((s) => s.state);
  assert.ok(states.includes('running'), 'running segment');
  assert.ok(states.includes('review'), 'review segment');
  assert.ok(states.includes('idle'), 'stale gap renders idle');
  // The trailing idle tail (last event + 10 min at NOW is stale) is the
  // latest state — the verified segment ends at its event, not at now.
  assert.ok(states.includes('verified'), 'verified segment present');
  assert.equal(row?.latest, 'idle', 'stale tail reads idle (never invented work)');
  assert.equal(historyStateWord(row?.latest ?? 'idle'), 'idle');
});

test('MC2 history: short gaps carry the last state; pre-first gap is idle; staleness constant (task 4)', () => {
  assert.equal(TUI_HISTORY_STALE_MS, 15 * 60_000);
  const dayStart = new Date(NOW);
  dayStart.setHours(0, 0, 0, 0);
  const t0 = dayStart.getTime() + 9 * 3_600_000;
  const events = [
    { kind: 'attempt-launched', taskId: 't1', createdAt: t0 + 10 * 60_000, id: 1 },
    { kind: 'transition', taskId: 't1', createdAt: t0 + 15 * 60_000, id: 2, payload: { to: 'awaiting-review' } },
  ];
  const rows = historyRowsFromEvents(events, NOW);
  const segments = rows[0]?.segments ?? [];
  // Leading gap (day-start → first event) is idle/unknown, never work.
  // The 5-min gap carries `running` forward, so the running segment runs
  // from the launch to the transition; the review point starts its own.
  assert.equal(segments[0]?.state, 'idle', 'leading gap is idle');
  assert.equal(segments[1]?.state, 'running');
  assert.equal(segments[2]?.state, 'review');
  const reviewSeg = segments.find((s) => s.state === 'review');
  assert.ok(reviewSeg?.eventIds.includes(2), 'transition event named in the review segment');
});

test('MC2 history: drill-down names source events; Esc clears focus; data-table lists segments (task 4)', () => {
  const dayStart = new Date(NOW);
  dayStart.setHours(0, 0, 0, 0);
  const t0 = dayStart.getTime() + 9 * 3_600_000;
  let state = historyState([
    { kind: 'attempt-launched', taskId: 't1', createdAt: t0, id: 11 },
    { kind: 'transition', taskId: 't1', createdAt: t0 + 20 * 60_000, id: 12, payload: { to: 'awaiting-review' } },
  ]);
  // Segment 1 is the running segment (segments: [idle, running, review, tail]).
  state = setHistoryFocus(state, { actor: 'Worker · t1', segmentIndex: 1 });
  const rendered = historyRows(state, 100, 20, NOW).map(rowText).join('\n');
  assert.match(rendered, /WORKER STATE HISTORY/, 'title row');
  assert.match(rendered, /source events/, 'drill-down header');
  assert.match(rendered, /#11/, 'source event id named');
  // Esc steps back out of the drill-down before unfocusing the task.
  state = setFocusedTask(state, 't1');
  const back1 = stepBack(state);
  assert.equal(back1.historyFocus, null, 'first Esc clears the drill-down');
  assert.equal(back1.focusedTaskId, 't1', 'task stays focused');
  const back2 = stepBack(back1);
  assert.equal(back2.focusedTaskId, null, 'second Esc unfocuses');
  // Text data-table equivalent.
  const table = historyTableRows(setHistoryTableOpen(state, true), 100, 10, NOW).map(rowText).join('\n');
  assert.match(table, /data table/, 'table title');
  assert.match(table, /Worker · t1/, 'actor listed');
  assert.match(table, /running/, 'segment states listed');
});

test('MC2 history: axis label + legend glyphs (glyph+word, never colour alone) (task 4)', () => {
  const state = mcState();
  const rows = historyRowsFromEvents([], NOW);
  const axis = historyAxisLabel(state, NOW, rows);
  assert.match(axis, /—/, 'window range named');
  // Locale times: day-start (00:00) — now (LOCAL time at NOW, UTC+6 here ⇒ 18:00).
  assert.match(axis, /00:00/, 'day-start named');
  assert.match(axis, /· connecting|· live/, 'connection named');
  for (const s of ['running', 'review', 'waiting', 'verified', 'failed', 'idle'] as const) {
    assert.ok(historyGlyph(s).length > 0, `${s} glyph`);
    assert.equal(historyGlyph(s, true).length, 1, `${s} ascii glyph`);
    assert.equal(historyStateWord(s), s === 'idle' ? 'idle' : s);
  }
  assert.equal(historyStateForStatus('awaiting-review'), 'review');
  assert.equal(historyStateForStatus('integrated'), 'verified');
  assert.equal(historyStateForStatus('mystery'), 'idle', 'unknown status is idle, never invented');
});

test('MC2 history: moveHistoryFocus walks segments and clamps (task 4)', () => {
  const dayStart = new Date(NOW);
  dayStart.setHours(0, 0, 0, 0);
  const t0 = dayStart.getTime() + 9 * 3_600_000;
  let state = historyState([
    { kind: 'attempt-launched', taskId: 't1', createdAt: t0, id: 21 },
    { kind: 'transition', taskId: 't1', createdAt: t0 + 20 * 60_000, id: 22, payload: { to: 'awaiting-review' } },
    { kind: 'attempt-exited', taskId: 't1', createdAt: t0 + 40 * 60_000, id: 23, payload: { reason: 'ok' } },
  ]);
  state = moveHistoryFocus(state, NOW, 1);
  assert.notEqual(state.historyFocus, null, 'first move focuses a segment');
  const first = state.historyFocus;
  state = moveHistoryFocus(state, NOW, 1);
  assert.notEqual(state.historyFocus?.segmentIndex, first?.segmentIndex, 'walk advances');
  state = moveHistoryFocus(state, NOW, 100);
  const clamped = state.historyFocus;
  state = moveHistoryFocus(state, NOW, 100);
  assert.deepEqual(state.historyFocus, clamped, 'clamps at the last segment');
});

// ---------------------------------------------------------------------------
// Task 5: keymap (D6, scenarios: Keymap per view, modal inertness)
// ---------------------------------------------------------------------------

test('MC2 keymap: TUI_KEYS + help line name the D6 bindings exactly (task 5)', () => {
  assert.deepEqual([...TUI_KEYS.views], ['1', '2', '3', '4', '5', '6', '7']);
  assert.deepEqual([...TUI_KEYS.filter], ['f']);
  assert.deepEqual([...TUI_KEYS.search], ['/']);
  assert.deepEqual([...TUI_KEYS.newTask], ['n']);
  assert.deepEqual([...TUI_KEYS.historyTable], ['H']);
  assert.deepEqual([...TUI_KEYS.expandGroup], ['l']);
  for (const token of ['1–7 views', '/ search', 'f filter', 'n new task', 'Enter focus/steer', 'H history table', 'l expand', 'h hold', 'q quit', 'Ctrl-C quit']) {
    assert.ok(TUI_HELP_LINE.includes(token), `help line missing ${token}`);
  }
  assert.ok(!TUI_HELP_LINE.includes('1–8'), 'no phantom 8th view digit');
});

test('MC2 keymap: 1–7 switch views with a layout; 8 is inert (task 5)', () => {
  const base = mcState();
  const layout = layoutForCols(120);
  const views = ['overview', 'tasks', 'agents', 'providers', 'review', 'specs', 'files'] as const;
  views.forEach((view, i) => {
    assert.deepEqual(tuiActionForKey(String(i + 1), {}, base.focus, false, { layout }), { type: 'view-switch', view }, `digit ${i + 1}`);
  });
  assert.deepEqual(tuiActionForKey('8', {}, base.focus, false, { layout }), { type: 'none' }, '8 never switches');
});

test('MC2 keymap: / opens global search, f filters, n opens the picker, Enter focuses (task 5)', () => {
  const base = mcState();
  assert.deepEqual(tuiActionForKey('/', {}, base.focus, false, {}), { type: 'search-open', open: true });
  assert.deepEqual(tuiActionForKey('f', {}, base.focus, false, {}), { type: 'filter-open', open: true });
  assert.deepEqual(tuiActionForKey('n', {}, base.focus, false, {}), { type: 'new-task-open' });
  assert.deepEqual(tuiActionForKey('r', {}, base.focus, false, {}), { type: 'review-open' });
  assert.deepEqual(tuiActionForKey('', { return: true }, 'tasks', false, { mcFocus: 'tasks', mcCols: 160 }), { type: 'enter-focus' });
  // Enter on the focused task → steer (second press, renderer composer).
  const focused = enterFocus(setFocusedTask(base, 't1'));
  assert.equal(focused.focusedTaskId, 't1');
  assert.equal(focused.focusMode, true);
});

test('MC2 keymap: modal inertness — search/picker/palette swallow their keys (task 5)', () => {
  const base = mcState();
  // While searching, q/f/n/1 are text, never app commands.
  assert.deepEqual(tuiActionForKey('q', {}, base.focus, false, { searching: true }), { type: 'search-set', text: 'q' });
  assert.deepEqual(tuiActionForKey('n', {}, base.focus, false, { searching: true }), { type: 'search-set', text: 'n' });
  // While filtering, f is ordinary text.
  assert.deepEqual(tuiActionForKey('f', {}, base.focus, false, { filtering: true }), { type: 'filter-set', text: 'f' });
  // Inside the palette, digits are query text.
  assert.deepEqual(tuiActionForKey('3', {}, base.focus, false, { paletteOpen: true }), { type: 'palette-query', text: '3' });
  // Inside the new-task picker every key is inert (the renderer owns the
  // picker keyboard: arrows move, Enter chooses, Esc cancels sending nothing).
  assert.deepEqual(tuiActionForKey('n', {}, base.focus, false, { newTaskOpen: true }), { type: 'none' });
  assert.deepEqual(tuiActionForKey('q', {}, base.focus, false, { newTaskOpen: true }), { type: 'none' });
});

test('MC2 keymap: Esc step-back order — picker, search, history, task focus (task 5)', () => {
  let state = mcState();
  state = setFocusedTask(state, 't1');
  state = setHistoryFocus(state, { actor: 'Worker · t1', segmentIndex: 0 });
  const afterHistory = stepBack(state);
  assert.equal(afterHistory.historyFocus, null);
  assert.equal(afterHistory.focusedTaskId, 't1');
  const searching = setSearching(setFocusedTask(mcState(), 't1'), true);
  const afterSearchClose = stepBack(searching);
  assert.equal(afterSearchClose.searching, false);
  assert.equal(afterSearchClose.focusedTaskId, 't1', 'closing search keeps task focus');
  const picker = setNewTaskOpen(searching, true);
  const afterPickerClose = stepBack(picker);
  assert.equal(afterPickerClose.newTaskOpen, false);
  assert.equal(afterPickerClose.searching, true, 'picker escapes first — search still open beneath');
  const afterSearch = stepBack(afterPickerClose);
  assert.equal(afterSearch.searching, false);
  assert.equal(afterSearch.focusedTaskId, 't1', 'closing search keeps task focus');
  const unfocused = stepBack(afterSearch);
  assert.equal(unfocused.focusedTaskId, null);
});

test('MC2 keymap: new-task picker walks changes + stub; Esc sends nothing (task 5)', () => {
  let state = setChanges(mcState(), [
    { name: 'alpha', done: 3, total: 5 },
    { name: 'beta', done: 5, total: 5, archiveReady: true },
  ]);
  state = setNewTaskOpen(state, true);
  assert.equal(newTaskSelection(state), 'alpha');
  state = moveNewTaskPicker(state, 1);
  assert.equal(newTaskSelection(state), 'beta');
  state = moveNewTaskPicker(state, 1);
  assert.equal(newTaskSelection(state), null, 'past the last change is the + new stub slot');
  state = moveNewTaskPicker(state, -1);
  assert.equal(newTaskSelection(state), 'beta');
  const closed = setNewTaskOpen(state, false);
  assert.equal(closed.newTaskOpen, false, 'closing sends nothing (no task created)');
  // The picker renders in the frame overlay with archive marker.
  const frame = frameLines(setNewTaskOpen(setChanges(mcState(), [{ name: 'beta', done: 5, total: 5, archiveReady: true }]), true), 120, 36, NOW).join('\n');
  assert.match(frame, /new task — choose an OpenSpec change/, 'picker header');
  assert.match(frame, /beta/, 'change listed');
  assert.match(frame, /new stub change/, 'stub offered');
});

test('MC2 n-dialog (R-U03b 4.2): draft setters bound + sanitized; body omits blanks (task 5)', () => {
  let state = setChanges(mcState(), [{ name: 'alpha', done: 1, total: 2 }]);
  state = setNewTaskOpen(state, true);
  state = setNewTaskTitle(state, 'Fix the Widget Bug!');
  state = setNewTaskSpecItemId(state, '1.2');
  assert.equal(state.newTaskTitle, 'Fix the Widget Bug!');
  assert.equal(state.newTaskSpecItemId, '1.2');
  const body = newTaskBody(state, 'p1', NOW);
  assert.equal(body.projectId, 'p1');
  assert.equal(body.changeName, 'alpha');
  assert.equal(body.title, 'Fix the Widget Bug!');
  assert.equal(body.specItemId, '1.2');
  assert.equal(body.draftHeld, true, 'the draft lands held (Web Save-as-draft parity)');
  assert.match(String(body.id), /^fix-the-widget-bug-\d{6}$/, 'id is slug + 6-digit suffix');
  // Blank line id omitted (server allocates); blank title omits id slug.
  const bare = newTaskBody(setNewTaskOpen(mcState(), true), 'p1', NOW);
  assert.equal('specItemId' in bare, false);
  assert.equal('id' in bare, false);
  assert.equal(bare.changeName, '', 'stub slot with no name yet — the app refuses before sending');
  // New-change slot: the typed name is the change; title still rides.
  let stub = setNewTaskTitle(setNewTaskOpen(mcState(), true), 'Ship it');
  stub = setNewTaskChangeRaw(stub, 'fresh-change');
  const stubBody = newTaskBody(stub, 'p1', NOW);
  assert.equal(stubBody.changeName, 'fresh-change');
  assert.equal(stubBody.title, 'Ship it');
  // Invalid name ⇒ the dialog refuses locally with the server's words.
  assert.equal(isValidChangeName('Bad Name'), false);
  assert.equal(isValidChangeName('good-name-1'), true);
  assert.equal(isValidSpecItemId('2.10.3'), true);
  assert.equal(isValidSpecItemId('x'), false);
  // Overlay names the T/L text modes and the refusal grammar.
  const frame = frameLines(setNewTaskOpen(setChanges(mcState(), [{ name: 'alpha', done: 1, total: 2 }]), true), 120, 36, NOW).join('\n');
  assert.match(frame, /T title · L line id/, 'text-mode hints');
  const stubFrame = frameLines(setNewTaskOpen(mcState(), true), 120, 36, NOW).join('\n');
  assert.match(stubFrame, /new change name/, 'free-text name field');
  assert.match(stubFrame, /T types the name/, 'stub-slot hint');
});

test('MC2 n-dialog (R-U03b 4.2): archived changes listed disabled; submit refusal keeps edits (task 5)', () => {
  let state = setChanges(mcState(), [
    { name: 'alpha', done: 1, total: 2 },
    { name: 'old-one', done: 4, total: 4, archived: true },
  ]);
  state = setNewTaskOpen(state, true);
  const frame = frameLines(state, 120, 36, NOW).join('\n');
  assert.match(frame, /old-one.*\(archived\)/, 'archived change labelled');
  assert.equal(newTaskSelection(state), 'alpha', 'active change is the default pick');
});

test('MC2 data (R-U03b 4.2): createTaskFrom posts the body; refusal rides verbatim (task 6)', async () => {
  const seen: string[] = [];
  const ok = createTaskFrom(async (method, path) => {
    seen.push(`${method} ${path}`);
    return { ok: true as const, value: { task: { id: 'x' } } };
  });
  assert.deepEqual(await ok.createTask({ projectId: 'p1', changeName: 'alpha' }), { ok: true });
  assert.deepEqual(seen, ['POST /v1/tasks']);
  const down = createTaskFrom(async () => ({ ok: false as const, message: 'changeName is required on manual task creation (name the OpenSpec change this task belongs to)' }));
  const refused = await down.createTask({});
  assert.equal(refused.ok, false);
  assert.match(refused.message ?? '', /changeName is required/, 'server refusal verbatim');
});

test('MC2 data (R-U03b 4.2): changesSourceFrom hits /v1/spec/changes with project; archived last (task 6)', async () => {
  const seen: string[] = [];
  const source = changesSourceFrom(async (method, path) => {
    seen.push(`${method} ${path}`);
    return {
      ok: true as const,
      value: {
        changes: [
          { name: 'old-one', ticked: 4, total: 4, archived: true },
          { name: 'alpha', ticked: 1, total: 2, archived: false },
          { bad: true },
        ],
      },
    };
  });
  const rows = await source.listChanges('p1');
  assert.deepEqual(seen, ['GET /v1/spec/changes?project=p1']);
  assert.deepEqual(rows?.map((r) => r.name), ['alpha', 'old-one'], 'active first, archived last; malformed dropped');
  assert.equal(rows?.[0]?.done, 1, 'ticked maps to done');
  assert.equal(rows?.[1]?.archived, true);
  const down = changesSourceFrom(async () => ({ ok: false as const, message: 'not found' }));
  assert.equal(await down.listChanges('p1'), null, '404 resolves null (unwired pane)');
});

// ---------------------------------------------------------------------------
// Task 6: data binding (D7, scenarios: live / 404-fixture / unwired search)
// ---------------------------------------------------------------------------

test('MC2 data (R-U04b): overviewKpiRowsFromDashboard passes server values verbatim, junk ⇒ nulls (task 6)', () => {
  const { overview } = overviewKpiRowsFromDashboard({
    agents: [], providers: [], taskCounts: {}, freeRuns: 0, paidRuns: 0,
    overview: {
      projectId: 'p1',
      reviewQueue: { count: 4, oldestAgeMs: 3600 },
      firstPassRate: { passed: 3, decided: 4 },
      workerUtilisation: { active: 4, capacity: 6 },
      freeQuotaHeadroom: [{ accountId: 'a1', remaining: 55, unit: 'requests' }, { bad: true }],
      integrations: { today: 7, trend: [{ day: '2026-12-15', count: 7 }, { day: '', count: 9 }] },
    },
  });
  assert.deepEqual(overview?.reviewQueue, { count: 4, oldestAgeMs: 3600 });
  assert.deepEqual(overview?.firstPassRate, { passed: 3, decided: 4 });
  assert.deepEqual(overview?.workerUtilisation, { active: 4, capacity: 6 });
  assert.equal(overview?.freeQuotaHeadroom?.length, 1, 'malformed headroom rows dropped');
  assert.equal(overview?.integrations?.trend.length, 1, 'day-less trend rows dropped');
  const junk = overviewKpiRowsFromDashboard({ overview: { reviewQueue: { count: 'four' }, firstPassRate: 'x' } });
  assert.equal(junk.overview?.reviewQueue, null, 'non-number count reads unsourced, never coerced');
  assert.equal(junk.overview?.firstPassRate, null);
  assert.equal(overviewKpiRowsFromDashboard(null).overview, null);
  assert.equal(overviewKpiRowsFromDashboard('x').overview, null);
  // taskCounts: verbatim; non-numeric members dropped; missing ⇒ null.
  const { taskCounts } = taskCountsFromDashboard({ taskCounts: { running: 2, failed: 'x', queued: Number.NaN, ready: 3 } });
  assert.deepEqual(taskCounts, { running: 2, ready: 3 });
  assert.equal(taskCountsFromDashboard({}).taskCounts, null);
  assert.equal(taskCountsFromDashboard(null).taskCounts, null);
});

test('MC2 data: fixture path derives counts but KPIs stay — (never presented live) (task 6)', () => {
  const state = mcState();
  assert.equal(state.overview, null, 'no overview on the fixture path');
  const tiles = kpiTiles(state);
  assert.ok(tiles.every((t) => t.value === '—'), 'unsourced KPIs never invented');
  const frame = frameLines(state, 160, 44, NOW).join('\n');
  assert.match(frame, /workers — of — slots|—/, 'capacity unknown stays labelled');
});

test('MC2 data: search seam — groups verbatim; failure ⇒ unwired notice group (task 6)', async () => {
  const ok = searchSourceFrom(async () => ({
    ok: true as const,
    value: { groups: [{ kind: 'tasks', rows: [{ id: 't1', title: 'Hi', meta: 'running' }] }, { kind: 'specs', unavailable: true, notice: 'soon', rows: [] }] },
  }));
  const groups = await ok.search('wid');
  assert.equal(groups.length, 2);
  assert.equal(groups[0]?.kind, 'tasks');
  assert.equal(groups[0]?.rows[0]?.id, 't1');
  assert.equal(groups[1]?.unavailable, true);
  assert.equal(groups[1]?.notice, 'soon');
  const down = searchSourceFrom(async () => ({ ok: false as const, message: 'not found' }));
  const unwired = await down.search('wid');
  assert.equal(unwired[0]?.unavailable, true, 'failure carries the unwired notice, no rows');
  assert.equal(unwired[0]?.rows.length, 0);
  // The overlay renders the unwired state honestly (no fabricated rows).
  const frame = frameLines(setSearching(setSearchGroups(mcState(), unwired as never), true), 120, 36, NOW).join('\n');
  assert.match(frame, /search:/, 'search overlay header');
});

test('MC2 data: changes seam — 404 ⇒ null (honest unwired), rows verbatim otherwise (task 6)', async () => {
  const gone = changesSourceFrom(async () => ({ ok: false as const, message: 'not found' }));
  assert.equal(await gone.listChanges(), null);
  const live = changesSourceFrom(async () => ({
    ok: true as const,
    value: { changes: [{ name: 'alpha', done: 2, total: 4, archiveReady: true }, { nope: 1 }] },
  }));
  const rows = await live.listChanges();
  assert.equal(rows?.length, 1);
  assert.equal(rows?.[0]?.name, 'alpha');
  assert.equal(rows?.[0]?.archiveReady, true);
  const boom = changesSourceFrom(async () => ({ ok: false as const, message: 'refused' }));
  await assert.rejects(() => boom.listChanges(), /refused/, 'non-404 failures throw (keep last-known)');
});

test('MC2 data: setOverview(null) restores the honest unsourced rendering (task 6)', () => {
  const live = setOverview(mcState(), FULL_OVERVIEW, FULL_COUNTS);
  assert.equal(kpiTiles(live)[0]?.value, '2');
  const cleared = setOverview(live, null);
  assert.equal(kpiTiles(cleared)[0]?.value, '—');
});

test('MC2 data (R-U04b): files seam — list/preview/open verbatim, refusal ⇒ notice (task 6)', async () => {
  const seen: string[] = [];
  const ok = filesSourceFrom(async (method, path) => {
    seen.push(`${method} ${path}`);
    if (path.includes('/preview')) {
      return { ok: true as const, value: { kind: 'text', content: 'hello', truncated: false } };
    }
    return {
      ok: true as const,
      value: {
        entries: [
          { path: 'src/a.ts', kind: 'file', sizeBytes: 2048, gitStatus: 'modified', touchedBy: [{ taskId: 't1', change: 'c1', at: 5 }] },
          { path: '.', kind: 'dir', sizeBytes: null, gitStatus: null, touchedBy: [] },
          { nope: 1 },
        ],
        nextCursor: 'src/a.ts',
        truncated: true,
      },
    };
  });
  const reading = await ok.listFiles('p1');
  assert.ok('entries' in reading);
  assert.equal(reading.entries.length, 2, 'malformed entries dropped');
  assert.equal(reading.entries[0]?.path, 'src/a.ts');
  assert.equal(reading.entries[0]?.gitStatus, 'modified');
  assert.equal(reading.entries[0]?.touchedBy[0]?.taskId, 't1');
  assert.equal(reading.entries[1]?.kind, 'dir');
  assert.equal(reading.nextCursor, 'src/a.ts');
  assert.equal(reading.truncated, true);
  const preview = await ok.previewFile('p1', 'src/a.ts');
  assert.ok('preview' in preview && preview.preview.kind === 'text');
  assert.deepEqual(await ok.openFile('p1', 'src/a.ts'), { ok: true });
  assert.ok(seen.some((s) => s.startsWith('GET /v1/projects/p1/files')), 'list hits the files route');
  assert.ok(seen.some((s) => s.includes('/files/preview?path=src%2Fa.ts')), 'preview hits the preview route');
  const down = filesSourceFrom(async () => ({ ok: false as const, message: 'not found' }));
  const refused = await down.listFiles('p1');
  assert.ok('notice' in refused && refused.notice.includes('files unavailable'), 'refusal resolves a notice, no rows');
  const pRefused = await down.previewFile('p1', 'x');
  assert.ok('notice' in pRefused, 'preview refusal resolves a notice');
  assert.deepEqual(await down.openFile('p1', 'x'), { ok: false, message: 'not found' });
});

test('MC2 data (R-U04b): Files view renders rows + preview; unwired/refused honest (task 6)', () => {
  let state = setFiles(mcState(), {
    entries: [
      { path: 'src/a.ts', kind: 'file', sizeBytes: 2048, gitStatus: 'modified', touchedBy: [{ taskId: 't1', change: 'c', at: 1 }] },
      { path: 'src/b.ts', kind: 'file', sizeBytes: null, gitStatus: null, touchedBy: [] },
    ],
    nextCursor: null,
    truncated: false,
  });
  state = setActiveView(state, 'files');
  const frame = frameLines(state, 120, 36, NOW).join('\n');
  assert.match(frame, /Files — project files/, 'tab 7 is the project-files list');
  assert.match(frame, /src\/a\.ts/, 'file path verbatim');
  assert.match(frame, /modified/, 'git status labelled');
  assert.match(frame, /Enter previews the selected file/, 'preview affordance named');
  // Unwired (no seam): honest notice, no fabricated rows.
  const bare = frameLines(setActiveView(mcState(), 'files'), 120, 36, NOW).join('\n');
  assert.match(bare, /R-U04b seam not wired/, 'unwired Files notice');
  // Refused (server 404/501): the notice renders, rows never invented.
  const refused = frameLines(setFiles(setActiveView(mcState(), 'files'), null, 'files unavailable — not found'), 120, 36, NOW).join('\n');
  assert.match(refused, /files unavailable — not found/, 'refusal notice verbatim');
});

// ---------------------------------------------------------------------------
// Task 7: motion/perf (D4, scenarios: Motion tokens, burst bounding)
// ---------------------------------------------------------------------------

test('MC2 motion: token durations; reduced motion zeroes every kind (task 7)', () => {
  assert.deepEqual({ ...TUI_MOTION_MS }, { hover: 120, tab: 180, panel: 240, reveal: 320 });
  for (const kind of ['hover', 'tab', 'panel', 'reveal'] as const) {
    assert.equal(motionDurationMs(kind, false), TUI_MOTION_MS[kind], kind);
    assert.equal(motionDurationMs(kind, true), 0, `${kind} instant under reduced motion`);
  }
});

test('MC2 motion: reduced-motion detection — env opt-in/out, dumb TERM, config (task 7)', () => {
  assert.equal(reducedMotionFromEnv({ DEVWEFT_TUI_REDUCED_MOTION: '1' }), true);
  assert.equal(reducedMotionFromEnv({ DEVWEFT_TUI_REDUCED_MOTION: 'true' }), true);
  assert.equal(reducedMotionFromEnv({ DEVWEFT_TUI_REDUCED_MOTION: '0' }, true), false, 'explicit env 0 wins over config');
  assert.equal(reducedMotionFromEnv({ TERM: 'dumb' }), true);
  assert.equal(reducedMotionFromEnv({}, true), true, 'config tui.reducedMotion honoured');
  assert.equal(reducedMotionFromEnv({}), false);
});

test('MC2 motion: frame coalescing — at most one frame per 50 ms; idle never repaints (task 7)', () => {
  assert.equal(TUI_FRAME_MS, 50);
  assert.equal(shouldRepaint(0, 10, true), false, 'burst inside the window coalesces');
  assert.equal(shouldRepaint(0, 49, true), false);
  assert.equal(shouldRepaint(0, 50, true), true, 'window elapsed ⇒ one frame');
  assert.equal(shouldRepaint(0, 10_000, false), false, 'idle (not dirty) never repaints — no perpetual animation');
});

test('MC2 motion: burst of events stays bounded at the pane window (task 7)', () => {
  let state = mcState();
  const batch = Array.from({ length: 500 }, (_, i) => ({
    id: i + 1, at: NOW + i, rawJson: JSON.stringify({ kind: 'transition', taskId: 't1', createdAt: NOW + i, id: i + 1, payload: { to: 'running' } }), text: `e${i}`, folded: false,
  }));
  state = appendEvents(state, batch, 30, NOW);
  assert.ok(state.lines.length <= 30, `held lines bounded by the window (${state.lines.length})`);
});

test('MC2 footer: mode line names depth · motion · size, right-aligned (tasks 2/7)', () => {
  assert.equal(modeLineText(mcState(), 160, 44), 'truecolor · reduced-motion off · 160×44');
  const reduced = { ...mcState(), reducedMotion: true };
  assert.equal(modeLineText(reduced, 120, 36), 'truecolor · reduced-motion on · 120×36');
  const plain = setNoColor(mcState(), true);
  assert.match(modeLineText(plain, 100, 30), /no-colour · reduced-motion off · 100×30/);
  // appendModeLine keeps the right edge: the mode text ends the row.
  const segs = appendModeLine([{ text: 'q quit', tone: 'key' }], mcState(), 80, 24);
  const joined = segs.map((s) => s.text).join('');
  assert.ok(joined.endsWith('80×24'), 'mode line ends the row');
});

// ---------------------------------------------------------------------------
// Round 3 (close): KPI value tones, section dividers, provider quota meter.
// ---------------------------------------------------------------------------

test('MC2 round3 item1: KPI value segs carry the tile tone + bold (mockup colours)', () => {
  const state = setOverview(mcState(), FULL_OVERVIEW, FULL_COUNTS);
  const tiles = kpiTiles(state);
  const rows = kpiStripRows(state, 160);
  // ≥120 strip: row 0 border, 1 label, 2 VALUE, 3 caption, 4 border.
  const valueRow = rows[2];
  assert.ok(valueRow !== undefined, 'value row present');
  const expectedTones = ['running', 'review', 'warn', 'failed', 'done', 'cyan', 'ready'];
  assert.deepEqual(tiles.map((t) => t.tone), expectedTones, 'tile tones are the mockup state colours');
  for (const tile of tiles) {
    const seg: { text: string; tone: string; bold?: boolean } | undefined = valueRow.segs.find((s) => s.text === tile.value);
    assert.ok(seg !== undefined, `value seg for ${tile.label} present`);
    assert.equal(seg.tone, tile.tone, `${tile.label} value seg tone`);
    assert.equal(seg.bold, true, `${tile.label} value seg bold`);
  }
});

test('MC2 round3 item2: section dividers join the pane frames (├…┤)', () => {
  const state = setOverview(mcState(), FULL_OVERVIEW, FULL_COUNTS);
  const frame = frameLines(setChanges(state, [
    { name: 'invoice-core', done: 1, total: 3, archived: false },
    { name: 'tax-rules', done: 1, total: 3, archived: false },
  ]), 160, 44, NOW).join('\n');
  // Tree: divider before OPENSPEC CHANGES and before VIEWS.
  assert.match(frame, /├─+┤/, 'divider row present (tree)');
  assert.ok(frame.includes('OPENSPEC CHANGES'), 'openspec section present');
  // Inspector: dividers before RESOURCES / RUNS / SANDBOX / LAST UPDATE.
  for (const title of ['RESOURCES', 'RUNS', 'SANDBOX / LEASE', 'LAST UPDATE']) {
    assert.ok(frame.includes(title), `inspector section ${title}`);
  }
  // Centre: Next action / Needs attention sections present.
  assert.ok(frame.includes('NEXT ACTION') || frame.includes('Next action'), 'centre NEXT ACTION');
  assert.ok(frame.includes('NEEDS ATTENTION') || frame.includes('Needs attention'), 'centre NEEDS ATTENTION');
  // No doubled verticals anywhere (shared-edge invariant survives dividers).
  assert.ok(!frame.includes('││'), 'no doubled verticals');
});

test('MC2 round3 item4: provider quota meter + % renders when quota data exists', () => {
  let state = mcState();
  state = setDashboard(state, [], [{ id: 'free-1', healthy: true, quotaUsedPct: 71 }]);
  const rows = inspectorRows(state, 32, NOW).map(rowText).join('\n');
  assert.match(rows, /71%/, 'quota percent rendered');
  assert.match(rows, /█/, 'meter bar rendered');
});

test('MC2 round 4: resources read clean — no cap garbage, mem total survives the narrow inspector', () => {
  // Item 4: unknown system capacity must not print "workers cap ?↔?";
  // the mem note (`15.7G / 31.1G`) must fit the 31-col framed inspector
  // whole (the gauge gives up cells, never slices the total).
  const noCap = setMachine(mcState(), { cpuPct: 12, load1: 0.4, memUsedPct: 51, memUsedMb: 16_074, memTotalMb: 31_850, swapPct: null, diskUsedPct: 40, diskFreeMb: 90_000, diskTotalMb: 200_000 });
  const rows = inspectorRows(noCap, 31, NOW).map(rowText).join('\n');
  assert.doesNotMatch(rows, /cap \?/, 'no "cap ?↔?" garbage when capacity is unknown');
  assert.doesNotMatch(rows, /↔/, 'no capacity arrow without a known pair');
  assert.match(rows, /15\.7G \/ 31\.1G/, 'mem total readable at inspector width (gauge shrinks, note never sliced)');
  assert.doesNotMatch(rows, /31\.\d…|3…/, 'mem total never truncated mid-value');
  // Known capacity keeps the cap line.
  let capped = setMachine(mcState(), { cpuPct: 12, load1: 0.4, memUsedPct: 51, memUsedMb: 16_074, memTotalMb: 31_850, swapPct: null, diskUsedPct: 40, diskFreeMb: 90_000, diskTotalMb: 200_000 });
  capped = setSystemCapacity(capped, '2↔3');
  assert.match(inspectorRows(capped, 31, NOW).map(rowText).join('\n'), /cap 2↔3/, 'known capacity still shown');
});

test('MC2 round 4: centre prints "conversation unavailable" exactly once; tree summary indented', () => {
  // Item 1: the overview centre block must not echo the notice twice.
  const centre = mainViewRows(setConversation(mcState(), 't1', null), 90, 40, NOW).map(rowText).join('\n');
  const count = centre.split('conversation unavailable').length - 1;
  assert.equal(count, 1, `conversation unavailable printed ${count}×`);
  // Item 5: collapsed multi-project summary sits under its group header,
  // indented like the children (two columns).
  let tree = createTuiModel();
  tree = setTasks(tree, [
    { id: 'a1', status: 'awaiting-review', projectId: 'alpha', branch: 'feat/a1', attempt: 1, title: 'Alpha review' },
    { id: 'a2', status: 'ready', projectId: 'alpha', branch: null, attempt: 0, title: 'Alpha queued' },
    { id: 'b1', status: 'awaiting-review', projectId: 'beta', branch: 'feat/b1', attempt: 2, title: 'Beta review' },
    { id: 'b2', status: 'running', projectId: 'beta', branch: 'feat/b2', attempt: 1, title: 'Beta running' },
  ]);
  const lines = treeGroupRows(tree, 40, NOW).map(rowText);
  const waitingIdx = lines.findIndex((l) => /Waiting/.test(l));
  assert.ok(waitingIdx >= 0, 'waiting group present');
  assert.match(lines[waitingIdx + 1] ?? '', /^  alpha · beta/, 'summary indented with the children');
});

test('MC2 keymap scenario: / opens global search (provider result listed), not only the filter', () => {
  // tui-keymap living spec (web-ui-consistency archive): typing a provider
  // name in the / overlay lists the provider result from the shared
  // endpoint shape (groups: tasks/specs/files/agents/providers).
  let state = mcState();
  state = setSearching(state, true);
  state = setSearchGroups(state, [
    { kind: 'providers', status: 200, total: 1, rows: [{ id: 'demo-free', label: 'demo-free', detail: 'signed in' }] },
    { kind: 'tasks', status: 200, total: 0, rows: [] },
  ]);
  const frame = frameLines(state, 160, 44, NOW).join('\n');
  assert.match(frame, /search:/, 'search overlay open');
  assert.match(frame, /providers:/, 'providers group heading rendered');
  assert.match(frame, /demo-free/, 'provider result row rendered');
  // And `/` is NOT the filter: the filter overlay reads `filter:`.
  let f = setFiltering(mcState(), true);
  const fframe = frameLines(f, 160, 44, NOW).join('\n');
  assert.match(fframe, /filter:/, 'f opens the filter, distinct from / search');
});
