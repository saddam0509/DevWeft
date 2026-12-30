// Discovery scanner (M9-03, ADR-041 decision 5; DW-005, DW-022): local,
// read-only detection of agent CLIs, loopback gateways/local servers,
// environment key NAMES, and the device summary. All process and network
// access goes through injected seams; the production adapters below run
// argv arrays with no shell and probe 127.0.0.1 only. Discovery never
// contacts the internet and never reads credential contents. CORRECTION 1:
// gateway/local-server endpoints are ALSO discovered from the providers
// OpenCode is configured with (its config names the serving ports); only
// each provider's id/name and options.baseURL are read — apiKey, headers
// and every other field are dropped at parse time.

import { execFile } from 'node:child_process';
import { get as httpGet } from 'node:http';
import { realpathSync } from 'node:fs';
import { join } from 'node:path';
import { resolveWindowsSpawn } from '../sandbox/index.ts';
import type {
  CommandRunner,
  DiscoveryAgent,
  DiscoveryEnvKey,
  DiscoveryGateway,
  DiscoveryLocalServer,
  DiscoveryOptions,
  DiscoveryPlugin,
  DiscoveryReport,
  DiscoveryService,
  HttpProbe,
  OpenCodeProviderEndpoint,
} from './types.ts';

export type {
  CommandResult,
  CommandRunner,
  ConnectionTestResult,
  DiscoveryAgent,
  DiscoveryDevice,
  DiscoveryEnvKey,
  DiscoveryGateway,
  DiscoveryLocalServer,
  DiscoveryOptions,
  DiscoveryPorts,
  DiscoveryReport,
  DiscoveryService,
  HttpProbe,
  HttpProbeResult,
  OpenCodeProviderEndpoint,
} from './types.ts';

/** `--version` probe timeout (ms). Local argv only. */
export const VERSION_TIMEOUT_MS = 5_000;
/** `opencode models` timeout (ms). Local only. */
export const MODELS_TIMEOUT_MS = 20_000;
/** Loopback gateway/local-server probe timeout (ms). */
export const PROBE_TIMEOUT_MS = 1_500;
/** Cap on listed models per agent/gateway/server. */
export const MAX_MODELS = 200;
/** Cap on a `--version` string kept in the report. */
export const MAX_VERSION_CHARS = 120;

/** Plugin ids probed per agent (M10-01, ADR-042), contract order. */
export const AGENT_PLUGIN_IDS = ['tokeneconomizer', 'egm'] as const;

/** Unknown plugin state: cannot be told locally, never guessed. */
function unknownPlugin(id: DiscoveryPlugin['id']): DiscoveryPlugin {
  return { id, installed: null, enabled: null, version: null };
}

/** Both plugins unknown (probe failed or unsupported). */
function unknownPlugins(): DiscoveryPlugin[] {
  return AGENT_PLUGIN_IDS.map(unknownPlugin);
}

/** Known marketplaces (M10-02 D-N3): plugin name ↔ its one true marketplace. */
const KNOWN_MARKETPLACES: Readonly<Record<string, string>> = {
  tokeneconomizer: 'tokeneconomizer',
  egm: 'egm',
};

export interface PluginListParseOptions {
  /** Pinned local clone dirs whose entries count as the real plugin (source/path inside). */
  knownCloneDirs?: readonly string[] | undefined;
}

/** True when an entry's source/path sits inside a pinned clone directory. */
function inKnownClone(e: { source?: unknown; path?: unknown }, pid: string, opts?: PluginListParseOptions): boolean {
  const dirs = opts?.knownCloneDirs ?? [];
  if (dirs.length === 0) return false;
  const candidates = [e.source, e.path].filter((v): v is string => typeof v === 'string' && v.length > 0);
  return candidates.some((c) =>
    dirs.some((d) => {
      const base = `${d.replace(/[\\/]+$/, '')}`;
      const under = c.startsWith(`${base}/`) || c.startsWith(`${base}\\`) || c === base;
      if (!under) return false;
      // The clone for this plugin id ends with the plugin name segment.
      const tail = base.split(/[\\/]/).filter(Boolean).pop();
      return tail === pid;
    }),
  );
}

