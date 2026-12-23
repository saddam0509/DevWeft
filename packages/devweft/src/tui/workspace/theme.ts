// Workspace colour roles (tui-lazygit-redesign; DW-021, ADR-020). Truecolor
// values project brand.tokens.json; the 256- and 16-colour tables are picked
// by hand, never chalk's automatic downsampling (TUI-24: black-on-black
// borders). Dark truecolor/256 paint the brand canvas (agent-progress-board);
// 16-colour, light and high-contrast keep the terminal's own background.

export type WsTheme = 'dark' | 'light' | 'high-contrast';
export type WsDepth = 'truecolor' | '256' | '16' | 'none';

export const WS_ROLES = [
  'text', 'dim', 'muted', 'border', 'borderFocus', 'accent', 'selFg', 'selBg', 'selBgDim', 'surface',
  'running', 'review', 'done', 'failed', 'waiting', 'draft', 'ready', 'diffAdd', 'diffDel', 'hunk', 'canvas', 'agent',
  'bubble', 'teal', 'mark', 'sep', 'bar', 'code', 'faint',
] as const;
export type WsRole = typeof WS_ROLES[number];
export type WsPalette = Record<WsRole, string | undefined>;

type Table = Record<WsRole, string>;

const TRUE: Record<'dark' | 'light', Table> = {
  dark: {
    text: '#F1F5FF', dim: '#A9B7D0', muted: '#8597B5', border: '#26324A', borderFocus: '#67E8F9', accent: '#80B2FF',
    selFg: '#FFFFFF', selBg: '#2563EB', selBgDim: '#18243B', surface: '#111A2C',
    running: '#60A5FA', review: '#C4B5FD', done: '#34D399', failed: '#FDA4AF', waiting: '#FBBF24', draft: '#8597B5', ready: '#67E8F9',
    diffAdd: '#34D399', diffDel: '#FDA4AF', hunk: '#C4B5FD', canvas: '#090E1C', agent: '#A78BFA',
    bubble: '#1E3A8A', teal: '#14B8A6', mark: '#22D3EE', sep: '#1A2438', bar: '#0D1424', code: '#0C1322', faint: '#56657F',
  },
  light: {
    text: '#101B30', dim: '#46566F', muted: '#586A83', border: '#64748B', borderFocus: '#1D4ED8', accent: '#1D4ED8',
    selFg: '#FFFFFF', selBg: '#2458CC', selBgDim: '#EAF0FA', surface: '#FFFFFF',
    running: '#1D4ED8', review: '#6D28D9', done: '#047857', failed: '#BE123C', waiting: '#92400E', draft: '#586A83', ready: '#0E7490',
    diffAdd: '#047857', diffDel: '#BE123C', hunk: '#6D28D9', canvas: '', agent: '#6D28D9',
    bubble: '#DCE7FB', teal: '#0F766E', mark: '#0E7490', sep: '#CBD5E1', bar: '#F1F5F9', code: '#F8FAFC', faint: '#94A3B8',
  },
};

const T256: Record<'dark' | 'light', Record<WsRole, number>> = {
  dark: {
    text: 255, dim: 250, muted: 103, border: 237, borderFocus: 87, accent: 111, selFg: 231, selBg: 26, selBgDim: 237, surface: 235,
    running: 75, review: 183, done: 78, failed: 211, waiting: 221, draft: 103, ready: 81, diffAdd: 114, diffDel: 210, hunk: 183, canvas: 233, agent: 141,
    bubble: 18, teal: 37, mark: 44, sep: 236, bar: 234, code: 234, faint: 60,
  },
  light: {
    text: 234, dim: 240, muted: 244, border: 243, borderFocus: 26, accent: 26, selFg: 231, selBg: 26, selBgDim: 254, surface: 255,
    running: 26, review: 55, done: 29, failed: 161, waiting: 94, draft: 244, ready: 30, diffAdd: 29, diffDel: 161, hunk: 55, canvas: -1, agent: 55,
    bubble: 153, teal: 30, mark: 31, sep: 252, bar: 255, code: 255, faint: 247,
  },
};

