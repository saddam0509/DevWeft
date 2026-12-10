// Diff line classification (M5-02, DW-003/DW-024; ADR-019): pure. Patch
// text is untrusted data — each line becomes a React text node, so markup
// in a line is inert by construction. The leading glyph (+/-/@@) is the
// text marker; colour in the viewer is enhancement only, never the sole
// signal. Counts exclude +++ / --- file headers.

export type DiffLineKind = 'file' | 'hunk' | 'add' | 'del' | 'context';

export interface DiffLine {
  kind: DiffLineKind;
  text: string;
}

export interface DiffSummary {
  added: number;
  removed: number;
  files: number;
}

export function classifyDiff(diff: string): DiffLine[] {
  if (diff === '') return [];
  return diff.split('\n').map((text) => {
    if (text.startsWith('+++') || text.startsWith('---')) return { kind: 'file' as const, text };
    if (text.startsWith('@@')) return { kind: 'hunk' as const, text };
    if (text.startsWith('+')) return { kind: 'add' as const, text };
    if (text.startsWith('-')) return { kind: 'del' as const, text };
    return { kind: 'context' as const, text };
  });
}

export function diffSummary(diff: string): DiffSummary {
  const summary: DiffSummary = { added: 0, removed: 0, files: 0 };
  for (const line of classifyDiff(diff)) {
    if (line.kind === 'add') summary.added += 1;
    else if (line.kind === 'del') summary.removed += 1;
    else if (line.kind === 'file') summary.files += 1;
  }
  return summary;
}
