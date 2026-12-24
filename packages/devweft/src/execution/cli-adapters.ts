// Real agent-CLI adapters (ADR-044 §6, live-agent-sessions). One table with
// the interactive argv (live tmux sessions), the headless argv (queued
// tasks) and the resume argv per CLI. Every flag here was checked against
// the installed CLI's `--help` on 2026-12-23 (claude 2.1.356, codex 0.177.4,
// agy 1.5.31, opencode 2.6.6, grok 2.0.21). argv arrays only, never a shell
// string. Node built-ins only.
import { homedir } from 'node:os';
import { join } from 'node:path';
import type { AgentCliDefinition, AgentHomeFolder } from './index.ts';

export interface CliLaunchOptions {
  prompt?: string | undefined;
  model?: string | undefined;
  effort?: string | undefined;
}

export interface CliAdapter {
  /** Agent id as stored in the registry / discovery (`claude-code`, `codex`, ...). */
  id: string;
  /** Executable name looked up on PATH. */
  binary: string;
  /** Other ids the same CLI has elsewhere (discovery names agy `antigravity`). */
  aliases?: readonly string[];
  /** A binary of this name that is really another CLI (its real path or `--version` matches): not installed. */
  impostor?: RegExp;
  label: string;
  /** Paid subscription CLI (ADR-021: runs only when the person picks it). */
  paid: boolean;
  /** Interactive argv (after the executable) for a live session. */
  interactive(o: CliLaunchOptions): string[];
  /** Headless argv (after the executable) for a queued task; the prompt is required. */
  headless(o: CliLaunchOptions & { prompt: string }): string[];
  /** Resume argv that continues the most recent conversation in the cwd, or null. */
  resume(o: { model?: string | undefined }): string[] | null;
  /** Effort levels the CLI accepts (empty: no effort flag). */
  efforts: readonly string[];
  /** Short known model list when the CLI cannot list cheaply. */
  knownModels: readonly string[];
  /** argv that lists models cheaply and locally (one per line), if any. */
  listModelsArgs?: readonly string[];
  /** Sign-in/config folders a headless run needs visible at L1 (existing ones only are bound). */
  homeFolders?: readonly AgentHomeFolder[];
  /** argv that registers the DevWeft MCP server for a headless run (ORC-01), when the CLI takes it on the command line. */
  mcpArgs?(server: { command: readonly string[]; env: Readonly<Record<string, string>> }): string[];
}

const home = (rel: string): AgentHomeFolder => ({ base: 'home', rel, access: 'writable' });
const tomlString = (v: string): string => JSON.stringify(v);

const opt = (flag: string, value: string | undefined): string[] =>
  value !== undefined && value !== '' ? [flag, value] : [];

function effortFor(adapter: { efforts: readonly string[] }, effort: string | undefined): string | undefined {
  return effort !== undefined && adapter.efforts.includes(effort) ? effort : undefined;
}

const CLAUDE_EFFORTS = ['low', 'medium', 'high', 'xhigh', 'max'] as const;
const CODEX_EFFORTS = ['minimal', 'low', 'medium', 'high'] as const;
const AGY_EFFORTS = ['none', 'low', 'medium', 'high', 'xhigh', 'max'] as const;

