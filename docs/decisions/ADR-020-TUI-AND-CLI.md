# ADR-020 — Terminal interface: Ink 8 TUI with a bounded live view, plain CLI commands

Date: 2026-12-08 | Status: **Accepted** (resolves the TUI approach left open in DW-ADR-009; amends ADR-016 distribution) | Decision owner: DevWeft product owner.

> **Amended 2026-12-09 by [ADR-038](ADR-038-INTEGRATION-FIRST.md)** (integration-first). Where this record conflicts with ADR-038, ADR-038 applies.

## Context

DW-003 makes DevWeft terminal-first: CLI/TUI plus the local web UI (ADR-019). Terminal clients drive the controller over the ADR-018 HTTP/SSE contract with the bearer token. They must run on low-end hardware, on Windows, macOS and Linux, and ship inside the single executable (ADR-016).

## Evidence

- Ordewell's TUI (Apache-2.0) is hand-built: about 17k lines, no UI library except `string-width`; pure frame renderer, bracketed paste, kitty keyboard protocol, mouse wheel, Markdown painting. Runtime closure 64 files (19.6k lines) tied to Ordewell's daemon and session model. Its notes record that Windows raw mode reads VT input (mouse, paste markers) only from Node 22.17 / 24.2 (nodejs/node#58358).
- npm metadata (2026-12-08): Ink 8.0.0 MIT, Node ≥22, peer React ≥19.3 (matches ADR-019's 19.3.1), 23 dependencies incl. `yoga-layout` 3.2.1 (MIT, WASM); OpenTUI 0.9.17 needs Node ≥26.4 or Bun and native FFI; terminal-kit 3.1.4 imperative; blessed/neo-blessed unmaintained.
- [TUI gate](../research/evidence/tui-gate/), 2026-12-08, Linux x64, pseudo-terminal at 120×40 then resized to 60×30, events posted at about 7,000/s through the [IPC gate server](../research/evidence/ipc_gate.mjs):

| Client | Events | Startup | Burst CPU | Peak RSS |
|---|---|---|---|---|
| Plain follower (`logs -f` shape), Node 24 | 10,000 | 44 ms | 0.07 s | 71 MB |
| Ink, full log in `<Static>`, Node 24 | 2,000 / 10,000 | 110 ms | 0.46 s / 2.0 s | 223 MB / 497 MB |
| Ink, bounded view (last 30 lines), Node 24 | 2,000 / 10,000 | 107 ms | 0.38 s / 0.43 s | 94 MB / 107 MB |
| Ink, bounded view, Node 26 SEA | 10,000 | 109 ms | 0.35 s | 103 MB |

  All runs received every event and showed the last one; Ink re-rendered its status bar at the new width after resize.
- Finding: Ink's `<Static>` full-log pattern costs about 34 KB per line and grows without bound.
- Finding: Ink 8 and `yoga-layout` use top-level `await`, so no CommonJS bundle is possible (a yoga shim fixed `yoga-layout`, but Ink's own `reconciler.js` still fails). Node 24 SEA runs only a CommonJS main script (Node 24 docs).
- Node 26.14.0 (official tarball, SHA-256 checked against SHASUMS256.txt; signature not GPG-verified): `node --build-sea` with `"mainFormat": "module"` built the 393 KB ES module bundle into one executable in 3.2 s. Copied to an empty folder and run without `PATH` or `node_modules`, it passed the same checks. Size 153 MB (152.9 MB is the Node binary), 32.6 MB xz-compressed. Node 26 docs: SEA platforms Windows, Linux (not Alpine, not s390x) and macOS arm64 only; ES module entry cannot be combined with `useSnapshot`; build and target Node binaries must match.

## Alternatives

A. **Ink 8 + React 19 TUI with a bounded live view; plain CLI commands without a UI library. Chosen.** Same React version and model as the web UI; tested in a Node 26 SEA; flat memory with a bounded view.
B. Copy and adapt Ordewell's TUI. Rejected: about 20k lines of Ordewell session model to maintain. Its terminal techniques (bracketed paste, kitty keys, Windows VT notes) are reused as ideas.
C. CLI commands only, no full-screen TUI. Fallback if Ink regresses; weaker on terminal-first.
D. OpenTUI. Rejected: Node ≥26.4 or Bun and native FFI.
E. terminal-kit or blessed. Rejected: imperative, no shared model with the web UI; blessed unmaintained.

## Decision

- `devweft` CLI subcommands (for example `status`, `tasks`, `logs -f`, `approve`, `ui`) are plain Node code without a UI library, stream line output, and support machine-readable output for scripts. `logs -f` is the full-history terminal view.
- The full-screen TUI uses Ink 8 on React 19 and shows bounded live views (a fixed window of recent lines per pane); full history stays in the store, `logs -f` and the web UI. No unbounded `<Static>` logs.
- Terminal clients are ADR-018 clients: loopback HTTP/SSE with the bearer token, resume by `Last-Event-ID`.
- Ordewell's terminal handling (bracketed paste, kitty keyboard disambiguation, Windows VT input notice) is reimplemented where needed, not copied wholesale.
- **ADR-016 amended:** the single executable embeds Node 26 LTS and is built with `node --build-sea` and an ES module entry; Node 24 LTS remains the minimum for the npm package. macOS x64 uses the npm package.

## Consequences

- Ink adds about 6× the CPU of plain output under event bursts and about 20 MB idle memory; acceptable with bounded views.
- SEA size about 153 MB per platform (about 33 MB compressed); release artefacts are built per OS on matching Node 26 binaries.
- Not verified: Windows and macOS terminals and SEA builds, flicker on real screens, keyboard input and paste, embedding web UI assets (ADR-019) in the same SEA, code signing, GPG verification of Node downloads.

## Reversal

Terminal clients talk only to the ADR-018 contract. The TUI can fall back to CLI-only (option C) or be rewritten on another library without controller changes; the SEA can return to a CommonJS entry if Ink is dropped.
