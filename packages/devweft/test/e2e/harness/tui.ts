// tmux driver for the real TUI: a private `tmux -L <unique>` server per instance, fixed size,
// plain and SGR capture, key and mouse input, waitFor, and cell colour lookup.
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { MAIN, REPO_ROOT, waitFor, type Controller } from './controller.ts';

export interface Cell { ch: string; fg: string; bg: string; bold: boolean; inverse: boolean }

/** Colour names: 'default', '0'..'255' (palette) or '#rrggbb' (truecolor). */
function extended(p: number[], i: number): [string, number] {
  if (p[i + 1] === 5) return [String(p[i + 2]), i + 2];
  if (p[i + 1] === 2) return [`#${p.slice(i + 2, i + 5).map((n) => n.toString(16).padStart(2, '0')).join('')}`, i + 4];
  return ['default', i];
}

/** Parse `capture-pane -e` output into rows of cells. */
// shortcut: one code point = one cell; wide (CJK/emoji) glyphs would shift columns. The TUI draws none.
export function parseSgr(text: string): Cell[][] {
  const rows: Cell[][] = [[]];
  let fg = 'default';
  let bg = 'default';
  let bold = false;
  let inverse = false;
  // CSI ... m (style), other CSI, OSC, charset shifts, newline, or one code point.
  const token = /\x1b\[([0-9;:]*)m|\x1b\[[0-9;?]*[A-Za-z]|\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)|\x1b[()][A-Z0-9]|[\x0e\x0f\r]|\n|./gu;
  for (const m of text.matchAll(token)) {
    const t = m[0];
    if (m[1] !== undefined) {
      const p = m[1] === '' ? [0] : m[1].split(/[;:]/).map(Number);
      for (let i = 0; i < p.length; i++) {
        const n = p[i] as number;
        if (n === 0) { fg = bg = 'default'; bold = inverse = false; }
        else if (n === 1) bold = true;
        else if (n === 22) bold = false;
        else if (n === 7) inverse = true;
        else if (n === 27) inverse = false;
        else if (n >= 30 && n <= 37) fg = String(n - 30);
        else if (n >= 90 && n <= 97) fg = String(n - 82);
        else if (n >= 40 && n <= 47) bg = String(n - 40);
        else if (n >= 100 && n <= 107) bg = String(n - 92);
        else if (n === 39) fg = 'default';
        else if (n === 49) bg = 'default';
        else if (n === 38) [fg, i] = extended(p, i);
        else if (n === 48) [bg, i] = extended(p, i);
      }
    } else if (t === '\n') rows.push([]);
    else if (t[0] !== '\x1b' && t !== '\x0e' && t !== '\x0f' && t !== '\r') rows.at(-1)!.push({ ch: t, fg, bg, bold, inverse });
  }
  return rows;
}

export interface TuiOptions {
  cols?: number;
  rows?: number;
  /** Command to run; default is the TUI from source. */
  command?: string[];
  env?: NodeJS.ProcessEnv;
}

const quote = (s: string): string => `'${s.replaceAll("'", `'\\''`)}'`;

export class TmuxTui {
  readonly socket = `dwe2e-${process.pid}-${randomBytes(4).toString('hex')}`;
  readonly cols: number;
  readonly rows: number;

  constructor(opts: TuiOptions = {}) {
    this.cols = opts.cols ?? 120;
    this.rows = opts.rows ?? 30;
    const command = opts.command ?? [process.execPath, MAIN, 'tui'];
    const env: NodeJS.ProcessEnv = { ...(opts.env ?? process.env), TERM: 'xterm-256color', COLORTERM: 'truecolor' };
    delete env.TMUX;
    delete env.NO_COLOR;
    // remain-on-exit keeps the last screen readable if the program exits.
    this.tmux(['set', '-g', 'remain-on-exit', 'on', ';', 'set', '-g', 'default-terminal', 'tmux-256color', ';',
      'new-session', '-d', '-s', 'tui', '-x', String(this.cols), '-y', String(this.rows), '-c', REPO_ROOT,
      command.map(quote).join(' ')], env, ['start-server', ';']);
  }

  static forController(c: Controller, opts: TuiOptions = {}): TmuxTui {
    return new TmuxTui({ ...opts, env: c.env });
  }

  private tmux(args: string[], env?: NodeJS.ProcessEnv, prefix: string[] = []): string {
    const r = spawnSync('tmux', ['-L', this.socket, '-f', '/dev/null', ...prefix, ...args], { encoding: 'utf8', ...(env ? { env } : {}) });
    if (r.status !== 0) throw new Error(`tmux ${args.join(' ')} failed: ${r.stderr ?? r.error?.message}`);
    return r.stdout;
  }

  /** tmux key names: 'Enter', 'Escape', 'Tab', 'F1', 'C-p', 'Up', or single characters. */
  sendKeys(...keys: string[]): void {
    this.tmux(['send-keys', '-t', 'tui', ...keys]);
  }

  /** Type text literally. */
  type(text: string): void {
    this.tmux(['send-keys', '-t', 'tui', '-l', '--', text]);
  }

  /** Left click at a 0-based cell, as the terminal reports it with SGR mouse mode on. */
  click(col: number, row: number): void {
    this.type(`\x1b[<0;${col + 1};${row + 1}M`);
    this.type(`\x1b[<0;${col + 1};${row + 1}m`);
  }

  /** Click the first cell of the first on-screen occurrence of `text`. */
  clickText(text: string): void {
    const at = this.find(text);
    if (!at) throw new Error(`"${text}" not on screen:\n${this.capture()}`);
    this.click(at.col, at.row);
  }

  capture(opts: { colours?: boolean } = {}): string {
    return this.tmux(['capture-pane', '-p', '-t', 'tui', ...(opts.colours ? ['-e'] : [])]);
  }

  find(text: string): { row: number; col: number } | null {
    const lines = this.capture().split('\n');
    for (let row = 0; row < lines.length; row++) {
      const i = lines[row]!.indexOf(text);
      if (i >= 0) return { row, col: [...lines[row]!.slice(0, i)].length };
    }
    return null;
  }

  /** Style of one 0-based cell; a blank default cell beyond the captured line. */
  cell(col: number, row: number): Cell {
    return parseSgr(this.capture({ colours: true }))[row]?.[col] ?? { ch: ' ', fg: 'default', bg: 'default', bold: false, inverse: false };
  }

  /** Style of the first cell of the first occurrence of `text`. */
  styleOf(text: string): Cell {
    const at = this.find(text);
    if (!at) throw new Error(`"${text}" not on screen:\n${this.capture()}`);
    return this.cell(at.col, at.row);
  }

  async waitFor(expected: string | RegExp, timeoutMs = 10_000): Promise<string> {
    let screen = '';
    try {
      await waitFor(() => {
        screen = this.capture();
        return typeof expected === 'string' ? screen.includes(expected) : expected.test(screen);
      }, String(expected), timeoutMs);
    } catch (err) {
      throw new Error(`${(err as Error).message}\n--- screen ---\n${screen}`);
    }
    return screen;
  }

  /** True once the program in the pane has exited. */
  exited(): boolean {
    return this.tmux(['display-message', '-p', '-t', 'tui', '#{pane_dead}']).trim() === '1';
  }

  kill(): void {
    spawnSync('tmux', ['-L', this.socket, 'kill-server'], { stdio: 'ignore' });
  }
}
