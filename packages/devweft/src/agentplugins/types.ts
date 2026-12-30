// Agent plugin catalogue/install/report types (M10-01, ADR-042): the
// contract shapes from UX-API-CONTRACTS.md plus the injected seams that
// keep this module testable without real plugin commands. Other modules
// import only `index.ts`.

/** Plugin ids offered by the catalogue (ADR-042). */
export type AgentPluginId = 'tokeneconomizer' | 'egm';

/** Agents the catalogue/install/report know about (ADR-042). */
export type AgentPluginAgent = 'claude-code' | 'codex' | 'opencode';

/** One agent's install state in a catalogue offer (contract shape). */
export interface AgentPluginOfferAgent {
  agent: AgentPluginAgent;
  /** `null` when it cannot be told locally (never guessed). */
  installed: boolean | null;
  installable: boolean;
  reason: string | null;
}

/** One catalogue offer (contract shape, `GET /v1/setup/plugins`). */
export interface AgentPluginOffer {
  id: AgentPluginId;
  name: string;
  licence: 'MIT' | 'Apache-2.0';
  summary: string;
  /** What installing changes on this machine, listed before consent. */
  changes: string[];
  agents: AgentPluginOfferAgent[];
}

/** Result of one argv-array command run; `null` when spawn failed outright. */
export interface AgentPluginsCommandResult {
  code: number;
  stdout: string;
  stderr: string;
}

/** argv-array command execution seam. Never a shell string. */
export interface AgentPluginsCommandRunner {
  run(command: string, args: readonly string[], opts: { timeoutMs: number }): Promise<AgentPluginsCommandResult | null>;
}

/** File-system seam: existence, symlink creation and pointer fallback for OpenCode. */
export interface AgentPluginsFileSystem {
  exists(path: string): boolean;
  isSymlink(path: string): boolean;
  /** Create `linkPath` → `targetPath`; throws when refused. */
  symlink(targetPath: string, linkPath: string): void;
  /** Read a UTF-8 file, or null when it cannot be read. */
  readFile(path: string): string | null;
  /** Write UTF-8 text to `path` (used for the symlink-refused pointer module). */
  writeFile(path: string, content: string): void;
  mkdirp(path: string): void;
}

/** One agent's detected plugin states, fed from the latest discovery scan. */
export interface AgentPluginDiscoveryState {
  agent: AgentPluginAgent;
  /** False when discovery found no CLI for this agent on this computer. */
  agentInstalled?: boolean;
  plugins: Array<{ id: AgentPluginId; installed: boolean | null }> | undefined;
}

/** Input for one catalogue build: per-agent detected states. */
export interface AgentPluginCatalogueInput {
  agents: readonly AgentPluginDiscoveryState[];
}

/** Input for one install attempt. Every gate is checked before any command runs. */
export interface AgentPluginInstallInput {
  pluginId: string;
  agent: string;
  confirm: boolean;
  /** Principal kind/scopes as admitted (`kind === 'remote'` or missing `local` ⇒ refused). */
  principalKind: string | undefined;
  principalScopes: readonly string[] | undefined;
}

/** Install outcome: the argv arrays actually run, for the record. */
export interface AgentPluginInstallResult {
  ok: boolean;
  detail: string;
  commands: string[][];
}

/** Deps for `createAgentPluginsService`. All seams are explicit. */
export interface AgentPluginsOptions {
  commandRunner: AgentPluginsCommandRunner;
  fileSystem: AgentPluginsFileSystem;
  /** DevWeft data root: the pinned TokenEconomizer clone lives under it. */
  dataRoot: string;
  /** User home directory (state folder, config base). */
  homeDir: string;
  /** XDG config base override; defaults to `<home>/.config`. */
  xdgConfigHome?: string | undefined;
  /** Latest per-agent detected plugin states (discovery cache reader). */
  discoveryState(): readonly AgentPluginDiscoveryState[];
  /** Clock (epoch ms); default `Date.now`. Report cache key. */
  now?: (() => number) | undefined;
  /** Fresh TE report overall budget (ms); default 15 s (M10-02). Test seam. */
  reportBudgetMs?: number | undefined;
}

/** One TokenEconomizer dashboard row (contract shape, verbatim numbers). */
export interface TokenEconomizerRow {
  projectId: string;
  host: 'claude' | 'codex' | 'opencode';
  sessions: number;
  effectiveTokens: number;
  overheadTokens: number;
  factsInjected: number;
  nudges: number;
  toolpruneProposal: string[];
}

/** The agent plugins service: catalogue, install, TokenEconomizer report. */
export interface AgentPluginsService {
  catalogue(): Promise<AgentPluginOffer[]>;
  install(input: AgentPluginInstallInput): Promise<AgentPluginInstallResult>;
  /** TokenEconomizer rows for the given projects; cached 60 s per project+host. */
  tokenEconomizerReport(projects: readonly { id: string; repositoryPath: string }[]): Promise<TokenEconomizerRow[]>;
}
