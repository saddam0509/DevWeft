// Worker-gate deterministic pre-review gate (ADR-036, ADR-039; DW-022).
// Runs: typecheck, lint, boundaries, OpenSpec validation, changed-file tests,
// allowed-files, docs UI-string, route-registration, secret scan and report
// checks. Prints exactly one `PASS <name>` or `FAIL <name>: <lines>` line per
// check, exits 1 on any FAIL. Node 24 TypeScript run directly (no extra tool).
//
// Usage: node scripts/ops/worker-gate.ts [--worktree <dir>] [--base dev] [--ci]
//
// With --worktree, git runs in that directory and changed files are resolved
// against its own base...HEAD. Without it, git runs in the repository root.
//
// shortcut: checks are intentionally simple string/diff matching. The route
// check does not parse the handler AST — it matches `head === '...'` heads and
// `segments: ['v1', ...]` literals by text, then requires the path to exist in
// the api.ts route table and a test file to contain a createApiServer request
// to that /v1/... path. It cannot catch dynamic routes built at runtime.

import { spawn, spawnSync, execFileSync } from 'node:child_process';
import {
  existsSync, readFileSync, readdirSync, statSync, mkdtempSync, rmSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';
import {
  dirname, join, relative, resolve,
} from 'node:path';
import {
  fileURLToPath,
} from 'node:url';

import { scanDiffText } from '../../packages/devweft/src/vault/index.ts';
import { SECTION_IDS } from '../../packages/web/src/sections.ts';

const SCRIPT = join(dirname(fileURLToPath(import.meta.url)), '..');
const ROOT = resolve(SCRIPT, '..');
const DEFAULT_BASE = 'dev';

// ---------- reporting ----------

interface CheckResult {
  name: string;
  ok: boolean;
  lines: string[]; // PASS/FAIL lines (usually exactly one)
}

// ---------- argv ----------

interface Args {
  worktree: string | undefined;
  base: string;
  ci: boolean;
  noBrowser: boolean;
}

function parseArgs(argv: string[]): Args {
  const args: Args = { worktree: undefined, base: DEFAULT_BASE, ci: false, noBrowser: false };
  for (let i = 0; i < argv.length; i += 1) {
    const tok = argv[i];
    if (tok === '--ci') { args.ci = true; continue; }
    if (tok === '--no-browser') { args.noBrowser = true; continue; }
    if (tok === '--worktree') {
      args.worktree = argv[i + 1];
      if (args.worktree === undefined) throw new Error('--worktree requires a value');
      i += 1;
      continue;
    }
    if (tok.startsWith('--worktree=')) { args.worktree = tok.slice('--worktree='.length); continue; }
    if (tok === '--base') {
      args.base = argv[i + 1];
      if (args.base === undefined) throw new Error('--base requires a value');
      i += 1;
      continue;
    }
    if (tok.startsWith('--base=')) { args.base = tok.slice('--base='.length); continue; }
    throw new Error(`Unknown argument: ${tok}`);
  }
  return args;
}

// ---------- worktree dir ----------

// Every check runs against args.worktree ?? root: git spawn cwd, file reads,
// existsSync, api.ts/test lookups all use this single dir.
function workDir(args: Args, root: string): string {
  return args.worktree ?? root;
}

// ---------- git ----------

// maxBuffer is deliberately large: a changed-worktree diff can exceed the
// 1 MB default (graphify-out + openspec come before packages/ alphabetically,
// so a truncated diff silently drops router.ts and the routes check misses it).
const GIT_MAX_BUFFER = 256 * 1024 * 1024;

function git(cwd: string, argv: string[]): { status: number; stdout: string; stderr: string } {
  try {
    const res = execFileSync('git', argv, { cwd, encoding: 'utf8', maxBuffer: GIT_MAX_BUFFER });
    return { status: 0, stdout: res, stderr: '' };
  } catch (err) {
    const e = err as { status?: number; stdout?: string | Buffer; stderr?: string | Buffer };
    return {
      status: e.status ?? 1,
      stdout: typeof e.stdout === 'string' ? e.stdout : (e.stdout ?? Buffer.alloc(0)).toString('utf8'),
      stderr: typeof e.stderr === 'string' ? e.stderr : (e.stderr ?? Buffer.alloc(0)).toString('utf8'),
    };
  }
}

function porcelainPaths(statusOutput: string): string[] {
  const files: string[] = [];
  for (const line of statusOutput.split('\n')) {
    if (line === '') continue;
    const m = /^[ MARCD?]{2}\s+(.*)$/.exec(line);
    if (!m) continue;
    for (const part of m[1].split(' -> ')) {
      const p = part.trim();
      if (p !== '') files.push(p);
    }
  }
  return files;
}

function changedFiles(args: Args, root: string): string[] {
  const cwd = workDir(args, root);
  const base = args.base;
  const diff = git(cwd, ['diff', '--name-only', `${base}...HEAD`]);
  const status = git(cwd, ['status', '--porcelain']);
  const files = new Set<string>();
  for (const line of diff.stdout.split('\n')) {
    const f = line.trim();
    if (f !== '') files.add(f);
  }
  for (const f of porcelainPaths(status.stdout)) files.add(f);
  return [...files].sort();
}

// ---------- check 1: typecheck / lint / boundaries / openspec ----------

function runCmd(command: string[], cwd: string): { code: number; output: string } {
  try {
    const res = spawnSync(command[0], command.slice(1), { cwd, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
    return {
      code: res.status ?? 2,
      output: `${res.stdout ?? ''}${res.stderr ?? ''}`,
    };
  } catch (err) {
    return { code: 2, output: `failed to run ${command[0]}: ${err instanceof Error ? err.message : String(err)}\n` };
  }
}

function check1(args: Args, root: string, runner?: (cmd: string[]) => { code: number; output: string }): CheckResult[] {
  const out: CheckResult[] = [];
  const cwd = workDir(args, root);
  const checks: [string, string[]][] = [
    ['typecheck', ['node', 'scripts/typecheck.ts']],
    ['lint', ['npm', 'run', 'lint']],
    ['boundaries', ['node', 'scripts/check-boundaries.ts']],
    ['openspec', ['openspec', 'validate', '--all', '--strict']],
    ['secret-scan', ['node', 'scripts/secret-scan.ts']],
  ];
  const run = runner ?? ((cmd: string[]) => runCmd(cmd, cwd));
  for (const [name, cmd] of checks) {
    const res = run(cmd);
    // typecheck.ts exits 0 when typescript is missing: that is not a pass.
    if (res.code === 0 && !/skipped \(typescript not installed/.test(res.output)) {
      const tail = res.output.trim().split('\n').filter((l) => l.trim() !== '').slice(-3).join(' | ');
      out.push({ name, ok: true, lines: [`PASS ${name} ${tail}`] });
    } else {
      const lines = res.output.trim().split('\n').filter((l) => l.trim() !== '').slice(0, 5);
      out.push({ name, ok: false, lines: [`FAIL ${name}: ${lines.length > 0 ? lines.join('; ') : `exit code ${res.code}`}`] });
    }
  }
  return out;
}

// ---------- check 2: tests ----------

function tsToTestPath(srcFile: string, root: string): string | null {
  const rel = relative(root, srcFile);
  // packages/web/src/x.ts(x) → packages/web/test/x.test.ts
  const webM = /^packages\/web\/src\/(.+)\.(?:ts|tsx)$/.exec(rel);
  if (webM) {
    const webTest = join(root, 'packages', 'web', 'test', `${webM[1]}.test.ts`);
    if (existsSync(webTest)) return webTest;
  }
  // sibling x.test.ts (for packages/*/src/** and scripts/**)
  const sibling = srcFile.replace(/\.tsx?$/, '.test.ts');
  if (existsSync(sibling)) return sibling;
  return null;
}

function check2(args: Args, root: string): CheckResult[] {
  const out: CheckResult[] = [];
  const dir = workDir(args, root);
  const files = changedFiles(args, root);
  const tests = new Set<string>();
  let anySrc = false;
  for (const f of files) {
    if (!/\.(?:ts|tsx)$/.test(f)) continue;
    const abs = join(dir, f);
    const t = tsToTestPath(abs, dir);
    if (t !== null) { tests.add(t); anySrc = true; }
  }
  if (!anySrc || tests.size === 0) {
    out.push({ name: 'tests', ok: true, lines: ['PASS tests (no tests mapped)'] });
    return out;
  }
  const testFiles = [...tests].sort();
  const res = runCmd(['node', '--test', ...testFiles], dir);
  if (res.code === 0) {
    out.push({ name: 'tests', ok: true, lines: [`PASS tests (${testFiles.length} test file(s))`] });
  } else {
    const all = res.output.trim().split('\n').filter((l) => l.trim() !== '');
    // Failures first: the passing lines say nothing about what broke.
    const lines = [...all.filter((l) => /✖|not ok|Error/.test(l)), ...all].slice(0, 5);
    out.push({ name: 'tests', ok: false, lines: [`FAIL tests: ${lines.length > 0 ? lines.join('; ') : `exit code ${res.code}`}`] });
  }
  return out;
}

// ---------- check 3: allowed-files ----------

function parseAllowedGlobs(root: string): string[] {
  const path = join(root, 'WORKER-TASK.md');
  if (!existsSync(path)) return [];
  const text = readFileSync(path, 'utf8');
  const section = /## Files allowed\n([\s\S]*?)(?:\n## |$)/.exec(text);
  if (!section) return [];
  const globs: string[] = [];
  for (const line of section[1].split('\n')) {
    const trimmed = line.trim();
    if (trimmed === '' || trimmed.startsWith('#')) continue;
    const g = trimmed.replace(/^[-*]\s+/, '').split(/\s{2,}| - | --/)[0].trim();
    // entries may be comma-separated on one line; strip trailing description
    for (const entry of g.split(',')) {
      const e = entry.trim().split(/\s{2,}| \(/)[0].trim();
      if (e !== '') globs.push(e);
    }
  }
  return globs;
}

function matchGlob(file: string, glob: string): boolean {
  const regex = new RegExp('^' + glob
    .replace(/[.+^${}()|[\]\\]/g, '\\$&')
    .replace(/\*\*/g, '<<GLOBSTAR>>')
    .replace(/\*/g, '[^/]*')
    .replace(/<<GLOBSTAR>>/g, '.*') + '$');
  return regex.test(file);
}

function check3(args: Args, root: string): CheckResult[] {
  const out: CheckResult[] = [];
  const dir = workDir(args, root);
  if (args.ci) {
    out.push({ name: 'allowed-files', ok: true, lines: ['PASS allowed-files (skipped in CI)'] });
    return out;
  }
  const taskPath = join(dir, 'WORKER-TASK.md');
  if (!existsSync(taskPath)) {
    out.push({ name: 'allowed-files', ok: true, lines: ['PASS allowed-files (skipped: no WORKER-TASK.md)'] });
    return out;
  }
  const globs = parseAllowedGlobs(dir);
  const files = changedFiles(args, root);
  const alwaysAllowed = new Set(['WORKER-TASK.md', 'WORKER-REPORT.md', 'WORKER-CORRECTIONS.md']);
  const failing: string[] = [];
  for (const f of files) {
    if (alwaysAllowed.has(f)) continue;
    const ok = globs.some((g) => matchGlob(f, g));
    if (!ok) failing.push(f);
  }
  if (failing.length === 0) {
    out.push({ name: 'allowed-files', ok: true, lines: [`PASS allowed-files (${globs.length} glob(s))`] });
  } else {
    out.push({ name: 'allowed-files', ok: false, lines: [`FAIL allowed-files: ${failing.slice(0, 5).join('; ')}`] });
  }
  return out;
}

// ---------- check 4: docs-strings ----------

function extractBoldStrings(md: string): string[] {
  const out: string[] = [];
  const re = /\*\*([^*\n]+)\*\*/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(md)) !== null) {
    const s = m[1].trim();
    if (s !== '') out.push(s);
  }
  return out;
}

/** Lines added to a tracked file since the merge base with `base`, working tree included. */
function addedLines(cwd: string, base: string, f: string): string {
  const mb = git(cwd, ['merge-base', base, 'HEAD']).stdout.trim() || base;
  return git(cwd, ['diff', '--unified=0', mb, '--', f]).stdout.split('\n')
    .filter((l) => l.startsWith('+') && !l.startsWith('+++'))
    .map((l) => l.slice(1)).join('\n');
}

function loadAllowList(root: string): string[] {
  const path = join(root, 'scripts', 'ops', 'worker-gate-allow.txt');
  if (!existsSync(path)) return [];
  return readFileSync(path, 'utf8').split('\n')
    .map((l) => l.trim())
    .filter((l) => l !== '' && !l.startsWith('#'));
}

type FSStats = { isDirectory(): boolean };

function walkTs(dir: string): string[] {
  let out: string[] = [];
  let names: string[];
  try { names = readdirSync(dir); } catch { return out; }
  for (const name of names) {
    const p = join(dir, name);
    let st: FSStats;
    try { st = statSync(p); } catch { continue; }
    if (st.isDirectory()) out = out.concat(walkTs(p));
    else if (p.endsWith('.ts') || p.endsWith('.tsx')) out.push(p);
  }
  return out;
}

// Only user-facing docs are in scope: site/**/*.md(x), README.md,
// docs/user/**, and any .md when the worktree has no packages/ folder (wiki repo).
// graphify-out/, openspec/, and the rest of docs/ are skipped.
function docInScope(f: string, hasPackages: boolean): boolean {
  if (f.startsWith('graphify-out/')) return false;
  if (f.startsWith('openspec/')) return false;
  if (f.startsWith('docs/') && !f.startsWith('docs/user/')) return false;
  if (!(f.endsWith('.md') || f.endsWith('.mdx'))) return false;
  if (f === 'README.md') return true;
  if (f.startsWith('site/')) return true;
  if (f.startsWith('docs/user/')) return true;
  if (!hasPackages) return true;
  return false;
}

function check4(args: Args, root: string): CheckResult[] {
  const out: CheckResult[] = [];
  const dir = workDir(args, root);
  const files = changedFiles(args, root);
  const hasPackages = existsSync(join(dir, 'packages'));
  const mdFiles = files.filter((f) => docInScope(f, hasPackages));
  const allowList = loadAllowList(dir);
  const allow = new Set(allowList);
  const allowPrefixes = allowList.filter((l) => l.endsWith('*')).map((l) => l.slice(0, -1));
  const srcTexts: string[] = [];
  const pkgs = join(dir, 'packages');
  if (hasPackages) {
    try {
      for (const pkg of readdirSync(pkgs)) {
        const src = join(pkgs, pkg, 'src');
        if (!existsSync(src)) continue;
        for (const f of walkTs(src)) {
          try { srcTexts.push(readFileSync(f, 'utf8')); } catch { /* ignore */ }
        }
      }
    } catch { /* ignore */ }
  }
  const failing: string[] = [];
  for (const f of mdFiles) {
    const abs = join(dir, f);
    let text: string;
    try { text = readFileSync(abs, 'utf8'); } catch { continue; }
    // Only lines this change adds: older docs text was reviewed when it landed.
    if (git(dir, ['ls-files', '--error-unmatch', f]).status === 0) text = addedLines(dir, args.base, f);
    for (const s of extractBoldStrings(text)) {
      if (allow.has(s) || allowPrefixes.some((p) => s.startsWith(p))) continue;
      let found = false;
      for (const srcText of srcTexts) {
        if (srcText.includes(s)) { found = true; break; }
      }
      if (!found) failing.push(`${s} (in ${f})`);
    }
  }
  if (failing.length === 0) {
    out.push({ name: 'docs-strings', ok: true, lines: [`PASS docs-strings (${mdFiles.length} md/mdx file(s))`] });
  } else {
    out.push({ name: 'docs-strings', ok: false, lines: [`FAIL docs-strings: ${failing.slice(0, 5).join('; ')}`] });
  }
  return out;
}

// ---------- check 5: routes ----------

function routeTablePaths(root: string): Set<string> {
  const paths = new Set<string>();
  const apiTs = join(root, 'packages', 'devweft', 'src', 'api', 'api.ts');
  if (!existsSync(apiTs)) return paths;
  const text = readFileSync(apiTs, 'utf8');
  const routeRe = /\{\s*method:\s*'[^']*'\s*,\s*segments:\s*\[([^\]]*)\]/g;
  let m: RegExpExecArray | null;
  while ((m = routeRe.exec(text)) !== null) {
    const segs = m[1].split(',').map((s) => s.trim().replace(/^'|'$/g, '')).filter((s) => s !== '');
    if (segs.length > 0) paths.add(segs.join('/'));
  }
  return paths;
}

function addedRouteLiterals(diff: string): string[] {
  const paths: string[] = [];
  // Only added diff lines (`+`) count — context lines (` `) are unchanged.
  for (const line of diff.split('\n')) {
    if (!line.startsWith('+') || line.startsWith('+++')) continue;
    if (!line.includes('segments:')) continue;
    const re = /segments:\s*\[\s*'([^']*)'(?:\s*,\s*'([^']*)')*\s*\]/g;
    let match: RegExpExecArray | null;
    while ((match = re.exec(line)) !== null) {
      const inner = match[0];
      const segs: string[] = [];
      const segRe = /'([^']+)'/g;
      let sm: RegExpExecArray | null;
      while ((sm = segRe.exec(inner)) !== null) segs.push(sm[1]);
      if (segs.length > 0 && segs[0] === 'v1') paths.push(segs.join('/'));
    }
  }
  return paths;
}

