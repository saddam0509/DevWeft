// Ideation port (ai-requirements-chat-and-spec-pipeline; DW-003, DW-005,
// DW-011, DW-015, DW-022, DW-023; ADR-015, ADR-018, ADR-021, ADR-036):
// provider-neutral multi-turn requirements chat with dual adapters
// (OpenAI/Anthropic-compatible HTTP + native CLI), a free-only cost policy,
// a safe BRS Markdown exporter and an OpenSpec change scaffolder.
// Pure helpers plus injectable adapters; zero new dependencies; no global
// config mutation; never stores credentials (API keys come from env only).

import { execFile, spawn } from 'node:child_process';
import { basename } from 'node:path';
import { existsSync, mkdirSync, readFileSync, realpathSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';

export class IdeationError extends Error {
  readonly code: string;
  readonly status: number;
  constructor(message: string, status: number, code: string) {
    super(message);
    this.name = 'IdeationError';
    this.code = code;
    this.status = status;
  }
}

export type IdeationAdapterKind = 'http-openai' | 'http-anthropic' | 'native-cli';
export type IdeationCostClass = 'free' | 'paid' | 'unknown';
export type IdeationPolicy = 'free-only' | 'any';

export interface IdeationConfig {
  adapter: IdeationAdapterKind;
  model: string;
  baseUrl: string | null;
  command: string | null;
  costClass: IdeationCostClass;
  policy: IdeationPolicy;
  projectId: string | null;
  title: string;
  /** The project folder a native CLI runs in, so the chat reads the user's code (never DevWeft's own install). */
  cwd?: string | null;
}

export interface IdeationTurn {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface IdeationReply {
  ok: true;
  content: string;
}

export interface IdeationFailure {
  ok: false;
  code: 'policy-refused' | 'invalid-config' | 'upstream-error';
  message: string;
  status: number;
}

const ADAPTERS: readonly IdeationAdapterKind[] = ['http-openai', 'http-anthropic', 'native-cli'];
const COST_CLASSES: readonly IdeationCostClass[] = ['free', 'paid', 'unknown'];
const POLICIES: readonly IdeationPolicy[] = ['free-only', 'any'];

/** Validate untrusted request input into an IdeationConfig. */
export function parseIdeationConfig(raw: unknown): IdeationConfig {
  const v = (raw !== null && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const adapter = typeof v.adapter === 'string' && (ADAPTERS as readonly string[]).includes(v.adapter) ? (v.adapter as IdeationAdapterKind) : null;
  if (adapter === null) throw new IdeationError('adapter must be one of http-openai, http-anthropic, native-cli', 400, 'bad-request');
  const model = typeof v.model === 'string' ? v.model.trim() : '';
  if (model === '' || model.length > 200) throw new IdeationError('model is required (1-200 chars)', 400, 'bad-request');
  const baseUrlRaw = typeof v.baseUrl === 'string' ? v.baseUrl.trim() : '';
  let baseUrl: string | null = null;
  if (adapter !== 'native-cli') {
    if (baseUrlRaw === '') throw new IdeationError('baseUrl is required for HTTP adapters (e.g. http://127.0.0.1:8080/v1)', 400, 'bad-request');
    let parsed: URL;
    try {
      parsed = new URL(baseUrlRaw);
    } catch {
      throw new IdeationError(`baseUrl is not a valid URL: ${baseUrlRaw}`, 400, 'bad-request');
    }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') throw new IdeationError('baseUrl must use http or https', 400, 'bad-request');
    baseUrl = parsed.toString().replace(/\/$/, '');
  }
  const command = typeof v.command === 'string' ? v.command.trim() : '';
  if (adapter === 'native-cli' && command === '') throw new IdeationError('command is required for native-cli adapter (e.g. "opencode run")', 400, 'bad-request');
  const costClass = typeof v.costClass === 'string' && (COST_CLASSES as readonly string[]).includes(v.costClass) ? (v.costClass as IdeationCostClass) : 'unknown';
  const policy = typeof v.policy === 'string' && (POLICIES as readonly string[]).includes(v.policy) ? (v.policy as IdeationPolicy) : 'free-only';
  const projectId = typeof v.projectId === 'string' && v.projectId.trim() !== '' ? v.projectId.trim() : null;
  const title = typeof v.title === 'string' && v.title.trim() !== '' ? v.title.trim().slice(0, 120) : `${model} requirements chat`;
  return { adapter, model, baseUrl, command: command === '' ? null : command, costClass, policy, projectId, title };
}

/**
 * Free-only policy gate (DW-011): a session may call an upstream route only
 * when its cost class is explicitly `free`. Paid and unknown-price routes are
 * refused before any network call. `policy: 'any'` opts out explicitly.
 */
export function policyRefusal(config: IdeationConfig): string | null {
  if (config.policy !== 'free-only') return null;
  if (config.costClass === 'free') return null;
  const why = config.costClass === 'unknown' ? 'its price is unknown' : `it is a ${config.costClass} route`;
  return `free-only policy refuses ${config.adapter}/${config.model}: ${why}. Choose a free route (cost class "free") or set policy to "any".`;
}

export interface IdeationDeps {
  fetchImpl?: typeof fetch;
  runCli?: (argv: string[], prompt: string, signal?: AbortSignal, cwd?: string) => Promise<{ ok: true; stdout: string } | { ok: false; message: string }>;
  /** Key bound to the registered provider whose base URL this is (vault, by reference); null when none. */
  resolveApiKey?: (baseUrl: string) => string | null;
}

/** Streaming hooks (chat-streaming): deltas in arrival order; aborting stops the provider call. */
export interface IdeationStream {
  onDelta(text: string): void;
  signal?: AbortSignal | undefined;
}

/** CLI output shown to a person: terminal escapes and control characters dropped, one short line. */
export function plainCliText(text: string): string {
  return text.replace(/\u001b\[[0-9;?]*[ -/]*[@-~]/g, '').replace(/\u001b\][^\u0007]*(\u0007|\u001b\\)/g, '').replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 300);
}
const cliName = (argv: readonly string[]): string => (argv[0] ?? '').split(/[\\/]/).pop() ?? '';

function runCliDefault(argv: string[], prompt: string, signal?: AbortSignal, cwd?: string): Promise<{ ok: true; stdout: string } | { ok: false; message: string }> {
  return new Promise((resolvePromise) => {
    if (argv.length === 0) {
      resolvePromise({ ok: false, message: 'empty native CLI command' });
      return;
    }
    execFile(argv[0] as string, [...argv.slice(1), prompt], { timeout: 120_000, maxBuffer: 2 * 1024 * 1024, encoding: 'utf8', ...(signal ? { signal } : {}), ...(cwd ? { cwd } : {}) }, (err, stdout, stderr) => {
      if (err) {
        resolvePromise({ ok: false, message: `${cliName(argv)}: ${plainCliText(String(stderr || err.message))}` });
        return;
      }
      resolvePromise({ ok: true, stdout: String(stdout) });
    });
  });
}

/**
 * Streaming CLI runs (cli-chat-streaming): CLIs with a structured stream get
 * their stream flag and a parser; any other CLI streams raw stdout chunks.
 *  - claude -p: `--output-format stream-json --include-partial-messages --verbose`, text_delta events, final `result`.
 *  - opencode run: `--format json`, one `text` event per finished text part.
 */
type CliStreamMode = 'claude' | 'opencode' | 'raw';
export function cliStreamPlan(argv: readonly string[]): { argv: string[]; mode: CliStreamMode } {
  const bin = basename(argv[0] ?? '');
  if (bin === 'claude' && argv.includes('-p') && !argv.includes('--output-format')) {
    return { argv: [...argv, '--output-format', 'stream-json', '--include-partial-messages', '--verbose'], mode: 'claude' };
  }
  if (bin === 'opencode' && argv[1] === 'run' && !argv.includes('--format')) return { argv: [...argv, '--format', 'json'], mode: 'opencode' };
  return { argv: [...argv], mode: 'raw' };
}

/** One stdout line of a structured CLI stream → reply text to append (delta) and/or the final full text. */
export function parseCliStreamLine(mode: 'claude' | 'opencode', line: string): { delta?: string; final?: string } {
  let j: Record<string, unknown>;
  try { j = JSON.parse(line) as Record<string, unknown>; } catch { return {}; }
  if (mode === 'claude') {
    const ev = j.event as { type?: string; delta?: { type?: string; text?: unknown } } | undefined;
    if (j.type === 'stream_event' && ev?.type === 'content_block_delta' && ev.delta?.type === 'text_delta' && typeof ev.delta.text === 'string') return { delta: ev.delta.text };
    if (j.type === 'result' && typeof j.result === 'string') return { final: j.result };
    return {};
  }
  const part = j.part as { text?: unknown } | undefined;
  if (j.type === 'text' && typeof part?.text === 'string' && part.text !== '') return { delta: part.text };
  return {};
}

function runCliStreaming(argv: readonly string[], prompt: string, onDelta: (text: string) => void, signal?: AbortSignal, cwd?: string): Promise<{ ok: true; stdout: string } | { ok: false; message: string }> {
  return new Promise((resolvePromise) => {
    if (argv.length === 0) { resolvePromise({ ok: false, message: 'empty native CLI command' }); return; }
    const plan = cliStreamPlan(argv);
    const child = spawn(plan.argv[0] as string, [...plan.argv.slice(1), prompt], { stdio: ['ignore', 'pipe', 'pipe'], ...(signal ? { signal } : {}), ...(cwd ? { cwd } : {}) });
    let raw = '';
    let text = '';
    let final: string | null = null;
    let pending = '';
    let stderr = '';
    const MAX = 2 * 1024 * 1024;
    const timer = setTimeout(() => child.kill('SIGTERM'), 120_000);
    const emit = (d: string): void => {
      // OpenCode parts are separate blocks: keep them apart like the terminal shows them.
      const piece = plan.mode === 'opencode' && text !== '' ? `\n\n${d}` : d;
      text += piece;
      onDelta(piece);
    };
    child.stdout.setEncoding('utf8');
    child.stdout.on('data', (chunk: string) => {
      if (raw.length < MAX) raw += chunk;
      if (plan.mode === 'raw') { emit(chunk); return; }
      pending += chunk;
      let nl: number;
      while ((nl = pending.indexOf('\n')) >= 0) {
        const out = parseCliStreamLine(plan.mode, pending.slice(0, nl));
        pending = pending.slice(nl + 1);
        if (out.delta !== undefined) emit(out.delta);
        if (out.final !== undefined) final = out.final;
      }
    });
    child.stderr.setEncoding('utf8');
    child.stderr.on('data', (c: string) => { if (stderr.length < 4000) stderr += c; });
    child.on('error', (err) => { clearTimeout(timer); resolvePromise({ ok: false, message: `${cliName(argv)}: ${plainCliText(err.message)}` }); });
    child.on('close', (code) => {
      clearTimeout(timer);
      if (pending !== '' && plan.mode !== 'raw') {
        const out = parseCliStreamLine(plan.mode, pending);
        if (out.delta !== undefined) emit(out.delta);
        if (out.final !== undefined) final = out.final;
      }
      if (code !== 0) { resolvePromise({ ok: false, message: `${cliName(argv)}: ${plainCliText(stderr || `exited with ${code}`)}` }); return; }
      // Structured stream with no text parsed (format changed?): fall back to the raw output.
      const content = plan.mode === 'raw' ? raw : (final ?? (text !== '' ? text : raw));
      resolvePromise({ ok: true, stdout: content });
    });
  });
}

/** Chat runs read-only: OpenCode gets its built-in `plan` agent unless the command names one. */
export function chatArgv(command: string | null): string[] {
  const argv = (command ?? '').split(/\s+/).filter((s) => s !== '');
  const bin = (argv[0] ?? '').split(/[\\/]/).pop();
  if (bin === 'opencode' && argv[1] === 'run' && !argv.includes('--agent')) argv.push('--agent', 'plan');
  return argv;
}

function buildTranscript(messages: readonly IdeationTurn[]): string {
  return messages.map((m) => `${m.role.toUpperCase()}: ${m.content}`).join('\n\n');
}

const SYSTEM_PROMPT =
  'You are a requirements analyst helping a user turn an idea into a clear Business Requirements Specification (BRS). ' +
  'Ask clarifying questions when needed. Keep answers concise, structured and honest about assumptions. ' +
  'When the user is ready, summarise: problem, users, goals, scope in/out, requirements and acceptance criteria.';

// A seeded session (Learn interview/mentor) replaces the analyst role with its own context.
const seedOf = (messages: readonly IdeationTurn[]): string | null => messages.find((m) => m.role === 'system')?.content ?? null;
const systemPrompt = (messages: readonly IdeationTurn[]): string => seedOf(messages) ?? SYSTEM_PROMPT;
const spoken = (messages: readonly IdeationTurn[]): IdeationTurn[] => messages.filter((m) => m.role !== 'system');

/**
 * One provider-neutral completion call through the configured adapter. With
 * `stream`, http-openai asks for SSE and forwards each content delta; other
 * adapters (and a provider that answers plain JSON) deliver the whole reply
 * as one delta. The returned content is always the full reply.
 */
export async function requestIdeationReply(
  config: IdeationConfig,
  messages: readonly IdeationTurn[],
  deps: IdeationDeps = {},
  stream?: IdeationStream,
): Promise<IdeationReply | IdeationFailure> {
  const refusal = policyRefusal(config);
  if (refusal !== null) return { ok: false, code: 'policy-refused', status: 403, message: refusal };

  if (config.adapter === 'native-cli') {
    const runCli = deps.runCli ?? runCliDefault;
    const argv = chatArgv(config.command);
    const cwd = config.cwd ?? undefined;
    const prompt = `${systemPrompt(messages)}\n\nConversation so far:\n${buildTranscript(spoken(messages))}\n\n${seedOf(messages) === null ? 'Respond as the requirements analyst' : 'Respond in the role described above'} to the last USER message.`;
    // Streaming asks the CLI for its structured stream (cli-chat-streaming); a test runCli keeps the one-delta path.
    let streamed = false;
    const res = stream && !deps.runCli
      ? await runCliStreaming(argv, prompt, (d) => { streamed = true; stream.onDelta(d); }, stream.signal, cwd)
      : await runCli(argv, prompt, stream?.signal, cwd);
    if (!res.ok) return { ok: false, code: 'upstream-error', status: 502, message: res.message };
    const content = res.stdout.trim();
    if (content === '') return { ok: false, code: 'upstream-error', status: 502, message: 'native CLI returned an empty reply' };
    if (!streamed) stream?.onDelta(content);
    return { ok: true, content };
  }

  const fetchImpl = deps.fetchImpl ?? fetch;
  const apiKey = deps.resolveApiKey?.(config.baseUrl ?? '') ?? process.env.DEVWEFT_IDEATION_API_KEY ?? '';
  const turns: IdeationTurn[] = [{ role: 'system', content: systemPrompt(messages) }, ...spoken(messages)];
  let url: string;
  let headers: Record<string, string> = { 'content-type': 'application/json' };
  let body: string;
  if (config.adapter === 'http-openai') {
    url = `${config.baseUrl}/chat/completions`;
    if (apiKey !== '') headers.authorization = `Bearer ${apiKey}`;
    body = JSON.stringify({ model: config.model, messages: turns, stream: stream !== undefined });
  } else {
    url = `${config.baseUrl}/messages`;
    if (apiKey !== '') headers['x-api-key'] = apiKey;
    headers['anthropic-version'] = '2023-06-01';
    body = JSON.stringify({
      model: config.model,
      max_tokens: 2048,
      system: systemPrompt(messages),
      messages: spoken(messages).map((m) => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: m.content })),
    });
  }
  try {
    const timeout = AbortSignal.timeout(120_000);
    const signal = stream?.signal ? AbortSignal.any([timeout, stream.signal]) : timeout;
    const res = await fetchImpl(url, { method: 'POST', headers, body, signal });
    if (res.ok && stream && res.body && (res.headers.get('content-type') ?? '').includes('text/event-stream')) {
      const content = await readOpenAiSse(res.body, stream.onDelta);
      if (content.trim() === '') return { ok: false, code: 'upstream-error', status: 502, message: 'upstream response carried no assistant text' };
      return { ok: true, content };
    }
    const text = await res.text();
    if (!res.ok) return { ok: false, code: 'upstream-error', status: 502, message: `upstream ${res.status}: ${text.slice(0, 300)}` };
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      return { ok: false, code: 'upstream-error', status: 502, message: 'upstream returned non-JSON' };
    }
    const content = extractAssistantText(parsed, config.adapter);
    if (content === null) return { ok: false, code: 'upstream-error', status: 502, message: 'upstream response carried no assistant text' };
    stream?.onDelta(content);
    return { ok: true, content };
  } catch (err) {
    return { ok: false, code: 'upstream-error', status: 502, message: `upstream request failed: ${err instanceof Error ? err.message : String(err)}` };
  }
}

