// Per-file diff model (web-premium-shell, WUX-08; DW-024, ADR-019):
// splits a unified `git diff` into files with +/− counts and numbered
// lines, and tokenises a code line for light syntax colouring. Pure.
// Patch text is untrusted data: every span becomes a React text node,
// so markup in a line stays inert by construction.

export type DiffRowKind = 'hunk' | 'add' | 'del' | 'context' | 'meta';

export interface DiffRow {
  kind: DiffRowKind;
  /** Line text without the leading +/−/space marker (hunk/meta rows keep it whole). */
  text: string;
  oldNo: number | null;
  newNo: number | null;
}

export interface DiffFile {
  path: string;
  /** Previous path when the file was renamed. */
  oldPath: string | null;
  status: 'added' | 'deleted' | 'modified' | 'renamed';
  added: number;
  removed: number;
  binary: boolean;
  rows: DiffRow[];
}

function stripPrefix(p: string): string {
  return p.replace(/^[ab]\//, '');
}

/** Split a unified diff into files. Text before the first header is ignored. */
export function parseDiffFiles(diff: string): DiffFile[] {
  const files: DiffFile[] = [];
  let cur: DiffFile | null = null;
  let oldNo = 0;
  let newNo = 0;
  // Lines still owed by the open hunk: inside it, `--- x` is a removed `-- x` line, not a header.
  let oldLeft = 0;
  let newLeft = 0;
  const start = (path: string): DiffFile => {
    const f: DiffFile = { path, oldPath: null, status: 'modified', added: 0, removed: 0, binary: false, rows: [] };
    files.push(f);
    return f;
  };
  for (const line of diff.split('\n')) {
    const inHunk = oldLeft > 0 || newLeft > 0;
    if (line.startsWith('diff --git ')) {
      const m = / b\/(.+)$/.exec(line);
      cur = start(m ? m[1]! : line.slice(11));
      oldLeft = newLeft = 0;
      continue;
    }
    if (!inHunk && line.startsWith('--- ')) {
      // Bare patches (no `diff --git` header) start a file here.
      if (cur === null || cur.rows.length > 0) cur = start('');
      const p = line.slice(4).trim();
      if (p === '/dev/null') cur.status = 'added';
      else if (cur.oldPath === null) cur.oldPath = stripPrefix(p);
      continue;
    }
    if (cur === null) continue;
    if (!inHunk && line.startsWith('+++ ')) {
      const p = line.slice(4).trim();
      if (p === '/dev/null') cur.status = 'deleted';
      else cur.path = stripPrefix(p);
      if (cur.status === 'deleted' && cur.oldPath) cur.path = cur.oldPath;
      continue;
    }
    if (line.startsWith('new file mode')) { cur.status = 'added'; continue; }
    if (line.startsWith('deleted file mode')) { cur.status = 'deleted'; continue; }
    if (line.startsWith('rename from ')) { cur.oldPath = line.slice(12); cur.status = 'renamed'; continue; }
    if (line.startsWith('rename to ')) { cur.path = line.slice(10); continue; }
    if (line.startsWith('Binary files ')) { cur.binary = true; continue; }
    if (line.startsWith('index ') || line.startsWith('similarity index') || line.startsWith('old mode') || line.startsWith('new mode')) continue;
    if (line.startsWith('@@')) {
      const m = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/.exec(line);
      oldNo = m ? Number(m[1]) : 0;
      newNo = m ? Number(m[3]) : 0;
      oldLeft = m ? Number(m[2] ?? 1) : 0;
      newLeft = m ? Number(m[4] ?? 1) : 0;
      cur.rows.push({ kind: 'hunk', text: line, oldNo: null, newNo: null });
      continue;
    }
    if (line.startsWith('+')) {
      newLeft -= 1;
      cur.added += 1;
      cur.rows.push({ kind: 'add', text: line.slice(1), oldNo: null, newNo: newNo++ });
    } else if (line.startsWith('-')) {
      oldLeft -= 1;
      cur.removed += 1;
      cur.rows.push({ kind: 'del', text: line.slice(1), oldNo: oldNo++, newNo: null });
    } else if (line.startsWith('\\')) {
      cur.rows.push({ kind: 'meta', text: line, oldNo: null, newNo: null });
    } else if (cur.rows.length > 0 && (line.startsWith(' ') || line === '')) {
      oldLeft -= 1;
      newLeft -= 1;
      cur.rows.push({ kind: 'context', text: line.slice(1), oldNo: oldNo++, newNo: newNo++ });
    }
  }
  // A trailing empty context row comes from the diff's final newline.
  for (const f of files) {
    const last = f.rows[f.rows.length - 1];
    if (last && last.kind === 'context' && last.text === '') f.rows.pop();
    if (f.path === '' && f.oldPath) f.path = f.oldPath;
  }
  return files;
}

export type TokenKind = 'kw' | 'str' | 'com' | 'num' | 'txt';
export interface Token { kind: TokenKind; text: string }

const KEYWORDS = new Set([
  'import', 'export', 'from', 'const', 'let', 'var', 'function', 'return', 'if', 'else', 'for', 'while',
  'class', 'extends', 'new', 'async', 'await', 'type', 'interface', 'true', 'false', 'null', 'undefined',
  'def', 'self', 'None', 'True', 'False', 'fn', 'pub', 'use', 'struct', 'impl', 'match', 'package', 'func',
  'switch', 'case', 'break', 'continue', 'try', 'catch', 'throw', 'default', 'in', 'of', 'as', 'static',
]);

// `#` opens a comment only in these; elsewhere it is an id selector, colour or anchor.
const HASH_COMMENT_PATH = /(\.(py|rb|sh|bash|zsh|fish|ya?ml|toml|ini|conf|cfg|pl|r|tf|env|properties)|(^|\/)(Dockerfile|Makefile|\.[a-z]+ignore|\.env[.\w]*))$/i;

const TOKEN_RE = /(\/\/.*$|#(?![\w-]*\{).*$|"(?:[^"\\]|\\.)*"?|'(?:[^'\\]|\\.)*'?|`(?:[^`\\]|\\.)*`?|\b\d+(?:\.\d+)?\b|\b[A-Za-z_]\w*\b)/g;

const NO_HASH_TOKEN_RE = new RegExp(TOKEN_RE.source.replace('#(?![\\w-]*\\{).*$|', ''), 'g');

/** Light tokeniser: keywords, strings, comments, numbers. `path` decides whether `#` is a comment. */
export function highlightLine(text: string, path = ''): Token[] {
  const out: Token[] = [];
  let last = 0;
  const hash = path === '' || HASH_COMMENT_PATH.test(path);
  for (const m of text.matchAll(hash ? TOKEN_RE : NO_HASH_TOKEN_RE)) {
    const t = m[0];
    const at = m.index ?? 0;
    if (at > last) out.push({ kind: 'txt', text: text.slice(last, at) });
    const c = t[0]!;
    const kind: TokenKind = t.startsWith('//') || c === '#' ? 'com'
      : c === '"' || c === "'" || c === '`' ? 'str'
        : /\d/.test(c) ? 'num'
          : KEYWORDS.has(t) ? 'kw' : 'txt';
    out.push({ kind, text: t });
    last = at + t.length;
  }
  if (last < text.length) out.push({ kind: 'txt', text: text.slice(last) });
  // Merge adjacent plain runs so the DOM stays small.
  const merged: Token[] = [];
  for (const tok of out) {
    const prev = merged[merged.length - 1];
    if (prev && prev.kind === 'txt' && tok.kind === 'txt') prev.text += tok.text;
    else merged.push({ ...tok });
  }
  return merged;
}

/** Directory grouping for the file tree: `src/a.ts` → dir `src`, name `a.ts`. */
export function splitPath(path: string): { dir: string; name: string } {
  const at = path.lastIndexOf('/');
  return at < 0 ? { dir: '', name: path } : { dir: path.slice(0, at), name: path.slice(at + 1) };
}
