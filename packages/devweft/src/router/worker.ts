// Workers on the free router (free-model-router 8.4; ADR-045). Pure helpers:
// - built-in reviewed evidence so `devweft/auto` and `devweft/coding` can pass
//   the worker eligibility gate while the router runs (free, tool-capable: the
//   router only picks tool-capable sources when a request carries tools);
// - the OpenCode provider block passed per task through OPENCODE_CONFIG_CONTENT,
//   never written to any opencode.json.
import { ROUTER_DATA_HEADER } from './server.ts';
import type { ReviewedOverlayEntry } from '../models/index.ts';

export const ROUTER_PROVIDER = 'devweft';
export const ROUTER_WORKER_MODELS = ['auto', 'coding'] as const;

export function isRouterCandidate(provider: string): boolean {
  return provider === ROUTER_PROVIDER;
}

/**
 * Evidence for the two router routes, or none while the router is off or has no
 * usable source (then a `devweft/*` worker stays ineligible: not-listed). `mayTrain` is true only when
 * no usable source is no-training: a worker without training consent sends `x-devweft-data: no-training`
 * and the router keeps it on such sources, so the consent gate still holds.
 */
export function routerReviewedEntries(state: { running: boolean; usable: boolean; mayTrain: boolean; today: string }): ReviewedOverlayEntry[] {
  if (!state.running || !state.usable) return [];
  return ROUTER_WORKER_MODELS.map((model) => ({
    provider: ROUTER_PROVIDER,
    model,
    access: 'free-tier',
    trainsOnPrompts: state.mayTrain,
    cost: { input: 0, output: 0 },
    toolCall: true,
    reviewedBy: 'devweft-router',
    reviewedAt: state.today,
    evidence: 'Built in: the DevWeft free router routes only to free sources and to tool-capable ones when a request has tools.',
  }));
}

/** OpenCode `provider.devweft` block for one worker run (loopback router only). */
export function opencodeRouterProvider(ep: { baseUrl: string; token: string; noTraining: boolean }): Record<string, unknown> {
  const url = new URL(ep.baseUrl);
  if (url.protocol !== 'http:' || !['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)) throw new Error('router base URL must be loopback');
  return {
    [ROUTER_PROVIDER]: {
      npm: '@ai-sdk/openai-compatible',
      name: 'DevWeft free router',
      options: { baseURL: ep.baseUrl, apiKey: ep.token, ...(ep.noTraining ? { headers: { [ROUTER_DATA_HEADER]: 'no-training' } } : {}) },
      models: Object.fromEntries(ROUTER_WORKER_MODELS.map((m) => [m, { name: `DevWeft ${m} (free)`, tool_call: true }])),
    },
  };
}

/**
 * From the router's source views: whether any source can serve (ready, or only
 * cooling down) and whether none of those is no-training (then every route may
 * train). Unknown data use counts as may-train (fail closed).
 */
export function routerWorkerState(views: ReadonlyArray<{ status: string; source: { dataUse: string } }>): { usable: boolean; mayTrain: boolean } {
  const usable = views.filter((v) => v.status === 'ready' || v.status === 'cooling');
  return { usable: usable.length > 0, mayTrain: !usable.some((v) => v.source.dataUse === 'no-training') };
}
