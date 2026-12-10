## Why

M5-01 delivered the web UI foundation (same-origin serving behind admission, strict CSP, tasks/logs/approvals views, inert Markdown). The living `web-ui` spec still has unimplemented requirements: Mermaid diagrams sandboxed, diffs shown in a viewer, approval UX displaying the diff summary, and views covering the full control surface; the `third-party-transparency` spec additionally requires the web UI About view to show the notices entries. This change delivers those remaining requirements on top of M5-01.

## Traceability

- PRD: DW-003 (local dashboard), DW-021 (accessibility), DW-022 (security), DW-024 (management UI), DW-001 (third-party transparency).
- ADRs: ADR-019 (web UI framework), ADR-018 (loopback API + admission), ADR-024 (skill intake approvals), ADR-028 (licence transparency).
- GitHub: #62.
- EXECUTION.md: scenario 8 (approval refusal reaches the user as the error envelope).
- Living specs: `web-ui` (Mermaid, diff viewer, approval UX, views-cover-control-surface), `third-party-transparency` (licence view on CLI and web UI).

## What Changes

- **Diff viewer**: a new read-scope route `GET /v1/tasks/:id/diff` returns the latest checkpoint's recorded diff text (`state.diff` or `state.patch`) or an explicit empty state (unknown task 404; no recorded diff → empty diff text). The task detail and approvals views render it in a dedicated viewer: lines classified as added/removed/context/hunk/file header with text markers (`+`/`-`/`@@`) plus colour, content mounted only as React text (no raw HTML), never `dangerouslySetInnerHTML`. The approval confirmation now names the item, its diff summary (added/removed counts), and the requester (task id).
- **Mermaid diagrams (correction)**: fenced `mermaid` blocks are extracted before parsing and rendered as inert source code with a visible note ("Diagram rendering is not available; showing source."). The `mermaid` package was removed at architect review because the ADR-028 licence gate refuses its bundled dependencies (elkjs, khroma, dompurify) and only the owner can record exceptions; rendering returns behind a licence-clean renderer or an owner exception (deferred follow-up in `tasks.md`). No CSP change.
- **Skill approvals**: a Skills view lists intakes awaiting review (`review` status from the existing `GET /v1/skills` route) and, only with `local` scope, offers approve/reject controls through the existing `POST /v1/skills/:id/commands` route with the session cookie; confirmation names the item before exactly one POST, and server refusals surface via the error envelope unchanged.
- **Licence view**: a new read-scope route `GET /v1/about/licences` returns the notices entries (`{name, version, license}`), served from an injected seam (`ApiServerOptions.licences`) that serve wires to the same `noticesPathFor`/`parseNoticesEntries` logic as `devweft about --licences` (cli module; absent or missing notices file → 501/empty, never a fabricated list). The About view renders the identical entries as a table.
- **Views coverage**: nav gains Skills and About alongside the existing Tasks/Logs/Approvals; doctor/projects/evidence/providers views remain deferred (named in `design.md`) because no web-readable doctor endpoint exists and their data is already reachable via existing routes and the CLI.

## Out of Scope

- Plugin approval UI: no plugin-approval HTTP route exists and plugin approvals are a human-only CLI/controller decision; deferred to M7-02 (#61) with a visible note in the Skills view.
- Doctor view: no web-readable doctor endpoint exists (doctor is a CLI capability); deferred rather than restating its logic client-side.
- Any CSP change, `/v1/` contract change beyond the two new read routes, or new server write routes.

## Owner Approval

None (correction): the `mermaid` dependency initially pinned under the owner's 2026-12-10 core rule was removed at architect review — its bundled transitive licences fail ADR-028 and exceptions are the owner's to record. No dependency is added by this change as corrected.

## Capabilities

### Modified Capabilities

- `web-ui`: MODIFIED requirements for Mermaid sandboxed diagrams and Diffs shown in a viewer (existing scenarios preserved verbatim); ADDED requirements for skill approvals, the licence (About) view, and the diff API route.
- `third-party-transparency`: the web UI About scenario is implemented by the new `web-ui` requirement (no text change to this spec).