/**
 * Parse a `claude plugin list --json` payload (M10-01; look-alike-safe
 * since M10-02 D-N3): a JSON array of `{ id: "<name>@<marketplace>",
 * enabled?, version? }`. An entry counts as the real plugin only from
 * its known marketplace (or a pinned local clone source); any other
 * marketplace is reported as a look-alike, never counted. Any
 * malformed payload ⇒ both unknown.
 */
export function parseClaudePluginList(stdout: string, opts?: PluginListParseOptions): DiscoveryPlugin[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(stdout) as unknown;
  } catch {
    return unknownPlugins();
  }
  if (!Array.isArray(parsed)) return unknownPlugins();
  const byId = new Map<string, DiscoveryPlugin>();
  const lookAlikes = new Set<string>();
  for (const entry of parsed) {
    if (typeof entry !== 'object' || entry === null) continue;
    const e = entry as { id?: unknown; enabled?: unknown; version?: unknown; source?: unknown; path?: unknown };
    if (typeof e.id !== 'string') continue;
    for (const pid of AGENT_PLUGIN_IDS) {
      const at = e.id.indexOf('@');
      const name = at >= 0 ? e.id.slice(0, at) : e.id;
      const marketplace = at >= 0 ? e.id.slice(at + 1) : null;
      if (name !== pid) continue;
      const known = marketplace === KNOWN_MARKETPLACES[pid] || marketplace === null || inKnownClone(e, pid, opts);
      if (!known) {
        lookAlikes.add(pid);
        continue;
      }
      byId.set(pid, {
        id: pid,
        installed: true,
        enabled: typeof e.enabled === 'boolean' ? e.enabled : null,
        version: typeof e.version === 'string' && e.version.length > 0 ? e.version.slice(0, MAX_VERSION_CHARS) : null,
      });
    }
  }
  return AGENT_PLUGIN_IDS.map((pid) => {
    const hit = byId.get(pid);
    if (hit) return hit;
    if (lookAlikes.has(pid)) return { id: pid, installed: false, enabled: null, version: null, lookAlike: true };
    return { id: pid, installed: false, enabled: null, version: null };
  });
}

/**
 * Parse a `codex plugin list --json` payload (M10-01; look-alike-safe
 * since M10-02 D-N3): `{ installed: [{ pluginId, name?, enabled?,
 * version? }] }`. A `name@marketplace` pluginId counts only from its
 * known marketplace (or a pinned clone source); a bare `name` match
 * keeps counting (Codex ids carry no marketplace in the recorded
 * shape). Any malformed payload ⇒ both unknown.
 */
export function parseCodexPluginList(stdout: string, opts?: PluginListParseOptions): DiscoveryPlugin[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(stdout) as unknown;
  } catch {
    return unknownPlugins();
  }
  if (typeof parsed !== 'object' || parsed === null) return unknownPlugins();
  const installedRaw = (parsed as { installed?: unknown }).installed;
  if (!Array.isArray(installedRaw)) return unknownPlugins();
  const byId = new Map<string, DiscoveryPlugin>();
  const lookAlikes = new Set<string>();
  for (const entry of installedRaw) {
    if (typeof entry !== 'object' || entry === null) continue;
    const e = entry as { pluginId?: unknown; name?: unknown; enabled?: unknown; version?: unknown; source?: unknown; path?: unknown };
    for (const pid of AGENT_PLUGIN_IDS) {
      let known: boolean | null = null;
      if (typeof e.pluginId === 'string') {
        const at = e.pluginId.indexOf('@');
        const namePart = at >= 0 ? e.pluginId.slice(0, at) : e.pluginId;
        const marketplace = at >= 0 ? e.pluginId.slice(at + 1) : null;
        if (namePart === pid) {
          known = marketplace === KNOWN_MARKETPLACES[pid] || marketplace === null || inKnownClone(e, pid, opts);
        }
      }
      if (known === null && typeof e.name === 'string' && e.name === pid) known = true;
      if (known === null) continue;
      if (!known) {
        lookAlikes.add(pid);
        continue;
      }
      byId.set(pid, {
        id: pid,
        installed: true,
        enabled: typeof e.enabled === 'boolean' ? e.enabled : null,
        version: typeof e.version === 'string' && e.version.length > 0 ? e.version.slice(0, MAX_VERSION_CHARS) : null,
      });
    }
  }
  return AGENT_PLUGIN_IDS.map((pid) => {
    const hit = byId.get(pid);
    if (hit) return hit;
    if (lookAlikes.has(pid)) return { id: pid, installed: false, enabled: null, version: null, lookAlike: true };
    return { id: pid, installed: false, enabled: null, version: null };
  });
}

