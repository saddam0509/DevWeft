// `devweft session` (live-agent-sessions): routes it calls, usage refusals,
// and `attach` handing the terminal to tmux on the private socket.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runSessionCommand } from './session.ts';
import type { SessionApiClient } from './session.ts';
import { tmuxSocketName } from '../sessions/index.ts';

const roots = { config: '/c', data: '/d', logs: '/l', cache: '/k' };
const S = { id: 'dw-0123456789', projectId: 'p', agentId: 'claude-code', model: 'opus', name: 'n', status: 'running', exitCode: null, branch: 'dw/x', worktree: '/w', cwd: '/w' };

function harness(): { client: SessionApiClient; calls: Array<[string, string, unknown]>; out: string[]; err: string[]; io: { stdout: (s: string) => void; stderr: (s: string) => void } } {
  const calls: Array<[string, string, unknown]> = [];
  const out: string[] = []; const err: string[] = [];
  const client: SessionApiClient = {
    async request<T>(method: string, path: string, body?: unknown) {
      calls.push([method, path, body]);
      const value = path.startsWith('/v1/sessions?') || path === '/v1/sessions' && method === 'GET' ? { sessions: [S], available: true } : path.endsWith('/input') ? { ok: true } : { session: S };
      return { ok: true as const, value: value as T };
    },
  };
  return { client, calls, out, err, io: { stdout: (s) => out.push(s), stderr: (s) => err.push(s) } };
}

test('session list / new / send / kill call the session routes', async () => {
  const h = harness();
  const io = h.io as never;
  assert.equal(await runSessionCommand({ roots, args: ['list', '--project', 'p'], json: false, client: h.client }, io), 0);
  assert.match(h.out.join(''), /dw-0123456789  claude-code\/opus  running  n  dw\/x  unsandboxed/);
  assert.equal(await runSessionCommand({ roots, args: ['new', '--project', 'p', '--agent', 'codex', '--worktree', 'fx', '--prompt', 'go'], json: false, client: h.client }, io), 0);
  assert.equal(await runSessionCommand({ roots, args: ['send', S.id, 'hello', 'world'], json: false, client: h.client }, io), 0);
  assert.equal(await runSessionCommand({ roots, args: ['kill', S.id], json: false, client: h.client }, io), 0);
  assert.deepEqual(h.calls.map(([m, p]) => `${m} ${p}`), ['GET /v1/sessions?project=p', 'POST /v1/sessions', `POST /v1/sessions/${S.id}/input`, `POST /v1/sessions/${S.id}/kill`]);
  assert.deepEqual((h.calls[1]?.[2] as Record<string, unknown> | undefined)?.worktree, 'fx');
  assert.deepEqual(h.calls[2]?.[2], { text: 'hello world', keys: ['Enter'] });
});

test('session refusals: missing flags, bad id', async () => {
  const h = harness();
  assert.equal(await runSessionCommand({ roots, args: ['new', '--project', 'p'], json: false, client: h.client }, h.io as never), 2);
  assert.equal(await runSessionCommand({ roots, args: ['attach', 'x; rm -rf'], json: false, client: h.client }, h.io as never), 2);
  assert.equal(h.calls.length, 0);
});

test('session attach runs tmux attach on the private socket for that exact session', async () => {
  const h = harness();
  let argv: string[] = [];
  const code = await runSessionCommand({ roots, args: ['attach', S.id], json: false, client: h.client, runAttach: async (a) => { argv = a; return 0; } }, h.io as never);
  assert.equal(code, 0);
  assert.deepEqual(argv, ['tmux', '-L', tmuxSocketName('/d'), '-f', '/d/tmux.conf', 'attach-session', '-t', `=${S.id}`]);
});
