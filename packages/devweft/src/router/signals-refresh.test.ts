// Opt-in LMArena signals refresh (free-model-router 9.1): fake fetch, no network.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { arenaKey, arenaSnapshot, fetchArenaSnapshot, signalsStale, SIGNALS_MAX_AGE_MS } from './signals-refresh.ts';
import { loadSignals, normaliseModelName } from './signals.ts';

const row = (model_name: string, rating: number, date = '2026-12-23', category = 'overall') => ({ model_name, rating, category, leaderboard_publish_date: date });

test('arena display names line up with router model ids', () => {
  assert.equal(arenaKey('Gemini 4 Carbon (High)'), 'gemini-4-carbon');
  assert.equal(arenaKey('Qwen3.7 Max Preview'), normaliseModelName('qwen/qwen3.7-max-preview'));
  assert.equal(arenaKey('Llama 4 Maverick'), normaliseModelName('meta-llama/llama-4-maverick:free'));
  assert.equal(arenaKey('DeepSeek-V3.2'), normaliseModelName('deepseek/deepseek-v3.2:free'));
});

test('arenaSnapshot keeps the latest overall rows, scales ratings to 0..1 and keeps the best per key', () => {
  const s = arenaSnapshot([
    row('Model A', 1500), row('Model B', 1300), row('Model A (Max)', 1400),
    row('Model C', 1600, '2026-11-01'), row('Model B', 1550, '2026-12-23', 'coding'), { model_name: 'bad', rating: 'x' },
  ]);
  assert.ok(s);
  assert.equal(s.date, '2026-12-23');
  assert.equal(s.sources[0]?.licence, 'CC-BY-4.0');
  assert.deepEqual(s.models, { 'model-a': { accuracy: 1 }, 'model-b': { accuracy: 0 } });
  assert.equal(loadSignals(s)('vendor/model-a:free').accuracy, 1);
  assert.equal(arenaSnapshot([row('x', 1, '2026-12-23', 'coding')]), null);
});

test('fetchArenaSnapshot pages until the overall rows end, and fails closed', async () => {
  const pages = [
    Array.from({ length: 100 }, (_, i) => row(`m${i}`, 1000 + i)),
    [row('m100', 1500), row('other', 1, '2026-12-23', 'coding')],
  ];
  const urls: string[] = [];
  const fake = (async (url: string) => {
    urls.push(url);
    const page = pages[urls.length - 1] ?? [];
    return Response.json({ rows: page.map((r) => ({ row: r })) });
  }) as unknown as typeof fetch;
  const s = await fetchArenaSnapshot(fake);
  assert.equal(urls.length, 2);
  assert.match(urls[1] ?? '', /offset=100&length=100/);
  assert.equal(Object.keys(s?.models ?? {}).length, 101);
  assert.equal(await fetchArenaSnapshot((async () => new Response('', { status: 503 })) as unknown as typeof fetch), null);
  assert.equal(await fetchArenaSnapshot((async () => { throw new Error('offline'); }) as unknown as typeof fetch), null);
});

test('signalsStale refreshes when missing or older than a week', () => {
  assert.equal(signalsStale(null, 0), true);
  assert.equal(signalsStale(0, SIGNALS_MAX_AGE_MS), false);
  assert.equal(signalsStale(0, SIGNALS_MAX_AGE_MS + 1), true);
});
