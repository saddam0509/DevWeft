// Unified diff → files, hunks and numbered lines for the Diff tab (TUI-04).

export interface DiffLine { kind: 'add' | 'del' | 'ctx' | 'hunk' | 'meta'; oldNo: number | null; newNo: number | null; text: string }
export interface DiffFile { path: string; change: 'M' | 'A' | 'D' | 'R'; added: number; removed: number; lines: DiffLine[]; hunkStarts: number[] }

const HUNK_RE = /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/;

export function parseUnifiedDiff(text: string): DiffFile[] {
  const files: DiffFile[] = [];
  let file: DiffFile | null = null;
  let oldNo = 0;
  let newNo = 0;
  const open = (path: string): DiffFile => {
    file = { path, change: 'M', added: 0, removed: 0, lines: [], hunkStarts: [] };
    files.push(file);
    return file;
  };
  for (const raw of text.split('\n')) {
    const line = raw.replace(/\r$/, '');
    if (line.startsWith('diff --git ')) {
      const m = / b\/(.+)$/.exec(line);
      open(m?.[1] ?? line.slice(11));
      continue;
    }
    const f = file as DiffFile | null;
    if (line.startsWith('+++ ') || line.startsWith('--- ')) {
      const path = line.slice(4).replace(/^[ab]\//, '');
      if (f === null) open(path);
      else if (line.startsWith('+++ ') && path !== '/dev/null' && f.lines.length === 0) f.path = path;
      if (line === '--- /dev/null' && file !== null) (file as DiffFile).change = 'A';
      if (line === '+++ /dev/null' && file !== null) (file as DiffFile).change = 'D';
      continue;
    }
    if (f === null) continue;
    if (line.startsWith('new file mode')) { f.change = 'A'; continue; }
    if (line.startsWith('deleted file mode')) { f.change = 'D'; continue; }
    if (line.startsWith('rename to ')) { f.change = 'R'; f.path = line.slice(10); continue; }
    const h = HUNK_RE.exec(line);
    if (h) {
      oldNo = Number(h[1]);
      newNo = Number(h[2]);
      f.hunkStarts.push(f.lines.length);
      f.lines.push({ kind: 'hunk', oldNo: null, newNo: null, text: line });
      continue;
    }
    if (f.hunkStarts.length === 0) continue; // index/mode headers
    if (line.startsWith('+')) { f.added += 1; f.lines.push({ kind: 'add', oldNo: null, newNo: newNo++, text: line.slice(1) }); }
    else if (line.startsWith('-')) { f.removed += 1; f.lines.push({ kind: 'del', oldNo: oldNo++, newNo: null, text: line.slice(1) }); }
    else if (line.startsWith('\\')) f.lines.push({ kind: 'meta', oldNo: null, newNo: null, text: line });
    else if (line !== '' || f.lines.length > 0) f.lines.push({ kind: 'ctx', oldNo: oldNo++, newNo: newNo++, text: line.slice(1) });
  }
  // A trailing empty context line from the final newline carries no content.
  for (const x of files) {
    const last = x.lines[x.lines.length - 1];
    if (last && last.kind === 'ctx' && last.text === '') x.lines.pop();
  }
  return files;
}

/** What the approve dialog shows: totals, then up to `max` files with their counts. */
export function diffSummaryLines(files: readonly DiffFile[], max = 6): string[] {
  if (files.length === 0) return ['No changes found for this task.'];
  const add = files.reduce((n, f) => n + f.added, 0);
  const del = files.reduce((n, f) => n + f.removed, 0);
  const shown = files.slice(0, max).map((f) => `  ${f.change} ${f.path}  +${f.added} −${f.removed}`);
  const more = files.length > max ? [`  … ${files.length - max} more`] : [];
  return [`${files.length} file${files.length === 1 ? '' : 's'} changed · +${add} −${del}`, ...shown, ...more, 'full diff: n to close, then d (ctrl+d in Agents)'];
}

/** Rows of the rendered Diff tab where each file header and each hunk header sit (same order as render.ts draws them). */
export function diffAnchors(files: readonly DiffFile[]): { files: number[]; hunks: number[] } {
  const out = { files: [] as number[], hunks: [] as number[] };
  let row = 1; // the summary line
  for (const f of files) {
    row += 1; // blank line
    out.files.push(row); row += 1;
    for (const l of f.lines) {
      if (l.kind === 'meta') continue;
      if (l.kind === 'hunk') out.hunks.push(row);
      row += 1;
    }
  }
  return out;
}

/** Next (dir 1) or previous (dir -1) anchor row from the current top row; stays put at either end. */
export function jumpAnchor(rows: readonly number[], top: number, dir: 1 | -1): number {
  if (dir === 1) return rows.find((r) => r > top) ?? top;
  return [...rows].reverse().find((r) => r < top) ?? top;
}