// Every added line matching `head === '<name>'` (anywhere in the line,
// any following conditions), tagged with the file it was added in.
function addedHeads(diff: string): { name: string; file: string | null }[] {
  const heads: { name: string; file: string | null }[] = [];
  let currentFile: string | null = null;
  const re = /head\s*===\s*'([^']+)'/g;
  for (const line of diff.split('\n')) {
    const df = /^diff --git a\/(.*) b\//.exec(line);
    if (df) { currentFile = df[1]; continue; }
    if (line.startsWith('+') && !line.startsWith('+++')) {
      re.lastIndex = 0;
      let m: RegExpExecArray | null;
      while ((m = re.exec(line)) !== null) {
        heads.push({ name: m[1], file: currentFile });
      }
    }
  }
  return heads;
}

function findTestFiles(root: string): string[] {
  const out: string[] = [];
  function walk(dir: string) {
    let names: string[];
    try { names = readdirSync(dir); } catch { return; }
    for (const name of names) {
      const p = join(dir, name);
      let st: FSStats;
      try { st = statSync(p); } catch { continue; }
      if (st.isDirectory()) walk(p);
      else if (p.endsWith('.test.ts')) out.push(p);
    }
  }
  walk(join(root, 'packages'));
  walk(join(root, 'scripts'));
  return out;
}

