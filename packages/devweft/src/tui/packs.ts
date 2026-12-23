// R-Q05 TUI plain-text views for pack storage, profiles and the first-run
// profile step. Pure functions: no network, no store access, non-TTY safe.

export interface TuiPackRow {
  id: string;
  version: string;
  digest: string;
  state: string;
  visibleState?: string;
  tier?: string;
  measuredBytes: number | null;
  referenceCount?: number;
  pinned?: boolean;
}

export interface TuiPackStorageInput {
  packs: TuiPackRow[];
  totals: { packs?: number; installedBytes?: number | null; stagingBytes?: number | null; cacheBytes?: number | null };
  profiles?: Array<{ id: string; name: string; packIds: string[]; edited?: boolean }>;
  profileStorage?: {
    appliedProfileId: string;
    profiles: Array<{ id: string; name: string; applied: boolean; packs: Array<{ id: string; versions: string[]; measuredBytes: number | null; shared: boolean; sharedWith?: string[] }> }>;
    totals?: { installedBytes?: number | null; userOwnedBytes?: number | null; unknownCount?: number };
  };
}

function bytes(value: number | null | undefined): string {
  if (value === null || value === undefined) return 'unknown';
  if (value < 1024) return `${value} B`;
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KiB`;
  return `${(value / (1024 * 1024)).toFixed(1)} MiB`;
}

/** Plain-text storage listing shared by the TUI storage view. */
export function packStorageLines(input: TuiPackStorageInput, width = 80, selectedProfileIndex?: number): string[] {
  const narrow = width < 60;
  const lines: string[] = [];
  if (input.packs.length === 0) {
    lines.push('No packs installed. Learning path packs ship with DevWeft: install them in Learn (Tab, then i).');
  }
  for (const p of input.packs) {
    if (narrow) {
      lines.push(`${p.id}@${p.version} ${p.visibleState ?? p.state} ${bytes(p.measuredBytes)}`);
    } else {
      lines.push(`${p.id}@${p.version}  ${p.visibleState ?? p.state}  tier ${p.tier ?? 'local'}  ${bytes(p.measuredBytes)}  digest ${p.digest.slice(0, 12)}`);
    }
  }
  const t = input.totals;
  lines.push(`totals: packs ${t.packs ?? input.packs.length}  installed ${bytes(t.installedBytes)}  staging ${bytes(t.stagingBytes)}  cache ${bytes(t.cacheBytes)}`);
  if (input.profileStorage) {
    lines.push(`applied profile: ${input.profileStorage.appliedProfileId}`);
    for (let i = 0; i < input.profileStorage.profiles.length; i++) {
      const profile = input.profileStorage.profiles[i];
      if (!profile) continue;
      const packs = profile.packs.length === 0 ? 'none' : profile.packs.map((p) => `${p.id}${p.shared ? ` (shared with ${(p.sharedWith ?? []).join(', ')})` : ''} ${bytes(p.measuredBytes)}`).join('; ');
      const marker = i === selectedProfileIndex ? '▸' : (profile.applied ? '*' : ' ');
      lines.push(`  ${marker} ${profile.id}: ${packs}`);
    }
    lines.push('↑↓ select profile · Enter apply · Esc back');
    lines.push(`user-owned data: ${bytes(input.profileStorage.totals?.userOwnedBytes)}  unknown sizes: ${input.profileStorage.totals?.unknownCount ?? 0}`);
  }
  return lines;
}

export interface TuiProfileChoice {
  id: string;
  name: string;
  description: string;
  requiresLearningRuntime: boolean;
  packCount: number;
}

/** First-run profile step choices; Essential is always the default. */
export function profileStepLines(profiles: readonly TuiProfileChoice[], appliedId = 'essential'): string[] {
  const lines = ['Choose an install profile (Enter keeps Essential):'];
  for (const p of profiles) {
    const marker = p.id === appliedId ? '*' : ' ';
    lines.push(`${marker} ${p.id} — ${p.name}${p.requiresLearningRuntime ? ' (+ learning runtime)' : ''} [${p.packCount} pack(s)]`);
  }
  lines.push('No pack is downloaded or installed until you approve the plan. Profiles set no config preset.');
  return lines;
}
