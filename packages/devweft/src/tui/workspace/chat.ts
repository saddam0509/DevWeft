// Chat pane styling (agent-progress-board): each kind of transcript line has
// its own glyph and colour, so it stays readable under NO_COLOR too.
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

/** Diff colours apply only inside a real diff (a ```diff fence or after an @@ hunk), never to prose bullets. */
function diffStyle(p: WsPalette, line: string): Style | null {
  if (line.startsWith('@@')) return { fg: p.hunk, bold: true };
  if (line.startsWith('+')) return { fg: p.diffAdd };
  if (line.startsWith('-')) return { fg: p.diffDel };
  return null;
}

function body(p: WsPalette, text: string, w: number, base: Style): Run[][] {
  const out: Run[][] = [];
  let fence = false;
  let hunk = false;
  for (const para of text.split('\n')) {
    if (para.startsWith('```')) { fence = !fence && para.startsWith('```diff'); hunk = false; }
    if (para.startsWith('@@')) hunk = true;
    else if (hunk && !/^[ +\-\\]/.test(para)) hunk = false;
    const diff = fence || hunk ? diffStyle(p, para) : null;
    for (const line of wrap(para, w)) out.push(diff ? [{ ...diff, text: line }] : rich(p, line, base));
  }
  return out;
}

const RESULT_DIFF_MAX = 20;

/** Task checkout paths (`…/checkouts/<project>/<task>/x`) read as `./x`; the root alone as `.`. */
export function shortPaths(text: string): string {
  return text.replace(/\S*\/checkouts\/[^/\s]+\/[^/\s]+(\/|(?=[\s,:;)]|$))/g, (_m, slash: string) => (slash === '/' ? './' : '.'));
}

export function chatLines(p: WsPalette, lines: readonly ChatLine[], width: number, ascii = false): Run[][] {
  const w = Math.max(10, width - 2);
  const out: Run[][] = [];
  const block = (lead: Run, indent: string, rows: Run[][]): void => {
    rows.forEach((row, i) => out.push([i === 0 ? lead : { text: indent }, ...row]));
  };
  for (const l of lines) {
    if (l.tone === 'you') {
      // Raised line across the pane, cyan bar on the left.
      for (const row of body(p, l.text, w - 1, { fg: p.text, bold: true })) {
        const pad = Math.max(0, w - row.reduce((n, r) => n + displayWidth(r.text), 0));
        out.push([{ text: ascii ? '| ' : '▌ ', fg: p.borderFocus, bg: p.selBgDim }, ...[...row, { text: ' '.repeat(pad) }].map((r) => ({ ...r, bg: p.selBgDim }))]);
      }
    } else if (l.tone === 'agent') {
      block({ text: ascii ? '* ' : '✦ ', fg: p.agent, bold: true }, '  ', body(p, l.text, w, { fg: p.text }));
    } else if (l.tone === 'error') {
      block({ text: ascii ? 'x ' : '✗ ', fg: p.failed, bold: true }, '  ', body(p, l.text, w, { fg: p.failed }));
    } else if (l.tone === 'ctrl') {
      block({ text: ascii ? '. ' : '· ', fg: p.muted }, '  ', wrap(l.text, w).map((t) => [{ text: t, fg: p.muted, italic: true }]));
    } else {
      const name = l.tool ?? 'tool';
      // A bare `result` turn belongs to the call above it.
      if (name !== 'result') {
        const head: Run[] = [{ text: name, fg: p.waiting, bold: true }, { text: ' ' }];
        const arg = shortPaths(l.arg ?? (l.tool ? '' : l.text)).replace(/\s+/g, ' ');
        const room = Math.max(10, w - displayWidth(name) - 1);
        const rows = wrap(arg, room).slice(0, 3).map((t) => rich(p, t, { fg: p.muted }));
        const size: Run[] = l.added === undefined ? [] : [{ text: ` +${l.added}`, fg: p.diffAdd }, { text: ` −${l.removed ?? 0}`, fg: p.diffDel }];
        block({ text: ascii ? 'o ' : '● ', fg: p.waiting }, ' '.repeat(displayWidth(name) + 3), (rows.length ? rows : [[]]).map((row, i, all) => [...(i === 0 ? head : []), ...row, ...(i === all.length - 1 ? size : [])]));
      }
      if (l.result !== undefined || l.failed) {
        const result = shortPaths(l.result ?? '');
        const isDiff = /^@@ /m.test(result);
        const shown = isDiff ? result.split('\n').slice(0, RESULT_DIFF_MAX).join('\n') : (result.split('\n')[0] ?? '').slice(0, 200);
        const mark: Run = l.failed ? { text: `  ${ascii ? 'x' : '✗'} `, fg: p.failed, bold: true } : { text: `  ${ascii ? 'v' : '✓'} `, fg: p.done, bold: true };
        block(mark, '    ', body(p, shown, Math.max(10, w - 4), { fg: l.failed ? p.failed : p.muted }));
      }
    }
  }
  return out;
}
