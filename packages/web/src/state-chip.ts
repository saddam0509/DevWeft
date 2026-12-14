// State chip (M9-01 correction 1): JSX-free createElement version so
// the tasks render test can drive it under node --test. Icon + label,
// never colour alone (DW-021). The dashboard `.tsx` view keeps its
// own JSX copy; both read `stateMeta` from dashboard.ts.
import { createElement, type ReactElement } from 'react';
import { BadgeCheck, Ban, Circle, Hourglass, Play, X, type LucideIcon } from 'lucide-react';
import { stateMeta, blockedLabel } from './dashboard.ts';

function stateIcon(state: string): LucideIcon {
  switch (state) {
    case 'running': return Play;
    case 'awaiting-review':
    case 'review': return Hourglass;
    case 'failed': return Ban;
    case 'cancelled': return X;
    case 'done':
    case 'completed':
    // Controller verified states (reviewed/integrated/approved-merge).
    case 'reviewed':
    case 'integrated':
    case 'approved-merge':
      return BadgeCheck;
    default: return Circle;
  }
}

const h = createElement;

export function StateChip({ state, blockedReason }: { state: string; blockedReason?: string | null }): ReactElement {
  const meta = stateMeta(state);
  const label = state === 'blocked' && blockedReason !== undefined && blockedReason !== null && blockedReason !== ''
    ? blockedLabel(blockedReason)
    : meta.label;
  const Icon = stateIcon(state);
  return h(
    'span',
    { className: `state-chip ${meta.className}` },
    h(Icon, { size: 13, 'aria-hidden': 'true' }),
    h('span', null, label),
  );
}
