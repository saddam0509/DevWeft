// Requirements chat routes (web-only-journey): turn the registered providers
// and agents into pickable chat routes, so nobody types a base URL or needs
// a server environment key. Pure; the panel renders it.
import type { AgentRecordView, ProviderRecordView } from './api.ts';

export interface ChatRoute {
  value: string;
  label: string;
  adapter: 'http-openai' | 'http-anthropic' | 'native-cli';
  baseUrl?: string;
  command?: string;
  costClass: 'free' | 'paid' | 'unknown';
  models: string[];
}

/** Non-interactive prompt flag per known agent CLI (the prompt is appended last). */
const PROMPT_ARGS: Readonly<Record<string, string>> = {
  'claude-code': '-p', codex: 'exec', opencode: 'run', gemini: '-p', grok: '-p', 'cursor-agent': '-p',
};

function hostPort(url: string): string {
  try { const u = new URL(url); return `${u.hostname}:${u.port}`; } catch { return url; }
}

/**
 * The DevWeft free router as a chat route (free-model-router 7.5/8.3): only
 * when it runs and at least one source is ready, so it never offers a dead end.
 * The server adds the router token for this address; the browser never holds it.
 *
 * @param models Optional live model list from GET /v1/router/models. If provided, auto models come first.
 */
export function routerChatRoute(
  endpoint: unknown,
  sources: unknown,
  models?: readonly string[],
): ChatRoute | null {
  const ep = endpoint as { running?: unknown; baseUrl?: unknown } | null;
  const list = (sources as { sources?: Array<{ status?: unknown }> } | null)?.sources;
  if (ep?.running !== true || typeof ep.baseUrl !== 'string' || !Array.isArray(list) || !list.some((s) => s.status === 'ready')) return null;

  // Start with devweft auto models, then inject live models, deduped.
  const liveModels = models ?? [];
  const allModels = [...new Set(['devweft/auto', 'devweft/coding', ...liveModels])];

  return { value: 'router:devweft', label: 'DevWeft free router · auto', adapter: 'http-openai', baseUrl: ep.baseUrl, costClass: 'free', models: allModels };
}

export function chatRoutes(
  providers: readonly ProviderRecordView[],
  agents: readonly AgentRecordView[],
  localServers: ReadonlyArray<{ url: string | null; models: ReadonlyArray<{ id: string }> }> = [],
  router: ChatRoute | null = null,
): ChatRoute[] {
  const routes: ChatRoute[] = router === null ? [] : [router];
  for (const p of providers) {
    if (!p.enabled || !p.baseUrl) continue;
    const found = localServers.filter((s) => s.url !== null && hostPort(s.url) === hostPort(p.baseUrl as string)).flatMap((s) => s.models.map((m) => m.id));
    routes.push({
      value: `provider:${p.id}`,
      label: `${p.displayName ?? p.id} · ${p.kind === 'local' ? 'local' : 'provider'}`,
      adapter: /anthropic/i.test(`${p.id} ${p.baseUrl}`) ? 'http-anthropic' : 'http-openai',
      baseUrl: p.baseUrl,
      costClass: p.kind === 'local' ? 'free' : 'unknown',
      models: [...new Set([...(p.models ?? []), ...found])],
    });
  }
  for (const a of agents) {
    if (!a.enabled || !a.command || a.command.length === 0) continue;
    const arg = PROMPT_ARGS[a.id];
    routes.push({
      value: `agent:${a.id}`,
      label: `${a.displayName ?? a.id} · agent CLI`,
      adapter: 'native-cli',
      command: [...a.command, ...(arg ? [arg] : [])].join(' '),
      costClass: a.id === 'opencode' ? 'free' : 'unknown',
      models: [a.id],
    });
  }
  // Free routes first: callers default to routes[0], and under free-only a paid/unknown default is refused.
  return [...routes.filter((r) => r.costClass === 'free'), ...routes.filter((r) => r.costClass !== 'free')];
}

/** The free router's "let DevWeft choose" model, labelled in plain words. */
export function modelLabel(model: string): string {
  return model === 'devweft/auto' ? 'Auto (best available free model)' : model;
}

export interface LastChoice { route: string; model: string }
const lastChoiceKey = (projectId: string | null | undefined) => `devweft:chat-choice:${projectId ?? 'none'}`;

export function readLastChoice(projectId: string | null | undefined, store: Pick<Storage, 'getItem'> | undefined = globalThis.localStorage): LastChoice | null {
  try {
    const v = JSON.parse(store?.getItem(lastChoiceKey(projectId)) ?? 'null') as Partial<LastChoice> | null;
    return typeof v?.route === 'string' && typeof v.model === 'string' ? { route: v.route, model: v.model } : null;
  } catch {
    return null;
  }
}

export function writeLastChoice(projectId: string | null | undefined, choice: LastChoice, store: Pick<Storage, 'setItem'> | undefined = globalThis.localStorage): void {
  try { store?.setItem(lastChoiceKey(projectId), JSON.stringify(choice)); } catch { /* private mode: not remembered */ }
}

/** The stored choice only while its route is still offered; a model the route no longer lists falls back to the route's first. */
export function preferredChoice(routes: readonly ChatRoute[], last: LastChoice | null): { route: string; model: string | null } | null {
  const r = last ? routes.find((x) => x.value === last.route) : undefined;
  if (!r || !last) return null;
  return { route: r.value, model: r.models.length === 0 || r.models.includes(last.model) ? last.model : null };
}
