// Tests for router/rank.ts — OpenSpec change free-model-router task 3.6.
// node:test + node:assert/strict, injected fixtures and clock, no network.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { orderCandidates, explainOrder } from './rank.ts';
import type { RankInput, RouterModel } from './types.ts';

function model(overrides: { source?: string; id?: string; context?: number | null; tools?: boolean | null } = {}): RouterModel {
  return {
    source: overrides.source ?? 'groq',
    id: overrides.id ?? 'groq/llama-x',
    context: overrides.context === undefined ? 8192 : overrides.context,
    tools: overrides.tools === undefined ? true : overrides.tools,
    free: true,
  };
}

function healthOf(map: Record<string, { successRate: number; latencyMs: number | null; coolingUntil: number | null; locked: string | null }>) {
  return (c: { source: string; model: string }) => map[c.source] ?? { successRate: 0.7, latencyMs: null, coolingUntil: null, locked: null };
}

function headroomOf(map: Record<string, number | null>) {
  return (source: string) => map[source] ?? null;
}

function signalsOf(map: Record<string, { accuracy: number | null; popularity: number | null }>) {
  return (modelId: string) => map[modelId] ?? { accuracy: null, popularity: null };
}

const baseInput: RankInput = {
  candidates: [model(), model({ source: 'kilo', id: 'kilo/flash', context: 4096, tools: false }), model({ source: 'openrouter', id: 'openrouter/mistral', context: 32768, tools: true }), model({ source: 'kilo', id: 'kilo/pro', context: 16384, tools: null })],
  manualOrder: null,
  health: healthOf({
    groq: { successRate: 0.9, latencyMs: 400, coolingUntil: null, locked: null },
    kilo: { successRate: 0.8, latencyMs: 600, coolingUntil: null, locked: null },
    openrouter: { successRate: 0.85, latencyMs: 500, coolingUntil: null, locked: null },
  }),
  headroom: headroomOf({ groq: 0.9, kilo: 0.5, openrouter: 0.7 }),
  signals: signalsOf({
    'groq/llama-x': { accuracy: 0.8, popularity: 0.9 },
    'kilo/flash': { accuracy: 0.7, popularity: 0.6 },
    'openrouter/mistral': { accuracy: 0.85, popularity: 0.75 },
  }),
  need: { tools: false, minContext: 4096 },
  now: 1000,
  catalogueOrder: ['groq', 'kilo', 'openrouter'],
};

test('orders by score descending with deterministic catalogue tie-break', () => {
  const result = orderCandidates(baseInput);
  assert.equal(result.ordered.length, 4);
  const scores = result.ordered.map((c) => c.score);
  for (let i = 1; i < scores.length; i++) assert.ok(scores[i - 1]! >= scores[i]!);
  assert.equal(result.excluded.length, 0);
});

test('all parts are 0..1 and unknown signals count as 0.5', () => {
  const input = { ...baseInput, signals: signalsOf({}) };
  const result = orderCandidates(input);
  const groq = result.ordered.find((c) => c.model === 'groq/llama-x');
  assert.ok(groq);
  const p = groq!.parts;
  assert.ok(p.availability >= 0 && p.availability <= 1);
  assert.ok(p.headroom >= 0 && p.headroom <= 1);
  assert.equal(p.accuracy, 0.5);
  assert.equal(p.popularity, 0.5);
  assert.ok(p.fit >= 0 && p.fit <= 1);
  assert.ok(p.speed >= 0 && p.speed <= 1);
});

test('manual order wins over higher score', () => {
  const input = { ...baseInput, manualOrder: ['openrouter', 'groq', 'kilo'] };
  const result = orderCandidates(input);
  assert.equal(result.ordered[0]!.source, 'openrouter');
  assert.equal(result.ordered[0]!.manual, true);
  assert.equal(result.ordered[1]!.source, 'groq');
  assert.equal(result.ordered[2]!.source, 'kilo');
  assert.equal(result.ordered[3]!.source, 'kilo');
});

test('manual group is ordered by score inside the group', () => {
  const input = { ...baseInput, manualOrder: ['kilo', 'groq'] };
  const result = orderCandidates(input);
  const kiloModels = result.ordered.filter((c) => c.source === 'kilo');
  assert.equal(kiloModels.length, 2);
  const firstNonManual = result.ordered.findIndex((c) => !c.manual);
  assert.ok(kiloModels.every((c) => result.ordered.indexOf(c) < firstNonManual || firstNonManual === -1));
});