export const CLI_ADAPTERS: readonly CliAdapter[] = [
  {
    id: 'claude-code', binary: 'claude', label: 'Claude Code', paid: true,
    efforts: CLAUDE_EFFORTS,
    knownModels: ['opus', 'sonnet', 'haiku'],
    interactive(o) {
      return [...opt('--model', o.model), ...opt('--effort', effortFor(this, o.effort)), ...(o.prompt ? [o.prompt] : [])];
    },
    headless(o) {
      return ['-p', '--output-format', 'stream-json', '--verbose', '--permission-mode', 'acceptEdits',
        ...opt('--model', o.model), ...opt('--effort', effortFor(this, o.effort)), o.prompt];
    },
    resume(o) { return ['--continue', ...opt('--model', o.model)]; },
    homeFolders: [home('.claude'), home('.claude.json')],
    // `--mcp-config` is variadic, so it goes last (after the prompt).
    mcpArgs: ({ command, env }) => ['--mcp-config', JSON.stringify({ mcpServers: { devweft: { command: command[0], args: command.slice(1), env } } })],
  },
  {
    id: 'codex', binary: 'codex', label: 'Codex', paid: true,
    efforts: CODEX_EFFORTS,
    knownModels: ['gpt-5.5', 'gpt-5.5-codex'],
    interactive(o) {
      const e = effortFor(this, o.effort);
      return [...opt('--model', o.model), ...(e ? ['-c', `model_reasoning_effort=${e}`] : []), ...(o.prompt ? [o.prompt] : [])];
    },
    headless(o) {
      const e = effortFor(this, o.effort);
      return ['exec', '--json', ...opt('--model', o.model), ...(e ? ['-c', `model_reasoning_effort=${e}`] : []), o.prompt];
    },
    resume(o) { return ['resume', '--last', ...opt('--model', o.model)]; },
    homeFolders: [home('.codex')],
    // `-c` values parse as TOML: JSON strings/arrays are valid TOML; env is an inline table.
    mcpArgs: ({ command, env }) => [
      '-c', `mcp_servers.devweft.command=${tomlString(command[0] ?? '')}`,
      '-c', `mcp_servers.devweft.args=${JSON.stringify(command.slice(1))}`,
      '-c', `mcp_servers.devweft.env={${Object.entries(env).map(([k, v]) => `${k}=${tomlString(v)}`).join(',')}}`,
    ],
  },
  {
    // The real Cursor CLI takes `-p` as a flag and the prompt positionally;
    // the prompt directly after `-p` also satisfies CLIs where `-p` takes a value.
    id: 'cursor-agent', binary: 'cursor-agent', label: 'Cursor Agent', paid: true,
    // Same rule as discovery: some installs ship `cursor-agent` as a Grok launcher.
    impostor: /grok|agent-host/i,
    efforts: [],
    knownModels: ['auto'],
    interactive(o) { return [...opt('--model', o.model), ...(o.prompt ? [o.prompt] : [])]; },
    headless(o) { return ['-p', o.prompt, '--output-format', 'stream-json', ...opt('--model', o.model)]; },
    resume(o) { return ['--resume', ...opt('--model', o.model)]; },
    homeFolders: [home('.cursor'), home('.grok')],
  },
  {
    id: 'agy', binary: 'agy', label: 'Antigravity', paid: true, aliases: ['antigravity'],
    efforts: AGY_EFFORTS,
    knownModels: [],
    listModelsArgs: ['models'],
    interactive(o) {
      return [...opt('--model', o.model), ...opt('--effort', effortFor(this, o.effort)), ...opt('--prompt-interactive', o.prompt)];
    },
    headless(o) {
      return ['-p', o.prompt, '--output-format', 'stream-json', '--mode', 'accept-edits',
        ...opt('--model', o.model), ...opt('--effort', effortFor(this, o.effort))];
    },
    resume(o) { return ['--continue', ...opt('--model', o.model)]; },
    homeFolders: [home('.gemini'), home('.antigravity'), { base: 'config', rel: 'antigravity', access: 'writable' }],
  },
  {
    // The OpenCode TUI has no model flag; the model applies to `run` only.
    id: 'opencode', binary: 'opencode', label: 'OpenCode', paid: false,
    efforts: [],
    knownModels: [],
    listModelsArgs: ['models'],
    interactive(o) { return [...opt('--prompt', o.prompt)]; },
    headless(o) { return ['run', '--standalone', '--format', 'json', ...opt('--model', o.model), o.prompt]; },
    resume() { return ['--continue']; },
  },
  {
    id: 'gemini-cli', binary: 'gemini', label: 'Gemini CLI', paid: false,
    efforts: [],
    knownModels: ['gemini-2.5-pro', 'gemini-2.5-flash'],
    interactive(o) { return [...opt('--model', o.model), ...opt('--prompt-interactive', o.prompt)]; },
    headless(o) { return ['-p', o.prompt, '--output-format', 'stream-json', ...opt('--model', o.model)]; },
    resume() { return ['--resume', 'latest']; },
    homeFolders: [home('.gemini')],
  },
  {
    id: 'grok', binary: 'grok', label: 'Grok', paid: true,
    efforts: [],
    knownModels: [],
    interactive(o) { return [...opt('--model', o.model), ...(o.prompt ? [o.prompt] : [])]; },
    headless(o) { return ['-p', o.prompt, '--output-format', 'stream-json', ...opt('--model', o.model)]; },
    resume(o) { return ['--continue', ...opt('--model', o.model)]; },
    homeFolders: [home('.grok')],
  },
];

/** Accepts the registry id or the binary name (`claude` → `claude-code`). */
export function cliAdapter(idOrBinary: string): CliAdapter | undefined {
  return CLI_ADAPTERS.find((a) => a.id === idOrBinary || a.binary === idOrBinary || (a.aliases?.includes(idOrBinary) ?? false));
}

/** Expand a leading `~` (both separators). Paths without one are returned unchanged. */
export function expandHome(path: string, home: string = homedir()): string {
  if (path === '~') return home;
  if (path.startsWith('~/') || path.startsWith('~\\')) return join(home, path.slice(2));
  return path;
}

/**
 * Headless `AgentCliDefinition` for a discovered adapter CLI (replaces the
 * prompt-only `customCliDefinition` shape for these ids). The candidate's
 * `provider/model` is an OpenCode route and means nothing to these CLIs, so
 * `candidateModel: false`: only a task's own `model` reaches `--model`.
 */
export function adapterDefinition(adapter: CliAdapter, command: string): AgentCliDefinition {
  return {
    id: adapter.id,
    command: expandHome(command),
    executableTrust: true,
    candidateModel: false,
    buildArgs: ({ model, prompt }) => adapter.headless({ prompt, model: model === '' ? undefined : model }),
    versionArgs: ['--version'],
    versionOutput: (output) => {
      const m = /\d+\.\d+(?:\.\d+)?(?:[-+][0-9A-Za-z.-]+)?/.exec(output);
      return m === null ? null : m[0];
    },
    testedRange: '>=0.0.0',
    ...(adapter.homeFolders !== undefined ? { homeFolders: adapter.homeFolders } : {}),
    ...(adapter.mcpArgs !== undefined ? { mcpArgs: adapter.mcpArgs } : {}),
  };
}