/** Known provider environment variables (names only; values never read here). */
export const KNOWN_ENV_KEYS: readonly DiscoveryEnvKey[] = [
  { variable: 'OPENAI_API_KEY', provider: 'openai' },
  { variable: 'ANTHROPIC_API_KEY', provider: 'anthropic' },
  { variable: 'GEMINI_API_KEY', provider: 'google' },
  { variable: 'GOOGLE_API_KEY', provider: 'google' },
  { variable: 'OPENROUTER_API_KEY', provider: 'openrouter' },
  { variable: 'GROQ_API_KEY', provider: 'groq' },
  { variable: 'MISTRAL_API_KEY', provider: 'mistral' },
  { variable: 'DEEPSEEK_API_KEY', provider: 'deepseek' },
  { variable: 'XAI_API_KEY', provider: 'xai' },
  { variable: 'COHERE_API_KEY', provider: 'cohere' },
  { variable: 'TOGETHER_API_KEY', provider: 'together' },
  { variable: 'FIREWORKS_API_KEY', provider: 'fireworks' },
  { variable: 'PERPLEXITY_API_KEY', provider: 'perplexity' },
  { variable: 'ANTHROPIC_AUTH_TOKEN', provider: 'anthropic' },
];

/** Known variables present (non-empty) in `env`, names only, table order. */
export function presentEnvKeys(env: Readonly<Record<string, string | undefined>>): DiscoveryEnvKey[] {
  return KNOWN_ENV_KEYS.filter((k) => {
    const v = env[k.variable];
    return typeof v === 'string' && v.length > 0;
  });
}

interface AgentSpec {
  id: DiscoveryAgent['id'];
  name: string;
  binary: string;
  /** Home-relative sign-in artifacts whose EXISTENCE proves sign-in. */
  authArtifacts: string[];
  /** XDG-relative artifact bases (opencode only). */
  xdgArtifacts?: Array<{ base: 'config' | 'data'; rel: string }>;
  /** Local model list command (argv), if documented. */
  modelsArgs?: readonly string[];
  /**
   * ORC-09: identify by what the binary IS, not its name. A binary whose
   * real path or version output matches this is another vendor's tool
   * behind a borrowed name (e.g. `cursor-agent` symlinked to Grok's
   * `agent-host`) and is reported as not installed.
   */
  impostor?: RegExp;
}

const AGENTS: readonly AgentSpec[] = [
  {
    id: 'opencode',
    name: 'OpenCode',
    binary: 'opencode',
    authArtifacts: [],
    xdgArtifacts: [
      { base: 'config', rel: 'opencode/auth.json' },
      { base: 'data', rel: 'opencode/auth.json' },
    ],
    modelsArgs: ['models'],
  },
  {
    id: 'claude-code',
    name: 'Claude Code',
    binary: 'claude',
    authArtifacts: ['.claude.json', '.claude/.credentials.json'],
  },
  {
    id: 'codex',
    name: 'Codex',
    binary: 'codex',
    authArtifacts: ['.codex/auth.json'],
  },
  {
    id: 'gemini-cli',
    name: 'Gemini CLI',
    binary: 'gemini',
    authArtifacts: ['.gemini/oauth_creds.json'],
  },
  {
    id: 'grok',
    name: 'Grok',
    binary: 'grok',
    authArtifacts: [],
  },
  {
    id: 'cursor-agent',
    name: 'Cursor Agent',
    binary: 'cursor-agent',
    authArtifacts: ['.muse/agent/auth.json'],
    impostor: /grok|agent-host/i,
  },
  {
    // ORC-09: Google Antigravity's CLI.
    id: 'antigravity',
    name: 'Antigravity',
    binary: 'agy',
    authArtifacts: [],
  },
];

/** Render a home-prefixed path with `~` (both `/` and `\` separators). */
export function tildePath(path: string, homeDir: string): string {
  if (!homeDir) return path;
  if (path === homeDir) return '~';
  if (path.startsWith(`${homeDir}/`)) return `~${path.slice(homeDir.length)}`;
  if (path.startsWith(`${homeDir}\\`)) return `~\\${path.slice(homeDir.length + 1)}`;
  return path;
}

