// Idea & Spec panel (ai-requirements-chat-and-spec-pipeline): chat with any
// eligible provider (free or paid, policy-gated) to refine an idea, then save
// a BRS document and draft / validate / sync an OpenSpec change with tasks.
import { useCallback, useEffect, useState } from 'react';
import {
  createIdeationSession,
  draftIdeationOpenSpec,
  exportIdeationBrs,
  getIdeationSession,
  listIdeationSessions,
  sendIdeationMessage,
  type IdeationDetailView,
  type IdeationSessionView,
} from './ideation.ts';
import { getDiscovery, listAgents, listProviders } from './api.ts';
import { chatRoutes, type ChatRoute } from './chat-routes.ts';

export function IdeationPanel({ projectId }: { projectId?: string }) {
  const [sessions, setSessions] = useState<IdeationSessionView[] | null>(null);
  const [active, setActive] = useState<IdeationDetailView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState('');
  const [slug, setSlug] = useState('');
  const [overwrite, setOverwrite] = useState(false);
  const [title, setTitle] = useState('');
  const [adapter, setAdapter] = useState<'http-openai' | 'http-anthropic' | 'native-cli'>('http-openai');
  const [model, setModel] = useState('');
  const [baseUrl, setBaseUrl] = useState('http://127.0.0.1:8080/v1');
  const [command, setCommand] = useState('opencode run');
  const [costClass, setCostClass] = useState<'free' | 'paid' | 'unknown'>('free');
  const [policy, setPolicy] = useState<'free-only' | 'any'>('free-only');
  const [routes, setRoutes] = useState<ChatRoute[] | null>(null);
  const [route, setRoute] = useState('custom');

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

  const openSession = useCallback(async (id: string) => {
    setError(null);
    setStatus(null);
    const res = await getIdeationSession(id);
    if (!res.ok) { setError(res.message); return; }
    setActive(res.value);
  }, []);

  const onCreate = async () => {
    setError(null);
    setStatus(null);
    if (model.trim() === '') { setError('Model is required.'); return; }
    setBusy(true);
    const res = await createIdeationSession({
      title: title.trim() === '' ? undefined : title.trim(),
      projectId: projectId !== undefined && projectId !== '' ? projectId : undefined,
      adapter,
      model: model.trim(),
      ...(adapter === 'native-cli' ? { command: command.trim() } : { baseUrl: baseUrl.trim() }),
      costClass,
      policy,
    });
    setBusy(false);
    if (!res.ok) { setError(res.message); return; }
    setActive(res.value);
    setTitle('');
    setStatus(`Started session ${res.value.session.id}.`);
    await loadSessions();
  };

  const onSend = async () => {
    if (active === null || draft.trim() === '') return;
    setError(null);
    setStatus(null);
    setBusy(true);
    const text = draft.trim();
    const res = await sendIdeationMessage(active.session.id, text);
    setBusy(false);
    if (!res.ok) { setError(res.message); return; }
    setActive(res.value);
    setDraft('');
  };

  const onExport = async () => {
    if (active === null) return;
    setError(null);
    setStatus(null);
    setBusy(true);
    const res = await exportIdeationBrs(active.session.id, slug.trim(), overwrite);
    setBusy(false);
    if (!res.ok) { setError(res.message); return; }
    setStatus(`Saved BRS: ${res.value.path}`);
  };

  const onDraft = async (sync: boolean) => {
    if (active === null) return;
    setError(null);
    setStatus(null);
    setBusy(true);
    const res = await draftIdeationOpenSpec(active.session.id, slug.trim(), sync);
    setBusy(false);
    if (!res.ok) { setError(res.message); return; }
    const syncObj = res.value.sync !== null && typeof res.value.sync === 'object' ? (res.value.sync as { status?: unknown }) : null;
    const syncStatus = typeof syncObj?.status === 'string' ? syncObj.status : '';
    const created = res.value.tasks?.created?.length ?? 0;
    const updated = res.value.tasks?.updated?.length ?? 0;
    const createdNote = created > 0 ? `Created ${created} linked controller task${created === 1 ? '' : 's'}` : '';
    const updatedNote = updated > 0 ? `${created > 0 ? ' and updated' : 'Updated'} ${updated} linked controller task${updated === 1 ? '' : 's'}` : '';
    const taskNote = createdNote !== '' || updatedNote !== '' ? ` ${createdNote}${updatedNote}.` : '';
    const syncLabel = syncStatus === '' ? 'done' : syncStatus === 'linked' ? 'linked (checkboxes already matched)' : syncStatus;
    setStatus(
      sync
        ? `Validated ${res.value.change}.${taskNote} Task sync: ${syncLabel}.${syncStatus === 'committed' ? ' Checkboxes now match task status.' : ''}`
        : `Drafted and validated ${res.value.change}. Use "Validate & Sync Tasks" to create linked tasks and sync their checkboxes.`,
    );
  };

  return (
    <section className="panel" aria-label="Idea and Spec">
      <h2 style={{ marginTop: 0 }}>Idea &amp; Spec</h2>
      <p className="note">
        Discuss an idea with any AI provider (free or paid). Save the agreed requirements as a BRS document,
        then draft, validate and sync an OpenSpec change with tasks. Free-only policy refuses paid or unknown-price routes before any call.
      </p>
      {error ? <p role="alert" className="review-refusal">{error}</p> : null}
      {status ? <p role="status" className="ok">{status}</p> : null}

      <fieldset className="panel" style={{ padding: 'var(--space-3)', marginBottom: 'var(--space-3)' }}>
        <legend>New chat session</legend>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 'var(--space-2)' }}>
          <label>Title
            <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Billing export idea" />
          </label>
          <label>Provider
            <select className="input" value={route} onChange={(e) => pickRoute(e.target.value)}>
              {(routes ?? []).map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
              <option value="custom">Custom endpoint…</option>
            </select>
          </label>
          <label>Model
            <input className="input" list="chat-models" value={model} onChange={(e) => setModel(e.target.value)} placeholder="model id" />
            <datalist id="chat-models">{(picked?.models ?? []).map((m) => <option key={m} value={m} />)}</datalist>
          </label>
          {route === 'custom' ? (
            <>
              <label>Adapter
                <select className="input" value={adapter} onChange={(e) => setAdapter(e.target.value as typeof adapter)}>
                  <option value="http-openai">HTTP OpenAI-compatible</option>
                  <option value="http-anthropic">HTTP Anthropic-compatible</option>
                  <option value="native-cli">Native agent CLI</option>
                </select>
              </label>
              {adapter === 'native-cli' ? (
                <label>Command
                  <input className="input" value={command} onChange={(e) => setCommand(e.target.value)} placeholder="opencode run" />
                </label>
              ) : (
                <label>Base URL
                  <input className="input" value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} placeholder="http://127.0.0.1:8080/v1" />
                </label>
              )}
            </>
          ) : null}
          <label>Cost class
            <select className="input" value={costClass} onChange={(e) => setCostClass(e.target.value as typeof costClass)}>
              <option value="free">free</option>
              <option value="paid">paid</option>
              <option value="unknown">unknown</option>
            </select>
          </label>
          <label>Policy
            <select className="input" value={policy} onChange={(e) => setPolicy(e.target.value as typeof policy)}>
              <option value="free-only">free-only</option>
              <option value="any">any (allow paid)</option>
            </select>
          </label>
        </div>
        <p className="note">
          {routes !== null && routes.length === 0
            ? <>No provider or agent is connected yet: add one on <a href="#/connections/providers">Connections</a>, or use a custom endpoint.</>
            : <>Keys come from the provider's connection (<a href="#/connections/keys">Connections → Keys</a>) and never reach the browser.</>}
        </p>
        <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void onCreate()}>
          {busy ? 'Working…' : 'Start chat'}
        </button>
      </fieldset>

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(180px, 240px) 1fr', gap: 'var(--space-3)' }}>
        <div aria-label="Sessions">
          <strong>Chats</strong>
          {sessions === null ? <p className="note">Loading…</p> : sessions.length === 0 ? <p className="note">No chats yet.</p> : (
            <ul style={{ listStyle: 'none', padding: 0, margin: '6px 0 0', display: 'grid', gap: '4px' }}>
              {sessions.map((s) => (
                <li key={s.id}>
                  <button
                    type="button"
                    className={active?.session.id === s.id ? 'btn btn-primary' : 'btn btn-secondary'}
                    style={{ width: '100%', textAlign: 'left' }}
                    onClick={() => void openSession(s.id)}
                  >
                    {s.title || s.id}
                    <span className="note"> · {s.model} · {s.adapter}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div aria-label="Conversation">
          {active === null ? (
            <p className="note">Start a chat or choose a session on the left.</p>
          ) : (
            <>
              <p className="note">
                Session <code>{active.session.id}</code> · {active.session.adapter}/{active.session.model} · cost {active.session.costClass} · policy {active.session.policy}
              </p>
              <div style={{ display: 'grid', gap: '6px', marginBottom: 'var(--space-2)', maxHeight: '320px', overflowY: 'auto' }}>
                {active.messages.length === 0 ? <p className="note">No messages yet. Describe your idea below.</p> : active.messages.map((m) => (
                  <div key={m.id} className="panel" style={{ padding: 'var(--space-2)' }}>
                    <strong>{m.role === 'user' ? 'You' : 'AI'}</strong>
                    <div style={{ whiteSpace: 'pre-wrap' }}>{m.content}</div>
                  </div>
                ))}
              </div>
              <label htmlFor="idea-input">Message</label>
              <textarea
                id="idea-input"
                className="input"
                rows={3}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Describe the problem, users and goals…"
                style={{ width: '100%' }}
              />
              <div style={{ display: 'flex', gap: 'var(--space-2)', marginTop: '6px', flexWrap: 'wrap' }}>
                <button type="button" className="btn btn-primary" disabled={busy || draft.trim() === ''} onClick={() => void onSend()}>
                  {busy ? 'Working…' : 'Send'}
                </button>
              </div>

              <fieldset className="panel" style={{ padding: 'var(--space-3)', marginTop: 'var(--space-3)' }}>
                <legend>Requirements → OpenSpec</legend>
                <label>Slug (a-z, 0-9, -, _, .)
                  <input className="input" value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="billing-export-idea" />
                </label>
                <label style={{ display: 'inline-flex', gap: '6px', alignItems: 'center', marginLeft: 'var(--space-2)' }}>
                  <input type="checkbox" checked={overwrite} onChange={(e) => setOverwrite(e.target.checked)} /> overwrite existing BRS
                </label>
                <div style={{ display: 'flex', gap: 'var(--space-2)', marginTop: 'var(--space-2)', flexWrap: 'wrap' }}>
                  <button type="button" className="btn btn-secondary" disabled={busy || slug.trim() === ''} onClick={() => void onExport()}>
                    Save as BRS
                  </button>
                  <button type="button" className="btn btn-secondary" disabled={busy || slug.trim() === ''} onClick={() => void onDraft(false)}>
                    Draft OpenSpec
                  </button>
                  <button type="button" className="btn btn-secondary" disabled={busy || slug.trim() === ''} onClick={() => void onDraft(true)}>
                    Validate &amp; Sync Tasks
                  </button>
                </div>
                <p className="note">BRS is written to docs/requirements/&lt;slug&gt;.md inside the registered project. A drafted OpenSpec change must pass strict validation; it is committed to ai/integration (it reaches your main branch when you merge), and Validate &amp; Sync Tasks creates one task per line of its tasks.md.</p>
              </fieldset>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
