// Web session terminal (web-session-terminal; ADR-044): the project's
// live agent sessions, and an xterm view of one of them. Stream frames
// redraw the terminal; keys go to the input route in typed order. All
// session text goes to React text or xterm, never to HTML.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Terminal } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import '@xterm/xterm/css/xterm.css';
import { getJsonShared, postJson } from './api.ts';
import { btnClass, ModalDialog } from './primitives-view.ts';
import { StatusBadge } from './state-chip.ts';
import { KeyBar, NewSessionForm, SessionList, type NewSessionValues } from './session-view.ts';
import { enqueueInput, isLive, keyInput, screenBytes, sortSessions, type CliOption, type InputBody, type SessionRow } from './session-model.ts';
import { applyXtermStyles } from './xterm-csp.ts';

export interface SessionTerminalProps {
  sessionId?: string | undefined;
  projectId?: string | undefined;
  onOpenSession: (sessionId: string) => void;
  onBack: () => void;
}

export function SessionTerminal({ sessionId, projectId = '', onOpenSession, onBack }: SessionTerminalProps) {
  return (
    <section className="session-terminal" aria-labelledby="session-terminal-heading">
      <h2 id="session-terminal-heading" className="sr-only">Live sessions</h2>
      {sessionId
        ? <SessionPane key={sessionId} sessionId={sessionId} onBack={onBack} />
        : <Sessions key={projectId} projectId={projectId} onOpenSession={onOpenSession} />}
    </section>
  );
}

type PostResult = Awaited<ReturnType<typeof postJson>>;
const refusal = (r: PostResult): string | null => (r.ok ? null : r.serverMessage ?? r.failure.message);
const sessionPath = (id: string, action = '') => `/v1/sessions/${encodeURIComponent(id)}${action}`;

function KillDialog({ row, onCancel, onConfirm }: { row: SessionRow; onCancel: () => void; onConfirm: () => void }) {
  return (
    <ModalDialog labelledBy="st-kill-title" title="Kill session" onClose={onCancel}>
      <p>Kill {row.name || row.agentId} ({row.id})? The agent process stops. You can revive the session later.</p>
      <div className="modal-actions">
        <button type="button" className={btnClass('secondary')} onClick={onCancel}>Cancel</button>
        <button type="button" className={btnClass('destructive')} onClick={onConfirm}>Kill session</button>
      </div>
    </ModalDialog>
  );
}

function Sessions({ projectId, onOpenSession }: { projectId: string; onOpenSession: (id: string) => void }) {
  const [rows, setRows] = useState<SessionRow[] | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [unavailable, setUnavailable] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [clis, setClis] = useState<CliOption[]>([]);
  const [values, setValues] = useState<NewSessionValues>({ agentId: 'shell', model: '', prompt: '' });
  const [busy, setBusy] = useState(false);
  const [killing, setKilling] = useState<SessionRow | null>(null);

  const reload = useCallback(async () => {
    const query = projectId === '' ? '' : `?project=${encodeURIComponent(projectId)}`;
    const result = await getJsonShared(`/v1/sessions${query}`);
    if (!result.ok) { setProblem(result.failure.message); return; }
    const body = result.value as { sessions?: SessionRow[]; available?: true | string };
    setRows(sortSessions(body.sessions ?? [], projectId));
    setUnavailable(typeof body.available === 'string' ? body.available : null);
    setProblem(null);
  }, [projectId]);

  useEffect(() => {
    void reload();
    const poll = setInterval(() => { void reload(); }, 3000);
    return () => clearInterval(poll);
  }, [reload]);

  useEffect(() => {
    void getJsonShared('/v1/agents/clis').then((r) => {
      if (!r.ok) return;
      const list = (r.value as { clis?: Array<CliOption & { installed: boolean }> }).clis ?? [];
      setClis(list.filter((c) => c.installed));
    });
  }, []);

  const act = async (path: string, body: unknown): Promise<unknown> => {
    setBusy(true);
    const result = await postJson(path, body);
    setBusy(false);
    setError(refusal(result));
    void reload();
    return result.ok ? result.value : null;
  };

  const start = async () => {
    const made = await act('/v1/sessions', {
      projectId, agentId: values.agentId,
      ...(values.model.trim() ? { model: values.model.trim() } : {}),
      ...(values.agentId !== 'shell' && values.prompt.trim() ? { prompt: values.prompt } : {}),
    }) as { session?: { id?: string } } | null;
    if (made?.session?.id) onOpenSession(made.session.id);
  };

  return (
    <>
      {unavailable ? <p role="alert" className="review-refusal">Sessions are unavailable: {unavailable}</p> : null}
      {error ? <p role="alert" className="review-refusal">{error}</p> : null}
      {problem
        ? <p role="alert" className="review-refusal">{problem} <button type="button" className={btnClass('secondary')} onClick={() => void reload()}>Retry</button></p>
        : <SessionList rows={rows} now={Date.now()} busy={busy} onOpen={onOpenSession} onKill={setKilling}
            onRevive={(id) => void act(sessionPath(id, '/revive'), {})} />}
      <NewSessionForm projectId={projectId} clis={clis} values={values} busy={busy} onChange={setValues} onSubmit={() => void start()} />
      {killing ? <KillDialog row={killing} onCancel={() => setKilling(null)}
        onConfirm={() => { const id = killing.id; setKilling(null); void act(sessionPath(id, '/kill'), {}); }} /> : null}
    </>
  );
}

