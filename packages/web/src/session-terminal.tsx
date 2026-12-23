// SessionTerminal boundary (ADR-044, web-premium-shell): the component
// another engineer fills with @xterm/xterm once `/v1/sessions` lands.
// Until then it renders an explicit "not available yet" state and sends
// nothing anywhere — no input control, no stream, no fake terminal.
//
// Contract for the implementer (ADR-044 §3–4):
//   props.sessionId  — tmux session id from `/v1/sessions`
//   props.projectId  — owning project ('' for workspace sessions)
//   frames arrive over SSE/capture; keystrokes POST as literal text or
//   named keys, bearer-token scoped like every write route.
import { TerminalSquare } from 'lucide-react';
import { EmptyStateView } from './primitives-view.ts';

export interface SessionTerminalProps {
  sessionId?: string | undefined;
  projectId?: string | undefined;
}

export function SessionTerminal({ sessionId }: SessionTerminalProps) {
  return (
    <section className="session-terminal" aria-labelledby="session-terminal-heading" data-session={sessionId ?? ''}>
      <h2 id="session-terminal-heading" className="sr-only">Live sessions</h2>
      <EmptyStateView
        icon={TerminalSquare}
        message="Live sessions are not available yet"
        body={sessionId
          ? `Session ${sessionId} cannot be attached yet. Live agent terminals arrive with the sessions API (ADR-044).`
          : 'Watching and steering running agents in a live terminal arrives with the sessions API. Until then, follow a task’s Activity tab.'}
      />
    </section>
  );
}
