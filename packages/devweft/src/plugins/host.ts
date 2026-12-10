// Plugin host (ADR-034, DW-005; M7-01). Starts Kind 2 plugins **only**
// through SandboxBackend (`sandbox/index.ts`): the environment handed to the
// sandbox is always the empty map — no secret, bearer/session token or store
// handle can ever reach a plugin (ADR-017 single writer; the store is only
// opened by `devweft serve`). Stdio is line-delimited JSON-RPC 2.0
// (`<port>.<operation>`), MCP where the port is a tool surface (ADR-018).
// Crash, timeout or malformed JSON-RPC terminates the plugin, marks it
// `failed`, and makes its port unavailable — no silent fallback.
import { createRedactor, type Redactor } from '../log/index.ts';
import {
  REDUCED_ISOLATION_LABEL,
  type SandboxBackend,
  type SandboxHandle,
  type SandboxLevel,
  type SandboxSpec,
} from '../sandbox/index.ts';
import {
  checkProtocol,
  validateManifest,
  type PluginManifest,
  type PluginPort,
} from './manifest.ts';

export type PluginState = 'approved' | 'running' | 'stopped' | 'failed';

export type PluginHostErrorCode =
  | 'MANIFEST_INVALID'
  | 'UNSUPPORTED_PROTOCOL'
  | 'KIND1_NO_PROCESS'
  | 'SANDBOX_UNAVAILABLE'
  | 'RPC_ERROR'
  | 'MALFORMED_RPC'
  | 'PLUGIN_TIMEOUT'
  | 'PLUGIN_FAILED'
  | 'PLUGIN_NOT_RUNNING';

export class PluginHostError extends Error {
  readonly code: PluginHostErrorCode;
  /** JSON-RPC error code, when the failure came from the plugin (`-32000` etc.). */
  readonly rpcCode?: number | undefined;

  constructor(code: PluginHostErrorCode, message: string, rpcCode?: number) {
    super(message);
    this.name = 'PluginHostError';
    this.code = code;
    this.rpcCode = rpcCode;
  }
}

/** JSON-RPC error codes a plugin may return (ADR-034 envelope): -32600..-32603 plus -32000. */
export const PLUGIN_RPC_ERROR_CODES: ReadonlySet<number> = new Set([-32600, -32601, -32602, -32603, -32000]);

export interface L0OptIn {
  pluginName: string;
  /** Digest recorded at approval for this exact plugin build (intake task). */
  digest: string;
}

export interface StartOptions {
  /** Explicit local opt-in to run at L0 when L1 is unavailable (per plugin + digest). */
  l0OptIn?: L0OptIn;
}

export interface PortStatus {
  port: PluginPort;
  available: boolean;
  state: PluginState | 'never-started';
  pluginName?: string;
  level?: SandboxLevel;
  /** Human-readable label, e.g. `L0 (reduced isolation)`; never presented as L1. */
  levelLabel?: string;
  reason?: string;
}

export interface McpToolDescriptor {
  name: string;
  description?: string;
  inputSchema?: unknown;
}

export interface McpToolOutcome {
  text: string;
  isError: boolean;
  structuredContent?: Record<string, unknown>;
}

export interface RegisteredManifest {
  kind: 'manifest';
  state: 'approved';
  manifest: PluginManifest;
  call(operation: string, params?: unknown): Promise<unknown>;
}

export interface RunningPlugin {
  name: string;
  port: PluginPort;
  state: PluginState;
  level: SandboxLevel;
  levelLabel: string;
  manifest: PluginManifest;
  call(operation: string, params?: unknown): Promise<unknown>;
  listTools(): Promise<McpToolDescriptor[]>;
  callTool(toolName: string, args?: Record<string, unknown>): Promise<McpToolOutcome>;
  stop(): Promise<void>;
}

