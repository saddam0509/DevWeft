// TerminalStage (M14-02, upgraded M15-02): pure CSS/HTML mock of CLI
// work in progress — a serve / lease / status / human-merge sequence.
// When motion is allowed the lines reveal progressively via staggered
// CSS animation (see the `/* M15-02 terminal+home */` block in
// styles.css); under `prefers-reduced-motion: reduce` every line is
// static and fully visible. No GIF host, no video, no typing loop.
const TERMINAL_LINES: readonly { id: string; prompt: string; label: string; command: string; note?: string }[] = [
  { id: 'serve', prompt: '$', label: 'serve', command: 'dw serve', note: 'one local controller owns the store' },
  { id: 'lease', prompt: '#', label: 'lease', command: 'task t1 leased to a worker on its own branch' },
  { id: 'status', prompt: '$', label: 'status', command: 'dw status', note: 'running — awaiting your review' },
  { id: 'human-merge', prompt: '#', label: 'human merge', command: 'human approves the merge to the protected branch' },
];

export function TerminalStage() {
  return (
    <figure className="terminal-stage app-frame" data-terminal-stage data-motion="progressive">
      <div className="terminal-bar" aria-hidden="true">
        <span className="terminal-dot" />
        <span className="terminal-dot" />
        <span className="terminal-dot" />
        <span className="terminal-title">dw — local controller</span>
        <span className="terminal-status-strip">
          <span className="terminal-live-dot" aria-hidden="true" />
          local · loopback · work in progress
        </span>
      </div>
      <pre
        className="terminal-body"
        role="img"
        aria-label="Terminal showing ongoing agent work: dw serve is running, a task is leased to a worker, and work is awaiting human review before merge"
      >
        {TERMINAL_LINES.map((line, index) => (
          <span
            className="terminal-line"
            key={line.id}
            data-terminal-line={line.id}
            data-step={line.label}
            style={{ '--terminal-step': index + 1 } as React.CSSProperties}
          >
            <span className="terminal-prompt">{line.prompt}</span> {line.command}
            {line.note ? <span className="terminal-note"> — {line.note}</span> : null}
            {'\n'}
          </span>
        ))}
        <span className="terminal-line terminal-line-cursor" data-terminal-line="cursor">
          <span className="terminal-prompt">$</span>{' '}
          <span className="terminal-cursor" aria-hidden="true" />
        </span>
      </pre>
      <ol className="terminal-steps" aria-label="Terminal sequence: serve, lease, status, human merge">
        {TERMINAL_LINES.map((line, index) => (
          <li
            key={line.id}
            className="terminal-step"
            data-terminal-step={line.id}
            style={{ '--terminal-step': index + 1 } as React.CSSProperties}
          >
            {index + 1}. {line.label}
          </li>
        ))}
      </ol>
      <figcaption>Ongoing work on your machine — serve, lease, review, your merge.</figcaption>
    </figure>
  );
}