/** Read an OpenAI chat-completions SSE body (`data: {choices:[{delta:{content}}]}` … `data: [DONE]`); returns the concatenation. */
async function readOpenAiSse(body: ReadableStream<Uint8Array>, onDelta: (text: string) => void): Promise<string> {
  const decoder = new TextDecoder();
  let buffer = '';
  let content = '';
  const handle = (line: string): boolean => {
    if (!line.startsWith('data:')) return false;
    const payload = line.slice(5).trim();
    if (payload === '[DONE]') return true;
    let chunk: unknown;
    try {
      chunk = JSON.parse(payload);
    } catch {
      return false;
    }
    const choices = (chunk as { choices?: Array<{ delta?: { content?: unknown } }> } | null)?.choices;
    const piece = Array.isArray(choices) ? choices[0]?.delta?.content : undefined;
    if (typeof piece === 'string' && piece !== '') {
      content += piece;
      onDelta(piece);
    }
    return false;
  };
  for await (const bytes of body) {
    buffer += decoder.decode(bytes, { stream: true });
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? '';
    for (const line of lines) if (handle(line)) return content;
  }
  handle(buffer + decoder.decode());
  return content;
}

function extractAssistantText(parsed: unknown, adapter: 'http-openai' | 'http-anthropic'): string | null {
  const root = (parsed !== null && typeof parsed === 'object' ? parsed : {}) as Record<string, unknown>;
  if (adapter === 'http-openai') {
    const choices = Array.isArray(root.choices) ? (root.choices as Array<Record<string, unknown>>) : [];
    const message = choices[0]?.message as Record<string, unknown> | undefined;
    return typeof message?.content === 'string' && message.content.trim() !== '' ? message.content : null;
  }
  const blocks = Array.isArray(root.content) ? (root.content as Array<Record<string, unknown>>) : [];
  const text = blocks.filter((b) => b.type === 'text' && typeof b.text === 'string').map((b) => b.text as string).join('').trim();
  return text === '' ? null : text;
}

