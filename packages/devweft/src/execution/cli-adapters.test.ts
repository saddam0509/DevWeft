// live-agent-sessions: per-CLI argv (flags checked against each installed
// CLI's --help on 2026-12-23), `~` expansion, and the headless definition.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CLI_ADAPTERS, adapterDefinition, cliAdapter, expandHome } from './index.ts';

const a = (id: string) => {
  const found = cliAdapter(id);
  assert.ok(found, id);
  return found;
};

test('adapter table covers every CLI the owner runs, by id and by binary', () => {
  assert.deepEqual(CLI_ADAPTERS.map((x) => x.id).sort(), ['agy', 'claude-code', 'codex', 'cursor-agent', 'gemini-cli', 'grok', 'opencode']);
  assert.equal(cliAdapter('claude')?.id, 'claude-code');
  assert.equal(cliAdapter('gemini')?.id, 'gemini-cli');
  assert.equal(cliAdapter('nope'), undefined);
  // Discovery calls Antigravity `antigravity`; it must resolve to the `agy` adapter so it is registered as a worker.
  assert.equal(cliAdapter('antigravity')?.id, 'agy');
});

test('claude: interactive model/effort/prompt, headless print stream-json acceptEdits, resume continue', () => {
  const c = a('claude-code');
  assert.deepEqual(c.interactive({ model: 'opus', effort: 'high', prompt: 'hi' }), ['--model', 'opus', '--effort', 'high', 'hi']);
  assert.deepEqual(c.interactive({ effort: 'bogus' }), [], 'unknown effort is dropped, never passed');
  assert.deepEqual(c.headless({ prompt: 'do it', model: 'sonnet' }),
    ['-p', '--output-format', 'stream-json', '--verbose', '--permission-mode', 'acceptEdits', '--model', 'sonnet', 'do it']);
  assert.deepEqual(c.resume({}), ['--continue']);
});

test('codex: exec --json, effort via -c, resume --last', () => {
  const c = a('codex');
  assert.deepEqual(c.headless({ prompt: 'p', model: 'gpt-5.5', effort: 'high' }), ['exec', '--json', '--model', 'gpt-5.5', '-c', 'model_reasoning_effort=high', 'p']);
  assert.deepEqual(c.interactive({ prompt: 'p' }), ['p']);
  assert.deepEqual(c.resume({ model: 'm' }), ['resume', '--last', '--model', 'm']);
});

test('cursor-agent, agy, opencode, gemini, grok headless and interactive shapes', () => {
  assert.deepEqual(a('cursor-agent').headless({ prompt: 'p' }), ['-p', 'p', '--output-format', 'stream-json']);
  assert.deepEqual(a('agy').headless({ prompt: 'p', effort: 'low' }), ['-p', 'p', '--output-format', 'stream-json', '--mode', 'accept-edits', '--effort', 'low']);
  assert.deepEqual(a('agy').interactive({ prompt: 'p' }), ['--prompt-interactive', 'p']);
  assert.deepEqual(a('opencode').headless({ prompt: 'p', model: 'omniroute/x' }), ['run', '--standalone', '--format', 'json', '--model', 'omniroute/x', 'p']);
  assert.deepEqual(a('opencode').interactive({ prompt: 'p', model: 'ignored' }), ['--prompt', 'p'], 'the OpenCode TUI has no model flag');
  assert.deepEqual(a('gemini-cli').headless({ prompt: 'p' }), ['-p', 'p', '--output-format', 'stream-json']);
  assert.deepEqual(a('grok').resume({}), ['--continue']);
});

test('expandHome: leading ~ only, both separators', () => {
  assert.equal(expandHome('~/.local/bin/claude', '/home/u'), '/home/u/.local/bin/claude');
  assert.equal(expandHome('~', '/home/u'), '/home/u');
  assert.equal(expandHome('/usr/bin/codex', '/home/u'), '/usr/bin/codex');
  assert.equal(expandHome('a~/b', '/home/u'), 'a~/b');
});

test('adapterDefinition: absolute command, no candidate model, task model reaches --model, MCP args for claude/codex', () => {
  const def = adapterDefinition(a('claude-code'), '~/.local/bin/claude');
  assert.ok(!def.command.startsWith('~'), 'stored ~ is expanded');
  assert.equal(def.candidateModel, false);
  assert.ok(!def.buildArgs({ model: '', title: 't', prompt: 'p' }).includes('--model'));
  assert.deepEqual(def.buildArgs({ model: 'opus', title: 't', prompt: 'p' }).slice(-3), ['--model', 'opus', 'p']);
  assert.ok(def.homeFolders?.some((f) => f.base === 'home' && f.rel === '.claude'));
  const mcp = def.mcpArgs?.({ command: ['/usr/bin/node', '/x/main.ts', 'mcp'], env: { DEVWEFT_TASK_ID: 't1' } }) ?? [];
  assert.equal(mcp[0], '--mcp-config');
  assert.deepEqual(JSON.parse(mcp[1] as string), { mcpServers: { devweft: { command: '/usr/bin/node', args: ['/x/main.ts', 'mcp'], env: { DEVWEFT_TASK_ID: 't1' } } } });
  const codex = adapterDefinition(a('codex'), '/bin/codex').mcpArgs?.({ command: ['/n', 'a b'], env: { K: 'v"q' } }) ?? [];
  assert.deepEqual(codex, ['-c', 'mcp_servers.devweft.command="/n"', '-c', 'mcp_servers.devweft.args=["a b"]', '-c', 'mcp_servers.devweft.env={K="v\\"q"}']);
  assert.equal(adapterDefinition(a('agy'), '/bin/agy').mcpArgs, undefined, 'no verified command-line MCP flag');
});
