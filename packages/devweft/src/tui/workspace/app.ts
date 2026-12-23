// The workspace Ink component (tui-lazygit-redesign; ADR-020): reducer state,
// keyboard and mouse input, polling and the SSE stream, and the async
// commands. Painting is pure (render.ts); this file only wires effects.
import React, { useCallback, useEffect, useMemo, useReducer, useRef } from 'react';
import { Box, Text, render, useApp, useInput, usePaste, useWindowSize } from 'ink';
import type { Instance } from 'ink';
import type { FormState, Overlay, Panel, PendingAction, WsSession, WsState, WsTask } from './store.ts';
import { PANELS, TABS, createWsState, cursorIndex, detailKey, isLiveSession, panelRows, reduce, progressRows, selectedRow, sessionForTask, subject } from './store.ts';
import type { WsDepth, WsTheme } from './theme.ts';
import { WS_THEMES } from './theme.ts';
import { bindingById, canRun, keyToken, paletteCommands, resolveKey, splitKeys, targetLabel, LIVE } from './keymap.ts';
import { computeLayout, hitTest, listViewRows, overlayGeometry } from './layout.ts';
import type { Target } from './layout.ts';
import { paintWorkspace } from './render.ts';
import type { WorkspaceClient } from './client.ts';
import { parseAnsiLines } from './ansi.ts';
import { confirmRepoForm, focusTo, formKey, newProjectForm, newSessionForm, newTaskForm, openRepoForm, slug, taskBody, textForm, validate, value, DEFAULT_MODEL } from './forms.ts';
import type { TuiMouseEvent } from '../mouse.ts';
import { humanEventText } from '../model.ts';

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
  taskLog?: ((taskId: string) => Promise<string[]>) | undefined;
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

