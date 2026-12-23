// Typed workspace client over the loopback request seam (ADR-018). Sessions,
// transcript and agent-CLI routes come from ADR-044 (task/live-agent-sessions);
// until they are integrated a 404/501 reads as "not available on this
// controller", never as an error that breaks the other panes.
import type { ChatLine, WsAgent, WsCli, WsProject, WsSession, WsTask } from './store.ts';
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
  };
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
  const main = str(a.file_path) ?? str(a.filePath) ?? str(a.path) ?? str(a.command) ?? str(a.pattern) ?? str(a.query) ?? str(a.url) ?? str(a.description);
  const arg = (main ?? (t.args === undefined ? '' : typeof t.args === 'string' ? t.args : JSON.stringify(t.args))).slice(0, 200);
  const added = lineCount(a.new_string ?? a.newString ?? (/write|create/i.test(name) ? a.content : undefined));
  const removed = lineCount(a.old_string ?? a.oldString);
  const result = str(t.result);
  return {
    who: 'tool', tone: 'tool', text: `${name} ${arg}`.trim(), tool: name, arg,
    ...(result ? { result } : {}), ...(t.failed === true ? { failed: true } : {}), ...(added || removed ? { added, removed } : {}),
  };
}
const notNull = <T>(x: T | null): x is T => x !== null;

export function createWorkspaceClient(req: Req) {
  return {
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
    async screen(sessionId: string): Promise<Result<string>> {
      const r = await call(req, 'GET', `/v1/sessions/${enc(sessionId)}/screen`, undefined, (v) => str(obj(v).screen) ?? '');
      return !r.ok && r.unavailable ? { ...r, message: SESSIONS_UNAVAILABLE } : r;
    },
    command(taskId: string, body: Record<string, unknown>): Promise<Result<unknown>> {
      return call(req, 'POST', `/v1/tasks/${enc(taskId)}/commands`, body, (v) => v);
    },
    /** one-click-merge: ai/integration → the project's target branch (local human only). */
    mergeIntegration(projectId: string): Promise<Result<{ status: string; approved: string[] }>> {
      return call(req, 'POST', `/v1/projects/${enc(projectId)}/merge-integration`, {}, (v) => ({
        status: str(obj(v).status) ?? '', approved: Array.isArray(obj(v).approved) ? (obj(v).approved as unknown[]).map(String) : [],
      }));
    },
    note(taskId: string, text: string): Promise<Result<unknown>> {
      return call(req, 'POST', `/v1/tasks/${enc(taskId)}/notes`, { text }, (v) => v);
    },
    createProject(input: { id: string; repositoryPath: string; targetBranch?: string; create?: boolean }): Promise<Result<WsProject | null>> {
      return call(req, 'POST', '/v1/projects', {
        id: input.id, repositoryPath: input.repositoryPath,
        ...(input.targetBranch ? { targetBranch: input.targetBranch } : {}), ...(input.create ? { create: true } : {}),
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
