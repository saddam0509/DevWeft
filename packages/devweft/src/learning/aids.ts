// Non-model learning aids (DW-021; ADR-019/020): Git command equivalents and
// guided debugging checklists from local templates. These make no model call
// and work with no eligible model; the layer gate lives in the caller, and
// hiding an aid never hides the underlying Git action or check.

export type GitAction = 'status' | 'add' | 'commit' | 'push' | 'checkout' | 'pull' | 'fetch' | 'branch' | 'merge';

/** One Git action's command equivalent and plain-language effect. */
export interface GitAid {
  action: string;
  command: string;
  effect: string;
}

const GIT_AIDS: readonly GitAid[] = [
  { action: 'status', command: 'git status', effect: 'Shows which files changed, are staged, or are untracked, without changing anything.' },
  { action: 'add', command: 'git add <path>', effect: 'Stages the named file(s) so they are included in the next commit.' },
  { action: 'commit', command: 'git commit -m "<message>"', effect: 'Records the staged changes as one commit with the given message.' },
  { action: 'push', command: 'git push', effect: 'Uploads local commits to the remote branch so others can fetch them.' },
  { action: 'checkout', command: 'git checkout <branch>', effect: 'Switches the working tree to the named branch (or file revision).' },
  { action: 'pull', command: 'git pull', effect: 'Fetches remote changes and merges them into the current branch.' },
  { action: 'fetch', command: 'git fetch', effect: 'Downloads remote refs and objects without merging anything.' },
  { action: 'branch', command: 'git branch <name>', effect: 'Creates a new branch pointing at the current commit without switching to it.' },
  { action: 'merge', command: 'git merge <branch>', effect: 'Merges the named branch into the current branch, creating a merge commit when needed.' },
];

/** The command equivalent and effect for one Git action, or every aid when no
 * action is named. Unknown actions return an empty list. */
export function gitAidsFor(action?: string): GitAid[] {
  if (action === undefined || action === '') return GIT_AIDS.map((a) => ({ ...a }));
  const found = GIT_AIDS.find((a) => a.action === action);
  return found ? [{ ...found }] : [];
}

export interface ChecklistStep {
  text: string;
}

/** A guided debugging checklist offered for a failed check. */
export interface DebugChecklist {
  checkId: string;
  title: string;
  steps: ChecklistStep[];
}

const GENERIC_STEPS: readonly string[] = [
  'Re-run the failing check on its own and read the first error it prints.',
  'Open the file named by the error and check the change that introduced the failure.',
  'Compare the expected and actual values in the failure output.',
  'Make the smallest fix, then re-run the same check.',
  'Run the full check suite to confirm nothing else broke.',
];

/** The checklist for a failed check (template keyed to the check id); the
 * generic template covers every other id. No model call either way. */
export function debugChecklistFor(checkId: string): DebugChecklist {
  const keyed: Record<string, readonly string[]> = {
    'npm test': [
      'Run the single failing test file first: node --test <file>.',
      'Read the assertion message and the stack trace top frame.',
      'Check whether the failure reproduces on a clean checkout.',
      'Fix the smallest cause, then re-run that file, then the full suite.',
    ],
    'openspec validate': [
      'Run openspec validate --strict and read the first issue it names.',
      'Check the requirement text length and scenario completeness for that file.',
      'Fix the named issue without changing scenario wording, then re-validate.',
    ],
  };
  const steps = keyed[checkId] ?? GENERIC_STEPS;
  return {
    checkId,
    title: `Guided debugging checklist for ${checkId}`,
    steps: steps.map((text) => ({ text })),
  };
}
