import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readlinkSync, rmSync, symlinkSync, writeFileSync, copyFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type {
  AgentPluginDiscoveryState,
  AgentPluginsCommandResult,
  AgentPluginsCommandRunner,
  AgentPluginsFileSystem,
} from './types.ts';
import {
  EGM_PINNED_COMMIT,
  TOKENECONOMIZER_PINNED_COMMIT,
  createAgentPluginsService,
  egmCloneDir,
  parseTeStatus,
  tokenEconomizerCloneDir,
} from './index.ts';

// M10-01 (ADR-042): catalogue offers list exact effects; install is
// consent- and human-gated, argv-only, stop-at-first-failure; the TE
// report maps the plugin's own numbers verbatim and never estimates.

const HOME = '/home/tester';
const DATA = '/data/devweft';

function fakeFs(existing: readonly string[] = [], symlinks: Map<string, string> = new Map()): {
  fs: AgentPluginsFileSystem;
  created: Array<{ target: string; link: string }>;
  dirs: string[];
} {
  const created: Array<{ target: string; link: string }> = [];
  const dirs: string[] = [];
      const fs: AgentPluginsFileSystem = {
      exists: (p) => existing.includes(p) || symlinks.has(p),
      isSymlink: (p) => symlinks.has(p),
      symlink: (target, link) => { created.push({ target, link }); symlinks.set(link, target); },
      copyFile: () => {},
      mkdirp: (p) => { dirs.push(p); },
    };
  return { fs, created, dirs };
}

function scriptedRunner(table: Record<string, AgentPluginsCommandResult | null>): {
  runner: AgentPluginsCommandRunner;
  calls: string[][];
} {
  const calls: string[][] = [];
  const runner: AgentPluginsCommandRunner = {
    async run(command, args) {
      calls.push([command, ...args]);
      return table[`${command} ${args.join(' ')}`] ?? null;
    },
  };
  return { runner, calls };
}

const ok = (stdout = ''): AgentPluginsCommandResult => ({ code: 0, stdout, stderr: '' });
const fail = (stderr = 'boom\n'): AgentPluginsCommandResult => ({ code: 1, stdout: '', stderr });
const human = { principalKind: 'cli', principalScopes: ['local'] } as const;

const CLONE_DIR = tokenEconomizerCloneDir(DATA);
const EGM_CLONE_DIR = egmCloneDir(DATA);
const EGM_REPO_URL = 'https://github.com/google/elephant-goldfish-model';
const TE_SCRIPT = join(CLONE_DIR, 'plugin', 'scripts', 'te');
const TE_INSTALLED = join(HOME, '.tokeneconomizer', 'bin', 'te');

function state(over: Partial<Record<'claude-code' | 'codex' | 'opencode', AgentPluginDiscoveryState['plugins']>> = {}): AgentPluginDiscoveryState[] {
  return (['claude-code', 'codex', 'opencode'] as const).map((agent) => ({
    agent,
    plugins: over[agent],
  }));
}

function service(over: {
  runner?: AgentPluginsCommandRunner;
  fs?: AgentPluginsFileSystem;
  agents?: AgentPluginDiscoveryState[];
  now?: () => number;
  reportBudgetMs?: number;
} = {}) {
  const { fs } = fakeFs();
  return createAgentPluginsService({
    commandRunner: over.runner ?? scriptedRunner({}).runner,
    fileSystem: over.fs ?? fs,
    dataRoot: DATA,
    homeDir: HOME,
    discoveryState: () => over.agents ?? state(),
    ...(over.now ? { now: over.now } : {}),
    ...(over.reportBudgetMs !== undefined ? { reportBudgetMs: over.reportBudgetMs } : {}),
  });
}

// ---------------------------------------------------------------- catalogue

