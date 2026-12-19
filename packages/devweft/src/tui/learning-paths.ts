// TUI plain-text learning-path list (learning-path-catalogue task 2.2). Pure:
// no network, no store access, non-TTY safe. Availability labels stay honest
// (installed / missing locally / planned) and the selected goal is a marker
// only — progress and packs never change here.
import type { LearningPathCatalogue, PathPackAvailability } from '../learning/index.ts';

const LABELS: Record<PathPackAvailability, string> = {
  installed: 'installed',
  'missing-local': 'missing locally',
  planned: 'planned',
};

const PATH_LABELS: Record<'installed' | 'partial' | 'planned' | 'missing-local', string> = {
  installed: 'installed',
  partial: 'partly installed',
  planned: 'planned',
  'missing-local': 'missing locally',
};

export interface LearningPathLinesOptions {
  width?: number;
  selectedPathId?: string | null;
}

/** Render the catalogue as plain terminal lines. */
export function learningPathLines(catalogue: LearningPathCatalogue, options: LearningPathLinesOptions = {}): string[] {
  const width = options.width ?? 80;
  const narrow = width < 64;
  const selected = options.selectedPathId ?? null;
  const lines: string[] = [];
  lines.push('Learning paths (goal only; progress is never changed):');
  for (const path of catalogue.paths) {
    const marker = path.pathId === selected ? '*' : ' ';
    const label = PATH_LABELS[path.availability];
    lines.push(`${marker} ${path.pathId} — ${path.title} [${label}]`);
    if (narrow) {
      lines.push(`    skills: ${path.skills.join(', ')}`);
      for (const pack of path.packs) {
        lines.push(`    ${pack.packId}@${pack.version} ${LABELS[pack.availability]}`);
      }
    } else {
      lines.push(`    ${path.focus}`);
      lines.push(`    skills: ${path.skills.join(', ')}`);
      for (const pack of path.packs) {
        const shared = pack.sharedWith.length > 0 ? ` (shared with ${pack.sharedWith.join(', ')})` : '';
        lines.push(`    pack ${pack.packId}@${pack.version} — ${LABELS[pack.availability]}${shared}`);
      }
    }
  }
  const t = catalogue.totals;
  lines.push(
    `paths: ${t.paths}  packs: ${t.packs} (installed ${t.installedPacks}, planned ${t.plannedPacks}, missing locally ${t.missingPacks})  shared packs: ${t.sharedPacks}`,
  );
  lines.push('No pack is downloaded; packs stay optional. Selecting a path changes only your goal.');
  return lines;
}
