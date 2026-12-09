# Design: presentation-surfaces

## Context

See proposal.md for motivation. Constraints: ADR-018 (loopback HTTP/JSON + SSE, `admit()`, `Last-Event-ID` resume, headers flushed on stream open), ADR-019 (React 19 + Vite SPA, same-origin, strict CSP, Ordewell components adapted with no Node-only imports in the bundle), ADR-020 (plain CLI + Ink 8 bounded TUI; gate evidence in `docs/research/evidence/tui-gate/` shows `slice(-30)` windowing, resize via `stdout.columns`, SSE follow), ADR-027 (loopback listener unchanged; remote mode is a later capability — out of scope here). Consumed, not redefined: `client-api` contracts (`admit()`, error envelope, `GET /v1/version`, SSE resume, scopes `read|approve|local`), `task-lifecycle` / `provider-catalogue` / `platform` endpoints, upstream `redact()`.

## Goals / Non-Goals

**Goals:** One behaviour contract per surface (cli, tui, web-ui) testable without model calls; every failure state (unreachable, not admitted, non-TTY, flood, malicious content) specified; shared contracts copied verbatim below.

**Non-Goals:** Visual design/branding; remote-access transport (ADR-027 later capability); editor/ACP integrations; choosing feature libraries (M1).

## Shared contracts

Owned here:

- CLI exit codes: `0` ok, `1` failure, `2` usage error, `3` not admitted, `4` controller unreachable.
- `--json` output is one JSON object per line, with fields named as in the API responses.
- Untrusted-content rule: agent output, logs, Markdown, diagrams and evidence are rendered as data. They never run script and never reach the DOM as raw HTML.

Consumed (by reference, defined in `client-api`):

- `admit()` with scopes `read|approve|local`; the error envelope; `GET /v1/version` contract check; SSE with resume by `Last-Event-ID` and headers flushed on open.
- Task / provider / skill / doctor endpoints from `task-lifecycle`, `provider-catalogue`, `platform` capabilities.
- `redact()` applied upstream before any surface renders content.

## Decisions

### D1. CLI is plain Node; TUI is a separate Ink surface selected by TTY (ADR-020)

Plain commands stream lines and support `--json`; Ink renders only when both stdin and stdout are TTYs, otherwise the same feed degrades to plain lines. *Alternative rejected:* Ink-always (breaks pipes/CI, ~6× CPU under bursts per ADR-020 consequences).

### D2. Bounded windows everywhere; store is the history (ADR-020, ADR-019)

TUI panes keep a fixed recent-line window (gate: `slice(-30)`); web logs virtualise to the visible window. Full history is fetched from the store via `logs -f` / logs view. *Alternative rejected:* unbounded `<Static>`/full-DOM logs (flood = freeze/OOM; acceptance criterion 3 requires a responsive 100k-line log).

### D3. Web UI served same-origin behind `admit()` with strict CSP (ADR-018, ADR-019)

Static assets and `/v1/` share the HttpOnly `SameSite=Strict` session; CSP is `default-src 'self'`, no inline script/style, `frame-ancestors 'none'` on every response. Markdown renders with HTML disabled; Mermaid loads on demand in a sandbox; diffs render as escaped text. Selected Ordewell components are copied with Apache-2.0 attribution and their host bridge sits over the HTTP/SSE contract; `@ordewell/core` Node-only imports are replaced/vendored (ADR-019). *Alternative rejected:* cross-origin API or `dangerouslySetInnerHTML` rendering (defeats admission + CSP; violates the untrusted-content rule).

### D4. Approvals are scope-gated and item-showing on every surface (ADR-018, ADR-027; EXECUTION 8)

`approve`/`local` scope required; the exact item and diff summary are shown and explicitly confirmed before a single mutation. Remote-mode pairing (ADR-027) is consumed later and does not change these surfaces' local behaviour.

### D5. Failure states are first-class (DW-022, DW-024)

Controller-unreachable → CLI exit `4`; not admitted → exit `3`; version mismatch → refuse before commands; TUI shows connection state in its status bar; web UI shows stale-data marking and announcements via `aria-live` without focus theft.

## View-to-endpoint table (web UI)

