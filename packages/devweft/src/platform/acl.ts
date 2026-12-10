// Windows owner-only ACLs for the data roots (ADR-032, #74). Node has no
// ACL API and no dependency is approved, so the guarantee is applied with
// the built-in `icacls.exe` at its absolute System32 path (never PATH),
// always as an argv array through an injectable runner (no shell). Every
// failure is returned as a structured result — never silent.
import { spawnSync } from 'node:child_process';
import { win32 } from 'node:path';
import type { AclApplyResult, AclCheckResult, CommandRunner, OwnerOnlyDirCheck } from './types.ts';

const p = win32;

function nonEmpty(value: string | undefined): string | undefined {
  return value === undefined || value === '' ? undefined : value;
}

/** `%SystemRoot%\System32\<name>`; SystemRoot from env, `C:\Windows` fallback. */
export function system32Path(name: string, env: Readonly<Record<string, string | undefined>>): string {
  const root = nonEmpty(env.SystemRoot);
  const base = root !== undefined && p.isAbsolute(root) ? root : 'C:\\Windows';
  return p.join(base, 'System32', name);
}

const defaultRunner: CommandRunner = (file, args) => {
  try {
    const r = spawnSync(file, [...args], { encoding: 'utf8', shell: false, windowsHide: true, timeout: 30_000 });
    if (r.error) return { status: -1, stdout: '', stderr: r.error.message };
    return { status: typeof r.status === 'number' ? r.status : -1, stdout: r.stdout ?? '', stderr: r.stderr ?? '' };
  } catch (err) {
    return { status: -1, stdout: '', stderr: err instanceof Error ? err.message : String(err) };
  }
};

function runnerOf(opts?: { runner?: CommandRunner | undefined }): CommandRunner {
  return opts?.runner ?? defaultRunner;
}

function envOf(opts?: { env?: Readonly<Record<string, string | undefined>> | undefined }): Readonly<Record<string, string | undefined>> {
  return opts?.env ?? process.env;
}

/**
 * Current user as `DOMAIN\user` (or bare `user`): `whoami` at its absolute
 * System32 path first, then the USERDOMAIN/USERNAME env fallback. Returns
 * undefined when neither yields a name — callers must not guess a grant.
 */
export function currentWindowsUser(opts?: { runner?: CommandRunner | undefined; env?: Readonly<Record<string, string | undefined>> | undefined }): string | undefined {
  const runner = runnerOf(opts);
  const env = envOf(opts);
  const r = runner(system32Path('whoami.exe', env), []);
  const out = (r.stdout ?? '').split(/\r?\n/).map((l) => l.trim()).find((l) => l !== '');
  if (r.status === 0 && out !== undefined && out !== '' && !/\s/.test(out)) return out;
  const domain = nonEmpty(env.USERDOMAIN);
  const name = nonEmpty(env.USERNAME);
  if (name === undefined) return undefined;
  return domain === undefined ? name : `${domain}\\${name}`;
}

/**
 * Apply the owner-only ACL to one directory: remove inheritance and grant
 * only the current user full control, recursively, so children created
 * later inherit owner-only. The result is then read back before success
 * is reported: `/inheritance:r /grant:r` does not remove unrelated
 * explicit ACEs on a pre-existing root, so a surviving extra grant is a
 * precise reported failure — never a silent rewrite of that entry. Any
 * failure is reported, never thrown.
 */
export function applyOwnerOnlyAcl(dir: string, opts?: { runner?: CommandRunner | undefined; env?: Readonly<Record<string, string | undefined>> | undefined }): AclApplyResult {
  const runner = runnerOf(opts);
  const env = envOf(opts);
  const user = currentWindowsUser({ runner, env });
  if (user === undefined) {
    return { ok: false, detail: `owner-only ACL for ${dir} not applied: current user undeterminable (whoami failed and USERNAME unset)` };
  }
  const r = runner(system32Path('icacls.exe', env), [dir, '/inheritance:r', '/grant:r', `${user}:(OI)(CI)F`]);
  if (r.status !== 0) {
    const why = (r.stderr ?? '').trim() || (r.stdout ?? '').trim() || `exit ${r.status}`;
    return { ok: false, detail: `owner-only ACL for ${dir} not applied for ${user}: ${why}` };
  }
  const verify = checkOwnerOnlyPath(dir, { runner, env, requireNoInherited: true });
  if (!verify.ok) {
    return {
      ok: false,
      detail: `owner-only ACL for ${dir} not verified for ${user}: extra or inherited access remains (${verify.problems.join('; ')})`,
    };
  }
  return { ok: true };
}

