// Tests for router/snippets.ts — OpenSpec change free-model-router task 8.2.
// node:test + node:assert/strict, pure fixtures, no network, no disk access.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ROUTER_MODEL_IDS,
  opencodeProviderSnippet,
  openaiEnvSnippet,
  opendesignSnippet,
  maskToken,
} from './snippets.ts';
import type { RouterEndpoint } from './snippets.ts';

const endpoint: RouterEndpoint = { baseUrl: 'http://127.0.0.1:42107/v1', token: '<router-token>' };

test('ROUTER_MODEL_IDS is the two free router models', () => {
  assert.deepEqual([...ROUTER_MODEL_IDS], ['devweft/auto', 'devweft/coding']);
});

test('opencodeProviderSnippet: parses as JSON and has exact keys/values', () => {
  const json = opencodeProviderSnippet(endpoint);
  const parsed = JSON.parse(json) as { $schema: string; provider: Record<string, unknown> };
  assert.equal(parsed.$schema, 'https://opencode.ai/config.json');
  const provider = parsed.provider.devweft as Record<string, unknown>;
  assert.equal(provider.npm, '@ai-sdk/openai-compatible');
  assert.equal(provider.name, 'DevWeft free router');
  const options = provider.options as Record<string, string>;
  assert.equal(options.baseURL, 'http://127.0.0.1:42107/v1');
  assert.equal(options.apiKey, '<router-token>');
  const models = provider.models as Record<string, { name: string }>;
  assert.equal(models['devweft/auto']!.name, 'DevWeft auto (free)');
  assert.equal(models['devweft/coding']!.name, 'DevWeft coding (free)');
  assert.deepEqual(Object.keys(models), ['devweft/auto', 'devweft/coding']);
});

test('opencodeProviderSnippet: real token passes through unchanged', () => {
  const json = opencodeProviderSnippet({ baseUrl: 'http://127.0.0.1:42107/v1', token: 'sk_live_0123456789abcdef' });
  assert.ok(json.includes('"apiKey": "sk_live_0123456789abcdef"'));
});

test('openaiEnvSnippet: posix format', () => {
  const out = openaiEnvSnippet(endpoint, 'posix');
  assert.equal(out, "export OPENAI_BASE_URL='http://127.0.0.1:42107/v1'\nexport OPENAI_API_KEY='<router-token>'\n");
});

test('openaiEnvSnippet: powershell format', () => {
  const out = openaiEnvSnippet(endpoint, 'powershell');
  assert.equal(out, "$env:OPENAI_BASE_URL = 'http://127.0.0.1:42107/v1'\n$env:OPENAI_API_KEY = '<router-token>'\n");
});

test('openaiEnvSnippet: posix escapes a single quote in a value', () => {
  const out = openaiEnvSnippet({ baseUrl: "http://127.0.0.1:42107/v1", token: "it's a secret" }, 'posix');
  assert.equal(out, "export OPENAI_BASE_URL='http://127.0.0.1:42107/v1'\nexport OPENAI_API_KEY='it'\\''s a secret'\n");
});

test('openaiEnvSnippet: powershell escapes a single quote by doubling', () => {
  const out = openaiEnvSnippet({ baseUrl: "http://127.0.0.1:42107/v1", token: "it's a secret" }, 'powershell');
  assert.equal(out, "$env:OPENAI_BASE_URL = 'http://127.0.0.1:42107/v1'\n$env:OPENAI_API_KEY = 'it''s a secret'\n");
});

test('opendesignSnippet: four short lines ending with newline', () => {
  const out = opendesignSnippet(endpoint);
  assert.equal(out, 'In OpenDesign, add an OpenAI-compatible provider.\nBase URL: http://127.0.0.1:42107/v1\nAPI key: <router-token>\nModel: devweft/auto\n');
});

test('maskToken: long token shows first 4 + … + last 4', () => {
  assert.equal(maskToken('sk_live_0123456789abcdef'), 'sk_l…cdef');
});

test('maskToken: token shorter than 12 returns four bullets', () => {
  assert.equal(maskToken('short'), '••••');
  assert.equal(maskToken('abcdefghijk'), '••••');
});

test('maskToken: exactly 12 chars uses first/last four', () => {
  assert.equal(maskToken('0123456789ab'), '0123…89ab');
});

test('non-loopback baseUrl throws for opencodeProviderSnippet', () => {
  assert.throws(() => opencodeProviderSnippet({ baseUrl: 'https://api.openai.com/v1', token: '<router-token>' }), Error('router base URL must be loopback'));
});

test('non-loopback baseUrl throws for openaiEnvSnippet', () => {
  assert.throws(() => openaiEnvSnippet({ baseUrl: 'https://api.openai.com/v1', token: '<router-token>' }, 'posix'), Error('router base URL must be loopback'));
  assert.throws(() => openaiEnvSnippet({ baseUrl: 'https://api.openai.com/v1', token: '<router-token>' }, 'powershell'), Error('router base URL must be loopback'));
});

test('non-loopback baseUrl throws for opendesignSnippet', () => {
  assert.throws(() => opendesignSnippet({ baseUrl: 'https://api.openai.com/v1', token: '<router-token>' }), Error('router base URL must be loopback'));
});

test('placeholder token passes through unchanged in all builders', () => {
  const opencode = opencodeProviderSnippet(endpoint);
  assert.ok(opencode.includes('"apiKey": "<router-token>"'));
  const posix = openaiEnvSnippet(endpoint, 'posix');
  assert.ok(posix.includes("OPENAI_API_KEY='<router-token>'"));
  const ps = openaiEnvSnippet(endpoint, 'powershell');
  assert.ok(ps.includes("$env:OPENAI_API_KEY = '<router-token>'"));
  const design = opendesignSnippet(endpoint);
  assert.ok(design.includes('API key: <router-token>'));
});

test('localhost loopback baseUrl is accepted', () => {
  const json = opencodeProviderSnippet({ baseUrl: 'http://localhost:42107/v1', token: '<router-token>' });
  const parsed = JSON.parse(json) as { provider: Record<string, unknown> };
  const devweft = parsed.provider.devweft as Record<string, unknown>;
  const options = devweft.options as Record<string, string>;
  assert.equal(options.baseURL, 'http://localhost:42107/v1');
});
