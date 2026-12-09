// Doctor registry and report (ADR-032, ADR-023, ADR-035). Modules register
// checks and outbound destinations; doctor() assembles the read-only report
// the `devweft doctor` CLI (M1-11) renders. No network code lives here.
import { readFileSync } from 'node:fs';
import { arch as hostArch, platform as hostPlatform, release as hostRelease } from 'node:os';
import { posix } from 'node:path';
import { resolvePaths } from './roots.ts';
import type { DataRoots, DoctorCheck, DoctorCheckResult, DoctorInput, DoctorReport, Unregister } from './types.ts';

const checkRegistry = new Map<string, DoctorCheck>();
const destinationCounts = new Map<string, number>();

/** Register a doctor check. Throws on empty id, non-function run, or duplicate id. */
export function registerDoctorCheck(check: DoctorCheck): Unregister {
  if (!check || typeof check.id !== 'string' || check.id === '') {
    throw new Error('doctor check id must be a non-empty string');
  }
  if (typeof check.run !== 'function') {
    throw new Error(`doctor check "${check.id}" must provide a run() function`);
  }
  if (checkRegistry.has(check.id)) {
    throw new Error(`doctor check "${check.id}" is already registered`);
  }
  checkRegistry.set(check.id, check);
  return () => {
    if (checkRegistry.get(check.id) === check) checkRegistry.delete(check.id);
  };
}

/** Register one configured outbound destination (ADR-035). Set semantics. */
export function registerOutboundDestination(destination: string): Unregister {
  if (typeof destination !== 'string' || destination === '') {
    throw new Error('outbound destination must be a non-empty string');
  }
  destinationCounts.set(destination, (destinationCounts.get(destination) ?? 0) + 1);
  return () => {
    const count = destinationCounts.get(destination) ?? 0;
    if (count <= 1) destinationCounts.delete(destination);
    else destinationCounts.set(destination, count - 1);
  };
}

/** ADR-023 support gate. Returns a refusal message, or undefined when supported. */
export function unsupportedReason(platform: string, arch: string, release: string): string | undefined {
  if (['ia32', 'arm', 'ppc64', 's390', 's390x'].includes(arch)) {
    return `unsupported platform: ${platform}/${arch} (32-bit and legacy architectures are not supported, ADR-023)`;
  }
  if (platform === 'win32') {
    const major = Number.parseInt(release.split('.')[0] ?? '', 10);
    if (!Number.isNaN(major) && major < 10) {
      return `unsupported platform: Windows release ${release} is below Windows 10 (ADR-023)`;
    }
  }
  if (platform === 'darwin') {
    // Darwin kernel major: 22 = macOS 13, 23 = macOS 14. ADR-023 refuses <13.5.
    const [majorRaw, minorRaw] = release.split('.');
    const major = Number.parseInt(majorRaw ?? '', 10);
    const minor = Number.parseInt(minorRaw ?? '', 10);
    if ((!Number.isNaN(major) && major < 22) || (major === 22 && !Number.isNaN(minor) && minor < 6)) {
      return `unsupported platform: macOS (Darwin ${release}) is below macOS 13.5 (ADR-023)`;
    }
  }
  return undefined;
}

const NETWORK_FSTYPES = new Set(['nfs', 'nfs4', 'cifs', 'smbfs', 'afp']);

/** Parse /proc/mounts text: true when `path` is under a network-fstype mount. */
export function mountsTextHasNetworkFs(mountsText: string, path: string): boolean {
  let bestMount = '';
  let bestFstype = '';
  for (const line of mountsText.split('\n')) {
    const fields = line.split(/\s+/);
    const mountpoint = fields[1];
    const fstype = fields[2];
    if (mountpoint === undefined || fstype === undefined) continue;
    // /proc/mounts escapes spaces etc. as \040; unescape for comparison.
    const mp = mountpoint.replace(/\\(\d{3})/g, (_, oct) => String.fromCharCode(Number.parseInt(oct, 8)));
    if ((path === mp || path.startsWith(`${mp}/`)) && mp.length > bestMount.length) {
      bestMount = mp;
      bestFstype = fstype;
    }
  }
  return NETWORK_FSTYPES.has(bestFstype);
}

function defaultNetworkProbe(input: DoctorInput, path: string): boolean {
  if ((input.platform ?? hostPlatform()) !== 'linux') return false;
  let text = input.mountsText;
  if (text === undefined) {
    try {
      text = readFileSync('/proc/mounts', 'utf8');
    } catch {
      return false;
    }
  }
  return mountsTextHasNetworkFs(text, path);
}

function isWsl2MountPath(path: string): boolean {
  return /^\/mnt\/[a-zA-Z]\//.test(path) || /^\/mnt\/[a-zA-Z]$/.test(path);
}

function collectWarnings(input: DoctorInput, roots: DataRoots): string[] {
  const warnings: string[] = [];
  const isLinux = (input.platform ?? hostPlatform()) === 'linux';
  const candidates = [...Object.values(roots), ...(input.extraPaths ?? [])];

  if (isLinux) {
    for (const path of candidates) {
      if (isWsl2MountPath(posix.normalize(path))) {
        warnings.push(`WSL2 /mnt mount (slow): ${path}`);
      }
    }
  }

  const probe = input.isNetworkFilesystem ?? ((path: string) => defaultNetworkProbe(input, path));
  if (probe(roots.data)) {
    warnings.push(`network filesystem (SQLite WAL unsafe): ${roots.data}`);
  }
  return warnings;
}

/**
 * Assemble the doctor report. Read-only: creates and modifies nothing.
 * Unsupported platforms are refused (checks not run, destinations not listed).
 */
export function runDoctor(input: DoctorInput = {}): DoctorReport {
  const platform = input.platform ?? hostPlatform();
  const arch = input.arch ?? hostArch();
  const release = input.release ?? hostRelease();
  const paths = resolvePaths(input);
  const refusal = unsupportedReason(platform, arch, release);
  if (refusal !== undefined) {
    return { supported: false, refusal, paths, warnings: [], checks: [], outboundDestinations: [] };
  }

  const checks: DoctorCheckResult[] = [...checkRegistry.values()]
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((check) => {
      try {
        const { status, detail } = check.run();
        return { id: check.id, status, detail: String(detail ?? '') };
      } catch (err) {
        return { id: check.id, status: 'fail' as const, detail: err instanceof Error ? err.message : String(err) };
      }
    });

  return {
    supported: true,
    paths,
    warnings: collectWarnings(input, paths),
    checks,
    outboundDestinations: [...destinationCounts.keys()].sort(),
  };
}
