// Tolerant parser for EGM consolidated reports (M10-02, ADR-042).
// Counts are read from `### A<n>.` / `### B<n>.` headings and `C<n>.`
// bullets, cross-checked when possible with the verdict sentence.
// Anything unreadable is `null` (unknown), never guessed, and parsing
// never throws.

export interface ConsolidatedCounts {
  blockers: number | null;
  majors: number | null;
  nits: number | null;
}

const HEADING_RE = /^#{2,4}\s+(.*)$/;

/** Strip a leading severity glyph (🔴/🟡/🟢) and trailing punctuation. */
function sectionLabel(raw: string): string {
  return raw
    .replace(/^[\u{1F534}\u{1F7E1}\u{1F7E2}]\s*/u, '')
    .trim()
    .toLowerCase();
}

function sectionKind(label: string): 'blockers' | 'majors' | 'nits' | null {
  if (/blocker/.test(label)) return 'blockers';
  if (/major/.test(label)) return 'majors';
  if (/\bnits?\b/.test(label)) return 'nits';
  return null;
}

/**
 * Parse blocker/major/nit counts from a consolidated EGM report.
 * Blockers: `### A<n>.` entries under a Blockers heading, cross-checked
 * with `There are <n> Blockers`; majors: `### B<n>.` under Majors;
 * nits: `C<n>.` bullets under Nits. A missing section or conflicting
 * evidence yields `null` for that count.
 */
export function parseConsolidatedReport(text: string | null | undefined): ConsolidatedCounts {
  const counts: ConsolidatedCounts = { blockers: null, majors: null, nits: null };
  if (typeof text !== 'string' || text.trim() === '') return counts;

  const lines = text.split(/\r?\n/);
  let section: 'blockers' | 'majors' | 'nits' | null = null;
  const seen = { blockers: new Set<number>(), majors: new Set<number>(), nits: new Set<number>() };

  for (const line of lines) {
    // Entry headings (`### A<n>.` / `### B<n>.`) are findings, not
    // section boundaries: count them under the current section first.
    if (section === 'blockers') {
      const m = /^\s*###\s+A(\d+)\b/.exec(line);
      if (m) seen.blockers.add(Number(m[1]));
    }
    if (section === 'majors') {
      const m = /^\s*###\s+B(\d+)\b/.exec(line);
      if (m) seen.majors.add(Number(m[1]));
    }
    if (section === 'nits') {
      const m = /^\s*(?:[-*]\s*)?\*\*C(\d+)\.\*\*/.exec(line) ?? /^\s*(?:[-*]\s*)?C(\d+)\.\s/.exec(line);
      if (m) seen.nits.add(Number(m[1]));
    }
    const heading = HEADING_RE.exec(line);
    if (heading) {
      const label = sectionLabel(heading[1] ?? '');
      const kind = sectionKind(label);
      // A `##` section heading switches (or clears) the section; a
      // `###` entry heading never does.
      if (/^##\s/.test(line)) section = kind;
      else if (kind !== null) section = kind;
      continue;
    }
  }

  const verdict = /there (?:is|are)\s+(\d+)\s+blockers?\b/i.exec(text);
  const verdictBlockers = verdict ? Number(verdict[1]) : null;

  const blockerEntries = seen.blockers.size > 0 ? seen.blockers.size : null;
  if (blockerEntries !== null && verdictBlockers !== null && blockerEntries !== verdictBlockers) {
    counts.blockers = null;
  } else if (blockerEntries !== null) {
    counts.blockers = blockerEntries;
  } else {
    counts.blockers = verdictBlockers;
  }

  counts.majors = seen.majors.size > 0 ? seen.majors.size : null;
  counts.nits = seen.nits.size > 0 ? seen.nits.size : null;
  return counts;
}
