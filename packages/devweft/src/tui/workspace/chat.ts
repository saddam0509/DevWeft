// The DevWeft chat view (tui-agents-command-center, prototype agents.jpg):
// user messages as right-aligned blue bubbles, agent turns headed
// "◆ DevWeft agent · cli · turn n", tool chips (▸ read, ✎ edit +a −r,
// ▶ ran … passed), a diff preview box for the latest edit and the newest line
// with a cursor block while the agent works. Pure: lines of styled runs.
import type { ChatLine } from './store.ts';
import type { WsPalette } from './theme.ts';
import type { Run, Style } from './canvas.ts';
import { displayWidth } from '../model.ts';
import { wrap } from './wrap.ts';

const TOKEN = /((?<![\w/.])(?:(?:~|\.{1,2})?\/)?(?:[\w.@-]+\/)+[\w.@-]*\w(?::\d+)?|(?<![\w/.])[\w-]+\.(?:ts|tsx|js|jsx|mjs|json|md|py|go|rs|css|html|yml|yaml|toml|sh)\b(?::\d+)?|(?<![\w.])\+\d+(?![\w.])|(?<![\w.])[−-]\d+(?![\w.]))/g;

/** Split a line into runs: file paths cyan, `+n` green, `−m` red, the rest `base`. */
export function rich(p: WsPalette, text: string, base: Style): Run[] {
  return text.split(TOKEN).map((part, i): Run => {
    if (i % 2 === 0) return { ...base, text: part };
    const fg = part.startsWith('+') ? p.diffAdd : /^[−-]\d/.test(part) ? p.diffDel : p.ready;
    return { ...base, fg, text: part };
  }).filter((r) => r.text !== '');
}

/** Task checkout paths (`…/checkouts/<project>/<task>/x`) read as `./x`; the root alone as `.`. */
export function shortPaths(text: string): string {
  return text.replace(/\S*\/checkouts\/[^/\s]+\/[^/\s]+(\/|(?=[\s,:;)]|$))/g, (_m, slash: string) => (slash === '/' ? './' : '.'));
}

export type ChipKind = 'read' | 'edit' | 'ran' | 'tool';
export function chipKind(tool: string): ChipKind {
  if (/edit|write|create|patch|replace|apply/i.test(tool)) return 'edit';
  if (/bash|shell|run|exec|command|terminal|test/i.test(tool)) return 'ran';
  if (/read|view|cat|glob|grep|ls|list|search|find|fetch/i.test(tool)) return 'read';
  return 'tool';
}
const short = (arg: string, max = 48): string => {
  const a = shortPaths(arg).replace(/\s+/g, ' ').trim();
  return displayWidth(a) > max ? `${a.slice(0, max - 1)}…` : a;
};
/** "14 passed" / "2 failed" from a test run's output, else ''. */
export function testSummary(result: string | undefined): string {
  if (!result) return '';
  const m = /(\d+)\s+(passed|failed|passing|failing)/i.exec(result) ?? /(?:^|\s)(?:pass|ℹ pass)\s+(\d+)/i.exec(result);
  if (!m) return '';
  return m[2] ? `${m[1]} ${m[2].replace(/ing$/, 'ed').toLowerCase()}` : `${m[1]} passed`;
}

export function chipRuns(p: WsPalette, l: ChatLine, ascii: boolean): Run[] {
  const name = l.tool ?? 'tool';
  const kind = chipKind(name);
  const bg = p.selBgDim;
  const arg = short(l.arg ?? '');
  const head: Record<ChipKind, [string, string | undefined]> = {
    read: [ascii ? '> read' : '▸ read', p.ready],
    edit: [ascii ? '* edit' : '✎ edit', p.waiting],
    ran: [l.failed ? (ascii ? 'x ran' : '✖ ran') : (ascii ? '$ ran' : '▶ ran'), l.failed ? p.failed : p.done],
    tool: [`${ascii ? '>' : '▸'} ${name}`, p.muted],
  };
  const runs: Run[] = [{ text: ' ', bg }, { text: head[kind][0], fg: head[kind][1], bg }, { text: ` ${arg}`, fg: p.dim, bg }];
  if (kind === 'edit' && l.added !== undefined) {
    runs.push({ text: ` +${l.added}`, fg: p.diffAdd, bg });
    if ((l.removed ?? 0) > 0) runs.push({ text: ` −${l.removed}`, fg: p.diffDel, bg });
  }
  if (kind === 'ran') {
    const t = testSummary(l.result);
    if (t) runs.push({ text: ' · ', fg: p.muted, bg }, { text: t, fg: /failed/.test(t) ? p.failed : p.done, bg });
  }
  runs.push({ text: ' ', bg });
  return runs;
}
const runsWidth = (runs: Run[]): number => runs.reduce((n, r) => n + displayWidth(r.text), 0);

/** A right-aligned bubble (max 70% of the width). */
export function bubble(p: WsPalette, text: string, w: number): Run[][] {
  const maxW = Math.max(12, Math.floor(w * 0.7));
  const rows = wrap(text, maxW - 2);
  const bw = Math.min(maxW, Math.max(...rows.map((r) => displayWidth(r))) + 2);
  const bg = p.bubble;
  return rows.map((r) => [{ text: ' '.repeat(Math.max(0, w - bw)) }, { text: ` ${r}${' '.repeat(Math.max(0, bw - 2 - displayWidth(r)))} `, fg: p.text, bg }]);
}

