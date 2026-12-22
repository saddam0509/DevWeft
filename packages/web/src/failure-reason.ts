// Human wording for failure / escalation reason codes (web-ux-pass-1 U06):
// one helper for Overview, Workers incidents, History and Activity.

const attempts = (n: number): string => `${n} attempt${n === 1 ? '' : 's'}`;

const COUNTED: Record<string, string> = {
  'exited-without-report': 'ended without a report',
  stalled: 'stalled',
  crashed: 'crashed',
};

/** Clean exits say nothing when another reason explains the failure. */
const CLEAN = new Set(['completed', 'exited']);

const CODE = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;

/** A short sentence for reason codes; anything that is not a code is kept as written. */
export function describeFailureReason(kinds: readonly string[]): string {
  const counts = new Map<string, number>();
  for (const k of kinds) if (k !== '') counts.set(k, (counts.get(k) ?? 0) + 1);
  const explained = [...counts.keys()].some((k) => !CLEAN.has(k));
  const out: string[] = [];
  let exhausted = false;
  for (const [kind, n] of counts) {
    const exit = /^exit-code-(\d+)$/.exec(kind);
    if (kind === 'retries-exhausted' || kind === 'attempts-exhausted') exhausted = true;
    else if (COUNTED[kind] !== undefined) out.push(`${attempts(n)} ${COUNTED[kind]}`);
    else if (exit) out.push(`${attempts(n)} exited with code ${exit[1]}`);
    else if (CLEAN.has(kind)) { if (!explained) out.push(`${attempts(n)} ${kind}`); }
    else out.push(CODE.test(kind) ? kind.replaceAll('-', ' ') : kind);
  }
  if (exhausted) out.push('retries used up');
  return out.join('; ');
}

/** The server's joined `a, b, c` reason string; free text passes through untouched. */
export function describeReasonText(reason: string): string {
  const parts = reason.split(', ');
  return parts.every((p) => CODE.test(p)) ? describeFailureReason(parts) : reason;
}

/** One reason code as a phrase, without counting (a single event's reason). */
export function describeOneReason(reason: string): string {
  if (reason.includes(', ')) return describeReasonText(reason);
  if (!CODE.test(reason)) return reason;
  if (reason === 'retries-exhausted' || reason === 'attempts-exhausted') return 'retries used up';
  const exit = /^exit-code-(\d+)$/.exec(reason);
  if (exit) return `exited with code ${exit[1]}`;
  return COUNTED[reason] ?? reason.replaceAll('-', ' ');
}
