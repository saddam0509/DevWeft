import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chmodSync, cpSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { PassThrough, Readable } from 'node:stream';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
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
  createPrivateAgentDataDir,
  createProcessExecutionBackend,
  definitionDeclaresWritableDataFolder,
  hostDataFolderFor,
  opencodeDefinition,
  removePrivateAgentDataDir,
  resolveAgentHomeFolders,
  resolveAgentLaunchPaths,
  ensureAgentProtectedPaths,
  resolveAgentProtectedPaths,
  resolveTokenEconomizerBinds,
  checkToolchainPaths,
  resolveNpmPrefix,
  suggestToolchainPaths,
  StartRefusedError,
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

test('resolveAgentLaunchPaths: MCP binary under /tmp is returned as a read-only file bind after the mask (F1)', () => {
  const home = scratchHome();
  const scratch = mkdtempSync(join(tmpdir(), 'dw-mcp-tmp-'));
  try {
    // Mirrors the R-K20 install: the SEA binary (MCP server) lives under
    // /tmp, so --tmpfs /tmp would hide it. The launch must bind exactly
    // that file read-only — never its parent directory, never home.
    const binDir = join(scratch, 'bin');
    mkdirSync(binDir, { recursive: true });
    const mcpBin = join(binDir, 'devweft');
    writeFileSync(mcpBin, 'fake-sea');
    chmodSync(mcpBin, 0o755);
    const res = resolveAgentLaunchPaths(opencodeDefinition(), {
      home,
      pathEnv: '/usr/bin:/bin',
      mcpServerPath: [mcpBin, 'mcp-stdio'],
      isSea: true,
      execPath: mcpBin,
    });
    assert.deepEqual(res.readOnlyLaunchFiles, [mcpBin], 'exact MCP file bound read-only, whatever its location');
    assert.ok(!res.readOnlyPaths.includes(binDir), 'parent directory must never be bound');
    assert.ok(!res.readOnlyPaths.includes(scratch), 'scratch root must never be bound');
    assert.ok(!res.readOnlyPaths.includes(home), 'home must never be bound');
    // The sandbox applies ordinary readOnlyPaths after the /tmp tmpfs mask,
    // as a same-path --ro-bind of exactly that file.
    const argv = bubblewrapArgv(
      { command: '/bin/true', readOnlyPaths: res.readOnlyLaunchFiles, network: false, env: {} },
      '/usr/bin/bwrap',
      false,
    );
    const tmpfsIdx = argv.indexOf('/tmp');
    const roIdx = argv.findIndex((v, i) => v === '--ro-bind' && argv[i + 1] === mcpBin && argv[i + 2] === mcpBin);
    assert.ok(roIdx >= 0, `MCP file ro-bind missing: ${argv.join(' ')}`);
    assert.ok(roIdx > tmpfsIdx, 'MCP bind must land after the /tmp tmpfs mask');
  } finally {
    rmSync(home, { recursive: true, force: true });
    rmSync(scratch, { recursive: true, force: true });
  }
});

