import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chmodSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { cliStreamPlan, parseCliStreamLine, parseIdeationConfig, requestIdeationReply } from './index.ts';

// cli-chat-streaming: fake CLIs print their stream line by line with pauses.
function fakeCli(name: string, lines: string[], dir: string): string {
  const bin = join(dir, name);
  writeFileSync(bin, `#!/usr/bin/env node
const fs = require('node:fs');
fs.writeFileSync(${JSON.stringify(join(dir, `${name}.args`))}, JSON.stringify(process.argv.slice(2)));
const lines = ${JSON.stringify(lines)};
let i = 0;
const t = setInterval(() => { if (i >= lines.length) { clearInterval(t); return; } process.stdout.write(lines[i++] + '\\n'); }, 30);
`);
  chmodSync(bin, 0o755);
  return bin;
}

const cfg = (command: string) => parseIdeationConfig({ adapter: 'native-cli', command, model: 'm', costClass: 'free', policy: 'free-only', title: 't', projectId: 'p' });

test('plan: claude -p and opencode run get their stream flags; others stay raw; explicit formats are kept', () => {
  assert.deepEqual(cliStreamPlan(['/x/claude', '-p']).argv, ['/x/claude', '-p', '--output-format', 'stream-json', '--include-partial-messages', '--verbose']);
  assert.equal(cliStreamPlan(['/x/opencode', 'run']).mode, 'opencode');
  assert.equal(cliStreamPlan(['/x/opencode', 'run', '--format', 'default']).mode, 'raw');
  assert.equal(cliStreamPlan(['/x/codex', 'exec']).mode, 'raw');
  assert.deepEqual(parseCliStreamLine('claude', 'not json'), {});
});

test('claude stream-json: text deltas stream in order; stored reply is the final result', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'dw-cli-stream-'));
  try {
    const d = (text: string) => JSON.stringify({ type: 'stream_event', event: { type: 'content_block_delta', delta: { type: 'text_delta', text } } });
    const bin = fakeCli('claude', [JSON.stringify({ type: 'system' }), d('Hello'), d(' there'), d('.'), JSON.stringify({ type: 'result', result: 'Hello there.' })], dir);
    const deltas: string[] = [];
    const out = await requestIdeationReply(cfg(`${bin} -p`), [{ role: 'user', content: 'hi' }], {}, { onDelta: (t) => deltas.push(t) });
    assert.deepEqual(deltas, ['Hello', ' there', '.']);
    assert.deepEqual(out, { ok: true, content: 'Hello there.' });
    const args = JSON.parse(readFileSync(join(dir, 'claude.args'), 'utf8')) as string[];
    assert.deepEqual(args.slice(0, 5), ['-p', '--output-format', 'stream-json', '--include-partial-messages', '--verbose']);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('opencode --format json: each text part streams as it finishes, parts kept apart', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'dw-cli-stream-'));
  try {
    const part = (text: string) => JSON.stringify({ type: 'text', part: { type: 'text', text } });
    const bin = fakeCli('opencode', [JSON.stringify({ type: 'step_start' }), part('First.'), part('Second.'), JSON.stringify({ type: 'step_finish' })], dir);
    const deltas: string[] = [];
    const out = await requestIdeationReply(cfg(`${bin} run`), [{ role: 'user', content: 'hi' }], {}, { onDelta: (t) => deltas.push(t) });
    assert.deepEqual(deltas, ['First.', '\n\nSecond.']);
    assert.deepEqual(out, { ok: true, content: 'First.\n\nSecond.' });
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('any other CLI streams raw stdout chunks; without streaming the plain path is unchanged', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'dw-cli-stream-'));
  try {
    mkdirSync(join(dir, 'b'));
    const bin = fakeCli('gemini', ['line one', 'line two'], join(dir, 'b'));
    const deltas: string[] = [];
    const out = await requestIdeationReply(cfg(`${bin} -p`), [{ role: 'user', content: 'hi' }], {}, { onDelta: (t) => deltas.push(t) });
    assert.ok(deltas.length >= 2, 'chunks arrive separately');
    assert.equal(deltas.join(''), 'line one\nline two\n');
    assert.deepEqual(out, { ok: true, content: 'line one\nline two' });
    const plain = await requestIdeationReply(cfg(`${bin} -p`), [{ role: 'user', content: 'hi' }]);
    assert.deepEqual(plain, { ok: true, content: 'line one\nline two' });
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('aborting a streaming CLI kills it and reports a failure', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'dw-cli-stream-'));
  try {
    const bin = fakeCli('slowcli', Array.from({ length: 50 }, (_, i) => `l${i}`), dir);
    const ac = new AbortController();
    const deltas: string[] = [];
    const p = requestIdeationReply(cfg(bin), [{ role: 'user', content: 'hi' }], {}, { onDelta: (t) => { deltas.push(t); if (deltas.length === 2) ac.abort(); }, signal: ac.signal });
    const out = await p;
    assert.equal(out.ok, false);
    assert.ok(deltas.length < 50);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
