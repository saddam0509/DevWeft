// Agent plugin install (M10-01, ADR-042): consent- and human-gated,
// argv arrays only, stop-at-first-failure. TokenEconomizer installs
// from a local clone DevWeft makes at a pinned commit into its data
// root (`git clone` + `git checkout`, never upstream install scripts);
// EGM installs the same way, from its pinned local clone (M10-02).
// OpenCode installs by
// creating the plugin symlink only after confirmation. Every argv
// array actually run is returned for the record.

import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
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

/** Pinned EGM commit: the `v0.2.0` peeled commit (tag object `7b3598e…`), verified with `git ls-remote --tags` (M10-02, ADR-042). */
export const EGM_PINNED_COMMIT = '95a088f4348798a1e0053d026d27d9b4b81ec613';

/** EGM upstream repository (Apache-2.0, google/elephant-goldfish-model). */
export const EGM_REPO_URL = 'https://github.com/google/elephant-goldfish-model';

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

/** Directory of the pinned EGM clone under the data root (M10-02, ADR-042). */
export function egmCloneDir(dataRoot: string): string {
  return join(dataRoot, 'agent-plugins', 'egm');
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

/** Ensure the pinned EGM clone exists; records argv actually run. Mirrors the TE pin. */
export async function ensureEgmClone(deps: InstallDeps, commands: string[][]): Promise<{ ok: boolean; detail: string; dir: string }> {
  const dir = egmCloneDir(deps.dataRoot);
  if (!deps.fileSystem.exists(dir)) {
    const clone = await runStep(deps, commands, 'git', ['clone', EGM_REPO_URL, dir]);
    if (!clone.ok) return { ok: false, detail: clone.detail, dir };
  }
  // Always pin: an existing clone (or one left by a failed checkout) must not run unreviewed code.
  const checkout = await runStep(deps, commands, 'git', ['-C', dir, 'checkout', EGM_PINNED_COMMIT]);
  if (!checkout.ok) return { ok: false, detail: checkout.detail, dir };
  return { ok: true, detail: '', dir };
}

/** `te` executable for the propose-only step: installed launcher first, else the clone. */
function teExecutable(deps: InstallDeps, cloneDir: string): string {
  const installed = join(deps.homeDir, '.tokeneconomizer', 'bin', 'te');
  if (deps.fileSystem.exists(installed)) return installed;
  return join(cloneDir, 'plugin', 'scripts', 'te');
}

/** First line of the generated OpenCode plugin pointer (symlink fallback). */
export const OPENCODE_PLUGIN_POINTER_MARKER = '// Generated by DevWeft: TokenEconomizer OpenCode plugin pointer (symlink fallback).';

/**
 * OpenCode loads only top-level files from its plugins folder. A copied plugin
 * file resolves its dispatcher at `../scripts`, which is missing there, so the
 * fallback writes a pointer module that re-exports the pinned clone's plugin
 * with its own directory, scripts and package paths.
 */
export function opencodePluginPointerContent(targetPath: string): string {
  return [
    OPENCODE_PLUGIN_POINTER_MARKER,
    '// The pinned clone stays the single source; paths resolve inside the clone.',
    `export { default } from ${JSON.stringify(pathToFileURL(targetPath).href)};`,
    '',
  ].join('\n');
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
    const clone = await ensureEgmClone(deps, commands);
    if (!clone.ok) return refused(clone.detail, commands);
    const add = await runStep(deps, commands, 'claude', ['plugin', 'marketplace', 'add', clone.dir, '--scope', 'user']);
    if (!add.ok) return refused(add.detail, commands);
    const install = await runStep(deps, commands, 'claude', ['plugin', 'install', 'egm@egm', '--scope', 'user']);
    if (!install.ok) return refused(install.detail, commands);
    return { ok: true, detail: 'Elephant-Goldfish Model installed for Claude Code (user scope) from the pinned local clone.', commands };
  }

  if (input.agent === 'opencode') {
    if (pluginId === 'egm') {
      return refused('EGM cannot be installed for OpenCode yet: no documented OpenCode install marker; nothing was installed');
    }
    const pluginsDir = configPluginsDir(deps);
    const linkPath = join(pluginsDir, 'tokeneconomizer.ts');
    const exists = deps.fileSystem.exists(linkPath);
    const isSymlink = exists && deps.fileSystem.isSymlink(linkPath);
    const ownPointer = exists && !isSymlink
      && (deps.fileSystem.readFile(linkPath) ?? '').startsWith(OPENCODE_PLUGIN_POINTER_MARKER);
    if (exists && !isSymlink && !ownPointer) {
      return refused(`refusing to replace the existing file ${linkPath}; nothing was changed`, commands);
    }
    const clone = await ensureTokenEconomizerClone(deps, commands);
    if (!clone.ok) return refused(clone.detail, commands);
    const targetPath = join(clone.dir, 'plugin', 'opencode', 'tokeneconomizer.ts');
    let pointer = false;
    try {
      deps.fileSystem.mkdirp(pluginsDir);
      if (!exists) {
        try {
          deps.fileSystem.symlink(targetPath, linkPath);
        } catch (symErr) {
          // Windows without Developer Mode or admin refuses symlinks with EPERM.
          if ((symErr as NodeJS.ErrnoException).code !== 'EPERM') throw symErr;
          deps.fileSystem.writeFile(linkPath, opencodePluginPointerContent(targetPath));
          pointer = true;
        }
      } else if (!isSymlink) {
        // Our own pointer from an earlier fallback install: refresh its target path.
        deps.fileSystem.writeFile(linkPath, opencodePluginPointerContent(targetPath));
        pointer = true;
      }
    } catch (err) {
      return refused(`could not create the OpenCode plugin file: ${(err as Error).message}`, commands);
    }
    return {
      ok: true,
      detail: pointer
        ? `TokenEconomizer installed for OpenCode. The system refused a link here (Windows needs Developer Mode for links), so a small pointer file at ${linkPath} loads it instead; nothing else to do.`
        : `TokenEconomizer linked for OpenCode (${linkPath} → ${targetPath}).`,
      commands,
    };
  }

  if (input.agent === 'codex') {
    return refused('Codex plugin install is not offered yet; nothing was installed');
  }

  return refused(`unknown agent "${input.agent}"`);
}
