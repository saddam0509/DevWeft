// Status-tone authority (R-H20 webui-brand-polish; DESIGN §03,
// DW-021/DW-024): the ONE pure mapping from a task/worker lifecycle
// status to {tone, symbol, label}. Tones are the §03 semantic rows;
// colours live in tokens.css (--state-*) and the `.br-state-*`
// classes in styles.css — this module carries no hex. State is
// never colour alone: the symbol glyph leads every rendering.
//
//   > Running · + Ready · v Verified · ? Review/Unknown
//   ! Waiting/Blocked/Quota (reason in copy) · x Failed · - Idle
//
// `dashboard.ts` delegates its STATE_LABELS/stateTone/stateMeta to
// here so every consumer (tables, chips, history bands) agrees.

export type StatusToneName =
  | 'running'
  | 'ready'
  | 'verified'
  | 'review'
  | 'waiting'
  | 'failed'
  | 'idle'
  | 'unknown';

export interface StatusTone {
  tone: StatusToneName;
  symbol: string;
  label: string;
}

const KNOWN: Record<string, StatusTone> = {
  // Working now (leased = a worker holds the task).
  leased: { tone: 'running', symbol: '>', label: 'Leased' },
  running: { tone: 'running', symbol: '>', label: 'Running' },
  // Ready to run.
  ready: { tone: 'ready', symbol: '+', label: 'Ready' },
  queued: { tone: 'ready', symbol: '+', label: 'Queued' },
  pending: { tone: 'ready', symbol: '+', label: 'Pending' },
  // Not yet work: idle glyph, honest label (never "+ Ready").
  draft: { tone: 'idle', symbol: '-', label: 'Draft' },
  cancelled: { tone: 'idle', symbol: '-', label: 'Cancelled' },
  // Paused on something: waiting glyph; the reason rides in copy.
  checkpointed: { tone: 'waiting', symbol: '!', label: 'Checkpointed' },
  blocked: { tone: 'waiting', symbol: '!', label: 'Blocked' },
  retryable: { tone: 'waiting', symbol: '!', label: 'Retryable' },
  // A human (or the architect) must look.
  'awaiting-review': { tone: 'review', symbol: '?', label: 'Awaiting review' },
  review: { tone: 'review', symbol: '?', label: 'In review' },
  // Verified lifecycle (controller ALLOWED): pass -> reviewed ->
  // integrated; approved-merge is the owner's final state.
  reviewed: { tone: 'verified', symbol: 'v', label: 'Reviewed' },
  integrated: { tone: 'verified', symbol: 'v', label: 'Integrated' },
  'approved-merge': { tone: 'verified', symbol: 'v', label: 'Approved for merge' },
  done: { tone: 'verified', symbol: 'v', label: 'Done' },
  completed: { tone: 'verified', symbol: 'v', label: 'Done' },
  // Live agent sessions (web-session-terminal).
  waiting: { tone: 'waiting', symbol: '!', label: 'Waiting for input' },
  exited: { tone: 'idle', symbol: '-', label: 'Exited' },
  killed: { tone: 'idle', symbol: '-', label: 'Killed' },
  // Terminal negative outcomes.
  rejected: { tone: 'failed', symbol: 'x', label: 'Rejected' },
  failed: { tone: 'failed', symbol: 'x', label: 'Failed' },
};

/** Every status key this authority knows (for tests and legends). */
export const KNOWN_STATUSES: readonly string[] = Object.keys(KNOWN);

/**
 * Resolve a raw status string to its tone/symbol/label. Unknown or
 * empty input is honest `?` Unknown — the label keeps the raw key so
 * a new controller state is visible verbatim, never dressed up.
 */
export function statusToneOf(status: string): StatusTone {
  const key = typeof status === 'string' ? status.trim() : '';
  const hit = KNOWN[key];
  if (hit) return hit;
  return { tone: 'unknown', symbol: '?', label: key === '' ? 'Unknown' : key };
}

/** CSS class for a tone (`br-state-running` …), colour via tokens. */
export function statusToneClass(status: string): string {
  return `br-state-${statusToneOf(status).tone}`;
}

/**
 * The one human label for a status (WUX-07): a held task reads
 * "On hold" everywhere, any other block reads "Blocked".
 */
export function statusLabel(status: string, blockedReason?: string | null): string {
  if (status === 'blocked' && typeof blockedReason === 'string' && blockedReason.startsWith('owner-hold')) return 'On hold';
  return statusToneOf(status).label;
}