// Ink 16-colour names. Borders are never black: white/gray on dark, gray on light.
const T16: Record<WsTheme, Table> = {
  dark: {
    text: 'whiteBright', dim: 'white', muted: 'gray', border: 'white', borderFocus: 'cyanBright', accent: 'cyan',
    selFg: 'whiteBright', selBg: 'blue', selBgDim: 'gray', surface: 'black',
    running: 'blueBright', review: 'magentaBright', done: 'greenBright', failed: 'redBright', waiting: 'yellowBright', draft: 'gray', ready: 'cyanBright',
    diffAdd: 'greenBright', diffDel: 'redBright', hunk: 'magentaBright', canvas: '', agent: 'magentaBright',
    bubble: 'blue', teal: 'cyan', mark: 'cyanBright', sep: 'gray', bar: '', code: '', faint: 'gray',
  },
  light: {
    text: 'black', dim: 'gray', muted: 'gray', border: 'gray', borderFocus: 'blue', accent: 'blue',
    selFg: 'whiteBright', selBg: 'blue', selBgDim: 'white', surface: 'whiteBright',
    running: 'blue', review: 'magenta', done: 'green', failed: 'red', waiting: 'yellow', draft: 'gray', ready: 'cyan',
    diffAdd: 'green', diffDel: 'red', hunk: 'magenta', canvas: '', agent: 'magenta',
    bubble: 'blue', teal: 'cyan', mark: 'cyan', sep: 'gray', bar: '', code: '', faint: 'gray',
  },
  // High contrast: bright ANSI on black at every depth; status keeps its hue (TUI-26).
  'high-contrast': {
    text: 'whiteBright', dim: 'whiteBright', muted: 'white', border: 'whiteBright', borderFocus: 'yellowBright', accent: 'cyanBright',
    selFg: 'black', selBg: 'yellowBright', selBgDim: 'white', surface: 'black',
    running: 'blueBright', review: 'magentaBright', done: 'greenBright', failed: 'redBright', waiting: 'yellowBright', draft: 'white', ready: 'cyanBright',
    diffAdd: 'greenBright', diffDel: 'redBright', hunk: 'magentaBright', canvas: '', agent: 'magentaBright',
    bubble: 'blue', teal: 'cyanBright', mark: 'cyanBright', sep: 'white', bar: '', code: '', faint: 'white',
  },
};

/** The colour value to paint per role, or undefined under NO_COLOR. */
export function wsPalette(theme: WsTheme, depth: WsDepth): WsPalette {
  const out = {} as WsPalette;
  for (const role of WS_ROLES) {
    if (depth === 'none') out[role] = undefined;
    else if (theme === 'high-contrast' || depth === '16') out[role] = T16[theme][role];
    else if (depth === '256') out[role] = `ansi256(${T256[theme][role]})`;
    else out[role] = TRUE[theme][role];
    // '' / -1 mean "leave the terminal's own colour".
    if (out[role] === '' || out[role] === 'ansi256(-1)') out[role] = undefined;
  }
  return out;
}

export const WS_TRUECOLOR = TRUE;
export const WS_THEMES: readonly WsTheme[] = ['dark', 'light', 'high-contrast'];

/** Status → colour role (one story everywhere: list, header, detail). */
export function statusRole(status: string): WsRole {
  switch (status) {
    case 'running': case 'leased': case 'checkpointed': case 'working': return 'running';
    case 'awaiting-review': case 'escalated': case 'review': return 'review';
    case 'reviewed': case 'approved-merge': case 'integrated': case 'done': case 'merged': return 'done';
    case 'failed': case 'rejected': case 'killed': return 'failed';
    case 'blocked': case 'retryable': case 'waiting': return 'waiting';
    case 'draft': return 'waiting';
    case 'cancelled': case 'exited': case 'idle': return 'dim';
    case 'ready': case 'queued': return 'ready';
    default: return 'muted';
  }
}
