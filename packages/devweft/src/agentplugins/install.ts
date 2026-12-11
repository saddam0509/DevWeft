// Agent plugin install (M10-01, ADR-042): consent- and human-gated,
// argv arrays only, stop-at-first-failure. TokenEconomizer installs
// from a local clone DevWeft makes at a pinned commit into its data
// root (`git clone` + `git checkout`, never upstream install scripts);
// EGM installs from its GitHub marketplace. OpenCode installs by
// creating the plugin symlink only after confirmation. Every argv
// array actually run is returned for the record.

import { join } from 'node:path';
import type {
  AgentPluginId,
  AgentPluginInstallInput,
  AgentPluginInstallResult,
  AgentPluginsCommandRunner,
  AgentPluginsFileSystem,
} from './types.ts';

/** Timeout for one install command (clone/install steps are local or short). */
export const INSTALL_TIMEOUT_MS = 120_000;

/** Pinned TokenEconomizer commit (ADR-042 reviewed at `7993da5`). */
export const TOKENECONOMIZER_PINNED_COMMIT = '7993da53b42288263e2837c96707a2fc30f90066';

/** TokenEconomizer upstream repository (MIT, microsoft/TokenEconomizer). */
export const TOKENECONOMIZER_REPO_URL = 'https://github.com/microsoft/TokenEconomizer';

/** EGM marketplace source on GitHub (Apache-2.0, google/elephant-goldfish-model). */
export const EGM_MARKETPLACE_SOURCE = 'google/elephant-goldfish-model';

export interface InstallDeps {
  commandRunner: AgentPluginsCommandRunner;
  fileSystem: AgentPluginsFileSystem;
  dataRoot: string;
  homeDir: string;
  xdgConfigHome?: string | undefined;
}

/** Directory of the pinned TokenEconomizer clone under the data root. */
export function tokenEconomizerCloneDir(dataRoot: string): string {
  return join(dataRoot, 'agent-plugins', 'tokeneconomizer');
}

function configPluginsDir(deps: InstallDeps): string {
  const base = deps.xdgConfigHome ?? join(deps.homeDir, '.config');
  return join(base, 'opencode', 'plugins');
}

async function runStep(
  deps: InstallDeps,
  commands: string[][],
  command: string,
  args: readonly string[],
): Promise<{ ok: boolean; detail: string }> {
  commands.push([command, ...args]);
  let res: Awaited<ReturnType<AgentPluginsCommandRunner['run']>> = null;
  try {
    res = await deps.commandRunner.run(command, args, { timeoutMs: INSTALL_TIMEOUT_MS });
  } catch {
    res = null;
  }
  if (res === null) return { ok: false, detail: `command failed to start: ${command} ${args.join(' ')}` };
  if (res.code !== 0) {
    const tail = (res.stderr || res.stdout).trim().split(/\r?\n/).filter(Boolean).slice(-1)[0] ?? '';
    return { ok: false, detail: `command exited ${res.code}: ${command} ${args.join(' ')}${tail ? ` — ${tail.slice(0, 200)}` : ''}` };
  }
  return { ok: true, detail: '' };
}

/** Ensure the pinned TokenEconomizer clone exists; records argv actually run. */
async function ensureTokenEconomizerClone(deps: InstallDeps, commands: string[][]): Promise<{ ok: boolean; detail: string; dir: string }> {
  const dir = tokenEconomizerCloneDir(deps.dataRoot);
  if (!deps.fileSystem.exists(dir)) {
    const clone = await runStep(deps, commands, 'git', ['clone', TOKENECONOMIZER_REPO_URL, dir]);
    if (!clone.ok) return { ok: false, detail: clone.detail, dir };
  }
  // Always pin: an existing clone (or one left by a failed checkout) must not run unreviewed code.
  const checkout = await runStep(deps, commands, 'git', ['-C', dir, 'checkout', TOKENECONOMIZER_PINNED_COMMIT]);
  if (!checkout.ok) return { ok: false, detail: checkout.detail, dir };
  return { ok: true, detail: '', dir };
}