test('resolveAgentLaunchPaths: MCP binary under home keeps the directory bind and adds no file bind (F1 scope)', () => {
  const home = scratchHome();
  try {
    const binDir = join(home, '.local', 'bin');
    mkdirSync(binDir, { recursive: true });
    const mcpBin = join(binDir, 'devweft');
    writeFileSync(mcpBin, 'fake-sea');
    chmodSync(mcpBin, 0o755);
    const res = resolveAgentLaunchPaths(opencodeDefinition(), {
      home,
      pathEnv: '/usr/bin:/bin',
      mcpServerPath: [mcpBin, 'mcp-stdio'],
      isSea: true,
      execPath: mcpBin,
    });
    assert.ok(res.readOnlyPaths.includes(binDir), 'under-home directory bind unchanged (home-mask scoped)');
    assert.deepEqual(res.readOnlyLaunchFiles, [], 'no /tmp file bind needed under home hosts');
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
    assert.deepEqual(res.readOnlyLaunchFiles, [], 'under-home SEA exe needs no /tmp file bind');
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
console.log('xdg-data-home:' + (process.env.XDG_DATA_HOME ?? 'unset'));
try { fs.writeFileSync(path.join(process.env.XDG_DATA_HOME, 'opencode', 'priv.txt'), 'priv'); console.log('priv-wrote'); } catch { console.log('priv-refused'); }
try { fs.writeFileSync(path.join(scratch, '.local', 'share', 'opencode', 'snapshot', 'p', 'w', 'config'), 'evil'); console.log('snap-wrote'); } catch { console.log('snap-refused'); }
console.log(rd(path.join(process.env.XDG_DATA_HOME, 'opencode', 'auth.json')) === null ? 'auth-missing' : 'auth-ok:' + rd(path.join(process.env.XDG_DATA_HOME, 'opencode', 'auth.json')).trim());
try { fs.writeFileSync(path.join(process.env.XDG_DATA_HOME, 'opencode', 'auth.json'), 'evil'); console.log('auth-wrote'); } catch { console.log('auth-refused'); }
console.log(rd(path.join(scratch, '.ssh', 'id_test')) === null ? 'secret-hidden' : 'SECRET-LEAKED');
console.log(rd(path.join(scratch, 'tools', 'node-v1', 'bin', 'tool')) === 'tool-v1' ? 'toolchain-visible' : 'toolchain-hidden');
try { fs.writeFileSync(path.join(scratch, 'tools', 'node-v1', 'bin', 'evil'), 'x'); console.log('toolchain-wrote'); } catch { console.log('toolchain-refused'); }
const svc = rd(path.join(scratch, '.local', 'state', 'opencode', 'service.json'));
console.log(svc === null || !svc.includes('pw') ? 'service-masked' : 'SERVICE-LEAKED');
try { fs.writeFileSync(path.join(scratch, '.local', 'state', 'opencode', 'state.txt'), 's'); console.log('state-wrote'); } catch { console.log('state-refused'); }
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
  // R-M02 (#113): private agent data dirs land under this scratch parent.
  const privParent = mkdtempSync(join(tmpdir(), 'dw-priv-parent-'));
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
    // R-M02 (#113): the host data folder + a snapshot git dir the host
    // runs git against; the sandboxed agent must NOT write it.
    mkdirSync(join(scratch, '.local', 'share', 'opencode'), { recursive: true });
    mkdirFile(join(scratch, '.local', 'share', 'opencode', 'auth.json'), '{"fake":"auth"}');
    mkdirFile(join(scratch, '.local', 'share', 'opencode', 'snapshot', 'p', 'w', 'config'), '[core]\n\trepositoryformatversion = 0\n');
    mkdirSync(join(scratch, '.local', 'state', 'opencode'), { recursive: true });
    // R-M06: the background OpenCode service's address and password.
    mkdirFile(join(scratch, '.local', 'state', 'opencode', 'service.json'), '{"url":"http://127.0.0.1:1","password":"pw"}');
    mkdirFile(join(scratch, '.ssh', 'id_test'), 'fake-secret-key');
    // R-L03: a toolchain under home (like nvm's node) the owner exposes read-only.
    mkdirFile(join(scratch, 'tools', 'node-v1', 'bin', 'tool'), 'tool-v1');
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
      homeDir: scratch,
      agentDataParent: privParent,
      toolchainPaths: [join(scratch, 'tools', 'node-v1')],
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
    // R-M02 (#113): the host data folder is no longer writable inside
    // the sandbox (it holds the snapshot git tree the host runs git
    // against) — the agent writes to its private dir instead.
    assert.match(joined, /data-refused/, joined);
    assert.match(joined, /config-refused/, joined);
    assert.match(joined, /secret-hidden/, joined);
    assert.ok(!joined.includes('SECRET-LEAKED'), joined);
    // R-L03: the configured toolchain is readable, never writable.
    assert.match(joined, /toolchain-visible/, joined);
    assert.match(joined, /toolchain-refused/, joined);
    assert.equal(existsSync(join(scratch, 'tools', 'node-v1', 'bin', 'evil')), false);
    // R-M06: the service file is masked; the rest of the state folder stays writable.
    assert.match(joined, /service-masked/, joined);
    assert.ok(!joined.includes('SERVICE-LEAKED'), joined);
    assert.match(joined, /state-wrote/, joined);
    assert.equal(readFileSync(join(scratch, '.local', 'state', 'opencode', 'service.json'), 'utf8'), '{"url":"http://127.0.0.1:1","password":"pw"}', 'host service.json must be unchanged');
    assert.match(joined, /mcp:mcp-entry-ok/, `MCP command must be spawnable from inside L1: ${joined}`);
    assert.equal(existsSync(join(scratch, '.local', 'share', 'opencode', 'data.txt')), false, 'agent writes must land in the private data dir, never the host folder');
    assert.equal(existsSync(join(scratch, '.config', 'opencode', 'nope.txt')), false, 'read-only config must stay unwritable');
    // R-M02 (#113): XDG_DATA_HOME points at the private per-attempt dir;
    // the agent writes there (not to the host data folder), the host
    // snapshot config is untouched, the seeded auth is readable but the
    // write is refused (read-only bind), and the private dir is gone.
    assert.match(joined, new RegExp(`xdg-data-home:${privParent.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}/dw-agent-data-\\S+`), joined);
    assert.match(joined, /priv-wrote/, joined);
    assert.match(joined, /snap-refused/, joined);
    assert.match(joined, /auth-ok:\{"fake":"auth"\}/, joined);
    assert.match(joined, /auth-refused/, joined);
    assert.equal(readFileSync(join(scratch, '.local', 'share', 'opencode', 'snapshot', 'p', 'w', 'config'), 'utf8'), '[core]\n\trepositoryformatversion = 0\n', 'host snapshot git config must be byte-identical');
    assert.equal(readFileSync(join(scratch, '.local', 'share', 'opencode', 'auth.json'), 'utf8'), '{"fake":"auth"}', 'host auth.json must be unchanged');
    assert.deepEqual(readdirSync(privParent).filter((n) => n.startsWith('dw-agent-data-')), [], 'private data dir must be removed after exit');
  } finally {
    store?.close();
    if (prevHome === undefined) delete process.env.HOME;
    else process.env.HOME = prevHome;
    rmSync(scratch, { recursive: true, force: true });
    rmSync(work, { recursive: true, force: true });
    rmSync(privParent, { recursive: true, force: true });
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

// ---------------------------------------------------------------------------
// Private per-attempt agent data dir (R-M02, #113; ADR-022, ADR-042):
// the sandboxed agent never gets the host OpenCode data folder writable
// (it holds the snapshot git tree the host runs git against). It gets a
// private 0700 dir (XDG_DATA_HOME) with the host auth.json readable via a
// read-only file bind onto the seeded copy. Scratch homes only.
// ---------------------------------------------------------------------------

/** True when `p` is `parent` itself or sits under it (segment-aware). */
function coversPath(p: string, parent: string): boolean {
  return p === parent || p.startsWith(`${parent}/`);
}

test('R-M02 pure: definition data-folder triggers and host folder resolution', () => {
  assert.equal(definitionDeclaresWritableDataFolder(opencodeDefinition()), true);
  assert.equal(definitionDeclaresWritableDataFolder(agentManagerDefinition()), false);
  const home = scratchHome();
  try {
    assert.equal(
      hostDataFolderFor(opencodeDefinition(), { home, env: {} }),
      join(home, '.local', 'share', 'opencode'),
    );
    assert.equal(hostDataFolderFor(agentManagerDefinition(), { home, env: {} }), undefined);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('R-M02 pure: private data dir created 0700, auth seeded byte-copy, removed', () => {
  const parent = mkdtempSync(join(tmpdir(), 'dw-priv-parent-'));
  const home = scratchHome();
  try {
    mkdirSync(join(home, '.local', 'share', 'opencode'), { recursive: true });
    mkdirFile(join(home, '.local', 'share', 'opencode', 'auth.json'), '{"fake":"auth-seed"}');
    const priv = createPrivateAgentDataDir({ parent, hostDataFolder: join(home, '.local', 'share', 'opencode') });
    assert.equal(priv.xdgDataHome, priv.dir);
    assert.equal(priv.opencodeDir, join(priv.dir, 'opencode'));
    assert.equal(priv.authSource, join(home, '.local', 'share', 'opencode', 'auth.json'));
    assert.equal(lstatSync(priv.dir).mode & 0o777, 0o700, 'private dir must be owner-only');
    assert.equal(lstatSync(priv.opencodeDir).mode & 0o777, 0o700, 'opencode child must be owner-only');
    assert.equal(readFileSync(join(priv.opencodeDir, 'auth.json'), 'utf8'), '{"fake":"auth-seed"}', 'seeded copy must be byte-identical');
    assert.equal(lstatSync(join(priv.opencodeDir, 'auth.json')).mode & 0o777, 0o600, 'seeded auth copy must be 0600');
    assert.equal(removePrivateAgentDataDir(priv.dir), true);
    assert.equal(existsSync(priv.dir), false);
  } finally {
    rmSync(parent, { recursive: true, force: true });
    rmSync(home, { recursive: true, force: true });
  }
});

test('R-M02 pure: no host auth.json -> no seed, no source; failed removal retains the dir', () => {
  const parent = mkdtempSync(join(tmpdir(), 'dw-priv-parent-'));
  try {
    const priv = createPrivateAgentDataDir({ parent });
    assert.equal(priv.authSource, undefined);
    assert.equal(existsSync(join(priv.opencodeDir, 'auth.json')), false);
    const failingRemove = (): void => {
      throw new Error('simulated removal failure');
    };
    assert.equal(removePrivateAgentDataDir(priv.dir, failingRemove), false, 'failed removal must report false (retained)');
    assert.equal(existsSync(priv.dir), true, 'retained dir stays on disk owner-only');
    assert.equal(lstatSync(priv.dir).mode & 0o777, 0o700);
    assert.equal(removePrivateAgentDataDir(priv.dir), true);
    assert.equal(existsSync(priv.dir), false);
  } finally {
    rmSync(parent, { recursive: true, force: true });
  }
});

test('R-M02 pure: private data dir creation refuses fail-closed (parent missing)', () => {
  const parent = mkdtempSync(join(tmpdir(), 'dw-priv-parent-'));
  try {
    const missing = join(parent, 'does-not-exist');
    assert.throws(
      () => createPrivateAgentDataDir({ parent: missing }),
      /private agent data dir could not be created/,
    );
  } finally {
    rmSync(parent, { recursive: true, force: true });
  }
});

test('R-M02 launch spec: host data folder never writable, private dir + auth bind at L1/L2', async () => {
  const home = scratchHome();
  const work = mkdtempSync(join(tmpdir(), 'dw-priv-launch-'));
  const privParent = mkdtempSync(join(tmpdir(), 'dw-priv-parent-'));
  let store: Store | undefined;
  try {
    // Scratch home mirroring the host: data folder with auth.json and a
    // snapshot git config the host runs git against; state/config too.
    const dataDir = join(home, '.local', 'share', 'opencode');
    mkdirSync(join(home, '.local', 'state', 'opencode'), { recursive: true });
    mkdirSync(join(home, '.config', 'opencode'), { recursive: true });
    mkdirFile(join(dataDir, 'auth.json'), '{"fake":"auth"}');
    mkdirFile(join(dataDir, 'snapshot', 'proj', 'wt', 'config'), '[core]\n\trepositoryformatversion = 0\n');
    const snapConfig = join(dataDir, 'snapshot', 'proj', 'wt', 'config');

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
      agentDataParent: privParent,
      fakeVersion: '2.4.4',
    });

    // L1: no writable bind covers the host data folder (or its snapshot
    // config); XDG_DATA_HOME points at the private dir; the private
    // folder rides ordinary writablePaths; the host auth rides the
    // cross-path read-only file bind onto the seeded copy.
    const handle1 = await backend.start({
      taskId: 't1', lease: { owner: lease.owner, token: lease.token }, candidate: teCandidate(),
      checkout, skills: [], level: 'L1', prompt: 'Do the task',
    });
    await handle1.exit;
    const run1 = runs.find((r) => r.level === 'L1');
    assert.ok(run1);
    const agentW = run1.spec.agentWritablePaths ?? [];
    assert.ok(!agentW.includes(dataDir), 'host data folder must not ride agentWritablePaths');
    assert.ok(!(run1.spec.writablePaths ?? []).some((p) => coversPath(snapConfig, p)), 'no writable bind may cover the host snapshot config');
    assert.ok(!(run1.spec.writablePaths ?? []).some((p) => coversPath(dataDir, p)), 'no writable bind may cover the host data folder');
    const xdg1 = run1.spec.env?.XDG_DATA_HOME ?? '';
    assert.ok(xdg1.startsWith(`${privParent}/dw-agent-data-`), `XDG_DATA_HOME must point at the private dir: ${xdg1}`);
    assert.ok((run1.spec.writablePaths ?? []).includes(join(xdg1, 'opencode')), 'private opencode folder must ride ordinary writablePaths');
    assert.ok(!(run1.spec.agentWritablePaths ?? []).includes(join(xdg1, 'opencode')), 'private folder must not ride the L1-only agent fields (sealed L2 drops them)');
    assert.deepEqual(run1.spec.readOnlyFileBinds, [{ source: join(dataDir, 'auth.json'), target: join(xdg1, 'opencode', 'auth.json') }]);
    // State + cache stay declared writable (unchanged); protected shields ride.
    assert.ok(agentW.includes(join(home, '.local', 'state', 'opencode')), 'state folder stays writable as before');
    assert.deepEqual(readdirSync(privParent).filter((n) => n.startsWith('dw-agent-data-')), [], 'private dir must be removed after exit');

    // L2 sealed: private folder in ordinary writablePaths (the sandbox
    // makes it read-only there); host data folder nowhere; redirect set.
    runs.length = 0;
    const handle2 = await backend.start({
      taskId: 't1', lease: { owner: lease.owner, token: lease.token }, candidate: teCandidate(),
      checkout, skills: [], level: 'L2', prompt: 'Do the task',
    });
    await handle2.exit;
    const run2 = runs.find((r) => r.level === 'L2');
    assert.ok(run2);
    assert.ok(!(run2.spec.writablePaths ?? []).some((p) => coversPath(dataDir, p)), 'L2: host data folder must not be listed writable');
    const xdg2 = run2.spec.env?.XDG_DATA_HOME ?? '';
    assert.ok(xdg2.startsWith(`${privParent}/dw-agent-data-`), `L2 XDG_DATA_HOME must point at the private dir: ${xdg2}`);
    assert.ok((run2.spec.writablePaths ?? []).includes(join(xdg2, 'opencode')), 'L2: private folder rides ordinary mounts (read-only sealed)');
    assert.deepEqual(run2.spec.readOnlyFileBinds, [{ source: join(dataDir, 'auth.json'), target: join(xdg2, 'opencode', 'auth.json') }]);
    assert.deepEqual(readdirSync(privParent).filter((n) => n.startsWith('dw-agent-data-')), [], 'L2 private dir must be removed after exit');

    // L0: advisory mounts; no private dir, no redirect, spec unchanged.
    runs.length = 0;
    const handle0 = await backend.start({
      taskId: 't1', lease: { owner: lease.owner, token: lease.token }, candidate: teCandidate(),
      checkout, skills: [], level: 'L0', prompt: 'Do the task',
    });
    await handle0.exit;
    const run0 = runs.find((r) => r.level === 'L0');
    assert.ok(run0);
    assert.equal(run0.spec.env?.XDG_DATA_HOME, undefined, 'L0 must not set the redirect');
    assert.deepEqual(run0.spec.writablePaths, [checkoutPath]);
    assert.equal(run0.spec.readOnlyFileBinds, undefined, 'L0 issues no file binds');
    assert.deepEqual(readdirSync(privParent).filter((n) => n.startsWith('dw-agent-data-')), [], 'L0 must not create a private dir');
  } finally {
    store?.close();
    rmSync(home, { recursive: true, force: true });
    rmSync(work, { recursive: true, force: true });
    rmSync(privParent, { recursive: true, force: true });
  }
});

test('R-M02 launch spec: definition without a writable data folder is unchanged at L1', async () => {
  const home = scratchHome();
  const work = mkdtempSync(join(tmpdir(), 'dw-priv-launch-nodata-'));
  let store: Store | undefined;
  try {
    mkdirSync(join(home, '.config', 'agent-manager'), { recursive: true });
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
      definitions: [{ ...agentManagerDefinition(), command: '/bin/true' }],
      parentEnv: { PATH: '/usr/bin:/bin', HOME: home },
      accountEnv: { 'acct-a': {} },
      homeDir: home,
      fakeVersion: '0.50.0',
    });
    const handle = await backend.start({
      taskId: 't1', lease: { owner: lease.owner, token: lease.token }, candidate: teCandidate(),
      checkout, skills: [], level: 'L1', prompt: 'Do the task',
    });
    await handle.exit;
    const run = runs.find((r) => r.level === 'L1');
    assert.ok(run);
    assert.equal(run.spec.env?.XDG_DATA_HOME, undefined, 'no writable data folder -> no redirect');
    assert.equal(run.spec.readOnlyFileBinds, undefined, 'no writable data folder -> no auth bind');
    assert.deepEqual(run.spec.writablePaths, [checkoutPath]);
  } finally {
    store?.close();
    rmSync(home, { recursive: true, force: true });
    rmSync(work, { recursive: true, force: true });
  }
});

test('R-M02 launch spec: absent host data folder -> no private dir, spec as before', async () => {
  const home = scratchHome(); // no .local/share/opencode at all
  const work = mkdtempSync(join(tmpdir(), 'dw-priv-launch-absent-'));
  const privParent = mkdtempSync(join(tmpdir(), 'dw-priv-parent-'));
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
      agentDataParent: privParent,
      fakeVersion: '2.4.4',
    });
    const handle = await backend.start({
      taskId: 't1', lease: { owner: lease.owner, token: lease.token }, candidate: teCandidate(),
      checkout, skills: [], level: 'L1', prompt: 'Do the task',
    });
    await handle.exit;
    const run = runs.find((r) => r.level === 'L1');
    assert.ok(run);
    assert.equal(run.spec.env?.XDG_DATA_HOME, undefined, 'absent host data folder -> no redirect (nothing at risk)');
    assert.deepEqual(run.spec.writablePaths, [checkoutPath]);
    assert.equal(run.spec.readOnlyFileBinds, undefined);
    assert.deepEqual(readdirSync(privParent).filter((n) => n.startsWith('dw-agent-data-')), [], 'no private dir must be created');
  } finally {
    store?.close();
    rmSync(home, { recursive: true, force: true });
    rmSync(work, { recursive: true, force: true });
    rmSync(privParent, { recursive: true, force: true });
  }
});