// --- BRS Markdown export ----------------------------------------------------

const SLUG_RE = /^[a-z0-9][a-z0-9._-]{0,63}$/;

/** Validate an export/draft slug: lowercase slug chars only, no traversal. */
export function validateSlug(slug: string): string {
  if (typeof slug !== 'string' || !SLUG_RE.test(slug) || slug.includes('..')) {
    throw new IdeationError(`invalid slug ${JSON.stringify(slug)}: use lowercase letters, digits, dot, dash or underscore (max 64, no "..")`, 400, 'bad-request');
  }
  return slug;
}

/** Render a BRS/PRD Markdown document from the session transcript. */
export function renderBrsMarkdown(title: string, messages: readonly IdeationTurn[]): string {
  const lines: string[] = [`# Business Requirements Specification — ${title}`, ''];
  lines.push('> Drafted from a DevWeft Idea & Spec chat. Review every requirement before approving.');
  for (const m of messages) {
    if (m.role === 'system') continue;
    lines.push('', m.role === 'user' ? '## User' : '## Analyst', '', m.content.trim());
  }
  lines.push('');
  return lines.join('\n');
}

export interface ExportBrsResult {
  path: string;
  relativePath: string;
}

/**
 * Write the BRS to `<projectRoot>/docs/requirements/<slug>.md`. Refuses path
 * escapes and existing files unless `overwrite` is true. Returns the real path.
 */
