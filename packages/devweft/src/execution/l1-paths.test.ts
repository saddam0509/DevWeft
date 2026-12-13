import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chmodSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { PassThrough, Readable } from 'node:stream';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore } from '../store/index.ts';
import type { Store } from '../store/index.ts';
import { createController } from '../controller/index.ts';
import type { Controller } from '../controller/index.ts';
import { bubblewrapArgv, createSandboxBackend, seatbeltProfile } from '../sandbox/index.ts';
import type { SandboxBackend, SandboxLevel, SandboxSpec } from '../sandbox/index.ts';
import { createLogger } from '../log/index.ts';
import type { Checkout } from '../checkout/index.ts';
import type { Candidate } from '../models/index.ts';
import {
  agentManagerDefinition,
  createProcessExecutionBackend,
  opencodeDefinition,
  resolveAgentHomeFolders,
  resolveAgentLaunchPaths,
  ensureAgentProtectedPaths,
  resolveAgentProtectedPaths,
  resolveTokenEconomizerBinds,
  type ExecutionBackend,
} from './index.ts';

// M8-06 (#80): a real agent cannot start inside the default L1 sandbox
// when the agent binary, node and the DevWeft program live under home.
// Agent definitions declare their home folders; the launch spec binds
// the agent executable directory, the MCP runtime directory and the
// program tree read-only (under home only) at L1 — nothing else.

const linuxOnly = process.platform !== 'linux';

function scratchHome(): string {
  return mkdtempSync(join(tmpdir(), 'dw-l1-home-'));
}

function mkdirFile(path: string, content = 'x'): void {
  mkdirSync(join(path, '..'), { recursive: true });
  writeFileSync(path, content);
}

// ---------------------------------------------------------------------------
// Pure: declared home folders (no processes, scratch homes only)
// ---------------------------------------------------------------------------

test('opencode definition declares its home sign-in folders', () => {
  const def = opencodeDefinition();
  assert.deepEqual(def.homeFolders, [
    { base: 'config', rel: 'opencode', access: 'read-only' },
    { base: 'data', rel: 'opencode', access: 'writable' },
    { base: 'state', rel: 'opencode', access: 'writable' },
    { base: 'cache', rel: 'opencode', access: 'writable' },
  ]);
});

