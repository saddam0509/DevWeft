import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chatRoutes } from '../src/chat-routes.ts';

test('registered providers and agents become chat routes with models and prompt flags', () => {
  const routes = chatRoutes(
    [
      { id: 'ollama-e2e', kind: 'local', displayName: null, baseUrl: 'http://127.0.0.1:11434/v1', enabled: true, createdAt: 0, updatedAt: 0 },
      { id: 'off', kind: 'custom', displayName: null, baseUrl: 'http://x/v1', enabled: false, createdAt: 0, updatedAt: 0 },
    ],
    [{ id: 'claude-code', kind: 'discovered', displayName: null, command: ['/bin/claude'], enabled: true, createdAt: 0, updatedAt: 0 }],
    [{ url: 'http://127.0.0.1:11434', models: [{ id: 'qwen3:4b' }] }],
  );
  assert.deepEqual(routes.map((r) => r.value), ['provider:ollama-e2e', 'agent:claude-code']);
  assert.equal(routes[0]?.costClass, 'free');
  assert.deepEqual(routes[0]?.models, ['qwen3:4b']);
  assert.equal(routes[1]?.command, '/bin/claude -p');
  assert.equal(routes[1]?.adapter, 'native-cli');
});