export function exportBrsToProject(
  projectRoot: string,
  slug: string,
  markdown: string,
  options: { overwrite?: boolean } = {},
): ExportBrsResult {
  validateSlug(slug);
  if (!existsSync(projectRoot)) throw new IdeationError(`project root not found: ${projectRoot}`, 404, 'not-found');
  const rootReal = realpathSync(resolve(projectRoot));
  const dir = join(rootReal, 'docs', 'requirements');
  mkdirSync(dir, { recursive: true });
  const dirReal = realpathSync(dir);
  if (!(dirReal === rootReal || dirReal.startsWith(rootReal + sep))) {
    throw new IdeationError('export directory escapes the project root', 400, 'bad-request');
  }
  const target = join(dirReal, `${slug}.md`);
  if (!target.startsWith(dirReal + sep)) throw new IdeationError('export path escapes docs/requirements', 400, 'bad-request');
  if (existsSync(target)) {
    if (options.overwrite !== true) throw new IdeationError(`file already exists: docs/requirements/${slug}.md (pass overwrite: true to replace it)`, 409, 'conflict');
    if (statSync(target).isSymbolicLink()) throw new IdeationError('refusing to overwrite a symlink', 400, 'bad-request');
  }
  writeFileSync(target, markdown, { encoding: 'utf8', flag: options.overwrite === true ? 'w' : 'wx' });
  return { path: target, relativePath: `docs/requirements/${slug}.md` };
}