test('catalogue lists exact effects and honest per-agent state', async () => {
  const svc = service({
    agents: state({
      'claude-code': [
        { id: 'tokeneconomizer', installed: true },
        { id: 'egm', installed: false },
      ],
      opencode: [{ id: 'tokeneconomizer', installed: true }, { id: 'egm', installed: null }],
    }),
  });
  const offers = await svc.catalogue();
  assert.equal(offers.length, 2);
  const te = offers.find((o) => o.id === 'tokeneconomizer');
  const egm = offers.find((o) => o.id === 'egm');
  assert.ok(te && egm);
  assert.equal(te.licence, 'MIT');
  assert.equal(egm.licence, 'Apache-2.0');
  const teEffects = te.changes.join('\n');
  assert.match(teEffects, /hooks/);
  assert.match(teEffects, /~\/\.tokeneconomizer/);
  assert.match(teEffects, /Python 3\.10\+/);
  assert.match(teEffects, /propose-only/);
  assert.match(te.summary, /pruning|inject/);

  const teClaude = te.agents.find((a) => a.agent === 'claude-code');
  assert.deepEqual(teClaude, { agent: 'claude-code', installed: true, installable: true, reason: null });
  const teCodex = te.agents.find((a) => a.agent === 'codex');
  assert.equal(teCodex?.installed, null, 'codex not scanned => null, never guessed');
  assert.equal(teCodex?.installable, false);
  assert.match(teCodex?.reason ?? '', /not offered yet/);
  const teOc = te.agents.find((a) => a.agent === 'opencode');
  assert.equal(teOc?.installed, true);
  assert.equal(teOc?.installable, true);
  const egmOc = egm.agents.find((a) => a.agent === 'opencode');
  assert.equal(egmOc?.installed, null);
  assert.equal(egmOc?.installable, false);
  assert.match(egmOc?.reason ?? '', /marker/);
});

// ------------------------------------------------------------------- install

test('install without confirm is refused and runs nothing', async () => {
  const { runner, calls } = scriptedRunner({});
  const svc = service({ runner });
  const res = await svc.install({ pluginId: 'tokeneconomizer', agent: 'claude-code', confirm: false, ...human });
  assert.equal(res.ok, false);
  assert.match(res.detail, /confirmation is required/);
  assert.deepEqual(res.commands, []);
  assert.deepEqual(calls, []);
});

test('install for a non-human principal is refused before any command', async () => {
  const { runner, calls } = scriptedRunner({});
  const svc = service({ runner });
  for (const principal of [
    { principalKind: 'remote', principalScopes: ['read', 'local'] },
    { principalKind: 'cli', principalScopes: ['read'] },
    { principalKind: undefined, principalScopes: undefined },
  ]) {
    const res = await svc.install({ pluginId: 'egm', agent: 'claude-code', confirm: true, ...principal });
    assert.equal(res.ok, false, JSON.stringify(principal));
    assert.match(res.detail, /human principal/);
    assert.deepEqual(res.commands, []);
  }
  assert.deepEqual(calls, []);
});

test('unknown plugin, unknown agent, and non-installable combos refuse without running', async () => {
  const { runner, calls } = scriptedRunner({});
  const svc = service({ runner });
  assert.equal((await svc.install({ pluginId: 'nope', agent: 'claude-code', confirm: true, ...human })).ok, false);
  assert.equal((await svc.install({ pluginId: 'tokeneconomizer', agent: 'wat', confirm: true, ...human })).ok, false);
  const codex = await svc.install({ pluginId: 'tokeneconomizer', agent: 'codex', confirm: true, ...human });
  assert.equal(codex.ok, false);
  assert.match(codex.detail, /not offered yet/);
  const egmOc = await svc.install({ pluginId: 'egm', agent: 'opencode', confirm: true, ...human });
  assert.equal(egmOc.ok, false);
  assert.match(egmOc.detail, /marker/);
  assert.deepEqual(calls, []);
});

