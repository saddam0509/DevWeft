// Typed workspace client over the loopback request seam (ADR-018). Sessions,
// transcript and agent-CLI routes come from ADR-044 (task/live-agent-sessions);
// until they are integrated a 404/501 reads as "not available on this
// controller", never as an error that breaks the other panes.
import type { ChatLine, ChatMsg, ChatSession, Dash, Level, Readiness, TableRow, TableTab, WsAgent, WsCli, WsProject, WsRun, WsSession, WsTask } from './store.ts';
import { autoRows, aboutRows, accountRows, qualityRows, agentRegRows, configRows, knowledgeRows, localModelRows, modelRows, pluginRows, providerRows, recipeRows, routerSourceRows, securityRows, setupRows, vaultRows, kvRows } from './tables.ts';
import type { DiffFile } from './diff.ts';
import { parseUnifiedDiff } from './diff.ts';
import { parseConversation } from '../conversation.ts';

export type Req = (method: string, path: string, body?: unknown) => Promise<{ ok: true; value: unknown } | { ok: false; message: string }>;
export type Result<T> = { ok: true; value: T } | { ok: false; message: string; unavailable: boolean };

const enc = encodeURIComponent;
const str = (v: unknown): string | undefined => (typeof v === 'string' && v !== '' ? v : undefined);
const num = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);
const obj = (v: unknown): Record<string, unknown> => (v !== null && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, unknown> : {});

/** 404 (unknown route) and 501 (seam not wired) mean the feature is absent here. */
export function isUnavailable(message: string): boolean {
  return message === 'not found' || /not wired|not implemented|not-implemented/i.test(message);
}
export const SESSIONS_UNAVAILABLE = 'Sessions are not available on this controller (needs the ADR-044 sessions routes).';
export const TRANSCRIPT_UNAVAILABLE = 'Agent transcript is not available on this controller; showing the task conversation.';

async function call<T>(req: Req, method: string, path: string, body: unknown, map: (v: unknown) => T): Promise<Result<T>> {
  try {
    const res = await req(method, path, body);
    if (!res.ok) return { ok: false, message: res.message, unavailable: isUnavailable(res.message) };
    return { ok: true, value: map(res.value) };
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : String(err), unavailable: false };
  }
}

async function pages(req: Req, path: (offset: number) => string): Promise<Result<unknown[]>> {
  const out: unknown[] = [];
  for (let page = 0; page < 20; page += 1) {
    const r = await call(req, 'GET', path(out.length), undefined, (v) => obj(v));
    if (!r.ok) return page === 0 ? r : { ok: true, value: out };
    const rows = Array.isArray(r.value.rows) ? r.value.rows as unknown[] : [];
    out.push(...rows);
    const total = num(r.value.total) ?? out.length;
    if (rows.length === 0 || out.length >= total) break;
  }
  return { ok: true, value: out };
}

