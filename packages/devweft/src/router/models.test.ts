// Free-model router normalisers (task 3.5). Pure, fixture-driven, no network.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { normaliseModels } from './models.ts';
import type { RouterSource } from './types.ts';

const openrouterSource: RouterSource = {
  id: 'openrouter',
  label: 'OpenRouter',
  tier: 'builtin',
  auth: 'oauth-pkce',
  baseUrl: 'https://openrouter.ai/api/v1',
  chatPath: '/chat/completions',
  modelsPath: '/models',
  signupUrl: null,
  keyUrl: null,
  limits: { rpm: 20, rpd: 50, note: '', verifiedOn: null },
  dataUse: 'unknown',
  restrictions: [],
  defaultEnabled: false,
  terms: 'OpenRouter free tier; no training on router traffic.',
  docsUrl: 'https://openrouter.ai/docs',
};

const kiloSource: RouterSource = {
  id: 'kilo',
  label: 'Kilo',
  tier: 'builtin',
  auth: 'none',
  baseUrl: 'https://api.kilo.ai/api/gateway',
  chatPath: '/chat/completions',
  modelsPath: '/models',
  signupUrl: null,
  keyUrl: null,
  limits: { note: '', verifiedOn: null },
  dataUse: 'may-train',
  restrictions: [],
  defaultEnabled: true,
  terms: 'Kilo free tier; prompts may be used for training.',
  docsUrl: 'https://kilo.ai/docs',
};

const localSource: RouterSource = {
  id: 'ollama',
  label: 'Ollama',
  tier: 'local',
  auth: 'none',
  baseUrl: 'http://127.0.0.1:11434',
  chatPath: '/api/chat',
  modelsPath: '/api/tags',
  signupUrl: null,
  keyUrl: null,
  limits: { note: '', verifiedOn: null },
  dataUse: 'unknown',
  restrictions: [],
  defaultEnabled: true,
  terms: 'Local server; no upstream data use.',
  docsUrl: 'https://ollama.com/docs',
};

const upstreamSource: RouterSource = {
  id: 'omniroute',
  label: 'OmniRoute',
  tier: 'upstream',
  auth: 'upstream-key',
  baseUrl: 'http://127.0.0.1:4000',
  chatPath: '/chat/completions',
  modelsPath: '/models',
  signupUrl: null,
  keyUrl: null,
  limits: { note: '', verifiedOn: null },
  dataUse: 'unknown',
  restrictions: [],
  defaultEnabled: false,
  terms: 'OmniRoute local gateway; no training.',
  docsUrl: 'https://omniroute.dev/docs',
};

const staticSource: RouterSource = {
  id: 'z-ai',
  label: 'Z.ai',
  tier: 'builtin',
  auth: 'none',
  baseUrl: 'https://api.z.ai/api/paas/v4',
  chatPath: '/chat/completions',
  modelsPath: null,
  signupUrl: null,
  keyUrl: null,
  limits: { note: '', verifiedOn: null },
  dataUse: 'unknown',
  restrictions: [],
  defaultEnabled: false,
  staticModels: ['z-ai/glm-5.3', 'z-ai/glm-4.5'],
  terms: 'Z.ai flash allow-list; no training.',
  docsUrl: 'https://z.ai/docs',
};

function readJson(path: string): unknown {
  return JSON.parse(readFileSync(path, 'utf8'));
}

test('static-models source: models from staticModels, context null tools null', () => {
  const out = normaliseModels(staticSource, null);
  assert.deepEqual(out, [
    { source: 'z-ai', id: 'z-ai/glm-5.3', context: null, tools: null, free: true },
    { source: 'z-ai', id: 'z-ai/glm-4.5', context: null, tools: null, free: true },
  ]);
});

test('openrouter: :free included with null context and null tools', () => {
  const body = readJson('packages/devweft/src/router/fixtures/openrouter-models.json');
  const out = normaliseModels(openrouterSource, body);
  // two free models (one :free, one zero-priced); three paid excluded.
  assert.equal(out.length, 2);
  const ids = out.map((m) => m.id);
  assert.ok(ids.includes('anthropic/claude-3.5-sonnet:free'));
  assert.ok(ids.includes('meta-llama/llama-3.1-8b-instruct:free'));
  assert.ok(!ids.includes('google/gemma-2-9b-it'));
  assert.ok(!ids.includes('openai/gpt-4o-mini'));
  assert.ok(!ids.includes('deepseek/deepseek-chat'));
  // context null (fixture has no context_length), tools null.
  assert.equal(out[0]!.context, null);
  assert.equal(out[0]!.tools, null);
});

test('kilo: only isFree === true, context from context_length / contextLength', () => {
  const body = readJson('packages/devweft/src/router/fixtures/kilo-models.json');
  const out = normaliseModels(kiloSource, body);
  const ids = out.map((m) => m.id);
  assert.ok(ids.includes('kilo/kilo-gpt-5-mini'));
  assert.ok(ids.includes('kilo/kilo-claude-haiku'));
  assert.ok(!ids.includes('kilo/kilo-gpt-5')); // isFree false
  assert.ok(!ids.includes('kilo/kilo-no-meta')); // isFree absent
  // kilo-embed-small isFree true but not dropped here (kilo rule is isFree only).
  const mini = out.find((m) => m.id === 'kilo/kilo-gpt-5-mini');
  const haiku = out.find((m) => m.id === 'kilo/kilo-claude-haiku');
  assert.ok(mini);
  assert.ok(haiku);
  assert.equal(mini!.context, 128000);
  assert.equal(haiku!.context, 200000);
  assert.equal(mini!.tools, true);
  assert.equal(haiku!.tools, true);
  const embed = out.find((m) => m.id === 'kilo/kilo-embed-small');
  assert.ok(embed);
  assert.equal(embed.context, null);
  assert.equal(embed.tools, null);
});

