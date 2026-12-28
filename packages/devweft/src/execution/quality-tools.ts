// OpenSpec init and Graphify detect/install/build for the default quality stack
// (default-quality-stack). Argv-array processes, no shell, time-bounded.

import { execFile, spawnSync } from 'node:child_process';
import { accessSync, appendFileSync, constants, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { delimiter, dirname, join, relative, resolve, sep } from 'node:path';
import { writePonytail, type PonytailLevel } from './ponytail.ts';

export function findOnPath(name: string): string | null {
  // On Windows, npm installs a POSIX shell shim without an extension beside
  // the runnable `<name>.cmd`; only the PATHEXT variants can be spawned.
  const exts = process.platform === 'win32'
    ? (process.env.PATHEXT ?? '.COM;.EXE;.BAT;.CMD').split(';').filter((e) => e !== '')
    : [''];
  for (const dir of (process.env.PATH ?? '').split(delimiter)) {
    if (dir === '') continue;
    for (const ext of exts) {
      const file = join(dir, name + ext);
      try {
        accessSync(file, constants.X_OK);
        if (statSync(file).isFile()) return file;
      } catch {
        // not here
      }
    }
  }
  return null;
}

interface RunResult { ok: boolean; output: string }

function run(file: string, args: string[], cwd: string | undefined, timeout: number): Promise<RunResult> {
  return new Promise((resolve) => {
    // Windows resolves npm's .cmd/.bat shims only through cmd.exe; pass an argv
    // array with shell:false so no DEP0190 warning is emitted.
    const script = process.platform === 'win32' && /\.(cmd|bat)$/i.test(file);
    const command = script ? 'cmd.exe' : file;
    const argv = script ? ['/d', '/s', '/c', file, ...args] : args;
    const child = execFile(command, argv, { cwd, timeout, maxBuffer: 4 * 1024 * 1024, env: { ...process.env, OPENSPEC_TELEMETRY: '0' } }, (err, stdout, stderr) => {
      const output = `${stdout}${stderr}${err && `${stdout}${stderr}` === '' ? err.message : ''}`.trim().slice(-800);
      resolve({ ok: err === null, output });
    });
    child.stdin?.end();
  });
}

/** The pinned dependency's CLI script, when it is installed beside DevWeft. */
function bundledOpenSpec(): string | null {
  try {
    const require = createRequire(import.meta.url);
    for (const dir of require.resolve.paths('@fission-ai/openspec') ?? []) {
      const bin = join(dir, '@fission-ai', 'openspec', 'bin', 'openspec.js');
      if (existsSync(bin)) return bin;
    }
  } catch {
    // packaged executable: no module paths
  }
  return null;
}

function openSpec(args: string[], cwd?: string): Promise<RunResult> {
  const bundled = bundledOpenSpec();
  if (bundled !== null) return run(process.execPath, [bundled, ...args], cwd, 60_000);
  const onPath = findOnPath('openspec');
  if (onPath !== null) return run(onPath, args, cwd, 60_000);
  return run('npx', ['--no-install', 'openspec', ...args], cwd, 60_000);
}

function exists(path: string): boolean {
  try { lstatSync(path); return true; } catch { return false; }
}

const git = (root: string, ...args: string[]) => spawnSync('git', ['-C', root, ...args], { encoding: 'utf8' });

/**
 * Keep files DevWeft generates out of `git status` (.git/info/exclude, never a
 * commit), so registration does not leave the work tree dirty and block spec
 * sync. Tracked files are unaffected by excludes.
 */
function excludeLocally(root: string, paths: string[]): void {
  const found = git(root, 'rev-parse', '--git-path', 'info/exclude');
  if (found.status !== 0 || paths.length === 0) return;
  const file = resolve(root, found.stdout.trim());
  const have = existsSync(file) ? readFileSync(file, 'utf8') : '';
  const missing = paths.map((p) => `/${p}`).filter((p) => !have.split('\n').includes(p));
  if (missing.length === 0) return;
  mkdirSync(dirname(file), { recursive: true });
  appendFileSync(file, `${have === '' || have.endsWith('\n') ? '' : '\n'}${missing.join('\n')}\n`);
}

const PONYTAIL_FILES = ['AGENTS.md', '.claude/skills/ponytail/SKILL.md', '.opencode/skills/ponytail/SKILL.md'];

export function applyPonytail(root: string, level: PonytailLevel): void {
  const created = PONYTAIL_FILES.filter((p) => !exists(join(root, p)));
  writePonytail(root, level);
  excludeLocally(root, created.filter((p) => exists(join(root, p))));
}

/** `openspec init` when `openspec/` is missing; `--tools none` writes no agent files. */
export async function initOpenSpec(root: string): Promise<RunResult> {
  if (exists(join(root, 'openspec'))) return { ok: true, output: '' };
  const made = await openSpec(['init', '.', '--tools', 'none'], root);
  const dir = join(root, 'openspec');
  if (made.ok && existsSync(dir)) {
    // Only the generated files: specs and changes written later stay visible to git.
    excludeLocally(root, readdirSync(dir, { recursive: true, withFileTypes: true })
      .filter((e) => e.isFile())
      .map((e) => relative(root, join(e.parentPath, e.name)).split(sep).join('/'))); // git excludes match `/` only
  }
  return made;
}

const versionOf = (text: string): string | null => /\d+\.\d+\.\d+/.exec(text)?.[0] ?? null;

export async function openSpecStatus(root: string): Promise<{ installed: boolean; version: string | null; initialised: boolean }> {
  const r = await openSpec(['--version']);
  return { installed: r.ok, version: r.ok ? versionOf(r.output) : null, initialised: existsSync(join(root, 'openspec')) };
}

export async function graphifyStatus(root: string): Promise<{ installed: boolean; version: string | null; graphAgeMs: number | null }> {
  const bin = findOnPath('graphify');
  const r = bin === null ? null : await run(bin, ['--version'], undefined, 15_000);
  let graphAgeMs: number | null = null;
  try {
    graphAgeMs = Math.max(0, Math.round(Date.now() - statSync(join(root, 'graphify-out', 'graph.json')).mtimeMs));
  } catch {
    // no graph yet
  }
  return { installed: bin !== null, version: r?.ok ? versionOf(r.output) : null, graphAgeMs };
}

/** A committed graph is the project's own: an automatic rebuild would dirty the tree. */
export const graphIsTracked = (root: string): boolean => git(root, 'ls-files', '--error-unmatch', 'graphify-out/graph.json').status === 0;

const builds = new Map<string, Promise<RunResult>>();

/** graphify exits non-zero when a repository has no code yet; that is not a failure. */
export const emptyRepoIsOk = (r: RunResult): RunResult => (!r.ok && /No code files found/.test(r.output) ? { ok: true, output: r.output } : r);

/** Local graph build (`graphify update .`, AST only); concurrent calls share one run. */
export function buildGraph(root: string): Promise<RunResult> {
  const running = builds.get(root);
  if (running !== undefined) return running;
  const bin = findOnPath('graphify');
  if (bin === null) return Promise.resolve({ ok: false, output: 'graphify is not installed' });
  if (!exists(join(root, 'graphify-out'))) excludeLocally(root, ['graphify-out/']);
  const next = run(bin, ['update', '.'], root, 300_000).then(emptyRepoIsOk).finally(() => builds.delete(root));
  builds.set(root, next);
  return next;
}

/**
 * Owner-clicked install only. OpenSpec is not bundled: its npm package pulls
 * BlueOak-1.0.0 dependencies that the ADR-028 allowlist does not cover, so it
 * is installed user-level on request (npm -g under the person's own prefix).
 */
export async function installOpenSpec(): Promise<RunResult & { tool: 'npm' | null }> {
  const npm = findOnPath('npm');
  if (npm === null) return { tool: null, ok: false, output: 'npm is not on PATH; install Node.js with npm, then try again' };
  return { tool: 'npm', ...(await run(npm, ['install', '--global', '@fission-ai/openspec@2.4.2'], undefined, 300_000)) };
}

/** Owner-clicked install only: pipx first, else uv. */
export async function installGraphify(): Promise<RunResult & { tool: 'pipx' | 'uv' | null }> {
  const pipx = findOnPath('pipx');
  if (pipx !== null) return { tool: 'pipx', ...(await run(pipx, ['install', 'graphifyy'], undefined, 300_000)) };
  const uv = findOnPath('uv');
  if (uv !== null) return { tool: 'uv', ...(await run(uv, ['tool', 'install', 'graphifyy'], undefined, 300_000)) };
  return { tool: null, ok: false, output: 'neither pipx nor uv is on PATH; install one, then try again' };
}