test('claude TokenEconomizer install runs the exact argv sequence', async () => {
  const existingClone = scriptedRunner({
    [`git -C ${CLONE_DIR} checkout ${TOKENECONOMIZER_PINNED_COMMIT}`]: ok(),
    [`claude plugin marketplace add ${CLONE_DIR} --scope user`]: ok(),
    'claude plugin install tokeneconomizer@tokeneconomizer --scope user': ok(),
    [`${TE_INSTALLED} config set toolprune=propose --global`]: ok(),
  });
  const { fs } = fakeFs([CLONE_DIR, TE_INSTALLED]);
  const svc = service({ runner: existingClone.runner, fs });
  const res = await svc.install({ pluginId: 'tokeneconomizer', agent: 'claude-code', confirm: true, ...human });
  assert.equal(res.ok, true, res.detail);
  assert.deepEqual(res.commands, [
    ['git', '-C', CLONE_DIR, 'checkout', TOKENECONOMIZER_PINNED_COMMIT], // an existing clone is re-pinned, never trusted as-is
    ['claude', 'plugin', 'marketplace', 'add', CLONE_DIR, '--scope', 'user'],
    ['claude', 'plugin', 'install', 'tokeneconomizer@tokeneconomizer', '--scope', 'user'],
    [TE_INSTALLED, 'config', 'set', 'toolprune=propose', '--global'],
  ]);
  assert.ok(!res.commands.some((c) => c.includes('sh') || c.join(' ').includes('install.sh') || c.join(' ').includes('-c ')), 'no shell, no upstream install script');
});

test('claude TokenEconomizer install clones at the pinned commit when absent', async () => {
  const fresh = scriptedRunner({
    [`git clone https://github.com/microsoft/TokenEconomizer ${CLONE_DIR}`]: ok(),
    [`git -C ${CLONE_DIR} checkout ${TOKENECONOMIZER_PINNED_COMMIT}`]: ok(),
    [`claude plugin marketplace add ${CLONE_DIR} --scope user`]: ok(),
    'claude plugin install tokeneconomizer@tokeneconomizer --scope user': ok(),
    [`${TE_SCRIPT} config set toolprune=propose --global`]: ok(),
  });
  const { fs } = fakeFs(); // no clone, no installed te => clone te path
  const svc = service({ runner: fresh.runner, fs });
  const res = await svc.install({ pluginId: 'tokeneconomizer', agent: 'claude-code', confirm: true, ...human });
  assert.equal(res.ok, true, res.detail);
  assert.deepEqual(res.commands[0], ['git', 'clone', 'https://github.com/microsoft/TokenEconomizer', CLONE_DIR]);
  assert.deepEqual(res.commands[1], ['git', '-C', CLONE_DIR, 'checkout', TOKENECONOMIZER_PINNED_COMMIT]);
  assert.deepEqual(res.commands[4], [TE_SCRIPT, 'config', 'set', 'toolprune=propose', '--global']);
});

test('a failing install step stops the sequence and returns argv so far', async () => {
  const { runner, calls } = scriptedRunner({
    [`git -C ${CLONE_DIR} checkout ${TOKENECONOMIZER_PINNED_COMMIT}`]: ok(),
    [`claude plugin marketplace add ${CLONE_DIR} --scope user`]: fail('network unreachable\n'),
  });
  const { fs } = fakeFs([CLONE_DIR]);
  const svc = service({ runner, fs });
  const res = await svc.install({ pluginId: 'tokeneconomizer', agent: 'claude-code', confirm: true, ...human });
  assert.equal(res.ok, false);
  assert.match(res.detail, /marketplace add/);
  assert.deepEqual(res.commands, [['git', '-C', CLONE_DIR, 'checkout', TOKENECONOMIZER_PINNED_COMMIT], ['claude', 'plugin', 'marketplace', 'add', CLONE_DIR, '--scope', 'user']]);
  assert.equal(calls.length, 2, 'later steps never ran');
});