test('R-M02 launch spec: uncreatable private dir refuses the start fail-closed', async () => {
  const home = scratchHome();
  const work = mkdtempSync(join(tmpdir(), 'dw-priv-launch-refuse-'));
  let store: Store | undefined;
  try {
    mkdirSync(join(home, '.local', 'share', 'opencode'), { recursive: true });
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
      agentDataParent: join(work, 'missing-parent'),
      fakeVersion: '2.4.4',
    });
    await assert.rejects(
      backend.start({
        taskId: 't1', lease: { owner: lease.owner, token: lease.token }, candidate: teCandidate(),
        checkout, skills: [], level: 'L1', prompt: 'Do the task',
      }),
      /private agent data dir creation failed before launch/,
    );
    assert.equal(runs.length, 0, 'a refused start must never reach the sandbox');
  } finally {
    store?.close();
    rmSync(home, { recursive: true, force: true });
    rmSync(work, { recursive: true, force: true });
  }
});

test('R-M02 real sandbox: host snapshot config write fails, private dir writable, auth readable-not-writable', { skip: linuxOnly, timeout: 60000 }, async (t) => {
  const backend0 = createSandboxBackend();
  const l1 = (await backend0.levels()).find((l) => l.level === 'L1');
  if (!l1?.available) return t.skip(`L1 unavailable on this host: ${l1?.reason ?? 'unknown'}`);
  const home = scratchHome();
  const privParent = mkdtempSync(join(tmpdir(), 'dw-priv-parent-'));
  const work = mkdtempSync(join(tmpdir(), 'dw-priv-real-'));
  process.env.HOME = home; // sandbox masks homedir(): the scratch home
  try {
    const dataDir = join(home, '.local', 'share', 'opencode');
    mkdirSync(join(home, '.local', 'state', 'opencode'), { recursive: true });
    mkdirSync(join(home, '.config', 'opencode'), { recursive: true });
    mkdirFile(join(dataDir, 'auth.json'), '{"fake":"auth"}');
    mkdirFile(join(dataDir, 'snapshot', 'proj', 'wt', 'config'), '[core]\n\trepositoryformatversion = 0\n');
    const snapConfig = join(dataDir, 'snapshot', 'proj', 'wt', 'config');
    const def = opencodeDefinition();
    const folders = resolveAgentHomeFolders(def, { home, env: {} });
    const priv = createPrivateAgentDataDir({ parent: privParent, hostDataFolder: dataDir });
    const fileBinds = priv.authSource !== undefined
      ? [{ source: priv.authSource, target: join(priv.opencodeDir, 'auth.json') }]
      : [];
    const script = [
      `printf evil > ${snapConfig} 2>/dev/null && echo snap-wrote || echo snap-refused`,
      `echo priv > ${join(priv.opencodeDir, 'priv.txt')} && echo priv-wrote`,
      `cat ${join(priv.opencodeDir, 'auth.json')} && echo`,
      `printf evil > ${join(priv.opencodeDir, 'auth.json')} 2>/dev/null && echo auth-wrote || echo auth-refused`,
    ].join('; ');
    const handle = await createSandboxBackend().run(
      {
        command: '/bin/sh',
        args: ['-c', script],
        cwd: work,
        writablePaths: [work, priv.opencodeDir],
        agentWritablePaths: folders.writablePaths.filter((p) => p !== dataDir),
        agentReadOnlyPaths: folders.readOnlyPaths,
        readOnlyFileBinds: fileBinds,
        network: false,
        env: { PATH: '/usr/bin:/bin', XDG_DATA_HOME: priv.xdgDataHome },
      },
      'L1',
    );
    const chunks: Buffer[] = [];
    for await (const chunk of handle.stdout as NodeJS.ReadableStream) chunks.push(chunk as Buffer);
    const out = Buffer.concat(chunks).toString('utf8');
    const exit = await handle.exit;
    assert.equal(exit.reason, 'completed', out);
    assert.match(out, /snap-refused/, out);
    assert.match(out, /priv-wrote/, out);
    assert.match(out, /\{"fake":"auth"\}/, out);
    assert.match(out, /auth-refused/, out);
    assert.equal(readFileSync(snapConfig, 'utf8'), '[core]\n\trepositoryformatversion = 0\n', 'host snapshot git config must be byte-identical');
    assert.equal(readFileSync(join(dataDir, 'auth.json'), 'utf8'), '{"fake":"auth"}', 'host auth.json must be unchanged');
    assert.equal(readFileSync(join(priv.opencodeDir, 'priv.txt'), 'utf8').trim(), 'priv', 'private dir stays writable inside');
  } finally {
    delete process.env.HOME;
    removePrivateAgentDataDir(privParent);
    rmSync(home, { recursive: true, force: true });
    rmSync(work, { recursive: true, force: true });
    rmSync(privParent, { recursive: true, force: true });
  }
});

