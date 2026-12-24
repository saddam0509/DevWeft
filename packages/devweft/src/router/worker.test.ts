// Workers on the free router (free-model-router 8.4).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { eligible } from '../models/index.ts';
import { isRouterCandidate, opencodeRouterProvider, routerReviewedEntries, routerWorkerState } from './worker.ts';

const view = (status: string, dataUse: string) => ({ status, source: { dataUse } });

test('routerWorkerState: usable = ready or cooling; may train only when no usable source is no-training', () => {
  assert.deepEqual(routerWorkerState([]), { usable: false, mayTrain: true });
  assert.deepEqual(routerWorkerState([view('ready', 'may-train'), view('ready', 'no-training')]), { usable: true, mayTrain: false }, 'a no-consent worker is kept on the no-training source');
  assert.deepEqual(routerWorkerState([view('needs-consent', 'may-train'), view('ready', 'no-training')]), { usable: true, mayTrain: false });
  assert.deepEqual(routerWorkerState([view('cooling', 'unknown')]), { usable: true, mayTrain: true });
  assert.deepEqual(routerWorkerState([view('off', 'no-training'), view('needs-key', 'no-training')]), { usable: false, mayTrain: true });
});

test('evidence exists only while the router runs with a usable source', () => {
  assert.deepEqual(routerReviewedEntries({ running: false, usable: true, mayTrain: false, today: '2026-12-25' }), []);
  assert.deepEqual(routerReviewedEntries({ running: true, usable: false, mayTrain: false, today: '2026-12-25' }), []);
  const entries = routerReviewedEntries({ running: true, usable: true, mayTrain: false, today: '2026-12-25' });
  assert.deepEqual(entries.map((e) => `${e.provider}/${e.model}`), ['devweft/auto', 'devweft/coding']);
});

test('a devweft/* worker passes the eligibility gate free-only, and training consent still applies', () => {
  const ctx = (consent: boolean) => ({ role: 'worker' as const, minContext: 0, now: 0, policy: { spend: 'free-only' as const, approvedUnknown: new Set<string>() }, project: { trainingConsent: consent } });
  for (const mayTrain of [false, true]) {
    const e = routerReviewedEntries({ running: true, usable: true, mayTrain, today: '2026-12-25' })[0]!;
    const candidate = { provider: e.provider, model: e.model, listed: true, entry: { cost: { input: 0, output: 0 }, tool_call: true }, overlay: { access: e.access, trainsOnPrompts: e.trainsOnPrompts } };
    assert.equal(eligible(candidate, ctx(true)).eligible, true);
    assert.deepEqual(eligible(candidate, ctx(false)).reasons, mayTrain ? ['training-consent-missing'] : []);
  }
});

test('the OpenCode provider block is loopback-only and names auto and coding', () => {
  const p = opencodeRouterProvider({ baseUrl: 'http://127.0.0.1:42107/v1', token: 'tok', noTraining: false }) as { devweft: { options: { baseURL: string; apiKey: string; headers?: Record<string, string> }; models: Record<string, unknown> } };
  assert.equal(p.devweft.options.baseURL, 'http://127.0.0.1:42107/v1');
  assert.deepEqual(Object.keys(p.devweft.models), ['auto', 'coding']);
  assert.equal(p.devweft.options.headers, undefined);
  const strict = opencodeRouterProvider({ baseUrl: 'http://127.0.0.1:42107/v1', token: 'tok', noTraining: true }) as typeof p;
  assert.deepEqual(strict.devweft.options.headers, { 'x-devweft-data': 'no-training' }, 'no consent: the worker keeps its prompts on no-training sources');
  assert.throws(() => opencodeRouterProvider({ baseUrl: 'https://example.com/v1', token: 'tok', noTraining: false }), /loopback/);
  assert.equal(isRouterCandidate('devweft'), true);
  assert.equal(isRouterCandidate('omniroute'), false);
});