test('generic OpenAI list: local and upstream include all, drop non-chat ids for builtin', () => {
  const body = readJson('packages/devweft/src/router/fixtures/openai-models.json');
  // local: every model included
  const localOut = normaliseModels(localSource, body);
  const localIds = localOut.map((m) => m.id);
  assert.ok(localIds.includes('text-embedding-3-small'));
  assert.ok(localIds.includes('whisper-1'));
  assert.ok(localIds.includes('tts-1'));
  assert.ok(localIds.includes('dall-e-3'));
  assert.equal(localOut.length, 7); // excludes malformed id 12345

  // builtin without dedicated rule: drops embed/whisper/tts/image
  const builtin: RouterSource = { ...staticSource, modelsPath: '/models' };
  delete (builtin as { staticModels?: string[] }).staticModels;
  const builtinOut = normaliseModels(builtin, body);
  const builtinIds = builtinOut.map((m) => m.id);
  assert.ok(!builtinIds.some((i) => i.toLowerCase().includes('embed')));
  assert.ok(!builtinIds.some((i) => i.toLowerCase().includes('whisper')));
  assert.ok(!builtinIds.some((i) => i.toLowerCase().includes('tts')));
  assert.ok(!builtinIds.some((i) => i.toLowerCase().includes('image')));
  assert.ok(builtinIds.includes('gpt-4o-mini'));
  assert.ok(builtinIds.includes('gpt-4o'));
  assert.ok(builtinIds.includes('o1-mini'));

  // upstream: every model included
  const upstreamOut = normaliseModels(upstreamSource, body);
  assert.equal(upstreamOut.length, 7);
  assert.equal(upstreamOut[0]!.context, null);
  assert.equal(upstreamOut[0]!.tools, null);
});

test('dedupe by id, keep input order', () => {
  const body = { data: [
    { id: 'a', pricing: { prompt: '0', completion: '0' } },
    { id: 'b', pricing: { prompt: '0', completion: '0' } },
    { id: 'a', pricing: { prompt: '0', completion: '0' } },
    { id: 'c', pricing: { prompt: '1', completion: '2' } },
  ] };
  const out = normaliseModels(openrouterSource, body);
  assert.deepEqual(out.map((m) => m.id), ['a', 'b']);
});

test('garbage input never throws -> []', () => {
  assert.deepEqual(normaliseModels(openrouterSource, null), []);
  assert.deepEqual(normaliseModels(openrouterSource, 'not json'), []);
  assert.deepEqual(normaliseModels(openrouterSource, { data: 'nope' }), []);
  assert.deepEqual(normaliseModels(openrouterSource, { data: [null, {}, { id: '' }, { id: 42 }] }), []);
});

test('malformed entries skipped, context from context_length for openrouter', () => {
  const body = { data: [
    { id: 'anthropic/claude-3.5-sonnet:free', context_length: 200000, pricing: { prompt: '0', completion: '0' } },
    { id: 'bad-entry', pricing: { prompt: '1', completion: '1' } },
    { id: 'meta/llama:free', context_length: null, supported_parameters: ['tools'], pricing: { prompt: '0', completion: '0' } },
  ] };
  const out = normaliseModels(openrouterSource, body);
  assert.deepEqual(out.map((m) => m.id), ['anthropic/claude-3.5-sonnet:free', 'meta/llama:free']);
  assert.equal(out[0]!.context, 200000);
  assert.equal(out[1]!.context, null);
  assert.equal(out[1]!.tools, true);
});

test('architect review: kilo list wrapped as { data } and decimal zero prices are free', () => {
  const body = readJson('packages/devweft/src/router/fixtures/kilo-models.json');
  const wrapped = normaliseModels(kiloSource, { data: body }).map((m) => m.id);
  assert.deepEqual(wrapped, normaliseModels(kiloSource, body).map((m) => m.id));
  assert.ok(wrapped.length > 0);
  const or = normaliseModels(openrouterSource, { data: [
    { id: 'a/decimal-zero', pricing: { prompt: '0.0', completion: '0' } },
    { id: 'a/blank', pricing: { prompt: '', completion: '' } },
    { id: 'a/missing' },
  ] }).map((m) => m.id);
  assert.deepEqual(or, ['a/decimal-zero']);
});

test('free audio or image-only models are dropped where the list states modalities (9.3 live finding)', () => {
  const free = { prompt: '0', completion: '0' };
  const out = normaliseModels(openrouterSource, { data: [
    { id: 'google/lyria-3-clip-preview', pricing: free, architecture: { input_modalities: ['text'], output_modalities: ['text', 'audio'] } },
    { id: 'img/only:free', architecture: { input_modalities: ['text'], output_modalities: ['image'] } },
    { id: 'vision/chat:free', architecture: { input_modalities: ['text', 'image'], output_modalities: ['text'] } },
    { id: 'plain/chat:free' },
  ] });
  assert.deepEqual(out.map((m) => m.id), ['vision/chat:free', 'plain/chat:free']);
});