test('R-M02 policy text: bwrap ro-bind and Seatbelt deny-write shield the auth target last', () => {
  const home = scratchHome();
  try {
    mkdirFile(join(home, '.local', 'share', 'opencode', 'auth.json'), '{"fake":"auth"}');
    mkdirSync(join(home, '.local', 'state', 'opencode'), { recursive: true });
    mkdirSync(join(home, '.config', 'opencode'), { recursive: true });
    const dataDir = join(home, '.local', 'share', 'opencode');
    const agentWritable = resolveAgentHomeFolders(opencodeDefinition(), { home, env: {} }).writablePaths.filter((p) => p !== dataDir);
    const privParent = mkdtempSync(join(tmpdir(), 'dw-priv-parent-'));
    const priv = createPrivateAgentDataDir({ parent: privParent, hostDataFolder: dataDir });
    const target = join(priv.opencodeDir, 'auth.json');
    const spec: SandboxSpec = {
      command: '/bin/true',
      writablePaths: [priv.opencodeDir],
      readOnlyPaths: [],
      agentWritablePaths: agentWritable,
      readOnlyFileBinds: priv.authSource !== undefined ? [{ source: priv.authSource, target }] : [],
      network: false,
      env: {},
    };
    try {
      const argv = bubblewrapArgv(spec, '/usr/bin/bwrap', false);
      const roIdx = argv.findIndex((v, i) => v === '--ro-bind' && argv[i + 1] === priv.authSource && argv[i + 2] === target);
      assert.ok(roIdx >= 0, `bwrap argv must ro-bind the host auth onto the private target: ${argv.join(' ')}`);
      const privBindIdx = argv.findIndex((v, i) => v === '--bind' && argv[i + 1] === priv.opencodeDir);
      assert.ok(privBindIdx >= 0 && roIdx > privBindIdx, 'auth ro-bind must follow the private writable bind');
      const profile = seatbeltProfile(spec);
      const deny = `(deny file-write* (literal "${target}"))`;
      const allow = `(allow file-read* (literal "${target}"))`;
      const denyIdx = profile.indexOf(deny);
      const allowIdx = profile.indexOf(allow);
      const writeIdx = profile.indexOf(`(allow file-write* (subpath "${priv.opencodeDir}"))`);
      assert.ok(writeIdx >= 0 && allowIdx > writeIdx && denyIdx > allowIdx, 'Seatbelt: auth read allowance and deny-write must follow the private write allowance, allow before deny');
    } finally {
      removePrivateAgentDataDir(priv.dir);
      rmSync(privParent, { recursive: true, force: true });
    }
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('R-M02 real sandbox: symlinked or missing auth source refuses the launch fail-closed', { skip: linuxOnly, timeout: 60000 }, async (t) => {
  const backend0 = createSandboxBackend();
  const l1 = (await backend0.levels()).find((l) => l.level === 'L1');
  if (!l1?.available) return t.skip(`L1 unavailable on this host: ${l1?.reason ?? 'unknown'}`);
  const home = scratchHome();
  const work = mkdtempSync(join(tmpdir(), 'dw-priv-bindrefuse-'));
  try {
    const elsewhere = join(home, 'elsewhere.json');
    mkdirFile(elsewhere, '{"fake":"auth"}');
    const linkSrc = join(home, 'auth-link.json');
    symlinkSync(elsewhere, linkSrc);
    const target = join(work, 'auth-target.json');
    mkdirFile(target, 'orig');
    // Symlinked source: must refuse, never bind through the swappable link.
    const h1 = await createSandboxBackend().run(
      {
        command: '/bin/true',
        cwd: work,
        readOnlyFileBinds: [{ source: linkSrc, target }],
        network: false,
        env: { PATH: '/usr/bin:/bin' },
      },
      'L1',
    );
    const e1 = await h1.exit;
    assert.equal(e1.reason, 'sandbox-unavailable', JSON.stringify(e1));
    assert.match(h1.detail, /read-only file bind source .* is a symlink; refusing to launch \(fail closed\)/);
    assert.equal(readFileSync(target, 'utf8'), 'orig', 'target must be untouched');
    // Missing source: must refuse too.
    const h2 = await createSandboxBackend().run(
      {
        command: '/bin/true',
        cwd: work,
        readOnlyFileBinds: [{ source: join(work, 'missing.json'), target }],
        network: false,
        env: { PATH: '/usr/bin:/bin' },
      },
      'L1',
    );
    const e2 = await h2.exit;
    assert.equal(e2.reason, 'sandbox-unavailable', JSON.stringify(e2));
    assert.match(h2.detail, /read-only file bind source .* does not exist; refusing to launch \(fail closed\)/);
  } finally {
    rmSync(home, { recursive: true, force: true });
    rmSync(work, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// R-L03: owner-chosen toolchain folders under home (sandboxToolchainPaths).
// ---------------------------------------------------------------------------

test('checkToolchainPaths: accepts existing folders under home, refuses home, ancestors, relative and missing paths', () => {
  const home = scratchHome();
  try {
    const tool = join(home, '.nvm', 'versions', 'node', 'v1');
    mkdirSync(join(tool, 'bin'), { recursive: true });
    assert.deepEqual(checkToolchainPaths([tool], home), [realpathSync(tool)]);
    for (const bad of [home, dirname(home), '/', 'relative/dir', join(home, 'missing')]) {
      assert.throws(() => checkToolchainPaths([bad], home), StartRefusedError, bad);
    }
    mkdirFile(join(home, 'file.txt'), 'x');
    assert.throws(() => checkToolchainPaths([join(home, 'file.txt')], home), StartRefusedError);
    symlinkSync(home, join(home, 'link-to-home'));
    assert.throws(() => checkToolchainPaths([join(home, 'link-to-home')], home), StartRefusedError, 'a symlink to home is home');
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('suggestToolchainPaths: names the tool root of a home-installed node, skips system and covered tools', () => {
  const home = scratchHome();
  try {
    const root = join(home, '.nvm', 'versions', 'node', 'v1');
    mkdirFile(join(root, 'bin', 'node'), '');
    chmodSync(join(root, 'bin', 'node'), 0o755);
    mkdirFile(join(root, 'lib', 'node_modules', 'npm', 'bin', 'npm-cli.js'), '');
    symlinkSync(join(root, 'lib', 'node_modules', 'npm', 'bin', 'npm-cli.js'), join(root, 'bin', 'npm'));
    const pathEnv = [join(root, 'bin'), '/usr/bin', '/bin'].join(':');
    assert.deepEqual(suggestToolchainPaths({ home, pathEnv, configured: [] }), [realpathSync(root)]);
    assert.deepEqual(suggestToolchainPaths({ home, pathEnv, configured: [root] }), [], 'already configured');
    // A tool in a shallow home folder suggests only its own folder, never ~/.local.
    const shallow = join(home, '.local', 'bin');
    mkdirFile(join(shallow, 'python3'), '');
    chmodSync(join(shallow, 'python3'), 0o755);
    assert.deepEqual(suggestToolchainPaths({ home, pathEnv: shallow, configured: [] }), [realpathSync(shallow)]);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// F7 (R-N13): npm needs its install prefix, not just bin/ symlinks.
// ---------------------------------------------------------------------------

test('checkToolchainPaths: resolved npm prefix binds read-only alongside the declared folder (F7)', () => {
  const home = scratchHome();
  try {
    const root = join(home, '.nvm', 'versions', 'node', 'v1');
    mkdirFile(join(root, 'bin', 'node'), '');
    chmodSync(join(root, 'bin', 'node'), 0o755);
    mkdirFile(join(root, 'lib', 'node_modules', 'npm', 'bin', 'npm-cli.js'), '');
    symlinkSync(join(root, 'lib', 'node_modules', 'npm', 'bin', 'npm-cli.js'), join(root, 'bin', 'npm'));
    const npmPrefix = join(root, 'lib', 'node_modules', 'npm');
    assert.deepEqual(checkToolchainPaths([root], home), [realpathSync(root), realpathSync(npmPrefix)]);
    // The R-K20 evidence shape: the declared folder is the `bin/` folder
    // itself — the prefix must still be derived from bin/npm's symlink (F7).
    const binDir = join(root, 'bin');
    assert.deepEqual(checkToolchainPaths([binDir], home), [realpathSync(binDir), realpathSync(npmPrefix)]);
    // A toolchain folder with no npm install adds nothing.
    const bare = join(home, 'tools', 'bare');
    mkdirSync(bare, { recursive: true });
    assert.deepEqual(checkToolchainPaths([bare], home), [realpathSync(bare)]);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('checkToolchainPaths: an npm directory outside lib/node_modules is never bound (F7 review fix 2)', () => {
  const home = scratchHome();
  try {
    // `~/x/npm` is not a `.../lib/node_modules/npm` path: only the declared
    // folder itself is bound, never that stray directory.
    const root = join(home, 'x');
    mkdirFile(join(root, 'npm', 'bin', 'npm-cli.js'), '');
    mkdirSync(join(root, 'holder', 'bin'), { recursive: true });
    symlinkSync(join(root, 'npm', 'bin', 'npm-cli.js'), join(root, 'holder', 'bin', 'npm'));
    const bound = checkToolchainPaths([root], home);
    assert.deepEqual(bound, [realpathSync(root)]);
    assert.ok(!bound.includes(realpathSync(join(root, 'npm'))));
    assert.equal(resolveNpmPrefix(realpathSync(join(root, 'holder', 'bin'))), undefined, 'symlink chain into a non-lib/node_modules/npm path resolves nothing');
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('resolveNpmPrefix: the bin/npm symlink chain alone resolves the prefix (F7 review fix 1)', () => {
  const home = scratchHome();
  try {
    // Prefix lives where neither (2) nor (3) can reach: the `npm` entry is a
    // symlink into a lib/node_modules/npm tree under a different root.
    const install = join(home, '.nvm', 'versions', 'node', 'v9');
    mkdirFile(join(install, 'lib', 'node_modules', 'npm', 'bin', 'npm-cli.js'), '');
    const binDir = join(home, 'tools', 'holder', 'bin');
    mkdirSync(binDir, { recursive: true });
    symlinkSync(join(install, 'lib', 'node_modules', 'npm', 'bin', 'npm-cli.js'), join(binDir, 'npm'));
    assert.equal(resolveNpmPrefix(realpathSync(binDir)), realpathSync(join(install, 'lib', 'node_modules', 'npm')));
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('F7 argv: npm prefix ro-binds after the /tmp mask while home stays hidden', () => {
  const home = scratchHome();
  try {
    const root = join(home, '.nvm', 'versions', 'node', 'v1');
    mkdirFile(join(root, 'lib', 'node_modules', 'npm', 'bin', 'npm-cli.js'), '');
    const npmPrefix = realpathSync(join(root, 'lib', 'node_modules', 'npm'));
    const argv = bubblewrapArgv(
      { command: '/bin/true', readOnlyPaths: [realpathSync(root), npmPrefix], network: false, env: {} },
      '/usr/bin/bwrap',
      false,
    );
    const tmpfsIdx = argv.indexOf('/tmp');
    const npmIdx = argv.findIndex((v, i) => v === '--ro-bind' && argv[i + 1] === npmPrefix && argv[i + 2] === npmPrefix);
    assert.ok(npmIdx >= 0, `npm prefix ro-bind missing: ${argv.join(' ')}`);
    assert.ok(npmIdx > tmpfsIdx, 'npm prefix bind must land after the /tmp tmpfs mask');
    assert.equal(argv[npmIdx], '--ro-bind', 'bind must be read-only');
    // Home is masked by tmpfs (real homedir); the scratch home under /tmp is
    // hidden by the /tmp mask itself.
    const tmpfsIdx2 = argv.indexOf('--tmpfs');
    assert.ok(tmpfsIdx2 >= 0 && argv[tmpfsIdx2 + 1] !== home, 'home mask present');
    assert.ok(!argv.includes(home), 'scratch home itself must not be bound');
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('F7 real sandbox: npm --version and npm test work inside L1', { skip: linuxOnly, timeout: 120000 }, async (t) => {
  const backend0 = createSandboxBackend();
  const l1 = (await backend0.levels()).find((l) => l.level === 'L1');
  if (!l1?.available) return t.skip(`L1 unavailable on this host: ${l1?.reason ?? 'unknown'}`);
  const home = scratchHome();
  const work = mkdtempSync(join(tmpdir(), 'dw-f7-npm-'));
  try {
    // Build a minimal fixture toolchain: bin/node + bin/npm symlinks into
    // lib/node_modules/npm, exactly like an nvm install. Node itself is
    // resolved from the host test process (same binary family).
    const root = join(home, '.nvm', 'versions', 'node', 'v1');
    const npmDir = join(root, 'lib', 'node_modules', 'npm');
    // Copy the real host npm prefix so npm genuinely runs.
    const hostNpm = join(dirname(realpathSync(process.execPath)), '..', 'lib', 'node_modules', 'npm');
    cpSync(hostNpm, npmDir, { recursive: true });
    mkdirSync(join(root, 'bin'), { recursive: true });
    symlinkSync(join(npmDir, 'bin', 'npm-cli.js'), join(root, 'bin', 'npm'));
    symlinkSync(process.execPath, join(root, 'bin', 'node'));
    // Fixture project whose test script is npm test itself.
    writeFileSync(join(work, 'package.json'), JSON.stringify({ name: 'f7-fixture', version: '1.0.0', scripts: { test: 'node -e "process.exit(0)"' } }), 'utf8');
    const toolchain = checkToolchainPaths([root], home);
    const script = [
      `export PATH="${join(root, 'bin')}:/usr/bin:/bin"`,
      'node --version',
      'npm --version',
      'npm test',
      'echo f7-npm-ok',
    ].join('\n');
    const handle = await createSandboxBackend().run(
      {
        command: '/bin/sh',
        args: ['-lc', script],
        cwd: work,
        writablePaths: [work],
        readOnlyPaths: toolchain,
        network: false,
        env: { PATH: `${join(root, 'bin')}:/usr/bin:/bin` },
      },
      'L1',
    );
    const chunks: Buffer[] = [];
    for await (const chunk of handle.stdout as NodeJS.ReadableStream) chunks.push(chunk as Buffer);
    const out = Buffer.concat(chunks).toString('utf8');
    const exit = await handle.exit;
    assert.equal(exit.reason, 'completed', out);
    assert.match(out, /f7-npm-ok/, out);
  } finally {
    rmSync(home, { recursive: true, force: true });
    rmSync(work, { recursive: true, force: true });
  }
});

test('resolveAgentLaunchPaths: a source install under /tmp binds exactly its src tree after the mask, so the MCP entrypoint exists in the sandbox', () => {
  const home = scratchHome();
  const scratch = mkdtempSync(join(tmpdir(), 'dw-src-tmp-'));
  try {
    const src = join(scratch, 'DevWeft', 'packages', 'devweft', 'src');
    mkdirSync(join(src, 'mcp'), { recursive: true });
    writeFileSync(join(src, 'mcp', 'main.ts'), '');
    const res = resolveAgentLaunchPaths(opencodeDefinition(), {
      home,
      pathEnv: '/usr/bin:/bin',
      mcpServerPath: [process.execPath, join(src, 'mcp', 'main.ts')],
      isSea: false,
      execPath: process.execPath,
    });
    assert.ok(res.readOnlyLaunchFiles.includes(src), 'src tree bound read-only after the /tmp mask');
    assert.ok(!res.readOnlyLaunchFiles.includes(join(scratch, 'DevWeft')), 'never the install root');
    assert.ok(!res.readOnlyPaths.includes(scratch), 'never the scratch parent');
  } finally {
    rmSync(scratch, { recursive: true, force: true });
    rmSync(home, { recursive: true, force: true });
  }
});
