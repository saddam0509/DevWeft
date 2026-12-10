## 1. API read routes (`packages/devweft`)

- [x] 1.1 Tests first (`packages/devweft/src/api/web-ui.test.ts` extension): `GET /v1/tasks/:id/diff` recorded-diff verbatim + read-only + unadmitted-refused; empty diff (200) when none recorded; 404 for unknown task. `GET /v1/about/licences` seam entries; absent seam → 501. All green (11 pass in file).
- [x] 1.2 `task-diff` and `licences` route kinds + switch cases in `api/api.ts`; `LicenceEntry`/`LicencesSeam` seam interfaces in `api.ts` (same pattern as `QuotaSeam`; types.ts untouched). Diff case reads `store.latestCheckpoint(id)` and extracts string `state.diff`/`state.patch`.
- [x] 1.3 Minimal `serve.ts` wiring: `licences` seam built from `noticesPathFor`/`parseNoticesEntries` (`cli/about.ts`) over the shipped notices file; `null` when absent (⇒ 501).

## 2. Web package (`packages/web`)

- [x] 2.1 Tests first (`packages/web/test/`): `diff.test.ts` classifier (kinds, counts, `<script>` inert — scenario: Diff content with markup stays inert); `mermaid.test.ts` (strict config, escaped data-URI, fallback shape, dynamic-import-only — scenario: Malicious diagram cannot run script; Diagram loads only when viewed, structural half); `markdown.test.ts` mermaid-fence extraction; `api.test.ts` stubbed-fetch clients for diff/skills/licences. 33 pass.
- [x] 2.2 Exact pin `mermaid 12.4.1` (MIT, registry-verified) in `packages/web/package.json`; installed `--save-exact --ignore-scripts`.
- [x] 2.3 Implemented `src/diff.ts`, `src/mermaid.ts` (lazy `import('mermaid')`, `securityLevel: 'strict'`, SVG-as-image, source-as-code fallback), extended `src/markdown.ts` (fence extraction) and `src/api.ts` (diff/skills/licences clients).
- [x] 2.4 Views in `src/main.tsx`: `DiffViewer` in task detail and in the approval confirmation (summary `+N −M` + requester — scenario: Scoped approval confirms then mutates), `SkillsView` (review intakes, scope-gated approve/reject with confirmation, plugin note naming M7-02 #61 — scenarios: Scoped skill approval confirms before mutating; Unscoped skill approval sends nothing; Plugin approval absence is stated), `AboutView` (notices table; explicit unavailable state on 501 — scenarios: Web UI About view lists the notices entries; Missing notices file is explicit), `MermaidDiagram` + `MarkdownWithDiagrams`; nav gains Skills + About; static MarkdownNote replaced by `EvidenceNote` on real content; styles in `src/styles.css` (text markers, not colour alone).

## 3. Root wiring and checks

- [x] 3.1 `npm run web:test` green (33 pass / 0 fail); `npm run web:build` green — mermaid emitted only as lazy chunks (`mermaid.core-*`, diagram chunks), initial bundle stays `index-*.js`; CSP unchanged (no `unsafe-inline`/`unsafe-eval` in built html/css).
- [x] 3.2 `npm run check` green: 1241 pass / 0 fail / 4 skipped (boundary check passes with `mermaid` declared).
- [x] 3.3 `openspec validate m5-02-web-ui-views --strict` green.

## 4. Review

- [ ] Lead architect reviews, archives and updates status
