// Status badge (web-premium-shell WUX-07/WUX-20; DESIGN §03): one
// badge for every task/worker status — a 12 px Lucide icon plus the
// label, tinted by tone. Label and tone come from the single
// status-tone authority (`statusLabel`), so Overview, Tasks, Reviews
// and the task page always agree. Never colour alone (DW-021).
import { createElement, type ReactElement } from 'react';
import {
  CheckCircle2, Circle, CircleDashed, CircleDot, CircleHelp, Eye, PauseCircle, XCircle, type LucideIcon,
} from 'lucide-react';
import { statusLabel, statusToneOf, type StatusToneName } from './status-tone.ts';

const h = createElement;

export const TONE_ICONS: Record<StatusToneName, LucideIcon> = {
  running: CircleDot,
  ready: Circle,
  verified: CheckCircle2,
  review: Eye,
  waiting: PauseCircle,
  failed: XCircle,
  idle: CircleDashed,
  unknown: CircleHelp,
};

export function StatusBadge({ state, blockedReason, label }: { state: string; blockedReason?: string | null; label?: string }): ReactElement {
  const tone = statusToneOf(state).tone;
  return h(
    'span',
    { className: `badge state-chip br-chip br-state-${tone}`, 'data-tone': tone },
    h(TONE_ICONS[tone] as never, { size: 12, 'aria-hidden': 'true', className: tone === 'running' ? 'badge-icon badge-pulse' : 'badge-icon', strokeWidth: 2.25 }),
    h('span', null, label ?? statusLabel(state, blockedReason)),
  );
}

/** Legacy name kept for existing call sites. */
export const StateChip = StatusBadge;