// --- OpenSpec change scaffolder --------------------------------------------

export interface OpenSpecDraftInput {
  projectRoot: string;
  slug: string;
  title: string;
  summary: string;
  /** Parsed conversation draft (draft-from-conversation); the fixed template when absent. */
  draft?: ConversationDraft;
}

// --- Draft from conversation (draft-from-conversation; DW-022, ADR-021) ------

export interface DraftScenario { when: string; then: string }
export interface DraftRequirement { name: string; text: string; scenarios: DraftScenario[] }
export interface DraftTask { title: string; objective: string; acceptance: string }

/**
 * The drafted Objective/Acceptance per tasks.md item, read back from the file renderDraftFiles wrote, so a
 * later Validate & Sync (a separate call from the draft) still gives tasks their drafted contract.
 */
export function draftTasksFromText(text: string): Map<string, DraftTask> {
  const out = new Map<string, DraftTask>();
  let current: { id: string; title: string; objective: string; acceptance: string } | null = null;
  const flush = () => { if (current && current.objective !== '' && current.acceptance !== '') out.set(current.id, { title: current.title, objective: current.objective, acceptance: current.acceptance }); };
  for (const line of text.split(/\r?\n/)) {
    const item = /^-\s+\[[ xX]\]\s+([0-9]+(?:\.[0-9]+)*)\s+(.*)$/.exec(line);
    if (item) { flush(); current = { id: item[1] as string, title: (item[2] as string).trim(), objective: '', acceptance: '' }; continue; }
    const detail = /^\s+-\s+(Objective|Acceptance):\s+(.*)$/.exec(line);
    if (detail && current) current[detail[1] === 'Objective' ? 'objective' : 'acceptance'] = (detail[2] as string).trim();
  }
  flush();
  return out;
}
export interface ConversationDraft { why: string; requirements: DraftRequirement[]; tasks: DraftTask[] }

