// Chat & spec workspace (web-chat-workspace; was the Idea & Spec panel of
// ai-requirements-chat-and-spec-pipeline): a ChatGPT-style requirements
// chat — chat list, Markdown thread, composer with the provider/model
// picker — plus a Spec panel that saves a BRS and drafts / validates /
// syncs an OpenSpec change into tasks. Free-only policy refusals happen
// server-side before any provider call.
import { useCallback, useEffect, useId, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  ArrowUp, Check, ChevronDown, Circle, CircleCheck, CircleX, Copy, FileText, GitBranch, ListChecks,
  LoaderCircle, MessageSquare, PanelLeft, PanelRight, Pencil, Plus, RotateCcw, Search, Square, Trash2, X,
} from 'lucide-react';
import { BrandIcon } from './brand.ts';
import {
  createIdeationSession,
  deleteIdeationSession,
  draftIdeationOpenSpec,
  exportIdeationBrs,
  getIdeationSession,
  listIdeationSessions,
  activeChangedElsewhere,
  renameIdeationSession,
  streamIdeationMessage,
  updateIdeationRoute,
  type IdeationDetailView,
  type IdeationRouteInput,
  type IdeationSessionView,
} from './ideation.ts';
import { getDiscovery, getJsonShared, listAgents, listProviders, getRouterModels } from './api.ts';
import { chatRoutes, modelLabel, preferredChoice, readLastChoice, routerChatRoute, writeLastChoice, type ChatRoute } from './chat-routes.ts';
import { ChatMarkdown } from './chat-markdown.ts';
import {
  CHAT_SUGGESTIONS, chatTitleFrom, composerKeyAction, draftStatusMessage, routeValueForSession, slugFrom, visibleChats,
} from './chat-model.ts';
import { formatRoute } from './router.ts';
import { relativeTime } from './time.ts';

type Adapter = IdeationRouteInput['adapter'];
type CostClass = IdeationRouteInput['costClass'];
type StepState = 'idle' | 'running' | 'done' | 'error';
interface Step { state: StepState; text: string }
const IDLE: Step = { state: 'idle', text: '' };

const wide = (px: number) => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(`(min-width: ${px}px)`).matches;

function CostBadge({ cost }: { cost: string }) {
  return <span className={`chat-cost chat-cost-${cost === 'free' ? 'free' : cost === 'paid' ? 'paid' : 'unknown'}`}>{cost}</span>;
}

function StepIcon({ state }: { state: StepState }) {
  if (state === 'running') return <LoaderCircle size={16} className="chat-spin" aria-hidden="true" />;
  if (state === 'done') return <CircleCheck size={16} aria-hidden="true" />;
  if (state === 'error') return <CircleX size={16} aria-hidden="true" />;
  return <Circle size={16} aria-hidden="true" />;
}

/** Inline title editor (web-chat-manage): Enter or blur saves, Escape cancels. */
function RenameField({ initial, label, className, onSave, onCancel }: {
  initial: string; label: string; className: string; onSave: (title: string) => void; onCancel: () => void;
}) {
  const [text, setText] = useState(initial);
  const done = useRef(false);
  const finish = (save: boolean) => {
    if (done.current) return;
    done.current = true;
    const t = text.trim();
    if (save && t !== '' && t !== initial) onSave(t); else onCancel();
  };
  return (
    <input
      className={`input ${className}`} aria-label={label} value={text} maxLength={120} autoFocus
      onChange={(e) => setText(e.target.value)} onBlur={() => finish(true)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') { e.preventDefault(); finish(true); }
        else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); finish(false); }
      }}
    />
  );
}

/**
 * `sessionId` is the chat in the URL (`#/p/:project/chat/:id`); the panel
 * reports opening, creating and leaving chats through `onChatChange` so a
 * reload reopens the same chat.
 */