export function turnHead(p: WsPalette, who: string, meta: string, ascii: boolean): Run[] {
  return [{ text: ascii ? '* ' : '◆ ', fg: p.mark, bold: true }, { text: who, fg: p.text, bold: true }, { text: meta ? ` · ${meta}` : '', fg: p.muted }];
}

/** Prose with diff fences coloured (agent replies). */
export function prose(p: WsPalette, text: string, w: number, base: Style): Run[][] {
  const out: Run[][] = [];
  let fence = false;
  for (const para of text.split('\n')) {
    if (para.startsWith('```')) { fence = !fence && para.startsWith('```diff'); continue; }
    const diff = fence ? (para.startsWith('+') ? p.diffAdd : para.startsWith('-') ? p.diffDel : para.startsWith('@@') ? p.hunk : null) : null;
    for (const line of wrap(para, w)) out.push(diff ? [{ ...base, fg: diff, text: line }] : rich(p, line, base));
  }
  return out;
}

function diffBox(p: WsPalette, l: ChatLine, w: number, ascii: boolean): Run[][] {
  const bw = Math.max(20, w);
  const inner = bw - 4;
  const bd = p.sep;
  const bg = p.code;
  const h = ascii ? '-' : '─';
  const row = (runs: Run[]): Run[] => {
    const pad = Math.max(0, inner - runsWidth(runs));
    return [{ text: ascii ? '|' : '│', fg: bd, bg }, { text: ' ', bg }, ...runs.map((r) => ({ ...r, bg })), { text: ' '.repeat(pad), bg }, { text: ' ', bg }, { text: ascii ? '|' : '│', fg: bd, bg }];
  };
  const path = short(l.arg ?? '', inner - 18);
  const hint = 'ctrl+d full diff';
  const out: Run[][] = [[{ text: `${ascii ? '+' : '╭'}${h.repeat(bw - 2)}${ascii ? '+' : '╮'}`, fg: bd, bg }]];
  out.push(row([{ text: path, fg: p.muted }, { text: ' '.repeat(Math.max(1, inner - displayWidth(path) - hint.length)) }, { text: hint, fg: p.muted }]));
  for (const line of (l.preview ?? []).slice(0, 6)) {
    const t = `+ ${line}`;
    out.push(row([{ text: displayWidth(t) > inner ? `${t.slice(0, inner - 1)}…` : t, fg: p.diffAdd }]));
  }
  out.push([{ text: `${ascii ? '+' : '╰'}${h.repeat(bw - 2)}${ascii ? '+' : '╯'}`, fg: bd, bg }]);
  return out;
}

export interface ChatOpts { cli: string; streaming: boolean; ascii: boolean }

/** The agent pane's Chat tab. */
export function agentChat(p: WsPalette, lines: readonly ChatLine[], w: number, o: ChatOpts): Run[][] {
  const out: Run[][] = [];
  const ind = (runs: Run[]): Run[] => [{ text: '  ' }, ...runs];
  const lastEdit = [...lines].reverse().find((l) => l.tone === 'tool' && chipKind(l.tool ?? '') === 'edit' && (l.preview?.length ?? 0) > 0);
  const lastAgent = [...lines].reverse().find((l) => l.tone === 'agent');
  let turn = 0;
  let inTurn = false;
  let chips: ChatLine[] = [];
  const flushChips = (): void => {
    if (chips.length === 0) return;
    let row: Run[] = [];
    for (const c of chips) {
      const runs = chipRuns(p, c, o.ascii);
      if (row.length > 0 && runsWidth(row) + 1 + runsWidth(runs) > w - 2) { out.push(ind(row)); row = []; }
      row.push(...(row.length > 0 ? [{ text: ' ' }] : []), ...runs);
    }
    if (row.length > 0) out.push(ind(row));
    if (lastEdit !== undefined && chips.includes(lastEdit)) for (const r of diffBox(p, lastEdit, w - 2, o.ascii)) out.push(ind(r));
    chips = [];
  };
  for (const l of lines) {
    if (l.tone === 'tool') {
      if (l.tool === 'result') continue;
      if (!inTurn) { turn += 1; inTurn = true; out.push([], turnHead(p, 'DevWeft agent', `${o.cli} · turn ${turn}`, o.ascii)); }
      chips.push(l);
      continue;
    }
    flushChips();
    if (l.tone === 'you') {
      inTurn = false;
      out.push([], ...bubble(p, l.text, w));
    } else if (l.tone === 'ctrl') {
      for (const t of wrap(l.text, w - 4)) out.push(ind([{ text: `${o.ascii ? '.' : '·'} ${t}`, fg: p.muted, italic: true }]));
    } else {
      if (!inTurn) { turn += 1; inTurn = true; out.push([], turnHead(p, 'DevWeft agent', `${o.cli} · turn ${turn}`, o.ascii)); }
      const last = l === lastAgent;
      const rows = prose(p, l.text, w - 3, { fg: l.tone === 'error' ? p.failed : last ? p.text : p.dim });
      rows.forEach((r, i) => out.push(ind(i === rows.length - 1 && last && o.streaming ? [...r, { text: o.ascii ? '_' : '▌', fg: p.accent }] : r)));
    }
  }
  flushChips();
  return out;
}
