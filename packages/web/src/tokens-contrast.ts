// Design-token contrast table (M9-01, DW-021; ADR-041/019): the hex
// values shipped in `tokens.css` and the pairs the views actually put
// text (or a non-text indicator) on. `test/tokens-contrast.test.ts`
// asserts WCAG 2.2 AA over this table, so a token edit that weakens
// contrast fails the suite instead of shipping quietly. Pure.

export type ContrastKind = 'text' | 'large-text';

export const REQUIRED_RATIOS: Record<ContrastKind, number> = {
  // WCAG 2.2 AA: 4.5:1 for normal text, 3:1 for large text and for
  // non-text UI components/indicators (the focus ring).
  text: 4.5,
  'large-text': 3,
};

export interface TokenPairTheme {
  foreground: string;
  background: string;
}

export interface TokenPair {
  name: string;
  kind: ContrastKind;
  dark: TokenPairTheme;
  light: TokenPairTheme;
}

/** sRGB relative luminance per WCAG 2.x (threshold 0.03928, γ 2.4). */
function luminance(hex: string): number {
  const expanded = hex.length === 4
    ? `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}`
    : hex;
  const channel = (at: number): number => {
    const raw = parseInt(expanded.slice(at, at + 2), 16) / 255;
    return raw <= 0.03928 ? raw / 12.92 : Math.pow((raw + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

/** WCAG contrast ratio between two hex colours (`#rgb` or `#rrggbb`). */
export function contrastRatio(foreground: string, background: string): number {
  const a = luminance(foreground);
  const b = luminance(background);
  const lighter = Math.max(a, b);
  const darker = Math.min(a, b);
  return (lighter + 0.05) / (darker + 0.05);
}

/**
 * The pairs the shell and views render. Backgrounds are the solid
 * surfaces behind glass (glass is translucent over these bases, so
 * solid-surface contrast is the conservative check). Correction 1
 * adds the glass-panel pairs: text on a frosted/translucent panel is
 * checked against the effective composite (glass fill over base),
 * blended in `blendOver` below and carried as hex in the table.
 * State pairs are the state text colour on the surface it sits on;
 * the state tint backgrounds are decorative behind the icon + label,
 * never the sole carrier, and are shaped to stay close to the surface
 * luminance.
 */

/** Composite a translucent foreground over a solid background (§ alpha blend). */
export function blendOver(foreground: string, alpha: number, background: string): string {
  const rgb = (hex: string): [number, number, number] => [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  ];
  const [fr, fg, fb] = rgb(foreground);
  const [br, bg, bb] = rgb(background);
  const mix = (f: number, b: number): number => Math.round(f * alpha + b * (1 - alpha));
  const hex = (n: number): string => n.toString(16).padStart(2, '0');
  return `#${hex(mix(fr, br))}${hex(mix(fg, bg))}${hex(mix(fb, bb))}`;
}
export const TOKEN_PAIRS: readonly TokenPair[] = [
  {
    name: 'text on base',
    kind: 'text',
    dark: { foreground: '#eef0ff', background: '#0b0d1a' },
    light: { foreground: '#161a33', background: '#f6f7fc' },
  },
  {
    name: 'text on surface',
    kind: 'text',
    dark: { foreground: '#eef0ff', background: '#141838' },
    light: { foreground: '#161a33', background: '#ffffff' },
  },
  {
    name: 'muted text on base',
    kind: 'text',
    dark: { foreground: '#aeb4dd', background: '#0b0d1a' },
    light: { foreground: '#4b5170', background: '#f6f7fc' },
  },
  {
    name: 'muted text on surface',
    kind: 'text',
    dark: { foreground: '#aeb4dd', background: '#141838' },
    light: { foreground: '#4b5170', background: '#ffffff' },
  },
  {
    name: 'state running on surface',
    kind: 'text',
    dark: { foreground: '#7dd3fc', background: '#141838' },
    light: { foreground: '#0369a1', background: '#ffffff' },
  },
  {
    name: 'state review on surface',
    kind: 'text',
    dark: { foreground: '#fbbf24', background: '#141838' },
    light: { foreground: '#92400e', background: '#ffffff' },
  },
  {
    name: 'state failed on surface',
    kind: 'text',
    dark: { foreground: '#fca5a5', background: '#141838' },
    light: { foreground: '#b91c1c', background: '#ffffff' },
  },
  {
    name: 'state done on surface',
    kind: 'text',
    dark: { foreground: '#6ee7b7', background: '#141838' },
    light: { foreground: '#065f46', background: '#ffffff' },
  },
  {
    name: 'accent on surface',
    kind: 'text',
    dark: { foreground: '#a5b4fc', background: '#141838' },
    light: { foreground: '#4338ca', background: '#ffffff' },
  },
  {
    name: 'focus ring on base',
    kind: 'large-text',
    dark: { foreground: '#facc15', background: '#0b0d1a' },
    light: { foreground: '#b45309', background: '#f6f7fc' },
  },
  // Correction 1 glass panels: 4% white (dark) / 62% white (light)
  // over the base, composited with blendOver above. Text sits on
  // these effective backgrounds inside .panel / stat tiles / sheets.
  {
    name: 'text on glass panel',
    kind: 'text',
    dark: { foreground: '#eef0ff', background: blendOver('#ffffff', 0.04, '#0b0d1a') },
    light: { foreground: '#161a33', background: blendOver('#ffffff', 0.62, '#f6f7fc') },
  },
  {
    name: 'muted text on glass panel',
    kind: 'text',
    dark: { foreground: '#aeb4dd', background: blendOver('#ffffff', 0.04, '#0b0d1a') },
    light: { foreground: '#4b5170', background: blendOver('#ffffff', 0.62, '#f6f7fc') },
  },
  {
    name: 'state running on glass panel',
    kind: 'text',
    dark: { foreground: '#7dd3fc', background: blendOver('#ffffff', 0.04, '#0b0d1a') },
    light: { foreground: '#0369a1', background: blendOver('#ffffff', 0.62, '#f6f7fc') },
  },
  {
    name: 'state done on glass panel',
    kind: 'text',
    dark: { foreground: '#6ee7b7', background: blendOver('#ffffff', 0.04, '#0b0d1a') },
    light: { foreground: '#065f46', background: blendOver('#ffffff', 0.62, '#f6f7fc') },
  },
  // Chrome bars (topbar, phone bottom bar): near-opaque frosted fills
  // — 88% indigo-night (dark) / 82% white (light) over the base — so
  // nav text keeps AA contrast over scrolling content.
  {
    name: 'text on glass bar',
    kind: 'text',
    dark: { foreground: '#eef0ff', background: blendOver('#0b0d1a', 0.88, '#0b0d1a') },
    light: { foreground: '#161a33', background: blendOver('#ffffff', 0.82, '#f6f7fc') },
  },
  {
    name: 'muted text on glass bar',
    kind: 'text',
    dark: { foreground: '#aeb4dd', background: blendOver('#0b0d1a', 0.88, '#0b0d1a') },
    light: { foreground: '#4b5170', background: blendOver('#ffffff', 0.82, '#f6f7fc') },
  },
  // Correction 2 diffs: green/red line text on its own tint fill
  // (state-done/--state-done-tint, state-failed/--state-failed-tint in
  // tokens.css) — the +/- glyph leads the line, colour reinforces.
  {
    name: 'diff added text on added tint',
    kind: 'text',
    dark: { foreground: '#6ee7b7', background: '#0d2f24' },
    light: { foreground: '#065f46', background: '#d1fae5' },
  },
  {
    // M11-02: white `.btn-primary` label on --btn-primary-bg. The old
    // fill (--accent-1 #7c6cf0) with white text measured 3.99:1, below
    // AA for normal button text; the tabled fills keep the violet
    // identity in both themes.
    name: 'primary button text on button fill',
    kind: 'text',
    dark: { foreground: '#ffffff', background: '#6453db' },
    light: { foreground: '#ffffff', background: '#4338ca' },
  },
  {
    name: 'diff removed text on removed tint',
    kind: 'text',
    dark: { foreground: '#fca5a5', background: '#3a1620' },
    light: { foreground: '#b91c1c', background: '#fee2e2' },
  },
];
