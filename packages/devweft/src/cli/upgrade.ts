// `devweft upgrade <new-binary>` / `devweft upgrade --rollback` (ORC-21).
//
// Installs a locally built single executable into the side-by-side release
// layout and relinks the launcher, with automatic rollback:
//   <prefix>/releases/devweft-<version>-<commit>   (immutable builds)
//   <prefix>/bin/devweft -> ../releases/<current>  (the launcher symlink)
//   <prefix>/bin/.previous                         (last target, for --rollback)
// The candidate must answer `version --json` before anything changes; the
// relink is an atomic rename of a fresh symlink; the relinked launcher must
// answer `version` again or the previous target is restored. Nothing is
// downloaded. The store is untouched here: serve takes its automatic
// pre-migration snapshot when the new build first starts.
// Windows: symlinks need privileges there, so upgrade refuses and names the
// manual copy (ADR-023 platform difference).

import { spawnSync } from 'node:child_process';
import { chmodSync, copyFileSync, existsSync, mkdirSync, readFileSync, readlinkSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, join, resolve } from 'node:path';
import { EXIT_FAILURE, EXIT_OK, EXIT_USAGE } from './client.ts';
import { sanitize } from './render.ts';
import type { CliIo } from './index.ts';

export interface UpgradeDeps {
  /** Run a binary with args; returns exit status and stdout. */
  run(file: string, args: string[]): { status: number; stdout: string };
  platform: NodeJS.Platform;
}

const defaultDeps: UpgradeDeps = {
  run: (file, args) => {
    const r = spawnSync(file, args, { encoding: 'utf8', timeout: 30_000 });
    return { status: r.status ?? 1, stdout: typeof r.stdout === 'string' ? r.stdout : '' };
  },
  platform: process.platform,
};

const USAGE = 'Usage: devweft upgrade <path-to-new-devweft-binary> [--prefix <dir>] | devweft upgrade --rollback [--prefix <dir>]\n' +
  '  Installs the build into <prefix>/releases, relinks <prefix>/bin/devweft, verifies it, and rolls back on failure.\n' +
  '  Default prefix: ~/.local/opt/devweft. Restart a running controller afterwards (devweft stop && devweft start).';

function relink(binDir: string, target: string): void {
  const link = join(binDir, 'devweft');
  const tmp = join(binDir, `.devweft.${process.pid}.tmp`);
  rmSync(tmp, { force: true });
  symlinkSync(target, tmp);
  renameSync(tmp, link); // atomic replace on POSIX
}

function currentTarget(binDir: string): string | null {
  try { return readlinkSync(join(binDir, 'devweft')); } catch { return null; }
}

export async function runUpgradeCommand(args: string[], io: CliIo, deps: UpgradeDeps = defaultDeps): Promise<number> {
  let prefix = join(homedir(), '.local', 'opt', 'devweft');
  let rollback = false;
  let source: string | undefined;
  for (let i = 0; i < args.length; i += 1) {
    const a = args[i] as string;
    if (a === '--rollback') rollback = true;
    else if (a === '--prefix') {
      const v = args[i + 1];
      if (v === undefined) { io.stderr(`${USAGE}\n`); return EXIT_USAGE; }
      prefix = resolve(v);
      i += 1;
    } else if (a === '--help' || a === '-h') { io.stdout(`${USAGE}\n`); return EXIT_OK; }
    else if (a.startsWith('--')) { io.stderr(`devweft upgrade: unknown option "${sanitize(a)}"\n${USAGE}\n`); return EXIT_USAGE; }
    else if (source === undefined) source = resolve(a);
    else { io.stderr(`${USAGE}\n`); return EXIT_USAGE; }
  }
  if (deps.platform === 'win32') {
    io.stderr('devweft upgrade: not supported on Windows (symlinks need privileges); copy the new devweft.exe over the old one while the controller is stopped.\n');
    return EXIT_FAILURE;
  }
  const binDir = join(prefix, 'bin');
  const releases = join(prefix, 'releases');
  const previousFile = join(binDir, '.previous');
  const launcher = join(binDir, 'devweft');

  if (rollback) {
    if (source !== undefined) { io.stderr(`${USAGE}\n`); return EXIT_USAGE; }
    const prev = existsSync(previousFile) ? readFileSync(previousFile, 'utf8').trim() : '';
    if (prev === '' || !existsSync(resolve(binDir, prev))) {
      io.stderr('devweft upgrade --rollback: no previous release recorded\n');
      return EXIT_FAILURE;
    }
    const now = currentTarget(binDir);
    relink(binDir, prev);
    if (now !== null) writeFileSync(previousFile, `${now}\n`);
    io.stdout(`devweft upgrade: rolled back to ${sanitize(basename(prev))}\n`);
    return EXIT_OK;
  }

  if (source === undefined) { io.stderr(`${USAGE}\n`); return EXIT_USAGE; }
  if (!existsSync(source)) { io.stderr(`devweft upgrade: ${sanitize(source)} does not exist\n`); return EXIT_FAILURE; }
  // 1. The candidate must run and identify itself before anything changes.
  const probe = deps.run(source, ['version', '--json']);
  let version = '';
  let commit = '';
  try {
    const parsed = JSON.parse(probe.stdout.trim()) as { devweft?: unknown; commit?: unknown };
    version = typeof parsed.devweft === 'string' ? parsed.devweft : '';
    commit = typeof parsed.commit === 'string' ? parsed.commit : '';
  } catch { /* handled below */ }
  if (probe.status !== 0 || !/^[0-9A-Za-z.+-]+$/.test(version) || (commit !== '' && !/^[0-9a-f]{4,40}$/i.test(commit))) {
    io.stderr(`devweft upgrade: ${sanitize(source)} did not answer \`version --json\` as a devweft build; nothing changed\n`);
    return EXIT_FAILURE;
  }
  // Unstamped builds get a time suffix so two builds never share a name.
  const name = `devweft-${version}-${commit !== '' ? commit : `local${Date.now()}`}`;
  const dest = join(releases, name);
  mkdirSync(releases, { recursive: true });
  mkdirSync(binDir, { recursive: true });
  if (!existsSync(dest)) {
    const tmp = `${dest}.${process.pid}.tmp`;
    copyFileSync(source, tmp);
    chmodSync(tmp, 0o755);
    renameSync(tmp, dest);
  }
  const before = currentTarget(binDir);
  const target = join('..', 'releases', name);
  if (before === target) {
    io.stdout(`devweft upgrade: ${name} is already current\n`);
    return EXIT_OK;
  }
  // 2. Relink, then 3. verify through the launcher; roll back on failure.
  relink(binDir, target);
  const check = deps.run(launcher, ['version']);
  if (check.status !== 0) {
    if (before !== null) relink(binDir, before);
    io.stderr(`devweft upgrade: the new build failed \`devweft version\`; rolled back${before !== null ? ` to ${sanitize(basename(before))}` : ''}\n`);
    return EXIT_FAILURE;
  }
  if (before !== null) writeFileSync(previousFile, `${before}\n`);
  io.stdout(`devweft upgrade: ${before !== null ? `${sanitize(basename(before))} -> ` : ''}${name}\n`);
  io.stdout('devweft upgrade: restart a running controller to use it (devweft stop && devweft start); undo with devweft upgrade --rollback\n');
  return EXIT_OK;
}