export interface PluginHost {
  registerManifest(manifest: unknown): RegisteredManifest;
  start(manifest: unknown, options?: StartOptions): Promise<RunningPlugin>;
  portStatus(port: PluginPort): PortStatus;
  /**
   * Stop a running plugin by name (M7-02 revocation path). Returns `true`
   * when a running instance was stopped; `false` when none is running.
   */
  stopPlugin(name: string): Promise<boolean>;
}

export interface PluginHostOptions {
  backend: SandboxBackend;
  /** Injectable for tests; defaults to the host process platform. */
  platform?: NodeJS.Platform;
  /** Shared redactor (ADR-033); defaults to a fresh one. */
  redactor?: Redactor;
}

interface PendingCall {
  resolve: (value: unknown) => void;
  reject: (err: PluginHostError) => void;
  timer: NodeJS.Timeout;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function sandboxSpecFor(manifest: PluginManifest): SandboxSpec {
  const { capabilities } = manifest;
  const [command, ...args] = manifest.entry;
  return {
    command: command as string,
    args,
    // Env cleared by construction: nothing from the controller (no secret,
    // token or store handle) is ever added to this map.
    env: {},
    readOnlyPaths: [...capabilities.paths.read],
    writablePaths: [...capabilities.paths.write],
    network: capabilities.origins.length > 0,
    limits: {
      memoryMaxBytes: capabilities.maxMemoryMb * 1024 * 1024,
      cpuSeconds: Math.max(1, Math.ceil(capabilities.maxTimeMs / 1000)),
    },
  };
}

class HostedPlugin implements RunningPlugin {
  state: PluginState = 'running';
  readonly level: SandboxLevel;
  readonly levelLabel: string;
  readonly manifest: PluginManifest;

  private readonly handle: SandboxHandle;
  private readonly redactor: Redactor;
  private readonly onTerminal: (plugin: HostedPlugin, reason: string) => void;
  private nextId = 1;
  private readonly pending = new Map<number | string, PendingCall>();
  private buffer = '';
  private failureReason: string | null = null;
  private stoppedFlag = false;

  constructor(args: {
    manifest: PluginManifest;
    handle: SandboxHandle;
    redactor: Redactor;
    onTerminal: (plugin: HostedPlugin, reason: string) => void;
  }) {
    this.manifest = args.manifest;
    this.handle = args.handle;
    this.redactor = args.redactor;
    this.onTerminal = args.onTerminal;
    this.level = args.handle.level;
    this.levelLabel = args.handle.label;

    const stdout = args.handle.stdout;
    if (stdout) {
      stdout.on('data', (chunk: Buffer | string) => this.onData(chunk));
    }
    void args.handle.exit.then((exit) => {
      if (this.failureReason === null && !this.stoppedFlag) {
        const reason =
          exit.reason === 'crashed'
            ? `plugin exited unexpectedly (code ${exit.code ?? 'null'}${exit.signal ? `, signal ${exit.signal}` : ''})`
            : `plugin process ended (${exit.reason})`;
        this.fail(new PluginHostError('PLUGIN_FAILED', reason));
      }
    });
  }

  get name(): string {
    return this.manifest.name;
  }

  get port(): PluginPort {
    return this.manifest.port;
  }

  private onData(chunk: Buffer | string): void {
    this.buffer += chunk.toString();
    let idx: number;
    while ((idx = this.buffer.indexOf('\n')) >= 0) {
      const line = this.buffer.slice(0, idx).trim();
      this.buffer = this.buffer.slice(idx + 1);
      if (line) this.onLine(line);
      if (this.state === 'failed' || this.stoppedFlag) return;
    }
  }