function SessionPane({ sessionId, onBack }: { sessionId: string; onBack: () => void }) {
  const [row, setRow] = useState<SessionRow | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [streamNote, setStreamNote] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const host = useRef<HTMLDivElement | null>(null);
  const back = useRef<HTMLButtonElement | null>(null);
  const terminal = useRef<Terminal | null>(null);
  const statusRef = useRef<string | null>(null);
  statusRef.current = status;

  const sendSize = useCallback(() => {
    const t = terminal.current;
    if (!t || statusRef.current === 'killed') return;
    const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
    void postJson(sessionPath(sessionId, '/resize'), { cols: clamp(t.cols, 20, 500), rows: clamp(t.rows, 5, 200) });
  }, [sessionId]);

  useEffect(() => {
    void getJsonShared(sessionPath(sessionId)).then((r) => {
      if (!r.ok) { setError(r.failure.message); return; }
      const session = (r.value as { session: SessionRow }).session;
      setRow(session);
      setStatus((s) => s ?? session.status);
    });
  }, [sessionId]);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const token = (name: string) => getComputedStyle(el).getPropertyValue(name).trim();
    const term = new Terminal({
      fontFamily: token('--font-mono') || 'monospace',
      fontSize: 13,
      scrollback: 0,
      cursorBlink: false,
      theme: { background: token('--term-bg'), foreground: token('--term-fg'), cursor: token('--term-cursor'), selectionBackground: token('--term-selection') },
    });
    const fit = new FitAddon();
    term.loadAddon(fit);
    const removeStyles = applyXtermStyles(el);
    term.open(el);
    terminal.current = term;
    term.textarea?.setAttribute('aria-label', 'Terminal input');

    let disposed = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let last: string | null = null;
    let sent = '';
    const refit = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        // Mid-transition the panel can be collapsed; a later resize event fits it.
        if (el.clientWidth < 200) return;
        fit.fit();
        // Repaint at the new size so no cell from the old size stays on screen.
        if (last !== null) term.write(screenBytes(last));
        const size = `${term.cols}x${term.rows}`;
        if (size !== sent) { sent = size; sendSize(); }
      }, 250);
    };
    const resize = new ResizeObserver(refit);
    // Cell size is measured from the font, so wait for it before the first fit.
    void document.fonts.load(`13px ${term.options.fontFamily}`).finally(() => {
      if (disposed) return;
      resize.observe(el);
      term.focus();
    });

    // One request at a time keeps keystrokes in order; waiting ones merge.
    const queue: InputBody[] = [];
    let sending = false;
    const pump = async () => {
      if (sending) return;
      sending = true;
      for (let body = queue.shift(); body; body = queue.shift()) {
        const result = await postJson(sessionPath(sessionId, '/input'), body);
        setError(refusal(result));
        if (!result.ok) queue.length = 0;
      }
      sending = false;
    };
    term.onData((data) => {
      if (statusRef.current !== null && !isLive(statusRef.current)) return;
      const body = keyInput(data);
      if (body) { enqueueInput(queue, body); void pump(); }
    });
    term.attachCustomKeyEventHandler((e) => {
      // Shift+Escape leaves the terminal (Tab belongs to the agent).
      if (e.key === 'Escape' && e.shiftKey) { e.preventDefault(); back.current?.focus(); return false; }
      // Leave copy (with a selection) and paste to the browser.
      if (e.ctrlKey && (e.key === 'v' || (e.key === 'c' && term.hasSelection()))) return false;
      return true;
    });

    const source = new EventSource(sessionPath(sessionId, '/stream'));
    source.addEventListener('frame', (ev) => {
      const frame = JSON.parse((ev as MessageEvent<string>).data) as { screen: string; status: string };
      setStatus(frame.status);
      setStreamNote(null);
      // A killed session streams an empty screen: keep the last output.
      if (frame.screen !== last && frame.status !== 'killed') { last = frame.screen; term.write(screenBytes(frame.screen)); }
    });
    source.onerror = () => setStreamNote(source.readyState === EventSource.CLOSED ? 'The session stream closed.' : 'Reconnecting to the session…');

    return () => {
      disposed = true;
      clearTimeout(timer);
      source.close();
      resize.disconnect();
      removeStyles();
      term.dispose();
      terminal.current = null;
    };
  }, [sessionId, sendSize]);

  const act = async (action: '/kill' | '/revive') => {
    const result = await postJson(sessionPath(sessionId, action), {});
    setError(refusal(result));
    if (!result.ok) return;
    const next = (result.value as { session: SessionRow }).session.status;
    setStatus(next);
    statusRef.current = next;
    if (action === '/revive') { sendSize(); terminal.current?.focus(); }
  };

  const ended = status !== null && !isLive(status);
  return (
    <>
      <header className="st-head">
        <button type="button" ref={back} className={btnClass('secondary')} onClick={onBack}>All sessions</button>
        <span className="st-who">
          <strong>{row ? row.name || row.agentId : sessionId}</strong>
          <span className="gp-muted">{row ? [row.agentId, row.model, row.projectId, row.id].filter(Boolean).join(' · ') : null}</span>
        </span>
        {status ? <span role="status"><StatusBadge state={status} /></span> : null}
        {status !== null && !ended ? <button type="button" className={btnClass('secondary', 'btn-danger-text')} onClick={() => setConfirming(true)}>Kill</button> : null}
      </header>
      <p className="page-lede st-purpose">
        {row?.agentId === 'shell'
          ? `A terminal in ${row.cwd || 'the project folder'}, running on this machine. Use it for git commands or to answer an agent CLI's one-time prompts. Left idle at its prompt for 60 minutes with no one watching, it stops by itself.`
          : 'A live agent CLI running on this machine. Watch its work here, or type to steer it; Kill ends the agent.'}
      </p>
      {error ? <p role="alert" className="review-refusal">{error}</p> : null}
      {streamNote ? <p role="status" className="gp-muted">{streamNote}</p> : null}
      {ended ? (
        <p className="st-ended" role="status">
          This session has {status === 'killed' ? 'been killed' : 'exited'}. Input is off.{' '}
          <button type="button" className={btnClass('primary')} onClick={() => void act('/revive')}>Revive</button>
        </p>
      ) : null}
      <div className="st-screen" ref={host} />
      <KeyBar disabled={ended} onKey={(data) => terminal.current?.input(data)} />
      <p className="gp-muted st-hint">Keys go to the session. Shift+Escape leaves the terminal.</p>
      {confirming && row ? <KillDialog row={row} onCancel={() => setConfirming(false)} onConfirm={() => { setConfirming(false); void act('/kill'); }} /> : null}
    </>
  );
}
