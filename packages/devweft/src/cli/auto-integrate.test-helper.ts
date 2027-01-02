// Shared real-git fixture for the automatic integration tests.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { openStore } from '../store/index.ts';
import { loadConfig } from '../config/index.ts';
import { Platform } from '../platform/index.ts';
import { ServeHandler } from './serve.ts';

const gitEnv = { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@example.invalid', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@example.invalid' };

export function git(cwd: string, ...args: string[]): string {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8', env: gitEnv });
  assert.equal(r.status, 0, `git ${args.join(' ')} failed: ${r.stderr ?? ''}`);
  return (r.stdout ?? '').trim();
}

export function commit(repo: string, name: string, content: string): string {
  mkdirSync(dirname(join(repo, name)), { recursive: true });
  writeFileSync(join(repo, name), content);
  git(repo, 'add', '--', name);
  git(repo, 'commit', '-q', '-m', `edit ${name}`);
  return git(repo, 'rev-parse', 'HEAD');
}

export type TestPrincipal = { kind: 'ui' | 'remote'; id: string; scopes: string[] };
export const LOCAL: TestPrincipal = { kind: 'ui', id: 'ui', scopes: ['local'] };
export const PHONE: TestPrincipal = { kind: 'remote', id: 'phone-1', scopes: ['read', 'approve', 'operate'] };
export const READER: TestPrincipal = { kind: 'remote', id: 'reader', scopes: ['read'] };

export function fixture(config: Record<string, unknown> = {}, extra: Record<string, unknown> = {}) {
  const home = mkdtempSync(join(tmpdir(), 'devweft-auto-'));
  const roots = Platform.paths({ home, env: {}, cwd: home });
  Platform.ensureRoots(roots);
  const configFile = join(roots.config, 'config.json');
  writeFileSync(configFile, JSON.stringify({ $schema: 'urn:devweft:schema:config:v1', ...config }));
  const repo = join(home, 'repo');
  mkdirSync(repo);
  git(repo, 'init', '-q', '-b', 'main');
  git(repo, 'config', 'core.autocrlf', 'false');
  commit(repo, 'f.txt', 'base\n');
  const store = openStore(join(roots.data, 'devweft.db'));
  store.addProject({ id: 'p1', repositoryPath: repo, targetBranch: 'main' });
  const make = () => {
    const h = new ServeHandler(store, loadConfig({ userFile: configFile }), 'cli', roots.data, roots.config, {
      deviceProbe: () => ({ platform: 'linux', arch: 'x64', totalRamMb: 16384, freeRamMb: 8192, cpus: 8, load1: 0, freeDiskBytes: 64 * 1024 ** 3, gpus: [], tools: [] }),
      ...extra,
    } as never);
    h.registerProject('p1');
    return h;
  };
  let handler = make();
  const shas = new Map<string, string>();
  const call = async (method: string, path: string, body: Record<string, unknown> = {}, principal: TestPrincipal = LOCAL) => {
    const r = await handler.handleCommand({ method: method as 'POST', path, principal: principal as never, scopes: principal.scopes as never, body });
    return { status: r.status, body: (r.body ?? {}) as any };
  };
  return {
    home, repo, store, roots, call, shas,
    get handler() { return handler; },
    restart() { handler = make(); },
    cmd: (id: string, body: Record<string, unknown>, principal?: TestPrincipal) => call('POST', `/v1/tasks/${id}/commands`, body, principal),
    /** A task in awaiting-review whose checkout holds one commit. */
    task(id: string, file = `${id}.txt`, content = 'work\n', deps: string[] = []) {
      const c = handler.controllerForDispatch();
      c.createTask({ id, projectId: 'p1', objective: 'o', acceptanceCriteria: 'a', ...(deps.length ? { dependencies: deps } : {}) } as never);
      const branch = store.getTask(id)?.branch as string;
      const hasInteg = spawnSync('git', ['rev-parse', '--verify', '--quiet', 'ai/integration'], { cwd: repo }).status === 0;
      const base = git(repo, 'rev-parse', hasInteg ? 'ai/integration' : 'main');
      git(repo, 'branch', branch, base);
      const checkout = join(roots.data, 'checkouts', 'p1', id);
      mkdirSync(dirname(checkout), { recursive: true });
      git(home, 'clone', '-q', '--shared', '-c', 'core.autocrlf=false', '--branch', branch, repo, checkout);
      const sha = commit(checkout, file, content);
      store.recordTaskBaseRef(id, base);
      for (const to of ['ready', 'leased', 'running', 'awaiting-review'] as const) c.transition(id, to, { actor: 'scheduler' });
      shas.set(id, sha);
      return { checkout, sha, branch, base };
    },
    events: (kind: string) => store.listEvents({ projectId: 'p1' }).filter((e) => e.kind === kind),
    status: (id: string) => store.getTask(id)?.status,
    cleanup() { handler.closeKnowledgeIndex(); store.close(); rmSync(home, { recursive: true, force: true, maxRetries: 5 }); },
  };
}
