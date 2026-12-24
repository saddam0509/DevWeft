// A cell canvas the workspace paints into; Ink only writes the finished rows.
// Painting overlays last makes them float over the layout (TUI-13).
import { displayWidth } from '../model.ts';
import { oneLine } from '../conversation.ts';

export interface Style { fg?: string | undefined; bg?: string | undefined; bold?: boolean | undefined; inverse?: boolean | undefined; underline?: boolean | undefined; italic?: boolean | undefined }
interface Cell extends Style { ch: string }
export interface Run extends Style { text: string }

export interface Borders { tl: string; tr: string; bl: string; br: string; h: string; v: string; lt: string; rt: string }
export const ROUND: Borders = { tl: '╭', tr: '╮', bl: '╰', br: '╯', h: '─', v: '│', lt: '├', rt: '┤' };
export const HEAVY: Borders = { tl: '┏', tr: '┓', bl: '┗', br: '┛', h: '━', v: '┃', lt: '┣', rt: '┫' };
export const ASCII: Borders = { tl: '+', tr: '+', bl: '+', br: '+', h: '-', v: '|', lt: '+', rt: '+' };

/** One-cell glyphs and their ASCII stand-ins for DEVWEFT_ASCII=1 (SCR-13): same width, so layout never shifts. */
const ASCII_FOLD: Readonly<Record<string, string>> = {
  '◆': '*', '◇': '*', '◐': '~', '◑': '~', '●': '#', '○': 'o', '✓': '+', '✔': '+', '✗': 'x', '✖': 'x', '⏎': '<', '⇅': '=',
  '▸': '>', '▶': '>', '›': '>', '❯': '>', '⌄': 'v', '↳': '-', '→': '>', '←': '<', '↑': '^', '↓': 'v', '…': '~', '·': '.',
  '▎': '|', '▏': '|', '━': '=', '─': '-', '│': '|', '╭': '+', '╮': '+', '╰': '+', '╯': '+', '├': '+', '┤': '+',
  '┏': '+', '┓': '+', '┗': '+', '┛': '+', '┃': '|', '┣': '+', '┫': '+', '■': '#', '□': 'o', '⟳': '@', '⎇': '@',
  '✎': '*', 'ℹ': 'i', '⚠': '!', '•': '*', '—': '-', '–': '-', '×': 'x', '▲': '^', '▼': 'v', '◂': '<',
};

export class Canvas {
  readonly cols: number;
  readonly rows: number;
  private grid: Cell[][];
  private base: Style;
  private ascii: boolean;
  /** `base` fills every cell that sets no fg/bg of its own (the brand canvas); `ascii` folds glyphs to ASCII. */
  constructor(cols: number, rows: number, base: Style = {}, ascii = false) {
    this.ascii = ascii;
    this.base = base;
    this.cols = cols;
    this.rows = rows;
    this.grid = Array.from({ length: rows }, () => Array.from({ length: cols }, () => ({ ch: ' ', ...base })));
  }

  /** Write text at (x,y), clipped to `maxW` cells; returns cells used. Control chars are stripped. */
  text(x: number, y: number, raw: string, style: Style = {}, maxW = this.cols - x): number {
    if (y < 0 || y >= this.rows || maxW <= 0) return 0;
    const text = oneLine(raw);
    let cx = x;
    const end = Math.min(this.cols, x + maxW);
    for (const ch of text) {
      const w = displayWidth(ch);
      if (w === 0) continue;
      if (cx + w > end) {
        // Mark the cut with an ellipsis in the last cell we own.
        if (end - 1 >= x && end - 1 < this.cols) this.set(end - 1, y, '…', style);
        return end - x;
      }
      if (cx >= 0) {
        this.set(cx, y, ch, style);
        if (w === 2 && cx + 1 < this.cols) this.set(cx + 1, y, '', style);
      }
      cx += w;
    }
    return cx - x;
  }

  set(x: number, y: number, ch: string, style: Style): void {
    const row = this.grid[y];
    if (!row || x < 0 || x >= this.cols) return;
    row[x] = { ch: this.ascii ? (ASCII_FOLD[ch] ?? ch) : ch, ...style, fg: style.fg ?? this.base.fg, bg: style.bg ?? this.base.bg };
  }

  /** Restyle a span without changing its characters (selection bars). */
  paint(x: number, y: number, w: number, style: Style): void {
    const row = this.grid[y];
    if (!row) return;
    for (let i = Math.max(0, x); i < Math.min(this.cols, x + w); i += 1) {
      const c = row[i] as Cell;
      row[i] = { ...c, ...style, fg: style.fg ?? c.fg, bg: style.bg ?? c.bg };
    }
  }

  fill(x: number, y: number, w: number, h: number, style: Style = {}): void {
    for (let r = y; r < y + h; r += 1) for (let c = x; c < x + w; c += 1) this.set(c, r, ' ', style);
  }

  box(x: number, y: number, w: number, h: number, b: Borders, style: Style): void {
    if (w < 2 || h < 2) return;
    this.set(x, y, b.tl, style);
    this.set(x + w - 1, y, b.tr, style);
    this.set(x, y + h - 1, b.bl, style);
    this.set(x + w - 1, y + h - 1, b.br, style);
    for (let i = x + 1; i < x + w - 1; i += 1) { this.set(i, y, b.h, style); this.set(i, y + h - 1, b.h, style); }
    for (let j = y + 1; j < y + h - 1; j += 1) { this.set(x, j, b.v, style); this.set(x + w - 1, j, b.v, style); }
  }

  /** Rows as styled runs (adjacent cells with one style merge). */
  runs(): Run[][] {
    return this.grid.map((row) => {
      const out: Run[] = [];
      for (const c of row) {
        if (c.ch === '') continue;
        const last = out[out.length - 1];
        if (last && last.fg === c.fg && last.bg === c.bg && last.bold === c.bold && last.inverse === c.inverse && last.underline === c.underline && last.italic === c.italic) last.text += c.ch;
        else out.push({ text: c.ch, fg: c.fg, bg: c.bg, bold: c.bold, inverse: c.inverse, underline: c.underline, italic: c.italic });
      }
      return out;
    });
  }

  /** Plain text rows (tests and accessibility). */
  lines(): string[] {
    return this.grid.map((row) => row.map((c) => c.ch).join('').replace(/\s+$/, ''));
  }
}
