// TuiStage (M16-01, task 2.2): CSS/HTML TUI mission-control board —
// columns, a selected row, and a status strip showing terminal/board
// work in progress. Motion is a local CSS stagger plus a muted live
// cue only (see the `/* M16-02 tui */` block in styles.css); the full
// board is in the DOM from first paint and is static under
// `prefers-reduced-motion: reduce`. No GIF/CDN/video host, no canvas.
// Labels stay honest local structure — no invented metrics, counts,
// percentages, or ratings (DESIGN.md Visuals). Exported for M16-02
// page mounting; this task does not mount it on Home/How.
const TUI_COLUMNS = ['Task', 'State', 'Lane'] as const;

const TUI_ROWS: readonly { id: string; title: string; state: string; lane: string; selected: boolean }[] = [
  { id: 't-1', title: 'serve — local controller', state: 'Running', lane: 'plan', selected: true },
  { id: 't-2', title: 'worker leased on its branch', state: 'Running', lane: 'build', selected: false },
  { id: 't-3', title: 'awaiting your review', state: 'Awaiting review', lane: 'review', selected: false },
  { id: 't-4', title: 'human merge to protected branch', state: 'Held for you', lane: 'review', selected: false },
];

export function TuiStage() {
  return (
    <figure className="app-frame tui-stage" data-tui-stage data-motion="progressive">
      <div className="tui-bar" aria-hidden="true">
        <span className="tui-title">dw tui — mission control</span>
        <span className="tui-status-strip">
          <span className="tui-live-dot" />
          local · loopback · work in progress
        </span>
      </div>
      <div
        className="tui-body"
        role="img"
        aria-label="Terminal board showing ongoing agent work: a local controller running, a worker leased on its own branch, work awaiting review, and a human merge held for you"
      >
        <div className="tui-head" aria-hidden="true">
          {TUI_COLUMNS.map((column, index) => (
            <span
              key={column}
              className="tui-col"
              style={{ '--tui-col': index + 1 } as React.CSSProperties}
            >
              {column}
            </span>
          ))}
        </div>
        <ul className="tui-rows">
          {TUI_ROWS.map((row, index) => (
            <li
              key={row.id}
              className={row.selected ? 'tui-row is-selected' : 'tui-row'}
              data-tui-row={row.id}
              aria-current={row.selected ? 'true' : undefined}
              style={{ '--tui-step': index + 1 } as React.CSSProperties}
            >
              <span className="tui-cell tui-task">
                <span className="tui-task-id">{row.id}</span> — {row.title}
              </span>
              <span className="tui-cell tui-state">{row.state}</span>
              <span className="tui-cell tui-lane">{row.lane}</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="tui-foot" aria-hidden="true">
        <span className="tui-foot-cue">
          <span className="tui-cursor" /> selected row · local · loopback
        </span>
      </div>
      <figcaption>Terminal board on your machine — serve, lease, review, your merge.</figcaption>
    </figure>
  );
}
