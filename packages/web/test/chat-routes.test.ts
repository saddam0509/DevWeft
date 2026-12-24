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

test('free routes come first so the default chat route is never a paid or unknown-price one', () => {
  const agent = (id: string) => ({ id, kind: 'discovered' as const, displayName: null, command: [`/bin/${id}`], enabled: true, createdAt: 0, updatedAt: 0 });
  const routes = chatRoutes([], [agent('claude-code'), agent('codex'), agent('opencode')]);
  assert.deepEqual(routes.map((r) => r.value), ['agent:opencode', 'agent:claude-code', 'agent:codex']);
});

// free-model-router 7.5/8.3: the router is offered first, and only when it can answer.
test('routerChatRoute: offered only when the router runs and a source is ready; listed first and free', async () => {
  const { chatRoutes, routerChatRoute } = await import('../src/chat-routes.ts');
  const ep = { running: true, baseUrl: 'http://127.0.0.1:42107/v1', tokenMasked: '••••abcd' };
  const ready = { sources: [{ id: 'kilo', status: 'needs-consent' }, { id: 'ollama', status: 'ready' }] };
  assert.equal(routerChatRoute({ ...ep, running: false }, ready), null);
  assert.equal(routerChatRoute(ep, { sources: [{ id: 'kilo', status: 'needs-consent' }] }), null);
  assert.equal(routerChatRoute(null, ready), null);
  const route = routerChatRoute(ep, ready);
  assert.deepEqual(route, { value: 'router:devweft', label: 'DevWeft free router · auto', adapter: 'http-openai', baseUrl: 'http://127.0.0.1:42107/v1', costClass: 'free', models: ['devweft/auto', 'devweft/coding'] });
  assert.ok(!JSON.stringify(route).includes('abcd'), 'no token, masked or not');
  const agents = [{ id: 'opencode', kind: 'cli', displayName: 'OpenCode', command: ['opencode'], enabled: true }] as never;
  const list = chatRoutes([], agents, [], route);
  assert.equal(list[0]?.value, 'router:devweft');
  assert.equal(chatRoutes([], agents, [])[0]?.value, 'agent:opencode');
});
