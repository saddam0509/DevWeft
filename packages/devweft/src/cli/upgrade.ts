// `devweft upgrade <new-binary>` / `devweft upgrade --rollback` / `devweft upgrade` / `devweft upgrade --check` (ORC-21).
//
// With a path: installs a locally built single executable into the side-by-side
// release layout and relinks the launcher, with automatic rollback:
//   <prefix>/releases/devweft-<version>-<commit>   (immutable builds)
//   <prefix>/bin/devweft -> ../releases/<current>  (the launcher symlink)
//   <prefix>/bin/.previous                         (last target, for --rollback)
// The candidate must answer `version --json` before anything changes; the
// relink is an atomic rename of a fresh symlink; the relinked launcher must
// answer `version` again or the previous target is restored. Nothing is
// downloaded. The store is untouched here: serve takes its automatic
// pre-migration snapshot when the new build first starts.
//
// With no path (SEA builds only): downloads the latest release asset for this
// platform, verifies it against SHA256SUMS, then hands it to the existing
// side-by-side install flow. npm/source installs print the npm command.
// `--check` reports whether a newer release is available (silent when offline
// or up to date).
// Windows: symlinks need privileges there, so upgrade refuses and names the
// manual copy (ADR-023 platform difference).

import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { chmodSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readlinkSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { EXIT_FAILURE, EXIT_OK, EXIT_USAGE } from './client.ts';
export { EXIT_FAILURE, EXIT_OK };
import { sanitize } from './render.ts';
import type { CliIo } from './index.ts';
import { VERSION } from '../index.ts';
import { isSea } from 'node:sea';
import { checkForUpdate } from '../update/index.ts';
import { Platform } from '../platform/index.ts';

// HTTPS-only download targets for release assets and checksums.
const RELEASE_OWNER = 'saddam0509';
const RELEASE_REPO = 'DevWeft';
const ALLOWED_HOSTS = new Set([
  'github.com',
  'objects.githubusercontent.com',
  'release-assets.githubusercontent.com',
]);
const MAX_REDIRECTS = 5;
const DOWNLOAD_TIMEOUT_MS = 120_000;
const MAX_DOWNLOAD_BYTES = 200 * 1024 * 1024;

export interface UpgradeDeps {
  /** Run a binary with args; returns exit status and stdout. */
  run(file: string, args: string[]): { status: number; stdout: string };
  platform: NodeJS.Platform;
  fetch?: typeof fetch;
  /** True when running inside a packaged single executable (SEA). */
  isSea?: () => boolean;
  /** The running executable (Windows staging goes next to it). */
  execPath?: string;
  /** Latest release version tag (leading `v` stripped), or null when unknown. */
  latest?: () => Promise<string | null>;
}

function resolveDeps(deps: UpgradeDeps = defaultDeps): Required<UpgradeDeps> {
  const latest = deps.latest ?? defaultDeps.latest ?? (async () => null);
  return {
    run: deps.run,
    platform: deps.platform,
    fetch: deps.fetch ?? fetch,
    isSea: deps.isSea ?? (() => false),
    execPath: deps.execPath ?? process.execPath,
    latest,
  };
}

const defaultDeps: UpgradeDeps = {
  run: (file, args) => {
    const r = spawnSync(file, args, { encoding: 'utf8', timeout: 30_000 });
    return { status: r.status ?? 1, stdout: typeof r.stdout === 'string' ? r.stdout : '' };
  },
  platform: process.platform,
  isSea,
  latest: async () => (await checkForUpdate({ current: VERSION, dataDir: Platform.paths({ env: process.env }).data, fetch, now: () => 0, enabled: true }))?.latest ?? null,
};

const USAGE = 'Usage: devweft upgrade [<path-to-new-devweft-binary>] [--prefix <dir>] | devweft upgrade --rollback [--prefix <dir>] | devweft upgrade --check\n' +
  '  With no path (SEA builds): downloads the latest release asset, verifies it against SHA256SUMS, and installs it through the existing side-by-side upgrade with rollback.\n' +
  '  --check: report whether a newer release is available (silent when offline or up to date).\n' +
  '  npm/source installs: run `npm install -g devweft@latest`.\n' +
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

function parseNumeric(version: string): [number, number, number] | null {
  const match = version.match(/^v?(\d+)\.(\d+)\.(\d+)/);
  if (!match) return null;
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

/** Returns true when `a` is a newer version than `b`. */
function newerThan(a: string, b: string): boolean {
  const pa = parseNumeric(a);
  const pb = parseNumeric(b);
  if (pa === null || pb === null) return false;
  for (let i = 0; i < 3; i += 1) {
    const va = pa[i as 0 | 1 | 2];
    const vb = pb[i as 0 | 1 | 2];
    if (va !== vb) return va > vb;
  }
  return false;
}

/** Fetch `url` with HTTPS-only, allowlisted-host, bounded-redirect, timeout and size-cap enforcement. */
async function fetchBytes(url: string, fetchFn: typeof fetch): Promise<Buffer> {
  let current = url;
  for (let hops = 0; hops <= MAX_REDIRECTS; hops += 1) {
    const parsed = new URL(current);
    if (parsed.protocol !== 'https:') {
      throw new Error(`devweft upgrade: download refused: non-HTTPS URL "${sanitize(current)}"`);
    }
    if (!ALLOWED_HOSTS.has(parsed.hostname)) {
      throw new Error(`devweft upgrade: download refused: host not allowed "${sanitize(parsed.hostname)}"`);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), DOWNLOAD_TIMEOUT_MS);
    let res: Response;
    try {
      res = await fetchFn(current, { redirect: 'manual', signal: controller.signal });
    } finally {
      clearTimeout(timer);
    }
    const location = res.headers.get('location');
    if (location !== null && (res.status === 301 || res.status === 302 || res.status === 303 || res.status === 307 || res.status === 308)) {
      if (hops === MAX_REDIRECTS) {
        throw new Error('devweft upgrade: download refused: too many redirects');
      }
      current = new URL(location, current).href;
      continue;
    }
    if (!res.ok) {
      throw new Error(`devweft upgrade: download refused: HTTP ${res.status}`);
    }
    const body = res.body;
    if (body === null) {
      throw new Error('devweft upgrade: download refused: empty body');
    }
    const reader = body.getReader();
    const chunks: Buffer[] = [];
    let total = 0;
    // eslint-disable-next-line no-constant-condition
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      const buf = Buffer.from(value as Uint8Array);
      total += buf.length;
      if (total > MAX_DOWNLOAD_BYTES) {
        throw new Error('devweft upgrade: download refused: body exceeds 200 MB cap');
      }
      chunks.push(buf);
    }
    return Buffer.concat(chunks);
  }
  throw new Error('devweft upgrade: download refused: too many redirects');
}

