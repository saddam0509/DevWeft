// `.gitignore` subset matcher (knowledge-index spec; ADR-025). Supports
// comments, `!` negation, directory-only patterns, anchored patterns,
// per-segment `*`/`?`/`[...]` globs and `**` across segments — the forms
// real projects use. Paths are forward-slash relative; matching is
// case-sensitive (see design.md "Platforms").

export interface GitignoreRule {
  /** Directory (forward-slash, relative to root; '' = root) the rule applies under. */
  base: string;
  negated: boolean;
  dirOnly: boolean;
  anchored: boolean;
  pattern: string;
}

/** Parse `.gitignore` text found at `base` ('' for the project root). */
export function parseGitignore(text: string, base: string): GitignoreRule[] {
  const rules: GitignoreRule[] = [];
  for (const rawLine of text.split(/\r?\n/)) {
    let line = rawLine;
    if (line.startsWith('#')) continue;
    // Trailing spaces are stripped unless escaped; the common case suffices.
    line = line.replace(/\\(.)/g, '$1').replace(/\s+$/, '');
    if (line === '') continue;
    let negated = false;
    if (line.startsWith('!')) {
      negated = true;
      line = line.slice(1);
    } else if (line.startsWith('\\!')) {
      line = line.slice(1);
    }
    if (line === '') continue;
    let dirOnly = false;
    if (line.endsWith('/')) {
      dirOnly = true;
      line = line.slice(0, -1);
    }
    if (line === '') continue;
    let anchored = false;
    if (line.startsWith('/')) {
      anchored = true;
      line = line.slice(1);
    } else if (line.includes('/')) {
      anchored = true;
    }
    rules.push({ base, negated, dirOnly, anchored, pattern: line });
  }
  return rules;
}

/** Ordered rule set; the last matching rule wins (git semantics). */
export class GitignoreMatcher {
  readonly #rules: GitignoreRule[];

  constructor(rules: GitignoreRule[] = []) {
    this.#rules = rules;
  }

  /** Rules parsed from one `.gitignore` text, for incremental building during a walk. */
  static fromText(text: string, base: string): GitignoreMatcher {
    return new GitignoreMatcher(parseGitignore(text, base));
  }

  /** Append rules (deeper `.gitignore` files override shallower ones). Returns a new matcher. */
  withRules(rules: GitignoreRule[]): GitignoreMatcher {
    return new GitignoreMatcher([...this.#rules, ...rules]);
  }

  isIgnored(relPath: string, isDir: boolean): boolean {
    let ignored = false;
    for (const rule of this.#rules) {
      if (rule.dirOnly && !isDir) continue;
      const candidate = relativeToBase(relPath, rule.base);
      if (candidate === null) continue;
      if (matchRule(rule, candidate)) ignored = !rule.negated;
    }
    return ignored;
  }
}

function relativeToBase(relPath: string, base: string): string | null {
  if (base === '') return relPath;
  if (relPath === base) return '';
  if (relPath.startsWith(`${base}/`)) return relPath.slice(base.length + 1);
  return null;
}

function matchRule(rule: GitignoreRule, candidate: string): boolean {
  if (candidate === '') return false;
  if (!rule.anchored) {
    // No slash: matches the basename at any depth.
    const base = candidate.slice(candidate.lastIndexOf('/') + 1);
    return globMatch(rule.pattern, base);
  }
  // Anchored: match against the whole candidate path (leading **/ allowed).
  return matchSegments(rule.pattern.split('/'), candidate.split('/'));
}

function matchSegments(patternSegs: string[], pathSegs: string[]): boolean {
  if (patternSegs.length === 0) return pathSegs.length === 0;
  const [head, ...rest] = patternSegs as [string, ...string[]];
  if (head === '**') {
    // `**` matches zero or more segments.
    if (matchSegments(rest, pathSegs)) return true;
    return pathSegs.length > 0 && matchSegments(patternSegs, pathSegs.slice(1));
  }
  if (pathSegs.length === 0) return false;
  if (!globMatch(head, pathSegs[0] as string)) return false;
  return matchSegments(rest, pathSegs.slice(1));
}

/** Single-segment glob: `*`, `?`, `[...]` (with ranges and `!` negation). */
function globMatch(pattern: string, value: string): boolean {
  let re = '^';
  for (let i = 0; i < pattern.length; i += 1) {
    const ch = pattern[i] as string;
    if (ch === '*') {
      re += '[^/]*';
    } else if (ch === '?') {
      re += '[^/]';
    } else if (ch === '[') {
      let j = i + 1;
      let cls = '';
      if (pattern[j] === '!') {
        cls = '^';
        j += 1;
      }
      if (pattern[j] === ']') {
        cls += '\\]';
        j += 1;
      }
      while (j < pattern.length && pattern[j] !== ']') {
        cls += pattern[j] === '\\' ? '\\\\' : pattern[j];
        j += 1;
      }
      if (j >= pattern.length) {
        re += '\\[';
      } else {
        re += `[${cls}]`;
        i = j;
      }
    } else {
      re += escapeRegExpChar(ch);
    }
  }
  re += '$';
  return new RegExp(re).test(value);
}

function escapeRegExpChar(ch: string): string {
  return /[.*+?^${}()|[\]\\]/.test(ch) ? `\\${ch}` : ch;
}