  private onLine(line: string): void {
    let msg: unknown;
    try {
      msg = JSON.parse(line);
    } catch {
      this.fail(new PluginHostError('MALFORMED_RPC', `plugin sent non-JSON output: ${this.redactor.redact(line.slice(0, 120))}`));
      return;
    }
    if (!isRecord(msg) || msg['jsonrpc'] !== '2.0' || !('id' in msg)) {
      this.fail(new PluginHostError('MALFORMED_RPC', 'plugin sent a malformed JSON-RPC 2.0 message'));
      return;
    }
    const id = msg['id'] as number | string | null;
    const pending = id === null || id === undefined ? undefined : this.pending.get(id);
    if (pending === undefined) {
      this.fail(new PluginHostError('MALFORMED_RPC', `plugin replied with unknown id ${JSON.stringify(id)}`));
      return;
    }
    // Reject this caller AND fail the plugin on any malformation below: the
    // pending entry must be settled before `fail()` clears the map.
    const settleMalformed = (message: string): void => {
      const err = new PluginHostError('MALFORMED_RPC', message);
      this.pending.delete(id as number | string);
      clearTimeout(pending.timer);
      pending.reject(err);
      this.fail(err);
    };

    const hasResult = 'result' in msg;
    const hasError = 'error' in msg;
    if (hasResult === hasError) {
      settleMalformed('plugin reply must carry exactly one of result/error');
      return;
    }
    if (hasError) {
      const error = msg['error'];
      if (!isRecord(error) || typeof error['code'] !== 'number') {
        settleMalformed('plugin error must carry a numeric code');
        return;
      }
      const code = error['code'] as number;
      if (!PLUGIN_RPC_ERROR_CODES.has(code)) {
        settleMalformed(`plugin returned disallowed RPC error code ${code}`);
        return;
      }
      this.pending.delete(id as number | string);
      clearTimeout(pending.timer);
      const message = typeof error['message'] === 'string' ? error['message'] : 'plugin error';
      pending.reject(new PluginHostError('RPC_ERROR', this.redactor.redact(message), code));
      return;
    }
    this.pending.delete(id as number | string);
    clearTimeout(pending.timer);
    pending.resolve(this.redactValue(msg['result']));
  }

  /** Redact every plugin output before it reaches a caller (ADR-033, DW-023). */
  private redactValue(value: unknown): unknown {
    if (typeof value === 'string') return this.redactor.redact(value);
    try {
      const text = this.redactor.redact(JSON.stringify(value));
      return JSON.parse(text) as unknown;
    } catch {
      return this.redactor.redact(String(value));
    }
  }

  private fail(error: PluginHostError): void {
    if (this.state === 'failed') return;
    this.state = 'failed';
    this.failureReason = error.message;
    for (const pending of this.pending.values()) {
      clearTimeout(pending.timer);
      pending.reject(error);
    }
    this.pending.clear();
    this.onTerminal(this, error.message);
    void this.handle.stop();
  }