/** Return the SHA256 hash recorded for `fileName` in a SHA256SUMS text, or null when absent. */
function sha256sumsHash(sumsText: string, fileName: string): string | null {
  for (const line of sumsText.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (trimmed === '') continue;
    const parts = trimmed.split(/\s+/);
    if (parts.length < 2) continue;
    const name = parts[parts.length - 1] ?? '';
    const stripped = name.startsWith('*') ? name.slice(1) : name;
    if (stripped === fileName) return parts[0] ?? null;
  }
  return null;
}

export async function runUpgradeCommand(args: string[], io: CliIo, deps: UpgradeDeps = defaultDeps): Promise<number> {
  const d = resolveDeps(deps);
  let prefix = join(homedir(), '.local', 'opt', 'devweft');
  let rollback = false;
  let check = false;
  let source: string | undefined;
  for (let i = 0; i < args.length; i += 1) {
    const a = args[i] as string;
    if (a === '--rollback') rollback = true;
    else if (a === '--check') check = true;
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

  if (check) {
    const latest = await d.latest();
    if (latest === null) io.stdout(`DevWeft ${VERSION}: could not reach GitHub to check for a newer release.\n`);
    else if (newerThan(latest, VERSION)) io.stdout(`DevWeft ${latest} is available (you have ${VERSION}). Run: devweft upgrade\n`);
    else io.stdout(`DevWeft ${VERSION} is up to date.\n`);
    return EXIT_OK;
  }

  // No path: one-step download update flow.
  if (source === undefined && !rollback) {
    if (!d.isSea()) {
      // npm or source install: no download, just name the command.
      io.stdout('npm install -g devweft@latest\n');
      return EXIT_OK;
    }
    return await runDownloadUpdate(io, d, prefix);
  }

  if (d.platform === 'win32') {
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
  const probe = d.run(source, ['version', '--json']);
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
  const chk = d.run(launcher, ['version']);
  if (chk.status !== 0) {
    if (before !== null) relink(binDir, before);
    io.stderr(`devweft upgrade: the new build failed \`devweft version\`; rolled back${before !== null ? ` to ${sanitize(basename(before))}` : ''}\n`);
    return EXIT_FAILURE;
  }
  if (before !== null) writeFileSync(previousFile, `${before}\n`);
  io.stdout(`devweft upgrade: ${before !== null ? `${sanitize(basename(before))} -> ` : ''}${name}\n`);
  io.stdout('devweft upgrade: restart a running controller to use it (devweft stop && devweft start); undo with devweft upgrade --rollback\n');
  return EXIT_OK;
}

/** Download, verify and install the latest release asset for this platform. */
async function runDownloadUpdate(io: CliIo, d: Required<UpgradeDeps>, prefix: string): Promise<number> {
  const latest = await d.latest();
  if (latest === null) {
    io.stderr('devweft upgrade: could not determine the latest release\n');
    return EXIT_FAILURE;
  }
  if (!newerThan(latest, VERSION)) {
    io.stdout(`DevWeft ${VERSION} is up to date.\n`);
    return EXIT_OK;
  }

  const platform = d.platform;
  if (platform === 'darwin') {
    io.stderr('devweft upgrade: macOS updates are not supported; download the release manually from https://github.com/saddam0509/DevWeft/releases\n');
    return EXIT_FAILURE;
  }

  const assetName = platform === 'win32' ? 'devweft-windows-x64.exe' : 'devweft-linux-x64';
  const baseUrl = `https://github.com/${RELEASE_OWNER}/${RELEASE_REPO}/releases/download/v${latest}`;
  const assetUrl = `${baseUrl}/${assetName}`;
  const sumsUrl = `${baseUrl}/SHA256SUMS`;

  let asset: Buffer;
  let sums: string;
  try {
    asset = await fetchBytes(assetUrl, d.fetch);
    sums = (await fetchBytes(sumsUrl, d.fetch)).toString('utf8');
  } catch (err) {
    io.stderr(`${err instanceof Error ? err.message : String(err)}\n`);
    return EXIT_FAILURE;
  }

  const expected = sha256sumsHash(sums, assetName);
  if (expected === null) {
    io.stderr(`devweft upgrade: download refused: no SHA256SUMS line for ${sanitize(assetName)}\n`);
    return EXIT_FAILURE;
  }
  const actual = createHash('sha256').update(asset).digest('hex');
  if (actual !== expected) {
    io.stderr('devweft upgrade: download refused: checksum does not match SHA256SUMS\n');
    return EXIT_FAILURE;
  }

  if (platform === 'win32') {
    // Stage a verified devweft-new.exe next to the running executable; never
    // overwrite the running exe (file locked on Windows). The user performs
    // the swap.
    const exeDir = dirname(d.execPath);
    const staged = join(exeDir, 'devweft-new.exe');
    writeFileSync(staged, asset);
    io.stdout(`devweft upgrade: verified ${sanitize(assetName)} staged as ${sanitize(staged)}\n`);
    io.stdout('devweft upgrade: stop the controller (devweft stop), replace devweft.exe with devweft-new.exe, then start again (devweft start).\n');
    return EXIT_OK;
  }

  // Linux: write to a temp dir, chmod, hand to the existing install flow.
  const tmpDir = mkdtempSync(join(tmpdir(), 'devweft-upgrade-'));
  const assetPath = join(tmpDir, assetName);
  try {
    writeFileSync(assetPath, asset);
    chmodSync(assetPath, 0o755);
    return await runUpgradeCommand([assetPath, '--prefix', prefix], io, d);
  } finally {
    rmSync(tmpDir, { recursive: true, force: true });
  }
}
