// M2 orchestration graph (website-v2-story task 3.1; design.md
// module M2). Goal → architect plans → workers on different providers
// in parallel → review → verified. Every node is a real <button> in
// Tab order; Arrow keys, Home and End move between nodes and focus
// follows. Clicking, hovering or focusing a node shows its one-line
// role in the detail card. Edge dashes flow only while the module is
// in view and motion is allowed; under prefers-reduced-motion the
// graph is fully static and every control still works. An ordered
// list below spells out the same flow for screen readers and print.
// Labelled "Illustration"; no metrics, no network requests.
import { useEffect, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';

type NodeId = 'goal' | 'architect' | 'workers' | 'review' | 'verified';

interface GraphNode {
  id: NodeId;
  label: string;
  title: string;
  body: string;
}

const NODES: readonly GraphNode[] = [
  {
    id: 'goal',
    label: 'Goal',
    title: 'Goal — you state what done means',
    body: 'You write the objective and how you will know it is done. DevWeft turns that into a task with acceptance criteria.',
  },
  {
    id: 'architect',
    label: 'Architect',
    title: 'Architect — plans and splits the work',
    body: 'The architect plans the goal into tasks with dependencies, so independent work can run in parallel and blocked work waits.',
  },
  {
    id: 'workers',
    label: 'Workers',
    title: 'Workers — build in parallel on their own branches',
    body: 'Workers build in parallel, each in its own checkout on its own branch, on whichever eligible provider is available.',
  },
  {
    id: 'review',
    label: 'Review',
    title: 'Review — evidence attached, you approve',
    body: 'Finished work lands in the review queue with its test evidence. You approve it before anything merges.',
  },
  {
    id: 'verified',
    label: 'Verified',
    title: 'Verified — checked before it ships',
    body: 'Only work that passes its checks is marked verified. Merging to a protected branch stays yours to do in Git.',
  },
];

/** SVG geometry: [x, y, width, height] per node, plus worker sub-chips. */
const BOX: Record<NodeId, readonly [number, number, number, number]> = {
  goal: [4, 12, 104, 52],
  architect: [136, 12, 104, 52],
  workers: [268, 12, 104, 52],
  review: [400, 12, 104, 52],
  verified: [532, 12, 104, 52],
};

// Three equal chips stacked in one column under the Workers node (centred on
// it: node x 268 + (104 - 84) / 2), so parallel work reads as one group.
const WORKER_CHIPS = [
  { id: 'w1', label: 'worker 1', x: 278, y: 92 },
  { id: 'w2', label: 'worker 2', x: 278, y: 124 },
  { id: 'w3', label: 'worker 3', x: 278, y: 156 },
] as const;

/** Edges whose dash flows while the module is in view: [from, to]. */
const FLOW_EDGES: ReadonlyArray<readonly [NodeId, NodeId]> = [
  ['goal', 'architect'],
  ['architect', 'workers'],
  ['workers', 'review'],
  ['review', 'verified'],
];

function edgePath(from: NodeId, to: NodeId): string {
  const [fx, fy, fw, fh] = BOX[from];
  const [tx, ty, , th] = BOX[to];
  const x1 = fx + fw;
  const y1 = fy + fh / 2;
  const x2 = tx;
  const y2 = ty + th / 2;
  const bend = Math.max(24, (x2 - x1) / 2);
  return `M${x1} ${y1} C ${x1 + bend} ${y1}, ${x2 - bend} ${y2}, ${x2} ${y2}`;
}

function useReducedMotion(): boolean {
  const [reduce] = useState(
    () =>
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  return reduce;
}

export function OrchestrationGraph() {
  useReducedMotion();
  const [activeId, setActiveId] = useState<NodeId>('goal');
  const [inView, setInView] = useState(false);
  const rootRef = useRef<HTMLElement | null>(null);
  const buttonRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    const el = rootRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) setInView(entry.isIntersecting);
      },
      { threshold: 0.35 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const activeIndex = NODES.findIndex((node) => node.id === activeId);
  const active = NODES[activeIndex] ?? NODES[0]!;

  function select(index: number, focus: boolean) {
    const wrapped = ((index % NODES.length) + NODES.length) % NODES.length;
    const node = NODES[wrapped]!;
    setActiveId(node.id);
    if (focus) buttonRefs.current[wrapped]?.focus();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const key = event.key;
    if (key === 'ArrowRight' || key === 'ArrowDown') {
      event.preventDefault();
      select(activeIndex + 1, true);
    } else if (key === 'ArrowLeft' || key === 'ArrowUp') {
      event.preventDefault();
      select(activeIndex - 1, true);
    } else if (key === 'Home') {
      event.preventDefault();
      select(0, true);
    } else if (key === 'End') {
      event.preventDefault();
      select(NODES.length - 1, true);
    }
  }

  return (
    <figure
      ref={rootRef}
      className="module-frame orchestration-graph"
      data-orchestration-graph="true"
      data-in-view={inView ? 'true' : 'false'}
      data-active-node={activeId}
    >
      <div className="module-bar">
        <span className="module-title">One team, one goal</span>
        <span className="module-badge">Illustration</span>
      </div>

      <svg
        className="module-svg graph-svg"
        viewBox="0 0 640 188"
        role="img"
        aria-label="Orchestration diagram: a goal is planned by an architect, built by workers in parallel on different providers, checked in review, and ends verified"
      >
        {FLOW_EDGES.map(([from, to]) => {
          const flowing = activeId === from || activeId === to;
          return (
            <path
              key={`${from}-${to}`}
              className={flowing ? 'graph-edge is-flow' : 'graph-edge'}
              data-graph-edge={`${from}-${to}`}
              d={edgePath(from, to)}
              fill="none"
            />
          );
        })}

        <path className="graph-edge" d="M320 64 V156" fill="none" data-graph-worker-link="true" />

        {WORKER_CHIPS.map((chip) => (
          <g key={chip.id} className="graph-worker-chip" data-graph-worker={chip.id}>
            <rect className="graph-chip-box" x={chip.x} y={chip.y} width="84" height="24" rx="4" />
            <text className="graph-chip-label" x={chip.x + 42} y={chip.y + 16} textAnchor="middle">
              {chip.label}
            </text>
          </g>
        ))}

        {NODES.map((node) => {
          const [x, y, w, h] = BOX[node.id];
          return (
            <g key={node.id} data-graph-svg-node={node.id}>
              <rect
                className={activeId === node.id ? 'graph-node-box is-active' : 'graph-node-box'}
                x={x}
                y={y}
                width={w}
                height={h}
                rx="4"
              />
              <text className="graph-node-label" x={x + w / 2} y={y + h / 2 + 5} textAnchor="middle">
                {node.label}
              </text>
            </g>
          );
        })}
      </svg>

      <div
        className="graph-controls"
        role="group"
        aria-label="Orchestration graph nodes"
        onKeyDown={handleKeyDown}
      >
        {NODES.map((node, index) => (
          <button
            key={node.id}
            ref={(el) => {
              buttonRefs.current[index] = el;
            }}
            type="button"
            className="module-btn graph-node-btn"
            data-graph-node={node.id}
            aria-pressed={activeId === node.id}
            aria-label={`${node.label}: ${node.title}`}
            onClick={() => setActiveId(node.id)}
            onMouseEnter={() => setActiveId(node.id)}
            onFocus={() => setActiveId(node.id)}
          >
            {node.label}
          </button>
        ))}
      </div>

      <div className="orchestration-detail module-detail" aria-live="polite" data-graph-detail="true">
        <p className="module-kicker">
          Step {activeIndex + 1} of {NODES.length}
        </p>
        <h3>{active.title}</h3>
        <p>{active.body}</p>
      </div>

      <div className="module-alt">
        <h3 className="module-alt-title">The flow, in order</h3>
        <ol className="module-alt-list graph-alt-list">
          <li>
            <strong>Goal</strong> — you state the objective and what done means.
          </li>
          <li>
            <strong>Architect</strong> — plans the goal into tasks with dependencies.
          </li>
          <li>
            <strong>Workers</strong> — build in parallel, each on its own branch, on
            different providers.
          </li>
          <li>
            <strong>Review</strong> — finished work waits with its evidence for your approval.
          </li>
          <li>
            <strong>Verified</strong> — checked work is marked verified; the merge stays yours.
          </li>
        </ol>
      </div>

      <figcaption className="module-caption">
        Illustration of DevWeft's orchestration. Use Tab to reach each node, arrow keys to
        move along the flow, Home and End to jump to the ends.
      </figcaption>
    </figure>
  );
}