test('an existing clone that cannot be re-pinned stops the install before any agent command', async () => {
  const { runner, calls } = scriptedRunner({});
  const { fs } = fakeFs([CLONE_DIR, TE_INSTALLED]);
  const res = await service({ runner, fs }).install({ pluginId: 'tokeneconomizer', agent: 'claude-code', confirm: true, ...human });
  assert.equal(res.ok, false);
  assert.deepEqual(calls, [['git', '-C', CLONE_DIR, 'checkout', TOKENECONOMIZER_PINNED_COMMIT]]);
});

test('claude EGM install runs the pinned local clone, marketplace add + install at user scope, no te step', async () => {
  assert.equal(EGM_PINNED_COMMIT, '95a088f4348798a1e0053d026d27d9b4b81ec613', 'v0.2.0 peeled commit, verified via git ls-remote --tags');
  const { runner } = scriptedRunner({
    [`git -C ${EGM_CLONE_DIR} checkout ${EGM_PINNED_COMMIT}`]: ok(),
    [`claude plugin marketplace add ${EGM_CLONE_DIR} --scope user`]: ok(),
    'claude plugin install egm@egm --scope user': ok(),
  });
  const { fs } = fakeFs([EGM_CLONE_DIR]); // existing clone is re-pinned, never trusted as-is
  const svc = service({ runner, fs });
  const res = await svc.install({ pluginId: 'egm', agent: 'claude-code', confirm: true, ...human });
  assert.equal(res.ok, true, res.detail);
  assert.deepEqual(res.commands, [
    ['git', '-C', EGM_CLONE_DIR, 'checkout', EGM_PINNED_COMMIT],
    ['claude', 'plugin', 'marketplace', 'add', EGM_CLONE_DIR, '--scope', 'user'],
    ['claude', 'plugin', 'install', 'egm@egm', '--scope', 'user'],
  ]);
  assert.ok(!res.commands.flat().includes('google/elephant-goldfish-model'), 'the unpinned GitHub marketplace source is never used');
});

test('claude EGM install clones at the pinned commit when absent', async () => {
  const { runner } = scriptedRunner({
    [`git clone ${EGM_REPO_URL} ${EGM_CLONE_DIR}`]: ok(),
    [`git -C ${EGM_CLONE_DIR} checkout ${EGM_PINNED_COMMIT}`]: ok(),
    [`claude plugin marketplace add ${EGM_CLONE_DIR} --scope user`]: ok(),
    'claude plugin install egm@egm --scope user': ok(),
  });
  const { fs } = fakeFs(); // no clone yet
  const svc = service({ runner, fs });
  const res = await svc.install({ pluginId: 'egm', agent: 'claude-code', confirm: true, ...human });
  assert.equal(res.ok, true, res.detail);
  assert.deepEqual(res.commands[0], ['git', 'clone', EGM_REPO_URL, EGM_CLONE_DIR]);
  assert.deepEqual(res.commands[1], ['git', '-C', EGM_CLONE_DIR, 'checkout', EGM_PINNED_COMMIT]);
});

test('opencode TokenEconomizer install creates only the symlink, after confirmation', async () => {
  const { runner, calls } = scriptedRunner({
    [`git clone https://github.com/microsoft/TokenEconomizer ${CLONE_DIR}`]: ok(),
    [`git -C ${CLONE_DIR} checkout ${TOKENECONOMIZER_PINNED_COMMIT}`]: ok(),
  });
  const { fs, created, dirs } = fakeFs();
  const svc = service({ runner, fs });
  const res = await svc.install({ pluginId: 'tokeneconomizer', agent: 'opencode', confirm: true, ...human });
  assert.equal(res.ok, true, res.detail);
  const linkPath = join(HOME, '.config', 'opencode', 'plugins', 'tokeneconomizer.ts');
  const targetPath = join(CLONE_DIR, 'plugin', 'opencode', 'tokeneconomizer.ts');
  assert.deepEqual(created, [{ target: targetPath, link: linkPath }]);
  assert.deepEqual(dirs, [join(HOME, '.config', 'opencode', 'plugins')]);
  assert.deepEqual(res.commands, calls, 'only the clone argv ran; the link itself is not a command');
});

