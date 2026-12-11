// Learning panel data + helpers (M11-01, DW-021/DW-003; ADR-019/041):
// the wire shapes of the existing /v1/learning routes (M6-04) and the
// pure derivations the task sheet's learning panel reads. Learning off
// (or routes answering 501 without a seam) hides the panel entirely —
// `isLearningVisible` is the single gate both views share.

export interface LearningGitAidView {
  action: string;
  command: string;
  effect: string;
}

/** `GET /v1/learning/project/:projectId/aids` body (serve learning seam). */
export interface LearningAidsView {
  projectId: string;
  learningOn: boolean;
  state: 'indexed' | 'not-indexed';
  entries: Array<{ path: string; kind: string }>;
  git: LearningGitAidView[];
  checklistEntryPoint: { id: string; label: string } | null;
}

/** One stored labelled explanation record (learning.explanation event payload). */
export interface LearningExplanationView {
  taskId: string;
  diffRef: string;
  model: string;
  generatedAt: number;
  text: string;
  label: 'generated';
}

/** A guided debugging checklist, when a payload ever carries the steps. */
export interface LearningChecklistView {
  checkId: string;
  title: string;
  steps: Array<{ text: string }>;
}

/** The panel renders only when aids exist and report the layer on. */
export function isLearningVisible(aids: LearningAidsView | null | undefined): boolean {
  return aids !== null && aids !== undefined && aids.learningOn === true;
}

/** Git aids for one action (''/undefined = every aid); empty when off/unknown. */
export function gitAidsForAction(
  aids: LearningAidsView | null | undefined,
  action?: string,
): LearningGitAidView[] {
  if (!isLearningVisible(aids)) return [];
  const git = aids?.git ?? [];
  if (action === undefined || action === '') return git;
  return git.filter((g) => g.action === action);
}

/** The presented explanation's task/diff link text (present.ts parity). */
export function learningExplanationLinkText(e: LearningExplanationView): string {
  return `Generated explanation for task ${e.taskId} (${e.diffRef}) by ${e.model}`;
}

/**
 * The latest failed check id among a task's events, else null. Failed
 * checks are recorded as events whose payload carries `checkId` and
 * `status: 'failed'`; the checklist offer keys off that id.
 */
export function failedCheckIdFromEvents(
  events: readonly { kind?: unknown; payload?: unknown }[],
): string | null {
  for (let i = events.length - 1; i >= 0; i -= 1) {
    const payload = events[i]?.payload;
    if (payload === null || typeof payload !== 'object') continue;
    const p = payload as Record<string, unknown>;
    if (p.status === 'failed' && typeof p.checkId === 'string' && p.checkId !== '') {
      return p.checkId;
    }
  }
  return null;
}
