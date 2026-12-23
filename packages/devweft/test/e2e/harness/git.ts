// Disposable git repositories with deterministic identity, for "existing project" cases.
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

export interface Repo {
  path: string;
  git(...args: string[]): string;
  write(file: string, content: string): void;
  commit(message: string, files?: Record<string, string>): string;
  head(ref?: string): string;
  dirty(): string;
  remove(): void;
}

export interface RepoOptions {
  /** Parent directory; default a new temp directory. */
  dir?: string;
  branch?: string;
  files?: Record<string, string>;
  /** Uncommitted files left in the working tree. */
  uncommitted?: Record<string, string>;
}

export function buildRepo(opts: RepoOptions = {}): Repo {
  const parent = opts.dir ?? mkdtempSync(join(tmpdir(), 'devweft-fixture-'));
  const path = join(parent, 'repo');
  mkdirSync(path, { recursive: true });
  // Global/system config is ignored so hooks or signing on this machine cannot change results.
  const env = { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1' };
  const git = (...args: string[]): string => {
    const r = spawnSync('git', ['-C', path, ...args], { encoding: 'utf8', env });
    if (r.status !== 0) throw new Error(`git ${args.join(' ')}: ${r.stderr}`);
    return r.stdout.trim();
  };
  const write = (file: string, content: string): void => {
    mkdirSync(dirname(join(path, file)), { recursive: true });
    writeFileSync(join(path, file), content, 'utf8');
  };
  const repo: Repo = {
    path, git, write,
    commit(message, files = {}) {
      for (const [f, c] of Object.entries(files)) write(f, c);
      git('add', '-A');
      git('commit', '-qm', message, '--allow-empty');
      return git('rev-parse', 'HEAD');
    },
    head: (ref = 'HEAD') => git('rev-parse', ref),
    dirty: () => git('status', '--porcelain'),
    remove: () => rmSync(parent, { recursive: true, force: true }),
  };
  git('init', '-q', '-b', opts.branch ?? 'main');
  git('config', 'user.email', 'e2e@example.invalid');
  git('config', 'user.name', 'DevWeft E2E');
  repo.commit('init', opts.files ?? { 'README.md': '# fixture\n' });
  for (const [f, c] of Object.entries(opts.uncommitted ?? {})) write(f, c);
  return repo;
}
