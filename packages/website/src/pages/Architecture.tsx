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
        DevWeft keeps a single control plane on your machine. Plan, build and review
        threads weave through it; the durable store has exactly one writer.
      </p>

      <ArchitectureDiagram />

      <div className="arch-proof-grid">
        <article>
          <h2>Local controller</h2>
          <p>
            <code>devweft serve</code> is the single writer of the store. CLI, TUI and
            web UI reach it over loopback HTTP/JSON with SSE events; agents and tool
            adapters use MCP (ADR-018). The controller tracks leases, heartbeats,
            dependencies and the review queue, and it keeps scheduling approved work
            when no model session is active.
          </p>
        </article>
        <article>
          <h2>Plan, build, review</h2>
          <p>
            Planning prepares independent tasks ahead. Workers run in per-task clones
            on their own branches through thin adapters over native coding CLIs.
            Finished work returns to the review queue with its evidence, and merging
            to a protected branch stays yours.
          </p>
        </article>
        <article>
          <h2>One-writer store</h2>
          <p>
            Tasks and events persist in <code>node:sqlite</code> behind a DevWeft Store
            port with a single writer (ADR-017). Project state and Git hold the durable
            truth — not a conversation — so restarts reconcile leases and checkpoints
            rather than repeating finished work.
          </p>
        </article>
      </div>

      <p className="page-copy arch-note" data-page-id="architecture">
        This page describes the shipped controller shape documented in the repository
        architecture overview. Providers and platforms are covered on their own pages.
      </p>
    </section>
  );
}