| View | Reads (GET) | Mutations (POST) | Stream |
|---|---|---|---|
| Projects | project list (task-lifecycle) | — | — |
| Tasks | task list/status (task-lifecycle) | task commands via CLI-equivalent endpoints | SSE task progress |
| Review queue | awaiting-review tasks + diffs | approve/reject (scope `approve\|local`) | SSE gate events |
| Logs | stored log events | — | SSE follow, `Last-Event-ID` resume |
| Diffs | task diff payload | — | — |
| Evidence | evidence items (Markdown/diagram/diff as data) | — | — |
| Providers & accounts | provider catalogue/accounts (provider-catalogue) | account actions per that capability | — |
| Skills | skill registry/intake (skill capabilities) | intake decisions per that capability | — |
| Doctor | doctor checks + outbound destinations (platform) | — | — |

All views first pass `GET /v1/version`; all failures surface the `client-api` error envelope.

## Command-to-endpoint table (CLI)

| Command | Endpoint(s) | Notes |
|---|---|---|
| `status` | `GET /v1/version` + status reads | `--json` one object |
| `tasks` | task list/status (task-lifecycle) | incl. `task plan/list/status/checkout/review/resume` delegation |
| `logs -f` | log events + SSE follow | full history, resume by `Last-Event-ID` |
| `approve` | approval endpoint (scope `approve\|local`) | shows item, confirms, single mutation |
| `ui` | bootstrap token → session cookie (client-api) | opens same-origin web UI |
| `doctor` | doctor checks (platform capability) | referenced, not restated |
| `config` | configuration reads (platform/configuration capabilities) | referenced, not restated |

Exit codes per Shared contracts above; `--json` field names mirror these API responses. The TUI binds no new endpoints: it consumes the `logs`/task SSE streams and the same approval endpoint, through `admit()`.

## Platform differences (ADR-023)

- **Linux/macOS:** POSIX TTY signals, bracketed paste, and resize events as tested in the tui-gate harness (`pty`-based).
- **Windows:** VT input notice and token-file ACL caveats from ADR-018/020 consequences apply to clients; the web UI is browser-based and unaffected. Ink paste/keyboard disambiguation is reimplemented per ADR-020, not copied.
- All surfaces are loopback-only by default (ADR-018); ADR-027 remote mode changes admission scope only, not these contracts.

## Risks / Trade-offs

- [Ink CPU/memory under bursts (ADR-020: ~6× CPU, ~20 MB idle)] → bounded windows (D2); plain-CLI degradation path always available.
- [Copied Ordewell components drift from upstream] → ADR-019 consequences accepted; NOTICE attribution retained; host bridge isolates DevWeft contract.
- [CSP breaks a future feature needing inline/eval] → feature libraries must fit `default-src 'self'` (Mermaid sandbox, no inline); any exception is an ADR-level decision, recorded as an open question below, never a silent loosening.
- [Session persistence across restart strands tabs] → ADR-018 requires hashed persisted sessions; UI must handle not-admitted state explicitly (web-ui spec).

## Migration Plan

Documentation only (M0). No code, data, or contract migration. At archive, the three new main specs (`cli`, `tui`, `web-ui`) are created from these deltas; `client-api` remains referenced by name until its archive lands on the integration baseline.

## Open questions

- **Feature libraries for M1 (licence + size review; choose none now):** Markdown renderer (HTML-disabled mode quality), Mermaid loading/sandbox mechanism, diff viewer library, log virtualisation library, accessible primitives. Each needs licence, bundle-size, CSP-fit (`default-src 'self'`, no inline/eval), and browser/Windows/macOS verification per ADR-019.
- **Feature-library selection timing (not a conflict):** ADR-019 calls for feature libraries to be chosen per feature in the functional specs. Each M1 feature implementation is itself an OpenSpec change with its own functional spec, so choosing the library there — with licence and size review in that change — satisfies ADR-019. This change therefore selects none.
- **client-api not yet in this worktree:** endpoint paths above use capability endpoint names from `task-lifecycle`/`provider-catalogue`/`platform`; exact `/v1/` paths are confirmed against `client-api` at integration.
- **TUI keybindings/chrome details** (pane-switch keys, help-line layout) and **web UI routing/visual design** are implementation-phase decisions within the specified behaviours.
- **axe-core version and CI wiring** for the web-ui accessibility check (ADR-019 defers to implementation after approval).
