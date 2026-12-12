// UiFragment (M16-01, task 2.1): live HTML task board inside app-frame
// chrome — real product UI structure (filter chips, task table, states)
// without a running controller. Illustrative local UI only: rows below
// use neutral sample labels (task ids and titles), never invented
// metrics, percentages, counts, uptime, or ratings (DESIGN.md Visuals).
// Styles live in the `/* M16-02 fragment */` block in styles.css using
// DESIGN tokens only. Exported for M16-02 page mounting; this task does
// not mount it on Home/How.
const FRAGMENT_COLUMNS = ['Task', 'State', 'Role', 'Branch'] as const;

const FRAGMENT_ROWS: readonly { id: string; title: string; state: string; role: string; branch: string }[] = [
  { id: 't-1', title: 'Wire the CLI commands', state: 'Running', role: 'worker', branch: 'task/t-1-cli' },
  { id: 't-2', title: 'Key vault status endpoint', state: 'Awaiting review', role: 'reviewer', branch: 'task/t-2-vault' },
  { id: 't-3', title: 'Guided setup wizard', state: 'Done', role: 'worker', branch: 'task/t-3-setup' },
];

const FRAGMENT_FILTERS = ['All tasks', 'Running', 'Awaiting review', 'Done'] as const;

export function UiFragment() {
  return (
    <figure className="app-frame ui-fragment" data-ui-fragment="task-board">
      <div className="ui-fragment-bar" aria-hidden="true">
        <span className="ui-fragment-title">DevWeft — Tasks</span>
        <span className="ui-fragment-status">
          <span className="ui-fragment-live-dot" />
          local · loopback
        </span>
      </div>
      <div className="ui-fragment-body">
        <div className="ui-fragment-chips" aria-hidden="true">
          {FRAGMENT_FILTERS.map((filter, index) => (
            <span key={filter} className={index === 0 ? 'ui-fragment-chip is-active' : 'ui-fragment-chip'}>
              {filter}
            </span>
          ))}
        </div>
        <table className="ui-fragment-table" aria-label="Illustrative task board: sample tasks with their states, roles and branches">
          <thead>
            <tr>
              {FRAGMENT_COLUMNS.map((column) => (
                <th key={column} scope="col">
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {FRAGMENT_ROWS.map((row) => (
              <tr key={row.id}>
                <td>
                  <span className="ui-fragment-task-id">{row.id}</span> — {row.title}
                </td>
                <td>
                  <span className="ui-fragment-state" data-state={row.state}>
                    {row.state}
                  </span>
                </td>
                <td>{row.role}</td>
                <td>
                  <code>{row.branch}</code>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <figcaption>
        Task board in the local web UI — sample rows for illustration; one local controller owns the store.
      </figcaption>
    </figure>
  );
}
