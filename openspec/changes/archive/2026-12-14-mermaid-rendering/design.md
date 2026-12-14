# Design: Render Mermaid diagrams in the Web UI

## Context

See proposal.md. Current state: `packages/web/src/mermaid.ts` exposes only `diagramSourceView` (inert source + note); `MermaidDiagram` in `main.tsx` renders that source in a `<pre>`; the strict CSP (`default-src 'self'` … no eval/inline) is set server-side in `api.ts` and is out of the allowed-files scope, so it stays unchanged. Owner exceptions (OA-19) now cover `elkjs@0.12.2` and `khroma@2.1.0`; `dompurify` passes the gate by its dual `(MPL-2.0 OR Apache-2.0)` licence. Trace: DW-003, DW-021, DW-025; ADR-019, ADR-028.

## Goals / Non-Goals

- Render valid diagrams on demand under strict settings, sanitised SVG only, theme-aware, with source fallback and a View source toggle. Non-goals: CSP changes, editing EXCEPTIONS.json, commits, sandbox iframes, non-diagram Markdown.

## Decisions

- **D1 — Lazy dynamic import.** `mermaid.ts` (new `renderDiagram` path) does `await import('mermaid')` only when `renderDiagram` runs for an on-screen diagram, so Vite emits a separate chunk and the initial bundle stays unchanged apart from the tiny loader. Alternative rejected: static import (initial bundle grows by the whole library).
- **D2 — Strict config.** `initialize({ startOnLoad: false, securityLevel: 'strict', htmlLabels: false, theme })` (current 12.4.1 API), `theme` = `'dark'`/`'default'` from the page's `data-theme`. Never `loose`, never sandbox-iframe tricks. Alternative rejected: `antiscript` (weaker than strict).
- **D3 — Sanitise before insert.** Only the SVG string mermaid returns is inserted, after `DOMPurify.sanitize(svg, { USE_PROFILES: { svg: true, svgFilters: true } })` from the direct `dompurify` dependency mermaid bundles. The malicious-source test asserts no `<script>`/`onerror` reaches the DOM.
- **D4 — Fallback + toggle.** Any parse/render error (or mermaid load failure) returns the existing inert source view plus the error message. `MermaidDiagram` keeps a "View source"/"View diagram" toggle and the source is editable text (textarea), not markup.
- **D5 — Package placement.** Root `package.json` gains only `mermaid@12.4.1` (per the task's allowed files, `npm install --ignore-scripts`); `packages/web/package.json` gains `dompurify` type + runtime as the direct sanitiser, with types `@types/dompurify` if needed for the web build. Bundled-package detection in `vite.config.ts` then lists mermaid's shipped deps for the release gate.

## Risks / Trade-offs

- mermaid may need `style-src` relief under the strict CSP → report with evidence (browser console), never widen silently; a blocked style degrades to fallback, not a CSP change.
- mermaid's tree is large/ephemeral-lazy → initial bundle unchanged, lazy chunk reported separately.
- elkjs/khroma versions drifting from the exceptions → `npm install` is pinned to `mermaid@12.4.1` and the resolved elkjs/khroma versions are verified against EXCEPTIONS.json before proceeding; if they differ, stop and report.

## Migration Plan

Add deps, implement, run tests/typecheck/release gate/SEA, capture screenshots. Rollback: revert the web source change and the two manifest additions; the source-only view returns unchanged.
