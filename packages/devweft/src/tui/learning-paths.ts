// TUI plain-text learning-path list (learning-path-catalogue task 2.2). Pure:
// no network, no store access, non-TTY safe. Availability labels stay honest
// (installed / partly installed / bundled) and the selected goal is a marker
// only — progress and packs never change here.
import type { LearningPathCatalogue, PathPackAvailability } from '../learning/index.ts';

const LABELS: Record<PathPackAvailability, string> = {
  installed: 'installed',
  bundled: 'bundled, not installed',
};

const PATH_LABELS: Record<'installed' | 'partial' | 'bundled', string> = {
  installed: 'installed',
  partial: 'partly installed',
  bundled: 'bundled, not installed',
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
    `paths: ${t.paths}  packs: ${t.packs} (installed ${t.installedPacks}, bundled ${t.bundledPacks})  shared packs: ${t.sharedPacks}`,
  );
  lines.push('No pack is downloaded; bundled packs stay optional. Selecting a path changes only your goal.');
  return lines;
}

export interface LearningPathOverlayOptions {
  selectedPathId?: string | null;
  cursorIndex?: number | null;
  focused?: boolean;
}

/** Render the catalogue for the interactive Learn overlay: `*` marks the
 *  saved goal, `▸` marks the focused path and the highlighted row expands. */
export function learningPathOverlayLines(
  catalogue: LearningPathCatalogue,
  options: LearningPathOverlayOptions = {},
): string[] {
  const selected = options.selectedPathId ?? null;
  const cursorIndex = options.cursorIndex ?? null;
  const lines: string[] = ['learning paths (goal only; progress and evidence stay unchanged):'];
  for (const [i, path] of catalogue.paths.entries()) {
    const isCursor = options.focused === true && cursorIndex === i;
    const marker = isCursor ? '▸' : path.pathId === selected ? '*' : ' ';
    lines.push(`${marker} ${path.pathId} — ${path.title} [${PATH_LABELS[path.availability]}]`);
    if (isCursor) {
      lines.push(`    ${path.focus}`);
      lines.push(`    packs: ${path.packs.map((pack) => `${pack.packId}@${pack.version} ${LABELS[pack.availability]}`).join('; ')}`);
    }
  }
  if (options.focused === true) lines.push('  Enter sets the goal · i installs the highlighted path (bundled, no download)');
  const t = catalogue.totals;
  lines.push(
    `  paths: ${t.paths}  packs: ${t.packs} (installed ${t.installedPacks}, bundled ${t.bundledPacks})  shared packs: ${t.sharedPacks}`,
  );
  return lines;
}