test('healthier source wins when everything else ties', () => {
  const input = {
    ...baseInput,
    candidates: [model({ source: 'a', id: 'a/m' }), model({ source: 'b', id: 'b/m' })],
    manualOrder: null,
    health: healthOf({
      a: { successRate: 0.5, latencyMs: null, coolingUntil: null, locked: null },
      b: { successRate: 0.9, latencyMs: null, coolingUntil: null, locked: null },
    }),
    headroom: headroomOf({ a: null, b: null }),
    signals: signalsOf({}),
    need: { tools: false, minContext: 0 },
    now: 1000,
    catalogueOrder: ['a', 'b'],
  };
  const result = orderCandidates(input);
  assert.equal(result.ordered[0]!.source, 'b');
  assert.equal(result.ordered[1]!.source, 'a');
  assert.equal(result.ordered[0]!.parts.availability, 0.9);
  assert.equal(result.ordered[1]!.parts.availability, 0.5);
});

test('tools filter excludes false-tools when need.tools', () => {
  const input = { ...baseInput, need: { tools: true, minContext: 0 } };
  const result = orderCandidates(input);
  const excludedReasons = new Map(result.excluded.map((e) => [e.model, e.reason]));
  assert.equal(excludedReasons.get('kilo/flash'), 'no-tools');
  assert.equal(excludedReasons.get('kilo/pro'), 'no-tools');
  assert.ok(result.ordered.some((c) => c.model === 'groq/llama-x'));
  assert.ok(result.ordered.some((c) => c.model === 'openrouter/mistral'));
});

test('tools null is kept when no candidate has tools true', () => {
  const input = {
    ...baseInput,
    candidates: [model({ source: 'kilo', id: 'kilo/flash', tools: false }), model({ source: 'kilo', id: 'kilo/pro', tools: null })],
    need: { tools: true, minContext: 0 },
  };
  const result = orderCandidates(input);
  assert.equal(result.excluded.length, 1);
  assert.equal(result.excluded[0]!.reason, 'no-tools');
  assert.equal(result.ordered.length, 1);
  assert.equal(result.ordered[0]!.model, 'kilo/pro');
});

test('context exclusion: model below minContext is excluded', () => {
  const input = { ...baseInput, need: { tools: false, minContext: 200000 } };
  const result = orderCandidates(input);
  const excludedReasons = new Map(result.excluded.map((e) => [e.model, e.reason]));
  assert.equal(excludedReasons.get('groq/llama-x'), 'context');
  assert.equal(excludedReasons.get('kilo/flash'), 'context');
  assert.equal(excludedReasons.get('openrouter/mistral'), 'context');
  assert.equal(result.ordered.length, 0);
});

test('context null counts as fit 0.5 but is not excluded by context', () => {
  const input = {
    ...baseInput,
    candidates: [model({ source: 'x', id: 'x/m', context: null })],
    need: { tools: false, minContext: 4096 },
    health: healthOf({ x: { successRate: 0.7, latencyMs: null, coolingUntil: null, locked: null } }),
    headroom: headroomOf({ x: null }),
    signals: signalsOf({}),
    catalogueOrder: ['x'],
  };
  const result = orderCandidates(input);
  assert.equal(result.excluded.length, 0);
  assert.equal(result.ordered[0]!.parts.fit, 0.75);
});

test('locked exclusion', () => {
  const input = {
    ...baseInput,
    health: healthOf({ groq: { successRate: 0.9, latencyMs: null, coolingUntil: null, locked: 'auth' } }),
  };
  const result = orderCandidates(input);
  assert.equal(result.excluded.length, 1);
  assert.equal(result.excluded[0]!.reason, 'locked');
  assert.equal(result.excluded[0]!.model, 'groq/llama-x');
});

test('cooling exclusion', () => {
  const input = {
    ...baseInput,
    health: healthOf({ groq: { successRate: 0.9, latencyMs: null, coolingUntil: 2000, locked: null } }),
    now: 1000,
  };
  const result = orderCandidates(input);
  assert.equal(result.excluded.length, 1);
  assert.equal(result.excluded[0]!.reason, 'cooling');
});

test('cooling not excluded when until <= now', () => {
  const input = {
    ...baseInput,
    health: healthOf({ groq: { successRate: 0.9, latencyMs: null, coolingUntil: 500, locked: null } }),
    now: 1000,
  };
  const result = orderCandidates(input);
  assert.equal(result.excluded.length, 0);
});