/** First non-empty line of `--version` output, trimmed and capped. */
export function parseVersion(stdout: string): string | null {
  for (const line of stdout.split(/\r?\n/)) {
    const t = line.trim();
    if (t) return t.slice(0, MAX_VERSION_CHARS);
  }
  return null;
}

/** Non-empty trimmed lines of a model-list command, capped. */
export function parseModelLines(stdout: string): string[] {
  const out: string[] = [];
  for (const line of stdout.split(/\r?\n/)) {
    const t = line.trim();
    if (t) out.push(t);
    if (out.length >= MAX_MODELS) break;
  }
  return out;
}

/** OpenAI-compatible `{data:[{id}]}` model ids, capped; null when malformed. */
export function parseOpenAiModelIds(body: unknown): string[] | null {
  if (typeof body !== 'object' || body === null) return null;
  const data = (body as { data?: unknown }).data;
  if (!Array.isArray(data)) return null;
  const out: string[] = [];
  for (const entry of data) {
    if (typeof entry === 'object' && entry !== null) {
      const id = (entry as { id?: unknown }).id;
      if (typeof id === 'string' && id.length > 0) out.push(id);
    }
    if (out.length >= MAX_MODELS) break;
  }
  return out;
}

/** Ollama `/api/tags` models with sizes (bytes → GB, 1 decimal); null when malformed. */
export function parseOllamaModels(body: unknown): Array<{ id: string; sizeGb: number | null }> | null {
  if (typeof body !== 'object' || body === null) return null;
  const models = (body as { models?: unknown }).models;
  if (!Array.isArray(models)) return null;
  const out: Array<{ id: string; sizeGb: number | null }> = [];
  for (const entry of models) {
    if (typeof entry === 'object' && entry !== null) {
      const name = (entry as { name?: unknown }).name;
      if (typeof name === 'string' && name.length > 0) {
        const size = (entry as { size?: unknown }).size;
        const sizeGb = typeof size === 'number' && Number.isFinite(size) && size > 0
          ? Math.round((size / 1e9) * 10) / 10
          : null;
        out.push({ id: name, sizeGb });
      }
    }
    if (out.length >= MAX_MODELS) break;
  }
  return out;
}

/**
 * Production command runner: `execFile` argv arrays, no shell, timeout kill.
 * A spawn failure (binary missing) or timeout kill yields `null`.
 */
export function createProcessCommandRunner(): CommandRunner {
  return {
    run(command, args, opts) {
      // Windows: npm installs agent CLIs as .cmd shims, which execFile cannot start by bare name.
      const target = process.platform === 'win32'
        ? resolveWindowsSpawn(command, args, process.env as Record<string, string>)
        : { file: command, args: [...args] };
      return new Promise((resolve) => {
        execFile(target.file, target.args, { timeout: opts.timeoutMs, windowsHide: true, maxBuffer: 1_048_576 }, (err, stdout, stderr) => {
          if (err) {
            const e = err as NodeJS.ErrnoException & { killed?: boolean; code?: unknown };
            if (e.killed || typeof e.code === 'string') {
              resolve(null);
              return;
            }
            if (typeof e.code === 'number') {
              resolve({ code: e.code, stdout: String(stdout ?? ''), stderr: String(stderr ?? '') });
              return;
            }
            resolve(null);
            return;
          }
          resolve({ code: 0, stdout: String(stdout ?? ''), stderr: String(stderr ?? '') });
        });
      });
    },
  };
}

/** True for loopback-only probe URLs (`http://127.0.0.1[:port]/…`). */
export function isLoopbackProbeUrl(url: string): boolean {
  try {
    const u = new URL(url);
    return u.protocol === 'http:' && (u.hostname === '127.0.0.1' || u.hostname === 'localhost' || u.hostname === '::1' || u.hostname === '[::1]');
  } catch {
    return false;
  }
}

/**
 * Strip JSONC comments outside string literals (CORRECTION 1): `//` line
 * comments and block comments are removed; comment markers inside strings
 * are preserved. Trailing commas are tolerated by the caller removing them.
 */