/** `te` executable for the propose-only step: installed launcher first, else the clone. */
function teExecutable(deps: InstallDeps, cloneDir: string): string {
  const installed = join(deps.homeDir, '.tokeneconomizer', 'bin', 'te');
  if (deps.fileSystem.exists(installed)) return installed;
  return join(cloneDir, 'plugin', 'scripts', 'te');
}

function refused(detail: string, commands: string[][] = []): AgentPluginInstallResult {
  return { ok: false, detail, commands };
}

/**
 * Install one agent plugin (M10-01, ADR-042). Gates, in order: known
 * plugin id, `confirm === true`, human principal, installable agent —
 * all before any command runs.
 */
export async function installAgentPlugin(input: AgentPluginInstallInput, deps: InstallDeps): Promise<AgentPluginInstallResult> {
  const pluginId = input.pluginId as AgentPluginId;
  if (pluginId !== 'tokeneconomizer' && pluginId !== 'egm') {
    return refused(`unknown agent plugin "${input.pluginId}"`);
  }
  if (input.confirm !== true) {
    return refused('confirmation is required before installing; nothing was installed');
  }
  const scopes = input.principalScopes ?? [];
  if (input.principalKind === undefined || input.principalKind === 'remote' || !scopes.includes('local')) {
    return refused('a human principal at the local CLI/TUI/UI is required to install agent plugins; nothing was installed');
  }

  const commands: string[][] = [];

  if (input.agent === 'claude-code') {
    if (pluginId === 'tokeneconomizer') {
      const clone = await ensureTokenEconomizerClone(deps, commands);
      if (!clone.ok) return refused(clone.detail, commands);
      const add = await runStep(deps, commands, 'claude', ['plugin', 'marketplace', 'add', clone.dir, '--scope', 'user']);
      if (!add.ok) return refused(add.detail, commands);
      const install = await runStep(deps, commands, 'claude', ['plugin', 'install', 'tokeneconomizer@tokeneconomizer', '--scope', 'user']);
      if (!install.ok) return refused(install.detail, commands);
      const propose = await runStep(deps, commands, teExecutable(deps, clone.dir), ['config', 'set', 'toolprune=propose', '--global']);
      if (!propose.ok) return refused(propose.detail, commands);
      return {
        ok: true,
        detail: `TokenEconomizer installed for Claude Code (user scope); tool pruning set to propose-only.`,
        commands,
      };
    }
    const add = await runStep(deps, commands, 'claude', ['plugin', 'marketplace', 'add', EGM_MARKETPLACE_SOURCE, '--scope', 'user']);
    if (!add.ok) return refused(add.detail, commands);
    const install = await runStep(deps, commands, 'claude', ['plugin', 'install', 'egm@egm', '--scope', 'user']);
    if (!install.ok) return refused(install.detail, commands);
    return { ok: true, detail: 'Elephant-Goldfish Model installed for Claude Code (user scope).', commands };
  }

  if (input.agent === 'opencode') {
    if (pluginId === 'egm') {
      return refused('EGM cannot be installed for OpenCode yet: no documented OpenCode install marker; nothing was installed');
    }
    const pluginsDir = configPluginsDir(deps);
    const linkPath = join(pluginsDir, 'tokeneconomizer.ts');
    if (deps.fileSystem.exists(linkPath) && !deps.fileSystem.isSymlink(linkPath)) {
      return refused(`refusing to replace the existing file ${linkPath}; nothing was changed`, commands);
    }
    const clone = await ensureTokenEconomizerClone(deps, commands);
    if (!clone.ok) return refused(clone.detail, commands);
    const targetPath = join(clone.dir, 'plugin', 'opencode', 'tokeneconomizer.ts');
    try {
      deps.fileSystem.mkdirp(pluginsDir);
      if (!deps.fileSystem.exists(linkPath)) deps.fileSystem.symlink(targetPath, linkPath);
    } catch (err) {
      return refused(`could not create the OpenCode plugin symlink: ${(err as Error).message}`, commands);
    }
    return {
      ok: true,
      detail: `TokenEconomizer linked for OpenCode (${linkPath} → ${targetPath}).`,
      commands,
    };
  }

  if (input.agent === 'codex') {
    return refused('Codex plugin install is not offered yet; nothing was installed');
  }

  return refused(`unknown agent "${input.agent}"`);
}