function testReferencesPath(root: string, v1path: string): boolean {
  const testFiles = findTestFiles(root);
  const needle = `/${v1path}`; // 'v1/foo' -> '/v1/foo'
  for (const f of testFiles) {
    try {
      const text = readFileSync(f, 'utf8');
      if (text.includes('createApiServer') && text.includes(needle)) return true;
    } catch { /* ignore */ }
  }
  return false;
}

function check5(args: Args, root: string): CheckResult[] {
  const out: CheckResult[] = [];
  const dir = workDir(args, root);
  const diffRes = git(dir, ['diff', `${args.base}...HEAD`]);
  const added = new Set<string>();
  for (const p of addedRouteLiterals(diffRes.stdout)) added.add(p);
  const table = routeTablePaths(dir);
  for (const { name, file } of addedHeads(diffRes.stdout)) {
    let route: string | null = null;
    // For router.ts handlers the route is ['v1','router',<name>].
    if (file && /[/\\]router\.ts$/.test(file)) {
      route = `v1/router/${name}`;
    }
    // Fallback: search the api.ts table for any entry whose segments end
    // with <name> after 'v1'.
    if (!route) {
      for (const p of table) {
        const segs = p.split('/');
        if (segs[0] === 'v1' && segs[segs.length - 1] === name) {
          route = p; break;
        }
      }
    }
    if (!route) route = `v1/${name}`; // last-resort fallback
    added.add(route);
  }
  const failing: string[] = [];
  for (const p of [...added].sort()) {
    if (!table.has(p)) { failing.push(`unregistered route /${p}`); continue; }
    if (!testReferencesPath(dir, p)) {
      failing.push(`no createApiServer test for /${p}`);
    }
  }
  if (failing.length === 0) {
    out.push({ name: 'routes', ok: true, lines: [`PASS routes (${added.size} route(s) added)`] });
  } else {
    out.push({ name: 'routes', ok: false, lines: [`FAIL routes: ${failing.slice(0, 5).join('; ')}`] });
  }
  return out;
}

