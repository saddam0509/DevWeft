// `devweft tui` lifecycle commands: mark-ready, hold-draft, edit, delete
// (tui-lifecycle-commands). Deterministic fake client: command bodies,
// confirm/destructive flow for delete, refusals, --json output.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { jsonLine } from './render.ts';
import {
  lifecycleCommandBody,
  runLifecycleCommand,
  type TuiApiClient,
} from './tui.ts';
import type { ClientOutcome } from './client.ts';

function commandClient(handler: (method: string, path: string, body: unknown) => ClientOutcome<unknown>): TuiApiClient & { calls: Array<{ method: string; path: string; body: unknown }> } {
  const calls: Array<{ method: string; path: string; body: unknown }> = [];
  const client: TuiApiClient = {
    request: async <T>(method: string, path: string, body?: unknown): Promise<ClientOutcome<T>> => {
      calls.push({ method, path, body });
      return handler(method, path, body) as ClientOutcome<T>;
    },
    followEvents: async () => ({ lastId: 0, interrupted: false }),
    readEventsOnce: async () => ({ lastId: 0, interrupted: false }),
  };
  return Object.assign(client, { calls });
}

// --- command bodies ---

test('lifecycleCommandBody builds mark-ready body', () => {
  assert.deepEqual(lifecycleCommandBody('mark-ready'), { command: 'mark-ready' });
});

test('lifecycleCommandBody builds hold-draft body', () => {
  assert.deepEqual(lifecycleCommandBody('hold-draft'), { command: 'hold-draft' });
});

test('lifecycleCommandBody builds edit body with full patch', () => {
  assert.deepEqual(
    lifecycleCommandBody('edit', undefined, {
      title: 'Finish draft',
      objective: 'Ship the thing',
      acceptance: 'It ships',
      dependsOn: ['dep-1'],
      role: 'architect',
    }),
    { command: 'edit', title: 'Finish draft', objective: 'Ship the thing', acceptance: 'It ships', dependsOn: ['dep-1'], role: 'architect' },
  );
});

test('lifecycleCommandBody builds edit body with empty patch', () => {
  assert.deepEqual(lifecycleCommandBody('edit'), { command: 'edit' });
});

test('lifecycleCommandBody builds delete body', () => {
  assert.deepEqual(lifecycleCommandBody('delete'), { command: 'delete' });
});

// --- runLifecycleCommand posts correct bodies ---

test('runLifecycleCommand posts mark-ready body', async () => {
  const client = commandClient(() => ({ ok: true, value: { task: { id: 't1', status: 'ready' } } }));
  const result = await runLifecycleCommand(client, 't1', 'mark-ready');
  assert.deepEqual(result, { ok: true });
  assert.deepEqual(client.calls.at(-1), { method: 'POST', path: '/v1/tasks/t1/commands', body: { command: 'mark-ready' } });
});

test('runLifecycleCommand posts hold-draft body', async () => {
  const client = commandClient(() => ({ ok: true, value: { task: { id: 't1', status: 'draft' } } }));
  const result = await runLifecycleCommand(client, 't1', 'hold-draft');
  assert.deepEqual(result, { ok: true });
  assert.deepEqual(client.calls.at(-1), { method: 'POST', path: '/v1/tasks/t1/commands', body: { command: 'hold-draft' } });
});

test('runLifecycleCommand posts edit body', async () => {
  const client = commandClient(() => ({ ok: true, value: { task: { id: 't1', status: 'ready', title: 'Finish draft' } } }));
  const result = await runLifecycleCommand(client, 't1', 'edit', undefined, {
    title: 'Finish draft',
    objective: 'Ship the thing',
    acceptance: 'It ships',
    dependsOn: ['dep-1'],
    role: 'architect',
  });
  assert.deepEqual(result, { ok: true });
  assert.deepEqual(client.calls.at(-1), {
    method: 'POST',
    path: '/v1/tasks/t1/commands',
    body: { command: 'edit', title: 'Finish draft', objective: 'Ship the thing', acceptance: 'It ships', dependsOn: ['dep-1'], role: 'architect' },
  });
});

test('runLifecycleCommand posts delete body', async () => {
  const client = commandClient(() => ({ ok: true, value: { taskId: 't1', deleted: true } }));
  const result = await runLifecycleCommand(client, 't1', 'delete');
  assert.deepEqual(result, { ok: true });
  assert.deepEqual(client.calls.at(-1), { method: 'POST', path: '/v1/tasks/t1/commands', body: { command: 'delete' } });
});

// --- refusals ---

test('runLifecycleCommand delete refusal 409 rides verbatim', async () => {
  const msg = 'illegal-transition: transition running -> deleted is not declared for task t1';
  const client = commandClient(() => ({ ok: false, exitCode: 409, message: msg }));
  const result = await runLifecycleCommand(client, 't1', 'delete');
  assert.deepEqual(result, { ok: false, message: msg });
});

test('runLifecycleCommand mark-ready refusal 403 rides verbatim', async () => {
  const client = commandClient(() => ({ ok: false, exitCode: 403, message: 'insufficient-scope: local access required' }));
  const result = await runLifecycleCommand(client, 't1', 'mark-ready');
  assert.deepEqual(result, { ok: false, message: 'insufficient-scope: local access required' });
});

test('runLifecycleCommand hold-draft refusal 400 rides verbatim', async () => {
  const client = commandClient(() => ({ ok: false, exitCode: 400, message: 'bad request' }));
  const result = await runLifecycleCommand(client, 't1', 'hold-draft');
  assert.deepEqual(result, { ok: false, message: 'bad request' });
});

// --- --json ---

test('--json emits jsonLine of lifecycle command result', () => {
  assert.equal(jsonLine({ ok: true }), '{"ok":true}');
  assert.equal(jsonLine({ ok: true, taskId: 't1', deleted: true }), '{"ok":true,"taskId":"t1","deleted":true}');
  assert.equal(jsonLine({ ok: false, message: 'illegal-transition: nope' }), '{"ok":false,"message":"illegal-transition: nope"}');
});
