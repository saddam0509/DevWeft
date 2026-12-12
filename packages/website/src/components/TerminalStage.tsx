// TerminalStage (M14 task 2.2; design D4, DESIGN.md visuals).
// Pure CSS/HTML mock of CLI work in progress — a dw serve / lease /
// review sequence from the README quick-start. No GIF host, no JS
// typing loop: the cursor blinks via CSS only, and the global
// prefers-reduced-motion kill-switch in styles.css freezes it static.
const TERMINAL_LINES: readonly { prompt: string; command: string; note?: string }[] = [
  { prompt: '$', command: 'dw serve', note: 'one local controller owns the store' },
  { prompt: '#', command: 'task t1 leased to a worker on its own branch' },
  { prompt: '$', command: 'dw status', note: 'running — awaiting your review' },
  { prompt: '#', command: 'human approves the merge to the protected branch' },
];

export function TerminalStage() {
  return (
    <figure className="terminal-stage app-frame">
      <div className="terminal-bar" aria-hidden="true">
        <span className="terminal-dot" />
        <span className="terminal-dot" />
        <span className="terminal-dot" />
        <span className="terminal-title">dw — local controller</span>
      </div>
      <pre
        className="terminal-body"
        role="img"
        aria-label="Terminal showing ongoing agent work: dw serve is running, a task is leased to a worker, and work is awaiting human review before merge"
      >
        {TERMINAL_LINES.map((line, index) => (
          <span className="terminal-line" key={index}>
            <span className="terminal-prompt">{line.prompt}</span> {line.command}
            {line.note ? <span className="terminal-note"> — {line.note}</span> : null}
            {'\n'}
          </span>
        ))}
        <span className="terminal-line">
          <span className="terminal-prompt">$</span>{' '}
          <span className="terminal-cursor" aria-hidden="true" />
        </span>
      </pre>
      <figcaption>Ongoing work on your machine — serve, lease, review, your merge.</figcaption>
    </figure>
  );
}