export function stripJsonComments(text: string): string {
  let out = '';
  let inString = false;
  let escaped = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i] as string;
    if (inString) {
      out += ch;
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') {
      inString = true;
      out += ch;
      continue;
    }
    if (ch === '/' && text[i + 1] === '/') {
      while (i < text.length && text[i] !== '\n') i += 1;
      out += '\n';
      continue;
    }
    if (ch === '/' && text[i + 1] === '*') {
      i += 2;
      while (i < text.length && !(text[i] === '*' && text[i + 1] === '/')) i += 1;
      i += 1; // skip '/'; loop increment lands past it
      out += ' ';
      continue;
    }
    out += ch;
  }
  return out;
}

/**
 * Remove trailing commas before `}`/`]` (JSONC tolerance), outside strings.
 * Applied to comment-stripped text only.
 */
export function stripTrailingCommas(text: string): string {
  let out = '';
  let inString = false;
  let escaped = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i] as string;
    if (inString) {
      out += ch;
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') {
      inString = true;
      out += ch;
      continue;
    }
    if (ch === ',') {
      let j = i + 1;
      while (j < text.length && /\s/.test(text[j] as string)) j += 1;
      if (text[j] === '}' || text[j] === ']') continue;
    }
    out += ch;
  }
  return out;
}

/**
 * Parse OpenCode's config text (JSON or JSONC) and extract ONLY each
 * provider's id, name and `options.baseURL` (or top-level `baseURL`).
 * apiKey, headers and every other field are dropped here and never reach
 * the report. Malformed config ⇒ `[]` (discovery degrades to configured
 * ports, never fails).
 */
export function parseOpenCodeProviders(text: string): OpenCodeProviderEndpoint[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(stripTrailingCommas(stripJsonComments(text))) as unknown;
  } catch {
    return [];
  }
  if (typeof parsed !== 'object' || parsed === null) return [];
  const providers = (parsed as { provider?: unknown }).provider;
  if (typeof providers !== 'object' || providers === null) return [];
  const out: OpenCodeProviderEndpoint[] = [];
  for (const [id, raw] of Object.entries(providers as Record<string, unknown>)) {
    if (typeof raw !== 'object' || raw === null) continue;
    const entry = raw as Record<string, unknown>;
    const name = typeof entry.name === 'string' && entry.name.length > 0 ? entry.name : id;
    const options = (typeof entry.options === 'object' && entry.options !== null)
      ? entry.options as Record<string, unknown>
      : null;
    const baseRaw = options?.baseURL ?? entry.baseURL;
    if (typeof baseRaw !== 'string' || baseRaw.length === 0) continue;
    out.push({ id, name, baseUrl: baseRaw });
  }
  return out;
}

/**
 * Normalize a provider baseURL to a loopback probe base (CORRECTION 1):
 * `http://localhost:8080/v1/` → `http://127.0.0.1:8080`; strips a trailing
 * `/v1` or `/api` segment and any trailing slash. Non-loopback or malformed
 * URLs return `null` and are NEVER probed. Userinfo/query/fragment are
 * dropped (credentials in URLs never propagate).
 */
export function normalizeLoopbackBaseUrl(raw: string): string | null {
  let u: URL;
  try {
    u = new URL(raw.trim());
  } catch {
    return null;
  }
  if (u.protocol !== 'http:') return null;
  const host = u.hostname.toLowerCase();
  if (host !== '127.0.0.1' && host !== 'localhost' && host !== '::1' && host !== '[::1]') return null;
  let path = u.pathname.replace(/\/+$/, '');
  if (path.toLowerCase().endsWith('/v1')) path = path.slice(0, -3);
  else if (path.toLowerCase().endsWith('/api')) path = path.slice(0, -4);
  path = path.replace(/\/+$/, '');
  const portPart = u.port ? `:${u.port}` : '';
  return `http://127.0.0.1${portPart}${path}`;
}

/**
 * Candidate discovery endpoints (CORRECTION 1): map each OpenCode provider
 * whose id or name contains "omniroute" or "magpie" (case-insensitive) to
 * that gateway, and a loopback baseURL on an Ollama/LM Studio port (the
 * configured port, matching either hostname form) to that local server.
 * Non-loopback baseURLs are dropped here — never probed, never reported
 * with credentials.
 */
