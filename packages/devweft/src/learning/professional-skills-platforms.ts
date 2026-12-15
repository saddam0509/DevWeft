// Platform vocabulary for scratch professional-skills exercises
// (task 3.2 split for boundary hygiene): three OSes, closed set, plus
// the per-platform step variant shapes. No I/O, no imports beyond types.
import type { CommandRunResult } from './checks.ts';

export type { CommandRunResult } from './checks.ts';

/** The three learner platforms an exercise may declare variants for. */
export const PRO_SKILL_PLATFORMS = ['linux', 'darwin', 'win32'] as const;

export type ProSkillPlatform = (typeof PRO_SKILL_PLATFORMS)[number];

export function isProSkillPlatform(v: unknown): v is ProSkillPlatform {
  return typeof v === 'string' && (PRO_SKILL_PLATFORMS as readonly string[]).includes(v);
}

/** Host-reviewed effect check inside the scratch (platforms.ts owns the type). */
export type ScratchCheckShape =
  | 'file-exists'
  | 'file-contains'
  | 'file-not-contains'
  | 'no-conflict-markers'
  | 'git-clean'
  | 'git-head-exists';

/**
 * One platform variant of a step: either a validated argv plus its
 * host-reviewed checks, or an honest unavailable with its reason.
 */
export type ScratchVariant =
  | { argv: string[]; checks: import('./professional-skills.ts').ScratchCheck[]; note?: string }
  | { unavailable: string };
