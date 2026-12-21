// Pure ANSI SGR mouse event parser and stdin stream splitter (tui-mouse-support).
// Handles `\x1b[<button;col;row(M|m)` without corrupting ordinary keystrokes or
// throwing on truncated escape sequences. Zero external dependencies.

export type TuiMouseKind = 'press' | 'release' | 'wheel-up' | 'wheel-down' | 'motion';

export interface TuiMouseEvent {
  kind: TuiMouseKind;
  button: 'left' | 'middle' | 'right' | 'wheel' | 'none';
  col: number; // 1-based terminal column
  row: number; // 1-based terminal row
  shift: boolean;
  alt: boolean;
  ctrl: boolean;
  raw: string;
}

const SGR_MOUSE_RE = /\x1b\[<(\d+);(\d+);(\d+)([Mm])/g;

/** Decode a single SGR button/col/row/terminator tuple into a typed mouse event. */
export function decodeSgrMouse(btnCode: number, col: number, row: number, terminator: 'M' | 'm', raw: string): TuiMouseEvent {
  const shift = (btnCode & 4) !== 0;
  const alt = (btnCode & 8) !== 0;
  const ctrl = (btnCode & 16) !== 0;
  const isMotion = (btnCode & 32) !== 0;
  const isWheel = (btnCode & 64) !== 0;
  const low = btnCode & 3;

  if (isWheel) {
    return {
      kind: low === 0 ? 'wheel-up' : 'wheel-down',
      button: 'wheel',
      col,
      row,
      shift,
      alt,
      ctrl,
      raw,
    };
  }
  const button = low === 0 ? 'left' : low === 1 ? 'middle' : low === 2 ? 'right' : 'none';
  const kind: TuiMouseKind = isMotion ? 'motion' : terminator === 'm' ? 'release' : 'press';
  return { kind, button, col, row, shift, alt, ctrl, raw };
}

/**
 * Extract all complete SGR mouse sequences from `chunk` and return the
 * non-mouse text alongside the parsed events (preserving order).
 */
export function splitSgrMouseSequences(chunk: string): { text: string; events: TuiMouseEvent[] } {
  if (!chunk.includes('\x1b[<')) {
    return { text: chunk, events: [] };
  }
  const events: TuiMouseEvent[] = [];
  let text = '';
  let lastIndex = 0;
  SGR_MOUSE_RE.lastIndex = 0;
  for (let match = SGR_MOUSE_RE.exec(chunk); match !== null; match = SGR_MOUSE_RE.exec(chunk)) {
    text += chunk.slice(lastIndex, match.index);
    const btnCode = Number.parseInt(match[1]!, 10);
    const col = Number.parseInt(match[2]!, 10);
    const row = Number.parseInt(match[3]!, 10);
    const term = match[4] as 'M' | 'm';
    if (Number.isFinite(btnCode) && Number.isFinite(col) && Number.isFinite(row) && col > 0 && row > 0) {
      events.push(decodeSgrMouse(btnCode, col, row, term, match[0]));
    }
    lastIndex = match.index + match[0].length;
  }
  text += chunk.slice(lastIndex);
  return { text, events };
}

/**
 * Incremental stream splitter: keeps an incomplete trailing SGR sequence in
 * `pending` until the next chunk arrives, and returns only forwardable text.
 */
export function splitSgrMouseStreamChunk(
  pending: string,
  chunk: string,
): { text: string; events: TuiMouseEvent[]; pending: string } {
  const combined = pending + chunk;
  const { text, events } = splitSgrMouseSequences(combined);
  const marker = text.lastIndexOf('\x1b[<');
  if (marker >= 0) {
    const tail = text.slice(marker);
    // A complete sequence was already consumed; a remaining `ESC [<` is
    // incomplete because it has no terminator yet.
    if (!/[Mm]$/.test(tail)) {
      return { text: text.slice(0, marker), events, pending: tail };
    }
  }
  return { text, events, pending: '' };
}