export function discoveredEndpoints(
  providers: readonly OpenCodeProviderEndpoint[],
  ports: DiscoveryOptions['ports'],
): { omniroute?: string | undefined; magpie?: string | undefined; ollama?: string | undefined; lmstudio?: string | undefined } {
  const out: { omniroute?: string | undefined; magpie?: string | undefined; ollama?: string | undefined; lmstudio?: string | undefined } = {};
  for (const provider of providers) {
    const base = normalizeLoopbackBaseUrl(provider.baseUrl);
    if (base === null) continue;
    const haystack = `${provider.id} ${provider.name}`.toLowerCase();
    if (haystack.includes('omniroute') && out.omniroute === undefined) out.omniroute = base;
    else if (haystack.includes('magpie') && out.magpie === undefined) out.magpie = base;
    let port: number | null = null;
    try {
      port = Number(new URL(base).port) || null;
    } catch {
      port = null;
    }
    if (port !== null && port === ports.ollama && out.ollama === undefined) out.ollama = base;
    else if (port !== null && port === ports.lmstudio && out.lmstudio === undefined) out.lmstudio = base;
  }
  return out;
}

/**
 * Production loopback HTTP probe: plain `node:http` GET to 127.0.0.1 only,
 * redirects refused (any 3xx is returned as its status), body parsed as JSON
 * when possible. Unreachable/timeout/non-loopback ⇒ `null`.
 */
export function createLoopbackHttpProbe(): HttpProbe {
  return {
    getJson(url, opts) {
      if (!isLoopbackProbeUrl(url)) return Promise.resolve(null);
      return new Promise((resolve) => {
        const signal = AbortSignal.timeout(opts.timeoutMs);
        const req = httpGet(url, { signal, headers: opts.headers ?? {} }, (res) => {
          const chunks: Buffer[] = [];
          let total = 0;
          res.on('data', (chunk: Buffer) => {
            total += chunk.length;
            if (total > 1_048_576) {
              req.destroy();
              return;
            }
            chunks.push(chunk);
          });
          res.on('end', () => {
            const text = Buffer.concat(chunks).toString('utf8');
            let body: unknown = null;
            try {
              body = JSON.parse(text) as unknown;
            } catch {
              body = null;
            }
            resolve({ status: res.statusCode ?? 0, body });
          });
          res.on('error', () => resolve(null));
        });
        req.on('error', () => resolve(null));
      });
    },
  };
}

function firstLinePath(stdout: string, platform: NodeJS.Platform = process.platform): string | null {
  const lines = stdout.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length === 0) return null;
  if (platform === 'win32') {
    // Prefer runnable Windows binaries/shims (.exe, .cmd, .bat) over
    // extensionless POSIX npm wrappers returned first by where.exe (WIN-06).
    const exe = lines.find((l) => /\.(exe|cmd|bat|com)$/i.test(l));
    if (exe) return exe;
  }
  return lines[0] ?? null;
}

/**
 * Create the discovery service over injected seams (ADR-041 decision 5).
 * The scan runs agents, gateways and local servers in parallel; every probe
 * is bounded (5 s version, 20 s models, 1.5 s loopback HTTP). `scan(false)`
 * reuses the cache, `scan(true)` rescans, concurrent calls coalesce.
 */