  private request(method: string, params: unknown): Promise<unknown> {
    if (this.state === 'failed') {
      return Promise.reject(new PluginHostError('PLUGIN_FAILED', this.failureReason ?? 'plugin failed'));
    }
    if (this.stoppedFlag || this.state !== 'running') {
      return Promise.reject(new PluginHostError('PLUGIN_NOT_RUNNING', `plugin ${this.name} is not running`));
    }
    const stdin = this.handle.stdin;
    if (stdin === null) {
      return Promise.reject(new PluginHostError('PLUGIN_FAILED', 'plugin has no stdin'));
    }
    const id = this.nextId++;
    return new Promise<unknown>((resolve, reject) => {
      const timer = setTimeout(() => {
        const err = new PluginHostError(
          'PLUGIN_TIMEOUT',
          `plugin did not answer within maxTimeMs (${this.manifest.capabilities.maxTimeMs} ms)`,
        );
        // Settle this caller first, then fail the plugin (which rejects any
        // other pending calls and terminates the process).
        const timedOut = this.pending.get(id);
        if (timedOut) {
          this.pending.delete(id);
          clearTimeout(timedOut.timer);
          timedOut.reject(err);
        }
        this.fail(err);
      }, this.manifest.capabilities.maxTimeMs);
      this.pending.set(id, { resolve, reject, timer });
      try {
        stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params: params ?? {} }) + '\n');
      } catch (err) {
        this.pending.delete(id);
        clearTimeout(timer);
        reject(new PluginHostError('PLUGIN_FAILED', err instanceof Error ? err.message : String(err)));
      }
    });
  }

  async call(operation: string, params?: unknown): Promise<unknown> {
    return this.request(`${this.manifest.port}.${operation}`, params);
  }

  async listTools(): Promise<McpToolDescriptor[]> {
    const result = await this.request(`${this.manifest.port}.tools/list`, {});
    if (!isRecord(result) || !Array.isArray(result['tools'])) {
      throw new PluginHostError('MALFORMED_RPC', 'MCP tools/list result must carry a tools array');
    }
    return (result['tools'] as unknown[]).filter((t): t is McpToolDescriptor =>
      isRecord(t) && typeof t['name'] === 'string',
    ).map((t) => {
      const tool: McpToolDescriptor = { name: t['name'] as string };
      if (typeof t['description'] === 'string') tool.description = t['description'];
      if ('inputSchema' in t) tool.inputSchema = t['inputSchema'];
      return tool;
    });
  }

  async callTool(toolName: string, args?: Record<string, unknown>): Promise<McpToolOutcome> {
    const result = await this.request(`${this.manifest.port}.tools/call`, {
      name: toolName,
      arguments: args ?? {},
    });
    if (!isRecord(result) || !Array.isArray(result['content'])) {
      throw new PluginHostError('MALFORMED_RPC', 'MCP tool result must carry content[]');
    }
    const first = (result['content'] as unknown[])[0];
    const text = isRecord(first) && typeof first['text'] === 'string' ? (first['text'] as string) : '';
    const outcome: McpToolOutcome = {
      text: this.redactor.redact(text),
      isError: result['isError'] === true,
    };
    if (isRecord(result['structuredContent'])) {
      outcome.structuredContent = result['structuredContent'] as Record<string, unknown>;
    }
    return outcome;
  }

  async stop(): Promise<void> {
    if (this.stoppedFlag) return;
    this.stoppedFlag = true;
    if (this.state === 'running') this.state = 'stopped';
    for (const pending of this.pending.values()) {
      clearTimeout(pending.timer);
      pending.reject(new PluginHostError('PLUGIN_NOT_RUNNING', `plugin ${this.name} stopped`));
    }
    this.pending.clear();
    await this.handle.stop();
  }
}

