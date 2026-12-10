// Secret scan (ADR-028): zero-dependency check for private keys, common
// token formats and committed .env files. Findings name the file, line and
// rule only — the matched value is never printed. Node built-ins only.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

export interface Finding {
  path: string;
  line: number;
  rule: string;
}

interface Rule {
  id: string;
  pattern: RegExp;
}

const RULES: Rule[] = [
  { id: 'private-key', pattern: /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----/ },
  { id: 'aws-access-key-id', pattern: /\bAKIA[0-9A-Z]{16}\b/ },
  { id: 'github-token', pattern: /\bgh[pousr]_[A-Za-z0-9]{36,}\b|\bgithub_pat_[A-Za-z0-9_]{30,}\b/ },
  { id: 'slack-token', pattern: /\bxox[baprs]-[0-9A-Za-z-]{10,}\b/ },
  { id: 'jwt', pattern: /\beyJ[A-Za-z0-9_-]+\.eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/ },
  { id: 'bearer-token', pattern: /Authorization:\s*Bearer\s+[A-Za-z0-9._~+/=-]{16,}/i },
  {
    id: 'generic-secret-assignment',
    pattern: /\b(?:api[_-]?key|secret|password|passwd|pwd|token|access[_-]?key)\b\s*[:=]\s*['"]([^'"]{8,})['"]/i,
  },
];

const PLACEHOLDER_RE = /^(?:your[-_]|placeholder|example|xxx+|changeme|todo|redacted|\$\{|<)/i;

const SKIP_DIRS = new Set(['.git', 'node_modules', 'graphify-out']);
const SKIP_FILES = new Set(['scripts/secret-scan.ts', 'scripts/secret-scan.test.ts', 'scripts/typecheck.ts', 'scripts/typecheck.test.ts', 'scripts/ci-workflow.test.ts']);
// Test fixtures deliberately embed fake secrets, and the research evidence
// gates generate throwaway pem markers; scanning them would red every run.
function isFixture(relPath: string): boolean {
  return relPath.endsWith('.test.ts') || relPath.startsWith('docs/research/evidence/');
}
const BINARY_EXT = new Set([
  '.png', '.jpg', '.jpeg', '.gif', '.webp', '.ico', '.pdf', '.zip', '.gz', '.tar',
  '.tgz', '.bz2', '.xz', '.7z', '.woff', '.woff2', '.ttf', '.otf', '.eot',
  '.mp3', '.mp4', '.mov', '.avi', '.wasm', '.sqlite', '.db', '.bin', '.exe', '.dll', '.so', '.dylib',
]);

function isEnvFile(relPath: string): boolean {
  const base = relPath.split('/').pop() ?? relPath;
  return /^\.env(?:\..+)?$/.test(base) && base !== '.env.example';
}

function hasPlaceholderValue(line: string, ruleId: string): boolean {
  if (ruleId !== 'generic-secret-assignment') return false;
  const m = line.match(/['"]([^'"]{8,})['"]/);
  return m !== null && PLACEHOLDER_RE.test(m[1] as string);
}

/** Scan one text blob. `path` is the display path used in findings. */
export function scanText(path: string, text: string): Finding[] {
  const out: Finding[] = [];
  if (text.includes('\u0000')) return out;
  const lines = text.split('\n');
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i] as string;
    for (const rule of RULES) {
      if (rule.pattern.test(line) && !hasPlaceholderValue(line, rule.id)) {
        out.push({ path, line: i + 1, rule: rule.id });
      }
    }
  }
  return out;
}

function* walk(dir: string): Generator<string> {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) {
      if (SKIP_DIRS.has(name)) continue;
      yield* walk(full);
    } else if (st.isFile()) {
      yield full;
    }
  }
}

/** Walk a tree and return every finding, sorted by path then line. */
export function scanTree(root: string): Finding[] {
  const absRoot = resolve(root);
  const out: Finding[] = [];
  for (const file of walk(absRoot)) {
    const rel = relative(absRoot, file).split(sep).join('/');
    if (SKIP_FILES.has(rel) || isFixture(rel)) continue;
    const base = rel.split('/').pop() ?? rel;
    const dot = base.lastIndexOf('.');
    if (dot > 0 && BINARY_EXT.has(base.slice(dot).toLowerCase())) continue;
    if (isEnvFile(rel)) {
      out.push({ path: rel, line: 1, rule: 'env-file' });
      continue;
    }
    let text: string;
    try {
      text = readFileSync(file, 'utf8');
    } catch {
      continue;
    }
    out.push(...scanText(rel, text));
  }
  out.sort((a, b) => (a.path === b.path ? a.line - b.line : a.path.localeCompare(b.path)));
  return out;
}

function usage(): string {
  return ['Usage: node scripts/secret-scan.ts [root]', ''].join('\n');
}

function main(argv: string[]): number {
  const args = argv.filter((a) => a !== '--self-test');
  if (args.some((a) => a.startsWith('-'))) {
    process.stderr.write(usage());
    return 2;
  }
  const root = args[0] !== undefined ? resolve(args[0]) : resolve(join(dirname(fileURLToPath(import.meta.url)), '..'));
  let findings: Finding[];
  try {
    findings = scanTree(root);
  } catch (err) {
    process.stderr.write(`secret scan: cannot read ${root}: ${err instanceof Error ? err.message : String(err)}\n`);
    return 2;
  }
  if (findings.length > 0) {
    for (const f of findings) {
      process.stderr.write(`${f.path}:${f.line}: ${f.rule} [redacted]\n`);
    }
    process.stderr.write(`secret scan: ${findings.length} finding(s)\n`);
    return 1;
  }
  process.stdout.write('secret scan: ok (no secrets found)\n');
  return 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2));
}