// Machine-administration principals: `icacls /inheritance:r /grant:r` does
// not remove pre-existing entries for them on every build. They are
// tolerated (documented here and in the design); every other extra
// principal fails the check.
const TOLERATED = new Set(['nt authority\\system', 'builtin\\administrators']);

interface Ace {
  principal: string;
  flags: string;
  deny: boolean;
  inherited: boolean;
}

/**
 * Parse `icacls <dir>` output into allow/deny ACEs. ACE lines look like
 * `PRINCIPAL:(FLAGS)PERMS`; the first ACE line carries the queried path
 * as a prefix (`<dir> PRINCIPAL:...`, possibly quoted) and the
 * "Successfully processed" trailer is not an ACE line. Principal names
 * never contain a colon, so the first colon after any path prefix splits
 * principal from permissions.
 */
export function parseIcaclsOutput(text: string, dir?: string): Ace[] {
  const aces: Ace[] = [];
  for (const rawLine of text.split(/\r?\n/)) {
    let line = rawLine.trim();
    if (line === '' || /^successfully processed/i.test(line)) continue;
    // The ACE is the first `:(` in the line (a drive-letter colon in a
    // path prefix like `C:\dir` is never followed by `(`). Everything
    // before it is an optional path prefix plus the principal.
    const aceAt = line.indexOf(':(');
    if (aceAt < 0) continue;
    let principal = line.slice(0, aceAt).trim();
    let rest = line.slice(aceAt + 1);
    // Strip a path prefix: the exact queried dir (optional quotes) wins;
    // otherwise a leading path-like token (`C:\dir`, `\\share\dir`).
    const stripDir = (text: string): string => {
      if (dir === undefined || dir === '') return text;
      const lower = text.toLowerCase();
      const quoted = `"${dir.toLowerCase()}"`;
      if (lower.startsWith(quoted)) return text.slice(quoted.length).trim();
      if (lower.startsWith(dir.toLowerCase())) return text.slice(dir.length).trim();
      return text;
    };
    principal = stripDir(principal);
    if (principal.startsWith('"')) {
      const endQuote = principal.indexOf('"', 1);
      if (endQuote >= 0) principal = principal.slice(endQuote + 1).trim();
    } else if (/^(?:[A-Za-z]:\\|\\\\|\\)/.test(principal)) {
      const firstSpace = principal.indexOf(' ');
      if (firstSpace > 0) principal = principal.slice(firstSpace + 1).trim();
    }
    if (principal === '' || !rest.startsWith('(')) continue;
    // All leading parenthesised groups are flags: (OI)(CI)(I)(F) means
    // object+container inherit, this ACE itself is inherited, full perm.
    const groups: string[] = [];
    while (rest.startsWith('(')) {
      const close = rest.indexOf(')');
      if (close < 0) break;
      groups.push(rest.slice(1, close));
      rest = rest.slice(close + 1);
    }
    if (groups.length === 0) continue;
    const deny = groups.some((g) => g === 'D');
    aces.push({ principal, flags: groups.join(''), deny, inherited: groups.some((g) => g === 'I') });
  }
  return aces;
}

function isInherited(ace: Ace): boolean {
  return ace.inherited;
}

/**
 * Read the ACL of `target` back with `icacls` and confirm only the current
 * user (plus tolerated SYSTEM/Administrators) has access. Deny ACEs are
 * ignored — they grant nobody access. Returns every precise problem.
 *
 * `requireNoInherited` is true for a root directory, whose ACL
 * `ensureRoots` created with inheritance removed, so any inherited ACE
 * proves the guarantee was never applied. It is false for a guarded file
 * inside such a root: its normal ACEs ARE inherited from the owner-only
 * directory (that inheritance is precisely what protects it), so only the
 * effective principal set is judged — an explicit extra grant on the file
 * itself (independent of the directory) still fails. The caller checks
 * the containing directory separately, so inherited-from-root entries
 * cannot smuggle an unprotected root past either check.
 */
