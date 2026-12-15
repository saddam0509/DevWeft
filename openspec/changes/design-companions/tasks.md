## 1. Register and licences

- [x] 1.1 Add technology-register entries for OpenDesign (canonical `nexu-io/open-design`), Excalidraw, Penpot, Open CoDesign and Pencil.dev with licence, version and terms checked from primary sources
- [x] 1.2 Record Pencil.dev as proprietary, cost unknown (treated as paid)
- [x] 1.3 Candidate entries for OpenPencil, Pencil Project and Doop (pin, licence, data flow); list only when `approved`
- [x] 1.4 OpenDesign bounded proof of concept at v0.27.4 (OA-28): runs locally without telemetry; OpenCode adapter fails on v2.4.4; free route needs BYOK (evidence opendesign-poc-2026-12-14)
- [x] 1.5 Detection reports version + smoke-test result; launch guidance warns that Local AI preselects a paid CLI; re-test on the next OpenDesign release

## 2. Catalogue and probes

- [x] 2.1 Catalogue data with licence, cost class, role and order (tests: ordering, unknown-is-paid label)
- [x] 2.2 Read-only probes per platform (loopback URL, install path, PATH) returning found / not found / unknown with evidence (tests with stubbed probes, including timeout → unknown)
- [x] 2.3 Owner-run install guidance text; assert no download or installer is ever spawned

## 3. Launch, MCP and evidence

- [~] 3.0 API read surface, `serve` as single writer (R-P01d, tasks §3 partial): `GET /v1/design-companions` (catalogue, paginated), `GET /v1/design-companions/:id/detect` (probe status), `GET /v1/design-companions/:id/guidance` (owner-run text unchanged) — all GET-only/read-scope, fail-closed 404 on unknown id, 501 unwired / 503 failing; `devweft companions list|status|show <id>` over the loopback client. Launch/MCP/evidence (§3.1–3.5) stay separate and open.
- [ ] 3.1 Launch on explicit action only
- [ ] 3.2 MCP connection through the specialist approval gate, per task
- [x] 3.3 Design files in the task checkout linked as evidence — R-P01g: pure `linkDesignFileAsEvidence` + `listDesignEvidenceForTask` in `companions/evidence.ts` (checkout-confined by realpath incl. symlink escape refusal; files outside the design folder refused; bytes pass the 3.5 manual import gate; when `expectedSha256` is supplied the current bytes must hash to exactly it, so a changed/tampered file never links under the earlier hash) linked by EXACT sha256 to the task through the existing KnowledgeIndex artefact path, reusing `storeResearchArtefact` with `indexText:false` via the additive `recordArtefact` port method (bytes stored hash-addressed, never searchable text; unknown project / blank ids refused before recording; idempotent per (hash, task); no execution, no launch, no network). Tests: `companions/evidence.test.ts` (11 cases: exact-hash link + listing + readback/verify, idempotence & task scoping, hash-mismatch/tamper refusal, checkout & symlink escape, outside-design-folder, missing/format refusals, unknown project/blank ids, missing recording seam, `recordArtefact` no-indexing, checkout bytes untouched).
- [x] 3.4 Fail closed when a companion's model route is unknown or paid (test: QA-07) — R-P01e: pure `checkCompanionDispatch` gate in `companions/dispatch.ts` (unknown route always closed; paid route / may-be-paid companion closed unless paid use is explicitly allowed by config; every refusal names the eligible alternatives) + `POST /v1/design-companions/:id/route-check` (local scope; the allowance is config-bound by serve, never taken from the body). Tests: `companions/dispatch.test.ts`, `api/companions-routes.test.ts` route-check cases. Serve binding of the gate seam follows in review/integration.
  - Progress note (R-P06a, 2026-12-15): serve now binds the gate in `cli/serve.ts` (`companionsCheckDispatch` + `resolveCompanionRoute`): the catalogue cost class comes from `DESIGN_COMPANIONS`/`BUILT_IN_MERMAID`, the route class is evidenced only by the stored catalogue snapshot + overlay rows via `priceClass` (local access ⇒ `local`; free-tier ⇒ `free-tier`; zero-cost api-key/subscription-cli ⇒ `free-tier`; priced ⇒ `paid`; anything else, including hint-only, ⇒ `unknown` ⇒ refused), and the paid allowance reads the handler's live `spendPolicy` (`budget` ⇒ allowed) per call — never the request body. Excalidraw and Mermaid make no model call and pass regardless of hints. Unknown ids (incl. register candidates) throw the standard refusal ⇒ 404. Real-seam tests (no 501 on configured serve): `packages/devweft/src/cli/serve-seam-bind.test.ts` route-check cases. No task tick changed by this note.
- [x] 3.5 Manual route: import exported files; Mermaid always offered (test: QA-06) — R-P01f: pure `importExportedDesignFile` + `manualRouteOffer` in `companions/manual.ts` (format allowlist PNG/JPG/GIF/WebP/BMP/SVG/.excalidraw/.penpot/.pen/.mmd with magic-byte proof; research-precedent refusals before storage: oversized >16 MiB, executable/script extensions, secret-pattern names, secret token shapes in text formats, URL inputs never fetched, destinations escaping the checkout incl. symlinks) + `devweft companions import <file>` (file-in / evidence-out into the checkout `design/`, sha256 evidence record, no controller write, no execution) and `devweft companions manual` (honest "no companion found" status over the loopback probes; Mermaid always offered, available even when a companion is found). Tests: `companions/manual.test.ts`, `cli/companions.test.ts` import/manual cases.

## 4. Surfaces

- [ ] 4.1 Web UI: Design companions panel under Knowledge (screenshots 1440 dark/light, 390)
- [ ] 4.2 TUI: companions in the palette with status and licence
- [x] 4.3 `openspec validate design-companions --strict`; `npm run check` (R-P01d: the API read surface below is done; §3 launch/MCP/evidence and §4.1/4.2 panels remain open)