export function createPluginHost(options: PluginHostOptions): PluginHost {
  const { backend } = options;
  const platform = options.platform ?? process.platform;
  const redactor = options.redactor ?? createRedactor();
  /** One hosted plugin per port in this task; a later task may register more. */
  const byPort = new Map<PluginPort, HostedPlugin | RegisteredManifest>();
  const terminalReasons = new Map<PluginPort, string>();

  function markFailed(plugin: HostedPlugin, reason: string): void {
    terminalReasons.set(plugin.port, reason);
  }

  async function resolveLevel(manifest: PluginManifest, startOptions?: StartOptions): Promise<SandboxLevel> {
    if (platform === 'win32') return 'L0';
    const levels = await backend.levels();
    const l1 = levels.find((l) => l.level === 'L1');
    if (l1?.available) return 'L1';
    const optIn = startOptions?.l0OptIn;
    // Explicit local opt-in is recorded per plugin and digest at approval
    // (later intake task); this host runs at L0 only when the opt-in names
    // this plugin AND its digest matches the manifest's approved pin.
    if (
      optIn &&
      optIn.pluginName === manifest.name &&
      manifest.digest !== undefined &&
      optIn.digest === manifest.digest
    ) {
      return 'L0';
    }
    const reason = l1?.reason ?? 'L1 unavailable';
    throw new PluginHostError(
      'SANDBOX_UNAVAILABLE',
      `L1 unavailable (${reason}); plugin not started — L0 (${REDUCED_ISOLATION_LABEL}) is offered with an explicit opt-in`,
    );
  }

  function registerManifest(input: unknown): RegisteredManifest {
    const validation = validateManifest(input);
    if (!validation.ok) {
      const detail = validation.issues.map((i) => `${i.path}: ${i.reason}`).join('; ');
      throw new PluginHostError('MANIFEST_INVALID', `plugin manifest rejected: ${detail}`);
    }
    const manifest = validation.manifest;
    if (manifest.kind !== 'manifest') {
      const protocol = checkProtocol(manifest);
      if (!protocol.ok) {
        throw new PluginHostError('UNSUPPORTED_PROTOCOL', `plugin ${manifest.name} refused: ${protocol.reason}`);
      }
    }
    const registered: RegisteredManifest = {
      kind: 'manifest',
      state: 'approved',
      manifest,
      async call(): Promise<unknown> {
        throw new PluginHostError('KIND1_NO_PROCESS', `Kind 1 manifest "${manifest.name}" has no process to call`);
      },
    };
    byPort.set(manifest.port, registered);
    return registered;
  }

  async function start(input: unknown, startOptions?: StartOptions): Promise<RunningPlugin> {
    const validation = validateManifest(input);
    if (!validation.ok) {
      const detail = validation.issues.map((i) => `${i.path}: ${i.reason}`).join('; ');
      throw new PluginHostError('MANIFEST_INVALID', `plugin manifest rejected: ${detail}`);
    }
    const manifest = validation.manifest;
    const protocol = checkProtocol(manifest);
    if (!protocol.ok) {
      throw new PluginHostError('UNSUPPORTED_PROTOCOL', `plugin ${manifest.name} refused: ${protocol.reason}`);
    }
    if (manifest.kind === 'manifest') {
      // Kind 1 manifests are data only: validated, never executed (ADR-034).
      registerManifest(manifest);
      throw new PluginHostError('KIND1_NO_PROCESS', `Kind 1 manifest "${manifest.name}" has no process to start`);
    }

    let level: SandboxLevel;
    try {
      level = await resolveLevel(manifest, startOptions);
    } catch (err) {
      // A pre-start refusal (e.g. L1 unavailable) is the port's recorded
      // reason: status reports unavailable with the L0 offer, never silent.
      if (err instanceof PluginHostError) terminalReasons.set(manifest.port, err.message);
      throw err;
    }
    const handle = await backend.run(sandboxSpecFor(manifest), level);
    const exit = await Promise.race([
      handle.exit,
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 0)),
    ]);
    if (exit?.reason === 'sandbox-unavailable') {
      const err = new PluginHostError(
        'SANDBOX_UNAVAILABLE',
        `sandbox refused to start plugin ${manifest.name} at ${level}: ${handle.detail}`,
      );
      terminalReasons.set(manifest.port, err.message);
      throw err;
    }

    const plugin = new HostedPlugin({
      manifest,
      handle,
      redactor,
      onTerminal: markFailed,
    });
    byPort.set(manifest.port, plugin);
    terminalReasons.delete(manifest.port);
    return plugin;
  }

  function portStatus(port: PluginPort): PortStatus {
    const current = byPort.get(port);
    if (current === undefined) {
      const reason = terminalReasons.get(port);
      return {
        port,
        available: false,
        state: reason ? 'failed' : 'never-started',
        ...(reason ? { reason } : {}),
      };
    }
    if ('kind' in current) {
      return {
        port,
        available: false,
        state: 'approved',
        pluginName: current.manifest.name,
        reason: 'Kind 1 manifest (data only) has no running process',
      };
    }
    const available = current.state === 'running';
    return {
      port,
      available,
      state: current.state,
      pluginName: current.name,
      level: current.level,
      levelLabel: current.levelLabel,
      ...(available ? {} : { reason: terminalReasons.get(port) ?? `plugin is ${current.state}` }),
    };
  }

  async function stopPlugin(name: string): Promise<boolean> {
    for (const current of byPort.values()) {
      if ('kind' in current) continue;
      if (current.name !== name) continue;
      await current.stop();
      return true;
    }
    return false;
  }

  return { registerManifest, start, portStatus, stopPlugin };
}