// ---------- check 6: secrets ----------

function check6(args: Args, root: string): CheckResult[] {
  const out: CheckResult[] = [];
  const dir = workDir(args, root);
  const diffRes = git(dir, ['diff', `${args.base}...HEAD`]);
  let text = diffRes.stdout;
  const status = git(dir, ['status', '--porcelain']);
  for (const f of porcelainPaths(status.stdout)) {
    const abs = join(dir, f);
    if (!existsSync(abs)) continue;
    try {
      const content = readFileSync(abs, 'utf8');
      // present as a unified diff so scanDiffText assigns file + line numbers
      const lines = content.split('\n');
      text += `\ndiff --git a/${f} b/${f}\nnew file mode 100644\n+++ b/${f}\n@@ +1,${lines.length} @@\n`;
      for (const line of lines) text += `+${line}\n`;
    } catch { /* binary/unreadable: skip */ }
  }
  const findings = scanDiffText(text, []);
  const failing: string[] = [];
  for (const f of findings) {
    failing.push(`${f.file}:${f.line} (${f.kind})`);
  }
  if (failing.length === 0) {
    out.push({ name: 'secrets', ok: true, lines: ['PASS secrets (no findings)'] });
  } else {
    out.push({ name: 'secrets', ok: false, lines: [`FAIL secrets: ${failing.slice(0, 5).join('; ')}`] });
  }
  return out;
}