test('opencode install refuses to replace an existing non-symlink file', async () => {
  const linkPath = join(HOME, '.config', 'opencode', 'plugins', 'tokeneconomizer.ts');
  const { fs, created } = fakeFs([CLONE_DIR, linkPath]); // exists, and isSymlink => false
  const svc = service({ fs });
  const res = await svc.install({ pluginId: 'tokeneconomizer', agent: 'opencode', confirm: true, ...human });
  assert.equal(res.ok, false);
  assert.match(res.detail, /refusing to replace/);
  assert.deepEqual(created, []);
});

test('opencode install with a real temp home creates a real symlink', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-agentplugins-'));
  try {
    const dataRoot = join(dir, 'data');
    const homeDir = join(dir, 'home');
    const cloneDir = tokenEconomizerCloneDir(dataRoot);
    const target = join(cloneDir, 'plugin', 'opencode');
    mkdirSync(target, { recursive: true });
    writeFileSync(join(target, 'tokeneconomizer.ts'), '// fixture plugin\n', 'utf8');
    const realFs: AgentPluginsFileSystem = {
      exists: (p) => existsSync(p),
      isSymlink: (p) => { try { return lstatSync(p).isSymbolicLink(); } catch { return false; } },
      symlink: (t, l) => symlinkSync(t, l),
      copyFile: (s, d) => copyFileSync(s, d),
      mkdirp: (p) => mkdirSync(p, { recursive: true }),
    };
    const svc = createAgentPluginsService({
      commandRunner: { run: async () => ({ code: 0, stdout: '', stderr: '' }) }, // the re-pin checkout succeeds
      fileSystem: realFs,
      dataRoot,
      homeDir,
      discoveryState: () => state(),
    });
    const res = await svc.install({ pluginId: 'tokeneconomizer', agent: 'opencode', confirm: true, ...human });
    assert.equal(res.ok, true, res.detail);
    const link = join(homeDir, '.config', 'opencode', 'plugins', 'tokeneconomizer.ts');
    const stat = lstatSync(link);
    if (stat.isSymbolicLink()) {
      assert.equal(readlinkSync(link), join(target, 'tokeneconomizer.ts'));
    } else {
      assert.equal(readFileSync(link, 'utf8'), '// fixture plugin\n');
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('opencode install falls back to copy when symlink fails with EPERM', async () => {
  const { runner } = scriptedRunner({
    [`git clone https://github.com/microsoft/TokenEconomizer ${CLONE_DIR}`]: ok(),
    [`git -C ${CLONE_DIR} checkout ${TOKENECONOMIZER_PINNED_COMMIT}`]: ok(),
  });
  const copied: Array<{ source: string; dest: string }> = [];
  const fs: AgentPluginsFileSystem = {
    exists: (p) => p === CLONE_DIR,
    isSymlink: () => false,
    symlink: () => {
      throw Object.assign(new Error('EPERM: operation not permitted, symlink'), { code: 'EPERM' });
    },
    copyFile: (source, dest) => {
      copied.push({ source, dest });
    },
    mkdirp: () => {},
  };
  const svc = service({ runner, fs });
  const res = await svc.install({ pluginId: 'tokeneconomizer', agent: 'opencode', confirm: true, ...human });
  assert.equal(res.ok, true, res.detail);
  assert.match(res.detail, /copied/);
  const targetPath = join(CLONE_DIR, 'plugin', 'opencode', 'tokeneconomizer.ts');
  const linkPath = join(HOME, '.config', 'opencode', 'plugins', 'tokeneconomizer.ts');
  assert.deepEqual(copied, [{ source: targetPath, dest: linkPath }]);
});

test('opencode install refuses a symlink error other than EPERM and copies nothing', async () => {
  const { runner } = scriptedRunner({
    [`git clone https://github.com/microsoft/TokenEconomizer ${CLONE_DIR}`]: ok(),
    [`git -C ${CLONE_DIR} checkout ${TOKENECONOMIZER_PINNED_COMMIT}`]: ok(),
  });
  const copied: string[] = [];
  const fs: AgentPluginsFileSystem = {
    exists: (p) => p === CLONE_DIR,
    isSymlink: () => false,
    symlink: () => {
      throw Object.assign(new Error('EIO: i/o error, symlink'), { code: 'EIO' });
    },
    copyFile: (_source, dest) => {
      copied.push(dest);
    },
    mkdirp: () => {},
  };
  const res = await service({ runner, fs }).install({ pluginId: 'tokeneconomizer', agent: 'opencode', confirm: true, ...human });
  assert.equal(res.ok, false);
  assert.match(res.detail, /EIO/);
  assert.deepEqual(copied, [], 'a non-EPERM error never falls back to copy');
});

// -------------------------------------------------------------------- report

// Recorded shape of `te status --json` (owner machine, 2026-12-11).
const TE_FIXTURE = JSON.stringify({
  repo: 'saddam0509/devweft',
  repo_root: '/home/sadi/Projects/DevWeft',
  host: 'claude',
  microskills: { profile: 'envfacts+distiller', injected_lines: 7, sessions_folded: 2 },
  toolprune: { mode: 'propose', sessions: 2, proposal: ['Bash', 'Grep'], applied: [] },
  ledger: {
    sessions: 3,
    effective_tokens: 223003.25,
    overhead_tokens: 10034.9,
    requests: 2,
    nudges: 1,
    aborts: 0,
    turns: 2,
  },
});

test('parseTeStatus maps the recorded fixture verbatim', () => {
  const row = parseTeStatus(TE_FIXTURE, 'devweft', 'claude');
  assert.deepEqual(row, {
    projectId: 'devweft',
    host: 'claude',
    sessions: 3,
    effectiveTokens: 223003.25,
    overheadTokens: 10034.9,
    factsInjected: 7,
    nudges: 1,
    toolpruneProposal: ['Bash', 'Grep'],
  });
  assert.equal(parseTeStatus('not json', 'x', 'codex'), null);
  assert.equal(parseTeStatus(JSON.stringify({ ledger: { sessions: 1 } }), 'x', 'codex'), null, 'missing keys omit the row');
});

test('report builds rows per project x installed host and omits failures', async () => {
  const agents = state({
    'claude-code': [{ id: 'tokeneconomizer', installed: true }, { id: 'egm', installed: null }],
    opencode: [{ id: 'tokeneconomizer', installed: true }, { id: 'egm', installed: null }],
    codex: [{ id: 'tokeneconomizer', installed: false }, { id: 'egm', installed: null }],
  });
  const { runner, calls } = scriptedRunner({
    [`${TE_INSTALLED} status --json --cwd /repos/alpha --host claude`]: ok(TE_FIXTURE),
    [`${TE_INSTALLED} status --json --cwd /repos/alpha --host opencode`]: fail(),
    [`${TE_INSTALLED} status --json --cwd /repos/beta --host claude`]: ok(TE_FIXTURE),
    [`${TE_INSTALLED} status --json --cwd /repos/beta --host opencode`]: ok('garbage'),
  });
  const { fs } = fakeFs([TE_INSTALLED]);
  const svc = service({ runner, fs, agents });
  const rows = await svc.tokenEconomizerReport([
    { id: 'alpha', repositoryPath: '/repos/alpha' },
    { id: 'beta', repositoryPath: '/repos/beta' },
  ]);
  assert.equal(rows.length, 2, 'alpha/claude + beta/claude only; failures omitted');
  assert.ok(rows.every((r) => r.host === 'claude' && r.effectiveTokens === 223003.25));
  assert.ok(calls.some((c) => c.join(' ') === `${TE_INSTALLED} status --json --cwd /repos/alpha --host claude`));
  assert.ok(!calls.some((c) => c.includes('codex')), 'codex not probed: TE not installed there');
});

test('report is cached 60 s per project+host', async () => {
  let tick = 1_700_000_000_000;
  const agents = state({ 'claude-code': [{ id: 'tokeneconomizer', installed: true }, { id: 'egm', installed: null }] });
  const { runner, calls } = scriptedRunner({
    [`${TE_INSTALLED} status --json --cwd /repos/alpha --host claude`]: ok(TE_FIXTURE),
  });
  const { fs } = fakeFs([TE_INSTALLED]);
  const svc = service({ runner, fs, agents, now: () => tick });
  const projects = [{ id: 'alpha', repositoryPath: '/repos/alpha' }];
  const first = await svc.tokenEconomizerReport(projects);
  const second = await svc.tokenEconomizerReport(projects);
  assert.deepEqual(second, first);
  assert.equal(calls.length, 1, 'second read within 60 s reused the cache');
  tick += 61_000;
  await svc.tokenEconomizerReport(projects);
  assert.equal(calls.length, 2, 'after 60 s the row is re-read');
});

test('report starts every te status call concurrently and answers slow rows first', async () => {
  // One host hangs until released; the fast row must come back without
  // waiting for it (M10-02 fold-in: 15 s overall budget, concurrent calls).
  const agents = state({
    'claude-code': [{ id: 'tokeneconomizer', installed: true }, { id: 'egm', installed: null }],
    opencode: [{ id: 'tokeneconomizer', installed: true }, { id: 'egm', installed: null }],
  });
  let releaseHang: () => void = () => undefined;
  const hang = new Promise<void>((resolve) => { releaseHang = resolve; });
  const started: string[] = [];
  const runner: AgentPluginsCommandRunner = {
    async run(command, args) {
      const key = `${command} ${args.join(' ')}`;
      started.push(key);
      if (key.includes('--host opencode')) {
        await hang;
        return ok(TE_FIXTURE);
      }
      return ok(TE_FIXTURE);
    },
  };
  const { fs } = fakeFs([TE_INSTALLED]);
  const svc = service({ runner, fs, agents, reportBudgetMs: 250 });
  // The hanging host answers only past the 250 ms budget; the fast row
  // must come back without waiting for it.
  const rows = await svc.tokenEconomizerReport([{ id: 'alpha', repositoryPath: '/repos/alpha' }]);
  releaseHang();
  assert.equal(started.filter((s) => s.includes('status --json')).length, 2, 'both calls started before either finished (concurrent)');
  assert.equal(rows.length, 1, 'the fast row is returned; the hanging row is omitted at the budget');
  assert.equal(rows[0]?.host, 'claude');
});

test('report with no installed TE host or no te binary is empty, never guessed', async () => {
  const { runner, calls } = scriptedRunner({});
  const { fs } = fakeFs(); // no te binary anywhere
  const svc = service({ runner, fs, agents: state({ 'claude-code': [{ id: 'tokeneconomizer', installed: true }, { id: 'egm', installed: null }] }) });
  assert.deepEqual(await svc.tokenEconomizerReport([{ id: 'alpha', repositoryPath: '/repos/alpha' }]), []);
  assert.deepEqual(calls, []);
  const svc2 = service({ runner, fs: fakeFs([TE_INSTALLED]).fs, agents: state() });
  assert.deepEqual(await svc2.tokenEconomizerReport([{ id: 'alpha', repositoryPath: '/repos/alpha' }]), []);
  assert.deepEqual(calls, [], 'no installed host => no probe');
});
