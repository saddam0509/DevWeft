// Antigravity trusts exact folders only (settings.json `trustedWorkspaces`), so every new
// session worktree would stop at its trust prompt. Owner decision 2026-12-24: when the
// person already trusted the project's main folder, DevWeft adds the worktree it created.
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

export function agySettingsPath(home: string): string {
  return join(home, '.gemini', 'antigravity-cli', 'settings.json');
}

/**
 * Add `worktree` to Antigravity's trusted list when `projectRoot` is already on it.
 * Returns true when the list was changed. Never creates the file and never trusts a
 * folder whose project the person has not trusted; an unreadable file is left alone.
 */
export function trustAgyWorktree(settingsFile: string, projectRoot: string, worktree: string): boolean {
  if (!existsSync(settingsFile)) return false;
  let data: Record<string, unknown>;
  try {
    const parsed: unknown = JSON.parse(readFileSync(settingsFile, 'utf8'));
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) return false;
    data = parsed as Record<string, unknown>;
  } catch { return false; }
  const list = data['trustedWorkspaces'];
  if (!Array.isArray(list) || !list.every((x) => typeof x === 'string')) return false;
  const trusted = (list as string[]).map((p) => resolve(p));
  const wt = resolve(worktree);
  if (!trusted.includes(resolve(projectRoot)) || trusted.includes(wt)) return false;
  data['trustedWorkspaces'] = [...(list as string[]), wt];
  const tmp = `${settingsFile}.devweft-tmp`;
  writeFileSync(tmp, `${JSON.stringify(data, null, 2)}\n`, { mode: 0o600 });
  renameSync(tmp, settingsFile);
  return true;
}