export function toProject(v: unknown): WsProject | null {
  const o = obj(v);
  const id = str(o.id);
  return id === undefined ? null : { id, path: str(o.repositoryPath) ?? '', branch: str(o.targetBranch) ?? null };
}
export function toTask(v: unknown): WsTask | null {
  const o = obj(v);
  const id = str(o.id);
  const projectId = str(o.projectId);
  if (id === undefined || projectId === undefined) return null;
  return {
    id, projectId, status: str(o.status) ?? 'unknown', title: str(o.title), objective: str(o.objective), acceptance: str(o.acceptanceCriteria),
    branch: str(o.branch) ?? null, attempt: num(o.attempt) ?? 0, createdAt: num(o.createdAt), updatedAt: num(o.updatedAt),
    agentId: str(o.agentId), model: str(o.model),
    lastIntegrationConflict: toConflict(o.lastIntegrationConflict),
    ...(typeof o.blockedReason === 'string' ? { blockedReason: o.blockedReason } : {}),
  };
}
function toConflict(v: unknown): { at: number; paths: string[] } | null {
  const o = obj(v);
  const at = num(o.at);
  if (at === undefined || !Array.isArray(o.paths)) return null;
  return { at, paths: o.paths.filter((p): p is string => typeof p === 'string') };
}
export function toSession(v: unknown): WsSession | null {
  const o = obj(v);
  const id = str(o.id);
  if (id === undefined) return null;
  return {
    id, projectId: str(o.projectId) ?? '', taskId: str(o.taskId) ?? null, agentId: str(o.agentId) ?? '?', model: str(o.model) ?? null,
    name: str(o.name) ?? id, cwd: str(o.cwd) ?? '', branch: str(o.branch) ?? null, worktree: str(o.worktree) ?? null,
    status: str(o.status) ?? 'unknown', exitCode: num(o.exitCode) ?? null, createdAt: num(o.createdAt) ?? 0,
  };
}
const lineCount = (v: unknown): number => (typeof v === 'string' && v !== '' ? v.replace(/\n$/, '').split('\n').length : 0);
/** A transcript tool turn as a chat line: the argument a person reads, and the size of an edit. */
export function toolLine(t: Record<string, unknown>): ChatLine {
  const name = str(t.tool) ?? 'tool';
  const a = obj(t.args);
  // A code-mode call reads as the DevWeft tool it invokes ("devweft task complete"), not its JSON.
  const code = str(a.code);
  const devweftCall = code ? /tools\.devweft\.([a-z_]+)/i.exec(code)?.[1] : undefined;
  const main = str(a.file_path) ?? str(a.filePath) ?? str(a.path) ?? str(a.command) ?? str(a.pattern) ?? str(a.query) ?? str(a.url) ?? str(a.description)
    ?? (devweftCall ? `devweft ${devweftCall.replace(/_/g, ' ')}` : code?.split('\n')[0]);
  const arg = (main ?? (t.args === undefined ? '' : typeof t.args === 'string' ? t.args : JSON.stringify(t.args))).slice(0, 200);
  const added = lineCount(a.new_string ?? a.newString ?? (/write|create/i.test(name) ? a.content : undefined));
  const removed = lineCount(a.old_string ?? a.oldString);
  const result = str(t.result);
  const written = str(a.new_string) ?? str(a.newString) ?? (/write|create/i.test(name) ? str(a.content) : undefined);
  return {
    who: 'tool', tone: 'tool', text: `${name} ${arg}`.trim(), tool: name, arg,
    ...(result ? { result } : {}), ...(t.failed === true ? { failed: true } : {}), ...(added || removed ? { added, removed } : {}),
    ...(written ? { preview: written.replace(/\n$/, '').split('\n').slice(0, 8) } : {}),
  };
}
const notNull = <T>(x: T | null): x is T => x !== null;

