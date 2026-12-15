// Student storyboard data + step navigation (M7, R-J05f).
// Pure helpers live here (not in the .tsx) so the node test runner
// can import and exercise them without a DOM or JSX transform;
// StudentStoryboard.tsx renders from this module and re-exports it.

export interface StudentStep {
  id: string;
  title: string;
  body: string;
  /** Short name of the looping CSS/SVG illustration drawn on the card. */
  illustration: string;
}

export const STUDENT_STEPS: readonly StudentStep[] = [
  {
    id: 'install',
    title: 'Install DevWeft',
    body: 'Clone the repository and build locally with Node.js 24 and Git. One local controller, no account, no card.',
    illustration: 'download thread into a laptop',
  },
  {
    id: 'policy',
    title: 'Free and local only',
    body: 'Free-only is the default: unknown prices count as paid and never run. A student budget means free routes and local models you configure yourself.',
    illustration: 'shield over a price tag reading free',
  },
  {
    id: 'project',
    title: 'Your first project',
    body: 'Point DevWeft at a scratch repository on your laptop. Every task gets its own clone and branch, so your main branch stays untouched.',
    illustration: 'folder branching into per-task clones',
  },
  {
    id: 'plan',
    title: 'Plan a task',
    body: 'Describe the work in plain words with acceptance criteria. The architect plans it; a worker builds it in the task clone on its own branch.',
    illustration: 'chat bubble turning into a task card',
  },
  {
    id: 'explain',
    title: 'Review what landed',
    body: 'The explanation panel says what the agent did and why, with the diff and test evidence attached — learning, not just output.',
    illustration: 'diff lines beside an explanation card',
  },
  {
    id: 'commit',
    title: 'Commit with confidence',
    body: 'You approve the merge. Protected branches never merge without you, and every step stays visible in the task timeline.',
    illustration: 'check mark on a merge arrow',
  },
];

/** Clamp a step index into [0, count-1]; empty counts clamp to 0. */
export function clampStepIndex(index: number, count: number): number {
  if (!Number.isFinite(index) || count <= 0) return 0;
  const floored = Math.floor(index);
  if (floored < 0) return 0;
  if (floored > count - 1) return count - 1;
  return floored;
}

export function nextStudentStep(index: number, count: number): number {
  return clampStepIndex(index + 1, count);
}

export function prevStudentStep(index: number, count: number): number {
  return clampStepIndex(index - 1, count);
}