// ---------- check 7: report ----------

function check7(args: Args, root: string): CheckResult[] {
  const out: CheckResult[] = [];
  const dir = workDir(args, root);
  if (args.ci) {
    out.push({ name: 'report', ok: true, lines: ['PASS report (skipped in CI)'] });
    return out;
  }
  const path = join(dir, 'WORKER-REPORT.md');
  if (!existsSync(path)) {
    out.push({ name: 'report', ok: false, lines: ['FAIL report: WORKER-REPORT.md missing'] });
    return out;
  }
  const text = readFileSync(path, 'utf8');
  if (text.includes('Skills applied:')) {
    out.push({ name: 'report', ok: true, lines: ['PASS report (contains Skills applied:)'] });
  } else {
    out.push({ name: 'report', ok: false, lines: ["FAIL report: WORKER-REPORT.md missing Skills applied marker"] });
  }
  return out;
}

// ---------- check 8: browser smoke (Linux only; --no-browser skips) ----------

function chromiumExecutablePath(): string | null {
  try {
    // `playwright-core` is an existing dependency of DevWeft's browser engine; ESM has no bare require.
    const { chromium } = createRequire(import.meta.url)('playwright-core');
    const p: string = chromium.executablePath();
    return p && existsSync(p) ? p : null;
  } catch { return null; }
}

