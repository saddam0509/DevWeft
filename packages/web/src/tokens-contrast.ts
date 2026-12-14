// Design-token contrast table (R-G01 brand-design-system, DW-021;
// ADR-041/019): the hex values shipped in `tokens.css` — a projection
// of the canonical `brand.tokens.json` — and the pairs the views
// actually put text (or a non-text indicator) on. `test/tokens-contrast.test.ts`
// asserts WCAG 2.2 AA over this table, so a token edit that weakens
// contrast fails the suite instead of shipping quietly. Pure.

export type ContrastKind = 'text' | 'large-text';

export const REQUIRED_RATIOS: Record<ContrastKind, number> = {
  // WCAG 2.2 AA: 4.5:1 for normal text, 3:1 for large text and for
  // non-text UI components/indicators (the focus ring, control border).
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
 * solid-surface contrast is the conservative check). Glass-panel pairs
 * are checked against the effective composite (glass fill over base),
 * blended in `blendOver` below and carried as hex in the table.
 * Status pairs cover the state text colour on the surface and on its
 * post-mix tint (canonical locked blends: dark 18% over #111A2C, light
 * 10% over #FFFFFF) — tints carry text (chips, diff lines, avatars), so
 * every status-on-tint pair is tabled and must stay ≥4.5:1.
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
// Canonical theme roles (brand §03) shared by the three surfaces.
const DARK = {
  canvas: '#090e1c', surface: '#111a2c', raised: '#18243b',
  text: '#f1f5ff', secondary: '#a9b7d0', muted: '#8597b5',
  link: '#80b2ff', focus: '#67e8f9', action: '#2563eb', control: '#687b9b',
};
const LIGHT = {
  canvas: '#f5f7fc', surface: '#ffffff', raised: '#eaf0fa',
  text: '#101b30', secondary: '#46566f', muted: '#586a83',
  link: '#1d4ed8', focus: '#1d4ed8', action: '#2458cc', control: '#64748b',
};
const DARK_STATUS = {
  running: '#60a5fa', ready: '#67e8f9', verified: '#34d399', review: '#c4b5fd',
  waiting: '#fbbf24', failed: '#fda4af', idle: '#a9b7d0', unknown: '#a9b7d0',
};
const LIGHT_STATUS = {
  running: '#1d4ed8', ready: '#0e7490', verified: '#047857', review: '#6d28d9',
  waiting: '#92400e', failed: '#be123c', idle: '#586a83', unknown: '#586a83',
};
// Locked tint blends from brand.tokens.json (dark 18% over surface,
// light 10% over white); each is asserted against its status colour.
const DARK_TINTS = {
  running: '#1f3351', ready: '#203f51', verified: '#173b40', review: '#313652',
  waiting: '#3b382b', failed: '#3b3344', idle: '#2c364a', unknown: '#2c364a',
};
const LIGHT_TINTS = {
  running: '#e8edfb', ready: '#e7f1f4', verified: '#e6f2ee', review: '#f0eafb',
  waiting: '#f4ece7', failed: '#f9e7ec', idle: '#eef0f3', unknown: '#eef0f3',
};

export const TOKEN_PAIRS: readonly TokenPair[] = [
  {
    name: 'text on base',
    kind: 'text',
    dark: { foreground: DARK.text, background: DARK.canvas },
    light: { foreground: LIGHT.text, background: LIGHT.canvas },
  },
  {
    name: 'text on surface',
    kind: 'text',
    dark: { foreground: DARK.text, background: DARK.surface },
    light: { foreground: LIGHT.text, background: LIGHT.surface },
  },
  {
    name: 'text on raised',
    kind: 'text',
    dark: { foreground: DARK.text, background: DARK.raised },
    light: { foreground: LIGHT.text, background: LIGHT.raised },
  },
  {
    name: 'secondary text on surface',
    kind: 'text',
    dark: { foreground: DARK.secondary, background: DARK.surface },
    light: { foreground: LIGHT.secondary, background: LIGHT.surface },
  },
  {
    name: 'muted text on base',
    kind: 'text',
    dark: { foreground: DARK.muted, background: DARK.canvas },
    light: { foreground: LIGHT.muted, background: LIGHT.canvas },
  },
  {
    name: 'muted text on surface',
    kind: 'text',
    dark: { foreground: DARK.muted, background: DARK.surface },
    light: { foreground: LIGHT.muted, background: LIGHT.surface },
  },
  {
    name: 'muted text on raised',
    kind: 'text',
    dark: { foreground: DARK.muted, background: DARK.raised },
    light: { foreground: LIGHT.muted, background: LIGHT.raised },
  },
  {
    name: 'link on surface',
    kind: 'text',
    dark: { foreground: DARK.link, background: DARK.surface },
    light: { foreground: LIGHT.link, background: LIGHT.surface },
  },
  {
    name: 'state running on surface',
    kind: 'text',
    dark: { foreground: DARK_STATUS.running, background: DARK.surface },
    light: { foreground: LIGHT_STATUS.running, background: LIGHT.surface },
  },
  {
    name: 'state ready on surface',
    kind: 'text',
    dark: { foreground: DARK_STATUS.ready, background: DARK.surface },
    light: { foreground: LIGHT_STATUS.ready, background: LIGHT.surface },
  },
  {
    name: 'state verified on surface',
    kind: 'text',
    dark: { foreground: DARK_STATUS.verified, background: DARK.surface },
    light: { foreground: LIGHT_STATUS.verified, background: LIGHT.surface },
  },
  {
    name: 'state review on surface',
    kind: 'text',
    dark: { foreground: DARK_STATUS.review, background: DARK.surface },
    light: { foreground: LIGHT_STATUS.review, background: LIGHT.surface },
  },
  {
    name: 'state waiting on surface',
    kind: 'text',
    dark: { foreground: DARK_STATUS.waiting, background: DARK.surface },
    light: { foreground: LIGHT_STATUS.waiting, background: LIGHT.surface },
  },
  {
    name: 'state failed on surface',
    kind: 'text',
    dark: { foreground: DARK_STATUS.failed, background: DARK.surface },
    light: { foreground: LIGHT_STATUS.failed, background: LIGHT.surface },
  },
  {
    name: 'state idle on surface',
    kind: 'text',
    dark: { foreground: DARK_STATUS.idle, background: DARK.surface },
    light: { foreground: LIGHT_STATUS.idle, background: LIGHT.surface },
  },
  {
    name: 'state unknown on surface',
    kind: 'text',
    dark: { foreground: DARK_STATUS.unknown, background: DARK.surface },
    light: { foreground: LIGHT_STATUS.unknown, background: LIGHT.surface },
  },
  {
    name: 'focus ring on base',
    kind: 'large-text',
    dark: { foreground: DARK.focus, background: DARK.canvas },
    light: { foreground: LIGHT.focus, background: LIGHT.canvas },
  },
  {
    name: 'focus ring on surface',
    kind: 'large-text',
    dark: { foreground: DARK.focus, background: DARK.surface },
    light: { foreground: LIGHT.focus, background: LIGHT.surface },
  },
  // Glass panels (R-H20): surface alpha over the base —
  // dark #111A2C/0.55 (stronger glass, owner 2026-12-14), light white/0.72 — composited with blendOver
  // above. Text sits on these effective backgrounds inside glass
  // chrome (topbar, sidebar, sheets, palette, rail).
  {
    name: 'text on glass panel',
    kind: 'text',
    dark: { foreground: DARK.text, background: blendOver(DARK.surface, 0.55, DARK.canvas) },
    light: { foreground: LIGHT.text, background: blendOver('#ffffff', 0.72, LIGHT.canvas) },
  },
  {
    name: 'muted text on glass panel',
    kind: 'text',
    dark: { foreground: DARK.muted, background: blendOver(DARK.surface, 0.55, DARK.canvas) },
    light: { foreground: LIGHT.muted, background: blendOver('#ffffff', 0.72, LIGHT.canvas) },
  },
  {
    name: 'state running on glass panel',
    kind: 'text',
    dark: { foreground: DARK_STATUS.running, background: blendOver(DARK.surface, 0.55, DARK.canvas) },
    light: { foreground: LIGHT_STATUS.running, background: blendOver('#ffffff', 0.72, LIGHT.canvas) },
  },
  {
    name: 'state verified on glass panel',
    kind: 'text',
    dark: { foreground: DARK_STATUS.verified, background: blendOver(DARK.surface, 0.55, DARK.canvas) },
    light: { foreground: LIGHT_STATUS.verified, background: blendOver('#ffffff', 0.72, LIGHT.canvas) },
  },
  // Chrome bars (topbar, phone bottom bar): near-opaque frosted fills
  // — 72% canvas (dark) / 82% white (light) over the base — so nav
  // text keeps AA contrast over scrolling content.
  {
    name: 'text on glass bar',
    kind: 'text',
    dark: { foreground: DARK.text, background: blendOver(DARK.canvas, 0.72, DARK.canvas) },
    light: { foreground: LIGHT.text, background: blendOver('#ffffff', 0.82, LIGHT.canvas) },
  },
  {
    name: 'muted text on glass bar',
    kind: 'text',
    dark: { foreground: DARK.muted, background: blendOver(DARK.canvas, 0.72, DARK.canvas) },
    light: { foreground: LIGHT.muted, background: blendOver('#ffffff', 0.82, LIGHT.canvas) },
  },
  // Worst case: dark glass over the brightest ambient glow peak
  // (electric #2563EB at 32% over the canvas).
  {
    name: 'muted text on dark glass over glow peak',
    kind: 'text',
    dark: { foreground: DARK.muted, background: blendOver(DARK.surface, 0.55, blendOver('#2563eb', 0.32, DARK.canvas)) },
    light: { foreground: LIGHT.muted, background: blendOver('#ffffff', 0.72, LIGHT.canvas) },
  },
  // Status text on its post-mix tint (chips, diff lines, avatars carry
  // the status colour on the tint). Minima: dark running 5.00:1, light
  // ready 4.67:1 — both above AA.
  {
    name: 'state running on running tint',
    kind: 'text',
    dark: { foreground: DARK_STATUS.running, background: DARK_TINTS.running },
    light: { foreground: LIGHT_STATUS.running, background: LIGHT_TINTS.running },
  },
  {
    name: 'state ready on ready tint',
    kind: 'text',
    dark: { foreground: DARK_STATUS.ready, background: DARK_TINTS.ready },
    light: { foreground: LIGHT_STATUS.ready, background: LIGHT_TINTS.ready },
  },
  {
    name: 'state verified on verified tint',
    kind: 'text',
    dark: { foreground: DARK_STATUS.verified, background: DARK_TINTS.verified },
    light: { foreground: LIGHT_STATUS.verified, background: LIGHT_TINTS.verified },
  },
  {
    name: 'state review on review tint',
    kind: 'text',
    dark: { foreground: DARK_STATUS.review, background: DARK_TINTS.review },
    light: { foreground: LIGHT_STATUS.review, background: LIGHT_TINTS.review },
  },
  {
    name: 'state waiting on waiting tint',
    kind: 'text',
    dark: { foreground: DARK_STATUS.waiting, background: DARK_TINTS.waiting },
    light: { foreground: LIGHT_STATUS.waiting, background: LIGHT_TINTS.waiting },
  },
  {
    name: 'state failed on failed tint',
    kind: 'text',
    dark: { foreground: DARK_STATUS.failed, background: DARK_TINTS.failed },
    light: { foreground: LIGHT_STATUS.failed, background: LIGHT_TINTS.failed },
  },
  {
    name: 'state idle on idle tint',
    kind: 'text',
    dark: { foreground: DARK_STATUS.idle, background: DARK_TINTS.idle },
    light: { foreground: LIGHT_STATUS.idle, background: LIGHT_TINTS.idle },
  },
  {
    name: 'state unknown on unknown tint',
    kind: 'text',
    dark: { foreground: DARK_STATUS.unknown, background: DARK_TINTS.unknown },
    light: { foreground: LIGHT_STATUS.unknown, background: LIGHT_TINTS.unknown },
  },
  // Primary text on each status tint (tinted chips/avatars also set
  // primary ink on the tint).
  {
    name: 'text on running tint',
    kind: 'text',
    dark: { foreground: DARK.text, background: DARK_TINTS.running },
    light: { foreground: LIGHT.text, background: LIGHT_TINTS.running },
  },
  {
    name: 'text on verified tint',
    kind: 'text',
    dark: { foreground: DARK.text, background: DARK_TINTS.verified },
    light: { foreground: LIGHT.text, background: LIGHT_TINTS.verified },
  },
  {
    name: 'text on failed tint',
    kind: 'text',
    dark: { foreground: DARK.text, background: DARK_TINTS.failed },
    light: { foreground: LIGHT.text, background: LIGHT_TINTS.failed },
  },
  // Control border is a non-text UI boundary (inputs): ≥3:1 on surface.
  {
    name: 'control border on surface',
    kind: 'large-text',
    dark: { foreground: DARK.control, background: DARK.surface },
    light: { foreground: LIGHT.control, background: LIGHT.surface },
  },
  {
    // White `.btn-primary` label on --btn-primary-bg (canonical action
    // fills): Electric #2563EB dark (5.17:1), #2458CC light (6.28:1).
    name: 'primary button text on button fill',
    kind: 'text',
    dark: { foreground: '#ffffff', background: DARK.action },
    light: { foreground: '#ffffff', background: LIGHT.action },
  },
  {
    // Correction 2 diffs: green/red line text on its own tint fill
    // (state-done/--state-done-tint, state-failed/--state-failed-tint) —
    // the +/- glyph leads the line, colour reinforces. Same pairs as
    // verified/failed-on-tint above, named for the diff view.
    name: 'diff added text on added tint',
    kind: 'text',
    dark: { foreground: DARK_STATUS.verified, background: DARK_TINTS.verified },
    light: { foreground: LIGHT_STATUS.verified, background: LIGHT_TINTS.verified },
  },
  {
    name: 'diff removed text on removed tint',
    kind: 'text',
    dark: { foreground: DARK_STATUS.failed, background: DARK_TINTS.failed },
    light: { foreground: LIGHT_STATUS.failed, background: LIGHT_TINTS.failed },
  },
];
