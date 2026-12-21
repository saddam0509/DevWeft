// Subscriptions composer (website-v2-story M6, R-J05e; DW-003/DW-010/
// DW-021; ADR-021/028/035). "Free vs your subscriptions": the visitor
// ticks the tools they have (Claude Code, Codex, Gemini CLI, Grok,
// OpenCode + gateway, local models) and a lane diagram shows those
// providers feeding one DevWeft queue, with roles assigned by merit
// and availability. Pure UI — no network, no prices, no availability
// promise, and DevWeft does not pool or share accounts (DW-006): each
// tool keeps working through the account the visitor already holds.
// Native checkboxes keep the module keyboard- and touch-operable;
// tools are named in text only (no third-party logos).
import { useState } from 'react';

interface Tool {
  id: string;
  name: string;
  kind: string;
}

const TOOLS: readonly Tool[] = [
  { id: 'claude-code', name: 'Claude Code', kind: 'subscription' },
  { id: 'codex', name: 'Codex', kind: 'subscription' },
  { id: 'gemini-cli', name: 'Gemini CLI', kind: 'subscription' },
  { id: 'grok', name: 'Grok', kind: 'subscription' },
  { id: 'opencode-gateway', name: 'OpenCode + gateway', kind: 'gateway' },
  { id: 'local-models', name: 'Local models', kind: 'local' },
];

const LANE_TOP = 24;
const LANE_STEP = 44;
const LANE_LEFT = 20;
const LANE_WIDTH = 168;
const LANE_HEIGHT = 30;
const QUEUE_X = 428;
const QUEUE_Y = 100;
const QUEUE_WIDTH = 192;
const QUEUE_HEIGHT = 120;

export function SubscriptionsComposer() {
  const [selected, setSelected] = useState<ReadonlySet<string>>(
    () => new Set(['claude-code', 'local-models']),
  );

  const toggle = (id: string) => {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const chosen = TOOLS.filter((tool) => selected.has(tool.id));
  const laneSummary =
    chosen.length === 0
      ? 'No tools selected — tick a tool to see its lane feed the queue.'
      : `${chosen.map((tool) => tool.name).join(', ')} feed${chosen.length === 1 ? 's' : ''} one DevWeft queue.`;

  return (
    <figure className="subscriptions-composer app-frame" data-subscriptions-composer>
      <div className="composer-bar" aria-hidden="true">
        <span className="composer-title">Your tools, one queue</span>
        <span className="composer-status">illustration</span>
      </div>

      <div className="composer-body">
        <fieldset className="composer-fieldset">
          <legend>Tick the tools you have access to</legend>
          <ul className="composer-tools">
            {TOOLS.map((tool) => (
              <li key={tool.id} className="composer-tool">
                <label htmlFor={`composer-tool-${tool.id}`}>
                  <input
                    id={`composer-tool-${tool.id}`}
                    type="checkbox"
                    checked={selected.has(tool.id)}
                    onChange={() => toggle(tool.id)}
                  />
                  <span className="composer-tool-text">
                    {tool.name}
                    <span className="composer-kind"> · {tool.kind}</span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </fieldset>

        <svg
          className="composer-svg"
          viewBox="0 0 640 296"
          role="img"
          aria-label={`Lane diagram: ${laneSummary}`}
        >
          {TOOLS.map((tool, index) => {
            const isActive = selected.has(tool.id);
            const y = LANE_TOP + index * LANE_STEP;
            const midY = y + LANE_HEIGHT / 2;
            return (
              <g key={tool.id}>
                <path
                  className={isActive ? 'composer-thread is-active' : 'composer-thread is-idle'}
                  d={`M${LANE_LEFT + LANE_WIDTH} ${midY} C 280 ${midY}, 320 ${QUEUE_Y + QUEUE_HEIGHT / 2}, ${QUEUE_X} ${QUEUE_Y + QUEUE_HEIGHT / 2}`}
                  fill="none"
                  data-composer-lane={tool.id}
                  data-lane-state={isActive ? 'active' : 'idle'}
                />
                <rect
                  className={isActive ? 'composer-lane is-active' : 'composer-lane is-idle'}
                  x={LANE_LEFT}
                  y={y}
                  width={LANE_WIDTH}
                  height={LANE_HEIGHT}
                  rx="6"
                />
                <text className="composer-lane-label" x={LANE_LEFT + 12} y={midY + 5}>
                  {tool.name}
                </text>
              </g>
            );
          })}
          <rect
            className="composer-queue"
            x={QUEUE_X}
            y={QUEUE_Y}
            width={QUEUE_WIDTH}
            height={QUEUE_HEIGHT}
            rx="6"
          />
          <text className="composer-lane-label" x={QUEUE_X + QUEUE_WIDTH / 2} y={QUEUE_Y + 56} textAnchor="middle">
            One DevWeft queue
          </text>
          <text className="composer-lane-sub" x={QUEUE_X + QUEUE_WIDTH / 2} y={QUEUE_Y + 80} textAnchor="middle">
            architect · workers · review
          </text>
        </svg>
      </div>

      <p className="composer-summary" aria-live="polite">
        {laneSummary}
      </p>

      <p className="composer-honesty">
        Roles are assigned by merit and availability, never by which plan you pay for. DevWeft
        does not pool or share accounts — every tool runs through the account you already hold,
        under its provider's terms. The composer never shows prices; it only shows where work
        would route.
      </p>

      <figcaption>
        <span className="module-illustration-label">Illustration</span> — routes are illustrative:
        DevWeft makes no promise that any provider keeps a model available, and an unknown price
        counts as paid, so nothing spends unexpectedly.
      </figcaption>
    </figure>
  );
}
