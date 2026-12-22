// Architect plan view (architect-tiers): a pure model over the read-only
// `GET /v1/architecture` payload. It names the active architect, whether it
// is the primary or a backup, the model step and the hand-back time. Unknown
// data stays unknown; nothing is invented.
export interface ArchitecturePlanView {
  headline: string;
  sourceLabel: string;
  weightLabel: string;
  activeLabel: string;
  modelLabel: string;
  stepLabel: string;
  /** `primary` or `backup`; null when no architect is available. */
  stateLabel: string | null;
  handbackLabel: string | null;
  note: string | null;
  reviewerLabel: string | null;
  workersLabel: string | null;
  problems: string[];
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

function str(value: unknown): string | null {
  return typeof value === 'string' && value !== '' ? value : null;
}

function isoLabel(value: unknown): string | null {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return null;
  return new Date(value).toISOString().replace('T', ' ').replace('Z', ' UTC');
}

/** Build the plan view from the API payload, or throw a clear error. */
export function buildArchitectureView(payload: unknown): ArchitecturePlanView {
  const root = asRecord(payload);
  if (!root) throw new Error('architect plan is not an object');
  const plan = asRecord(root.plan) ?? {};
  const active = asRecord(plan.activeArchitect);
  const reviewer = asRecord(plan.reviewer);
  const source = str(root.source) ?? 'unknown';
  const weight = str(root.weight) ?? 'standard';
  const step = str(plan.step) ?? 'standard';
  const issues = Array.isArray(root.issues) ? root.issues.filter((v): v is string => typeof v === 'string') : [];
  const onBackup = plan.onBackup === true;
  const handback = isoLabel(plan.handbackAt);
  const workers = Array.isArray(plan.workers) ? plan.workers.map(asRecord).filter((w): w is Record<string, unknown> => w !== null) : [];
  let note = str(plan.note);
  // With no architect the headline states the reason once; the note keeps only the rest.
  const unavailable = note?.startsWith('No architect is available') ? 'No architect is available' : 'No architect model is listed';
  if (active === null && note?.startsWith(unavailable)) note = note.slice(unavailable.length).replace(/^[.:]\s*/, '') || null;
  return {
    headline: active === null ? unavailable : onBackup ? 'Architect is on the backup' : 'Architect is on the primary',
    sourceLabel: source === 'built-in' ? 'built-in plan' : source,
    weightLabel: `${weight} task`,
    activeLabel: active === null ? 'none' : `${str(active.label) ?? str(active.tierId) ?? 'unknown'} (${str(active.tierId) ?? 'unknown'})`,
    modelLabel: active === null ? 'no model chosen' : str(active.model) ?? 'no model chosen',
    stepLabel: `${step} step`,
    stateLabel: active === null ? null : onBackup ? 'backup' : 'primary',
    handbackLabel: onBackup ? (handback === null ? 'hand-back time unknown' : `hands back at ${handback}`) : null,
    note,
    reviewerLabel: reviewer === null ? null : `${str(reviewer.label) ?? 'unknown'} on ${str(reviewer.model) ?? 'unknown'}`,
    workersLabel:
      workers.length === 0 ? null : workers.map((w) => `${str(w.tierId) ?? 'unknown'} on ${str(w.model) ?? 'unknown'}`).join(', '),
    problems: issues,
  };
}