export const DRAFT_PROMPT =
  'You turn a requirements chat into an OpenSpec change. Reply with JSON only: no prose, no code fence. ' +
  'Use exactly this shape: {"why": "one paragraph: the problem and who it is for", ' +
  '"requirements": [{"name": "short requirement name", "text": "one sentence using SHALL", ' +
  '"scenarios": [{"when": "a condition or action", "then": "the observable outcome"}]}], ' +
  '"tasks": [{"title": "a small task one developer can finish in under a day", ' +
  '"objective": "what the task achieves", "acceptance": "how to check it is done"}]}. ' +
  'Give 1-8 requirements with 1-4 scenarios each, and 2-12 small tasks in build order. ' +
  // Review refuses an empty diff, so a read-only task could never pass.
  'Every task must change files (code, tests or docs); never a task that only inspects, reads or runs tests: fold those checks into the acceptance of a task that changes code. ' +
  'Use only what was agreed in the conversation; do not invent features.';

const DRAFT_TRANSCRIPT_MAX = 12_000;

/** Fixed system prompt plus the bounded transcript (last characters kept), as chat turns. */
export function draftPromptTurns(title: string, messages: readonly IdeationTurn[]): IdeationTurn[] {
  const transcript = buildTranscript(spoken(messages)).slice(-DRAFT_TRANSCRIPT_MAX);
  return [
    { role: 'system', content: DRAFT_PROMPT },
    { role: 'user', content: `Chat title: ${title}\n\nConversation:\n${transcript}\n\nReturn the JSON draft now.` },
  ];
}

const str = (v: unknown): string => (typeof v === 'string' ? v : '');

/**
 * Untrusted model text → plain Markdown text: control characters dropped,
 * truncated, optionally one line, `<` escaped everywhere and a leading
 * Markdown marker (heading, list, quote, fence, table, numbered item)
 * escaped, so it cannot add headings, task lines, fences or HTML.
 */