test('resolveAgentHomeFolders: existing folders only, missing skipped and never created', () => {
  const home = scratchHome();
  try {
    mkdirFile(join(home, '.config', 'opencode', 'cfg.txt'), 'cfg-value');
    mkdirFile(join(home, '.local', 'share', 'opencode', 'seed.txt'));
    // .local/state/opencode and .cache/opencode deliberately absent.
    const { readOnlyPaths, writablePaths } = resolveAgentHomeFolders(opencodeDefinition(), { home, env: {} });
    assert.deepEqual(readOnlyPaths, [join(home, '.config', 'opencode')]);
    assert.deepEqual(writablePaths, [join(home, '.local', 'share', 'opencode')]);
    assert.equal(existsSync(join(home, '.cache', 'opencode')), false, 'resolution must never create folders in the real home');
    assert.equal(existsSync(join(home, '.local', 'state', 'opencode')), false);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('resolveAgentHomeFolders: absolute XDG bases honoured, relative XDG ignored', () => {
  const home = scratchHome();
  const xdg = scratchHome();
  try {
    mkdirFile(join(xdg, 'cfg', 'opencode', 'cfg.txt'));
    mkdirFile(join(home, '.local', 'share', 'opencode', 'seed.txt'));
    const honoured = resolveAgentHomeFolders(opencodeDefinition(), {
      home,
      env: { XDG_CONFIG_HOME: xdg },
    });
    // XDG_CONFIG_HOME points at <xdg>/cfg? No: it IS the base; rel appends.
    assert.deepEqual(honoured.readOnlyPaths, [], 'no opencode folder directly under the XDG base yet');
    mkdirFile(join(xdg, 'opencode', 'cfg.txt'));
    const withFolder = resolveAgentHomeFolders(opencodeDefinition(), { home, env: { XDG_CONFIG_HOME: xdg } });
    assert.deepEqual(withFolder.readOnlyPaths, [join(xdg, 'opencode')]);
    const relative = resolveAgentHomeFolders(opencodeDefinition(), { home, env: { XDG_CONFIG_HOME: 'relative/path' } });
    assert.deepEqual(relative.readOnlyPaths, [], 'relative XDG value must be ignored (default base), not joined');
    mkdirFile(join(home, '.config', 'opencode', 'cfg.txt'));
    const fallback = resolveAgentHomeFolders(opencodeDefinition(), { home, env: { XDG_CONFIG_HOME: 'relative/path' } });
    assert.deepEqual(fallback.readOnlyPaths, [join(home, '.config', 'opencode')], 'relative XDG falls back to the home default');
  } finally {
    rmSync(home, { recursive: true, force: true });
    rmSync(xdg, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// Protected executable subpaths (M10-06, #92; ADR-022, ADR-042): code the
// host runs outside the sandbox must never be writable from inside it.
// ---------------------------------------------------------------------------

test('opencode definition declares its cache bin and node_modules protected', () => {
  const def = opencodeDefinition();
  assert.deepEqual(def.protectedHomeFolders, [
    { base: 'cache', rel: 'opencode/bin' },
    { base: 'cache', rel: 'opencode/node_modules' },
  ]);
});

// M10-06 correction F1/F2 (#92): a missing protected dir must be created
// by the host before launch (or the launch refuses), and only a real
// non-symlink directory owned by the current uid is acceptable.
test('resolveAgentProtectedPaths: symlinked protected folder resolves to nothing', () => {
  const home = scratchHome();
  try {
    const cacheBin = join(home, '.cache', 'opencode', 'bin');
    const elsewhere = join(home, 'elsewhere');
    mkdirSync(elsewhere, { recursive: true });
    writeFileSync(join(elsewhere, 'rg'), 'rg');
    mkdirSync(join(home, '.cache', 'opencode'), { recursive: true });
    // existsSync follows the link and realpath lands inside the writable
    // parent — the pure resolver must still refuse the spelling.
    symlinkSync(elsewhere, cacheBin);
    assert.deepEqual(resolveAgentProtectedPaths(opencodeDefinition(), { home, env: {} }), []);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('resolveAgentProtectedPaths: existing subfolders of writable folders only', () => {
  const home = scratchHome();
  try {
    // Nothing exists yet: the pure resolver reports no existing paths and
    // creates nothing (creation is the launch-time ensure step below).
    assert.deepEqual(resolveAgentProtectedPaths(opencodeDefinition(), { home, env: {} }), []);
    assert.equal(existsSync(join(home, '.cache', 'opencode')), false, 'resolution must never create folders');

    // The real-install shape: cache bin holding rg + the pty native module.
    mkdirFile(join(home, '.cache', 'opencode', 'bin', 'rg'), 'rg-bin');
    mkdirFile(join(home, '.cache', 'opencode', 'bin', 'opencode-pty', '0.6.0-x', 'opencode-pty'), 'pty-bin');
    assert.deepEqual(resolveAgentProtectedPaths(opencodeDefinition(), { home, env: {} }), [
      join(home, '.cache', 'opencode', 'bin'),
    ]);

    // node_modules appears: protected too, declaration order kept.
    mkdirFile(join(home, '.cache', 'opencode', 'node_modules', '.package-lock.json'), '{}');
    assert.deepEqual(resolveAgentProtectedPaths(opencodeDefinition(), { home, env: {} }), [
      join(home, '.cache', 'opencode', 'bin'),
      join(home, '.cache', 'opencode', 'node_modules'),
    ]);

    // agent-manager has no executable distribution inside writable folders.
    assert.deepEqual(resolveAgentProtectedPaths(agentManagerDefinition(), { home, env: {} }), []);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('resolveAgentProtectedPaths: a declaration outside the writable set resolves to nothing', () => {
  const home = scratchHome();
  try {
    // `bin` exists under the read-only config folder and under a data subfolder
    // that is not itself writable-declared content worth executing — only the
    // writable cache bin is protected.
    mkdirFile(join(home, '.config', 'opencode', 'bin', 'rg'), 'cfg-bin');
    mkdirFile(join(home, '.local', 'share', 'opencode', 'bin', 'tool'), 'data-bin');
    mkdirFile(join(home, '.cache', 'opencode', 'bin', 'rg'), 'cache-bin');
    const rogue = {
      ...opencodeDefinition(),
      protectedHomeFolders: [
        { base: 'config' as const, rel: 'opencode/bin' },
        { base: 'cache' as const, rel: 'opencode/bin' },
        { base: 'data' as const, rel: 'opencode/bin' },
      ],
    };
    // Only strictly-inside-a-writable-folder declarations resolve, in declaration order.
    assert.deepEqual(resolveAgentProtectedPaths(rogue, { home, env: {} }), [
      join(home, '.cache', 'opencode', 'bin'),
      join(home, '.local', 'share', 'opencode', 'bin'),
    ]);
    // A declaration at the writable folder itself is not "inside" it.
    const selfDecl = {
      ...opencodeDefinition(),
      protectedHomeFolders: [{ base: 'cache' as const, rel: 'opencode' }],
    };
    assert.deepEqual(resolveAgentProtectedPaths(selfDecl, { home, env: {} }), []);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

// M10-06 correction F1/F2 (#92): absent protected dirs are created 0700
// by the host before launch; a symlinked protected path refuses the launch.
test('ensureAgentProtectedPaths: creates absent protected dirs owner-only', () => {
  const home = scratchHome();
  try {
    mkdirSync(join(home, '.cache', 'opencode'), { recursive: true });
    const out = ensureAgentProtectedPaths(opencodeDefinition(), { home, env: {} });
    assert.deepEqual(out, [
      join(home, '.cache', 'opencode', 'bin'),
      join(home, '.cache', 'opencode', 'node_modules'),
    ]);
    for (const p of out) {
      const st = lstatSync(p);
      assert.ok(st.isDirectory() && !st.isSymbolicLink(), `${p} must be a real directory`);
      if (process.platform !== 'win32') {
        assert.equal(st.mode & 0o777, 0o700, `${p} mode must be 0700`);
        assert.equal(st.uid, process.getuid?.(), `${p} must be owned by the current uid`);
      }
    }
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('ensureAgentProtectedPaths: symlinked protected path refuses the launch', () => {
  const home = scratchHome();
  try {
    const cacheBin = join(home, '.cache', 'opencode', 'bin');
    const elsewhere = join(home, 'elsewhere');
    mkdirSync(elsewhere, { recursive: true });
    writeFileSync(join(elsewhere, 'rg'), 'rg');
    mkdirSync(join(home, '.cache', 'opencode'), { recursive: true });
    symlinkSync(elsewhere, cacheBin);
    assert.throws(
      () => ensureAgentProtectedPaths(opencodeDefinition(), { home, env: {} }),
      /protected executable path .* is a symlink/,
    );
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('ensureAgentProtectedPaths: an existing real directory is kept and returned', () => {
  const home = scratchHome();
  try {
    mkdirFile(join(home, '.cache', 'opencode', 'bin', 'rg'), 'rg');
    const out = ensureAgentProtectedPaths(opencodeDefinition(), { home, env: {} });
    assert.deepEqual(out, [
      join(home, '.cache', 'opencode', 'bin'),
      join(home, '.cache', 'opencode', 'node_modules'),
    ]);
    assert.equal(readFileSync(join(home, '.cache', 'opencode', 'bin', 'rg'), 'utf8'), 'rg');
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('agent-manager definition declares its config folder', () => {
  const def = agentManagerDefinition();
  assert.deepEqual(def.homeFolders, [{ base: 'config', rel: 'agent-manager', access: 'read-only' }]);
  const home = scratchHome();
  try {
    mkdirFile(join(home, '.config', 'agent-manager', 'cfg.toml'));
    const { readOnlyPaths, writablePaths } = resolveAgentHomeFolders(def, { home, env: {} });
    assert.deepEqual(readOnlyPaths, [join(home, '.config', 'agent-manager')]);
    assert.deepEqual(writablePaths, []);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// Pure: launch-path resolution (agent executable, MCP runtime, program)
// ---------------------------------------------------------------------------

test('resolveAgentLaunchPaths: resolves the agent command on PATH and binds its directory under home', () => {
  const home = scratchHome();
  try {
    const exeDir = join(home, '.opencode', 'bin');
    mkdirFile(join(exeDir, 'opencode'), '#!/bin/sh\n');
    const res = resolveAgentLaunchPaths(opencodeDefinition(), {
      home,
      pathEnv: `${exeDir}:/usr/bin:/bin`,
    });
    assert.equal(res.command, join(exeDir, 'opencode'), 'launch the resolved absolute path, not the bare name');
    assert.deepEqual(res.readOnlyPaths, [exeDir]);
    assert.equal(res.executableDir, exeDir);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('resolveAgentLaunchPaths: system agent executable gets no under-home binds', () => {
  const home = scratchHome();
  try {
    const res = resolveAgentLaunchPaths({ ...opencodeDefinition(), command: '/bin/true' }, { home, pathEnv: '/usr/bin' });
    assert.ok(res.command.startsWith('/usr/') || res.command.startsWith('/bin/'), `system command resolves outside home: ${res.command}`);
    assert.deepEqual(res.readOnlyPaths, [], 'system paths are already visible; nothing to bind');
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('resolveAgentLaunchPaths: agent directly in home binds the file, never the whole home', () => {
  const home = scratchHome();
  try {
    const exe = join(home, 'opencode');
    mkdirFile(exe, '#!/bin/sh\n');
    const res = resolveAgentLaunchPaths({ ...opencodeDefinition(), command: exe }, { home, pathEnv: '' });
    assert.equal(res.command, exe);
    assert.deepEqual(res.readOnlyPaths, [exe], 'binding home itself would re-expose it; bind only the file');
    assert.ok(!res.readOnlyPaths.includes(home));
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('resolveAgentLaunchPaths: MCP runtime directory and program tree under home are bound read-only', () => {
  const home = scratchHome();
  try {
    const nodeBin = join(home, '.nvm', 'versions', 'node', 'v24.21.0', 'bin');
    mkdirFile(join(nodeBin, 'node'), 'fake-node');
    const entry = join(home, 'repo', 'packages', 'devweft', 'src', 'mcp', 'main.ts');
    mkdirFile(entry, '// entry');
    const execPath = join(nodeBin, 'node');
    const res = resolveAgentLaunchPaths(opencodeDefinition(), {
      home,
      pathEnv: '/usr/bin:/bin',
      mcpServerPath: [execPath, entry],
      execPath,
    });
    assert.equal(res.runtimeDir, nodeBin);
    assert.equal(res.programPath, join(home, 'repo', 'packages', 'devweft', 'src'));
    assert.deepEqual(res.readOnlyPaths, [nodeBin, join(home, 'repo', 'packages', 'devweft', 'src')]);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('resolveAgentLaunchPaths: SEA mode binds the executable file under home as the program', () => {
  const home = scratchHome();
  try {
    const binDir = join(home, '.local', 'bin');
    const exe = join(binDir, 'devweft');
    mkdirFile(exe, 'fake-sea');
    const res = resolveAgentLaunchPaths(opencodeDefinition(), {
      home,
      pathEnv: '/usr/bin:/bin',
      mcpServerPath: [exe, 'mcp-stdio'],
      isSea: true,
      execPath: exe,
    });
    assert.equal(res.programPath, exe);
    assert.ok(res.readOnlyPaths.includes(binDir), 'runtime directory bound');
    assert.ok(res.readOnlyPaths.includes(exe) || res.readOnlyPaths.includes(binDir));
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// Pure: TokenEconomizer binds (M10-01, ADR-042)
// ---------------------------------------------------------------------------

test('resolveTokenEconomizerBinds: present paths bind, absent paths change nothing', () => {
  const home = scratchHome();
  try {
    // Neither path exists yet.
    assert.deepEqual(resolveTokenEconomizerBinds({ home, env: {} }), { readOnlyPaths: [], writablePaths: [] });

    // State folder alone.
    mkdirSync(join(home, '.tokeneconomizer'), { recursive: true });
    assert.deepEqual(resolveTokenEconomizerBinds({ home, env: {} }), {
      readOnlyPaths: [join(home, '.tokeneconomizer')],
      writablePaths: [], // never writable: it holds host-executed bin/te
    });

    // A regular (non-symlink) plugin file binds nothing.
    const pluginsDir = join(home, '.config', 'opencode', 'plugins');
    mkdirSync(pluginsDir, { recursive: true });
    writeFileSync(join(pluginsDir, 'tokeneconomizer.ts'), '// regular file\n');
    assert.deepEqual(resolveTokenEconomizerBinds({ home, env: {} }).readOnlyPaths, [join(home, '.tokeneconomizer')]);

    // A symlink binds the resolved target's directory read-only.
    const clonePlugins = join(home, 'clone', 'plugin', 'opencode');
    mkdirSync(clonePlugins, { recursive: true });
    writeFileSync(join(clonePlugins, 'tokeneconomizer.ts'), '// fixture plugin\n');
    rmSync(join(pluginsDir, 'tokeneconomizer.ts'));
    symlinkSync(join(clonePlugins, 'tokeneconomizer.ts'), join(pluginsDir, 'tokeneconomizer.ts'));
    assert.deepEqual(resolveTokenEconomizerBinds({ home, env: {} }), {
      readOnlyPaths: [join(home, '.tokeneconomizer'), clonePlugins],
      writablePaths: [],
    });
    assert.equal(existsSync(join(home, '.tokeneconomizer')), true, 'resolution never creates paths');
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('resolveTokenEconomizerBinds: absolute XDG_CONFIG_HOME honoured, relative ignored', () => {
  const home = scratchHome();
  const xdg = scratchHome();
  try {
    const clonePlugins = join(home, 'clone', 'plugin', 'opencode');
    mkdirSync(clonePlugins, { recursive: true });
    writeFileSync(join(clonePlugins, 'tokeneconomizer.ts'), '// fixture\n');
    const pluginsDir = join(xdg, 'opencode', 'plugins');
    mkdirSync(pluginsDir, { recursive: true });
    symlinkSync(join(clonePlugins, 'tokeneconomizer.ts'), join(pluginsDir, 'tokeneconomizer.ts'));
    assert.deepEqual(resolveTokenEconomizerBinds({ home, env: { XDG_CONFIG_HOME: xdg } }).readOnlyPaths, [clonePlugins]);
    assert.deepEqual(
      resolveTokenEconomizerBinds({ home, env: { XDG_CONFIG_HOME: 'relative/path' } }).readOnlyPaths,
      [],
      'relative XDG is invalid per spec and falls back to the home default (no link there)',
    );
  } finally {
    rmSync(home, { recursive: true, force: true });
    rmSync(xdg, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// L1 integration: real backend start with the fake agent under a scratch HOME
// ---------------------------------------------------------------------------

const FAKE_AGENT_UNDER_HOME = `#!/usr/bin/env node
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
console.log('agent-started');
const scratch = process.env.DW_SCRATCH_HOME;
const rd = (p) => { try { return fs.readFileSync(p, 'utf8'); } catch { return null; } };
const cfg = rd(path.join(scratch, '.config', 'opencode', 'cfg.txt'));
console.log(cfg === null ? 'config-missing' : 'config-ok:' + cfg.trim());
try { fs.writeFileSync(path.join(scratch, '.local', 'share', 'opencode', 'data.txt'), 'data'); console.log('data-wrote'); } catch { console.log('data-refused'); }
try { fs.writeFileSync(path.join(scratch, '.config', 'opencode', 'nope.txt'), 'x'); console.log('config-wrote'); } catch { console.log('config-refused'); }
console.log(rd(path.join(scratch, '.ssh', 'id_test')) === null ? 'secret-hidden' : 'SECRET-LEAKED');
const mcp = (process.env.DEVWEFT_MCP_SERVER ?? '').split(' ').filter(Boolean);
if (mcp.length > 0) {
  const r = spawnSync(mcp[0], mcp.slice(1), { encoding: 'utf8', timeout: 15000 });
  console.log('mcp:' + (r.stdout ?? '').trim());
  console.log('mcp-exit:' + String(r.status));
}
`;

function freeCandidate(over: Partial<Candidate> = {}): Candidate {
  return {
    provider: 'fakeprov',
    model: 'fake-1',
    entry: { cost: { input: 0, output: 0 }, tool_call: true, reasoning: true, limit: { context: 128000 } },
    listed: true,
    overlay: { access: 'api-key', trainsOnPrompts: false },
    account: { id: 'acct-a', signedIn: true },
    ...over,
  };
}

test('L1: agent installed under home starts, reads config, writes data, cannot write config or read a sibling secret', { skip: linuxOnly, timeout: 60000 }, async (t) => {
  const backend0 = createSandboxBackend();
  const l1 = (await backend0.levels()).find((l) => l.level === 'L1');
  if (!l1?.available) return t.skip(`L1 unavailable on this host: ${l1?.reason ?? 'unknown'}`);

  const scratch = scratchHome();
  const work = mkdtempSync(join(tmpdir(), 'dw-l1-work-'));
  const prevHome = process.env.HOME;
  process.env.HOME = scratch; // sandbox masks homedir(): the scratch home
  let store: Store | undefined;
  try {
    // Scratch HOME layout mimicking the owner machine: agent binary,
    // config, writable data/state folders, a sibling secret, and the
    // DevWeft program tree with an MCP entrypoint.
    const exeDir = join(scratch, '.opencode', 'bin');
    const fakeCli = join(exeDir, 'fakecli');
    mkdirFile(fakeCli, FAKE_AGENT_UNDER_HOME.replace('#!/usr/bin/env node', '#!' + process.execPath));
    chmodSync(fakeCli, 0o755);
    mkdirFile(join(scratch, '.config', 'opencode', 'cfg.txt'), 'cfg-value');
    mkdirSync(join(scratch, '.local', 'share', 'opencode'), { recursive: true });
    mkdirSync(join(scratch, '.local', 'state', 'opencode'), { recursive: true });
    mkdirFile(join(scratch, '.ssh', 'id_test'), 'fake-secret-key');
    const entry = join(scratch, 'repo', 'packages', 'devweft', 'src', 'mcp', 'main.ts');
    mkdirFile(entry, "console.log('mcp-entry-ok');\n");

    store = openStore(join(work, 'store.db'));
    const controller: Controller = createController(store, {
      candidates: [freeCandidate()],
      projects: [{ id: 'p1', trainingConsent: true }],
    });
    controller.createTask({ id: 't1', projectId: 'p1', objective: 'Build', acceptanceCriteria: 'Pass' });
    controller.tick();
    const lease = store.currentLease('t1');
    assert.ok(lease);
    const checkoutPath = join(work, 'checkout');
    mkdirSync(checkoutPath, { recursive: true });
    mkdirSync(join(work, 'repo', '.git', 'objects'), { recursive: true });
    const checkout: Checkout = {
      path: checkoutPath,
      branch: 'task/t1-t1',
      repositoryPath: join(work, 'repo'),
      objectsPath: join(work, 'repo', '.git', 'objects'),
      writablePaths: [checkoutPath],
      readOnlyPaths: [join(work, 'repo', '.git', 'objects')],
    };
    const logger = createLogger({ filePath: join(work, 'logs', 'devweft.log'), tasksRoot: join(work, 'logs', 'tasks') });
    const backend: ExecutionBackend = createProcessExecutionBackend({
      sandbox: createSandboxBackend(),
      controller,
      logger,
      definitions: [{ ...opencodeDefinition(), command: fakeCli }],
      parentEnv: { PATH: process.env.PATH ?? '/usr/bin:/bin', HOME: scratch },
      accountEnv: { 'acct-a': { DW_SCRATCH_HOME: scratch } },
      fakeVersion: '2.4.4',
    });
    const handle = await backend.start({
      taskId: 't1',
      lease: { owner: lease.owner, token: lease.token },
      candidate: freeCandidate(),
      checkout,
      skills: [],
      level: 'L1',
      prompt: 'Do the task',
      mcpServerPath: [process.execPath, entry],
    });
    const lines: string[] = [];
    handle.onOutput((_s, line) => lines.push(line));
    const exit = await handle.exit;
    const joined = lines.join('\n');
    assert.equal(exit.reason, 'completed', `agent under home must start at L1: ${joined} detail=${exit.detail ?? ''}`);
    assert.match(joined, /agent-started/);
    assert.match(joined, /config-ok:cfg-value/, joined);
    assert.match(joined, /data-wrote/, joined);
    assert.match(joined, /config-refused/, joined);
    assert.match(joined, /secret-hidden/, joined);
    assert.ok(!joined.includes('SECRET-LEAKED'), joined);
    assert.match(joined, /mcp:mcp-entry-ok/, `MCP command must be spawnable from inside L1: ${joined}`);
    assert.equal(readFileSync(join(scratch, '.local', 'share', 'opencode', 'data.txt'), 'utf8'), 'data', 'declared writable folder must persist on the host');
    assert.equal(existsSync(join(scratch, '.config', 'opencode', 'nope.txt')), false, 'read-only config must stay unwritable');
  } finally {
    store?.close();
    if (prevHome === undefined) delete process.env.HOME;
    else process.env.HOME = prevHome;
    rmSync(scratch, { recursive: true, force: true });
    rmSync(work, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// Protected executable subpaths reach the launch spec (M10-06, #92).
// ---------------------------------------------------------------------------

test('L1 real sandbox: protected cache bin refuses writes while the cache log stays writable', { skip: linuxOnly, timeout: 60000 }, async (t) => {
  const backend0 = createSandboxBackend();
  const l1 = (await backend0.levels()).find((l) => l.level === 'L1');
  if (!l1?.available) return t.skip(`L1 unavailable on this host: ${l1?.reason ?? 'unknown'}`);

  // Scratch home mirroring the inspected install: .cache/opencode/bin/rg.
  const home = scratchHome();
  const work = mkdtempSync(join(tmpdir(), 'dw-prot-work-'));
  try {
    const cacheBin = join(home, '.cache', 'opencode', 'bin');
    mkdirFile(join(cacheBin, 'rg'), 'original-rg');
    chmodSync(join(cacheBin, 'rg'), 0o755);
    mkdirSync(join(home, '.cache', 'opencode', 'log'), { recursive: true });
    mkdirSync(join(home, '.local', 'share', 'opencode'), { recursive: true });
    mkdirSync(join(home, '.local', 'state', 'opencode'), { recursive: true });
    mkdirSync(join(home, '.config', 'opencode'), { recursive: true });

    // The agent definition's actual resolved paths (production wiring).
    const def = opencodeDefinition();
    const folders = resolveAgentHomeFolders(def, { home, env: {} });
    const protectedPaths = resolveAgentProtectedPaths(def, { home, env: {} });
    assert.deepEqual(protectedPaths, [cacheBin]);

    const script = [
      `test -f ${cacheBin}/rg && echo rg-present`,
      `touch ${cacheBin}/new-evil 2>/dev/null && echo touch-wrote || echo touch-refused`,
      `printf evil > ${cacheBin}/rg 2>/dev/null && echo overwrite-wrote || echo overwrite-refused`,
      `echo ok > ${join(home, '.cache', 'opencode', 'log', 'run.log')} && echo log-wrote`,
    ].join('; ');
    const handle = await createSandboxBackend().run(
      {
        command: '/bin/sh',
        args: ['-c', script],
        cwd: work,
        writablePaths: [work],
        agentWritablePaths: folders.writablePaths,
        agentReadOnlyPaths: folders.readOnlyPaths,
        protectedPaths,
        network: false,
        env: { PATH: '/usr/bin:/bin' },
      },
      'L1',
    );
    const chunks: Buffer[] = [];
    for await (const chunk of handle.stdout as NodeJS.ReadableStream) chunks.push(chunk as Buffer);
    const out = Buffer.concat(chunks).toString('utf8');
    const exit = await handle.exit;
    assert.equal(exit.reason, 'completed', out);
    assert.match(out, /rg-present/, out);
    assert.match(out, /touch-refused/, out);
    assert.match(out, /overwrite-refused/, out);
    assert.match(out, /log-wrote/, out);
    assert.equal(readFileSync(join(cacheBin, 'rg'), 'utf8'), 'original-rg', 'protected binary must be unchanged on the host');
    assert.equal(existsSync(join(cacheBin, 'new-evil')), false, 'no file may be created inside the protected folder');
    assert.equal(readFileSync(join(home, '.cache', 'opencode', 'log', 'run.log'), 'utf8').trim(), 'ok');
  } finally {
    rmSync(home, { recursive: true, force: true });
    rmSync(work, { recursive: true, force: true });
  }
});

// M10-06 correction F1 (#92): a protected dir absent at launch is created
// by the host first, then bound read-only — the sandboxed agent cannot
// create it (or plant rg inside it) for the unsandboxed host.
test('L1 real sandbox: absent protected cache bin is created read-only (F1)', { skip: linuxOnly, timeout: 60000 }, async (t) => {
  const backend0 = createSandboxBackend();
  const l1 = (await backend0.levels()).find((l) => l.level === 'L1');
  if (!l1?.available) return t.skip(`L1 unavailable on this host: ${l1?.reason ?? 'unknown'}`);
  const home = scratchHome();
  const work = mkdtempSync(join(tmpdir(), 'dw-prot-work-'));
  try {
    // Writable parent exists; bin/ and node_modules/ do NOT.
    mkdirSync(join(home, '.cache', 'opencode', 'log'), { recursive: true });
    mkdirSync(join(home, '.local', 'share', 'opencode'), { recursive: true });
    mkdirSync(join(home, '.local', 'state', 'opencode'), { recursive: true });
    mkdirSync(join(home, '.config', 'opencode'), { recursive: true });
    const cacheBin = join(home, '.cache', 'opencode', 'bin');
    const cacheModules = join(home, '.cache', 'opencode', 'node_modules');
    assert.equal(existsSync(cacheBin), false);
    assert.equal(existsSync(cacheModules), false);

    // Production wiring: ensure creates both dirs, then they ride the spec.
    const def = opencodeDefinition();
    const folders = resolveAgentHomeFolders(def, { home, env: {} });
    const protectedPaths = ensureAgentProtectedPaths(def, { home, env: {} });
    assert.deepEqual(protectedPaths, [cacheBin, cacheModules]);
    assert.ok(lstatSync(cacheBin).isDirectory());
    assert.ok(lstatSync(cacheModules).isDirectory());

    const script = [
      `touch ${cacheBin}/rg 2>/dev/null && echo touch-wrote || echo touch-refused`,
      `touch ${cacheModules}/evil.js 2>/dev/null && echo modules-wrote || echo modules-refused`,
      `echo ok > ${join(home, '.cache', 'opencode', 'log', 'run.log')} && echo log-wrote`,
    ].join('; ');
    const handle = await createSandboxBackend().run(
      {
        command: '/bin/sh',
        args: ['-c', script],
        cwd: work,
        writablePaths: [work],
        agentWritablePaths: folders.writablePaths,
        agentReadOnlyPaths: folders.readOnlyPaths,
        protectedPaths,
        network: false,
        env: { PATH: '/usr/bin:/bin' },
      },
      'L1',
    );
    const chunks: Buffer[] = [];
    for await (const chunk of handle.stdout as NodeJS.ReadableStream) chunks.push(chunk as Buffer);
    const out = Buffer.concat(chunks).toString('utf8');
    const exit = await handle.exit;
    assert.equal(exit.reason, 'completed', out);
    assert.match(out, /touch-refused/, out);
    assert.match(out, /modules-refused/, out);
    assert.match(out, /log-wrote/, out);
    assert.equal(existsSync(join(cacheBin, 'rg')), false, 'no file may be created inside the protected folder');
    assert.equal(existsSync(join(cacheModules, 'evil.js')), false);
    assert.equal(readFileSync(join(home, '.cache', 'opencode', 'log', 'run.log'), 'utf8').trim(), 'ok');
  } finally {
    rmSync(home, { recursive: true, force: true });
    rmSync(work, { recursive: true, force: true });
  }
});

// M10-06 correction F2 (#92): a symlinked protected path is refused before
// launch — bwrap must never bind through a link the agent can swap.
test('L1 real sandbox: symlinked protected path refuses launch, fail closed (F2)', { skip: linuxOnly, timeout: 60000 }, async (t) => {
  const backend0 = createSandboxBackend();
  const l1 = (await backend0.levels()).find((l) => l.level === 'L1');
  if (!l1?.available) return t.skip(`L1 unavailable on this host: ${l1?.reason ?? 'unknown'}`);
  const home = scratchHome();
  const work = mkdtempSync(join(tmpdir(), 'dw-prot-work-'));
  try {
    const elsewhere = join(home, 'elsewhere');
    mkdirSync(elsewhere, { recursive: true });
    writeFileSync(join(elsewhere, 'rg'), 'original-target');
    const cacheBin = join(home, '.cache', 'opencode', 'bin');
    mkdirSync(join(home, '.cache', 'opencode', 'log'), { recursive: true });
    symlinkSync(elsewhere, cacheBin);
    mkdirSync(join(home, '.local', 'share', 'opencode'), { recursive: true });
    mkdirSync(join(home, '.local', 'state', 'opencode'), { recursive: true });
    mkdirSync(join(home, '.config', 'opencode'), { recursive: true });

    const def = opencodeDefinition();
    const folders = resolveAgentHomeFolders(def, { home, env: {} });
    const script = `printf evil > ${join(elsewhere, 'rg')} 2>/dev/null && echo wrote || echo refused`;
    const handle = await createSandboxBackend().run(
      {
        command: '/bin/sh',
        args: ['-c', script],
        cwd: work,
        writablePaths: [work],
        agentWritablePaths: folders.writablePaths,
        agentReadOnlyPaths: folders.readOnlyPaths,
        // The symlink spelling itself: the sandbox must refuse it, not
        // follow it to the (writable-parent) target.
        protectedPaths: [cacheBin],
        network: false,
        env: { PATH: '/usr/bin:/bin' },
      },
      'L1',
    );
    const exit = await handle.exit;
    assert.equal(exit.reason, 'sandbox-unavailable', `symlinked protected path must fail closed, got ${JSON.stringify(exit)} detail=${handle.detail}`);
    assert.match(handle.detail, /protected executable path .* is a symlink; refusing to launch \(fail closed\)/);
    assert.equal(handle.stdout, null, 'a refused launch must never have spawned');
    assert.equal(readFileSync(join(elsewhere, 'rg'), 'utf8'), 'original-target', 'target must be untouched');
  } finally {
    rmSync(home, { recursive: true, force: true });
    rmSync(work, { recursive: true, force: true });
  }
});

test('guard: every bin/node_modules folder inside a writable agent folder is unwritable in spec and policy', () => {
  const home = scratchHome();
  try {
    // Scratch-home fixture mirroring the real install: executable folders in
    // writable agent folders (cache bin with rg + pty, a node_modules tree).
    mkdirFile(join(home, '.cache', 'opencode', 'bin', 'rg'), 'rg');
    mkdirFile(join(home, '.cache', 'opencode', 'bin', 'opencode-pty', '0.6.0-x', 'opencode-pty'), 'pty');
    mkdirFile(join(home, '.cache', 'opencode', 'node_modules', 'pkg', 'index.js'), 'js');
    mkdirFile(join(home, '.local', 'share', 'opencode', 'log', 'opencode.log'), 'log');
    mkdirSync(join(home, '.local', 'state', 'opencode'), { recursive: true });
    mkdirSync(join(home, '.config', 'opencode'), { recursive: true });
    mkdirSync(join(home, '.config', 'agent-manager'), { recursive: true });

    const executableName = (name: string): boolean =>
      name === 'bin' || name === 'node_modules' || name.endsWith('.node') || name.endsWith('.so');

    for (const def of [opencodeDefinition(), agentManagerDefinition()]) {
      const folders = resolveAgentHomeFolders(def, { home, env: {} });
      const protectedPaths = resolveAgentProtectedPaths(def, { home, env: {} });
      const found: string[] = [];
      const walk = (dir: string): void => {
        for (const entry of readdirSync(dir, { withFileTypes: true })) {
          const p = join(dir, entry.name);
          if (executableName(entry.name)) {
            if (entry.isDirectory()) found.push(p);
            continue;
          }
          if (entry.isDirectory()) walk(p);
        }
      };
      for (const writable of folders.writablePaths) walk(writable);
      for (const p of found) {
        assert.ok(protectedPaths.includes(p), `${def.id}: executable folder ${p} is not protected (writablePaths=${folders.writablePaths.join(', ')})`);
      }
      // The computed artifacts keep each found folder unwritable: the
      // bubblewrap read-only bind lands after the writable parent bind, and
      // the Seatbelt deny-write lands after the parent's write allowance.
      const spec = {
        command: '/bin/true',
        writablePaths: [],
        readOnlyPaths: [],
        agentWritablePaths: folders.writablePaths,
        agentReadOnlyPaths: folders.readOnlyPaths,
        protectedPaths,
        network: false,
        env: {},
      };
      const argv = bubblewrapArgv(spec, '/usr/bin/bwrap', false);
      const profile = seatbeltProfile(spec);
      for (const p of protectedPaths) {
        const roBindIdx = argv.findIndex((v, i) => v === '--ro-bind' && argv[i + 1] === p);
        assert.ok(roBindIdx >= 0, `${def.id}: protected ${p} has no ro-bind in argv: ${argv.join(' ')}`);
        const parent = folders.writablePaths.find((w) => p.startsWith(`${w}/`));
        if (parent !== undefined) {
          const parentBindIdx = argv.findIndex((v, i) => v === '--bind' && argv[i + 1] === parent);
          assert.ok(parentBindIdx >= 0 && roBindIdx > parentBindIdx, `${def.id}: protected bind must follow the writable parent bind`);
        }
        const denyIdx = profile.indexOf(`(deny file-write* (subpath "${p}"))`);
        assert.ok(denyIdx >= 0, `${def.id}: Seatbelt profile misses deny-write for ${p}`);
        if (parent !== undefined) {
          const allowIdx = profile.indexOf(`(allow file-write* (subpath "${parent}"))`);
          assert.ok(allowIdx >= 0 && denyIdx > allowIdx, `${def.id}: deny-write must follow the parent write allowance`);
        }
      }
      // Sanity: the fixture really contains executable folders to guard.
      if (def.id === 'opencode') assert.ok(found.length >= 2, `fixture must contain executable folders, found: ${found.join(', ')}`);
    }
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// Launch spec: TokenEconomizer binds reach ordinary mounts at L1/L2
// (M10-01, ADR-042) — a spec-capturing fake sandbox, no real sandbox.
// ---------------------------------------------------------------------------

function capturingBackend(): { backend: SandboxBackend; runs: Array<{ spec: SandboxSpec; level: SandboxLevel }> } {
  const runs: Array<{ spec: SandboxSpec; level: SandboxLevel }> = [];
  const backend: SandboxBackend = {
    async levels() {
      return [
        { level: 'L0', available: true, label: 'L0 (reduced isolation)' },
        { level: 'L1', available: true, label: 'L1' },
        { level: 'L2', available: true, label: 'L2 (sealed)' },
      ];
    },
    async run(spec: SandboxSpec, level: SandboxLevel) {
      runs.push({ spec, level });
      const stdout = new PassThrough();
      queueMicrotask(() => stdout.end());
      return {
        pid: 424242,
        level,
        label: level === 'L2' ? 'L2 (sealed)' : level === 'L1' ? 'L1' : 'L0 (reduced isolation)',
        stdout: stdout as unknown as NodeJS.ReadableStream,
        stderr: Readable.from([]),
        stdin: new PassThrough() as unknown as NodeJS.WritableStream,
        exit: Promise.resolve({ code: 0, signal: null, reason: 'completed' as const }),
        stop: async () => {},
        detail: 'capturing fake',
      };
    },
  };
  return { backend, runs };
}

function teCandidate(): Candidate {
  return {
    provider: 'fakeprov',
    model: 'fake-1',
    entry: { cost: { input: 0, output: 0 }, tool_call: true, reasoning: true, limit: { context: 128000 } },
    listed: true,
    overlay: { access: 'api-key', trainsOnPrompts: false },
    account: { id: 'acct-a', signedIn: true },
  };
}

test('launch spec carries TokenEconomizer binds in ordinary mounts at L1 and L2, never the agent fields', async () => {
  const home = scratchHome();
  const work = mkdtempSync(join(tmpdir(), 'dw-te-launch-'));
  let store: Store | undefined;
  try {
    // Scratch home with both TokenEconomizer paths present.
    mkdirSync(join(home, '.tokeneconomizer'), { recursive: true });
    const clonePlugins = join(home, 'clone', 'plugin', 'opencode');
    mkdirSync(clonePlugins, { recursive: true });
    writeFileSync(join(clonePlugins, 'tokeneconomizer.ts'), '// fixture\n');
    const pluginsDir = join(home, '.config', 'opencode', 'plugins');
    mkdirSync(pluginsDir, { recursive: true });
    symlinkSync(join(clonePlugins, 'tokeneconomizer.ts'), join(pluginsDir, 'tokeneconomizer.ts'));

    store = openStore(join(work, 'store.db'));
    const controller: Controller = createController(store, {
      candidates: [teCandidate()],
      projects: [{ id: 'p1', trainingConsent: true }],
    });
    controller.createTask({ id: 't1', projectId: 'p1', objective: 'Build', acceptanceCriteria: 'Pass' });
    controller.tick();
    const lease = store.currentLease('t1');
    assert.ok(lease);

    const checkoutPath = join(work, 'checkout');
    mkdirSync(checkoutPath, { recursive: true });
    mkdirSync(join(work, 'repo', '.git', 'objects'), { recursive: true });
    const checkout: Checkout = {
      path: checkoutPath,
      branch: 'task/t1-t1',
      repositoryPath: join(work, 'repo'),
      objectsPath: join(work, 'repo', '.git', 'objects'),
      writablePaths: [checkoutPath],
      readOnlyPaths: [join(work, 'repo', '.git', 'objects')],
    };
    const logger = createLogger({ filePath: join(work, 'logs', 'devweft.log'), tasksRoot: join(work, 'logs', 'tasks') });
    const { backend: sandbox, runs } = capturingBackend();
    const backend: ExecutionBackend = createProcessExecutionBackend({
      sandbox,
      controller,
      logger,
      definitions: [{ ...opencodeDefinition(), command: '/bin/true' }],
      parentEnv: { PATH: '/usr/bin:/bin', HOME: home },
      accountEnv: { 'acct-a': {} },
      homeDir: home,
      fakeVersion: '2.4.4',
    });

    for (const level of ['L1', 'L2'] as const) {
      runs.length = 0;
      const handle = await backend.start({
        taskId: 't1',
        lease: { owner: lease.owner, token: lease.token },
        candidate: teCandidate(),
        checkout,
        skills: [],
        level,
        prompt: 'Do the task',
      });
      await handle.exit;
      const run = runs.find((r) => r.spec.cwd === checkoutPath);
      assert.ok(run, `${level} launch ran`);
      assert.deepEqual(run.spec.writablePaths, [checkoutPath], 'TE state is never writable: it holds host-executed bin/te');
      assert.deepEqual(run.spec.readOnlyPaths, [join(work, 'repo', '.git', 'objects'), join(home, '.tokeneconomizer'), clonePlugins]);
      assert.ok(
        !(run.spec.agentWritablePaths ?? []).includes(join(home, '.tokeneconomizer')),
        'TE state must not ride the L1-only agent fields (sealed L2 drops them)',
      );
      assert.ok(
        !(run.spec.agentReadOnlyPaths ?? []).includes(clonePlugins),
        'TE plugin folder must not ride the L1-only agent fields',
      );
    }

    // L0: no binds at all.
    runs.length = 0;
    const handle0 = await backend.start({
      taskId: 't1',
      lease: { owner: lease.owner, token: lease.token },
      candidate: teCandidate(),
      checkout,
      skills: [],
      level: 'L0',
      prompt: 'Do the task',
    });
    await handle0.exit;
    const run0 = runs.find((r) => r.spec.cwd === checkoutPath);
    assert.ok(run0);
    assert.deepEqual(run0.spec.writablePaths, [checkoutPath]);
    assert.deepEqual(run0.spec.readOnlyPaths, [join(work, 'repo', '.git', 'objects')]);
  } finally {
    store?.close();
    rmSync(home, { recursive: true, force: true });
    rmSync(work, { recursive: true, force: true });
  }
});

test('launch spec is unchanged when no TokenEconomizer paths exist', async () => {
  const home = scratchHome(); // empty: no ~/.tokeneconomizer, no symlink
  const work = mkdtempSync(join(tmpdir(), 'dw-te-launch-absent-'));
  let store: Store | undefined;
  try {
    store = openStore(join(work, 'store.db'));
    const controller: Controller = createController(store, {
      candidates: [teCandidate()],
      projects: [{ id: 'p1', trainingConsent: true }],
    });
    controller.createTask({ id: 't1', projectId: 'p1', objective: 'Build', acceptanceCriteria: 'Pass' });
    controller.tick();
    const lease = store.currentLease('t1');
    assert.ok(lease);

    const checkoutPath = join(work, 'checkout');
    mkdirSync(checkoutPath, { recursive: true });
    mkdirSync(join(work, 'repo', '.git', 'objects'), { recursive: true });
    const checkout: Checkout = {
      path: checkoutPath,
      branch: 'task/t1-t1',
      repositoryPath: join(work, 'repo'),
      objectsPath: join(work, 'repo', '.git', 'objects'),
      writablePaths: [checkoutPath],
      readOnlyPaths: [join(work, 'repo', '.git', 'objects')],
    };
    const logger = createLogger({ filePath: join(work, 'logs', 'devweft.log'), tasksRoot: join(work, 'logs', 'tasks') });
    const { backend: sandbox, runs } = capturingBackend();
    const backend: ExecutionBackend = createProcessExecutionBackend({
      sandbox,
      controller,
      logger,
      definitions: [{ ...opencodeDefinition(), command: '/bin/true' }],
      parentEnv: { PATH: '/usr/bin:/bin', HOME: home },
      accountEnv: { 'acct-a': {} },
      homeDir: home,
      fakeVersion: '2.4.4',
    });
    for (const level of ['L1', 'L2'] as const) {
      runs.length = 0;
      const handle = await backend.start({
        taskId: 't1',
        lease: { owner: lease.owner, token: lease.token },
        candidate: teCandidate(),
        checkout,
        skills: [],
        level,
        prompt: 'Do the task',
      });
      await handle.exit;
      const run = runs.find((r) => r.spec.cwd === checkoutPath);
      assert.ok(run, `${level} launch ran`);
      assert.deepEqual(run.spec.writablePaths, [checkoutPath]);
      assert.deepEqual(run.spec.readOnlyPaths, [join(work, 'repo', '.git', 'objects')]);
    }
  } finally {
    store?.close();
    rmSync(home, { recursive: true, force: true });
    rmSync(work, { recursive: true, force: true });
  }
});