export function checkOwnerOnlyPath(
  target: string,
  opts?: { runner?: CommandRunner | undefined; env?: Readonly<Record<string, string | undefined>> | undefined; requireNoInherited?: boolean | undefined },
): AclCheckResult {
  const runner = runnerOf(opts);
  const env = envOf(opts);
  const user = currentWindowsUser({ runner, env });
  if (user === undefined) {
    return { ok: false, problems: [`cannot determine current user for ${target} (whoami failed and USERNAME unset)`] };
  }
  const r = runner(system32Path('icacls.exe', env), [target]);
  if (r.status !== 0) {
    const why = (r.stderr ?? '').trim() || (r.stdout ?? '').trim() || `exit ${r.status}`;
    return { ok: false, problems: [`cannot read ACL of ${target}: ${why}`] };
  }
  const aces = parseIcaclsOutput(r.stdout ?? '', target);
  if (aces.length === 0) {
    return { ok: false, problems: [`no ACEs parsed from icacls output for ${target}`] };
  }
  const problems: string[] = [];
  const userKey = user.toLowerCase();
  let userSeen = false;
  for (const ace of aces) {
    if (ace.deny) continue;
    const key = ace.principal.toLowerCase();
    if (opts?.requireNoInherited === true && isInherited(ace)) {
      problems.push(`inherited ACE on ${target}: ${ace.principal} (${ace.flags}) — inheritance not removed`);
    }
    if (key === userKey) {
      userSeen = true;
    } else if (!TOLERATED.has(key)) {
      problems.push(`extra principal on ${target}: ${ace.principal}`);
    }
  }
  if (!userSeen) problems.push(`current user ${user} has no access entry on ${target}`);
  return { ok: problems.length === 0, problems };
}

/** Read a root directory's ACL back: inheritance must have been removed. */
export function checkOwnerOnlyDir(dir: string, opts?: { runner?: CommandRunner | undefined; env?: Readonly<Record<string, string | undefined>> | undefined }): AclCheckResult {
  return checkOwnerOnlyPath(dir, { ...opts, requireNoInherited: true });
}

/**
 * Guarded-file verdict (M8-02 follow-up): the file's own ACL AND its
 * containing directory's ACL must both be owner-only. The file check
 * judges the effective principal set (inherited-from-root ACEs are the
 * protection itself); the directory check additionally requires that its
 * inheritance was removed. An independently permissive explicit ACE on
 * the file therefore fails even under an owner-only root.
 */
export function checkOwnerOnlyFileAcl(
  file: string,
  dir?: string | { runner?: CommandRunner | undefined; env?: Readonly<Record<string, string | undefined>> | undefined } | undefined,
  opts?: { runner?: CommandRunner | undefined; env?: Readonly<Record<string, string | undefined>> | undefined } | undefined,
): AclCheckResult {
  const dirPath = typeof dir === 'string' ? dir : p.dirname(file);
  const runOpts = typeof dir === 'string' || dir === undefined ? opts : dir;
  const fileResult = checkOwnerOnlyPath(file, runOpts);
  if (!fileResult.ok) return fileResult;
  const dirResult = checkOwnerOnlyPath(dirPath, { ...runOpts, requireNoInherited: true });
  return { ok: dirResult.ok, problems: dirResult.problems };
}

/** Default per-path check for a guarded file's effective ACL. */
export const defaultOwnerOnlyPathCheck: OwnerOnlyDirCheck = (target) => {
  const r = checkOwnerOnlyPath(target);
  return { ok: r.ok, problems: r.problems };
};

/** Default per-path check used by models/doctor on Windows (directory). */
export const defaultOwnerOnlyDirCheck: OwnerOnlyDirCheck = (target) => {
  const r = checkOwnerOnlyPath(target, { requireNoInherited: true });
  return { ok: r.ok, problems: r.problems };
};

/** Default guarded-file check: file ACL and containing-directory ACL. */
export const defaultOwnerOnlyFileCheck: OwnerOnlyDirCheck = (target) => {
  const dir = p.dirname(target);
  const r = checkOwnerOnlyFileAcl(target, dir);
  return { ok: r.ok, problems: r.problems };
};