export function toChatSession(v: unknown): ChatSession | null {
  const o = obj(v);
  const id = str(o.id);
  return id === undefined ? null : {
    id, projectId: str(o.projectId) ?? null, title: str(o.title) ?? id, adapter: str(o.adapter) ?? '', model: str(o.model) ?? '',
    costClass: str(o.costClass) ?? 'unknown', policy: str(o.policy) ?? '', updatedAt: num(o.updatedAt) ?? num(o.createdAt) ?? 0,
  };
}
/** Which draft a new change used (draft-from-conversation); '' for an existing change. */
export function draftSourceText(v: unknown): string {
  const o = (v !== null && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  if (o.drafted === 'model') return 'drafted from the conversation';
  if (o.drafted === 'template') return `template draft — ${typeof o.draftReason === 'string' ? o.draftReason : 'no reason given'}`;
  return '';
}

export function toChatDetail(v: unknown): { session: ChatSession | null; messages: ChatMsg[] } {
  const o = obj(v);
  const msgs = Array.isArray(o.messages) ? o.messages as unknown[] : [];
  return {
    session: toChatSession(o.session),
    messages: msgs.map(obj).map((m) => ({ id: num(m.id) ?? 0, role: str(m.role) ?? 'assistant', content: typeof m.content === 'string' ? m.content : '', createdAt: num(m.createdAt) ?? 0 })),
  };
}
export function toDash(v: unknown): Dash {
  const o = obj(v);
  const ov = obj(o.overview);
  const tokens: Record<string, number> = {};
  for (const t of Array.isArray(o.tokenEconomizer) ? o.tokenEconomizer as unknown[] : []) {
    const e = obj(t);
    const p = str(e.projectId);
    if (p !== undefined) tokens[p] = (tokens[p] ?? 0) + (num(e.effectiveTokens) ?? 0);
  }
  return {
    overview: o.overview === undefined || o.overview === null ? null : {
      firstPassRate: ov.firstPassRate ? { passed: num(obj(ov.firstPassRate).passed) ?? 0, decided: num(obj(ov.firstPassRate).decided) ?? 0 } : null,
      workerUtilisation: ov.workerUtilisation ? { active: num(obj(ov.workerUtilisation).active) ?? 0, capacity: num(obj(ov.workerUtilisation).capacity) ?? null } : null,
      freeQuotaHeadroom: Array.isArray(ov.freeQuotaHeadroom) ? (ov.freeQuotaHeadroom as unknown[]).map(obj).map((q) => ({ accountId: str(q.accountId) ?? '', remaining: num(q.remaining) ?? null, unit: str(q.unit) ?? null })) : null,
      integrations: ov.integrations ? {
        today: num(obj(ov.integrations).today) ?? null,
        trend: (Array.isArray(obj(ov.integrations).trend) ? obj(ov.integrations).trend as unknown[] : []).map(obj).map((d) => ({ day: str(d.day) ?? '', count: num(d.count) ?? 0 })),
      } : null,
    },
    providers: (Array.isArray(o.providers) ? o.providers as unknown[] : []).map(obj).map((p) => ({
      id: str(p.id) ?? '?', healthy: typeof p.healthy === 'boolean' ? p.healthy : null, quotaUsedPct: num(p.quotaUsedPct) ?? null,
    })),
    freeRuns: num(o.freeRuns) ?? 0, paidRuns: num(o.paidRuns) ?? 0, tokens,
  };
}
const LEVEL_SET = new Set(['off', 'lite', 'full', 'ultra']);
export const QUALITY_LOCAL = 'quality route not on this controller; level kept locally';

/** A route answering 501/404 for an unwired seam keeps the TUI usable. */
async function rows(req: Req, path: string, map: (v: unknown) => TableRow[]): Promise<Result<TableRow[]>> {
  const r = await call(req, 'GET', path, undefined, (v) => v);
  return r.ok ? { ok: true, value: map(r.value) } : r;
}

export function createWorkspaceClient(req: Req) {
  return {
    async version(): Promise<string> {
      const r = await call(req, 'GET', '/v1/version', undefined, obj);
      return r.ok ? str(r.value.devweft) ?? '' : '';
    },
    config(): Promise<Result<Record<string, unknown>>> {
      return call(req, 'GET', '/v1/config', undefined, (v) => obj(obj(v).values));
    },
    setConfig(key: string, value: unknown): Promise<Result<unknown>> {
      return call(req, 'PUT', `/v1/config/${enc(key)}`, { value }, (v) => v);
    },
    dashboard(projectId: string | null = null): Promise<Result<Dash>> {
      return call(req, 'GET', `/v1/dashboard${projectId === null ? '' : `?projectId=${enc(projectId)}`}`, undefined, toDash);
    },
    readiness(projectId: string): Promise<Result<Readiness>> {
      return call(req, 'GET', `/v1/projects/${enc(projectId)}/readiness`, undefined, (v) => {
        const o = obj(v);
        const f = obj(o.facts);
        return {
          changes: (Array.isArray(o.openspecChanges) ? o.openspecChanges as unknown[] : []).map(obj).map((c) => ({ name: str(c.name) ?? '?', ticked: num(c.ticked) ?? 0, total: num(c.total) ?? 0, archived: c.archived === true })),
          hasOpenSpec: f.hasOpenSpec === true, hasGraphify: f.hasGraphify === true,
        };
      });
    },
    /** Ponytail level (default-quality-stack): `{ ponytail: { level } }`; absent route ⇒ unavailable. */
    async quality(projectId: string): Promise<Result<Level>> {
      const r = await call(req, 'GET', `/v1/projects/${enc(projectId)}/quality`, undefined, (v) => str(obj(obj(v).ponytail).level) ?? str(obj(v).ponytail));
      if (!r.ok) return r;
      return r.value !== undefined && LEVEL_SET.has(r.value) ? { ok: true, value: r.value as Level } : { ok: false, message: 'quality: unexpected body', unavailable: true };
    },
    setQuality(projectId: string, level: Level): Promise<Result<unknown>> {
      return call(req, 'PUT', `/v1/projects/${enc(projectId)}/quality`, { ponytail: level }, (v) => v);
    },
    // ---- F3 Chat & spec (ideation routes, as the web uses them)
    async chats(): Promise<Result<ChatSession[]>> {
      const r = await call(req, 'GET', '/v1/ideation/sessions', undefined, obj);
      if (!r.ok) return r;
      return { ok: true, value: (Array.isArray(r.value.sessions) ? r.value.sessions as unknown[] : []).map(toChatSession).filter(notNull) };
    },
    chatDetail(id: string): Promise<Result<{ session: ChatSession | null; messages: ChatMsg[] }>> {
      return call(req, 'GET', `/v1/ideation/sessions/${enc(id)}`, undefined, toChatDetail);
    },
    createChat(body: Record<string, unknown>): Promise<Result<{ session: ChatSession | null; messages: ChatMsg[] }>> {
      return call(req, 'POST', '/v1/ideation/sessions', body, toChatDetail);
    },
    chatRoute(id: string, body: Record<string, unknown>): Promise<Result<unknown>> {
      return call(req, 'POST', `/v1/ideation/sessions/${enc(id)}/route`, body, (v) => v);
    },
    renameChat(id: string, title: string): Promise<Result<unknown>> {
      return call(req, 'POST', `/v1/ideation/sessions/${enc(id)}/title`, { title }, (v) => v);
    },
    deleteChat(id: string): Promise<Result<unknown>> {
      return call(req, 'DELETE', `/v1/ideation/sessions/${enc(id)}`, undefined, (v) => v);
    },
    sendChat(id: string, content: string): Promise<Result<{ session: ChatSession | null; messages: ChatMsg[] }>> {
      return call(req, 'POST', `/v1/ideation/sessions/${enc(id)}/messages`, { content }, toChatDetail);
    },
    exportBrs(id: string, slug: string): Promise<Result<string>> {
      return call(req, 'POST', `/v1/ideation/sessions/${enc(id)}/export`, { slug, overwrite: true }, (v) => str(obj(v).path) ?? '');
    },
    draftSpec(id: string, slug: string, sync: boolean): Promise<Result<{ change: string; created: number; updated: number; valid: boolean | null; source: string }>> {
      return call(req, 'POST', `/v1/ideation/sessions/${enc(id)}/draft-openspec`, { slug, sync }, (v) => {
        const o = obj(v);
        const t = obj(o.tasks);
        return {
          change: str(o.change) ?? slug,
          created: Array.isArray(t.created) ? t.created.length : 0, updated: Array.isArray(t.updated) ? t.updated.length : 0,
          valid: typeof obj(o.validation).ok === 'boolean' ? obj(o.validation).ok as boolean : null,
          source: draftSourceText(o),
        };
      });
    },
    /** Raw registries for the chat route picker. */
    async registries(): Promise<{ providers: Record<string, unknown>[]; agents: Record<string, unknown>[]; localServers: Record<string, unknown>[] }> {
      const p = await pages(req, (o) => `/v1/providers?limit=100&offset=${o}`);
      const a = await pages(req, (o) => `/v1/agents?limit=100&offset=${o}`);
      // A local provider declares no models; discovery knows what its server has pulled.
      const d = await call(req, 'GET', '/v1/setup/discovery', undefined, obj);
      const servers = d.ok ? obj(d.value.discovery ?? d.value).localServers : [];
      return { providers: p.ok ? p.value.map(obj) : [], agents: a.ok ? a.value.map(obj) : [], localServers: Array.isArray(servers) ? servers.map(obj) : [] };
    },
    // ---- F4/F5 tables
    async table(tab: TableTab, ctx: { projectId: string | null; query: string }): Promise<Result<TableRow[]>> {
      const paged = async (path: string, map: (v: unknown) => TableRow[]): Promise<Result<TableRow[]>> => {
        const r = await pages(req, (o) => `${path}${path.includes('?') ? '&' : '?'}limit=100&offset=${o}`);
        return r.ok ? { ok: true, value: map(r.value) } : r;
      };
      switch (tab) {
        case 'providers': return paged('/v1/providers', providerRows);
        case 'router': return rows(req, '/v1/router/sources', routerSourceRows);
        case 'accounts': {
          const a = await pages(req, (o) => `/v1/accounts?limit=100&offset=${o}`);
          if (!a.ok) return a;
          const q = await pages(req, (o) => `/v1/quota?limit=100&offset=${o}`);
          return { ok: true, value: accountRows(a.value, q.ok ? q.value : []) };
        }
        case 'agents': return paged('/v1/agents', agentRegRows);
        case 'models': return paged('/v1/models', modelRows);
        case 'vault': {
          const st = await call(req, 'GET', '/v1/vault/status', undefined, obj);
          const k = await pages(req, (o) => `/v1/vault/keys?limit=100&offset=${o}`);
          if (!k.ok) return k;
          const head: TableRow[] = st.ok ? kvRows({ vault: st.value }).map((r) => ({ ...r, key: 'status', cells: ['status', r.cells[1] ?? ''] })) : [];
          return { ok: true, value: [...head, ...vaultRows(k.value)] };
        }
        case 'settings': {
          const c = await call(req, 'GET', '/v1/config', undefined, (v) => v);
          const d = await call(req, 'GET', '/v1/doctor', undefined, (v) => v);
          if (!c.ok && !d.ok) return c;
          return { ok: true, value: configRows(c.ok ? c.value : {}, d.ok ? d.value : {}) };
        }
        case 'security': return rows(req, '/v1/remote/access', securityRows);
        case 'device': return rows(req, '/v1/device', kvRows);
        case 'local-models': return rows(req, '/v1/local-models', localModelRows);
        case 'plugins': return paged('/v1/setup/plugins', pluginRows);
        case 'knowledge':
          if (ctx.projectId === null) return { ok: false, message: 'add a project first', unavailable: false };
          if (ctx.query.trim() === '') return { ok: true, value: [] };
          return rows(req, `/v1/projects/${enc(ctx.projectId)}/knowledge/search?q=${enc(ctx.query)}`, knowledgeRows);
        case 'recipes': return paged('/v1/recipes', recipeRows);
        case 'setup': {
          const d = await rows(req, '/v1/setup/discovery', setupRows);
          if (!d.ok || ctx.projectId === null) return d;
          const q = await call(req, 'GET', `/v1/projects/${enc(ctx.projectId)}/quality`, undefined, (v) => v);
          const a = await call(req, 'GET', `/v1/projects/${enc(ctx.projectId)}/auto-integrate`, undefined, (v) => v);
          return { ok: true, value: [...(q.ok ? qualityRows(q.value) : []), ...(a.ok ? autoRows(a.value) : []), ...d.value] };
        }
        case 'about': {
          const v = await call(req, 'GET', '/v1/version', undefined, (x) => x);
          const l = await call(req, 'GET', '/v1/about/licences', undefined, (x) => x);
          return { ok: true, value: aboutRows(v.ok ? v.value : {}, l.ok ? l.value : {}) };
        }
      }
    },
    /** Any JSON mutation the parity screens make (providers, agents, accounts, vault, plugins, recipes, remote). */
    send(method: 'POST' | 'PUT' | 'DELETE', path: string, body?: unknown): Promise<Result<Record<string, unknown>>> {
      return call(req, method, path, body, obj);
    },
    async projects(): Promise<Result<WsProject[]>> {
      const r = await pages(req, (o) => `/v1/projects?limit=100&offset=${o}`);
      return r.ok ? { ok: true, value: r.value.map(toProject).filter(notNull) } : r;
    },
    async tasks(projectIds: readonly string[]): Promise<Result<WsTask[]>> {
      const all: WsTask[] = [];
      for (const id of projectIds) {
        const r = await pages(req, (o) => `/v1/tasks?project=${enc(id)}&limit=100&offset=${o}`);
        if (r.ok) all.push(...r.value.map(toTask).filter(notNull));
      }
      return { ok: true, value: all };
    },
    async sessions(): Promise<Result<WsSession[]>> {
      const r = await call(req, 'GET', '/v1/sessions', undefined, obj);
      if (!r.ok) return r.unavailable ? { ...r, message: SESSIONS_UNAVAILABLE } : r;
      if (typeof r.value.available === 'string') return { ok: false, message: `Sessions unavailable: ${r.value.available}`, unavailable: true };
      const rows = Array.isArray(r.value.sessions) ? r.value.sessions : [];
      return { ok: true, value: rows.map(toSession).filter(notNull) };
    },
    /** Installed CLIs for the pickers; falls back to the agent registry. */
    async clis(): Promise<Result<WsCli[]>> {
      const r = await call(req, 'GET', '/v1/agents/clis', undefined, obj);
      if (r.ok && Array.isArray(r.value.clis)) {
        return { ok: true, value: (r.value.clis as unknown[]).map(obj).filter((c) => c.installed !== false && str(c.id) !== undefined)
          .map((c) => ({ id: str(c.id) as string, label: str(c.label) ?? (str(c.id) as string), models: Array.isArray(c.models) ? (c.models as unknown[]).filter((m): m is string => typeof m === 'string') : [], paid: c.paid === true })) };
      }
      const reg = await pages(req, (o) => `/v1/agents?limit=100&offset=${o}`);
      if (!reg.ok) return reg;
      return { ok: true, value: reg.value.map(obj).filter((a) => str(a.id) !== undefined && a.enabled !== false).map((a) => ({ id: str(a.id) as string, label: str(a.displayName) ?? (str(a.id) as string), models: [], paid: false })) };
    },
    /** Chat lines: transcript turns (when the route exists) merged with the conversation by time. */
    async chat(taskId: string): Promise<Result<{ lines: ChatLine[]; note?: string }>> {
      const conv = await call(req, 'GET', `/v1/tasks/${enc(taskId)}/conversation`, undefined, (v) => v);
      const tr = await call(req, 'GET', `/v1/tasks/${enc(taskId)}/transcript`, undefined, obj);
      const timed: Array<{ at: number; line: ChatLine }> = [];
      if (conv.ok) {
        const rows = parseConversation(conv.value);
        if (rows === null) return { ok: false, message: 'conversation unavailable: the controller sent an unexpected body', unavailable: false };
        for (const e of rows) {
          const tone: ChatLine['tone'] = e.kind === 'note' ? 'you' : e.kind === 'transition' ? 'ctrl' : 'agent';
          const who = e.kind === 'note' ? 'you' : e.kind === 'transition' ? 'status' : 'agent';
          timed.push({ at: e.at, line: { who, tone, text: `${e.text}${e.kind === 'note' && e.delivered !== true ? '  · waiting for the agent to read it' : ''}` } });
        }
      } else if (!tr.ok) {
        return conv;
      }
      let note: string | undefined;
      if (tr.ok) {
        const turns = Array.isArray(tr.value.turns) ? tr.value.turns as unknown[] : [];
        for (const raw of turns) {
          const t = obj(raw);
          const at = Date.parse(str(t.ts) ?? '') || 0;
          const role = str(t.role) ?? 'raw';
          if (role === 'tool') {
            timed.push({ at, line: toolLine(t) });
          } else {
            const tone: ChatLine['tone'] = role === 'assistant' ? 'agent' : role === 'user' ? 'you' : role === 'error' ? 'error' : 'ctrl';
            timed.push({ at, line: { who: role === 'assistant' ? 'agent' : role === 'raw' ? 'output' : role, tone, text: str(t.text) ?? '' } });
          }
        }
        if (turns.length === 0) note = 'No agent transcript recorded for this task yet.';
      } else {
        note = tr.unavailable ? TRANSCRIPT_UNAVAILABLE : `Transcript unavailable: ${tr.message}`;
      }
      timed.sort((a, b) => a.at - b.at);
      return { ok: true, value: { lines: timed.map((x) => x.line), ...(note ? { note } : {}) } };
    },
    /** Agents at work (leased/running tasks) from the dashboard view. */
    async agents(): Promise<Result<WsAgent[]>> {
      return call(req, 'GET', '/v1/dashboard', undefined, (v) => {
        const rows = obj(v).agents;
        return (Array.isArray(rows) ? rows as unknown[] : []).map(obj).filter((a) => str(a.taskId) !== undefined).map((a) => ({
          taskId: str(a.taskId) as string, title: str(a.title) ?? '', model: str(a.model) ?? '', state: str(a.state) ?? 'running',
          startedAt: Date.parse(str(a.startedAt) ?? '') || null, attempt: num(a.attempt) ?? 0,
        }));
      });
    },
    /** Last thing a task's worker said or did; '' when there is no transcript. */
    async activity(taskId: string): Promise<string> {
      const r = await call(req, 'GET', `/v1/tasks/${enc(taskId)}/transcript?maxBytes=16384`, undefined, (v) => obj(v).turns);
      const turns = r.ok && Array.isArray(r.value) ? r.value as unknown[] : [];
      for (let i = turns.length - 1; i >= 0; i -= 1) {
        const t = obj(turns[i]);
        const text = t.role === 'tool' ? toolLine(t).text : str(t.text) ?? '';
        const last = text.trim().split('\n').pop() ?? '';
        if (last !== '') return last.slice(0, 300);
      }
      return '';
    },
    async diff(taskId: string): Promise<Result<DiffFile[]>> {
      return call(req, 'GET', `/v1/tasks/${enc(taskId)}/diff`, undefined, (v) => {
        const o = obj(v);
        return str(o.source) === 'none' ? [] : parseUnifiedDiff(str(o.diff) ?? '');
      });
    },
    async pinnedDiff(taskId: string): Promise<{ files: DiffFile[]; headSha: string } | null> {
      const r = await call(req, 'GET', `/v1/tasks/${enc(taskId)}/diff?pinned=1`, undefined, (v) => obj(v));
      const headSha = r.ok ? str(r.value.headSha) : null;
      return r.ok && headSha ? { files: parseUnifiedDiff(str(r.value.diff) ?? ''), headSha } : null;
    },
    mergePreview(projectId: string): Promise<Result<{ sha: string; tasks: string[] }>> {
      return call(req, 'GET', `/v1/projects/${enc(projectId)}/merge-preview`, undefined, (v) => ({
        sha: str(obj(v).sha) ?? '', tasks: Array.isArray(obj(v).tasks) ? (obj(v).tasks as unknown[]).map((x) => str(obj(x).id) ?? '') : [],
      }));
    },
    undoIntegration(taskId: string, reason: string): Promise<Result<string>> {
      return call(req, 'POST', `/v1/tasks/${enc(taskId)}/undo-integration`, { reason }, (v) => str(obj(v).revertSha) ?? '');
    },
    /** Acceptance-gate check runs for a task; absent route ⇒ unavailable. */
    async runs(taskId: string): Promise<Result<WsRun[]>> {
      const r = await call(req, 'GET', `/v1/tasks/${enc(taskId)}/runs`, undefined, (v) => {
        const o = obj(v);
        return Array.isArray(o.runs) ? (o.runs as unknown[]).map((x) => {
          const r2 = obj(x);
          return {
            id: num(r2.id) ?? 0,
            taskId: str(r2.taskId) ?? '',
            passed: r2.passed === true,
            level: str(r2.level) ?? null,
            failures: num(r2.failures) ?? 0,
            results: Array.isArray(r2.results) ? (r2.results as unknown[]).map((c) => {
              const rc = obj(c);
              return { name: str(rc.name) ?? '', outcome: str(rc.outcome) ?? '', exitCode: num(rc.exitCode) ?? null, ms: num(rc.ms) ?? 0, tail: str(rc.tail) ?? '' };
            }) : [],
            createdAt: num(r2.createdAt) ?? 0,
            review: (() => {
              const rv = r2.review === null || typeof r2.review !== 'object' ? null : obj(r2.review);
              if (rv === null) return null;
              const text = str(rv.text); const reason = str(rv.reason);
              return { status: str(rv.status) ?? '', model: str(rv.model) ?? null, ...(text !== undefined ? { text } : {}), ...(reason !== undefined ? { reason } : {}) };
            })(),
          };
        }) : [];
      });
      return r;
    },
    async screen(sessionId: string): Promise<Result<string>> {
      const r = await call(req, 'GET', `/v1/sessions/${enc(sessionId)}/screen`, undefined, (v) => str(obj(v).screen) ?? '');
      return !r.ok && r.unavailable ? { ...r, message: SESSIONS_UNAVAILABLE } : r;
    },
    command(taskId: string, body: Record<string, unknown>): Promise<Result<unknown>> {
      return call(req, 'POST', `/v1/tasks/${enc(taskId)}/commands`, body, (v) => v);
    },
    /** null when the setting cannot be read. */
    async autoIntegrate(projectId: string): Promise<boolean | null> {
      const r = await call(req, 'GET', `/v1/projects/${enc(projectId)}/auto-integrate`, undefined, (v) => obj(v).enabled);
      return r.ok && typeof r.value === 'boolean' ? r.value : null;
    },
    /** one-click-merge: ai/integration → the project's target branch (local human only). */
    mergeIntegration(projectId: string, expectedSha?: string): Promise<Result<{ status: string; approved: string[]; skipped: Array<{ taskId: string; reason: string }> }>> {
      return call(req, 'POST', `/v1/projects/${enc(projectId)}/merge-integration`, expectedSha ? { expectedSha } : {}, (v) => ({
        status: str(obj(v).status) ?? '', approved: Array.isArray(obj(v).approved) ? (obj(v).approved as unknown[]).map(String) : [],
        skipped: Array.isArray(obj(v).skipped)
          ? (obj(v).skipped as unknown[]).map((x) => ({ taskId: str(obj(x).taskId) ?? '', reason: str(obj(x).reason) ?? '' }))
          : [],
      }));
    },
    note(taskId: string, text: string): Promise<Result<unknown>> {
      return call(req, 'POST', `/v1/tasks/${enc(taskId)}/notes`, { text }, (v) => v);
    },
    createProject(input: { id: string; repositoryPath: string; targetBranch?: string; create?: boolean; autoIntegrate?: boolean }): Promise<Result<WsProject | null>> {
      return call(req, 'POST', '/v1/projects', {
        id: input.id, repositoryPath: input.repositoryPath,
        ...(input.targetBranch ? { targetBranch: input.targetBranch } : {}), ...(input.create ? { create: true } : {}), ...(input.autoIntegrate ? { autoIntegrate: true } : {}),
      }, (v) => toProject(obj(v).project));
    },
    createTask(body: Record<string, unknown>): Promise<Result<WsTask | null>> {
      return call(req, 'POST', '/v1/tasks', body, (v) => toTask(obj(v).task));
    },
    createSession(body: Record<string, unknown>): Promise<Result<WsSession | null>> {
      return call(req, 'POST', '/v1/sessions', body, (v) => toSession(obj(v).session));
    },
    sendLine(sessionId: string, text: string): Promise<Result<unknown>> {
      return call(req, 'POST', `/v1/sessions/${enc(sessionId)}/input`, { text, keys: ['Enter'] }, (v) => v);
    },
    resize(sessionId: string, cols: number, rows: number): Promise<Result<unknown>> {
      return call(req, 'POST', `/v1/sessions/${enc(sessionId)}/resize`, { cols, rows }, (v) => v);
    },
    sessionVerb(sessionId: string, verb: 'kill' | 'revive'): Promise<Result<WsSession | null>> {
      return call(req, 'POST', `/v1/sessions/${enc(sessionId)}/${verb}`, {}, (v) => toSession(obj(v).session));
    },
  };
}
export type WorkspaceClient = ReturnType<typeof createWorkspaceClient>;
