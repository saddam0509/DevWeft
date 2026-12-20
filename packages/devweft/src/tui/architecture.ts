// TUI architect-plan view (architect-tiers): plain-text lines for the
// read-only `GET /v1/architecture` payload. The same plan the CLI prints:
// active architect (primary or backup), the model step, the hand-back time
// and the one-line note. Unknown fields stay `unknown`; nothing is invented.
function record(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

function text(value: unknown, fallback = 'unknown'): string {
  return typeof value === 'string' && value !== '' ? value : fallback;
}

function iso(ms: unknown): string | null {
  if (typeof ms !== 'number' || !Number.isFinite(ms) || ms <= 0) return null;
  return new Date(ms).toISOString().replace('T', ' ').replace('Z', ' UTC');
}

function clip(line: string, width: number): string {
  const limit = Math.max(20, width | 0);
  if (line.length <= limit) return line;
  // Clip at a word boundary so a timestamp or word is not cut mid-token.
  const available = limit - 1; // leave room for the ellipsis
  const words = line.slice(0, available).split(/\s+/);
  if (words.length <= 1) return `${line.slice(0, available)}…`;
  return `${words.slice(0, -1).join(' ')}…`;
}

/** Render the plan as bounded lines; a malformed payload says so. */
export function architectureLines(payload: unknown, width = 100): string[] {
  const root = record(payload);
  if (Object.keys(root).length === 0) return ['architect plan unavailable'];
  const plan = record(root.plan);
  const active = record(plan.activeArchitect);
  const weight = text(root.weight, 'standard');
  const step = text(plan.step, 'standard');
  const source = text(root.source);
  const issues = Array.isArray(root.issues) ? root.issues.filter((v): v is string => typeof v === 'string') : [];
  const lines: string[] = [];
  lines.push(clip(`architect plan — ${source} (${weight} task, ${step} step)`, width));
  if (Object.keys(active).length === 0) {
    lines.push(clip('active architect: none — no architect model is listed', width));
  } else {
    const onBackup = plan.onBackup === true;
    const handback = iso(plan.handbackAt);
    lines.push(clip(`active architect: ${text(active.label)} (${text(active.tierId)}) on ${text(active.model)}`, width));
    lines.push(
      clip(
        onBackup
          ? `state: backup${handback === null ? ' — hand-back time unknown' : ` — hands back to the primary at ${handback}`}`
          : 'state: primary',
        width,
      ),
    );
  }
  const reviewer = record(plan.reviewer);
  if (Object.keys(reviewer).length > 0) {
    lines.push(clip(`reviewer: ${text(reviewer.label)} on ${text(reviewer.model)}`, width));
  }
  const workers = Array.isArray(plan.workers) ? plan.workers.map(record) : [];
  if (workers.length > 0) {
    lines.push(clip(`workers: ${workers.map((w) => `${text(w.tierId)} on ${text(w.model)}`).join(', ')}`, width));
  }
  if (typeof plan.note === 'string' && plan.note !== '') lines.push(clip(`note: ${plan.note}`, width));
  for (const issue of issues) lines.push(clip(`! ${issue}`, width));
  return lines;
}
