// The workspace Ink component (tui-agents-command-center; ADR-020): reducer
// state, keyboard (F-keys included) and mouse input, polling and the SSE
// stream, and the async commands. Painting is pure (render.ts); this file only
// wires effects.
import { readFileSync, writeFileSync } from 'node:fs';
import React, { useCallback, useEffect, useMemo, useReducer, useRef } from 'react';
import { Box, Text, render, useApp, useInput, usePaste, useWindowSize } from 'ink';
import type { Instance } from 'ink';
import type { ChatRoute, FormState, Level, Overlay, PendingAction, ScreenId, SysInfo, TableTab, WsSession, WsState, WsTask } from './store.ts';
import { recipePlanLines } from './tables.ts';
import { diffAnchors, diffSummaryLines, jumpAnchor } from './diff.ts';
import {
  AGENT_TABS, CONN_TABS, LEVELS, SCREENS, SET_TABS, agentItems, agentRows, centerTasks, chatSession, createWsState, currentProject, isLiveSession, levelFor,
  missingDetail, needsYou, paneAgent, reduce, selectedItem, selectedTableRow, selectedTask, statusLabel, tableTab, visibleChats,
} from './store.ts';
import type { WsDepth, WsTheme } from './theme.ts';
import { WS_THEMES } from './theme.ts';
import { LIVE, approveTarget, bindingById, blockedByChecks, canRun, conflictTarget, redoNoteTarget, keyToken, paletteCommands, resolveKey, pasteClean, splitKeys, textMode } from './keymap.ts';
import { agentsGeo, centerGeo, hitTest, inRect, overlayGeometry } from './layout.ts';
import type { Target } from './layout.ts';
import { paintWorkspace, slugOf } from './render.ts';
import type { WorkspaceClient } from './client.ts';
import { parseAnsiLines } from './ansi.ts';
import {
  autoChoice, accountForm, agentRegForm, chatModelForm, configForm, confirmRepoForm, editTaskForm, focusTo, formKey, knowledgeForm, makeForm, newProjectForm, newSessionForm,
  accountPauseForm, newTaskForm, openRepoForm, pauseUntil, providerForm, slug, taskBody, textForm, validate, value, vaultExportForm, vaultForm, vaultImportForm, vaultRotateForm, DEFAULT_MODEL,
} from './forms.ts';
import type { TuiMouseEvent } from '../mouse.ts';
import { humanEventText } from '../model.ts';
import { readSys } from './sysinfo.ts';
import type { SysSample } from './sysinfo.ts';

const h = React.createElement;

export interface WorkspaceProps {
  client: WorkspaceClient;
  home: string;
  project?: string | undefined;
  theme?: WsTheme | undefined;
  depth?: WsDepth | undefined;
  ascii?: boolean | undefined;
  events?: { follow(handlers: { onEvent(e: Record<string, unknown>): void; onStatus(s: 'connecting' | 'connected' | 'unreachable'): void }): () => void } | undefined;
  mouse?: { subscribe(cb: (e: TuiMouseEvent) => void): () => void } | undefined;
  /** F1–F5 read off stdin before Ink (Ink reports them with no flag). */
  fnKeys?: { subscribe(cb: (key: string) => void): () => void } | undefined;
  /** Streamed ideation reply (`?stream=1`); absent ⇒ the plain JSON route. */
  streamChat?: ((id: string, content: string, onDelta: (text: string) => void, signal?: AbortSignal) => Promise<{ ok: true } | { ok: false; message: string }>) | undefined;
  /** Computer gauges; tests inject a fixed reading. */
  sys?: (() => SysInfo) | undefined;
  completePath?: ((prefix: string) => string[]) | undefined;
  detectRepo?: ((path: string) => { ok: true; path: string; branch: string | null } | { ok: false; message: string }) | undefined;
  resolvePath?: ((path: string) => string) | undefined;
  /** Attach request: the caller unmounts Ink, runs tmux attach, then re-renders. */
  onAttach?: ((session: WsSession, state: WsState) => void) | undefined;
  /** Learn request: the caller unmounts Ink, runs devweft tui --classic, then re-renders. */
  onLearn?: ((state: WsState) => void) | undefined;
  initialState?: WsState | undefined;
  /** Poll intervals (ms); tests shorten them. */
  pollMs?: { tasks: number; sessions: number; detail: number; screen: number } | undefined;
}

const POLL = { tasks: 5000, sessions: 3000, detail: 3000, screen: 1000 };
const clockNow = (): string => new Date().toTimeString().slice(0, 5);
const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const PROMPT_ARGS: Readonly<Record<string, string>> = { 'claude-code': '-p', codex: 'exec', opencode: 'run', gemini: '-p', grok: '-p', 'cursor-agent': '-p' };
export const PONYTAIL_PROMPTS: Record<'pt.review' | 'pt.audit' | 'pt.debt', string> = {
  'pt.review': 'Ponytail review: review your current diff for over-engineering and unneeded code; reply with findings only.',
  'pt.audit': 'Ponytail audit: audit the whole repository for bloat (dead code, needless abstractions, duplicate helpers); reply with findings only.',
  'pt.debt': 'Ponytail debt: list the shortcuts, TODOs and known limits left in this work; reply with the list only.',
};

/** Chat routes from the provider and agent registries (as the web's chat-routes.ts). */
/** A chat message that looks like a mistyped command (`/zzz`), which must not reach the model. */
/** One-click merge toast; names tasks the server merged but left unapproved (same wording as the web merge step). */
export function mergeToast(v: { status: string; approved: string[]; skipped: Array<{ taskId: string; reason: string }> }, target: string): string {
  if (v.status === 'up-to-date') return 'already merged';
  const base = `merged into ${target}; approved ${v.approved.length} task(s)`;
  return v.skipped.length === 0 ? base : `${base}. Not approved: ${v.skipped.map((s) => s.taskId).join(', ')} — ${v.skipped[0]?.reason ?? ''}`;
}

export function unknownChatCommand(text: string): string | null {
  const cmd = text.trim().split(/\s+/)[0]!.toLowerCase();
  return /^\/[a-z][\w-]*$/.test(cmd) && !['/brs', '/spec', '/tasks', '/model'].includes(cmd) ? cmd : null;
}

export function chatRoutes(providers: Record<string, unknown>[], agents: Record<string, unknown>[], localServers: Record<string, unknown>[] = []): ChatRoute[] {
  const out: ChatRoute[] = [];
  const s = (v: unknown): string => (typeof v === 'string' ? v : '');
  for (const p of providers) {
    if (p.enabled === false || !s(p.baseUrl)) continue;
    const declared = Array.isArray(p.models) ? (p.models as unknown[]).filter((m): m is string => typeof m === 'string') : [];
    const hostPort = (url: string): string => { try { return new URL(url).host; } catch { return url; } };
    const found = localServers.filter((x) => s(x.url) !== '' && hostPort(s(x.url)) === hostPort(s(p.baseUrl)))
      .flatMap((x) => (Array.isArray(x.models) ? (x.models as Array<{ id?: unknown }>).map((m) => s(m.id)).filter(Boolean) : []));
    const models = [...new Set([...declared, ...found])];
    out.push({
      label: `${s(p.displayName) || s(p.id)} · ${p.kind === 'local' ? 'local' : 'provider'}`, adapter: /anthropic/i.test(`${s(p.id)} ${s(p.baseUrl)}`) ? 'http-anthropic' : 'http-openai',
      baseUrl: s(p.baseUrl), costClass: p.kind === 'local' ? 'free' : 'unknown', model: models[0] ?? '', models,
    });
  }
  for (const a of agents) {
    const cmd = Array.isArray(a.command) ? (a.command as unknown[]).filter((c): c is string => typeof c === 'string') : [];
    if (a.enabled === false || cmd.length === 0) continue;
    const arg = PROMPT_ARGS[s(a.id)];
    out.push({ label: `${s(a.displayName) || s(a.id)} · agent CLI`, adapter: 'native-cli', command: [...cmd, ...(arg ? [arg] : [])].join(' '), costClass: s(a.id) === 'opencode' ? 'free' : 'unknown', model: s(a.id), models: [s(a.id)] });
  }
  // Free routes first, like the web picker: the default is routes[0] and free-only refuses the rest.
  return [...out.filter((r) => r.costClass === 'free'), ...out.filter((r) => r.costClass !== 'free')];
}

