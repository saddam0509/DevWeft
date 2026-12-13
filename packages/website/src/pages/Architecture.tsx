// Architecture route (M14 task 4.1; DW-001/DW-024; ADR-017/018;
// M16-03 task 3.3). Interactive weave/hub over the local controller:
// hovering, focusing or pressing a step button changes the visible
// diagram state and the matching explanation. The page carries the
// dealt moment data-moment="hub-pulse" (CSS-only thread flow + hub
// stroke pulse in the /* M16-03 arch/providers */ block). Under
// prefers-reduced-motion the styles kill all transition/animation,
// leaving the same step control and full diagram static.
import { ArchitectureDiagram } from '../components/ArchitectureDiagram.tsx';

export function Architecture() {
  return (
    <section className="page wrap arch-page" data-moment="hub-pulse" aria-labelledby="page-title">
      <h1 id="page-title" tabIndex={-1}>
        One local controller. Every agent. One writer.
      </h1>
      <p className="lede">
        Everything runs through one small controller on your own machine, so the state
        you see is the state there is — one writer, no drift between tools.
      </p>

      <ArchitectureDiagram />

      <div className="arch-proof-grid">
        <article>
          <h2>Local controller</h2>
          <p>
            <code>devweft serve</code> is the one process that owns the store. The CLI, TUI
            and web UI talk to it over loopback HTTP/JSON with SSE events; agents and tool
            adapters connect over MCP (ADR-018). It keeps leases, heartbeats, dependencies
            and the review queue straight — and it keeps scheduling approved work even
            when no model session is currently active.
          </p>
        </article>
        <article>
          <h2>Plan, build, review</h2>
          <p>
            Planning lines up independent tasks ahead of time, so workers never wait on
            each other. Each one builds in its own clone on its own branch, through a
            thin adapter over the coding CLI you already use. Finished work comes back
            to the review queue with its evidence — and merging to a protected branch
            stays yours to do.
          </p>
        </article>
        <article>
          <h2>One-writer store</h2>
          <p>
            Tasks and events live in <code>node:sqlite</code>, behind one store with one
            writer (ADR-017). Because project state and Git hold the durable truth — not
            a chat transcript — a restart picks up from leases and checkpoints instead
            of repeating work that already finished.
          </p>
        </article>
      </div>

      <p className="page-copy arch-note" data-page-id="architecture">
        This is the controller shape that ships today, as documented in the repository
        architecture overview. Model providers and operating-system support each get
        their own page.
      </p>
    </section>
  );
}
