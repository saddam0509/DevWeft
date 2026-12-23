// Discovery types (M9-03, ADR-041 decision 5; DW-005, DW-022): the local,
// read-only scan shapes from UX-API-CONTRACTS.md plus the injected seams
// that keep this module free of real process/network defaults. Other
// modules import only `index.ts`; this file holds the shared shapes.

/** One agent plugin as detected for an agent (M10-01, ADR-042). */
export interface DiscoveryPlugin {
  id: 'tokeneconomizer' | 'egm';
  /** `null` when it cannot be told locally (never guessed). */
  installed: boolean | null;
  enabled: boolean | null;
  version: string | null;
  /**
   * M10-02 D-N3: a plugin with this name exists but from a marketplace
   * DevWeft does not know (not the pinned clone, not the known
   * marketplace). Reported honestly, never counted as installed.
   */
  lookAlike?: boolean;
}

/** One agent CLI as discovered (contract order is the scan order). */
export interface DiscoveryAgent {
  id: 'opencode' | 'claude-code' | 'codex' | 'gemini-cli' | 'grok' | 'cursor-agent' | 'antigravity';
  name: string;
  installed: boolean;
  path: string | null;
  version: string | null;
  signedIn: boolean | null;
  models: string[];
  /** TokenEconomizer / EGM detection (ADR-042); absent when not checked. */
  plugins?: DiscoveryPlugin[];
}

/** One loopback gateway (OmniRoute, Magpie) as probed on 127.0.0.1 only. */
export interface DiscoveryGateway {
  id: 'omniroute' | 'magpie';
  name: string;
  url: string | null;
  reachable: boolean;
  authRequired?: boolean;
  models: string[];
}

/** One local model server (Ollama, LM Studio) as probed on 127.0.0.1 only. */
export interface DiscoveryLocalServer {
  id: 'ollama' | 'lmstudio';
  url: string | null;
  reachable: boolean;
  authRequired?: boolean;
  models: Array<{ id: string; sizeGb: number | null }>;
}

/** One environment variable NAME present in the controller environment. */
export interface DiscoveryEnvKey {
  variable: string;
  provider: string;
}

/** Device summary (from the device module at the wiring site). */
export interface DiscoveryDevice {
  cpuCores: number;
  memoryGb: number;
  gpu: string | null;
  recommendedWorkers: number;
}

/** The full local scan result (UX-API-CONTRACTS.md). */
export interface DiscoveryReport {
  scannedAt: string;
  agents: DiscoveryAgent[];
  gateways: DiscoveryGateway[];
  localServers: DiscoveryLocalServer[];
  envKeys: DiscoveryEnvKey[];
  device: DiscoveryDevice;
}

/** Result of one explicit provider connection test. */
export interface ConnectionTestResult {
  ok: boolean;
  latencyMs: number | null;
  detail: string;
  checkedAt: string;
}

/** Result of one argv-array command run; `null` when spawn failed outright. */
export interface CommandResult {
  code: number;
  stdout: string;
  stderr: string;
}

/** argv-array command execution seam. Never a shell string. */
export interface CommandRunner {
  run(command: string, args: readonly string[], opts: { timeoutMs: number }): Promise<CommandResult | null>;
}

/** Result of one loopback HTTP GET; `null` when unreachable/timeout. */
export interface HttpProbeResult {
  status: number;
  body: unknown;
}

/** Loopback HTTP probe seam (GET JSON). Implementations refuse non-loopback URLs. */
export interface HttpProbe {
  getJson(url: string, opts: { timeoutMs: number; headers?: Record<string, string> }): Promise<HttpProbeResult | null>;
}

/** Loopback ports for the probed gateways/local servers (config keys). */
export interface DiscoveryPorts {
  omniroute: number;
  magpie: number;
  ollama: number;
  lmstudio: number;
}

/** One provider entry read from OpenCode's config (CORRECTION 1): ONLY the id, display name and base URL are kept — apiKey, headers and every other field are dropped at parse time and never reach the report. */
export interface OpenCodeProviderEndpoint {
  id: string;
  name: string;
  baseUrl: string;
}

/** Injected inputs for `createDiscoveryService`. All seams are explicit. */
export interface DiscoveryOptions {
  commandRunner: CommandRunner;
  httpProbe?: HttpProbe;
  env: Readonly<Record<string, string | undefined>>;
  homeDir: string;
  /** Existence-only check (contents never read) for locally provable sign-in. */
  fileExists(path: string): boolean;
  /**
   * Optional symlink recognition seam (M10-01, ADR-042): true when the
   * path is a symlink. Used by the TokenEconomizer sandbox/report
   * wiring; absent seam ⇒ treated as "not a symlink".
   */
  isSymlinkRecognized?(path: string): boolean;
  /**
   * M10-02 D-N3: pinned local clone directories whose plugins count as
   * the real TokenEconomizer/EGM (a list entry whose source/path sits
   * inside one of these directories). Absent ⇒ only the known
   * marketplace names (`tokeneconomizer`, `egm`) count.
   */
  knownCloneDirs?: readonly string[];
  /**
   * Optional text reader for OpenCode's config (CORRECTION 1): returns the
   * file text or `null` when unreadable. Only provider ids/names and
   * `options.baseURL` are extracted from it; everything else is dropped.
   * Production wiring reads the local file; absent seam ⇒ no config discovery.
   */
  readFile?(path: string): string | null;
  /** Device summary callback (wired over the device module in serve). */
  device(): DiscoveryDevice;
  ports: DiscoveryPorts;
  now?: () => number;
}

/** The discovery service: one cached scan plus explicit refresh. */
export interface DiscoveryService {
  /** `refresh=false` returns the cache (scanning once when cold); true rescans. */
  scan(refresh: boolean): Promise<DiscoveryReport>;
  cached(): DiscoveryReport | null;
}
