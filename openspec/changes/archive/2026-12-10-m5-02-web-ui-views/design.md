# Design — M5-02 web UI views

Completes the remaining deferred requirements of the living `web-ui` spec (Mermaid, diff viewer, approval UX with diff summary, remaining views in part) and the `third-party-transparency` licence-view scenario, on top of M5-01 (ADR-019/018/024/028). No ADR conflicts; no new ADR needed. No CSP change.

## M5-01 coverage inventory (verified against source)

Already met by M5-01 and left untouched: same-origin serving behind `admit()`; strict CSP on static responses (`script-src 'self'`, `img-src 'self' data:`, no `unsafe-inline`/`unsafe-eval`); task list + detail over the existing contract; virtualised SSE logs; scope-gated task approvals with confirmation; inert Markdown (`html: false`, http/https-only anchors); explicit failure/empty states; accessibility landmarks/labels/live region. Deferred by M5-01 and addressed here: Mermaid, diff viewer, skill approvals, licence view. Still deferred after this slice (named below): doctor view, plugin approvals, browser-level axe/Playwright proof.

## Decisions

1. **Mermaid rendering is unavailable; diagrams show inert source (correction, architect review 2026-12-10).** The first implementation lazy-loaded `mermaid` 12.4.1 at `securityLevel: 'strict'` and showed its SVG as a `data:` image. The ADR-028 licence gate (`node scripts/release.ts check`) then refused Mermaid's bundled dependencies — `elkjs@0.12.2` (EPL-2.0 OR GPL-3.0-or-later), `khroma@2.1.0` (NOASSERTION), `dompurify@3.5.1` — and only the owner can record licence exceptions, so Mermaid cannot ship now. The `mermaid` dependency and its lockfile entries are removed, the lazy import is deleted, and fenced ` ```mermaid ` blocks (still extracted before markdown-it parsing, so diagram text never reaches the HTML renderer) render as source code with the visible note "Diagram rendering is not available; showing source." Rendering resumes only behind a licence-clean renderer or a recorded owner exception — a deferred follow-up named in `tasks.md`.
2. **The source view is the inert failure path, permanently safe.** Diagram source however malicious is carried as data for a React text node — never raw HTML, never a weakened CSP, never `dangerouslySetInnerHTML` with an SVG. The strict CSP is unchanged in either world.
3. **Diff source of truth is the latest checkpoint.** No diff text exists anywhere readable today; checkpoints are the only worker-supplied state the store already persists (`store.latestCheckpoint()`). The new read-scope route `GET /v1/tasks/:id/diff` returns `state.diff` (falling back to `state.patch`) when it is a string, else `''`; unknown task → 404 envelope; admitted read-scope only, read-only. This needs no `serve.ts` wiring (the api module already holds the store) and no schema change.
4. **The diff viewer is a pure line classifier + React text.** `classifyDiff(text)` maps each line to `{kind: 'file'|'hunk'|'add'|'del'|'context', text}` by its first character (`+++`/`---` file headers, `@@` hunk, `+`, `-`, else context) and computes added/removed counts for the approval summary. Rendering uses React text children only — markup in a line is inert by construction — with the leading `+`/`-`/`@@` glyph as the text marker and colour as enhancement (never colour alone). Empty diff → explicit "No diff recorded for this task yet." state.
5. **Approval confirmation now shows the real summary.** The approvals view fetches each pending task's diff summary (counts from the same classifier over the diff route) and its confirmation reads "Approve <taskId>? +N −M lines. Requester: <task id>." before exactly one `approve-merge` POST — satisfying "item, diff summary, requester identity" with data the store actually holds.
6. **Skill approvals reuse the existing route and gate.** `GET /v1/skills?status=review` already lists intakes awaiting review; `POST /v1/skills/:id/commands {command:'approve'|'reject'}` already exists and is human-principal-gated server-side. The Skills view filters client-side by the same `canApprove` scope gate as tasks, confirms with item id + origin + licence before one POST, and surfaces envelope refusals verbatim. Rejection is offered because the CLI/serve command set includes it; both are one POST each.
7. **Licences flow through the established injected-seam pattern.** `GET /v1/about/licences` (read scope) is served from `ApiServerOptions.licences?: () => LicenceEntry[] | null` declared structurally in `api/types.ts` (mirroring `QuotaSeam`); absent seam or `null` (notices file missing) → 501 `not-implemented` envelope, which the About view renders as an explicit unavailable state. `serve.ts` wires the seam with `noticesPathFor(defaultNoticesDir)` + `parseNoticesEntries(readFileSync(...))` from `cli/about.ts`, so CLI and web render byte-identical entries from the one parser. The api module never imports the cli module (boundary rule: only via index.ts, and cli/index does not export the parser).
8. **Plugin approvals and doctor stay deferred, visibly.** No `/v1/plugins` route exists and adding one requires serve/controller wiring outside this change's file allowance; the Skills view carries a note naming M7-02 (#61). There is likewise no web-readable doctor endpoint (doctor is a CLI capability over the `platform` module); restating its logic in the SPA would violate "without restating their logic", so the doctor scenario remains deferred and is named as a follow-up in the tasks.
9. **Views added: Skills, About.** Nav becomes Tasks / Logs / Approvals / Skills / About. The existing static MarkdownNote demo is replaced by real evidence-style rendering (event payload Markdown + Mermaid) inside task detail, so the Mermaid path is exercised by real content, not a demo.

## Dependencies

None added by this change (correction). `mermaid 12.4.1` (MIT itself) was pinned under the owner's 2026-12-10 core rule and removed at architect review: the ADR-028 licence gate refuses its bundled transitive dependencies (`elkjs` EPL-2.0 OR GPL-3.0-or-later, `khroma` NOASSERTION, `dompurify`), and only the owner can record exceptions. `THIRD-PARTY-NOTICES.md` and `EXCEPTIONS.json` are untouched.

## Platform differences (Linux, macOS, Windows)

- SVG-as-image rendering is uniform across desktop browsers; the `data:` URI needs no platform path handling.
- The licences seam resolves the notices path with the existing `noticesPathFor` logic (package root first, repo root fallback), identical on all platforms.
- Windows: the new diff route has no filesystem surface; path-safety behaviour of static serving is unchanged from M5-01.

## Living-spec scenarios: covered here or deferred

Covered by a named test in this slice:

- **Mermaid diagrams sandboxed** — "Malicious diagram cannot run script" holds trivially and strictly: no renderer ships, diagram source renders as inert text with the unavailable note (pure-helper tests in `mermaid.test.ts`). "Diagram loads only when viewed" is **deferred** to the follow-up that restores rendering behind a licence-clean renderer or an owner exception (decision 1); until then there is no library to load, eagerly or lazily.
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

## Architect review (2026-12-10)

Reviewed the diff. Diff lines render as React text, and the CSP is unchanged. The new read routes (task diff, licences) are read scope; skill approvals reuse the existing scope-gated command route with a confirmation step. The first version bundled Mermaid 12.4.1, whose dependencies fail the ADR-028 gate (elkjs EPL-2.0/GPL-3.0, khroma without a licence, dompurify's parenthesised dual licence). Licence exceptions are owner-only, so the correction removed Mermaid and diagrams show as source (owner decision recorded as OA-19). Merged docs/foundation twice (M6-04, then M7-03), resolving the `api.ts` conflicts to keep all routes. Reran: `tsc` 0 errors; `npm run check` 1355 pass / 0 fail; `web:test` 31 pass; `web:build`, then `release.ts check` ok (11 bundled components, notices fresh, SBOM matches); `openspec validate --strict` valid.
