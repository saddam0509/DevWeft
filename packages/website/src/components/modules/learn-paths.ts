// Learn/Build/Engineer path selector data + navigation (M9, R-J07;
// openspec/changes/website-v2-story tasks.md 3.4 + brief §10; DW-001/
// DW-003/DW-021/DW-026; ADR-028/035). Pure helpers live here (not in
// the .tsx) so the node test runner can import and exercise them
// without a DOM or JSX transform; LearnPaths.tsx renders from this
// module and re-exports it.
//
// Honesty rules (brief WEB-02/WEB-06): the three paths are shown
// equally — same-size tabs, same detail weight — and each carries an
// honest status word (available vs planned). Learning missions have
// not shipped, so the Learn mission path below is labelled planned
// with a roadmap direction; Build and Engineer name capabilities
// that exist today and are labelled available. No path links to a
// download or invents a command.

export type LearnPathId = 'learn' | 'build' | 'engineer';

export interface LearnPath {
  id: LearnPathId;
  label: string;
  /** One-line invitation shown on the tab/heading. */
  tagline: string;
  /** A paragraph of honest detail about what the path offers today. */
  detail: string;
  /** What the visitor walks away with on this path. */
  outcome: string;
  /** Honest availability word — missions ship later, core flows now. */
  status: 'available' | 'planned';
}

export const LEARN_PATHS: readonly LearnPath[] = [
  {
    id: 'learn',
    label: 'Learn',
    tagline: 'Learn by solving a real problem',
    detail:
      'Story-led missions start from the problem, not the tutorial. Take the flagship apartment-maintenance story below: inspect the simulated building chat, choose what to fix first, sketch the spec, and see how test evidence proves the work — with explanations at every step and no card needed to start. Missions themselves are planned; the illustrative demo on this page is labelled as such until they ship.',
    outcome: 'A problem statement, an MVP scope and a sample spec you can inspect',
    status: 'planned',
  },
  {
    id: 'build',
    label: 'Build',
    tagline: 'Build with fewer barriers',
    detail:
      'Start with free and local models when that is what you have. DevWeft runs on your laptop, the default spend policy is free-only, and unknown prices count as paid and stay parked until you allow them — so a first project never surprises you with a bill. Guided setup detects what is already on your machine.',
    outcome: 'A first project planned, built in its own checkout, and reviewed',
    status: 'available',
  },
  {
    id: 'engineer',
    label: 'Engineer',
    tagline: 'Engineer with confidence',
    detail:
      'The full controls stay available: sandboxed workers, fenced leases, review before anything merges, and human approval of every merge. Use the subscriptions you already pay for as one team — when one provider hits its limit, the work hands over to another instead of stopping. Existing projects keep their behaviour; nothing is hidden behind a beginner mode.',
    outcome: 'Parallel workers on your existing tools, with evidence for every change',
    status: 'available',
  },
];

/** Clamp a path index into [0, count-1]; empty counts clamp to 0. */
export function clampPathIndex(index: number, count: number): number {
  if (!Number.isFinite(index) || count <= 0) return 0;
  const floored = Math.floor(index);
  if (floored < 0) return 0;
  if (floored > count - 1) return count - 1;
  return floored;
}

export function nextLearnPath(index: number, count: number): number {
  return clampPathIndex(index + 1, count);
}

export function prevLearnPath(index: number, count: number): number {
  return clampPathIndex(index - 1, count);
}
