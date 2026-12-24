// Pure logic for the folder browser (web-premium-shell 4.4 WUX-34).
// Kept out of project-open-modal.tsx so it is unit-testable with node:test.
import type { BrowseEntryView } from './api.ts';

export interface FolderChoice {
  id: string;
  repositoryPath: string;
  targetBranch: string;
}

/** Cumulative breadcrumb segments for a folder path. */
export function breadcrumbSegments(path: string): Array<{ label: string; path: string }> {
  const trimmed = path.replace(/\/+$/, '') || '/';

  // Windows drive root: C:\ or C:/
  const winRoot = trimmed.match(/^([A-Za-z]):[\\/]?$/);
  if (winRoot) {
    return [{ label: `${winRoot[1]}:\\`, path: `${winRoot[1]}:\\` }];
  }

  // Windows path with a drive: C:\Users\me or C:/Users/me
  const win = trimmed.match(/^([A-Za-z]):[\\/](.*)$/);
  if (win) {
    const [, drive, rest] = win;
    const parts = (rest ?? '').split(/[\\/]+/).filter(Boolean);
    const root = `${drive}:\\`;
    const segs: Array<{ label: string; path: string }> = [{ label: root, path: root }];
    let acc = root;
    for (const part of parts) {
      acc = acc === root ? `${acc}${part}` : `${acc}\\${part}`;
      segs.push({ label: part, path: acc });
    }
    return segs;
  }

  // POSIX: /home/sadi/Projects -> /, /home, /home/sadi, /home/sadi/Projects
  if (trimmed === '/') {
    return [{ label: '/', path: '/' }];
  }
  const parts = trimmed.split('/').filter(Boolean);
  const segs: Array<{ label: string; path: string }> = [{ label: '/', path: '/' }];
  let acc = '/';
  for (const part of parts) {
    acc = acc === '/' ? `/${part}` : `${acc}/${part}`;
    segs.push({ label: part, path: acc });
  }
  return segs;
}

function folderName(path: string): string {
  const normalized = path.replace(/\\/g, '/').replace(/\/+$/, '');
  const parts = normalized.split('/').filter(Boolean);
  return parts[parts.length - 1] ?? '';
}

function slug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** The folder choice to submit: id is the entry's suggestedId when the user
 * clicked that entry, otherwise the folder name slugged; targetBranch defaults
 * to 'main'. */
export function folderChoice(path: string, entry: BrowseEntryView | null): FolderChoice {
  return {
    id: entry?.suggestedId ?? slug(folderName(path)),
    repositoryPath: path,
    targetBranch: entry?.defaultBranch ?? 'main',
  };
}