export function WorkspaceApp(props: WorkspaceProps): React.ReactElement {
  const { exit } = useApp();
  const { columns, rows } = useWindowSize();
  const [state, dispatchState] = useReducer(reduce, undefined, () => props.initialState
    ? { ...props.initialState, overlay: null, toast: null, cols: columns, rows }
    : createWsState({ cols: columns, rows, theme: props.theme ?? 'dark', depth: props.depth ?? 'truecolor', ascii: props.ascii === true, scope: props.project ?? null, sel: { projects: props.project ?? '*', sessions: null, tasks: null }, clock: clockNow() }));
  const ref = useRef(state);
  ref.current = state;
  // Keep ref current between renders so the next key of a batched chunk sees this key's effect.
  const dispatch = (action: Parameters<typeof reduce>[1]): void => { ref.current = reduce(ref.current, action); dispatchState(action); };
  const client = props.client;
  const poll = props.pollMs ?? POLL;
  const lastClick = useRef<{ key: string; at: number } | null>(null);

  useEffect(() => { if (columns !== state.cols || rows !== state.rows) dispatch({ type: 'resize', cols: columns, rows }); }, [columns, rows]);

  const toast = useCallback((text: string, tone: 'ok' | 'err' | 'info' = 'info') => dispatch({ type: 'toast', text, tone, now: Date.now() }), []);

  // ---- data
  const loadProjectsAndTasks = useCallback(async () => {
    const p = await client.projects();
    if (!p.ok) { if (ref.current.projects === null) dispatch({ type: 'patch', patch: { projects: [], tasks: [] } }); toast(`projects: ${p.message}`, 'err'); return; }
    const t = await client.tasks(p.value.map((x) => x.id));
    const patch: Partial<WsState> = {};
    if (!same(p.value, ref.current.projects)) patch.projects = p.value;
    if (t.ok && !same(t.value, ref.current.tasks)) patch.tasks = t.value;
    if (Object.keys(patch).length > 0) dispatch({ type: 'patch', patch });
  }, [client]);
  const loadSessions = useCallback(async () => {
    const r = await client.sessions();
    if (r.ok) { if (!same(r.value, ref.current.sessions) || ref.current.sessionsNote !== null) dispatch({ type: 'patch', patch: { sessions: r.value, sessionsNote: null } }); }
    else if (ref.current.sessionsNote !== r.message || ref.current.sessions === null) dispatch({ type: 'patch', patch: { sessions: [], sessionsNote: r.message } });
  }, [client]);

  // Progress view: agents from the dashboard, then each row's latest line.
  const loadProgress = useCallback(async () => {
    const r = await client.agents();
    if (!r.ok) { toast(`progress: ${r.message}`, 'err'); return; }
    if (!same(r.value, ref.current.agents)) dispatch({ type: 'patch', patch: { agents: r.value } });
    const entries = await Promise.all(progressRows(ref.current).map(async (row): Promise<[string, string]> => {
      if (row.session === null) return [row.key, await client.activity(row.taskId as string)];
      const screen = await client.screen(row.session.id);
      const lines = screen.ok ? parseAnsiLines(screen.value).map((runs) => runs.map((x) => x.text).join('').trim()).filter(Boolean) : [];
      return [row.key, lines.pop() ?? ''];
    }));
    const activity = Object.fromEntries(entries);
    if (!same(activity, ref.current.activity)) dispatch({ type: 'patch', patch: { activity } });
  }, [client]);
  useEffect(() => {
    if (!state.progress) return undefined;
    void loadProgress();
    // The tick also repaints the elapsed column.
    const t = setInterval(() => { void loadProgress(); dispatch({ type: 'patch', patch: {} }); }, poll.detail);
    t.unref?.();
    return () => clearInterval(t);
  }, [state.progress, state.scope, loadProgress]);

  useEffect(() => {
    void loadProjectsAndTasks();
    void loadSessions();
    void client.clis().then((r) => dispatch({ type: 'patch', patch: { clis: r.ok ? r.value : [] } }));
    const t1 = setInterval(() => void loadProjectsAndTasks(), poll.tasks);
    const t2 = setInterval(() => void loadSessions(), poll.sessions);
    const t3 = setInterval(() => { const c = clockNow(); if (c !== ref.current.clock) dispatch({ type: 'patch', patch: { clock: c } }); }, 10_000);
    for (const t of [t1, t2, t3]) t.unref?.();
    return () => { clearInterval(t1); clearInterval(t2); clearInterval(t3); };
  }, [client]);

  // SSE: event lines for Logs plus a coalesced task refresh.
  useEffect(() => {
    if (!props.events) { dispatch({ type: 'patch', patch: { connection: 'connected' } }); return undefined; }
    let pending: NodeJS.Timeout | null = null;
    let buf: WsState['events'] = [];
    let flush: NodeJS.Timeout | null = null;
    const stop = props.events.follow({
      onStatus: (connection) => dispatch({ type: 'patch', patch: { connection } }),
      onEvent: (e) => {
        const payload = (e.payload !== null && typeof e.payload === 'object') ? e.payload as Record<string, unknown> : {};
        const projectId = typeof payload.projectId === 'string' ? payload.projectId : typeof e.projectId === 'string' ? e.projectId : null;
        buf.push({ id: typeof e.id === 'number' ? e.id : 0, projectId, taskId: typeof e.taskId === 'string' ? e.taskId : null, text: humanEventText(e), at: typeof e.createdAt === 'number' ? e.createdAt : Date.now() });
        if (flush === null) flush = setTimeout(() => { flush = null; const b = buf; buf = []; dispatch({ type: 'events', events: b }); }, 100);
        if (pending === null) pending = setTimeout(() => { pending = null; void loadProjectsAndTasks().then(() => (ref.current.progress ? loadProgress() : undefined)); }, 400);
      },
    });
    return () => { stop(); if (pending) clearTimeout(pending); if (flush) clearTimeout(flush); };
  }, [props.events]);

  // Detail: fetch what the visible tab needs, re-poll while it stays visible.
  const dKey = detailKey(state);
  const sub = subject(state);
  const termSession = sub.kind === 'session' ? sub.session : sub.kind === 'task' ? sessionForTask(state, sub.task.id) : null;
  useEffect(() => {
    let alive = true;
    const s0 = ref.current;
    const sb = subject(s0);
    const key = detailKey(s0);
    const load = async (first: boolean): Promise<void> => {
      if (s0.tab === 'terminal' && termSession !== null && s0.sessionsNote === null) {
        const k = `terminal|session:${termSession.id}`;
        if (first && !ref.current.detail[k]) dispatch({ type: 'detail', key: k, data: { status: 'loading' } });
        const r = await client.screen(termSession.id);
        if (!alive) return;
        const data = r.ok ? { status: 'ready' as const, text: r.value } : { status: 'error' as const, message: r.message };
        if (!same(data, ref.current.detail[k])) dispatch({ type: 'detail', key: k, data });
        return;
      }
      if (sb.kind !== 'task') return;
      const id = sb.task.id;
      if (first && !ref.current.detail[key]) dispatch({ type: 'detail', key, data: { status: 'loading' } });
      let data;
      if (s0.tab === 'chat') {
        const r = await client.chat(id);
        data = r.ok ? { status: 'ready' as const, lines: r.value.lines, ...(r.value.note ? { note: r.value.note } : {}) } : { status: 'error' as const, message: r.message };
      } else if (s0.tab === 'diff') {
        const r = await client.diff(id);
        data = r.ok ? { status: 'ready' as const, files: r.value } : { status: 'error' as const, message: r.message };
      } else if (s0.tab === 'logs') {
        const lines = props.taskLog ? await props.taskLog(id).catch(() => []) : [];
        data = { status: 'ready' as const, text: lines.join('\n'), ...(lines.length === 0 ? { message: 'no worker output recorded' } : {}) };
      } else return;
      if (alive && !same(data, ref.current.detail[key])) dispatch({ type: 'detail', key, data });
    };
    const t = setTimeout(() => void load(true), 60);
    const every = state.tab === 'terminal' ? poll.screen : poll.detail;
    const iv = state.tab === 'info' ? null : setInterval(() => void load(false), every);
    iv?.unref?.();
    return () => { alive = false; clearTimeout(t); if (iv) clearInterval(iv); };
  }, [dKey, termSession?.id, state.sessionsNote]);

  // The previewed pane takes the preview's size, so no line or prompt is cut off (revive and CLI-started sessions are 120x32).
  const paneW = computeLayout(state).detail?.w;
  const paneH = computeLayout(state).detail?.h;
  useEffect(() => {
    if (state.tab !== 'terminal' || !termSession || !isLiveSession(termSession.status) || paneW === undefined || paneH === undefined) return;
    void client.resize(termSession.id, Math.max(40, paneW - 4), Math.max(10, paneH - 3));
  }, [state.tab, termSession?.id, termSession?.status, paneW, paneH]);

  // Toasts time out (TUI-36).
  useEffect(() => {
    if (state.toast === null) return undefined;
    const t = setTimeout(() => dispatch({ type: 'patch', patch: { toast: null } }), Math.max(0, state.toast.until - Date.now()));
    return () => clearTimeout(t);
  }, [state.toast]);

  // ---- actions
  const setOverlay = (overlay: Overlay | null): void => dispatch({ type: 'overlay', overlay });
  const setForm = (form: FormState): void => setOverlay({ kind: 'form', form });
  const confirm = (title: string, lines: string[], action: PendingAction, danger = false): void => setOverlay({ kind: 'confirm', title, lines, action, danger });
  const taskSel = (): WsTask | null => { const x = subject(ref.current); return x.kind === 'task' ? x.task : null; };
  const sessSel = (): WsSession | null => { const x = subject(ref.current); return x.kind === 'session' ? x.session : null; };

  const perform = async (a: PendingAction): Promise<void> => {
    setOverlay(null);
    if (a.cmd === 'task') {
      const body: Record<string, unknown> = { command: a.args.command };
      if (a.args.command === 'review') body.verdict = 'pass';
      const r = await client.command(a.args.taskId as string, body);
      toast(r.ok ? `${a.args.verb} ${a.args.taskId}` : `${a.args.taskId}: ${r.message}`, r.ok ? 'ok' : 'err');
      void loadProjectsAndTasks();
    } else if (a.cmd === 'merge') {
      const r = await client.mergeIntegration(a.args.projectId as string);
      toast(r.ok ? (r.value.status === 'up-to-date' ? 'already merged' : `merged into ${a.args.target}; approved ${r.value.approved.length} task(s)`) : r.message, r.ok ? 'ok' : 'err');
      void loadProjectsAndTasks();
    } else if (a.cmd === 'session-kill') {
      const r = await client.sessionVerb(a.args.id as string, 'kill');
      toast(r.ok ? `killed ${a.args.name}` : r.message, r.ok ? 'ok' : 'err');
      void loadSessions();
    }
  };

  const taskConfirm = (verb: string, command: string, danger = false, extra?: string): void => {
    const t = taskSel();
    if (!t) return;
    confirm(`${verb[0]!.toUpperCase()}${verb.slice(1)} task?`, [targetLabel(ref.current), `status ${t.status} · project ${t.projectId}`, ...(extra ? [extra] : [])], { cmd: 'task', args: { taskId: t.id, command, verb: `${verb}:` } }, danger);
  };

  const attach = (x: WsSession): void => {
    if (!props.onAttach) { toast('attach needs an interactive terminal', 'err'); return; }
    props.onAttach(x, ref.current);
  };

  const run = (id: string): void => {
    const s = ref.current;
    const b = bindingById(id);
    const why = canRun(s, b);
    if (why !== null) { toast(why, 'err'); return; }
    switch (id) {
      case 'quit': exit(); return;
      case 'help': setOverlay({ kind: 'help', scroll: 0 }); return;
      case 'palette': setOverlay({ kind: 'palette', text: '', idx: 0 }); return;
      case 'theme': dispatch({ type: 'patch', patch: { theme: WS_THEMES[(WS_THEMES.indexOf(s.theme) + 1) % WS_THEMES.length] as WsTheme } }); return;
      case 'zoom': dispatch({ type: 'patch', patch: { zoom: !s.zoom, focus: s.zoom ? s.lastList : 'detail' } }); return;
      case 'refresh': void loadProjectsAndTasks(); void loadSessions(); toast('refreshing…'); return;
      case 'filter': dispatch({ type: 'patch', patch: { filtering: s.focus as Panel } }); return;
      case 'view.progress': dispatch({ type: 'patch', patch: { progress: !s.progress, progressSel: 0, filtering: null } }); return;
      case 'progress.newTask': setForm(newTaskForm(s)); return;
      case 'progress.open': {
        const row = progressRows(s)[s.progressSel];
        if (!row) return;
        if (row.session !== null) { attach(row.session); return; }
        dispatch({ type: 'patch', patch: { progress: false, focus: 'detail', lastList: 'tasks', tab: 'chat', detailScroll: 0, diffFile: 0, sel: { ...s.sel, tasks: row.taskId }, filter: { ...s.filter, tasks: '' } } });
        return;
      }
      case 'focus.projects': case 'focus.sessions': case 'focus.tasks':
        if (s.progress) dispatch({ type: 'patch', patch: { progress: false } });
        dispatch({ type: 'focus', focus: id.slice(6) as Panel }); return;
      case 'focus.detail': dispatch({ type: 'focus', focus: 'detail' }); return;
      case 'focus.next': case 'focus.prev': {
        if (s.progress) return;
        const order = [...PANELS, 'detail'] as const;
        const i = order.indexOf(s.focus);
        dispatch({ type: 'focus', focus: order[(i + (id === 'focus.next' ? 1 : order.length - 1)) % order.length]! });
        return;
      }
      case 'tab.next': case 'tab.prev': {
        const i = TABS.indexOf(s.tab);
        dispatch({ type: 'tab', tab: TABS[(i + (id === 'tab.next' ? 1 : TABS.length - 1)) % TABS.length]! });
        return;
      }
      case 'move.down': dispatch({ type: 'move', delta: tailTab(s) ? -1 : 1 }); return;
      case 'move.up': dispatch({ type: 'move', delta: tailTab(s) ? 1 : -1 }); return;
      case 'move.top': dispatch({ type: 'move', delta: tailTab(s) ? 'bottom' : 'top' }); return;
      case 'move.bottom': dispatch({ type: 'move', delta: tailTab(s) ? 'top' : 'bottom' }); return;
      case 'page.down': case 'page.up': {
        const page = s.focus === 'detail' ? Math.max(1, s.rows - 6) : listViewRows(s, s.focus);
        const down = id === 'page.down';
        dispatch({ type: 'move', delta: (down !== tailTab(s) ? 1 : -1) * page });
        return;
      }
      case 'back':
        if (s.progress) { dispatch({ type: 'patch', patch: { progress: false } }); return; }
        if (s.focus !== 'detail' && s.filter[s.focus] !== '') { dispatch({ type: 'patch', patch: { filter: { ...s.filter, [s.focus]: '' } } }); return; }
        if (s.zoom) { dispatch({ type: 'patch', patch: { zoom: false } }); return; }
        if (s.focus === 'detail') dispatch({ type: 'focus', focus: s.lastList });
        return;
      // projects
      case 'project.select': {
        const row = selectedRow(s, 'projects');
        if (row?.panel !== 'projects') return;
        dispatch({ type: 'scope', projectId: row.project?.id ?? null });
        toast(row.project ? `showing ${row.project.id} only` : 'showing all projects', 'ok');
        return;
      }
      case 'project.new': setForm(newProjectForm(props.home)); return;
      case 'project.open': setForm(openRepoForm()); return;
      // sessions
      case 'session.attach': { const x = sessSel(); if (x) attach(x); return; }
      case 'session.new': setForm(newSessionForm(s)); return;
      case 'session.send': { const x = sessSel(); if (x) setForm(textForm('send', `Send to ${x.name}`, 'Line', 'Send', { sessionId: x.id }, 'Enter is pressed after the text')); return; }
      case 'task.merge': {
        const t = taskSel();
        if (!t) return;
        const target = ref.current.projects?.find((p) => p.id === t.projectId)?.branch ?? 'main';
        confirm(`Merge into ${target}?`, [`ai/integration → ${target} in project ${t.projectId}`, 'Uncommitted changes or conflicts stop it with nothing changed.'], { cmd: 'merge', args: { projectId: t.projectId, target } });
        return;
      }
      case 'session.kill': { const x = sessSel(); if (x) confirm('Kill session?', [`${x.name} (${x.id})`, `${x.agentId} in ${x.worktree ?? x.cwd}`], { cmd: 'session-kill', args: { id: x.id, name: x.name } }, true); return; }
      case 'session.revive': {
        const x = sessSel();
        if (!x) return;
        void client.sessionVerb(x.id, 'revive').then((r) => { toast(r.ok ? `revived ${x.name}` : r.message, r.ok ? 'ok' : 'err'); void loadSessions(); });
        return;
      }
      // tasks
      case 'task.open': dispatch({ type: 'patch', patch: { focus: 'detail', tab: s.tab === 'terminal' && !sessionForTask(s, taskSel()?.id ?? '') ? 'chat' : s.tab } }); return;
      case 'task.diff': dispatch({ type: 'patch', patch: { focus: 'detail', tab: 'diff', detailScroll: 0 } }); return;
      case 'task.new': setForm(newTaskForm(s)); return;
      case 'task.start': { const t = taskSel(); if (t) taskConfirm('start', t.status === 'draft' ? 'mark-ready' : 'resume', false, t.status === 'draft' ? 'The scheduler picks it up on its next tick.' : undefined); return; }
      case 'task.approve': taskConfirm('approve', 'review'); return;
      case 'task.integrate': taskConfirm('integrate', 'integrate', false, 'Merges the task branch into ai/integration.'); return;
      case 'task.cancel': taskConfirm('cancel', 'cancel', true); return;
      case 'task.retry': taskConfirm('retry', 'retry'); return;
      case 'task.hold': taskConfirm('hold', 'hold'); return;
      case 'task.release': taskConfirm('release hold on', 'release-hold'); return;
      case 'task.delete': taskConfirm('delete', 'delete', true, 'This cannot be undone.'); return;
      case 'task.changes': { const t = taskSel(); if (t) setForm(textForm('request-changes', `Request changes — ${t.id}`, 'Comment for the agent', 'Send back', { taskId: t.id })); return; }
      case 'task.steer': { const t = taskSel(); if (t) setForm(textForm('steer', `Message — ${t.id}`, 'Note', 'Save note', { taskId: t.id }, 'the agent reads it on its next controller call')); return; }
      case 'workspace.learn': { if (props.onLearn) props.onLearn(ref.current); return; }
      // diff
      case 'diff.nextFile': case 'diff.prevFile': {
        const files = s.detail[detailKey(s, 'diff')]?.files ?? [];
        if (files.length === 0) return;
        const d = id === 'diff.nextFile' ? 1 : -1;
        dispatch({ type: 'patch', patch: { diffFile: (s.diffFile + d + files.length) % files.length, detailScroll: 0 } });
        return;
      }
      case 'diff.nextHunk': case 'diff.prevHunk': {
        const f = (s.detail[detailKey(s, 'diff')]?.files ?? [])[s.diffFile];
        if (!f) return;
        const starts = f.hunkStarts;
        const next = id === 'diff.nextHunk' ? starts.find((x) => x > s.detailScroll) : [...starts].reverse().find((x) => x < s.detailScroll);
        if (next !== undefined) dispatch({ type: 'patch', patch: { detailScroll: next } });
        return;
      }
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
    switch (f.id) {
      case 'new-project': {
        const name = value(f, 'name');
        const folder = resolveP(value(f, 'folder') || `${props.home}/Projects/${name}`);
        const r = await client.createProject({ id: name, repositoryPath: folder, targetBranch: value(f, 'branch') || 'main', create: true });
        if (!r.ok) { fail(r.message); return; }
        setOverlay(null);
        await loadProjectsAndTasks();
        dispatch({ type: 'scope', projectId: name });
        toast(`created project ${name} in ${folder}`, 'ok');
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
        const r = await client.createProject({ id, repositoryPath: f.context.path as string, targetBranch: value(f, 'branch') });
        if (!r.ok) { fail(r.message); return; }
        setOverlay(null);
        await loadProjectsAndTasks();
        dispatch({ type: 'scope', projectId: id });
        toast(`registered ${id} (${f.context.path})`, 'ok');
        return;
      }
      case 'new-task': {
        const body = taskBody(f, Date.now().toString(36).slice(-4));
        const { id, projectId, title } = body;
        const r = await client.createTask(body);
        if (!r.ok) { fail(r.message); return; }
        setOverlay(null);
        dispatch({ type: 'upsertTask', task: r.value ?? { id, projectId, status: 'draft', title, attempt: 0, createdAt: Date.now(), updatedAt: Date.now() } });
        if (value(f, 'start') === 'true') {
          const m = await client.command(id, { command: 'mark-ready' });
          toast(m.ok ? `created ${id} and marked it ready` : `created ${id} (draft); start failed: ${m.message}`, m.ok ? 'ok' : 'err');
        } else toast(`created ${id} as a draft — s starts it`, 'ok');
        void loadProjectsAndTasks();
        return;
      }
      case 'new-session': {
        const L = computeLayout(ref.current).detail;
        const model = value(f, 'model');
        const r = await client.createSession({
          projectId: value(f, 'project'), agentId: value(f, 'agent'),
          ...(model && model !== DEFAULT_MODEL ? { model } : {}),
          ...(value(f, 'prompt') ? { prompt: value(f, 'prompt') } : {}),
          ...(value(f, 'worktree') ? { worktree: slug(value(f, 'worktree')) } : {}),
          ...(L ? { cols: Math.max(40, L.w - 4), rows: Math.max(10, L.h - 3) } : {}),
        });
        if (!r.ok) { fail(r.message); return; }
        setOverlay(null);
        await loadSessions();
        if (r.value) {
          const idx = panelRows(ref.current, 'sessions').findIndex((x) => x.key === r.value!.id);
          if (idx >= 0) dispatch({ type: 'select', panel: 'sessions', index: idx });
        }
        dispatch({ type: 'tab', tab: 'terminal' });
        toast(`started ${r.value?.name ?? 'session'} — Enter attaches`, 'ok');
        return;
      }
      case 'send': {
        const r = await client.sendLine(f.context.sessionId as string, value(f, 'text'));
        if (!r.ok) { fail(r.message); return; }
        setOverlay(null);
        toast('sent', 'ok');
        return;
      }
      case 'request-changes': {
        const r = await client.command(f.context.taskId as string, { command: 'request-changes', note: value(f, 'text') });
        if (!r.ok) { fail(r.message); return; }
        setOverlay(null);
        toast(`sent ${f.context.taskId} back with your comment`, 'ok');
        void loadProjectsAndTasks();
        return;
      }
      case 'steer': {
        const r = await client.note(f.context.taskId as string, value(f, 'text'));
        if (!r.ok) { fail(r.message); return; }
        setOverlay(null);
        toast('note saved — the agent reads it on its next controller call', 'ok');
        return;
      }
    }
  };

  const formEnv = { complete: props.completePath, clis: state.clis ?? [] };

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
      else if (token === 'enter') { const b = cmds[o.idx]; setOverlay(null); if (b) runAnywhere(b.id); }
      else if (token === 'down' || token === 'ctrl-n' || token === 'tab') setOverlay({ ...o, idx: Math.min(cmds.length - 1, o.idx + 1) });
      else if (token === 'up' || token === 'ctrl-p' || token === 'shift-tab') setOverlay({ ...o, idx: Math.max(0, o.idx - 1) });
      else if (token === 'backspace') setOverlay({ ...o, text: [...o.text].slice(0, -1).join(''), idx: 0 });
      else if (input.length > 0 && !key.ctrl && !/[\u0000-\u001f]/.test(input)) setOverlay({ ...o, text: o.text + input, idx: 0 });
      return;
    }
    if (o?.kind === 'help') {
      const geo = overlayGeometry(s);
      if (token === 'esc' || input === 'q' || input === '?') setOverlay(null);
      else if (token === 'down' || input === 'j') setOverlay({ ...o, scroll: o.scroll + 1 });
      else if (token === 'up' || input === 'k') setOverlay({ ...o, scroll: Math.max(0, o.scroll - 1) });
      else if (token === 'pagedown' || input === ' ') setOverlay({ ...o, scroll: o.scroll + (geo?.bodyH ?? 10) });
      else if (token === 'pageup') setOverlay({ ...o, scroll: Math.max(0, o.scroll - (geo?.bodyH ?? 10)) });
      return;
    }
    if (o?.kind === 'confirm') {
      if (input === 'y' || input === 'Y' || token === 'enter') void perform(o.action);
      else if (input === 'n' || input === 'N' || token === 'esc' || input === 'q') setOverlay(null);
      return;
    }
    if (s.filtering !== null) {
      const p = s.filtering;
      if (token === 'enter') dispatch({ type: 'patch', patch: { filtering: null } });
      else if (token === 'esc') dispatch({ type: 'patch', patch: { filtering: null, filter: { ...s.filter, [p]: '' } } });
      else if (token === 'backspace') dispatch({ type: 'patch', patch: { filter: { ...s.filter, [p]: [...s.filter[p]].slice(0, -1).join('') } } });
      else if (token === 'down' || token === 'up') dispatch({ type: 'move', delta: token === 'down' ? 1 : -1 });
      else if (input.length > 0 && !key.ctrl && !/[\u0000-\u001f]/.test(input)) dispatch({ type: 'patch', patch: { filter: { ...s.filter, [p]: s.filter[p] + input }, sel: { ...s.sel, [p]: null }, scroll: { ...s.scroll, [p]: 0 } } });
      return;
    }
    const b = resolveKey(s, token);
    if (b) run(b.id);
  };

  /** Ink hands useInput one stdin chunk, which can hold several keys ("jj", Tab Tab); run them one at a time. */
  const onKey = (input: string, key: Parameters<typeof keyToken>[1]): void => {
    for (const [i, k] of splitKeys(input, key, ref.current.overlay?.kind === 'form')) processKey(keyToken(i, k), i, k);
  };

  /** Palette commands may come from another panel: focus it first so the command acts there. */
  const runAnywhere = (id: string): void => {
    const b = bindingById(id);
    if (b.scope === 'projects' || b.scope === 'sessions' || b.scope === 'tasks') {
      if (ref.current.focus !== b.scope && b.anywhere) { dispatch({ type: 'focus', focus: b.scope }); ref.current = { ...ref.current, focus: b.scope, lastList: b.scope }; }
    }
    run(id);
  };

  useInput((input, key) => onKey(input, key));
  usePaste((text) => {
    const o = ref.current.overlay;
    if (o?.kind === 'form') setForm(formKey(o.form, 'paste', text, formEnv).form);
  });

  // ---- mouse
  const onMouse = (e: TuiMouseEvent): void => {
    const s = ref.current;
    const target: Target = hitTest(s, e.col - 1, e.row - 1);
    if (e.kind === 'wheel-up' || e.kind === 'wheel-down') {
      const d = e.kind === 'wheel-down' ? 3 : -3;
      if (s.overlay?.kind === 'help') setOverlay({ ...s.overlay, scroll: Math.max(0, s.overlay.scroll + d) });
      else if (s.overlay?.kind === 'palette') { const n = paletteCommands(s, s.overlay.text).length; setOverlay({ ...s.overlay, idx: Math.max(0, Math.min(n - 1, s.overlay.idx + Math.sign(d))) }); }
      else if (s.progress) dispatch({ type: 'move', delta: Math.sign(d) });
      else if (target.kind === 'row' || target.kind === 'panel') dispatch({ type: 'select', panel: target.panel, index: cursorIndex(s, target.panel) + d, focus: false });
      else if (target.kind === 'detail' || target.kind === 'diff-file' || target.kind === 'tab') {
        if (target.kind === 'diff-file') { run(d > 0 ? 'diff.nextFile' : 'diff.prevFile'); return; }
        const delta = tailTab(s) ? -d : d;
        dispatch({ type: 'patch', patch: { detailScroll: Math.max(0, s.detailScroll + delta) } });
      }
      return;
    }
    if (e.kind !== 'press' || e.button !== 'left') return;
    const now = Date.now();
    const key = JSON.stringify(target);
    const dbl = lastClick.current !== null && lastClick.current.key === key && now - lastClick.current.at < 450;
    lastClick.current = dbl ? null : { key, at: now };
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
        if (o?.kind === 'palette') { const b = paletteCommands(s, o.text)[target.index]; setOverlay(null); if (b) runAnywhere(b.id); }
        else if (o?.kind === 'form') { const sug = o.form.suggestions[target.index]; if (sug !== undefined) setForm(formKey({ ...o.form, sugIdx: target.index, fields: o.form.fields.map((f, i) => (i === o.form.focus ? { ...f, value: '' } : f)) }, 'paste', sug, formEnv).form); }
        return;
      }
      case 'overlay-field': {
        const o = s.overlay;
        if (o?.kind !== 'form') return;
        const fld = o.form.fields[target.index];
        let f = focusTo(o.form, target.index, formEnv);
        if (fld?.kind === 'select' || fld?.kind === 'check') f = formKey(f, 'right', '', formEnv).form; // a click cycles/toggles
        setForm(f);
        return;
      }
      case 'progress-row':
        dispatch({ type: 'patch', patch: { progressSel: target.index } });
        if (dbl) run('progress.open');
        return;
      case 'row':
        dispatch({ type: 'select', panel: target.panel, index: target.index });
        if (dbl) {
          const open = target.panel === 'projects' ? 'project.select' : target.panel === 'sessions' ? 'session.attach' : 'task.open';
          ref.current = { ...ref.current, focus: target.panel, lastList: target.panel, sel: { ...ref.current.sel, [target.panel]: panelRows(ref.current, target.panel)[target.index]?.key ?? null } };
          run(open);
        }
        return;
      case 'panel': dispatch({ type: 'focus', focus: target.panel }); return;
      case 'tab': dispatch({ type: 'tab', tab: target.tab }); return;
      case 'detail': dispatch({ type: 'focus', focus: 'detail' }); return;
      case 'diff-file': {
        const files = s.detail[detailKey(s, 'diff')]?.files ?? [];
        if (target.index < files.length) dispatch({ type: 'patch', patch: { focus: 'detail', diffFile: target.index, detailScroll: 0 } });
        return;
      }
      case 'chip': runAnywhere(target.binding.id); return;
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

/** Chat and Logs follow the newest line: their scroll counts up from the bottom. */
const tailTab = (s: WsState): boolean => s.focus === 'detail' && (s.tab === 'chat' || s.tab === 'logs');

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

export { LIVE };
