// Chat & spec workspace (web-chat-workspace; was the Idea & Spec panel of
// ai-requirements-chat-and-spec-pipeline): a ChatGPT-style requirements
// chat — chat list, Markdown thread, composer with the provider/model
// picker — plus a Spec panel that saves a BRS and drafts / validates /
// syncs an OpenSpec change into tasks. Free-only policy refusals happen
// server-side before any provider call.
import { useCallback, useEffect, useId, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  ArrowUp, Bot, Check, ChevronDown, Circle, CircleCheck, CircleX, Copy, FileText, GitBranch, ListChecks,
  LoaderCircle, MessageSquare, PanelLeft, PanelRight, Plus, RotateCcw, Search, Sparkles, X,
} from 'lucide-react';
import {
  createIdeationSession,
  draftIdeationOpenSpec,
  exportIdeationBrs,
  getIdeationSession,
  listIdeationSessions,
  sendIdeationMessage,
  updateIdeationRoute,
  type IdeationDetailView,
  type IdeationRouteInput,
  type IdeationSessionView,
} from './ideation.ts';
import { getDiscovery, listAgents, listProviders } from './api.ts';
import { chatRoutes, type ChatRoute } from './chat-routes.ts';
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

export function IdeationPanel({ projectId }: { projectId?: string }) {
  const [sessions, setSessions] = useState<IdeationSessionView[] | null>(null);
  const [active, setActive] = useState<IdeationDetailView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [failedText, setFailedText] = useState<string | null>(null);
  const [pending, setPending] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState('');
  const [query, setQuery] = useState('');
  const [railOpen, setRailOpen] = useState(() => wide(900));
  const [specOpen, setSpecOpen] = useState(() => wide(1280));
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
    void Promise.all([listProviders(), listAgents(), getDiscovery()]).then(([p, a, d]) => {
      const list = chatRoutes(p.ok ? p.value : [], a.ok ? a.value : [], d.ok ? d.value.localServers : []);
      setRoutes(list);
      if (list[0]) pickRoute(list[0].value, list);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const picked = routes?.find((r) => r.value === route);

  const loadSessions = useCallback(async () => {
    const res = await listIdeationSessions();
    if (!res.ok) { setError(res.message); return; }
    setSessions(res.value);
  }, []);
  useEffect(() => { void loadSessions(); }, [loadSessions]);

  const resetSpec = (title: string) => {
    setSlug(slugFrom(title));
    setBrs(IDLE); setDrafted(IDLE); setSynced(IDLE); setTasks([]);
  };

  const openSession = useCallback(async (id: string) => {
    setError(null); setFailedText(null);
    const res = await getIdeationSession(id);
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
    setActive(null); setError(null); setFailedText(null); setDraft('');
    resetSpec('');
    if (!wide(900)) setRailOpen(false);
    inputRef.current?.focus();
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
      setActive(current);
      resetSpec(current.session.title);
      void loadSessions();
    } else if (routeDiffers) {
      const switched = await updateIdeationRoute(current.session.id, routeInput());
      if (!switched.ok) { setBusy(false); setPending(null); setDraft(text); setError(switched.message); return; }
      current = switched.value;
      setActive(current);
    }
    const res = await sendIdeationMessage(current.session.id, text);
    setBusy(false); setPending(null);
    if (!res.ok) {
      // The controller may have kept the user turn; show what it stored.
      const again = await getIdeationSession(current.session.id);
      if (again.ok) setActive(again.value);
      setError(res.message); setFailedText(text);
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
    const res = await draftIdeationOpenSpec(active.session.id, slug.trim(), sync);
    if (!res.ok) { set({ state: 'error', text: res.message }); return; }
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
          <button type="button" className="btn btn-primary chat-new" onClick={newChat}>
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
              {chats.map((s) => (
                <li key={s.id}>
                  <button
                    type="button"
                    className="chat-item"
                    aria-current={session?.id === s.id ? 'true' : undefined}
                    onClick={() => void openSession(s.id)}
                  >
                    <MessageSquare size={14} aria-hidden="true" className="chat-item-icon" />
                    <span className="chat-item-body">
                      <span className="chat-item-title">{s.title || s.id}</span>
                      <span className="chat-item-meta">
                        <span className="chat-model-chip">{s.model}</span>
                        <span>{relativeTime(s.updatedAt)}</span>
                      </span>
                    </span>
                  </button>
                </li>
              ))}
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
            <h1 className="chat-title">{session ? (session.title || session.id) : 'New chat'}</h1>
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

        <div className="chat-thread chat-scroll" ref={threadRef} role="log" aria-label="Conversation" aria-busy={busy}>
          <div className="chat-thread-inner">
            {active === null && pending === null ? (
              <div className="chat-empty">
                <span className="chat-empty-mark" aria-hidden="true"><Sparkles size={28} /></span>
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
              m.role === 'user' ? (
                <div key={m.id} className="chat-msg chat-msg-user">
                  <div className="chat-bubble chat-bubble-user">{m.content}</div>
                </div>
              ) : (
                <div key={m.id} className="chat-msg chat-msg-ai">
                  <span className="chat-avatar" aria-hidden="true"><Bot size={16} /></span>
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
            {busy && pending !== null ? (
              <div className="chat-msg chat-msg-ai">
                <span className="chat-avatar" aria-hidden="true"><Bot size={16} /></span>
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
                          {model === m ? <Check size={14} aria-hidden="true" /> : null}{m}
                        </button>
                      ))}
                    </div>
                  ) : null}
                  <label className="chat-field">Model
                    <input className="input" list={`${ids}-models`} value={model} onChange={(e) => setModel(e.target.value)} placeholder="model id" />
                    <datalist id={`${ids}-models`}>{(picked?.models ?? []).map((m) => <option key={m} value={m} />)}</datalist>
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
                    Keys stay with the provider connection (<a href="#/connections/keys">Connections → Keys</a>).
                    {session ? ' A change applies to this chat when you send.' : ''}
                  </p>
                  <div className="chat-picker-actions">
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => { setPickerOpen(false); inputRef.current?.focus(); }}>Done</button>
                  </div>
                </div>
              ) : null}
            </div>
            <span className="chat-hint" aria-hidden="true">Enter to send · Shift+Enter for a new line</span>
            <button type="submit" className="btn btn-primary btn-icon chat-send" disabled={busy || draft.trim() === ''} aria-label={busy ? 'Waiting for reply' : 'Send message'}>
              {busy ? <LoaderCircle size={16} className="chat-spin" aria-hidden="true" /> : <ArrowUp size={16} aria-hidden="true" />}
            </button>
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
            <input type="checkbox" checked={overwrite} onChange={(e) => setOverwrite(e.target.checked)} /> Overwrite existing BRS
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
            BRS is written to docs/requirements/&lt;slug&gt;.md inside the registered project. A drafted OpenSpec change must pass strict validation; it is committed to ai/integration (it reaches your main branch when you merge), and Validate &amp; Sync Tasks creates one task per line of its tasks.md.
          </p>
        </div>
      </aside>
    </section>
  );
}