export function WorkspaceApp(props: WorkspaceProps): React.ReactElement {
  const { exit } = useApp();
  const { columns, rows } = useWindowSize();
  const [state, dispatchState] = useReducer(reduce, undefined, () => props.initialState
    ? { ...props.initialState, overlay: props.initialState.overlay?.kind === 'help' || props.initialState.overlay?.kind === 'palette' ? props.initialState.overlay : null, toast: null, cols: columns, rows }
    : createWsState({ cols: columns, rows, theme: props.theme ?? 'dark', depth: props.depth ?? 'truecolor', ascii: props.ascii === true, scope: props.project ?? null, clock: clockNow() }));
  const ref = useRef(state);
  ref.current = state;
  // Keep ref current between renders so the next key of a batched chunk sees this key's effect.
  const dispatch = (action: Parameters<typeof reduce>[1]): void => { ref.current = reduce(ref.current, action); dispatchState(action); };
  const patch = (p: Partial<WsState>): void => dispatch({ type: 'patch', patch: p });
  const client = props.client;
  const poll = props.pollMs ?? POLL;
  const lastClick = useRef<{ key: string; at: number } | null>(null);
  const seenPins = useRef<Record<string, string>>({});
  const recipePlans = useRef<Record<string, { planId: string; changes: string[] }>>({});
  const kq = useRef('');

  useEffect(() => { if (columns !== state.cols || rows !== state.rows) dispatch({ type: 'resize', cols: columns, rows }); }, [columns, rows]);
  const toast = useCallback((text: string, tone: 'ok' | 'err' | 'info' = 'info') => dispatch({ type: 'toast', text, tone, now: Date.now() }), []);

  // ---- data
  const loadProjectsAndTasks = useCallback(async () => {
    const p = await client.projects();
    if (!p.ok) { if (ref.current.projects === null) patch({ projects: [], tasks: [] }); toast(`projects: ${p.message}`, 'err'); return; }
    const t = await client.tasks(p.value.map((x) => x.id));
    const next: Partial<WsState> = {};
    if (!same(p.value, ref.current.projects)) next.projects = p.value;
    if (t.ok && !same(t.value, ref.current.tasks)) next.tasks = t.value;
    if (Object.keys(next).length > 0) patch(next);
  }, [client]);
  const loadSessions = useCallback(async () => {
    const r = await client.sessions();
    if (r.ok) { if (!same(r.value, ref.current.sessions) || ref.current.sessionsNote !== null) patch({ sessions: r.value, sessionsNote: null }); }
    else if (ref.current.sessionsNote !== r.message || ref.current.sessions === null) patch({ sessions: [], sessionsNote: r.message });
  }, [client]);
  const loadDash = useCallback(async () => {
    const pid = currentProject(ref.current);
    const [d, a] = await Promise.all([client.dashboard(pid), client.agents()]);
    const next: Partial<WsState> = {};
    // A reply for a project we have since left is dropped.
    if (d.ok && pid === currentProject(ref.current) && !same(d.value, ref.current.dash)) next.dash = d.value;
    if (a.ok && !same(a.value, ref.current.agents)) next.agents = a.value;
    if (Object.keys(next).length > 0) patch(next);
  }, [client]);
  const loadProjectExtras = useCallback(async () => {
    const pid = currentProject(ref.current);
    if (pid === null) return;
    const [rd, q] = await Promise.all([client.readiness(pid), client.quality(pid)]);
    if (rd.ok && !same(rd.value, ref.current.readiness[pid])) patch({ readiness: { ...ref.current.readiness, [pid]: rd.value } });
    const cur = ref.current.quality[pid];
    if (q.ok) { if (cur?.level !== q.value || cur.local) patch({ quality: { ...ref.current.quality, [pid]: { level: q.value, local: false } } }); }
    else if (cur === undefined) patch({ quality: { ...ref.current.quality, [pid]: { level: 'full', local: true } } });
  }, [client]);
  const loadTable = useCallback(async (tab: TableTab, quiet = false) => {
    if (!quiet && !ref.current.tables[tab]) dispatch({ type: 'table', tab, data: { status: 'loading', rows: [] } });
    const r = await client.table(tab, { projectId: currentProject(ref.current), query: kq.current });
    const data = r.ok ? { status: 'ready' as const, rows: r.value } : { status: 'error' as const, rows: [], message: r.unavailable ? `Not available on this controller (${r.message}).` : r.message };
    if (!same(data, ref.current.tables[tab])) dispatch({ type: 'table', tab, data });
  }, [client]);
  const loadChats = useCallback(async () => {
    const r = await client.chats();
    if (r.ok) { if (!same(r.value, ref.current.chats)) patch({ chats: r.value, ...(ref.current.chatSel === null && ref.current.chats === null && visibleChats({ ...ref.current, chats: r.value }).length > 0 ? { chatSel: visibleChats({ ...ref.current, chats: r.value })[0]!.id } : {}) }); }
    else { if (ref.current.chats === null) patch({ chats: [] }); toast(`chats: ${r.message}`, 'err'); }
  }, [client]);
  const loadChat = useCallback(async (id: string) => {
    const r = await client.chatDetail(id);
    if (r.ok && !same(r.value.messages, ref.current.chatMsgs[id])) patch({ chatMsgs: { ...ref.current.chatMsgs, [id]: r.value.messages } });
  }, [client]);
  const loadRoutes = useCallback(async () => {
    const reg = await client.registries();
    const routes = chatRoutes(reg.providers, reg.agents, reg.localServers);
    patch({ routes, ...(ref.current.chatRoute === null ? { chatRoute: routes.find((r) => r.costClass === 'free') ?? routes[0] ?? null } : {}) });
  }, [client]);

  useEffect(() => {
    void loadProjectsAndTasks().then(() => loadProjectExtras());
    void loadSessions();
    void client.version().then((v) => patch({ version: v }));
    void client.config().then((r) => { if (r.ok) patch({ config: r.value }); });
    void client.clis().then((r) => patch({ clis: r.ok ? r.value : [] }));
    void loadTable('providers', true);
    const t1 = setInterval(() => void loadProjectsAndTasks(), poll.tasks);
    const t2 = setInterval(() => void loadSessions(), poll.sessions);
    const t3 = setInterval(() => { const c = clockNow(); if (c !== ref.current.clock) patch({ clock: c }); }, 10_000);
    const t4 = setInterval(() => void loadDash(), poll.tasks);
    const t5 = setInterval(() => void loadProjectExtras(), poll.tasks * 3);
    for (const t of [t1, t2, t3, t4, t5]) t.unref?.();
    return () => { for (const t of [t1, t2, t3, t4, t5]) clearInterval(t); };
  }, [client]);
  useEffect(() => { void loadProjectExtras(); }, [state.scope]);
  useEffect(() => { void loadDash(); }, [currentProject(state)]);

  // Computer gauges.
  useEffect(() => {
    let prev: SysSample | null = null;
    const tick = (): void => {
      if (props.sys) { patch({ sys: props.sys() }); return; }
      const r = readSys(prev);
      prev = r.sample;
      if (!same(r.info, ref.current.sys)) patch({ sys: r.info });
    };
    tick();
    const t = setInterval(tick, 2000);
    t.unref?.();
    return () => clearInterval(t);
  }, []);

  // SSE: events for Activity and ↳ lines, plus a coalesced refresh.
  useEffect(() => {
    if (!props.events) { patch({ connection: 'connected' }); return undefined; }
    let pending: NodeJS.Timeout | null = null;
    let buf: WsState['events'] = [];
    let flush: NodeJS.Timeout | null = null;
    const stop = props.events.follow({
      onStatus: (connection) => patch({ connection }),
      onEvent: (e) => {
        const payload = (e.payload !== null && typeof e.payload === 'object') ? e.payload as Record<string, unknown> : {};
        const projectId = typeof payload.projectId === 'string' ? payload.projectId : typeof e.projectId === 'string' ? e.projectId : null;
        buf.push({ id: typeof e.id === 'number' ? e.id : 0, projectId, taskId: typeof e.taskId === 'string' ? e.taskId : null, kind: typeof e.kind === 'string' ? e.kind : undefined, text: humanEventText(e), at: typeof e.createdAt === 'number' ? e.createdAt : Date.now() });
        if (flush === null) flush = setTimeout(() => { flush = null; const b = buf; buf = []; dispatch({ type: 'events', events: b }); }, 100);
        if (pending === null) pending = setTimeout(() => { pending = null; void loadProjectsAndTasks(); void loadDash(); }, 400);
      },
    });
    return () => { stop(); if (pending) clearTimeout(pending); if (flush) clearTimeout(flush); };
  }, [props.events]);

  // ↳ lines: the last screen line of each live session, the last transcript line of a task without one.
  useEffect(() => {
    if (state.screen !== 'agents') return undefined;
    let alive = true;
    const load = async (): Promise<void> => {
      const s = ref.current;
      const rows = agentRows({ ...s, filter: '' }).filter((r) => r.projectId === currentProject(s) || s.expanded.includes(r.projectId)).slice(0, 12);
      const entries = await Promise.all(rows.map(async (row): Promise<[string, string]> => {
        if (row.session !== null && isLiveSession(row.session.status)) {
          const screen = await client.screen(row.session.id);
          const lines = screen.ok ? parseAnsiLines(screen.value).map((runs) => runs.map((x) => x.text).join('').trim()).filter(Boolean) : [];
          return [row.key, lines.pop() ?? ''];
        }
        if (row.task !== null && row.session === null) return [row.key, await client.activity(row.task.id)];
        return [row.key, s.activity[row.key] ?? ''];
      }));
      const activity = { ...ref.current.activity, ...Object.fromEntries(entries.filter(([, v]) => v !== '')) };
      if (alive && !same(activity, ref.current.activity)) patch({ activity });
    };
    void load();
    const t = setInterval(() => void load(), poll.detail);
    t.unref?.();
    return () => { alive = false; clearInterval(t); };
  }, [state.screen, state.scope, state.sessions?.length, state.tasks?.length]);

  // Pane: what the visible tab needs, re-polled while it stays visible.
  const pa = paneAgent(state);
  const paneSession = pa?.session ?? null;
  const paneTask = pa?.task ?? null;
  useEffect(() => {
    if (state.screen !== 'agents' || pa === null) return undefined;
    let alive = true;
    const tab = state.agentTab;
    const load = async (first: boolean): Promise<void> => {
      const s = ref.current;
      const needScreen = paneSession !== null && s.sessionsNote === null && (tab === 'raw' || (tab === 'chat' && paneTask === null));
      if (needScreen) {
        const k = `raw|${paneSession.id}`;
        if (first && !s.detail[k]) dispatch({ type: 'detail', key: k, data: { status: 'loading' } });
        const r = await client.screen(paneSession.id);
        const data = r.ok ? { status: 'ready' as const, text: r.value } : { status: 'error' as const, message: r.message };
        if (alive && !same(data, ref.current.detail[k])) dispatch({ type: 'detail', key: k, data });
      }
      if (paneTask === null) return;
      if (tab === 'chat' || tab === 'info') {
        const k = `chat|${paneTask.id}`;
        if (first && !s.detail[k]) dispatch({ type: 'detail', key: k, data: { status: 'loading' } });
        const r = await client.chat(paneTask.id);
        const data = r.ok ? { status: 'ready' as const, lines: r.value.lines, ...(r.value.note ? { note: r.value.note } : {}) } : { status: 'error' as const, message: r.message };
        if (alive && !same(data, ref.current.detail[k])) dispatch({ type: 'detail', key: k, data });
      }
      if (tab === 'info') {
        const r = await client.runs(paneTask.id);
        if (r.ok && !same(r.value, ref.current.runs[paneTask.id])) dispatch({ type: 'runs', taskId: paneTask.id, runs: r.value });
      } else if (tab === 'diff') {
        const k = `diff|${paneTask.id}`;
        if (first && !s.detail[k]) dispatch({ type: 'detail', key: k, data: { status: 'loading' } });
        const pin = paneTask.status === 'awaiting-review' && await client.autoIntegrate(paneTask.projectId) ? await client.pinnedDiff(paneTask.id) : null;
        if (pin && alive) seenPins.current[paneTask.id] = pin.headSha;
        const r = pin ? { ok: true as const, value: pin.files } : await client.diff(paneTask.id);
        const data = r.ok ? { status: 'ready' as const, files: r.value } : { status: 'error' as const, message: r.message };
        if (alive && !same(data, ref.current.detail[k])) dispatch({ type: 'detail', key: k, data });
      }
    };
    const t = setTimeout(() => void load(true), 40);
    const iv = setInterval(() => void load(false), tab === 'raw' ? poll.screen : poll.detail);
    iv.unref?.();
    return () => { alive = false; clearTimeout(t); clearInterval(iv); };
  }, [state.screen, state.agentTab, pa?.key, paneSession?.id, paneTask?.id, state.sessionsNote]);

  // The previewed terminal takes the pane's size, so no line or prompt is cut off.
  const paneRect = state.screen === 'agents' ? agentsGeo(state).pane : null;
  useEffect(() => {
    if (state.agentTab !== 'raw' || paneSession === null || !isLiveSession(paneSession.status) || paneRect === null) return;
    void client.resize(paneSession.id, Math.max(40, paneRect.rect.w - 4), Math.max(10, paneRect.contentH));
  }, [state.agentTab, paneSession?.id, paneSession?.status, paneRect?.rect.w, paneRect?.contentH]);

  // Screens load what they show.
  const tab = tableTab(state);
  useEffect(() => {
    if (state.screen === 'chat') { void loadChats(); void loadRoutes(); }
    if (state.screen === 'center') { void loadTable('providers', true); void loadProjectExtras(); }
    if (state.screen === 'conn' || state.screen === 'settings') void loadTable(tab);
  }, [state.screen, tab]);
  useEffect(() => {
    if (state.screen !== 'chat' || state.chatSel === null) return undefined;
    const id = state.chatSel;
    void loadChat(id);
    const t = setInterval(() => { if (!ref.current.chatBusy) void loadChat(id); }, poll.detail * 3);
    t.unref?.();
    return () => clearInterval(t);
  }, [state.screen, state.chatSel]);

  // Toasts time out.
  useEffect(() => {
    if (state.toast === null) return undefined;
    const t = setTimeout(() => patch({ toast: null }), Math.max(0, state.toast.until - Date.now()));
    return () => clearTimeout(t);
  }, [state.toast]);

  // ---- actions
  const setOverlay = (overlay: Overlay | null): void => dispatch({ type: 'overlay', overlay });
  const setForm = (form: FormState): void => setOverlay({ kind: 'form', form });
  const confirm = (title: string, lines: string[], action: PendingAction, danger = false): void => setOverlay({ kind: 'confirm', title, lines, action, danger });
  const http = (method: string, path: string, body: unknown, ok: string, reload?: TableTab): PendingAction => ({ cmd: 'http', args: { method, path, body: JSON.stringify(body ?? null), ok, reload: reload ?? '' } });

  const runHttp = async (a: PendingAction): Promise<boolean> => {
    const body = JSON.parse(a.args.body ?? 'null') as unknown;
    const r = await client.send(a.args.method as 'POST' | 'PUT' | 'DELETE', a.args.path as string, body === null ? undefined : body);
    // Some routes answer 200 with { ok: false, detail } (plugin install with no agent CLI on PATH): that is a failure (ACT-39).
    // …and a vault verify answers 200 with result.ok false (ACT-29).
    const res = r.ok && typeof r.value.result === 'object' && r.value.result !== null ? r.value.result as { ok?: unknown; detail?: unknown } : null;
    const refused = r.ok && (r.value.ok === false || res?.ok === false);
    if (r.ok && !refused) {
      const extra = typeof r.value.warning === 'string' ? ` — ${r.value.warning}` : '';
      toast(`${a.args.ok}${extra}`, 'ok');
    } else {
      const detail = r.ok ? (res?.ok === false ? res.detail : r.value.detail) : r.message;
      toast(typeof detail === 'string' && detail !== '' ? detail : 'failed', 'err');
    }
    if (a.args.reload) { void loadTable(a.args.reload as TableTab, true); if (a.args.reload === 'providers' || a.args.reload === 'agents') void loadRoutes(); }
    return r.ok && !refused;
  };

  const perform = async (a: PendingAction): Promise<void> => {
    setOverlay(null);
    if (a.cmd === 'task') {
      const body: Record<string, unknown> = { command: a.args.command };
      if (a.args.command === 'review') body.verdict = 'pass';
      if (a.args.headSha) body.headSha = a.args.headSha;
      const r = await client.command(a.args.taskId as string, body);
      const auto = r.ok ? autoResult(a.args.taskId as string, r.value) : null;
      if (auto) toast(auto.text, auto.ok ? 'ok' : 'err');
      else toast(r.ok ? `${a.args.verb} ${a.args.taskId}` : `${a.args.taskId}: ${r.message}`, r.ok ? 'ok' : 'err');
      void loadProjectsAndTasks();
    } else if (a.cmd === 'merge') {
      const r = await client.mergeIntegration(a.args.projectId as string, a.args.expectedSha);
      toast(r.ok ? mergeToast(r.value, String(a.args.target)) : r.message, r.ok ? 'ok' : 'err');
      void loadProjectsAndTasks();
    } else if (a.cmd === 'session-kill') {
      const r = await client.sessionVerb(a.args.id as string, 'kill');
      toast(r.ok ? `killed ${a.args.name}` : r.message, r.ok ? 'ok' : 'err');
      void loadSessions();
    } else if (a.cmd === 'chat-delete') {
      const r = await client.deleteChat(a.args.id as string);
      toast(r.ok ? 'chat deleted (saved BRS/OpenSpec files stay)' : r.message, r.ok ? 'ok' : 'err');
      if (r.ok) patch({ chatSel: null });
      void loadChats();
    } else if (a.cmd === 'recipe-apply') {
      const r = await client.send('POST', `/v1/recipes/${encodeURIComponent(a.args.id as string)}/apply`, { planId: a.args.planId, confirmOverlay: true });
      toast(r.ok ? `applied recipe ${a.args.id}` : r.message, r.ok ? 'ok' : 'err');
      delete recipePlans.current[a.args.id as string];
      void loadTable('recipes', true);
    } else if (a.cmd === 'http') await runHttp(a);
  };

  const taskConfirm = (t: WsTask, verb: string, command: string, danger = false, extra?: string): void => {
    confirm(`${verb[0]!.toUpperCase()}${verb.slice(1)} task?`, [`${t.id}${t.title ? ` — ${t.title}` : ''}`, `status ${t.status} · project ${t.projectId}`, ...(extra ? [extra] : [])], { cmd: 'task', args: { taskId: t.id, command, verb: `${verb}:` } }, danger);
  };
  // Approving without seeing the change is a blind verdict: show what changed first.
  const approveConfirm = (t: WsTask): void => {
    void (async () => {
      const auto = await client.autoIntegrate(t.projectId);
      const pinned = auto ? await client.pinnedDiff(t.id) : null;
      const seen = seenPins.current[t.id];
      if (pinned && seen !== undefined && seen !== pinned.headSha) {
        delete seenPins.current[t.id];
        toast(`${t.id} changed since you opened its diff; look again`, 'err');
        return;
      }
      const r = pinned ? { ok: true as const, value: pinned.files } : await client.diff(t.id);
      const lines = r.ok ? diffSummaryLines(r.value) : [`diff unavailable: ${r.message}`];
      const note = pinned ? [...autoConfirmLines(true), `commit ${pinned.headSha.slice(0, 8)}`]
        : auto ? ['No pinned diff: it will be approved without automatic integration.'] : autoConfirmLines(auto);
      confirm('Approve task?', [`${t.id}${t.title ? ` — ${t.title}` : ''}`, `status ${t.status} · project ${t.projectId}`, ...note, ...lines], { cmd: 'task', args: { taskId: t.id, command: 'review', verb: 'approve:', ...(pinned ? { headSha: pinned.headSha } : {}) } });
    })();
  };
  const redoConfirm = (t: WsTask): void => taskConfirm(t, 'redo on latest', 'redo-on-latest', false,
    `Conflicts with ai/integration at ${(t.lastIntegrationConflict?.paths ?? []).join(', ')}. The work is kept on a backup branch; the task runs again from ai/integration.`);
  const mergeConfirm = (): void => {
    const pid = currentProject(ref.current);
    if (pid === null) return;
    const target = ref.current.projects?.find((p) => p.id === pid)?.branch ?? 'main';
    void client.mergePreview(pid).then((p) => {
      if (!p.ok) { toast(`cannot read ai/integration: ${p.message}`, 'err'); return; }
      const { sha, tasks } = p.value;
      if (!sha) { toast('nothing to merge: ai/integration does not exist', 'err'); return; }
      const seen = [`commit ${sha.slice(0, 8)}${tasks.length ? ` · ${tasks.join(', ')}` : ''}`];
      confirm(`Merge into ${target}?`, [`ai/integration → ${target} in project ${pid}`, ...seen, 'Uncommitted changes or conflicts stop it with nothing changed.'], { cmd: 'merge', args: { projectId: pid, target, expectedSha: sha } });
    });
  };
  const attach = (x: WsSession): void => {
    if (!props.onAttach) { toast('attach needs an interactive terminal', 'err'); return; }
    props.onAttach(x, ref.current);
  };
  const goScreen = (screen: ScreenId): void => dispatch({ type: 'screen', screen });
  /** Open a task in Agents: its session row if there is one, else the task itself. */
  const openInAgents = (t: WsTask, tab: WsState['agentTab'] = 'chat'): void => {
    const row = agentRows({ ...ref.current, filter: '' }).find((r) => r.task?.id === t.id);
    const key = row?.key ?? `task:${t.id}`;
    patch({ screen: 'agents', filter: '', filtering: false, scope: t.projectId, paneKey: key, agentSel: key, agentTab: tab, paneScroll: 0, agentFocus: 'list' });
  };

  /** A line to the focused agent: its live terminal, else a note its task reads on the next call. */
  const tellAgent = async (text: string, what: string): Promise<boolean> => {
    const a = paneAgent(ref.current);
    if (a === null) { toast('no agent selected', 'err'); return false; }
    if (a.session !== null && isLiveSession(a.session.status)) {
      const r = await client.sendLine(a.session.id, text);
      if (!r.ok) { toast(r.message, 'err'); return false; }
      patch({ sent: { ...ref.current.sent, [a.key]: text } });
      toast(`${what} sent to ${a.name}`, 'ok');
      return true;
    }
    if (a.task !== null && (LIVE as readonly string[]).includes(a.task.status)) {
      const r = await client.note(a.task.id, text);
      if (!r.ok) { toast(r.message, 'err'); return false; }
      patch({ sent: { ...ref.current.sent, [a.key]: text } });
      toast(`${what} queued — ${a.name} reads it on its next controller call`, 'ok');
      return true;
    }
    toast(`${a.name} is not running (${a.task?.status ?? a.session?.status ?? 'idle'}) — N starts an interactive agent`, 'err');
    return false;
  };

  const setLevel = async (level: Level): Promise<void> => {
    const pid = paneAgent(ref.current)?.projectId ?? currentProject(ref.current);
    if (pid === null) { toast('add a project first', 'err'); return; }
    patch({ quality: { ...ref.current.quality, [pid]: { level, local: levelFor(ref.current, pid).local } } });
    const r = await client.setQuality(pid, level);
    if (r.ok) { patch({ quality: { ...ref.current.quality, [pid]: { level, local: false } } }); toast(`Ponytail ${level} for ${pid}`, 'ok'); }
    else if (r.unavailable) { patch({ quality: { ...ref.current.quality, [pid]: { level, local: true } } }); toast(`Ponytail ${level} (local: this controller has no quality route yet)`, 'info'); }
    else toast(r.message, 'err');
  };

  // ---- F3 chat actions
  const step = (id: string, key: string, state: 'running' | 'done' | 'error', text: string): void => patch({ steps: { ...ref.current.steps, [`${id}:${key}`]: { state, text } } });
  const specStep = async (which: 'chat.brs' | 'chat.spec' | 'chat.tasks'): Promise<void> => {
    const cur = chatSession(ref.current);
    if (cur === null) { toast('send a first message to start the chat, then /brs /spec /tasks', 'err'); return; }
    const slugName = slugOf(cur.title);
    if (which === 'chat.brs') {
      step(cur.id, which, 'running', 'saving…');
      const r = await client.exportBrs(cur.id, slugName);
      step(cur.id, which, r.ok ? 'done' : 'error', r.ok ? `saved ${r.value}` : r.message);
      toast(r.ok ? `BRS saved: ${r.value}` : r.message, r.ok ? 'ok' : 'err');
      return;
    }
    if (cur.projectId === null) { toast('this chat has no project: OpenSpec needs one (start the chat with a project selected)', 'err'); return; }
    const sync = which === 'chat.tasks';
    step(cur.id, which, 'running', sync ? 'validating and creating tasks…' : 'drafting and validating…');
    const r = await client.draftSpec(cur.id, slugName, sync);
    if (!r.ok) { step(cur.id, which, 'error', r.message); toast(r.message, 'err'); return; }
    const source = r.value.source === '' ? '' : ` · ${r.value.source}`;
    const text = `${sync ? `${r.value.created} task(s) created, ${r.value.updated} updated` : `change ${r.value.change}${r.value.valid === false ? ' (validation failed)' : ' drafted'}`}${source}`;
    step(cur.id, which, r.value.valid === false ? 'error' : 'done', text);
    if (sync) { step(cur.id, 'chat.spec', 'done', `change ${r.value.change}`); void loadProjectsAndTasks(); }
    toast(text, r.value.valid === false ? 'err' : 'ok');
  };
  const replyAbort = useRef<AbortController | null>(null);
  const sendChat = async (text: string): Promise<void> => {
    const s = ref.current;
    if (s.chatBusy) return;
    let cur = chatSession(s);
    const route = s.chatRoute;
    if (cur === null) {
      if (route === null) { toast('no chat route: register a provider or agent CLI on F4 Connections first', 'err'); return; }
      patch({ chatBusy: true });
      const pid = currentProject(s);
      const r = await client.createChat({
        title: text.replace(/\s+/g, ' ').slice(0, 60), ...(pid ? { projectId: pid } : {}), adapter: route.adapter, model: route.model,
        ...(route.baseUrl ? { baseUrl: route.baseUrl } : {}), ...(route.command ? { command: route.command } : {}),
        costClass: route.costClass, policy: route.costClass === 'free' ? 'free-only' : 'any',
      });
      if (!r.ok || r.value.session === null) { patch({ chatBusy: false, chatInput: text }); toast(r.ok ? 'the controller sent no chat' : r.message, 'err'); return; }
      cur = r.value.session;
      patch({ chats: [cur, ...(ref.current.chats ?? [])], chatSel: cur.id, chatMsgs: { ...ref.current.chatMsgs, [cur.id]: r.value.messages } });
    }
    const id = cur.id;
    patch({ chatBusy: true, chatMsgs: { ...ref.current.chatMsgs, [id]: [...(ref.current.chatMsgs[id] ?? []), { id: -1, role: 'user', content: text, createdAt: Date.now() }] }, streaming: props.streamChat ? '' : null, chatScroll: 0 });
    let res: { ok: true } | { ok: false; message: string };
    if (props.streamChat) {
      const ac = new AbortController();
      replyAbort.current = ac;
      res = await props.streamChat(id, text, (d) => { if (!ac.signal.aborted) patch({ streaming: (ref.current.streaming ?? '') + d }); }, ac.signal);
      replyAbort.current = null;
    }
    else { const r = await client.sendChat(id, text); res = r.ok ? { ok: true } : r; }
    patch({ chatBusy: false, streaming: null });
    if (!res.ok && res.message !== 'reply stopped') toast(res.message, 'err');
    await loadChat(id);
    void loadChats();
  };

  const slash = (text: string, where: 'agents' | 'chat'): boolean => {
    const cmd = text.split(/\s+/)[0]!.toLowerCase();
    if (!['/brs', '/spec', '/tasks', '/model'].includes(cmd)) {
      // Chat goes to the model, so a mistyped command would be sent as a question; agent CLIs keep their own commands.
      if (where === 'chat' && unknownChatCommand(text) !== null) { patch({ chatInput: text }); toast(`unknown command ${cmd}: use /brs /spec /tasks /model`, 'err'); return true; }
      return false;
    }
    if (where === 'chat') {
      if (cmd === '/model') run('chat.model');
      else void specStep(cmd === '/brs' ? 'chat.brs' : cmd === '/spec' ? 'chat.spec' : 'chat.tasks');
      return true;
    }
    const a = paneAgent(ref.current);
    if (cmd === '/model') {
      const f = newSessionForm(ref.current);
      const agent = a?.session?.agentId;
      setForm(agent ? { ...f, title: `New agent — choose the model for ${agent}`, fields: f.fields.map((x) => (x.key === 'agent' && (x.options ?? []).includes(agent) ? { ...x, value: agent } : x)) } : f);
      toast('a running CLI keeps its model: start the agent again with the model you pick', 'info');
      return true;
    }
    const seed = a?.task ? `${a.task.title ?? a.task.id}${a.task.objective ? `: ${a.task.objective}` : ''}` : '';
    patch({ screen: 'chat', chatSel: null, chatFocus: 'input', chatInput: seed, filter: '' });
    toast(`${cmd.slice(1).toUpperCase()} comes from a requirements chat: send this to start one, then ${cmd} builds it`, 'info');
    return true;
  };

  const run = (id: string): void => {
    const s = ref.current;
    const b = bindingById(id);
    const why = canRun(s, b);
    if (why !== null) { toast(why, 'err'); return; }
    const t = selectedTask(s);
    const a = paneAgent(s);
    const row = selectedTableRow(s);
    const rid = row ? encodeURIComponent(String(row.raw.id ?? row.key)) : '';
    switch (id) {
      case 'quit': exit(); return;
      case 'help': setOverlay({ kind: 'help', scroll: 0 }); return;
      case 'palette': setOverlay({ kind: 'palette', text: '', idx: 0 }); return;
      case 'theme': patch({ theme: WS_THEMES[(WS_THEMES.indexOf(s.theme) + 1) % WS_THEMES.length] as WsTheme }); return;
      case 'refresh': void loadProjectsAndTasks(); void loadSessions(); void loadDash(); void loadProjectExtras(); if (s.screen === 'conn' || s.screen === 'settings') void loadTable(tableTab(s)); toast('refreshing…'); return;
      case 'filter': patch({ filtering: true, ...(s.screen === 'agents' ? { agentFocus: 'list' } : s.screen === 'chat' ? { chatFocus: 'list' } : {}) }); return;
      case 'learn': if (props.onLearn) props.onLearn(ref.current); else toast('Learn needs an interactive terminal', 'err'); return;
      case 'screen.agents': case 'screen.center': case 'screen.chat': case 'screen.conn': case 'screen.settings': goScreen(id.slice(7) as ScreenId); return;
      case 'move.down': dispatch({ type: 'move', delta: 1 }); return;
      case 'move.up': dispatch({ type: 'move', delta: -1 }); return;
      case 'move.top': dispatch({ type: 'move', delta: 'top' }); return;
      case 'move.bottom': dispatch({ type: 'move', delta: 'bottom' }); return;
      case 'page.down': case 'page.up': dispatch({ type: 'move', delta: (id === 'page.down' ? 1 : -1) * Math.max(1, s.rows - 8) }); return;
      case 'back':
        if (s.filter !== '') { patch({ filter: '', filtering: false }); return; }
        if (s.screen === 'agents' && s.agentFocus === 'pane') { patch({ agentFocus: 'list' }); return; }
        if (s.screen === 'chat' && s.chatFocus === 'input') { patch({ chatFocus: 'list' }); return; }
        if (s.screen !== 'agents') goScreen('agents');
        return;
      case 'tab.next': case 'tab.prev': {
        const d = id === 'tab.next' ? 1 : -1;
        if (s.screen === 'agents') { const i = AGENT_TABS.indexOf(s.agentTab); patch({ agentTab: AGENT_TABS[(i + d + AGENT_TABS.length) % AGENT_TABS.length]!, paneScroll: 0 }); return; }
        if (s.screen === 'chat') { patch({ chatFocus: s.chatFocus === 'list' ? 'input' : 'list' }); return; }
        if (s.screen === 'conn') { const i = CONN_TABS.indexOf(s.connTab); patch({ connTab: CONN_TABS[(i + d + CONN_TABS.length) % CONN_TABS.length]!, filter: '' }); return; }
        if (s.screen === 'settings') { const i = SET_TABS.indexOf(s.setTab); patch({ setTab: SET_TABS[(i + d + SET_TABS.length) % SET_TABS.length]!, filter: '' }); }
        return;
      }
      // agents
      case 'agents.raw': patch({ agentTab: s.agentTab === 'raw' ? 'chat' : 'raw', paneScroll: 0 }); return;
      case 'diff.nextHunk': case 'diff.prevHunk': case 'diff.nextFile': case 'diff.prevFile': {
        const files = a?.task ? s.detail[`diff|${a.task.id}`]?.files ?? [] : [];
        const anchors = diffAnchors(files);
        const rows = id.endsWith('Hunk') ? anchors.hunks : anchors.files;
        if (rows.length === 0) { toast('no diff to move through', 'info'); return; }
        patch({ paneScroll: jumpAnchor(rows, Math.min(s.paneScroll, rows[rows.length - 1]!), id.startsWith('diff.next') ? 1 : -1) });
        return;
      }
      case 'agents.diff': patch({ agentTab: s.agentTab === 'diff' ? 'chat' : 'diff', paneScroll: 0 }); return;
      case 'agents.info': patch({ agentTab: s.agentTab === 'info' ? 'chat' : 'info', paneScroll: 0 }); return;
      case 'agents.runs': {
        const t = paneAgent(s)?.task ?? null;
        if (t !== null) dispatch({ type: 'toggleRuns', taskId: t.id });
        return;
      }
      case 'agents.ponytail': { const cur = levelFor(s, a?.projectId ?? currentProject(s)).level; void setLevel(LEVELS[(LEVELS.indexOf(cur) + 1) % LEVELS.length]!); return; }
      case 'agents.review':
        if (a?.task && a.task.status === 'awaiting-review') { approveConfirm(a.task); return; }
        // A finished task has nothing to review here: say where it stands, not "not running" (KEY-07).
        if (a?.task && (a.session === null || !isLiveSession(a.session.status)) && !(LIVE as readonly string[]).includes(a.task.status)) {
          toast(`${a.task.id} is ${statusLabel(a.task.status)} — nothing waiting for review${a.task.status === 'reviewed' ? '; F2 i integrates it' : ''}`, 'info');
          return;
        }
        run('pt.review');
        return;
      case 'pt.review': case 'pt.audit': case 'pt.debt': void tellAgent(PONYTAIL_PROMPTS[id], `Ponytail ${id.slice(3)}`); return;
      case 'agents.open': {
        const it = selectedItem(s);
        if (it?.kind === 'project') { patch({ expanded: it.open ? s.expanded.filter((x) => x !== it.projectId) : [...s.expanded, it.projectId] }); return; }
        if (it?.kind === 'agent') patch({ agentFocus: 'pane', paneKey: it.key, filtering: false });
        return;
      }
      case 'agents.project': case 'center.project': {
        const it = id === 'agents.project' ? selectedItem(s) : null;
        const ids = (s.projects ?? []).map((p) => p.id);
        const next = it?.kind === 'project' ? it.projectId : ids[(ids.indexOf(currentProject(s) ?? '') + 1) % ids.length]!;
        patch({ scope: next, agentSel: null, paneKey: null, expanded: s.expanded.filter((x) => x !== next), paneScroll: 0, centerSel: 0 });
        toast(`project ${next}`, 'ok');
        return;
      }
      case 'agents.newTask': case 'center.newTask': setForm(newTaskForm(s)); return;
      case 'agents.newAgent': setForm(newSessionForm(s)); return;
      case 'project.new': setForm(newProjectForm(props.home)); return;
      case 'project.open': setForm(openRepoForm()); return;
      case 'agents.attach': if (a?.session) attach(a.session); return;
      case 'agents.kill': if (a?.session) confirm('Kill session?', [`${a.session.name} (${a.session.id})`, `${a.session.agentId} in ${a.session.worktree ?? a.session.cwd}`], { cmd: 'session-kill', args: { id: a.session.id, name: a.session.name } }, true); return;
      case 'agents.revive': {
        const x = a?.session;
        if (x) void client.sessionVerb(x.id, 'revive').then((r) => { toast(r.ok ? `revived ${x.name}` : r.message, r.ok ? 'ok' : 'err'); void loadSessions(); });
        return;
      }
      case 'agents.send': {
        const text = s.input.trim();
        if (text === '') return;
        patch({ input: '' });
        if (text.startsWith('/') && slash(text, 'agents')) return;
        void tellAgent(text, 'message').then((ok) => { if (!ok) patch({ input: text }); });
        return;
      }
      // command center
      case 'center.open':
        if (t === null) return;
        if (missingDetail(t)) { setForm(editTaskForm(t)); return; }
        openInAgents(t);
        return;
      case 'center.diff': if (t) openInAgents(t, 'diff'); return;
      case 'center.approve': {
        const target = approveTarget(s);
        if (target) approveConfirm(target);
        return;
      }
      case 'center.integrate': if (t) taskConfirm(t, 'integrate', 'integrate', false, 'Merges the task branch into ai/integration.'); return;
      case 'center.redo': {
        const review = redoNoteTarget(s);
        if (review) { setForm(textForm('redo-on-latest', `Redo on latest — ${review.id}`, 'Note for the agent', 'Redo', { taskId: review.id }, 'old work is kept on a backup branch')); return; }
        const target = conflictTarget(s);
        if (target) redoConfirm(target);
        return;
      }
      case 'center.merge': mergeConfirm(); return;
      case 'center.undo': if (t) setForm(textForm('undo-integration', `Undo integration — ${t.id}`, 'Reason', 'Undo', { taskId: t.id }, 'reverts the merge on ai/integration and rejects the task')); return;
      case 'center.edit': if (t) setForm(editTaskForm(t)); return;
      case 'center.start': if (t) taskConfirm(t, blockedByChecks(t) ? 'resume' : 'start', t.status === 'draft' ? 'mark-ready' : 'resume', false, t.status === 'draft' ? 'The scheduler picks it up on its next tick.' : undefined); return;
      case 'center.changes': if (t) setForm(textForm('request-changes', `Request changes — ${t.id}`, 'Comment for the agent', 'Send back', { taskId: t.id })); return;
      case 'center.steer': if (t) setForm(textForm('steer', `Message — ${t.id}`, 'Note', 'Save note', { taskId: t.id }, 'the agent reads it on its next controller call')); return;
      case 'center.cancel': if (t) taskConfirm(t, 'cancel', 'cancel', true); return;
      case 'center.retry': if (t) taskConfirm(t, 'retry', 'retry'); return;
      case 'center.hold': if (t) taskConfirm(t, 'hold', 'hold'); return;
      case 'center.release': if (t) taskConfirm(t, 'release hold on', 'release-hold'); return;
      case 'center.delete': if (t) taskConfirm(t, 'delete', 'delete', true, 'This cannot be undone.'); return;
      // chat & spec
      case 'chat.new': patch({ chatSel: null, chatFocus: 'input', chatInput: '', chatScroll: 0 }); return;
      case 'chat.open': patch({ chatFocus: 'input' }); return;
      case 'chat.rename': { const c = chatSession(s); if (c) setForm({ ...textForm('chat-rename', 'Rename chat', 'Title', 'Rename', { id: c.id }), fields: [{ key: 'text', label: 'Title', kind: 'text', value: c.title }] }); return; }
      case 'chat.delete': { const c = chatSession(s); if (c) confirm('Delete chat?', [c.title, 'Saved BRS and OpenSpec files stay in the project.'], { cmd: 'chat-delete', args: { id: c.id } }, true); return; }
      case 'chat.model': if (s.routes.length === 0) void loadRoutes(); setForm(chatModelForm(s.routes, s.chatRoute)); return;
      case 'chat.brs': case 'chat.spec': case 'chat.tasks': void specStep(id); return;
      case 'chat.send': {
        const text = s.chatInput.trim();
        if (text === '') return;
        patch({ chatInput: '' });
        if (text.startsWith('/') && slash(text, 'chat')) return;
        void sendChat(text);
        return;
      }
      // tables
      case 'table.reload': void loadTable(tableTab(s)); return;
      case 'prov.add': setForm(providerForm(null)); return;
      case 'prov.edit': if (row) setForm(providerForm(row.raw)); return;
      case 'prov.test': if (row) void client.send('POST', `/v1/providers/${rid}/test`, row.raw.keyId ? { keyId: row.raw.keyId } : {}).then((r) => {
        if (!r.ok) { toast(`test ${row.key}: ${r.message}`, 'err'); return; }
        const ok = r.value.ok === true || r.value.status === 'ok' || r.value.reachable === true;
        toast(`test ${row.key}: ${ok ? 'ok' : 'failed'}${typeof r.value.message === 'string' ? ` — ${r.value.message}` : typeof r.value.detail === 'string' ? ` — ${r.value.detail}` : ''}`, ok ? 'ok' : 'err');
      }); return;
      case 'prov.toggle': if (row) void runHttp(http('POST', `/v1/providers/${rid}/${row.raw.enabled === false ? 'enable' : 'disable'}`, {}, `${row.key} ${row.raw.enabled === false ? 'enabled' : 'disabled'}`, 'providers')); return;
      case 'prov.delete': if (row) confirm('Remove provider?', [row.key, 'Routing that names it stops working until reassigned.'], http('DELETE', `/v1/providers/${rid}`, null, `removed ${row.key}`, 'providers'), true); return;
      case 'acct.add': setForm(accountForm()); return;
      case 'acct.pause': if (row) setForm(accountPauseForm(row.key)); return;
      case 'acct.signin': case 'acct.signout': case 'acct.clear': {
        const command = id === 'acct.signin' ? 'sign-in' : id === 'acct.signout' ? 'sign-out' : 'clear-pause';
        if (row) void runHttp(http('POST', `/v1/accounts/${rid}/commands`, { command }, `${row.key}: ${command}`, 'accounts'));
        return;
      }
      case 'agentreg.add': setForm(agentRegForm(null)); return;
      case 'agentreg.edit': if (row) { if (row.raw.kind !== 'custom-cli') { toast('only custom agent CLIs can be edited; discovered ones can be enabled or disabled', 'err'); return; } setForm(agentRegForm(row.raw)); } return;
      case 'agentreg.toggle': if (row) void runHttp(http('POST', `/v1/agents/${rid}/${row.raw.enabled === false ? 'enable' : 'disable'}`, {}, `${row.key} ${row.raw.enabled === false ? 'enabled' : 'disabled'}`, 'agents')); return;
      case 'agentreg.delete': if (row) confirm('Remove agent CLI?', [row.key], http('DELETE', `/v1/agents/${rid}`, null, `removed ${row.key}`, 'agents'), true); return;
      case 'models.refresh': void runHttp(http('POST', '/v1/catalogue/refresh', {}, 'catalogue refreshed', 'models')); return;
      case 'router.toggle': if (row) {
        const enabled = row.raw.enabled === true;
        void runHttp(http('PUT', `/v1/router/sources/${rid}`, { enabled: !enabled }, `${row.key} ${enabled ? 'disabled' : 'enabled'}`, 'router'));
      } return;
      case 'router.consent': if (row) {
        const label = row.key;
        const lines = [label, ...(typeof row.raw.terms === 'string' && row.raw.terms !== '' ? [row.raw.terms] : [])];
        if (typeof row.raw.warning === 'string' && row.raw.warning !== '') lines.push(row.raw.warning);
        for (const r of Array.isArray(row.raw.consentReasons) ? row.raw.consentReasons : []) lines.push(String(r));
        lines.push('If these terms change, DevWeft asks again.');
        confirm(`Use ${label}?`, lines, http('PUT', `/v1/router/sources/${rid}`, { consent: true, enabled: true }, `${label} accepted`, 'router'), true);
      } return;
      case 'router.connect': if (row) {
        const fields = [
          { key: 'keyId', label: 'Vault key id', kind: 'text' as const, value: '', hint: 'a key from Vault; the secret is never shown again' },
        ];
        if (row.raw.auth === 'account-and-token') {
          fields.push({ key: 'accountId', label: 'Account id', kind: 'text' as const, value: '', hint: 'letters, digits, - and _ only' });
        }
        setForm(makeForm('router-connect', `Connect ${row.key}`, fields, 'Connect', { id: str(row.raw.id) }));
      } return;
      case 'router.test': if (row) void client.send('POST', `/v1/router/test/${rid}`, {}).then((r) => {
        if (!r.ok) { toast(`test ${row.key}: ${r.message}`, 'err'); return; }
        const v = obj(r.value);
        if (v.ok !== true) { toast(`${row.key}: failed — ${str(v.outcome) || 'no answer'}`, 'err'); return; }
        const count = typeof v.modelCount === 'number' ? v.modelCount : 0;
        const ms = typeof v.latencyMs === 'number' ? v.latencyMs : 0;
        toast(`${row.key}: ${count} free model${count === 1 ? '' : 's'}, ${ms} ms`, 'ok');
      }); return;
      case 'router.mode': {
        const ids = row ? orderedIds(s) : [];
        if (ids.length === 0) { toast('no sources to order', 'err'); return; }
        const auto = s.tables.router?.rows.some((r) => r.raw.mode === 'auto');
        void runHttp(http('PUT', '/v1/router/order', { mode: auto ? 'manual' : 'auto', order: auto ? ids : undefined }, auto ? 'your order' : 'automatic order', 'router'));
      } return;
      case 'router.up': case 'router.down': if (row) {
        const all = orderedIds(s);
        const i = all.indexOf(str(row.raw.id));
        if (i < 0) { toast(`${row.key} is not in the order`, 'err'); return; }
        const at = id === 'router.up' ? Math.max(0, i - 1) : Math.min(all.length - 1, i + 1);
        const [moved] = all.splice(i, 1); all.splice(at, 0, moved!);
        void runHttp(http('PUT', '/v1/router/order', { mode: 'manual', order: all }, `${row.key} moved`, 'router'));
      } return;
      case 'vault.add': setForm(vaultForm()); return;
      case 'vault.verify': if (row && row.key !== 'status') void runHttp(http('POST', `/v1/vault/keys/${rid}/commands`, { command: 'verify' }, `verified ${row.key}`, 'vault')); else toast('select a key first', 'err'); return;
      case 'vault.rotate': if (row && row.key !== 'status') setForm(vaultRotateForm(row.key)); else toast('select a key first', 'err'); return;
      case 'vault.export': setForm(vaultExportForm(`${props.home}/devweft-vault-${new Date().toISOString().slice(0, 10)}.json`)); return;
      case 'vault.import': setForm(vaultImportForm()); return;
      case 'vault.delete': if (row && row.key !== 'status') confirm('Delete key?', [`${row.key} (${row.cells[1] ?? ''} · ${row.cells[2] ?? ''})`, 'The secret is removed from the vault.'], http('DELETE', `/v1/vault/keys/${rid}`, null, `deleted ${row.key}`, 'vault'), true); else toast('select a key first', 'err'); return;
      case 'config.edit': if (row) setForm(configForm(String(row.raw.key), row.raw.value)); return;
      case 'remote.pair': void client.send('POST', '/v1/remote/pairing', {}).then((r) => {
        if (!r.ok) { toast(r.message, 'err'); return; }
        const code = typeof r.value.code === 'string' ? r.value.code : typeof obj(r.value.pairing).code === 'string' ? String(obj(r.value.pairing).code) : '';
        dispatch({ type: 'toast', text: code ? `pairing code: ${code} — enter it on the device (one use, expires soon)` : 'pairing issued', tone: 'ok', now: Date.now() + 26_000 });
        void loadTable('security', true);
      }); return;
      case 'remote.revoke': if (row) confirm('Revoke device?', [row.cells[0] ?? row.key], http('POST', '/v1/remote/revoke', { idHash: String(row.raw.idHash ?? row.raw.id ?? '') }, 'device revoked', 'security'), true); return;
      case 'plugin.install': if (row) {
        const agent = typeof row.raw.agent === 'string' ? row.raw.agent : '';
        if (row.raw.installed === true) { toast(`${row.cells[0]} is already installed for ${agent}`, 'info'); return; }
        if (row.raw.installable === false) { toast(`${row.cells[0]} for ${agent}: ${row.cells[2]}`, 'err'); return; }
        confirm('Install plugin?', [`${row.cells[0]} for ${agent || 'its agent'}`, typeof row.raw.summary === 'string' ? row.raw.summary : 'It changes the agent CLI configuration as disclosed.'], http('POST', `/v1/setup/plugins/${rid}/install`, { agent, confirm: true }, `installed ${row.key}`, 'plugins'));
      } return;
      case 'knowledge.search': setForm(knowledgeForm(kq.current)); return;
      case 'recipe.plan': if (row) void client.send('POST', `/v1/recipes/${rid}/plan`, {}).then((r) => {
        if (!r.ok) { toast(r.message, 'err'); return; }
        const plan = obj(r.value.plan);
        const { changes, count } = recipePlanLines(plan);
        if (typeof plan.planId === 'string') recipePlans.current[row.key] = { planId: plan.planId, changes };
        toast(`plan ready for ${row.key}: ${count} change(s) — a shows them and applies`, 'ok');
      }); return;
      case 'recipe.apply': if (row) {
        const plan = recipePlans.current[row.key];
        if (!plan) { toast('plan it first (p), then apply', 'err'); return; }
        // Apply sends confirmOverlay, so the dialog has to name every change it consents to.
        confirm('Apply recipe?', [row.cells[0] ?? row.key, ...(plan.changes.length > 0 ? plan.changes : ['nothing to change'])], { cmd: 'recipe-apply', args: { id: row.key, planId: plan.planId } });
      } return;
      case 'setup.install': {
        const tool = row?.key === 'quality:graphify' ? 'graphify' : row?.key === 'quality:openspec' ? 'openspec' : null;
        if (tool) confirm(`Install ${tool === 'graphify' ? 'Graphify' : 'OpenSpec'}?`, ['Installs it for your user on this machine.'], http('POST', `/v1/setup/quality/${tool}/install`, {}, `${tool} installed`, 'setup'));
        return;
      }
      case 'setup.openspec': case 'setup.graph': {
        const pid = currentProject(s);
        if (pid === null) { toast('add a project first', 'err'); return; }
        const openspec = id === 'setup.openspec';
        confirm(openspec ? 'Set up OpenSpec?' : 'Build the knowledge graph?', [`project ${pid}`, openspec ? 'Adds the openspec/ folder to the project.' : 'Runs graphify on the project (local, no cloud).'],
          http('PUT', `/v1/projects/${encodeURIComponent(pid)}/quality`, openspec ? { openspec: 'init' } : { graphify: 'build' }, openspec ? 'OpenSpec set up' : 'graph built', 'setup'));
        return;
      }
      case 'setup.auto': {
        const pid = currentProject(s);
        if (pid === null) { toast('add a project first', 'err'); return; }
        void client.autoIntegrate(pid).then((on) => {
          if (on === null) { toast('could not read the auto-integrate setting', 'err'); return; }
          confirm(on ? 'Turn auto-integrate off?' : 'Turn auto-integrate on?', [`project ${pid}`, on ? 'Passed reviews wait for you to integrate them.' : 'A passed review integrates into ai/integration. Merging into the target branch stays manual.'],
            http('POST', `/v1/projects/${encodeURIComponent(pid)}/auto-integrate/${on ? 'disable' : 'enable'}`, {}, `auto-integrate ${on ? 'off' : 'on'}`, 'setup'));
        });
        return;
      }
      case 'setup.refresh': void runHttp(http('POST', '/v1/setup/discovery/refresh', {}, 'discovery refreshed', 'setup')); return;
      default: return;
    }
  };

  const submitForm = async (f: FormState): Promise<void> => {
    const bad = validate(f);
    if (bad) { setForm({ ...f, error: bad }); return; }
    const busy = { ...f, busy: true, error: null };
    setForm(busy);
    const fail = (message: string): void => setForm({ ...busy, busy: false, error: message });
    const resolveP = props.resolvePath ?? ((p: string) => p);
    const done = (text: string): void => { setOverlay(null); toast(text, 'ok'); };
    const send = async (method: 'POST' | 'PUT', path: string, body: unknown, ok: string, reload: TableTab): Promise<void> => {
      const r = await client.send(method, path, body);
      if (!r.ok) { fail(r.message); return; }
      done(ok);
      void loadTable(reload, true);
      if (reload === 'providers' || reload === 'agents') void loadRoutes();
    };
    const list = (v: string): string[] => v.split(',').map((x) => x.trim()).filter(Boolean);
    switch (f.id) {
      case 'new-project': {
        const name = value(f, 'name');
        const folder = resolveP(value(f, 'folder') || `${props.home}/Projects/${name}`);
        const r = await client.createProject({ id: name, repositoryPath: folder, targetBranch: value(f, 'branch') || 'main', create: true, ...autoChoice(f) });
        if (!r.ok) { fail(r.message); return; }
        done(`created project ${name} in ${folder}`);
        await loadProjectsAndTasks();
        patch({ scope: name, agentSel: null, paneKey: null });
        return;
      }
      case 'open-repo': {
        const path = resolveP(value(f, 'path'));
        const repo = props.detectRepo ? props.detectRepo(path) : { ok: true as const, path, branch: null };
        if (!repo.ok) { fail(repo.message); return; }
        const base = repo.path.split(/[\\/]/).filter(Boolean).pop() ?? 'project';
        setForm(confirmRepoForm(repo.path, slug(base) || 'project', repo.branch ?? 'main'));
        return;
      }
      case 'confirm-repo': {
        const id = value(f, 'id');
        const r = await client.createProject({ id, repositoryPath: f.context.path as string, targetBranch: value(f, 'branch'), ...autoChoice(f) });
        if (!r.ok) { fail(r.message); return; }
        done(`registered ${id} (${f.context.path})`);
        await loadProjectsAndTasks();
        patch({ scope: id, agentSel: null, paneKey: null });
        return;
      }
      case 'new-task': {
        const body = taskBody(f, Date.now().toString(36).slice(-4));
        const { id, projectId, title } = body;
        // Unticked Start now: held in the same request (as the web's Save as draft), or the scheduler promotes a complete draft (ACT-03).
        const r = await client.createTask(value(f, 'start') === 'true' ? body : { ...body, draftHeld: true });
        if (!r.ok) { fail(r.message); return; }
        setOverlay(null);
        dispatch({ type: 'upsertTask', task: r.value ?? { id, projectId, status: 'draft', title, attempt: 0, createdAt: Date.now(), updatedAt: Date.now() } });
        if (value(f, 'start') === 'true') {
          const m = await client.command(id, { command: 'mark-ready' });
          toast(m.ok ? `created ${id} and marked it ready — an agent picks it up` : `created ${id} (draft); start failed: ${m.message}`, m.ok ? 'ok' : 'err');
        } else toast(`created ${id} as a held draft — it waits until you press s on F2`, 'ok');
        void loadProjectsAndTasks();
        return;
      }
      case 'new-session': {
        const pg = agentsGeo(ref.current).pane;
        const model = value(f, 'model');
        const r = await client.createSession({
          projectId: value(f, 'project'), agentId: value(f, 'agent'),
          ...(model && model !== DEFAULT_MODEL ? { model } : {}),
          ...(value(f, 'prompt') ? { prompt: value(f, 'prompt') } : {}),
          ...(value(f, 'worktree') ? { worktree: slug(value(f, 'worktree')) } : {}),
          ...(pg ? { cols: Math.max(40, pg.rect.w - 4), rows: Math.max(10, pg.contentH) } : {}),
        });
        if (!r.ok) { fail(r.message); return; }
        setOverlay(null);
        await loadSessions();
        if (r.value) {
          const key = `session:${r.value.id}`;
          patch({ scope: r.value.projectId || ref.current.scope, paneKey: key, agentSel: key, agentTab: 'raw', screen: 'agents', ...(value(f, 'prompt') ? { sent: { ...ref.current.sent, [key]: value(f, 'prompt') } } : {}) });
        }
        toast(`started ${r.value?.name ?? 'session'} — ⏎ to type to it, A attaches`, 'ok');
        return;
      }
      case 'send': {
        const r = await client.sendLine(f.context.sessionId as string, value(f, 'text'));
        if (!r.ok) { fail(r.message); return; }
        done('sent');
        return;
      }
      case 'request-changes': {
        const r = await client.command(f.context.taskId as string, { command: 'request-changes', note: value(f, 'text') });
        if (!r.ok) { fail(r.message); return; }
        done(`sent ${f.context.taskId} back with your comment`);
        void loadProjectsAndTasks();
        return;
      }
      case 'redo-on-latest': {
        if (value(f, 'text') === '') { fail('a note is required'); return; }
        const r = await client.command(f.context.taskId as string, { command: 'redo-on-latest', note: value(f, 'text') });
        if (!r.ok) { fail(r.message); return; }
        done(`${f.context.taskId} restarts from ai/integration`);
        void loadProjectsAndTasks();
        return;
      }
      case 'undo-integration': {
        if (value(f, 'text') === '') { fail('a reason is required'); return; }
        const r = await client.undoIntegration(f.context.taskId as string, value(f, 'text'));
        if (!r.ok) { fail(r.message); return; }
        done(`undid ${f.context.taskId} · revert ${r.value.slice(0, 8)}`);
        void loadProjectsAndTasks();
        return;
      }
      case 'steer': {
        const r = await client.note(f.context.taskId as string, value(f, 'text'));
        if (!r.ok) { fail(r.message); return; }
        done('note saved — the agent reads it on its next controller call');
        return;
      }
      case 'edit-task': {
        const r = await client.command(f.context.taskId as string, {
          command: 'edit', title: value(f, 'title'),
          ...(value(f, 'objective') ? { objective: value(f, 'objective') } : {}), ...(value(f, 'acceptance') ? { acceptance: value(f, 'acceptance') } : {}),
        });
        if (!r.ok) { fail(r.message); return; }
        done(`updated ${f.context.taskId}${value(f, 'objective') && value(f, 'acceptance') ? ' — s starts it' : ''}`);
        void loadProjectsAndTasks();
        return;
      }
      case 'provider-add': return send('POST', '/v1/providers', {
        id: value(f, 'id'), kind: value(f, 'kind'), ...(value(f, 'displayName') ? { displayName: value(f, 'displayName') } : {}),
        ...(value(f, 'baseUrl') ? { baseUrl: value(f, 'baseUrl') } : {}), ...(value(f, 'keyId') ? { keyId: value(f, 'keyId') } : {}),
        // Sent for every kind: the controller refuses models on non-custom ones, which beats dropping them silently.
        ...(value(f, 'models') ? { models: list(value(f, 'models')) } : {}),
      }, `added provider ${value(f, 'id')}`, 'providers');
      case 'provider-edit': return send('PUT', `/v1/providers/${encodeURIComponent(f.context.id as string)}`, {
        ...(value(f, 'displayName') ? { displayName: value(f, 'displayName') } : {}), ...(value(f, 'baseUrl') ? { baseUrl: value(f, 'baseUrl') } : {}),
        ...(value(f, 'keyId') ? { keyId: value(f, 'keyId') } : {}), ...(f.fields.some((x) => x.key === 'models') ? { models: list(value(f, 'models')) } : {}),
      }, `saved ${f.context.id}`, 'providers');
      case 'agent-add': return send('POST', '/v1/agents', { id: value(f, 'id'), ...(value(f, 'displayName') ? { displayName: value(f, 'displayName') } : {}), command: value(f, 'command').split(/\s+/) }, `added agent ${value(f, 'id')}`, 'agents');
      case 'agent-edit': return send('PUT', `/v1/agents/${encodeURIComponent(f.context.id as string)}`, { ...(value(f, 'displayName') ? { displayName: value(f, 'displayName') } : {}), command: value(f, 'command').split(/\s+/) }, `saved ${f.context.id}`, 'agents');
      case 'account-add': return send('POST', '/v1/accounts', { id: value(f, 'id'), provider: value(f, 'provider') }, `added account ${value(f, 'id')}`, 'accounts');
      case 'vault-add': {
        const secret = f.fields.find((x) => x.key === 'secret')?.value ?? '';
        // The secret leaves the form here, once; the form is closed (and dropped) on success.
        return send('POST', '/v1/vault/keys', { provider: value(f, 'provider'), label: value(f, 'label'), secret, ...(value(f, 'account') ? { account: value(f, 'account') } : {}) }, 'key saved (only its fingerprint is kept for display)', 'vault');
      }
      case 'account-pause': {
        const until = pauseUntil(value(f, 'until'), Date.now());
        if (until === null) return;
        return send('POST', `/v1/accounts/${encodeURIComponent(f.context.id ?? '')}/commands`, { command: 'pause', pausedUntil: until, resetSource: 'manual' }, `paused ${f.context.id ?? ''} until ${new Date(until).toLocaleString()}`, 'accounts');
      }
      case 'vault-rotate': {
        const secret = f.fields.find((x) => x.key === 'secret')?.value ?? '';
        return send('POST', `/v1/vault/keys/${encodeURIComponent(f.context.id ?? '')}/commands`, { command: 'rotate', secret }, `rotated ${f.context.id ?? ''}`, 'vault');
      }
      case 'vault-export': case 'vault-import': {
        const path = resolveP(value(f, 'path'));
        const passphrase = f.fields.find((x) => x.key === 'passphrase')?.value ?? '';
        if (f.id === 'vault-export') {
          const r = await client.send('POST', '/v1/vault/export', { passphrase });
          if (!r.ok) { fail(r.message); return; }
          // The bundle is encrypted; still owner-only, and never over an existing file.
          try { writeFileSync(path, String(r.value.file ?? ''), { mode: 0o600, flag: 'wx' }); } catch (e) { fail(`could not write ${path}: ${(e as Error).message}`); return; }
          done(`exported keys to ${path}`);
          return;
        }
        let file: string;
        try { file = readFileSync(path, 'utf8'); } catch (e) { fail(`could not read ${path}: ${(e as Error).message}`); return; }
        return send('POST', '/v1/vault/import', { file, passphrase }, `imported keys from ${path}`, 'vault');
      }
      case 'config-edit': {
        const raw = value(f, 'value');
        const type = f.context.type;
        const v: unknown = type === 'number' ? Number(raw) : type === 'boolean' ? raw === 'true' : type === 'array' ? list(raw) : raw;
        if (type === 'number' && !Number.isFinite(v)) { fail('Type a number'); return; }
        const r = await client.setConfig(f.context.key as string, v);
        if (!r.ok) { fail(r.message); return; }
        done(`${f.context.key} = ${raw}`);
        void loadTable('settings', true);
        void client.config().then((c) => { if (c.ok) patch({ config: c.value }); });
        return;
      }
      case 'chat-rename': {
        const r = await client.renameChat(f.context.id as string, value(f, 'text'));
        if (!r.ok) { fail(r.message); return; }
        done('renamed');
        void loadChats();
        return;
      }
      case 'chat-model': {
        const route = ref.current.routes.find((r) => r.label === value(f, 'route'));
        if (!route) { fail('pick a route'); return; }
        const chosen: ChatRoute = { ...route, model: value(f, 'model') || route.model };
        patch({ chatRoute: chosen, chatFocus: 'input' });
        const cur = chatSession(ref.current);
        if (cur) {
          const r = await client.chatRoute(cur.id, { adapter: chosen.adapter, model: chosen.model, ...(chosen.baseUrl ? { baseUrl: chosen.baseUrl } : {}), ...(chosen.command ? { command: chosen.command } : {}), costClass: chosen.costClass, policy: chosen.costClass === 'free' ? 'free-only' : 'any' });
          if (!r.ok) { fail(r.message); return; }
          void loadChats();
        }
        done(`chat model: ${chosen.label.split(' · ')[0]} · ${chosen.model || 'default'}`);
        return;
      }
      case 'knowledge': {
        kq.current = value(f, 'text');
        setOverlay(null);
        dispatch({ type: 'table', tab: 'knowledge', data: { status: 'loading', rows: [] } });
        await loadTable('knowledge', true);
        return;
      }
      case 'router-connect': {
        const keyId = value(f, 'keyId');
        const accountId = value(f, 'accountId');
        if (keyId === '') { fail('Key id is required'); return; }
        if (accountId !== '' && !/^[A-Za-z0-9_-]{1,64}$/.test(accountId)) { fail('Account id: letters, digits, - and _ only'); return; }
        const body: Record<string, unknown> = { keyId, enabled: true };
        if (accountId !== '') body.accountId = accountId;
        void runHttp(http('PUT', `/v1/router/sources/${f.context.id as string}`, body, `connected ${f.context.id}`, 'router'));
        return;
      }
    }
  };

  const formEnv = { complete: props.completePath, clis: state.clis ?? [] };

  /** Text typed into the agent message, the chat input or the filter. */
  const typeText = (token: string, input: string, key: Parameters<typeof keyToken>[1]): boolean => {
    const s = ref.current;
    const field: 'filter' | 'input' | 'chatInput' = s.filtering ? 'filter' : s.screen === 'agents' ? 'input' : 'chatInput';
    const cur = s[field];
    if (s.filtering) {
      if (token === 'enter') { patch({ filtering: false }); return true; }
      if (token === 'esc') { patch({ filtering: false, filter: '' }); return true; }
    }
    if (token === 'backspace') { patch({ [field]: [...cur].slice(0, -1).join('') }); return true; }
    if (token === 'ctrl-u') { patch({ [field]: '' }); return true; }
    if (token === 'shift-enter' && field !== 'filter') { patch({ [field]: `${cur}\n` }); return true; }
    // eslint-disable-next-line no-control-regex
    if (input.length > 0 && !key.ctrl && !key.meta && !/[\u0000-\u001f]/.test(input) && (token === input)) {
      patch({ [field]: cur + input, ...(field === 'filter' ? { agentSel: null, centerSel: 0, tableSel: {} } : {}) });
      return true;
    }
    return false;
  };

  const processKey = (token: string, input: string, key: Parameters<typeof keyToken>[1]): void => {
    const s = ref.current;
    if (token === 'ctrl-c') { exit(); return; }
    const o = s.overlay;
    if (o?.kind === 'form') {
      const step = formKey(o.form, token, input, formEnv);
      if (step.cancel) setOverlay(null);
      else if (step.submit) void submitForm(step.form);
      else if (step.form !== o.form) setForm(step.form);
      return;
    }
    if (o?.kind === 'palette') {
      const cmds = paletteCommands(s, o.text);
      if (token === 'esc') setOverlay(null);
      else if (token === 'enter') { const b = cmds[o.idx]; setOverlay(null); if (b) run(b.id); }
      else if (token === 'down' || token === 'ctrl-n' || token === 'tab') setOverlay({ ...o, idx: Math.min(cmds.length - 1, o.idx + 1) });
      else if (token === 'up' || token === 'ctrl-p' || token === 'shift-tab') setOverlay({ ...o, idx: Math.max(0, o.idx - 1) });
      else if (token === 'backspace') setOverlay({ ...o, text: [...o.text].slice(0, -1).join(''), idx: 0 });
      // eslint-disable-next-line no-control-regex
      else if (input.length > 0 && !key.ctrl && !/[\u0000-\u001f]/.test(input)) setOverlay({ ...o, text: o.text + input, idx: 0 });
      return;
    }
    if (o?.kind === 'help') {
      const geo = overlayGeometry(s);
      if (token === 'esc' || input === 'q' || input === '?' || token === 'ctrl-q') setOverlay(null);
      else if (token === 'down' || input === 'j') setOverlay({ ...o, scroll: o.scroll + 1 });
      else if (token === 'up' || input === 'k') setOverlay({ ...o, scroll: Math.max(0, o.scroll - 1) });
      else if (token === 'pagedown' || input === ' ') setOverlay({ ...o, scroll: o.scroll + (geo?.bodyH ?? 10) });
      else if (token === 'pageup') setOverlay({ ...o, scroll: Math.max(0, o.scroll - (geo?.bodyH ?? 10)) });
      return;
    }
    if (o?.kind === 'confirm') {
      if (input === 'y' || input === 'Y' || token === 'enter') void perform(o.action);
      else if (input === 'n' || input === 'N' || token === 'esc' || input === 'q' || token === 'ctrl-q') setOverlay(null);
      return;
    }
    // Esc while a reply streams stops it (KEY-15); the next Esc leaves the input as before.
    if (token === 'esc' && replyAbort.current !== null) { replyAbort.current.abort(); toast('reply stopped', 'info'); return; }
    if (textMode(s) && typeText(token, input, key)) return;
    const b = resolveKey(s, token);
    if (b) run(b.id);
  };

  /** Ink hands useInput one stdin chunk, which can hold several keys ("jj", Tab Tab); run them one at a time. */
  const onKey = (input: string, key: Parameters<typeof keyToken>[1]): void => {
    const typing = ref.current.overlay?.kind === 'form' || (ref.current.overlay === null && textMode(ref.current));
    for (const [i, k] of splitKeys(input, key, typing)) processKey(keyToken(i, k), i, k);
  };
  useInput((input, key) => onKey(input, key));
  usePaste((text) => {
    const s = ref.current;
    const o = s.overlay;
    if (o?.kind === 'form') setForm(formKey(o.form, 'paste', text, formEnv).form);
    else if (o === null && textMode(s)) {
      // A multi-line paste keeps its lines (one line in the filter); other control characters are dropped.
      const field: 'filter' | 'input' | 'chatInput' = s.filtering ? 'filter' : s.screen === 'agents' ? 'input' : 'chatInput';
      const clean = pasteClean(text, field === 'filter');
      if (clean !== '') patch({ [field]: s[field] + clean, ...(field === 'filter' ? { agentSel: null, centerSel: 0, tableSel: {} } : {}) });
    }
  });
  const fnRef = useRef((k: string) => processKey(k, '', {}));
  fnRef.current = (k: string) => processKey(k, '', {});
  useEffect(() => props.fnKeys?.subscribe((k) => fnRef.current(k)), [props.fnKeys]);

  // ---- mouse
  const onMouse = (e: TuiMouseEvent): void => {
    const s = ref.current;
    const target: Target = hitTest(s, e.col - 1, e.row - 1);
    if (e.kind === 'wheel-up' || e.kind === 'wheel-down') {
      const d = e.kind === 'wheel-down' ? 3 : -3;
      if (s.overlay?.kind === 'help') setOverlay({ ...s.overlay, scroll: Math.max(0, s.overlay.scroll + d) });
      else if (s.overlay?.kind === 'palette') { const n = paletteCommands(s, s.overlay.text).length; setOverlay({ ...s.overlay, idx: Math.max(0, Math.min(n - 1, s.overlay.idx + Math.sign(d))) }); }
      else if (s.overlay === null) {
        if (s.screen === 'agents' && target.kind === 'pane') { const tail = s.agentTab === 'chat' || s.agentTab === 'raw'; patch({ paneScroll: Math.max(0, Math.min(s.paneScroll, 100_000) + (tail ? -d : d)) }); }
        else if (s.screen === 'chat' && target.kind === 'chat-pane') patch({ chatScroll: Math.max(0, Math.min(s.chatScroll, 100_000) - d) });
        // On F2 the wheel moves the Tasks selection only over Tasks; Activity and the side panels don't scroll it (KEY-25).
        else if (s.screen === 'center' && !inRect(centerGeo(s).tasks, e.col - 1, e.row - 1)) return;
        else dispatch({ type: 'move', delta: Math.sign(d) });
      }
      return;
    }
    if (e.kind !== 'press' || e.button !== 'left') return;
    const now = Date.now();
    const k = JSON.stringify(target);
    const dbl = lastClick.current !== null && lastClick.current.key === k && now - lastClick.current.at < 450;
    lastClick.current = dbl ? null : { key: k, at: now };
    switch (target.kind) {
      case 'overlay-outside': setOverlay(null); return;
      case 'overlay-button': {
        const o = s.overlay;
        if (target.id === 'cancel') setOverlay(null);
        else if (o?.kind === 'confirm') void perform(o.action);
        else if (o?.kind === 'form') void submitForm(o.form);
        return;
      }
      case 'overlay-item': {
        const o = s.overlay;
        if (o?.kind === 'palette') { const b = paletteCommands(s, o.text)[target.index]; setOverlay(null); if (b) run(b.id); }
        else if (o?.kind === 'form') { const sug = o.form.suggestions[target.index]; if (sug !== undefined) setForm(formKey({ ...o.form, sugIdx: target.index, fields: o.form.fields.map((f, i) => (i === o.form.focus ? { ...f, value: '' } : f)) }, 'paste', sug, formEnv).form); }
        return;
      }
      case 'overlay-field': {
        const o = s.overlay;
        if (o?.kind !== 'form') return;
        const fld = o.form.fields[target.index];
        let f = focusTo(o.form, target.index, formEnv);
        if (fld?.kind === 'select' || fld?.kind === 'check') f = formKey(f, 'right', '', formEnv).form;
        setForm(f);
        return;
      }
      case 'agent-item': {
        const it = agentItems(s)[target.index];
        if (!it) return;
        dispatch({ type: 'selectAgent', key: it.key });
        patch({ agentFocus: 'list' });
        if (dbl || it.kind === 'project') run('agents.open');
        return;
      }
      case 'list': patch({ agentFocus: 'list' }); return;
      case 'pane': patch({ agentFocus: 'pane' }); return;
      case 'pane-tab': patch({ agentTab: target.tab, paneScroll: 0 }); return;
      case 'level': void setLevel(target.level); return;
      case 'pt-button': run(target.id); return;
      case 'center-row':
        patch({ centerSel: target.index });
        if (dbl) run('center.open');
        return;
      case 'needs': {
        const it = needsYou(s)[target.index];
        if (!it) return;
        if (it.id === 'review') { const task = centerTasks(s).find((x) => x.id === it.taskId); if (task) approveConfirm(task); }
        else if (it.id === 'integrate') { const task = centerTasks(s).find((x) => x.id === it.taskId); if (task) taskConfirm(task, 'integrate', 'integrate', false, 'Merges the task branch into ai/integration.'); }
        else if (it.id === 'conflict') { const task = centerTasks(s).find((x) => x.id === it.taskId); if (task) redoConfirm(task); }
        else if (it.id === 'fill') { const task = centerTasks(s).find(missingDetail); if (task) setForm(editTaskForm(task)); }
        else run('center.merge');
        return;
      }
      case 'chat-row': {
        const c = visibleChats(s)[target.index];
        if (c) patch({ chatSel: c.id, chatScroll: 0, chatFocus: dbl ? 'input' : 'list' });
        return;
      }
      case 'chat-pane': patch({ chatFocus: 'input' }); return;
      case 'step': run(target.id); return;
      case 'table-tab': patch(s.screen === 'conn' ? { connTab: target.tab as WsState['connTab'], filter: '' } : { setTab: target.tab as WsState['setTab'], filter: '' }); return;
      case 'table-row': patch({ tableSel: { ...s.tableSel, [tableTab(s)]: target.index } }); return;
      case 'chip': run(target.binding.id); return;
      default: return;
    }
  };
  const mouseRef = useRef(onMouse);
  mouseRef.current = onMouse;
  useEffect(() => props.mouse?.subscribe((e) => mouseRef.current(e)), [props.mouse]);

  // ---- paint
  const canvas = useMemo(() => paintWorkspace(state, Date.now()), [state]);
  return h(Box, { flexDirection: 'column', width: state.cols, height: state.rows },
    ...canvas.runs().map((runs, i) => h(Text, { key: i, wrap: 'truncate' },
      ...runs.map((r, j) => h(Text, { key: j, ...(r.fg ? { color: r.fg } : {}), ...(r.bg ? { backgroundColor: r.bg } : {}), bold: r.bold === true, inverse: r.inverse === true, underline: r.underline === true, italic: r.italic === true }, r.text)))));
}

const obj = (v: unknown): Record<string, unknown> => (v !== null && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, unknown> : {});
const str = (v: unknown): string => (typeof v === 'string' ? v : v === undefined || v === null ? '' : String(v));

/** The source ids in the current table order (manual: priorities ascending; otherwise catalogue order). */
export const orderedIds = (s: WsState): string[] => {
  const tab = tableTab(s);
  const data = s.tables[tab];
  const rows = data ? data.rows : [];
  return rows.map((r) => str(r.raw.id ?? r.key)).filter(Boolean);
};

export function renderWorkspace(props: WorkspaceProps, options?: { stdout?: NodeJS.WriteStream | undefined; stdin?: NodeJS.ReadStream | undefined }): Instance {
  return render(h(WorkspaceApp, props), {
    ...(options?.stdout ? { stdout: options.stdout } : {}),
    ...(options?.stdin ? { stdin: options.stdin } : {}),
    patchConsole: false,
    alternateScreen: true,
    incrementalRendering: true,
    exitOnCtrlC: false,
  });
}

export { LIVE, SCREENS };
import { autoConfirmLines, autoResult } from './tables.ts';
