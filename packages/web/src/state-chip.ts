// State chip (M9-01 correction 1; R-H20 §03 symbols, architect
// correction 2026-12-14): JSX-free createElement version so the
// tasks render test can drive it under node --test. Symbol + label
// only — never colour alone (DW-021) and never a double glyph: the
// §03 symbol IS the icon, so no lucide icon is rendered beside it.
// The glyph comes from the single status-tone authority. Colour
// classes: legacy `state-*` (kept byte-identical) plus the
// `.br-state-*` tinted-chip pair.
import { createElement, type ReactElement } from 'react';
import { stateMeta, blockedLabel } from './dashboard.ts';
import { statusToneOf } from './status-tone.ts';

const h = createElement;

export function StateChip({ state, blockedReason }: { state: string; blockedReason?: string | null }): ReactElement {
  const meta = stateMeta(state);
  const tone = statusToneOf(state);
  const label = state === 'blocked' && blockedReason !== undefined && blockedReason !== null && blockedReason !== ''
    ? blockedLabel(blockedReason)
    : meta.label;
  return h(
    'span',
    { className: `state-chip ${meta.className} br-chip br-state-${tone.tone}` },
    h('span', { className: 'br-symbol', 'aria-hidden': 'true' }, tone.symbol),
    h('span', null, label),

  );
}
