# ADR-019 — Local web UI: React 19 + Vite + TypeScript, adapting selected Ordewell components

Date: 2026-12-08 | Status: **Accepted** (resolves the frontend part of DW-ADR-009; TUI approach not covered) | Decision owner: DevWeft product owner.

## Context

DW-003 requires a local dashboard with readable Markdown, long outputs, diagrams, diffs and live progress; DW-020 adds agent boards, provider, skill and evidence management. The UI is served same-origin by the controller over the ADR-018 HTTP/SSE contract, ships inside the SEA (ADR-016), must stay light for low-end hardware, accessible, and attractive to contributors.

## Evidence

- `@ordewell/ui` (Apache-2.0, pinned via ADR-014) is React (`peer react ^18.3`, lockfile 18.3.1), 53 components, host-agnostic through a 40-line `HostBridge` (`post`, `subscribe`, `getState`, `setState`) used by its VS Code and desktop hosts. Reusable candidates: `TaskLogApp`, `TaskSummary`, `TaskHandoff`, `ElapsedTime`, `MarkdownContent` (patches streamed Markdown in place, keeping selections).
- Coupling: `TaskLogApp`'s runtime closure is 20 UI files (2,241 lines) plus `@ordewell/core/plan-utils`, whose closure is 99 files (18,609 lines) importing `markdown-it`, `uuid` and Node `path`; header helpers live outside `plan-utils`.
- [UI gate](../research/evidence/ui-gate/), 2026-12-08, React 19.3.1, Vite 8.4.1, `@vitejs/plugin-react` 6.3.1 (all MIT; installed in scratchpad only), Node v24.21.0, built-in Chromium browser, served by the [IPC gate server](../research/evidence/ipc_gate.mjs) with a strict CSP:
  - Ordewell `TaskLogApp` ran unmodified on React 19 behind a DevWeft SSE bridge mapping event-table rows to its task-log protocol.
  - One-time bootstrap redirected to `/`; session cookie not readable by scripts; the UI's cookie-authenticated POST with the browser's real `Origin` was admitted.
  - Markdown heading, list, table and code rendered; a streamed update and a new message arrived live; a text selection inside the updated message survived.
  - Controller killed with `SIGKILL` and restarted: `EventSource` reconnected by itself and received exactly the missed event, no duplicates.
  - No console errors or CSP violations.
  - Bundle (gzip): React 19 alone 68.5 KB JS; gate app 138 KB JS + 22.7 KB CSS.
  - Script accessibility check: `lang` set, buttons named, no image without alt, one live region; the task message textarea has only a placeholder (no label); no landmarks (host's job). Diffs render as plain code.
- Finding: in-memory UI sessions strand open tabs after a controller restart; sessions are now persisted hashed in SQLite (ADR-018 amended).

## Alternatives

A. **React 19 + Vite + TypeScript SPA, static assets embedded in the SEA. Chosen.** Ordewell components run on it; largest ecosystem for Markdown, diagrams, diffs, virtualised logs and accessible primitives; widest contributor familiarity.
B. Preact + signals. Much smaller runtime; React components via compat layer with gap risk. Fallback if bundle budgets fail.
C. Svelte 5 / SolidJS. Small and fast but no Ordewell reuse and smaller contributor pool. Rejected.
D. Server-rendered HTML + htmx. Live boards, diffs and long logs still need client libraries. Rejected.
E. Electron / Tauri desktop shell. DW-003 asks for a local web UI; Electron is heavy for low-end hardware. Rejected; a wrapper may be reconsidered later.
F. Depend on `@ordewell/ui` as a package. Pins React 18 and Ordewell's host protocol. Rejected in favour of adapting copies.

## Decision

- Web UI is a React 19 + Vite + strict TypeScript single-page app, built to static assets, embedded in the SEA and served same-origin by the controller behind ADR-018 admission with a strict CSP (`default-src 'self'`, no inline scripts or styles, `frame-ancestors 'none'`).
- Selected Ordewell components are copied with Apache-2.0 attribution (NOTICE kept) and adapted: their host bridge is implemented over the DevWeft HTTP/SSE contract, and their `@ordewell/core` helper imports are replaced or vendored so no Node-only module (`path`) reaches the browser bundle.
- Feature libraries (Markdown, Mermaid loaded on demand, diff view, log virtualisation, accessible primitives) are chosen per feature in the functional specs, each with licence and size review.
- Accessibility baseline: labelled controls, landmarks, live regions for streams, keyboard operation; automated checks (e.g. axe-core) added in implementation after approval.

## Consequences

- Fast start for the task log and Markdown streaming; React 19 runtime cost (~68 KB gzip) accepted.
- Copied components become DevWeft-maintained code; track upstream changes manually.
- Not verified: Firefox and Safari, Windows and macOS, SEA asset embedding, keyboard and screen-reader use, long-log performance, a real cross-site attack from a browser.

## Reversal

The UI talks only to the ADR-018 contract; it can be replaced (e.g. by Preact via compat) without changes to the controller, store or protocol.
