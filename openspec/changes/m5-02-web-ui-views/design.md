# Design — M5-02 web UI views

Completes the remaining deferred requirements of the living `web-ui` spec (Mermaid, diff viewer, approval UX with diff summary, remaining views in part) and the `third-party-transparency` licence-view scenario, on top of M5-01 (ADR-019/018/024/028). No ADR conflicts; no new ADR needed. No CSP change.

## M5-01 coverage inventory (verified against source)

Already met by M5-01 and left untouched: same-origin serving behind `admit()`; strict CSP on static responses (`script-src 'self'`, `img-src 'self' data:`, no `unsafe-inline`/`unsafe-eval`); task list + detail over the existing contract; virtualised SSE logs; scope-gated task approvals with confirmation; inert Markdown (`html: false`, http/https-only anchors); explicit failure/empty states; accessibility landmarks/labels/live region. Deferred by M5-01 and addressed here: Mermaid, diff viewer, skill approvals, licence view. Still deferred after this slice (named below): doctor view, plugin approvals, browser-level axe/Playwright proof.

## Decisions

1. **Mermaid renders as a non-executing SVG image, loaded lazily.** Fenced ` ```mermaid ` blocks are extracted from the Markdown source before markdown-it parsing (so diagram text never reaches the HTML renderer) and each becomes a `<MermaidDiagram>` placeholder. On first view the component dynamically `import()`s `mermaid` (a separate Vite chunk — the living-spec "loads only when viewed" scenario), initializes it once with `securityLevel: 'strict'` (labels sanitized, click directives disabled, no DOM-script injection surface), calls `render()` to an SVG string, and displays it via `<img src="data:image/svg+xml,…">`. An SVG loaded as an image is non-executing by platform rule: no script, no DOM linkage, no navigation — strictly stronger than the spec's sandboxed-iframe example. `img-src 'self' data:` already permits this, so the strict CSP is unchanged.
2. **Mermaid failure falls back to inert source.** If the lazy import or `render()` throws (including a malicious or malformed diagram), the component shows the diagram source as code with the note "Diagram could not be rendered; showing source." — never raw HTML, never a weakened CSP, never `dangerouslySetInnerHTML` with the SVG.
3. **Diff source of truth is the latest checkpoint.** No diff text exists anywhere readable today; checkpoints are the only worker-supplied state the store already persists (`store.latestCheckpoint()`). The new read-scope route `GET /v1/tasks/:id/diff` returns `state.diff` (falling back to `state.patch`) when it is a string, else `''`; unknown task → 404 envelope; admitted read-scope only, read-only. This needs no `serve.ts` wiring (the api module already holds the store) and no schema change.
4. **The diff viewer is a pure line classifier + React text.** `classifyDiff(text)` maps each line to `{kind: 'file'|'hunk'|'add'|'del'|'context', text}` by its first character (`+++`/`---` file headers, `@@` hunk, `+`, `-`, else context) and computes added/removed counts for the approval summary. Rendering uses React text children only — markup in a line is inert by construction — with the leading `+`/`-`/`@@` glyph as the text marker and colour as enhancement (never colour alone). Empty diff → explicit "No diff recorded for this task yet." state.
5. **Approval confirmation now shows the real summary.** The approvals view fetches each pending task's diff summary (counts from the same classifier over the diff route) and its confirmation reads "Approve <taskId>? +N −M lines. Requester: <task id>." before exactly one `approve-merge` POST — satisfying "item, diff summary, requester identity" with data the store actually holds.
6. **Skill approvals reuse the existing route and gate.** `GET /v1/skills?status=review` already lists intakes awaiting review; `POST /v1/skills/:id/commands {command:'approve'|'reject'}` already exists and is human-principal-gated server-side. The Skills view filters client-side by the same `canApprove` scope gate as tasks, confirms with item id + origin + licence before one POST, and surfaces envelope refusals verbatim. Rejection is offered because the CLI/serve command set includes it; both are one POST each.
7. **Licences flow through the established injected-seam pattern.** `GET /v1/about/licences` (read scope) is served from `ApiServerOptions.licences?: () => LicenceEntry[] | null` declared structurally in `api/types.ts` (mirroring `QuotaSeam`); absent seam or `null` (notices file missing) → 501 `not-implemented` envelope, which the About view renders as an explicit unavailable state. `serve.ts` wires the seam with `noticesPathFor(defaultNoticesDir)` + `parseNoticesEntries(readFileSync(...))` from `cli/about.ts`, so CLI and web render byte-identical entries from the one parser. The api module never imports the cli module (boundary rule: only via index.ts, and cli/index does not export the parser).
8. **Plugin approvals and doctor stay deferred, visibly.** No `/v1/plugins` route exists and adding one requires serve/controller wiring outside this change's file allowance; the Skills view carries a note naming M7-02 (#61). There is likewise no web-readable doctor endpoint (doctor is a CLI capability over the `platform` module); restating its logic in the SPA would violate "without restating their logic", so the doctor scenario remains deferred and is named as a follow-up in the tasks.
9. **Views added: Skills, About.** Nav becomes Tasks / Logs / Approvals / Skills / About. The existing static MarkdownNote demo is replaced by real evidence-style rendering (event payload Markdown + Mermaid) inside task detail, so the Mermaid path is exercised by real content, not a demo.

## Dependencies (exact pins, installed only in this worktree)

| Package | Version | Licence | Purpose |
|---|---|---|---|
| mermaid | 12.4.1 | MIT | Diagram rendering (lazy chunk, `securityLevel: 'strict'`, SVG-as-image) |

Approved under the owner's 2026-12-10 core rule; registry-verified (`npm view mermaid version license` → 12.4.1 / MIT) before pinning. Install uses `--save-exact --ignore-scripts`. Mermaid's transitive tree joins the root lockfile; the release licence gate counts it only when the Vite build actually bundles it (decision 1's lazy chunk does), and `THIRD-PARTY-NOTICES.md` is regenerated by the release pipeline (M6-03), not hand-edited here.

## Platform differences (Linux, macOS, Windows)

- SVG-as-image rendering is uniform across desktop browsers; the `data:` URI needs no platform path handling.
- The licences seam resolves the notices path with the existing `noticesPathFor` logic (package root first, repo root fallback), identical on all platforms.
- Windows: the new diff route has no filesystem surface; path-safety behaviour of static serving is unchanged from M5-01.

## Living-spec scenarios: covered here or deferred

Covered by a named test in this slice:

- **Mermaid diagrams sandboxed** — "Malicious diagram cannot run script" (pure-function tests: strict config, escaped `data:` URI, source never contains executable markup; live browser click-through deferred to Playwright, OA-14) and "Diagram loads only when viewed" (asserted structurally: `mermaid` is imported only via dynamic `import()` in `mermaid.ts`, and the built output places it in a lazy chunk — checked by `web:build` output inspection recorded in tasks).
- **Diffs shown in a viewer** — "Diff content with markup stays inert" (classifier test: `<script>` line classified as data text; component mounts text children only).
- **Approval UX with scope gate** — "Scoped approval confirms then mutates" now includes the diff summary (counts test); "Unscoped approval refused with envelope" unchanged from M5-01.
- **Task diff route** — new scenarios (verbatim recorded diff; explicit empty diff; 404 unknown task) tested server-side through `createApiServer` with a checkpointed fixture task.
- **Skill approvals** — new scenarios (scoped confirm-then-one-POST; unscoped sends nothing) are pure gate tests over `canApprove` plus API-client unit tests with a stubbed `fetch`; the server route is pre-existing M3-04 behaviour covered by `serve-skills.test.ts`.
- **Licence (About) view** — new scenarios tested server-side (fixture notices file through the seam; absent seam → 501) and the entries are parser-identical to the CLI by construction (decision 7).
- **Views cover control surface** — "Each view loads its data" partially: Skills and About now load real endpoint data; projects/evidence/providers were already reachable. Doctor scenario deferred (decision 8).

Deferred, named:

- Doctor view ("Doctor view mirrors the CLI doctor capability") — no web-readable doctor endpoint exists; needs a read route over the `platform` doctor capability in a later slice.
- Plugin approval UX — M7-02 (#61), noted in the Skills view (decision 8).
- Browser-level proof (axe-core, keyboard walk, malicious-diagram click-through, lazy-chunk network assertion) — Playwright slice (OA-14); this slice unit-tests the pure logic and asserts the lazy boundary structurally.