export function IdeationPanel({ projectId, sessionId, onChatChange }: {
  projectId?: string;
  sessionId?: string | undefined;
  onChatChange?: (id: string | null, opts?: { replace?: boolean }) => void;
}) {
  const [sessions, setSessions] = useState<IdeationSessionView[] | null>(null);
  const [active, setActive] = useState<IdeationDetailView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [failedText, setFailedText] = useState<string | null>(null);
  const [pending, setPending] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // chat-streaming: reply text so far (null until the first delta) and the Stop handle.
  const [streamText, setStreamText] = useState<string | null>(null);
  const [stopper, setStopper] = useState<AbortController | null>(null);
  const nearBottomRef = useRef(true);
  const [draft, setDraft] = useState('');
  const [query, setQuery] = useState('');
  const [railOpen, setRailOpen] = useState(() => wide(900));
  const [specOpen, setSpecOpen] = useState(() => wide(1280));
  // Shrinking the window past a breakpoint closes the panel that would cover the thread there.
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return undefined;
    const pairs: Array<[MediaQueryList, (open: boolean) => void]> = [
      [window.matchMedia('(min-width: 1280px)'), setSpecOpen],
      [window.matchMedia('(min-width: 900px)'), setRailOpen],
    ];
    const offs = pairs.map(([mq, set]) => {
      const on = (e: MediaQueryListEvent): void => { if (!e.matches) set(false); };
      mq.addEventListener('change', on);
      return () => mq.removeEventListener('change', on);
    });
    return () => offs.forEach((off) => off());
  }, []);
  // Route picker: applies to the next new chat, or switches the open chat on send.
  const [routes, setRoutes] = useState<ChatRoute[] | null>(null);
  const [route, setRoute] = useState('custom');
  const [adapter, setAdapter] = useState<Adapter>('http-openai');
  const [model, setModel] = useState('');
  const [baseUrl, setBaseUrl] = useState('http://127.0.0.1:8080/v1');
  const [command, setCommand] = useState('opencode run');
  const [costClass, setCostClass] = useState<CostClass>('free');
  const [policy, setPolicy] = useState<'free-only' | 'any'>('free-only');
  const [pickerOpen, setPickerOpen] = useState(false);



  // Spec pipeline.
  const [slug, setSlug] = useState('');
  const [overwrite, setOverwrite] = useState(false);
  const [brs, setBrs] = useState<Step>(IDLE);
  const [drafted, setDrafted] = useState<Step>(IDLE);
  const [synced, setSynced] = useState<Step>(IDLE);
  const [tasks, setTasks] = useState<Array<{ id: string; title: string }>>([]);
  // Chat management (web-chat-manage).
  const [renaming, setRenaming] = useState<{ id: string; where: 'list' | 'head' } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  // The chat last asked for (URL, list click, create): stale loads are dropped.
  const wantedRef = useRef<string | null>(null);

  const threadRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const pickerRef = useRef<HTMLDivElement | null>(null);
  const ids = useId().replace(/:/g, '');

  const pickRoute = (value: string, list: readonly ChatRoute[] = routes ?? []) => {
    setRoute(value);
    const r = list.find((x) => x.value === value);
    if (!r) return;
    setAdapter(r.adapter);
    if (r.baseUrl !== undefined) setBaseUrl(r.baseUrl);
    if (r.command !== undefined) setCommand(r.command);
    setCostClass(r.costClass);
    setModel(r.models[0] ?? '');
  };

  useEffect(() => {
    void Promise.all([listProviders(), listAgents(), getDiscovery(), getJsonShared('/v1/router/endpoint'), getJsonShared('/v1/router/sources'), getRouterModels()]).then(([p, a, d, re, rs, rm]) => {
      const routerModels = rm.ok ? rm.value.map((m) => `${m.provider}/${m.model}`) : undefined;
      const router = re.ok && rs.ok ? routerChatRoute(re.value, rs.value, routerModels) : null;
      const list = chatRoutes(p.ok ? p.value : [], a.ok ? a.value : [], d.ok ? d.value.localServers : [], router);
      setRoutes(list);
      // A chat opened from the URL keeps its own route; only a new chat takes the first one.
      // A new chat takes the person's last choice for this project when it still exists, else the first route.
      if (wantedRef.current === null && list[0]) {
        const last = preferredChoice(list, readLastChoice(projectId));
        if (!last && readLastChoice(projectId)) fallbackRef.current = list[0].value;
        pickRoute(last?.route ?? list[0].value, list);
        if (last?.model) setModel(last.model);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const picked = routes?.find((r) => r.value === route);
  const fallbackRef = useRef<string | null>(null);
  // Remember the choice per project once routes are known (never the defaults of the first render).
  useEffect(() => {
    if (routes === null || route === 'custom' || model.trim() === '') return;
    // The stand-in for a saved route that is missing right now is not a choice: keep the saved one.
    if (route === fallbackRef.current) return;
    fallbackRef.current = null;
    writeLastChoice(projectId, { route, model: model.trim() });
  }, [routes, route, model, projectId]);
  // Routes can arrive after a URL-opened chat: match its picker entry then.
  useEffect(() => {
    if (routes !== null && active !== null) setRoute(routeValueForSession(active.session, routes));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routes]);

  const loadSessions = useCallback(async () => {
    const res = await listIdeationSessions();
    if (!res.ok) { setError(res.message); return; }
    setSessions(res.value);
  }, []);
  useEffect(() => { void loadSessions(); }, [loadSessions]);
  // Chats also change in the TUI or another tab, and no event announces it: refresh while visible and idle.
  const busyRef = useRef(busy); busyRef.current = busy;
  const activeRef = useRef(active); activeRef.current = active;
  useEffect(() => {
    const timer = setInterval(() => {
      if (document.hidden || busyRef.current) return;
      void listIdeationSessions().then((res) => {
        if (!res.ok) return;
        setSessions(res.value);
        const a = activeRef.current;
        if (a === null || !activeChangedElsewhere(res.value, a)) return;
        void getIdeationSession(a.session.id).then((r) => {
          if (r.ok && !busyRef.current && activeRef.current?.session.id === a.session.id) setActive(r.value);
        });
      });
    }, 5000);
    return () => clearInterval(timer);
  }, []);

  const resetSpec = (title: string) => {
    setSlug(slugFrom(title));
    setBrs(IDLE); setDrafted(IDLE); setSynced(IDLE); setTasks([]);
  };

  const openSession = useCallback(async (id: string) => {
    wantedRef.current = id;
    setError(null); setFailedText(null);
    const res = await getIdeationSession(id);
    if (wantedRef.current !== id) return;
    if (!res.ok) { setError(res.message); return; }
    const s = res.value.session;
    setActive(res.value);
    setRoute(routeValueForSession(s, routes ?? []));
    setAdapter(s.adapter as Adapter);
    setModel(s.model);
    if (s.baseUrl !== null) setBaseUrl(s.baseUrl);
    if (s.command !== null) setCommand(s.command);
    setCostClass(s.costClass as CostClass);
    setPolicy(s.policy === 'any' ? 'any' : 'free-only');
    resetSpec(s.title);
    if (!wide(900)) setRailOpen(false);
    inputRef.current?.focus();
  }, [routes]);

  const newChat = () => {
    wantedRef.current = null;
    setActive(null); setError(null); setFailedText(null); setDraft('');
    resetSpec('');
    if (!wide(900)) setRailOpen(false);
    inputRef.current?.focus();
  };

  const selectChat = (id: string | null) => {
    if (id === null) newChat(); else void openSession(id);
    onChatChange?.(id);
  };
  // Follow the URL (reload, Back/Forward, project switch).
  useEffect(() => {
    if ((sessionId ?? null) === wantedRef.current) return;
    if (sessionId) void openSession(sessionId); else newChat();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId]);

  const rename = async (id: string, title: string) => {
    setRenaming(null);
    const res = await renameIdeationSession(id, title);
    if (!res.ok) { setError(res.message); return; }
    const next = res.value.session;
    setSessions((list) => list?.map((x) => (x.id === id ? next : x)) ?? list);
    setActive((a) => (a !== null && a.session.id === id ? { ...a, session: next } : a));
  };

  const remove = async (id: string) => {
    setConfirmDelete(null);
    const res = await deleteIdeationSession(id);
    if (!res.ok) { setError(res.message); return; }
    setSessions((list) => list?.filter((x) => x.id !== id) ?? list);
    if (wantedRef.current === id) selectChat(null);
  };

  const routeInput = (): IdeationRouteInput => ({
    adapter,
    model: model.trim(),
    ...(adapter === 'native-cli' ? { command: command.trim() } : { baseUrl: baseUrl.trim() }),
    costClass,
    policy,
  });
  const routeDiffers = active !== null && (() => {
    const s = active.session;
    return s.adapter !== adapter || s.model !== model.trim() || s.costClass !== costClass || s.policy !== policy
      || (adapter === 'native-cli' ? s.command !== command.trim() : s.baseUrl !== baseUrl.trim().replace(/\/$/, ''));
  })();

  // Keep the newest turn in view.
  useEffect(() => {
    const el = threadRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [active?.messages.length, pending, error]);

  // While a reply streams in, follow it only if the reader has not scrolled up.
  useEffect(() => {
    const el = threadRef.current;
    if (el && nearBottomRef.current) el.scrollTop = el.scrollHeight;
  }, [streamText]);

  // Autosize the composer up to its CSS max-height.
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [draft]);

  // Close the picker on Escape / outside click.
  useEffect(() => {
    if (!pickerOpen) return;
    const onDown = (e: MouseEvent) => { if (pickerRef.current && !pickerRef.current.contains(e.target as Node)) setPickerOpen(false); };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setPickerOpen(false);
      pickerRef.current?.querySelector<HTMLButtonElement>('.chat-model-pill')?.focus();
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [pickerOpen]);

  const send = async (raw: string) => {
    const text = raw.trim();
    if (text === '' || busy) return;
    if (model.trim() === '') { setError('Choose a model first (model picker below).'); setPickerOpen(true); return; }
    setError(null); setFailedText(null); setBusy(true); setPending(text); setDraft('');
    let current = active;
    if (current === null) {
      const created = await createIdeationSession({
        title: chatTitleFrom(text) || undefined,
        projectId: projectId !== undefined && projectId !== '' ? projectId : undefined,
        ...routeInput(),
      });
      if (!created.ok) { setBusy(false); setPending(null); setDraft(text); setError(created.message); return; }
      current = created.value;
      wantedRef.current = current.session.id;
      setActive(current);
      resetSpec(current.session.title);
      onChatChange?.(current.session.id, { replace: true });
      void loadSessions();
    } else if (routeDiffers) {
      const switched = await updateIdeationRoute(current.session.id, routeInput());
      if (!switched.ok) { setBusy(false); setPending(null); setDraft(text); setError(switched.message); return; }
      current = switched.value;
      setActive(current);
    }
    const ctrl = new AbortController();
    nearBottomRef.current = true;
    setStreamText(null); setStopper(ctrl);
    const res = await streamIdeationMessage(current.session.id, text, (t) => setStreamText((prev) => (prev ?? '') + t), ctrl.signal);
    setBusy(false); setPending(null); setStreamText(null); setStopper(null);
    if (!res.ok) {
      // The controller may have kept the user turn; show what it stored.
      const again = await getIdeationSession(current.session.id);
      if (again.ok) setActive(again.value);
      setError('aborted' in res ? 'Reply stopped.' : res.message); setFailedText(text);
      return;
    }
    setActive(res.value);
    void loadSessions();
  };

  const onSubmit = (e: FormEvent) => { e.preventDefault(); void send(draft); };

  const onExport = async () => {
    if (active === null) return;
    setBrs({ state: 'running', text: 'Saving…' });
    const res = await exportIdeationBrs(active.session.id, slug.trim(), overwrite);
    setBrs(res.ok ? { state: 'done', text: `Saved BRS: ${res.value.path}` } : { state: 'error', text: res.message });
  };

  const onDraft = async (sync: boolean) => {
    if (active === null) return;
    const set = sync ? setSynced : setDrafted;
    set({ state: 'running', text: sync ? 'Validating and syncing tasks…' : 'Drafting and validating…' });
    const res = await draftIdeationOpenSpec(active.session.id, slug.trim(), sync, overwrite);
    if (!res.ok) {
      set({ state: 'error', text: res.detail ? `${res.message}\n${res.detail}` : res.message });
      return;
    }
    set({ state: 'done', text: draftStatusMessage(res.value, sync) });
    if (sync) {
      setDrafted((d) => (d.state === 'done' ? d : { state: 'done', text: `Change ${res.value.change} is in place.` }));
      setTasks([...(res.value.tasks?.created ?? []), ...(res.value.tasks?.updated ?? [])]);
    }
  };

  const chats = useMemo(() => visibleChats(sessions ?? [], projectId, query), [sessions, projectId, query]);
  const session = active?.session ?? null;
  const specReady = session !== null && session.projectId !== null && slug.trim() !== '';
  const anyRunning = [brs, drafted, synced].some((s) => s.state === 'running');
  const pillModel = model.trim() === '' ? 'Choose a model' : model.trim();
  const pillRoute = route === 'custom' ? 'Custom' : (picked?.label.split(' · ')[0] ?? 'Provider');

  const steps = [
    { key: 'brs', label: 'Save requirements (BRS)', Icon: FileText, step: brs, action: () => void onExport(), button: 'Save as BRS' },
    { key: 'draft', label: 'Draft OpenSpec change', Icon: GitBranch, step: drafted, action: () => void onDraft(false), button: 'Draft OpenSpec' },
    { key: 'sync', label: 'Validate & create tasks', Icon: ListChecks, step: synced, action: () => void onDraft(true), button: 'Validate & Sync Tasks' },
  ];

  return (
    <section className="chat-ws" data-rail={railOpen ? 'open' : 'closed'} data-spec={specOpen ? 'open' : 'closed'} aria-label="Chat and spec">
      <aside className="chat-rail" id={`${ids}-rail`} aria-label="Chats" hidden={!railOpen}>
        <div className="chat-rail-head">
          <button type="button" className="btn btn-primary chat-new" onClick={() => selectChat(null)}>
            <Plus size={16} aria-hidden="true" /> New chat
          </button>
          <label className="chat-search">
            <Search size={14} aria-hidden="true" />
            <span className="sr-only">Search chats</span>
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search chats" />
          </label>
        </div>
        <div className="chat-rail-list chat-scroll">
          {sessions === null ? <p className="chat-muted">Loading chats…</p> : chats.length === 0 ? (
            <p className="chat-muted">{query.trim() === '' ? 'No chats yet. Your conversations appear here.' : 'No chat matches that search.'}</p>
          ) : (
            <ul className="chat-list">
              {chats.map((s) => {
                const name = s.title || s.id;
                if (renaming?.id === s.id && renaming.where === 'list') {
                  return (
                    <li key={s.id} className="chat-li">
                      <div className="chat-item chat-item-edit">
                        <MessageSquare size={14} aria-hidden="true" className="chat-item-icon" />
                        <RenameField initial={s.title} label="Chat name" className="chat-rename" onSave={(t) => void rename(s.id, t)} onCancel={() => setRenaming(null)} />
                      </div>
                    </li>
                  );
                }
                if (confirmDelete === s.id) {
                  return (
                    <li key={s.id} className="chat-li">
                      <div
                        className="chat-confirm" role="group" aria-label={`Delete ${name}?`}
                        onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); setConfirmDelete(null); } }}
                      >
                        <p className="chat-confirm-text">
                          Delete <strong>{name}</strong>? Its messages are removed. Saved BRS and OpenSpec files in the project are kept.
                        </p>
                        <div className="chat-confirm-actions">
                          <button type="button" className="btn btn-destructive btn-sm" autoFocus onClick={() => void remove(s.id)}>
                            <Trash2 size={14} aria-hidden="true" /> Delete
                          </button>
                          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirmDelete(null)}>Cancel</button>
                        </div>
                      </div>
                    </li>
                  );
                }
                return (
                  <li key={s.id} className="chat-li">
                    <button
                      type="button"
                      className="chat-item"
                      aria-current={session?.id === s.id ? 'true' : undefined}
                      onClick={() => selectChat(s.id)}
                    >
                      <MessageSquare size={14} aria-hidden="true" className="chat-item-icon" />
                      <span className="chat-item-body">
                        <span className="chat-item-title">{name}</span>
                        <span className="chat-item-meta">
                          <span className="chat-model-chip">{s.model}</span>
                          <span>{relativeTime(s.updatedAt)}</span>
                        </span>
                      </span>
                    </button>
                    <span className="chat-item-actions">
                      <button type="button" className="btn btn-ghost btn-sm btn-icon" aria-label={`Rename ${name}`} title="Rename" onClick={() => setRenaming({ id: s.id, where: 'list' })}>
                        <Pencil size={14} aria-hidden="true" />
                      </button>
                      <button type="button" className="btn btn-ghost btn-sm btn-icon" aria-label={`Delete ${name}`} title="Delete" onClick={() => setConfirmDelete(s.id)}>
                        <Trash2 size={14} aria-hidden="true" />
                      </button>
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </aside>

      <div className="chat-main">
        <header className="chat-head">
          <button
            type="button" className="btn btn-ghost btn-icon" aria-label={railOpen ? 'Hide chat list' : 'Show chat list'}
            aria-expanded={railOpen} aria-controls={`${ids}-rail`} onClick={() => setRailOpen((v) => !v)}
          >
            <PanelLeft size={18} aria-hidden="true" />
          </button>
          <div className="chat-head-title">
            {session !== null && renaming?.id === session.id && renaming.where === 'head' ? (
              <RenameField initial={session.title} label="Chat name" className="chat-title-input" onSave={(t) => void rename(session.id, t)} onCancel={() => setRenaming(null)} />
            ) : (
              <h1 className="chat-title">
                {session ? (
                  <button type="button" className="chat-title-btn" title="Rename chat" onClick={() => setRenaming({ id: session.id, where: 'head' })}>
                    <span className="chat-title-text">{session.title || session.id}</span>
                    <Pencil size={14} aria-hidden="true" className="chat-title-edit" />
                    <span className="sr-only">(rename)</span>
                  </button>
                ) : 'New chat'}
              </h1>
            )}
            {session ? (
              <p className="chat-subtitle">
                <span className="chat-model-chip">{session.model}</span>
                <CostBadge cost={session.costClass} />
                <span>{session.policy === 'any' ? 'paid allowed' : 'free-only'}</span>
              </p>
            ) : <p className="chat-subtitle">Talk an idea through, then turn it into a spec and tasks.</p>}
          </div>
          <button
            type="button" className="btn btn-ghost btn-icon" aria-label={specOpen ? 'Hide spec panel' : 'Show spec panel'}
            aria-expanded={specOpen} aria-controls={`${ids}-spec`} onClick={() => setSpecOpen((v) => !v)}
          >
            <PanelRight size={18} aria-hidden="true" />
          </button>
        </header>

        <div className="chat-thread chat-scroll" ref={threadRef} role="log" aria-label="Conversation" aria-busy={busy}
          onScroll={(e) => { const el = e.currentTarget; nearBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80; }}
        >
          <div className="chat-thread-inner">
            {active === null && pending === null ? (
              <div className="chat-empty">
                <span className="chat-empty-mark" aria-hidden="true"><BrandIcon size={48} /></span>
                <h2 className="chat-empty-title">What are we building?</h2>
                <p className="chat-muted">Describe an idea. The model helps you shape requirements; the Spec panel turns them into an OpenSpec change and tasks.</p>
                <div className="chat-suggestions">
                  {CHAT_SUGGESTIONS.map((s) => (
                    <button key={s} type="button" className="chat-suggestion" onClick={() => { setDraft(`${s}: `); inputRef.current?.focus(); }}>
                      {s}
                    </button>
                  ))}
                </div>
                {routes !== null && routes.length === 0 ? (
                  <p className="chat-muted">No provider or agent is connected yet: add one on <a href="#/connections/providers">Connections</a>, or pick a custom endpoint in the model picker.</p>
                ) : null}
              </div>
            ) : null}
            {(active?.messages ?? []).map((m) => (
              m.role === 'system' ? (
                <details key={m.id} className="chat-context">
                  <summary>Context given to the model</summary>
                  <ChatMarkdown source={m.content} />
                </details>
              ) : m.role === 'user' ? (
                <div key={m.id} className="chat-msg chat-msg-user">
                  <div className="chat-bubble chat-bubble-user">{m.content}</div>
                </div>
              ) : (
                <div key={m.id} className="chat-msg chat-msg-ai">
                  <span className="chat-avatar" aria-hidden="true"><BrandIcon size={22} /></span>
                  <div className="chat-msg-col">
                    <div className="chat-msg-label">
                      <span className="chat-msg-model">{session?.model ?? 'Assistant'}</span>
                      <span className="chat-msg-time">{relativeTime(m.createdAt)}</span>
                      <button
                        type="button" className="btn btn-ghost btn-sm btn-icon chat-msg-copy" aria-label="Copy reply"
                        onClick={() => void navigator.clipboard?.writeText(m.content).catch(() => undefined)}
                      >
                        <Copy size={14} aria-hidden="true" />
                      </button>
                    </div>
                    <div className="chat-bubble chat-bubble-ai"><ChatMarkdown source={m.content} /></div>
                  </div>
                </div>
              )
            ))}
            {pending !== null && active?.messages.at(-1)?.content !== pending ? (
              <div className="chat-msg chat-msg-user">
                <div className="chat-bubble chat-bubble-user">{pending}</div>
              </div>
            ) : null}
            {busy && pending !== null && streamText !== null ? (
              <div className="chat-msg chat-msg-ai">
                <span className="chat-avatar" aria-hidden="true"><BrandIcon size={22} /></span>
                <div className="chat-msg-col">
                  <div className="chat-msg-label"><span className="chat-msg-model">{session?.model ?? model}</span></div>
                  <div className="chat-bubble chat-bubble-ai chat-bubble-streaming"><ChatMarkdown source={streamText} /></div>
                </div>
              </div>
            ) : busy && pending !== null ? (
              <div className="chat-msg chat-msg-ai">
                <span className="chat-avatar" aria-hidden="true"><BrandIcon size={22} /></span>
                <div className="chat-typing" role="status">
                  <span className="chat-dot" /><span className="chat-dot" /><span className="chat-dot" />
                  <span className="sr-only">{model} is thinking</span>
                </div>
              </div>
            ) : null}
            {error ? (
              <div className="chat-error" role="alert">
                <CircleX size={16} aria-hidden="true" />
                <span className="chat-error-text">{error}</span>
                {failedText !== null ? (
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => void send(failedText)} disabled={busy}>
                    <RotateCcw size={14} aria-hidden="true" /> Retry
                  </button>
                ) : null}
                <button type="button" className="btn btn-ghost btn-sm btn-icon" aria-label="Dismiss error" onClick={() => { setError(null); setFailedText(null); }}>
                  <X size={14} aria-hidden="true" />
                </button>
              </div>
            ) : null}
          </div>
        </div>

        <form className="chat-composer" onSubmit={onSubmit}>
          <label htmlFor={`${ids}-input`} className="sr-only">Message</label>
          <textarea
            id={`${ids}-input`}
            ref={inputRef}
            className="chat-input"
            rows={1}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (composerKeyAction({ key: e.key, shiftKey: e.shiftKey, altKey: e.altKey, isComposing: e.nativeEvent.isComposing }) === 'send') {
                e.preventDefault();
                void send(draft);
              }
            }}
            placeholder={session ? 'Reply…' : 'Describe the problem, users and goals…'}
          />
          <div className="chat-composer-bar">
            <div className="chat-picker" ref={pickerRef}>
              <button
                type="button" className="chat-model-pill" aria-haspopup="dialog" aria-expanded={pickerOpen}
                aria-controls={`${ids}-picker`} onClick={() => setPickerOpen((v) => !v)}
                aria-label={`Model: ${pillRoute} · ${pillModel} (${costClass})${routeDiffers ? ', switches this chat on send' : ''}`}
              >
                <span className="chat-pill-route">{pillRoute}</span>
                <span className="chat-pill-sep" aria-hidden="true">·</span>
                <span className="chat-pill-model">{pillModel}</span>
                <CostBadge cost={costClass} />
                {routeDiffers ? <span className="chat-pill-pending" aria-hidden="true" /> : null}
                <ChevronDown size={14} aria-hidden="true" />
              </button>
              {pickerOpen ? (
                <div className="chat-picker-pop chat-scroll" id={`${ids}-picker`} role="dialog" aria-label="Choose provider and model">
                  <label className="chat-field">Provider
                    <select className="input" value={route} onChange={(e) => pickRoute(e.target.value)}>
                      {(routes ?? []).map((r) => <option key={r.value} value={r.value}>{r.label} ({r.costClass})</option>)}
                      <option value="custom">Custom endpoint…</option>
                    </select>
                  </label>
                  {(picked?.models.length ?? 0) > 1 ? (
                    <div className="chat-model-options" role="group" aria-label="Models on this provider">
                      {picked?.models.map((m) => (
                        <button key={m} type="button" className="chat-model-option" aria-pressed={model === m} onClick={() => setModel(m)}>
                          {model === m ? <Check size={14} aria-hidden="true" /> : null}{modelLabel(m)}
                        </button>
                      ))}
                    </div>
                  ) : null}
                  <label className="chat-field">Model
                    <input className="input" list={`${ids}-models`} value={model} onChange={(e) => setModel(e.target.value)} placeholder="model id" />
                    <datalist id={`${ids}-models`}>{(picked?.models ?? []).map((m) => <option key={m} value={m} label={modelLabel(m)} />)}</datalist>
                  </label>
                  {route === 'custom' ? (
                    <>
                      <label className="chat-field">Adapter
                        <select className="input" value={adapter} onChange={(e) => setAdapter(e.target.value as Adapter)}>
                          <option value="http-openai">HTTP OpenAI-compatible</option>
                          <option value="http-anthropic">HTTP Anthropic-compatible</option>
                          <option value="native-cli">Native agent CLI</option>
                        </select>
                      </label>
                      {adapter === 'native-cli' ? (
                        <label className="chat-field">Command
                          <input className="input" value={command} onChange={(e) => setCommand(e.target.value)} placeholder="opencode run" />
                        </label>
                      ) : (
                        <label className="chat-field">Base URL
                          <input className="input" value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} placeholder="http://127.0.0.1:8080/v1" />
                        </label>
                      )}
                      <label className="chat-field">Cost class
                        <select className="input" value={costClass} onChange={(e) => setCostClass(e.target.value as CostClass)}>
                          <option value="free">free</option>
                          <option value="paid">paid</option>
                          <option value="unknown">unknown</option>
                        </select>
                      </label>
                    </>
                  ) : null}
                  <label className="chat-check">
                    <input type="checkbox" checked={policy === 'any'} onChange={(e) => setPolicy(e.target.checked ? 'any' : 'free-only')} />
                    Allow paid or unknown-price routes
                  </label>
                  <p className="chat-muted chat-picker-note">
                    {policy === 'free-only' ? 'Free-only: paid or unknown-price routes are refused before any call. ' : ''}
                    <strong>Auto</strong> uses the best free model. Keys stay with the provider connection (<a href="#/connections/keys">Connections → Keys</a>).
                    {session ? ' A change applies to this chat when you send.' : ''}
                  </p>
                  <div className="chat-picker-actions">
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => { setPickerOpen(false); inputRef.current?.focus(); }}>Done</button>
                  </div>
                </div>
              ) : null}
            </div>
            <span className="chat-hint" aria-hidden="true">Enter to send · Shift+Enter for a new line</span>
            {stopper !== null ? (
              <button type="button" className="btn btn-secondary btn-icon chat-send chat-stop" aria-label="Stop reply" onClick={() => stopper.abort()}>
                <Square size={14} aria-hidden="true" fill="currentColor" />
              </button>
            ) : (
              <button type="submit" className="btn btn-primary btn-icon chat-send" disabled={busy || draft.trim() === ''} aria-label={busy ? 'Waiting for reply' : 'Send message'}>
                {busy ? <LoaderCircle size={16} className="chat-spin" aria-hidden="true" /> : <ArrowUp size={16} aria-hidden="true" />}
              </button>
            )}
          </div>
        </form>
      </div>

      <aside className="chat-spec" id={`${ids}-spec`} aria-label="Spec" hidden={!specOpen}>
        <div className="chat-spec-head">
          <h2 className="chat-spec-title">Spec</h2>
          <button type="button" className="btn btn-ghost btn-icon btn-sm" aria-label="Hide spec panel" onClick={() => setSpecOpen(false)}>
            <X size={14} aria-hidden="true" />
          </button>
        </div>
        <div className="chat-spec-body chat-scroll">
          <p className="chat-muted">Turn this conversation into requirements, an OpenSpec change and linked tasks.</p>
          {session === null ? <p className="chat-note">Start or open a chat first.</p>
            : session.projectId === null ? <p className="chat-note">This chat has no project, so it cannot be exported. Start a new chat inside a project.</p> : null}
          <label className="chat-field">Change slug (a-z, 0-9, -, _, .)
            <input className="input" value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="billing-export-idea" disabled={session === null} />
          </label>
          <label className="chat-check">
            <input type="checkbox" checked={overwrite} onChange={(e) => setOverwrite(e.target.checked)} /> Overwrite existing
          </label>
          <ol className="chat-steps">
            {steps.map(({ key, label, Icon, step, action, button }, i) => (
              <li key={key} className="chat-step" data-state={step.state}>
                <span className="chat-step-marker"><StepIcon state={step.state} /></span>
                <div className="chat-step-body">
                  <p className="chat-step-label"><Icon size={14} aria-hidden="true" /> {label}</p>
                  <button type="button" className={`btn btn-sm ${i === 2 ? 'btn-primary' : 'btn-secondary'}`} disabled={!specReady || anyRunning} onClick={action}>
                    {button}
                  </button>
                  {step.text !== '' ? <p className="chat-step-result" role={step.state === 'error' ? 'alert' : 'status'}>{step.text}</p> : null}
                </div>
              </li>
            ))}
          </ol>
          {tasks.length > 0 && session?.projectId ? (
            <div className="chat-tasks">
              <h3 className="chat-tasks-title">Linked tasks</h3>
              <ul>
                {tasks.map((t) => (
                  <li key={t.id}>
                    <a href={formatRoute({ section: 'tasks', projectId: session.projectId as string, taskId: t.id, taskTab: 'overview' })}>{t.title || t.id}</a>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          <p className="chat-muted chat-spec-foot">
            The BRS (docs/requirements/&lt;slug&gt;.md) and the drafted OpenSpec change are committed to ai/integration, so they reach your main branch when you merge. The draft must pass strict validation, and Validate &amp; Sync Tasks creates one task per line of its tasks.md.
          </p>
        </div>
      </aside>
    </section>
  );
}