export function createDiscoveryService(options: DiscoveryOptions): DiscoveryService {
  const runner = options.commandRunner;
  const probe = options.httpProbe ?? createLoopbackHttpProbe();
  const now = options.now ?? Date.now;
  const platform = process.platform;
  let cache: DiscoveryReport | null = null;
  let inflight: Promise<DiscoveryReport> | null = null;

  const resolverCommand = platform === 'win32' ? 'where.exe' : 'which';

  async function resolveBinary(binary: string): Promise<string | null> {
    const found = await runner.run(resolverCommand, [binary], { timeoutMs: VERSION_TIMEOUT_MS });
    if (!found || found.code !== 0) return null;
    return firstLinePath(found.stdout);
  }

  async function probeVersion(binary: string): Promise<string | null> {
    const res = await runner.run(binary, ['--version'], { timeoutMs: VERSION_TIMEOUT_MS });
    if (!res || res.code !== 0) return null;
    return parseVersion(res.stdout);
  }

  async function probeModels(spec: AgentSpec): Promise<string[]> {
    if (!spec.modelsArgs) return [];
    const res = await runner.run(spec.binary, spec.modelsArgs, { timeoutMs: MODELS_TIMEOUT_MS });
    if (!res || res.code !== 0) return [];
    return parseModelLines(res.stdout);
  }

  function authArtifactPaths(spec: AgentSpec): string[] {
    const paths = spec.authArtifacts.map((rel) => join(options.homeDir, rel));
    if (spec.xdgArtifacts) {
      const configBase = options.env.XDG_CONFIG_HOME || join(options.homeDir, '.config');
      const dataBase = options.env.XDG_DATA_HOME || join(options.homeDir, '.local', 'share');
      for (const a of spec.xdgArtifacts) {
        paths.push(join(a.base === 'config' ? configBase : dataBase, a.rel));
      }
    }
    return paths;
  }

  function signedInFor(spec: AgentSpec): boolean | null {
    for (const p of authArtifactPaths(spec)) {
      let exists = false;
      try {
        exists = options.fileExists(p);
      } catch {
        exists = false;
      }
      if (exists) return true;
    }
    return null;
  }

  /**
   * Agent plugin detection (M10-01, ADR-042): each probe is individually
   * bounded and try/caught — a failing probe degrades that agent's
   * entries to `installed: null` and never breaks the scan.
   */
  async function probePlugins(spec: AgentSpec): Promise<DiscoveryPlugin[] | undefined> {
    try {
      if (spec.id === 'claude-code') {
        const res = await runner.run(spec.binary, ['plugin', 'list', '--json'], { timeoutMs: VERSION_TIMEOUT_MS });
        if (!res || res.code !== 0) return unknownPlugins();
        return parseClaudePluginList(res.stdout, { knownCloneDirs: options.knownCloneDirs });
      }
      if (spec.id === 'codex') {
        const res = await runner.run(spec.binary, ['plugin', 'list', '--json'], { timeoutMs: VERSION_TIMEOUT_MS });
        if (!res || res.code !== 0) return unknownPlugins();
        return parseCodexPluginList(res.stdout, { knownCloneDirs: options.knownCloneDirs });
      }
      if (spec.id === 'opencode') {
        const configBase = options.env.XDG_CONFIG_HOME || join(options.homeDir, '.config');
        const tePath = join(configBase, 'opencode', 'plugins', 'tokeneconomizer.ts');
        let teExists = false;
        try {
          teExists = options.fileExists(tePath);
        } catch {
          teExists = false;
        }
        return [
          { id: 'tokeneconomizer', installed: teExists, enabled: null, version: null },
          unknownPlugin('egm'),
        ];
      }
      return undefined;
    } catch {
      return spec.id === 'gemini-cli' || spec.id === 'grok' || spec.id === 'cursor-agent' ? undefined : unknownPlugins();
    }
  }

  async function probeAgent(spec: AgentSpec): Promise<DiscoveryAgent> {
    const path = await resolveBinary(spec.binary);
    if (path === null) {
      return { id: spec.id, name: spec.name, installed: false, path: null, version: null, signedIn: null, models: [] };
    }
    let real = path;
    try { real = realpathSync(path); } catch { /* injected/fake path: keep the PATH entry */ }
    const version = await probeVersion(spec.binary);
    if (spec.impostor !== undefined && (spec.impostor.test(real) || (version !== null && spec.impostor.test(version)))) {
      return { id: spec.id, name: spec.name, installed: false, path: null, version: null, signedIn: null, models: [] };
    }
    const [signedIn, models, plugins] = await Promise.all([
      Promise.resolve(signedInFor(spec)),
      probeModels(spec),
      probePlugins(spec),
    ]);
    return {
      id: spec.id,
      name: spec.name,
      installed: true,
      path: tildePath(path, options.homeDir),
      version,
      signedIn,
      models,
      ...(plugins !== undefined ? { plugins } : {}),
    };
  }

  async function probeGateway(id: DiscoveryGateway['id'], name: string, candidates: readonly string[]): Promise<DiscoveryGateway> {
    for (const base of candidates) {
      const res = await probe.getJson(`${base}/v1/models`, { timeoutMs: PROBE_TIMEOUT_MS });
      if (!res) continue;
      if (res.status === 401 || res.status === 403) {
        return { id, name, url: base, reachable: true, authRequired: true, models: [] };
      }
      if (res.status < 200 || res.status >= 300) continue;
      const models = parseOpenAiModelIds(res.body);
      if (models === null) continue;
      return { id, name, url: base, reachable: true, models };
    }
    return { id, name, url: null, reachable: false, models: [] };
  }

  async function probeOllama(candidates: readonly string[]): Promise<DiscoveryLocalServer> {
    for (const base of candidates) {
      const res = await probe.getJson(`${base}/api/tags`, { timeoutMs: PROBE_TIMEOUT_MS });
      if (!res) continue;
      if (res.status === 401 || res.status === 403) {
        return { id: 'ollama', url: base, reachable: true, authRequired: true, models: [] };
      }
      if (res.status < 200 || res.status >= 300) continue;
      const models = parseOllamaModels(res.body);
      if (models === null) continue;
      return { id: 'ollama', url: base, reachable: true, models };
    }
    return { id: 'ollama', url: null, reachable: false, models: [] };
  }

  async function probeLmStudio(candidates: readonly string[]): Promise<DiscoveryLocalServer> {
    for (const base of candidates) {
      const res = await probe.getJson(`${base}/v1/models`, { timeoutMs: PROBE_TIMEOUT_MS });
      if (!res) continue;
      if (res.status === 401 || res.status === 403) {
        return { id: 'lmstudio', url: base, reachable: true, authRequired: true, models: [] };
      }
      if (res.status < 200 || res.status >= 300) continue;
      const models = parseOpenAiModelIds(res.body);
      if (models === null) continue;
      return {
        id: 'lmstudio',
        url: base,
        reachable: true,
        models: models.map((id) => ({ id, sizeGb: null })),
      };
    }
    return { id: 'lmstudio', url: null, reachable: false, models: [] };
  }

  /**
   * CORRECTION 1: read OpenCode's config (when the readFile seam is wired)
   * and map its providers to candidate endpoints. Only ids/names/baseURLs
   * survive parsing; non-loopback baseURLs never become candidates.
   */
  function configCandidates(): { omniroute?: string | undefined; magpie?: string | undefined; ollama?: string | undefined; lmstudio?: string | undefined } {
    if (!options.readFile) return {};
    const configBase = options.env.XDG_CONFIG_HOME || join(options.homeDir, '.config');
    const tried = [join(configBase, 'opencode', 'opencode.jsonc'), join(configBase, 'opencode', 'opencode.json')];
    for (const path of tried) {
      let text: string | null = null;
      try {
        text = options.readFile(path);
      } catch {
        text = null;
      }
      if (text === null) continue;
      const providers = parseOpenCodeProviders(text);
      if (providers.length === 0) continue;
      return discoveredEndpoints(providers, options.ports);
    }
    return {};
  }

  async function scanOnce(): Promise<DiscoveryReport> {
    const scannedAt = new Date(now()).toISOString();
    const discovered = configCandidates();
    const candidatesFor = (discoveredBase: string | undefined, port: number): string[] => {
      const bases: string[] = [];
      if (discoveredBase) bases.push(discoveredBase);
      const configured = `http://127.0.0.1:${port}`;
      if (configured !== discoveredBase) bases.push(configured);
      return bases;
    };
    const [agents, gateways, localServers] = await Promise.all([
      Promise.all(AGENTS.map(probeAgent)),
      Promise.all([
        probeGateway('omniroute', 'OmniRoute', candidatesFor(discovered.omniroute, options.ports.omniroute)),
        probeGateway('magpie', 'Magpie', candidatesFor(discovered.magpie, options.ports.magpie)),
      ]),
      Promise.all([
        probeOllama(candidatesFor(discovered.ollama, options.ports.ollama)),
        probeLmStudio(candidatesFor(discovered.lmstudio, options.ports.lmstudio)),
      ]),
    ]);
    let device: DiscoveryReport['device'];
    try {
      device = options.device();
    } catch {
      device = { cpuCores: 0, memoryGb: 0, gpu: null, recommendedWorkers: 0 };
    }
    return {
      scannedAt,
      agents,
      gateways,
      localServers,
      envKeys: presentEnvKeys(options.env),
      device,
    };
  }

  function scan(refresh: boolean): Promise<DiscoveryReport> {
    if (!refresh && cache) return Promise.resolve(cache);
    if (inflight) return inflight;
    inflight = (async () => {
      try {
        const report = await scanOnce();
        cache = report;
        return report;
      } finally {
        inflight = null;
      }
    })();
    return inflight;
  }

  return {
    scan,
    cached: () => cache,
  };
}
