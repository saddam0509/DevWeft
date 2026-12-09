# Proposal

## Why

DW-003 requires a terminal-first product with a local web UI that shows readable Markdown, long outputs, diagrams, diffs and live progress. ADR-019 and ADR-020 chose the frameworks. No spec yet says what each surface must show, or how it must behave under long or untrusted output.

## What Changes

- **cli:**
  - Plain-Node subcommands: `status`, `tasks`, `logs -f`, `approve`, `ui`, `doctor`, `config`.
  - Line streaming, and `--json` machine output with stable field names.
  - Exit codes are documented.
  - `logs -f` shows full history and resumes by `Last-Event-ID`.
- **tui:**
  - An Ink 8 full-screen view with bounded panes: a fixed window of recent lines. Full history stays in the store.
  - Keyboard-only operation.
  - Degrades to plain CLI output when the terminal is not interactive.
  - Bracketed paste is handled, and resizing never loses state.
- **web-ui:**
  - A React 19 SPA served same-origin behind admission.
  - Strict CSP: `default-src 'self'`, no inline script or style, `frame-ancestors 'none'`.
  - Views for projects, tasks, the review queue, logs, diffs, evidence, providers and accounts, skills, and doctor.
  - Markdown is rendered with HTML disabled. Mermaid loads on demand inside a sandbox, and diffs are shown in a viewer.
  - Logs are virtualised.
  - Accessibility: labelled controls, landmarks, live regions for streams, full keyboard operation.
  - Approval actions show what is being approved and require the `local` or `approve` scope.

## Capabilities

### New Capabilities

- `cli`: commands, output modes, exit codes, streaming.
- `tui`: bounded panes, keyboard handling, degradation.
- `web-ui`: views, CSP, safe rendering of untrusted content, accessibility, approval UX.

### Modified Capabilities

- (none)

## Shared contracts

Owned here:

- CLI exit codes: `0` ok, `1` failure, `2` usage error, `3` not admitted, `4` controller unreachable.
- `--json` output is one JSON object per line, with fields named as in the API responses.
- Untrusted-content rule: agent output, logs, Markdown, diagrams and evidence are rendered as data. They never run script and never reach the DOM as raw HTML.

Consumed:

- The `client-api` contracts (`admit()`, the error envelope, the version check, SSE).
- The task, provider, skill and doctor endpoints of the existing capabilities.
- `redact()`, already applied upstream.

## Impact

- Future `cli`, `tui` and `web` packages. React 19, Vite and Ink 8 were already decided in ADR-019 and ADR-020. Feature libraries (Markdown, Mermaid, diff viewer, virtualisation) are chosen in M1 with licence and size review and are listed as open questions here.
- M0: documentation only.

## Traceability

- PRD: DW-003, DW-024, DW-022, DW-021 (readable output for learners).
- ADRs: ADR-019, ADR-020, ADR-018, ADR-027.
- GitHub issue: #10.
- EXECUTION.md scenarios: 8 (approval reachable only with scope), 9 (streams resume after restart).

## Out of scope

Visual design and branding. Remote-access transport (capability `remote-access`). Editor integrations through ACP.

## Owner approval required

None. Feature libraries are reviewed when chosen in M1.

## Acceptance criteria

1. CLI scenarios: `--json` shape, every exit code, `logs -f` resuming after a restart, a non-TTY fallback.
2. TUI scenarios: a bounded pane under a flood of lines, resize, keyboard-only use, bracketed paste.
3. Web UI scenarios:
   - a CSP violation is blocked;
   - Markdown with `<script>` or raw HTML is shown inert;
   - a Mermaid diagram cannot run script;
   - a 100k-line log stays responsive;
   - an approval without scope is refused with the envelope.
4. Accessibility scenarios for landmarks, labels, live regions and keyboard paths.
5. The contracts appear verbatim in design.md.
6. `openspec validate presentation-surfaces --strict` passes.