test('stable ties by catalogue order then model id ascending', () => {
  const input = {
    ...baseInput,
    candidates: [model({ source: 'b', id: 'b/z' }), model({ source: 'a', id: 'a/z' }), model({ source: 'a', id: 'a/a' })],
    manualOrder: null,
    health: healthOf({ a: { successRate: 0.7, latencyMs: null, coolingUntil: null, locked: null }, b: { successRate: 0.7, latencyMs: null, coolingUntil: null, locked: null } }),
    headroom: headroomOf({ a: null, b: null }),
    signals: signalsOf({}),
    need: { tools: false, minContext: 0 },
    now: 1000,
    catalogueOrder: ['a', 'b'],
  };
  const result = orderCandidates(input);
  assert.equal(result.ordered[0]!.model, 'a/a');
  assert.equal(result.ordered[1]!.model, 'a/z');
  assert.equal(result.ordered[2]!.model, 'b/z');
});

test('deterministic for identical input', () => {
  assert.deepEqual(orderCandidates(baseInput), orderCandidates(baseInput));
});

test('score rounded to 6 decimals', () => {
  const input = { ...baseInput, signals: signalsOf({}) };
  const result = orderCandidates(input);
  const groq = result.ordered.find((c) => c.model === 'groq/llama-x');
  assert.ok(groq);
  const decimals = groq!.score.toString().split('.')[1] ?? '';
  assert.ok(decimals.length <= 6, `score ${groq.score} has more than 6 decimals`);
});

test('explainOrder format: one line per ordered candidate plus excluded', () => {
  const result = orderCandidates(baseInput);
  const lines = explainOrder(result);
  assert.equal(lines.length, result.ordered.length + result.excluded.length);
  const first = lines[0]!;
  assert.match(first, /^1\. groq\/groq\/llama-x  score 0\.898  \(/);
  const manualInput = { ...baseInput, manualOrder: ['groq'] };
  const manualResult = orderCandidates(manualInput);
  const manualLines = explainOrder(manualResult);
  assert.match(manualLines[0]!, /manual$/);
});

test('explainOrder lists excluded with reason', () => {
  const input = {
    ...baseInput,
    health: healthOf({ groq: { successRate: 0.9, latencyMs: null, coolingUntil: null, locked: 'region' } }),
    need: { tools: true, minContext: 0 },
  };
  const result = orderCandidates(input);
  const lines = explainOrder(result);
  const excludedLine = lines.find((l) => l.includes('reason locked'));
  assert.ok(excludedLine, `expected a locked reason line in: ${JSON.stringify(lines)}`);
});

test('architect review: a cooling tools model does not exclude unknown-tools candidates', () => {
  const result = orderCandidates({
    ...baseInput,
    candidates: [model({ source: 'openrouter', id: 'or/tools', tools: true }), model({ source: 'kilo', id: 'kilo/unknown', tools: null })],
    health: healthOf({ openrouter: { successRate: 0.9, latencyMs: null, coolingUntil: 5000, locked: null } }),
    need: { tools: true, minContext: 1000 },
    now: 1000,
  });
  assert.deepEqual(result.ordered.map((c) => c.model), ['kilo/unknown']);
  assert.deepEqual(result.excluded.map((c) => c.reason), ['cooling']);
});

test('automatic order puts local servers after every cloud source; your own order still wins (offline-model-integration 1)', () => {
  const ollama = model({ source: 'ollama', id: 'qwen-local', context: 32768, tools: true });
  const input: RankInput = {
    ...baseInput,
    candidates: [...baseInput.candidates, ollama],
    // The local model would score highest: perfect health, unlimited headroom.
    health: (c) => c.source === 'ollama' ? { successRate: 1, latencyMs: 50, coolingUntil: null, locked: null } : baseInput.health(c),
    headroom: (s) => s === 'ollama' ? 1 : baseInput.headroom(s),
    signals: (id) => id === 'qwen-local' ? { accuracy: 1, popularity: 1 } : baseInput.signals(id),
    catalogueOrder: [...baseInput.catalogueOrder, 'ollama'],
    localSources: new Set(['ollama']),
  };
  assert.equal(orderCandidates(input).ordered.at(-1)?.source, 'ollama');
  assert.equal(orderCandidates({ ...input, localSources: new Set() }).ordered[0]?.source, 'ollama', 'without the rule it would lead');
  assert.equal(orderCandidates({ ...input, manualOrder: ['ollama'] }).ordered[0]?.source, 'ollama', 'a manual order is kept');
});