async function check8(args: Args, root: string, findChromium: () => string | null = chromiumExecutablePath): Promise<CheckResult[]> {
  const out: CheckResult[] = [];
  const dir = workDir(args, root);
  if (args.noBrowser) {
    out.push({ name: 'browser', ok: true, lines: ['SKIP browser (skipped: --no-browser)'] });
    return out;
  }
  if (process.platform !== 'linux') {
    out.push({ name: 'browser', ok: true, lines: ['SKIP browser (skipped: not Linux)'] });
    return out;
  }
  const chromiumPath = findChromium();
  if (!chromiumPath) {
    if (args.ci) {
      out.push({ name: 'browser', ok: false, lines: ['FAIL browser: chromium not available'] });
    } else {
      out.push({ name: 'browser', ok: true, lines: ['SKIP browser: chromium not installed (CI runs it)'] });
    }
    return out;
  }
  const webDist = join(dir, 'packages', 'web', 'dist', 'index.html');
  if (!existsSync(webDist)) {
    const build = runCmd(['npm', 'run', 'web:build'], dir);
    if (build.code !== 0) {
      const lines = build.output.trim().split('\n').filter((l) => l.trim() !== '').slice(0, 5);
      out.push({ name: 'browser', ok: false, lines: [`FAIL browser: web:build failed: ${lines.join('; ')}`] });
      return out;
    }
  }
  let home: string | null;
  try { home = mkdtempSync(join(tmpdir(), 'devweft-browser-')); } catch { home = null; }
  if (home === null) {
    out.push({ name: 'browser', ok: false, lines: ['FAIL browser: cannot create temp dir'] });
    return out;
  }
  let serveChild: ReturnType<typeof spawn> | null = null;
  let failed = false;
  let failLine = '';
  try {
    let port = 0;
    const serve = await new Promise<{ ok: boolean; tail: string }>((resolve) => {
      // Port 0: the OS picks a free port and serve prints the one it bound.
      serveChild = spawn('node', [join(dir, 'packages', 'devweft', 'src', 'main.ts'), '--home', home, 'serve', '--port', '0'], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      let stdout = '';
      let stderr = '';
      serveChild.stdout.on('data', (d: Buffer) => { stdout += d.toString('utf8'); const bound = /listening on http:\/\/127\.0\.0\.1:(\d+)/.exec(stdout); if (bound) { port = Number(bound[1]); resolve({ ok: true, tail: '' }); } });
      serveChild.stderr.on('data', (d: Buffer) => { stderr += d.toString('utf8'); });
      serveChild.on('error', (err: Error) => resolve({ ok: false, tail: `serve spawn error: ${err.message}` }));
      serveChild.on('exit', (code: number | null) => {
        const tail = `${stdout}${stderr}`.trim().split('\n').filter((l) => l.trim() !== '').slice(-3).join('; ');
        resolve({ ok: code === 0 && stdout.includes('listening on'), tail });
      });
      setTimeout(() => resolve({ ok: false, tail: 'serve did not start listening within 60s' }), 60_000).unref();
    });
    if (!serve.ok) {
      out.push({ name: 'browser', ok: false, lines: [`FAIL browser: serve did not start: ${serve.tail}`] });
      return out;
    }
    const ui = spawnSync('node', [join(dir, 'packages', 'devweft', 'src', 'main.ts'), '--home', home, '--port', String(port), 'ui', '--no-open'], {
      encoding: 'utf8',
      timeout: 30_000,
      maxBuffer: 16 * 1024 * 1024,
    });
    const m = /https?:\/\/127\.0\.0\.1:\d+\/ui\?t=[^\s]+/.exec(ui.stdout);
    const url = m ? m[0] : null;
    if (!url) {
      const tail = (ui.stdout + ui.stderr).trim().split('\n').filter((l) => l.trim() !== '').slice(-3).join('; ');
      out.push({ name: 'browser', ok: false, lines: [`FAIL browser: no sign-in link from ui: ${tail}`] });
      return out;
    }
    // Visit each section; failures name the section + first message.
    const visitResults = await visitSections(url, chromiumPath);
    if (!visitResults.ok) {
      out.push({ name: 'browser', ok: false, lines: visitResults.lines });
      return out;
    }
    out.push({ name: 'browser', ok: true, lines: [`PASS browser (sections visited, chromium ${chromiumPath})`] });
  } catch (err) {
    failed = true;
    failLine = `FAIL browser: ${err instanceof Error ? err.message : String(err)}`;
  } finally {
    // Always kill the child and remove the temp dir.
    if (serveChild) { try { serveChild.kill('SIGKILL'); } catch { /* ignore */ } }
    try { rmSync(home, { recursive: true, force: true }); } catch { /* ignore */ }
  }
  if (failed) out.push({ name: 'browser', ok: false, lines: [failLine] });
  return out;
}

async function visitSections(url: string, executablePath: string): Promise<CheckResult> {
  const { chromium } = createRequire(import.meta.url)('playwright-core');
  const browser = await chromium.launch({ headless: true, executablePath });
  let failed = false;
  let firstFail = '';
  try {
    const page = await browser.newPage();
    page.setDefaultTimeout(20_000);
    page.on('pageerror', (e: Error) => {
      if (!failed) { failed = true; firstFail = `pageerror: ${e.message.split('\n')[0]}`; }
    });
    page.on('console', (msg: { type: () => string; text: () => string; }) => {
      if (!failed && msg.type() === 'error') {
        failed = true;
        firstFail = `console error: ${msg.text().split('\n')[0]}`;
      }
    });
    // The sign-in link is single use: open it once, then move between sections by hash like a person does.
    // 'load' plus a short settle, not 'networkidle': the UI keeps a live event stream open.
    await page.goto(url, { waitUntil: 'load' });
    await page.waitForTimeout(1500);
    for (const id of SECTION_IDS) {
      if (failed) break;
      await page.evaluate((h: string) => { window.location.hash = h; }, `#/${id}`);
      await page.waitForTimeout(700);
    }
  } finally {
    await browser.close();
  }
  if (failed) return { ok: false, lines: [`FAIL browser: ${firstFail}`] };
  return { ok: true, lines: [`PASS browser (all sections loaded)`] };
}

async function runAll(args: Args, root: string, runner?: (cmd: string[]) => { code: number; output: string }): Promise<number> {
  const all: CheckResult[] = [];
  all.push(...check1(args, root, runner));
  for (const check of [check2, check3, check4, check5, check6, check7]) {
    all.push(...check(args, root));
  }
  all.push(...(await check8(args, root)));
  let anyFail = false;
  for (const r of all) {
    for (const line of r.lines) {
      process.stdout.write(`${line}\n`);
      if (line.startsWith('FAIL')) anyFail = true;
    }
  }
  return anyFail ? 1 : 0;
}

function main(argv: string[]): number {
  let args: Args;
  try { args = parseArgs(argv); } catch (err) {
    process.stderr.write(`${err instanceof Error ? err.message : String(err)}\nUsage: node scripts/ops/worker-gate.ts [--worktree <dir>] [--base dev] [--ci] [--no-browser]\n`);
    return 2;
  }
  return runAll(args, ROOT) ?? 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  // Exit explicitly: a leftover child or browser handle must never keep the gate alive.
  main(process.argv.slice(2)).then((code) => process.exit(code));
}

export { check1, check2, check3, check4, check5, check6, check7, check8, changedFiles, parseAllowedGlobs, matchGlob, routeTablePaths, addedRouteLiterals, addedHeads, testReferencesPath, runAll, type Args };
