// Platform port types (ADR-032, ADR-023, ADR-035). Injected inputs keep every
// OS unit-testable on any host: resolution never reads the host OS beyond the
// documented defaults in roots.ts.

/** The four data roots resolved by Platform.paths() (ADR-032). */
export interface DataRoots {
  config: string;
  data: string;
  logs: string;
  cache: string;
}

/** Inputs for Platform.paths(). Every field is optional and injectable. */
export interface PathInput {
  /** Node platform string ('linux', 'darwin', 'win32', ...). Defaults to os.platform(). */
  platform?: string | undefined;
  /** Environment map. Defaults to process.env. */
  env?: Readonly<Record<string, string | undefined>> | undefined;
  /** The user's home directory. Defaults to os.homedir(). */
  homeDir?: string | undefined;
  /**
   * The `--home <dir>` value for one invocation (parsed by the CLI, M1-11).
   * Wins over DEVWEFT_HOME. A relative value is resolved against `cwd`.
   */
  home?: string | undefined;
  /** Working directory used only to resolve a relative `home`. Defaults to process.cwd(). */
  cwd?: string | undefined;
}

export type DoctorCheckStatus = 'ok' | 'warn' | 'fail';

/** A check any module may register for `devweft doctor` (ADR-032, ADR-023). */
export interface DoctorCheck {
  id: string;
  run: () => { status: DoctorCheckStatus; detail: string };
}

export interface DoctorCheckResult {
  id: string;
  status: DoctorCheckStatus;
  detail: string;
}

/** Inputs for Platform.doctor(); extends the path inputs with support and probes. */
export interface DoctorInput extends PathInput {
  /** Node arch string. Defaults to os.arch(). */
  arch?: string;
  /** OS release string (os.release()). Defaults to os.release(). */
  release?: string;
  /** Repository or other paths the caller wants checked for WSL2 /mnt warnings. */
  extraPaths?: string[];
  /**
   * Probe seam: return true when `path` sits on a network filesystem.
   * When omitted, the default probe parses /proc/mounts on Linux only (design D6).
   */
  isNetworkFilesystem?: (path: string) => boolean;
  /** Injectable /proc/mounts text for the default network-FS probe (tests). */
  mountsText?: string;
}

export interface DoctorReport {
  /** False when the platform is unsupported per ADR-023; checks are then not run. */
  supported: boolean;
  /** Human-readable refusal reason when `supported` is false. */
  refusal?: string;
  /** The four resolved roots, exactly as Platform.paths() resolves them. */
  paths: DataRoots;
  warnings: string[];
  checks: DoctorCheckResult[];
  /** Registered outbound destinations, sorted; equals the registered set exactly (ADR-035). */
  outboundDestinations: string[];
}

export type Unregister = () => void;

/** Result of one injected command run (argv array, never a shell string). */
export interface CommandResult {
  status: number;
  stdout: string;
  stderr: string;
}

/**
 * Injectable command runner for the Windows ACL mechanism: receives the
 * absolute binary path and the argument array; no shell is involved.
 */
export type CommandRunner = (file: string, args: readonly string[]) => CommandResult;

/** Outcome of applying the owner-only ACL to one directory. */
export type AclApplyResult = { ok: true } | { ok: false; detail: string };

/** Verdict of reading a directory ACL back: ok, or every precise problem. */
export interface AclCheckResult {
  ok: boolean;
  problems: string[];
}

/** Owner-only verdict for one path (directory root or guarded file). */
export type OwnerOnlyDirCheck = (target: string) => { ok: boolean; problems: string[] };
