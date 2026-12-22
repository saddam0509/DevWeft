// SGR-only ANSI parser for session screen captures (tmux capture-pane -e).
// Colour/bold survive; every other escape and control character is dropped,
// so an agent's output can never move our cursor or retitle the terminal.

export interface Styled { text: string; fg?: string | undefined; bg?: string | undefined; bold?: boolean | undefined }

const NAMES = ['black', 'red', 'green', 'yellow', 'blue', 'magenta', 'cyan', 'white'];
// eslint-disable-next-line no-control-regex
const ESC_RE = /\u001b\[([0-9;:]*)([A-Za-z])|\u001b\][^\u0007\u001b]*(?:\u0007|\u001b\\)?|\u001b[@-_]?/g;

function colour(ps: number[], i: number): { value: string | undefined; used: number } {
  if (ps[i + 1] === 5 && ps[i + 2] !== undefined) return { value: `ansi256(${ps[i + 2]})`, used: 2 };
  if (ps[i + 1] === 2 && ps[i + 4] !== undefined) {
    const hex = (n: number): string => Math.max(0, Math.min(255, n)).toString(16).padStart(2, '0');
    return { value: `#${hex(ps[i + 2] as number)}${hex(ps[i + 3] as number)}${hex(ps[i + 4] as number)}`, used: 4 };
  }
  return { value: undefined, used: 0 };
}

/** One styled-run array per line. */
export function parseAnsiLines(text: string): Styled[][] {
  const out: Styled[][] = [];
  let fg: string | undefined;
  let bg: string | undefined;
  let bold = false;
  for (const line of text.replace(/\r\n?/g, '\n').split('\n')) {
    const runs: Styled[] = [];
    let last = 0;
    const push = (chunk: string): void => {
      // eslint-disable-next-line no-control-regex
      const clean = chunk.replace(/\t/g, '    ').replace(/[\u0000-\u001f\u007f-\u009f]/g, '');
      if (clean !== '') runs.push({ text: clean, fg, bg, bold });
    };
    ESC_RE.lastIndex = 0;
    for (let m = ESC_RE.exec(line); m !== null; m = ESC_RE.exec(line)) {
      push(line.slice(last, m.index));
      last = m.index + m[0].length;
      if (m[2] !== 'm') continue;
      const ps = (m[1] ?? '').split(/[;:]/).map((p) => (p === '' ? 0 : Number(p)));
      for (let i = 0; i < ps.length; i += 1) {
        const p = ps[i] as number;
        if (p === 0) { fg = undefined; bg = undefined; bold = false; }
        else if (p === 1) bold = true;
        else if (p === 22) bold = false;
        else if (p >= 30 && p <= 37) fg = NAMES[p - 30];
        else if (p >= 90 && p <= 97) fg = `${NAMES[p - 90]}Bright`;
        else if (p >= 40 && p <= 47) bg = NAMES[p - 40];
        else if (p >= 100 && p <= 107) bg = `${NAMES[p - 100]}Bright`;
        else if (p === 39) fg = undefined;
        else if (p === 49) bg = undefined;
        else if (p === 38 || p === 48) {
          const c = colour(ps, i);
          if (p === 38) fg = c.value; else bg = c.value;
          i += c.used;
        }
      }
    }
    push(line.slice(last));
    out.push(runs);
  }
  while (out.length > 0 && (out[out.length - 1] as Styled[]).length === 0) out.pop();
  return out;
}
