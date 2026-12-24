// Free-model router module surface (ADR-045, ADR-029): other modules import from here.
export { createRouterService, consentDigestFor, ROUTE_AUTO, ROUTE_CODING, type RouterService, type SourceView } from './service.ts';
export { ROUTER_SOURCES } from './sources.ts';
export { openaiEnvSnippet, opencodeProviderSnippet, opendesignSnippet } from './snippets.ts';
export { utcDay } from './usage.ts';
export { ROUTER_DATA_HEADER, ROUTER_HOST, startRouterServer, type RouterServerHandle } from './server.ts';
export { loadSignals, type SignalsSnapshot } from './signals.ts';
export { isRouterCandidate, opencodeRouterProvider, routerReviewedEntries, routerWorkerState, ROUTER_PROVIDER } from './worker.ts';
export { fetchArenaSnapshot, signalsStale } from './signals-refresh.ts';
export { createOpenRouterOAuth, type OAuthResult, type OpenRouterOAuth } from './oauth.ts';