export function draftText(v: unknown, max: number, oneLine: boolean): string {
  let t = str(v).replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, ' ');
  t = oneLine ? t.replace(/\s+/g, ' ').trim() : t.replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
  t = t.slice(0, max).trim();
  return t.split('\n').map((line) => line.trim().replace(/\\/g, '\\\\').replace(/</g, '\\<').replace(/^(`{3,}|~{3,}|[#>*+|=-]|\d+[.)])/, '\\$1')).join('\n');
}

/** Parse and bound a model draft. Returns the reason on failure. */
/** Escaped Markdown text back to plain words, for task fields stored outside Markdown. */
export function plainDraftText(t: string): string {
  return t.replace(/\\</g, '<').replace(/^\\(`{3,}|~{3,}|[#>*+|=-]|\d+[.)])/gm, '$1');
}

export function parseConversationDraft(reply: string): { ok: true; draft: ConversationDraft } | { ok: false; reason: string } {
  const start = reply.indexOf('{');
  const end = reply.lastIndexOf('}');
  if (start < 0 || end <= start) return { ok: false, reason: 'the reply holds no JSON object' };
  let raw: unknown;
  try {
    raw = JSON.parse(reply.slice(start, end + 1));
  } catch {
    return { ok: false, reason: 'the reply is not valid JSON' };
  }
  const o = (raw !== null && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const list = (v: unknown): Record<string, unknown>[] => (Array.isArray(v) ? v.filter((x) => x !== null && typeof x === 'object') as Record<string, unknown>[] : []);
  const why = draftText(o.why, 2000, false);
  if (why === '') return { ok: false, reason: 'the draft has no "why"' };
  const requirements: DraftRequirement[] = [];
  for (const r of list(o.requirements)) {
    // shortcut: text capped at 400 (design says 600) so the rendered requirement stays under strict's 500-char limit.
    const name = draftText(r.name, 120, true);
    const text = draftText(r.text, 400, true);
    const scenarios = list(r.scenarios)
      .map((s) => ({ when: draftText(s.when, 300, true), then: draftText(s.then, 300, true) }))
      .filter((s) => s.when !== '' && s.then !== '')
      .slice(0, 4);
    if (name !== '' && text !== '' && scenarios.length > 0) requirements.push({ name, text, scenarios });
    if (requirements.length === 8) break;
  }
  if (requirements.length === 0) return { ok: false, reason: 'the draft has no complete requirement (name, text and a WHEN/THEN scenario)' };
  const tasks: DraftTask[] = [];
  for (const t of list(o.tasks)) {
    const task = { title: draftText(t.title, 140, true), objective: draftText(t.objective, 600, true), acceptance: draftText(t.acceptance, 600, true) };
    if (task.title !== '' && task.objective !== '' && task.acceptance !== '') tasks.push(task);
    if (tasks.length === 12) break;
  }
  if (tasks.length < 2) return { ok: false, reason: 'the draft needs at least two complete tasks (title, objective, acceptance)' };
  return { ok: true, draft: { why, requirements, tasks } };
}

/** The four change files rendered from a parsed draft (same fixed names as the template). */
export function renderDraftFiles(slug: string, title: string, draft: ConversationDraft): Record<string, string> {
  const seen = new Set<string>();
  const reqs = draft.requirements.map((r) => {
    let name = r.name;
    for (let n = 2; seen.has(name.toLowerCase()); n++) name = `${r.name} (${n})`;
    seen.add(name.toLowerCase());
    const text = /\b(SHALL|MUST)\b/.test(r.text) ? r.text : `The system SHALL ensure that ${r.text.charAt(0).toLowerCase()}${r.text.slice(1)}`;
    const scenarios = r.scenarios.map((s) => `#### Scenario: ${s.when.slice(0, 80).trim()}\n- **WHEN** ${s.when}\n- **THEN** ${s.then}\n`);
    return `### Requirement: ${name}\n${text}\n\n${scenarios.join('\n')}`;
  });
  const reqList = draft.requirements.map((r) => `- ${r.name}`).join('\n');
  const taskLines = draft.tasks.map((t, i) => `- [ ] 1.${i + 1} ${t.title}\n  - Objective: ${t.objective}\n  - Acceptance: ${t.acceptance}`).join('\n');
  return {
    'proposal.md': `# Proposal: ${slug}\n\n## Why\n${draft.why}\n\n## What Changes\n${reqList}\n\n## Traceability\n- **PRD:** drafted from the Idea & Spec chat "${draftText(title, 120, true)}"; confirm PRD ids during review.\n- **ADRs:** ADR-036\n- **GitHub issue:** none yet\n\n## Owner approval required\n- None (drafted from the conversation; review before implementation).\n`,
    'design.md': `# Design: ${slug}\n\n## Context\n${draft.why}\n\n## Approach\nImplement the requirements in specs/requirements/spec.md through the tasks in tasks.md, in order.\n\n## Platform notes\n- Windows/macOS/Linux: same behaviour everywhere.\n`,
    'tasks.md': `# Tasks: ${slug}\n\n${taskLines}\n`,
    'specs/requirements/spec.md': `## ADDED Requirements\n\n${reqs.join('\n')}`,
  };
}

/** Create `openspec/changes/<slug>/` with a strict-valid delta scaffold. */
export function scaffoldOpenSpecChange(input: OpenSpecDraftInput): { dir: string; relativePath: string; files: string[] } {
  const slug = input.slug;
  validateSlug(slug);
  if (!existsSync(input.projectRoot)) throw new IdeationError(`project root not found: ${input.projectRoot}`, 404, 'not-found');
  const rootReal = realpathSync(resolve(input.projectRoot));
  const changesDir = join(rootReal, 'openspec', 'changes');
  const dir = join(changesDir, slug);
  if (existsSync(dir)) throw new IdeationError(`OpenSpec change already exists: openspec/changes/${slug}`, 409, 'conflict');
  const title = input.title.trim() === '' ? slug : input.title.trim().replace(/\s+/g, ' ').slice(0, 120);
  const summary = input.summary.trim() === '' ? `Requirements for ${title}.` : input.summary.trim().slice(0, 4000);
  mkdirSync(join(dir, 'specs', 'requirements'), { recursive: true });
  const files: Record<string, string> = input.draft ? renderDraftFiles(slug, title, input.draft) : {
    'proposal.md': `# Proposal: ${slug}\n\n## Problem\n${summary}\n\n## Traceability\n- **PRD:** drafted from the Idea & Spec chat; confirm PRD ids during review.\n- **ADRs:** ADR-036\n- **GitHub issue:** none yet\n- **EXECUTION.md scenarios:** drafted from requirements\n\n## Out of scope\n- Anything not listed in the summary above.\n\n## Owner approval required\n- None (drafted by the Ideation pipeline; review before implementation).\n`,
    'design.md': `# Design: ${slug}\n\n## Architecture\n${summary}\n\n## Platform notes\n- Windows/macOS/Linux: same behaviour everywhere.\n`,
    // DevWeft validates the change itself (validateOpenSpecDefault); a worker's sandbox has no openspec CLI, so no task asks it to.
    'tasks.md': `# Tasks: ${slug}\n\n- [ ] 1.1 Review the drafted requirements and confirm scope.\n- [ ] 1.2 Implement the change with targeted tests.\n`,
    'specs/requirements/spec.md': `## ADDED Requirements\n\n### Requirement: ${title} (drafted)\nThe system SHALL implement the requirements agreed in the Idea & Spec chat for this change.\n\n#### Scenario: Drafted requirement is implemented and verified\n- **WHEN** the drafted change is implemented\n- **THEN** the behaviour matches the agreed requirements and its tests pass\n`,
  };
  for (const [rel, content] of Object.entries(files)) {
    writeFileSync(join(dir, rel), content, { encoding: 'utf8', flag: 'wx' });
  }
  return { dir, relativePath: `openspec/changes/${slug}`, files: Object.keys(files) };
}

export interface OpenSpecValidationResult {
  ok: boolean;
  output: string;
}

/** Default strict validator: runs `openspec validate <slug> --strict` in the project root. */
export function validateOpenSpecDefault(projectRoot: string, slug: string): Promise<OpenSpecValidationResult> {
  return new Promise((resolvePromise) => {
    // Windows resolves npm's openspec.cmd shim only through the shell. The
    // arguments here are fixed words plus an already validated slug.
    execFile('openspec', ['validate', slug, '--strict'], { cwd: projectRoot, timeout: 60_000, maxBuffer: 1024 * 1024, encoding: 'utf8', windowsHide: true, shell: process.platform === 'win32' }, (err, stdout, stderr) => {
      if (err) {
        resolvePromise({ ok: false, output: String(stderr || stdout || err.message).trim().slice(0, 2000) });
        return;
      }
      resolvePromise({ ok: true, output: String(stdout).trim().slice(0, 2000) });
    });
  });
}

export interface OpenSpecTaskItem {
  id: string;
  title: string;
  ticked: boolean;
}

/** Read dotted-decimal checkbox items from a change's `tasks.md` (bounded). */
export function readOpenSpecTaskItems(projectRoot: string, slug: string): OpenSpecTaskItem[] {
  const text = readProjectFile(projectRoot, `openspec/changes/${slug}/tasks.md`) ?? '';
  const items: OpenSpecTaskItem[] = [];
  for (const line of text.split(/\r?\n/)) {
    const match = /^\s*-\s+\[([ xX])\]\s+(\S+)\s+(.*)$/.exec(line);
    if (!match) continue;
    const id = match[2] as string;
    // Controller task links accept dotted decimal ids only.
    if (!/^[0-9]+(\.[0-9]+)*$/.test(id)) continue;
    const title = (match[3] as string).replace(/\s*<!--[^>]*-->\s*$/, '').trim() || id;
    items.push({ id, title, ticked: match[1] !== ' ' });
  }
  return items;
}

/** Read a file inside the project root safely (used for resume/preview). */
export function readProjectFile(projectRoot: string, relativePath: string): string | null {
  const rootReal = realpathSync(resolve(projectRoot));
  const target = resolve(rootReal, relativePath);
  if (!(target === rootReal || target.startsWith(rootReal + sep))) return null;
  try {
    return readFileSync(target, 'utf8');
  } catch {
    return null;
  }
}

void dirname;

// Seam binder for the API (kept in its own file; it imports this barrel, which is safe
// because it only uses these exports inside functions, never at load time).
export { createIdeationSeam } from './seam.ts';
export type { IdeationTaskLink, IdeationStorePort, IdeationSeamDeps } from './seam.ts';
